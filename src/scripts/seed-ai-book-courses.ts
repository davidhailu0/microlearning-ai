import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { demoUserId } from "@/lib/env";
import { persistCourseDraft } from "@/lib/repo";
import { lessonDraftSchema, sourceRefSchema } from "@/lib/ai/schema";
import type { DraftCourse } from "./book-courses/types";

/**
 * Seeds the nine AI/ML book courses from checked-in JSON. This script does not
 * read `.cache`, parse PDFs, or call a model, so a fresh database can be filled
 * from a clean checkout.
 *
 * Usage:
 *   npx tsx src/scripts/seed-ai-book-courses.ts
 *   npx tsx src/scripts/seed-ai-book-courses.ts --replace
 *   npx tsx src/scripts/seed-ai-book-courses.ts --book hands-on-ml
 *   npx tsx src/scripts/seed-ai-book-courses.ts --dry-run
 */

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
  draft: DraftCourse;
  sections: {
    index: number;
    title: string;
    text: string;
    wordCount: number;
    pageStart?: number;
    pageEnd?: number;
  }[];
};

const DIR = path.resolve(__dirname, "book-courses/ai-books");

function cleanText(text: string) {
  return text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
}

function loadBooks(): ExportedBook[] {
  if (!fs.existsSync(DIR)) throw new Error(`Missing checked-in courses: ${DIR}`);
  return fs
    .readdirSync(DIR)
    .filter((file) => file.endsWith(".json") && file !== "index.json")
    .sort()
    .map((file) => {
      const data = JSON.parse(fs.readFileSync(path.join(DIR, file), "utf8")) as ExportedBook;
      if (!data.key || !data.draft || !Array.isArray(data.sections)) {
        throw new Error(`Malformed checked-in course: ${file}`);
      }
      return data;
    });
}

async function removeExisting(sourceTitle: string) {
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

async function storeSections(courseId: string, book: ExportedBook) {
  const db = getDb();
  await db.transaction(async (tx) => {
    await tx.delete(s.sourceSections).where(eq(s.sourceSections.courseId, courseId));
    for (let start = 0; start < book.sections.length; start += 40) {
      const chunk = book.sections.slice(start, start + 40);
      await tx.insert(s.sourceSections).values(
        chunk.map((section) => ({
          courseId,
          sectionIndex: section.index,
          title: cleanText(section.title),
          text: cleanText(section.text),
          wordCount: section.wordCount,
          pageStart: section.pageStart,
          pageEnd: section.pageEnd,
        })),
      );
    }
  });
}

function validate(book: ExportedBook) {
  const lessons = book.draft.modules.flatMap((module) => module.lessons);
  for (const lesson of lessons) {
    lessonDraftSchema.parse(lesson);
    if (!lesson.sourceRef) throw new Error(`${book.key} / ${lesson.title}: missing citation`);
    sourceRefSchema.parse(lesson.sourceRef);
  }

  const cited = new Set(
    lessons.flatMap((lesson) => lesson.sourceRef?.sectionIndexes ?? []),
  );
  const missing = book.sections
    .map((section) => section.index)
    .filter((index) => !cited.has(index));
  if (missing.length > 0) {
    throw new Error(`${book.key}: ${missing.length} source sections are not cited`);
  }

  const capstones = lessons.filter((lesson) => lesson.title.startsWith("Capstone:"));
  if (book.metadata.handsOn === true && capstones.length !== 1) {
    throw new Error(`${book.key}: expected one capstone, found ${capstones.length}`);
  }
  if (book.metadata.handsOn === false && capstones.length !== 0) {
    throw new Error(`${book.key}: conceptual course must not have a capstone`);
  }
  return lessons;
}

async function main() {
  const args = process.argv.slice(2);
  const replace = args.includes("--replace");
  const dryRun = args.includes("--dry-run");
  const selected = new Set<string>();
  for (let index = 0; index < args.length; index++) {
    if (args[index] === "--book" && args[index + 1]) selected.add(args[index + 1]);
  }

  const books = loadBooks();
  if (selected.size > 0) {
    const known = new Set(books.map((book) => book.key));
    for (const key of selected) {
      if (!known.has(key)) throw new Error(`Unknown book key: ${key}`);
    }
  }

  const db = getDb();
  const existing = new Map(
    (
      await db
        .select({ id: s.courses.id, sourceTitle: s.courses.sourceTitle })
        .from(s.courses)
    ).map((row) => [row.sourceTitle, row]),
  );

  let seeded = 0;
  for (const book of books) {
    if (selected.size > 0 && !selected.has(book.key)) continue;
    const lessons = validate(book);
    const questions = lessons.reduce(
      (sum, lesson) => sum + 1 + (lesson.extraQuestions?.length ?? 0),
      0,
    );
    const steps = lessons.reduce((sum, lesson) => sum + (lesson.steps?.length ?? 0), 0);
    console.log(
      `\n${book.title}\n  ${book.draft.modules.length} modules, ${lessons.length} lessons, ${questions} questions, ${steps} steps, ${book.sections.length} sections`,
    );

    if (existing.has(book.sourceTitle) && !replace) {
      console.log("  a course already exists; pass --replace to rebuild it");
      continue;
    }
    if (dryRun) {
      console.log("  dry run: validated, not written");
      continue;
    }

    if (replace) {
      const removed = await removeExisting(book.sourceTitle);
      if (removed) console.log(`  removed ${removed} existing course(s)`);
    }

    const { courseId, lessonIds } = await persistCourseDraft({
      draft: book.draft as never,
      userId: demoUserId,
      sourceKind: book.sourceKind,
      sourceTitle: book.sourceTitle,
      sourceAuthor: book.sourceAuthor,
      wordCount: book.wordCount,
      charCount: book.charCount,
      isCurated: false,
      metadata: book.metadata,
    });
    await storeSections(courseId, book);
    seeded += 1;
    console.log(`  ✓ ${lessonIds.length} lessons, ${questions} questions (${courseId})`);
  }

  console.log(`\nDone. Seeded ${seeded} course(s) from checked-in JSON.`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
