import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { ingestPdf } from "../lib/ingest";
import { parseTechnicalBookSections } from "../lib/technical-book";

type BookConfig = {
  key: string;
  file: string;
  title: string;
  author: string;
  level: "beginner" | "intermediate" | "advanced";
  handsOn: boolean;
  startPage: number;
  endPage: number;
};

const ROOT = path.resolve(__dirname, "../../..");
const CACHE = path.resolve(__dirname, "../../.cache/books");
const MANIFEST = path.join(CACHE, "ai-books-manifest.json");

export const AI_BOOKS: BookConfig[] = [
  {
    key: "ai-engineering",
    file: "_OceanofPDF.com_AI_Engineering_Building_Applications_-_Chip_Huyen.pdf",
    title: "AI Engineering: Building Applications with Foundation Models",
    author: "Chip Huyen",
    level: "intermediate",
    handsOn: true,
    startPage: 32,
    endPage: 991,
  },
  {
    key: "statistical-learning",
    file: "_OceanofPDF.com_An_Introduction_to_Statistical_Learning_with_Applications_in_Python_-_Gareth_James.pdf",
    title: "An Introduction to Statistical Learning with Applications in Python",
    author: "Gareth James, Daniela Witten, Trevor Hastie, and Robert Tibshirani",
    level: "intermediate",
    handsOn: true,
    startPage: 16,
    endPage: 606,
  },
  {
    key: "build-llm-from-scratch",
    file: "_OceanofPDF.com_Build_a_Large_Language_Model_From_Scratch_-_Sebastian_Raschka.pdf",
    title: "Build a Large Language Model (From Scratch)",
    author: "Sebastian Raschka",
    level: "advanced",
    handsOn: true,
    startPage: 23,
    endPage: 359,
  },
  {
    key: "building-llms-production",
    file: "_OceanofPDF.com_Building_LLMs_for_Production_-_Louis-Francois_Bouchard.pdf",
    title: "Building LLMs for Production",
    author: "Louis-François Bouchard and Louie Peters",
    level: "intermediate",
    handsOn: true,
    startPage: 20,
    endPage: 544,
  },
  {
    key: "deep-learning",
    file: "_OceanofPDF.com_Deep_Learning_-_Ian_Goodfellow.pdf",
    title: "Deep Learning",
    author: "Ian Goodfellow, Yoshua Bengio, and Aaron Courville",
    level: "advanced",
    handsOn: false,
    startPage: 17,
    endPage: 783,
  },
  {
    key: "designing-ml-systems",
    file: "_OceanofPDF.com_Designing_Machine_Learning_Systems_An_Iterative_Process_for_Production-Ready_Applications_-_Chip_Huyen.pdf",
    title: "Designing Machine Learning Systems",
    author: "Chip Huyen",
    level: "intermediate",
    handsOn: true,
    startPage: 18,
    endPage: 458,
  },
  {
    key: "hands-on-ml",
    file: "_OceanofPDF.com_Hands-On_Machine_Learning_with_Scikit-Learn_Keras_and_Tensorflow_-_Aurelien_Geron.pdf",
    title: "Hands-On Machine Learning with Scikit-Learn, Keras, and TensorFlow",
    author: "Aurélien Géron",
    level: "intermediate",
    handsOn: true,
    startPage: 21,
    endPage: 1101,
  },
  {
    key: "llm-engineers-handbook",
    file: "_OceanofPDF.com_LLM_Engineers_Handbook_-_Paul_Iusztin.pdf",
    title: "LLM Engineer's Handbook",
    author: "Paul Iusztin and Maxime Labonne",
    level: "advanced",
    handsOn: true,
    startPage: 39,
    endPage: 1550,
  },
  {
    key: "prompt-engineering-llms",
    file: "_OceanofPDF.com_Prompt_Engineering_for_LLMs_-_Albert_Ziegler.pdf",
    title: "Prompt Engineering for LLMs",
    author: "Albert Ziegler and John Berryman",
    level: "intermediate",
    handsOn: true,
    startPage: 19,
    endPage: 278,
  },
];

type ManifestBook = BookConfig & {
  sourceFile: string;
  pages: number;
  words: number;
  chars: number;
  sections: {
    index: number;
    title: string;
    words: number;
    pageStart?: number;
    pageEnd?: number;
  }[];
};

async function main() {
  fs.mkdirSync(CACHE, { recursive: true });
  const existing: ManifestBook[] = fs.existsSync(MANIFEST)
    ? JSON.parse(fs.readFileSync(MANIFEST, "utf8"))
    : [];
  const force = process.argv.includes("--force");
  const done = new Map(existing.map((book) => [book.key, book]));

  for (const [position, book] of AI_BOOKS.entries()) {
    const cacheFile = path.join(CACHE, `${book.key}.txt`);
    const cachedText = fs.existsSync(cacheFile)
      ? fs.readFileSync(cacheFile, "utf8")
      : null;
    const prior = done.get(book.key);

    let text = cachedText;
    let pages = prior?.pages ?? 0;
    let words = prior?.words ?? 0;
    let chars = prior?.chars ?? 0;

    if (force || !text) {
      const sourcePath = path.join(ROOT, book.file);
      if (!fs.existsSync(sourcePath)) {
        throw new Error(`Missing source PDF: ${sourcePath}`);
      }

      console.log(`[${position + 1}/9] Extracting ${book.title}…`);
      const source = await ingestPdf(fs.readFileSync(sourcePath), book.file, {
        maxPages: 2_000,
      });
      text = source.text;
      fs.writeFileSync(cacheFile, text);
      pages = source.pageCount ?? 0;
      words = source.wordCount;
      chars = text.length;
    }

    const sections = parseTechnicalBookSections(text, {
      startPage: book.startPage,
      endPage: book.endPage,
      maxSections: 60,
    });
    const entry: ManifestBook = {
      ...book,
      sourceFile: book.file,
      pages,
      words: words || sections.reduce((sum, section) => sum + section.wordCount, 0),
      chars: chars || text.length,
      sections: sections.map((section) => ({
        index: section.index,
        title: section.title,
        words: section.wordCount,
        pageStart: section.pageStart,
        pageEnd: section.pageEnd,
      })),
    };
    done.set(book.key, entry);
    fs.writeFileSync(MANIFEST, JSON.stringify([...done.values()], null, 2));

    console.log(
      `[${position + 1}/9] ${book.title}: ${entry.pages} pages, ${entry.words.toLocaleString()} words, ${sections.length} sections`,
    );
    for (const section of sections.slice(0, 6)) {
      console.log(`    [${section.index}] ${section.title}`);
    }
    if (sections.length > 6) console.log(`    … ${sections.length - 6} more`);
  }

  const books = [...done.values()];
  console.log(
    `\nManifest: ${books.length} books, ${books.reduce((n, b) => n + b.sections.length, 0)} sections`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
