import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { demoUserId } from "@/lib/env";
import { persistCourseDraft } from "@/lib/repo";
import { generateBookDraft } from "@/lib/ai/generate";
import { parseTechnicalBookSections } from "@/lib/technical-book";

type ManifestBook = {
  key: string;
  file: string;
  sourceFile: string;
  title: string;
  author: string;
  level: "beginner" | "intermediate" | "advanced";
  handsOn: boolean;
  pages: number;
  words: number;
  chars: number;
  startPage: number;
  endPage: number;
  sections: { index: number; title: string; words: number; pageStart?: number; pageEnd?: number }[];
};

const CACHE = path.resolve(__dirname, "../../.cache/books");
const MANIFEST = path.join(CACHE, "ai-books-manifest.json");
const REPORT = path.join(CACHE, "ai-course-generation-report.json");

type ReportEntry = {
  key: string;
  title: string;
  courseId?: string;
  lessons?: number;
  sections?: number;
  modules?: number;
  tokens?: { input: number; output: number };
  generatedAt?: string;
  error?: string;
};

function loadReport(): ReportEntry[] {
  return fs.existsSync(REPORT) ? JSON.parse(fs.readFileSync(REPORT, "utf8")) : [];
}

function saveReport(report: ReportEntry[]) {
  fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));
}

function keyArgs() {
  const selected: string[] = [];
  for (let index = 0; index < process.argv.length; index++) {
    if (process.argv[index] === "--book" && process.argv[index + 1]) {
      selected.push(process.argv[index + 1]);
    }
  }
  return selected;
}

async function removeExistingCourses(sourceTitle: string) {
  const db = getDb();
  const existing = await db
    .select({ id: s.courses.id })
    .from(s.courses)
    .where(eq(s.courses.sourceTitle, sourceTitle));
  for (const course of existing) {
    await db.delete(s.courses).where(eq(s.courses.id, course.id));
  }
  return existing.length;
}

async function main() {
  if (!fs.existsSync(MANIFEST)) {
    throw new Error("Run extract-ai-books.ts first.");
  }

  const books: ManifestBook[] = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
  const selected = new Set(keyArgs());
  const replace = process.argv.includes("--replace");
  const report = loadReport();
  const db = getDb();

  const existingRows = await db
    .select({ id: s.courses.id, sourceTitle: s.courses.sourceTitle, title: s.courses.title })
    .from(s.courses)
    .orderBy(asc(s.courses.title));
  const existing = new Map(existingRows.map((row) => [row.sourceTitle ?? row.title, row]));

  for (const [position, book] of books.entries()) {
    if (selected.size > 0 && !selected.has(book.key)) continue;

    const prior = report.find((entry) => entry.key === book.key && !entry.error);
    if (prior?.courseId && !replace) {
      const stillThere = existingRows.some((row) => row.id === prior.courseId);
      if (stillThere) {
        console.log(`[${position + 1}/9] ${book.title}: already generated (${prior.courseId})`);
        continue;
      }
    }

    if (existing.has(book.title) && !replace) {
      console.log(`[${position + 1}/9] ${book.title}: a course already exists, skipping`);
      continue;
    }

    if (replace) {
      const removed = await removeExistingCourses(book.title);
      if (removed) console.log(`  removed ${removed} existing course(s)`);
    }

    const cacheFile = path.join(CACHE, `${book.key}.txt`);
    if (!fs.existsSync(cacheFile)) {
      throw new Error(`Missing cache text: ${cacheFile}`);
    }
    const sourceText = fs.readFileSync(cacheFile, "utf8");
    const sections = parseTechnicalBookSections(sourceText, {
      startPage: book.startPage,
      endPage: book.endPage,
      maxSections: 60,
    });

    console.log(
      `\n[${position + 1}/9] ${book.title}\n  ${book.words.toLocaleString()} words, ${sections.length} sections, ${book.handsOn ? "build" : "conceptual"} mode`,
    );

    try {
      const { draft, tokens, coverage } = await generateBookDraft({
        input: {
          kind: "text",
          text: book.title,
          title: book.title,
          level: book.level,
        },
        sourceText,
        kind: "pdf",
        title: book.title,
        author: book.author,
        wordCount: book.words,
        pageCount: book.pages,
        sections,
        technical: true,
        handsOn: book.handsOn,
        onProgress: ({ stage, progress }) => {
          console.log(`  ${String(progress).padStart(2)}% ${stage}`);
        },
      });

      // Keep the library and source reader keyed to the real book title.
      draft.title = book.title;
      draft.description =
        draft.description ||
        `A complete, source-cited course for ${book.title} by ${book.author}.`;

      const { courseId, lessonIds } = await persistCourseDraft({
        draft,
        userId: demoUserId,
        sourceKind: "pdf",
        sourceTitle: book.title,
        sourceAuthor: book.author,
        wordCount: book.words,
        charCount: book.chars,
        isCurated: false,
        metadata: {
          ...coverage,
          bookKey: book.key,
          sourceFile: book.sourceFile,
          technical: true,
          handsOn: book.handsOn,
          generatedAt: new Date().toISOString(),
        },
      });

      const entry: ReportEntry = {
        key: book.key,
        title: book.title,
        courseId,
        lessons: lessonIds.length,
        sections: coverage.sections,
        modules: draft.modules.length,
        tokens,
        generatedAt: new Date().toISOString(),
      };
      const index = report.findIndex((item) => item.key === book.key);
      if (index >= 0) report[index] = entry;
      else report.push(entry);
      saveReport(report);

      console.log(
        `  ✓ ${book.title}: ${lessonIds.length} lessons, ${draft.modules.length} modules (${courseId})`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const entry: ReportEntry = {
        key: book.key,
        title: book.title,
        error: message.slice(0, 1_500),
        generatedAt: new Date().toISOString(),
      };
      const index = report.findIndex((item) => item.key === book.key);
      if (index >= 0) report[index] = entry;
      else report.push(entry);
      saveReport(report);
      console.error(`  ✗ ${book.title}: ${message}`);
      throw error;
    }
  }

  console.log("\nDone. Run sync-source-sections.ts to mirror the new sections into Postgres.");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
