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

/**
 * Index and glossary pages have almost no sentence punctuation: they are
 * comma-separated entries rather than prose.
 */
function looksLikeIndexPage(body: string) {
  const lines = body
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (lines.length < 5) return false;
  const head = lines.slice(0, 3).join(" ");
  if (/\b(index|glossary)\b/i.test(head) && head.length < 60) return true;
  const periods = (body.match(/[.!?]/g) ?? []).length;
  const perThousand = (1000 * periods) / Math.max(1, body.length);
  const commaLines = lines.filter((line) => /,\s/.test(line)).length / lines.length;
  const shortLines = lines.filter((line) => line.length <= 100).length / lines.length;
  return perThousand < 3 && commaLines > 0.5 && shortLines > 0.85;
}

/** Promotional/back-cover pages are not part of the book's argument. */
function looksLikePromoPage(body: string) {
  const lines = body
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (lines.length === 0) return true;
  if (/^oceanofpdf\.com$/i.test(lines[0])) return true;
  return lines
    .slice(0, 3)
    .some((line) =>
      /^(other books|join our community|subscribe|about the authors?|colophon|credits)\b/i.test(
        line,
      ),
    );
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
 * contiguous pass and groups pages into teachable source chunks. Page ranges
 * are exact citations; trailing index/glossary and promotional pages are not
 * body content and are skipped.
 */
export function parseTechnicalBookSections(
  text: string,
  options: TechnicalSectionOptions,
): SourceSection[] {
  const parsedPages = pageParts(text).filter(
    (page) =>
      page.number >= options.startPage &&
      page.number <= (options.endPage ?? Number.MAX_SAFE_INTEGER) &&
      page.body.length > 0,
  );
  if (parsedPages.length === 0) return [];

  // Keep the grouping budget based on the full page range so that removing
  // trailing back matter does not reshuffle earlier section boundaries.
  const totalWords = parsedPages.reduce((sum, page) => sum + countWords(page.body), 0);

  // A book's index/glossary runs to the end, so drop everything from the first
  // index page. Only look in the final 40% to avoid mistaking a mid-book
  // glossary or table for back matter. Promotional pages are removed
  // individually because real content can follow them.
  const lastPage = parsedPages[parsedPages.length - 1].number;
  let indexStart = -1;
  for (let index = 0; index < parsedPages.length; index++) {
    const page = parsedPages[index];
    if (page.number < lastPage * 0.6 || !looksLikeIndexPage(page.body)) continue;
    // Require a second index page (or the final page) so a single table-heavy
    // body page cannot truncate the rest of the book.
    if (index === parsedPages.length - 1 || looksLikeIndexPage(parsedPages[index + 1].body)) {
      indexStart = index;
      break;
    }
  }
  const bodyPages = indexStart >= 0 ? parsedPages.slice(0, indexStart) : parsedPages;
  const pages = bodyPages.filter((page) => !looksLikePromoPage(page.body));
  if (pages.length === 0) return [];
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
