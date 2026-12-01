import "dotenv/config";
import { eq, inArray } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import {
  BUILD_YOUR_OWN_SOURCE_URL,
  buildYourOwnSources,
} from "./book-courses/build-your-own-sources";

/**
 * Wires the six hand-authored Build Your Own courses to the guide list they
 * were distilled from (codecrafters-io/build-your-own-x).
 *
 * Each course gets one source section containing the guides for its topic, and
 * every lesson citation points at that section. This replaces the old state
 * where the courses had no source sections and citations only had a free-form
 * label, which made the source reader fall back and the locator unusable.
 *
 * Usage: npx tsx src/scripts/sync-build-your-own-sources.ts
 */

function countWords(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

async function main() {
  const db = getDb();

  for (const source of buildYourOwnSources) {
    const [course] = await db
      .select({ id: s.courses.id })
      .from(s.courses)
      .where(eq(s.courses.sourceTitle, source.courseTitle))
      .limit(1);

    if (!course) {
      console.warn(`  ! ${source.courseTitle}: no course row with that source title`);
      continue;
    }

    const lessons = await db
      .select({ id: s.lessons.id })
      .from(s.lessons)
      .where(eq(s.lessons.courseId, course.id));
    const lessonIds = lessons.map((lesson) => lesson.id);

    const citations = lessonIds.length
      ? await db
          .select({ id: s.citations.id, locator: s.citations.locator })
          .from(s.citations)
          .where(inArray(s.citations.lessonId, lessonIds))
      : [];

    await db.transaction(async (tx) => {
      await tx.delete(s.sourceSections).where(eq(s.sourceSections.courseId, course.id));
      await tx.insert(s.sourceSections).values({
        courseId: course.id,
        sectionIndex: 0,
        title: source.sectionTitle,
        text: source.text,
        wordCount: countWords(source.text),
        pageStart: null,
        pageEnd: null,
      });

      await tx
        .update(s.sources)
        .set({ url: BUILD_YOUR_OWN_SOURCE_URL })
        .where(eq(s.sources.courseId, course.id));

      for (const citation of citations) {
        const locator =
          citation.locator && typeof citation.locator === "object"
            ? citation.locator
            : {};
        await tx
          .update(s.citations)
          .set({
            url: BUILD_YOUR_OWN_SOURCE_URL,
            locator: { ...locator, sectionIndexes: [0] },
          })
          .where(eq(s.citations.id, citation.id));
      }
    });

    console.log(
      `  ✓ ${source.courseTitle}: 1 section (${source.guideCount} guides), ` +
        `${citations.length} citation(s) linked`,
    );
  }

  console.log("Done.");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
