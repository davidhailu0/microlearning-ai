import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { parseTechnicalBookSections } from "@/lib/technical-book";
import { buildLocalBookCourse, type LocalBook } from "@/lib/local-book-course";
import { lessonDraftSchema, sourceRefSchema } from "@/lib/ai/schema";

/**
 * Exports the nine AI/ML book courses and their parsed source sections into
 * checked-in JSON under src/scripts/book-courses/ai-books/.
 *
 * The export is self-contained: seeding from it does not read the PDFs or the
 * local .cache. Run this after changing the builder, the authored overrides, or
 * a capstone.
 *
 * Usage:
 *   npx tsx src/scripts/export-ai-book-courses.ts
 */

type ManifestBook = LocalBook & {
  file: string;
  sourceFile: string;
  pages: number;
  sections: unknown[];
};

type ExportedBook = {
  key: string;
  title: string;
  author: string;
  sourceKind: "pdf";
  sourceTitle: string;
  sourceAuthor: string;
  wordCount: number;
  charCount: number;
  metadata: Record<string, unknown>;
  draft: ReturnType<typeof buildLocalBookCourse>;
  sections: ReturnType<typeof parseTechnicalBookSections>;
};

const CACHE = path.resolve(__dirname, "../../.cache/books");
const MANIFEST = path.join(CACHE, "ai-books-manifest.json");
const OUT_DIR = path.resolve(__dirname, "book-courses/ai-books");

const BOOK_KEYS = [
  "ai-engineering",
  "statistical-learning",
  "build-llm-from-scratch",
  "building-llms-production",
  "deep-learning",
  "designing-ml-systems",
  "hands-on-ml",
  "llm-engineers-handbook",
  "prompt-engineering-llms",
] as const;

function cleanText(text: string) {
  return text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
}

function main() {
  if (!fs.existsSync(MANIFEST)) {
    throw new Error("Run extract-ai-books.ts first; the source cache is missing.");
  }

  const books = JSON.parse(fs.readFileSync(MANIFEST, "utf8")) as ManifestBook[];
  const byKey = new Map(books.map((book) => [book.key, book]));
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const exported: { key: string; title: string; file: string }[] = [];
  for (const key of BOOK_KEYS) {
    const book = byKey.get(key);
    if (!book) throw new Error(`Manifest is missing ${key}.`);

    const cacheFile = path.join(CACHE, `${book.key}.txt`);
    if (!fs.existsSync(cacheFile)) throw new Error(`Missing cache text: ${cacheFile}`);
    const sourceText = fs.readFileSync(cacheFile, "utf8");
    const sections = parseTechnicalBookSections(sourceText, {
      startPage: book.startPage,
      endPage: book.endPage,
      maxSections: 60,
    }).map((section) => ({
      ...section,
      title: cleanText(section.title),
      text: cleanText(section.text),
    }));

    const draft = buildLocalBookCourse(book, sections);
    const lessons = draft.modules.flatMap((module) => module.lessons);
    const extractedJunk =
      /(In \[\d+\]|Out\[\d+\]|tensor\(|Size\(|\bdef \w+\(|\bclass \w+\(|\bimport \w+|print\(|torch\.|tf\.|np\.|pd\.|fit_transform|summary \[|\bcoef\b|std err|p-value|https?:|\.com\/|et al\.|arXiv)/;
    for (const lesson of lessons) {
      lessonDraftSchema.parse(lesson);
      if (lesson.sourceRef) sourceRefSchema.parse(lesson.sourceRef);
      const questionCount = 1 + (lesson.extraQuestions?.length ?? 0);
      if (questionCount !== 3) {
        throw new Error(
          `${key} / ${lesson.title}: expected 3 questions, found ${questionCount}.`,
        );
      }
      if (lesson.flashcards.length !== 3) {
        throw new Error(
          `${key} / ${lesson.title}: expected 3 flashcards, found ${lesson.flashcards.length}.`,
        );
      }
      if (extractedJunk.test(lesson.takeaway)) {
        throw new Error(`${key} / ${lesson.title}: takeaway contains extracted code or citation.`);
      }
      if (!/[.!?]$/.test(lesson.takeaway.trim())) {
        throw new Error(`${key} / ${lesson.title}: takeaway is not a complete sentence.`);
      }
      const answers = [lesson.quiz, ...(lesson.extraQuestions ?? [])].map(
        (question) => question.options[question.correctIndex],
      );
      if (answers.some((answer) => extractedJunk.test(answer))) {
        throw new Error(`${key} / ${lesson.title}: a quiz answer is extracted code or a citation.`);
      }
      if (new Set(answers).size !== answers.length) {
        throw new Error(`${key} / ${lesson.title}: quiz answers repeat.`);
      }
      if (lesson.flashcards.some((card) => extractedJunk.test(card.back))) {
        throw new Error(`${key} / ${lesson.title}: a flashcard back is extracted code or a citation.`);
      }
      if (new Set(lesson.flashcards.map((card) => card.back)).size !== 3) {
        throw new Error(`${key} / ${lesson.title}: flashcard backs repeat.`);
      }
    }

    const cited = new Set(
      lessons.flatMap((lesson) => lesson.sourceRef?.sectionIndexes ?? []),
    );
    const missing = sections
      .map((section) => section.index)
      .filter((index) => !cited.has(index));
    if (missing.length > 0) {
      throw new Error(`${key}: ${missing.length} parsed sections are not cited.`);
    }

    if (book.handsOn) {
      const capstone = lessons.at(-1);
      if (!capstone?.title.startsWith("Capstone:")) {
        throw new Error(`${key}: hands-on course does not end in a capstone.`);
      }
      if ((capstone.steps?.length ?? 0) < 4) {
        throw new Error(`${key}: capstone needs at least four build steps.`);
      }
    }

    const exportedBook: ExportedBook = {
      key: book.key,
      title: book.title,
      author: book.author,
      sourceKind: "pdf",
      sourceTitle: book.title,
      sourceAuthor: book.author,
      wordCount: book.words,
      charCount: book.chars,
      metadata: {
        authoredBy: "local source distillation plus hand-authored replacements",
        coverageBasis:
          "Every parsed body section is cited by at least one lesson; hands-on courses end in an authored capstone.",
        sectionCount: sections.length,
        coveredSections: sections.length,
        coveredIndexes: sections.map((section) => section.index),
        bookKey: book.key,
        sourceFile: book.sourceFile,
        technical: true,
        handsOn: book.handsOn,
        authoredLessons: lessons.filter((lesson) =>
          lesson.sourceRef?.note.startsWith("Hand-authored"),
        ).length,
        capstone: book.handsOn ? lessons.at(-1)?.title : null,
      },
      draft,
      sections,
    };

    const file = `${book.key}.json`;
    fs.writeFileSync(
      path.join(OUT_DIR, file),
      JSON.stringify(exportedBook),
      "utf8",
    );
    exported.push({ key: book.key, title: book.title, file });
    const steps = lessons.reduce((sum, lesson) => sum + (lesson.steps?.length ?? 0), 0);
    console.log(
      `  ✓ ${book.key.padEnd(30)} ${draft.modules.length} modules, ${lessons.length} lessons, ${steps} steps, ${sections.length} sections`,
    );
  }

  fs.writeFileSync(
    path.join(OUT_DIR, "index.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), books: exported }, null, 2),
    "utf8",
  );
  console.log(`\nWrote ${exported.length} checked-in courses to ${OUT_DIR}`);
}

main();
