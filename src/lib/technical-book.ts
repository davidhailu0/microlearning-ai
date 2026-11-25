import type { SourceSection } from "./ingest";

type TechnicalSectionOptions = {
  startPage: number;
  endPage?: number;
  maxSections?: number;
};

function countWords(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function pageParts(text: string) {
  const pages: { number: number; body: string }[] = [];
  const pattern = /\[page (\d+)\]\n([\s\S]*?)(?=\n\n\[page \d+\]|$)/g;
  for (const match of text.matchAll(pattern)) {
    pages.push({ number: Number(match[1]), body: match[2].trim() });
  }
  return pages;
}

function headingFor(body: string) {
  const lines = body
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .filter((line) => !/^OceanofPDF\.com$/i.test(line))
    .slice(0, 12);

  for (const line of lines) {
    if (/^(chapter|part)\b/i.test(line) && line.length >= 8 && line.length <= 120) {
      return line;
    }
    if (
      /^\d+(?:\.\d+)+\s+[A-Z][\w ,:’'()\-/&]+$/.test(line) &&
      line.length >= 8 &&
      line.length <= 120
    ) {
      return line;
    }
    if (
      line.length >= 8 &&
      line.length <= 80 &&
      /^[A-Z0-9][A-Z0-9 \-–:’'()/&]+$/.test(line) &&
      line.split(" ").length <= 10
    ) {
      return line;
    }
    // A chapter opening often uses a short title line without a number. Avoid
    // body prose, which usually contains a comma or starts like a sentence.
    if (
      line.length >= 12 &&
      line.length <= 80 &&
      !/[,.!?;:]$/.test(line) &&
      !/^(A|An|The|This|These|That|Those|In|If|For|When|While|Once|Rather|Similarly|Finally|We|You|It|There|Today|Now)\b/i.test(
        line,
      ) &&
      !line.includes(",") &&
      /^[A-Z][A-Za-z0-9 ’'\-–:()/&]+$/.test(line) &&
      line.split(" ").length <= 10
    ) {
      return line;
    }
  }

  return null;
}

/**
 * Technical PDFs often have unreliable bookmarks and table-of-contents text.
 * Instead of trusting the PDF outline, this keeps every body page in one
 * contiguous pass and groups pages into teachable source chunks. No page is
 * dropped, and the page range is always an exact citation.
 */
export function parseTechnicalBookSections(
  text: string,
  options: TechnicalSectionOptions,
): SourceSection[] {
  const pages = pageParts(text).filter(
    (page) =>
      page.number >= options.startPage &&
      page.number <= (options.endPage ?? Number.MAX_SAFE_INTEGER) &&
      page.body.length > 0,
  );
  if (pages.length === 0) return [];

  const totalWords = pages.reduce((sum, page) => sum + countWords(page.body), 0);
  const maxSections = options.maxSections ?? 60;
  const targetWords = Math.max(
    3_500,
    Math.min(7_000, Math.ceil(totalWords / Math.max(1, maxSections - 5))),
  );

  const groups: { pages: typeof pages; words: number }[] = [];
  let group: typeof pages = [];
  let words = 0;

  const flush = () => {
    if (group.length === 0) return;
    groups.push({ pages: group, words });
    group = [];
    words = 0;
  };

  for (const page of pages) {
    const pageWords = countWords(page.body);
    if (group.length > 0 && words + pageWords > targetWords) flush();
    group.push(page);
    words += pageWords;
  }
  flush();

  // Safety valve: if a book has unusually short pages, merge adjacent groups
  // rather than exceed the schema's ten-section module limit.
  while (groups.length > maxSections) {
    const merged: typeof groups = [];
    for (let index = 0; index < groups.length; index += 2) {
      const pair = groups.slice(index, index + 2);
      merged.push({
        pages: pair.flatMap((item) => item.pages),
        words: pair.reduce((sum, item) => sum + item.words, 0),
      });
    }
    groups.splice(0, groups.length, ...merged);
  }

  return groups.map((item, index) => {
    const first = item.pages[0];
    const last = item.pages[item.pages.length - 1];
    const body = item.pages
      .map((page) => `[page ${page.number}]\n${page.body}`)
      .join("\n\n");
    const heading = headingFor(item.pages[0].body);
    const range =
      first.number === last.number
        ? `page ${first.number}`
        : `pages ${first.number}–${last.number}`;
    return {
      index,
      title: heading ? `${heading} — ${range}` : `Part ${index + 1} — ${range}`,
      text: body,
      wordCount: item.words,
      pageStart: first.number,
      pageEnd: last.number,
    };
  });
}
