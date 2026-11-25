import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { demoUserId } from "@/lib/env";
import { persistCourseDraft } from "@/lib/repo";
import { parseTechnicalBookSections } from "@/lib/technical-book";
import { buildLocalBookCourse, type LocalBook } from "@/lib/local-book-course";
import { lessonDraftSchema, sourceRefSchema } from "@/lib/ai/schema";

type ManifestBook = LocalBook & {
  file: string;
  sourceFile: string;
  pages: number;
  sections: unknown[];
};

const CACHE = path.resolve(__dirname, "../../.cache/books");
const MANIFEST = path.join(CACHE, "ai-books-manifest.json");
const REPORT = path.join(CACHE, "ai-course-generation-report.json");

type ReportEntry = {
  key: string;
  title: string;
  method?: string;
  courseId?: string;
  lessons?: number;
  modules?: number;
  questions?: number;
  steps?: number;
  sections?: number;
  generatedAt?: string;
  error?: string;
};

function loadReport(): ReportEntry[] {
  return fs.existsSync(REPORT) ? JSON.parse(fs.readFileSync(REPORT, "utf8")) : [];
}

function saveReport(report: ReportEntry[]) {
  fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));
}

function selectedKeys() {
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
  const selected = new Set(selectedKeys());
  const replace = process.argv.includes("--replace");
  const dryRun = process.argv.includes("--dry-run");
  const report = loadReport();
  const db = getDb();

  const existingRows = await db
    .select({ id: s.courses.id, sourceTitle: s.courses.sourceTitle, title: s.courses.title })
    .from(s.courses);
  const existing = new Map(existingRows.map((row) => [row.sourceTitle ?? row.title, row]));

  for (const [position, book] of books.entries()) {
    if (selected.size > 0 && !selected.has(book.key)) continue;

    if (existing.has(book.title) && !replace && !dryRun) {
      console.log(`[${position + 1}/9] ${book.title}: a course already exists, skipping`);
      continue;
    }

    const cacheFile = path.join(CACHE, `${book.key}.txt`);
    if (!fs.existsSync(cacheFile)) throw new Error(`Missing cache text: ${cacheFile}`);
    const sourceText = fs.readFileSync(cacheFile, "utf8");
    const sections = parseTechnicalBookSections(sourceText, {
      startPage: book.startPage,
      endPage: book.endPage,
      maxSections: 60,
    });

    console.log(
      `\n[${position + 1}/9] ${book.title}\n  ${book.words.toLocaleString()} words, ${sections.length} sections, ${book.handsOn ? "hands-on" : "conceptual"} mode`,
    );

    try {
      const draft = buildLocalBookCourse(book, sections);
      const lessons = draft.modules.flatMap((module) => module.lessons);
      for (const lesson of lessons) {
        lessonDraftSchema.parse(lesson);
        if (lesson.sourceRef) sourceRefSchema.parse(lesson.sourceRef);
      }
      const questions = lessons.reduce(
        (sum, lesson) => sum + 1 + (lesson.extraQuestions?.length ?? 0),
        0,
      );
      const stepCount = lessons.reduce((sum, lesson) => sum + (lesson.steps?.length ?? 0), 0);

      console.log(
        `  built ${draft.modules.length} modules, ${lessons.length} lessons, ${questions} questions, ${stepCount} steps`,
      );

      if (dryRun) {
        const preview = path.join(CACHE, `local-course-preview-${book.key}.json`);
        fs.writeFileSync(preview, JSON.stringify(draft, null, 2));
        console.log(`  preview: ${preview}`);
        continue;
      }

      if (replace) {
        const removed = await removeExistingCourses(book.title);
        if (removed) console.log(`  removed ${removed} existing course(s)`);
      }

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
          authoredBy: "local source distillation (no external model)",
          coverageBasis:
            "Every parsed body section is cited by at least one lesson; page ranges come from the parsed book.",
          sectionCount: sections.length,
          coveredSections: sections.length,
          coveredIndexes: sections.map((section) => section.index),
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
        method: "local-source-distillation",
        courseId,
        lessons: lessonIds.length,
        modules: draft.modules.length,
        questions,
        steps: stepCount,
        sections: sections.length,
        generatedAt: new Date().toISOString(),
      };
      const index = report.findIndex((item) => item.key === book.key);
      if (index >= 0) report[index] = entry;
      else report.push(entry);
      saveReport(report);

      console.log(`  ✓ ${lessonIds.length} lessons, ${questions} questions (${courseId})`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const entry: ReportEntry = {
        key: book.key,
        title: book.title,
        method: "local-source-distillation",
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

  console.log("\nDone. Run sync-source-sections.ts to mirror the sections into Postgres.");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
