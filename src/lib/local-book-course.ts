import type { SourceSection } from "./ingest";
import type { CourseDraft, LessonDraft, ModuleDraft } from "./ai/schema";
import {
  aiBookLessonOverrides,
  aiBookLessonTitles,
  aiBookModuleTitles,
  type AuthoredLesson,
} from "./ai-book-lesson-overrides";
import { aiBookCapstones } from "./ai-book-capstones";

export type LocalBook = {
  key: string;
  title: string;
  author: string;
  level: "beginner" | "intermediate" | "advanced";
  handsOn: boolean;
  startPage: number;
  endPage: number;
  words: number;
  chars: number;
  sections: number;
};

type BookPresentation = {
  description: string;
  category: string;
  coverEmoji: string;
  tags: string[];
};

type Unit = {
  index: number;
  text: string;
  code: boolean;
  table: boolean;
  score: number;
};

type Seed = {
  section: SourceSection;
  index: number;
  title: string;
  keyPhrase: string;
  objective: string;
  hook: string;
  paragraphs: string[];
  claims: string[];
  takeaway: string;
  diagram: LessonDraft["diagram"];
  steps?: LessonDraft["steps"];
  estimatedMinutes: number;
  authored?: AuthoredLesson;
};

const PRESENTATION: Record<string, BookPresentation> = {
  "ai-engineering": {
    description:
      "A practical course in building applications on foundation models: evaluation, prompting, retrieval, finetuning, inference optimization, and production architecture.",
    category: "AI",
    coverEmoji: "🛠️",
    tags: ["AI engineering", "foundation models", "RAG", "evaluation", "production"],
  },
  "statistical-learning": {
    description:
      "A working course in statistical learning: regression, classification, resampling, regularization, trees, support vector machines, unsupervised learning, and deep learning, with Python labs.",
    category: "Machine Learning",
    coverEmoji: "📈",
    tags: ["statistical learning", "regression", "classification", "Python", "model selection"],
  },
  "build-llm-from-scratch": {
    description:
      "Build a GPT-style language model from first principles: tokenization, attention, transformer blocks, pretraining, finetuning, and instruction alignment.",
    category: "AI",
    coverEmoji: "🧱",
    tags: ["LLM", "transformers", "attention", "pretraining", "finetuning"],
  },
  "building-llms-production": {
    description:
      "Turn LLM prototypes into products: prompt engineering, retrieval-augmented generation, agents, evaluation, deployment, cost, latency, and safety.",
    category: "AI",
    coverEmoji: "🚀",
    tags: ["LLM", "RAG", "agents", "evaluation", "deployment"],
  },
  "deep-learning": {
    description:
      "A rigorous course in deep learning: linear algebra, backpropagation, regularization, optimization, convolutional networks, sequence models, and generative models.",
    category: "AI",
    coverEmoji: "🧠",
    tags: ["deep learning", "neural networks", "backpropagation", "CNN", "generative models"],
  },
  "designing-ml-systems": {
    description:
      "Design machine learning systems that survive production: data engineering, feature pipelines, evaluation, deployment, monitoring, drift, and iteration.",
    category: "Machine Learning",
    coverEmoji: "🏗️",
    tags: ["ML systems", "data engineering", "deployment", "monitoring", "MLOps"],
  },
  "hands-on-ml": {
    description:
      "Learn machine learning by building: end-to-end projects with scikit-learn, Keras, and TensorFlow, from regression and trees to deep learning and deployment.",
    category: "Machine Learning",
    coverEmoji: "🐍",
    tags: ["scikit-learn", "TensorFlow", "Keras", "deep learning", "projects"],
  },
  "llm-engineers-handbook": {
    description:
      "An end-to-end LLM engineering course: data, training, fine-tuning, evaluation, RAG, agents, inference, deployment, and production operations.",
    category: "AI",
    coverEmoji: "📚",
    tags: ["LLM", "fine-tuning", "RAG", "agents", "MLOps"],
  },
  "prompt-engineering-llms": {
    description:
      "Design reliable prompts and LLM applications: task decomposition, context, structured output, evaluation, tool use, and production patterns.",
    category: "AI",
    coverEmoji: "✍️",
    tags: ["prompt engineering", "LLM", "evaluation", "structured output", "applications"],
  },
};

const BUILD_BOOKS = new Set([
  "build-llm-from-scratch",
  "hands-on-ml",
  "llm-engineers-handbook",
  "building-llms-production",
]);

const STOP = new Set(
  "a about above after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not now of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours yourself yourselves".split(
    " ",
  ),
);

const GENERIC_TITLE =
  /^(part|section|chapter)\s*(?:\d+|[ivx]+)[.:]?\s*$|^[\d\s.\-–—:]+$/i;

const GENERIC_TERMS = new Set([
  "model",
  "models",
  "data",
  "dataset",
  "datasets",
  "learning",
  "system",
  "systems",
  "example",
  "examples",
  "function",
  "functions",
  "network",
  "networks",
  "method",
  "methods",
  "problem",
  "problems",
  "chapter",
  "section",
  "value",
  "values",
  "result",
  "results",
  "training",
  "test",
  "validation",
  "set",
  "sets",
  "device",
  "bibliography",
  "approach",
  "using",
  "used",
  "work",
  "works",
  "need",
  "needs",
  "case",
  "cases",
  "time",
  "way",
  "ways",
]);

function stripControl(text: string) {
  return text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
}

function tidy(text: string) {
  return stripControl(text).replace(/\s+/g, " ").trim();
}

function clip(text: string, max: number) {
  const clean = tidy(text);
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const sentence = cut.lastIndexOf(". ");
  if (sentence > max * 0.55) return `${cut.slice(0, sentence + 1).trimEnd()}…`;
  return `${cut.trimEnd()}…`;
}

function clipCode(text: string, max: number) {
  const clean = stripControl(text).replace(/\r/g, "").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

/** End a paragraph on a sentence boundary instead of cutting mid-clause. */
function completeParagraph(text: string) {
  const value = tidy(stripRunningHeader(text))
    .replace(/\s*\|\s*\d{1,4}\s*$/, "")
    .trim();
  if (!value) return value;
  if (/[.!?…]["')\]]?$/.test(value)) return value;
  const boundary = value.match(/^[\s\S]*[.!?]["')\]]?/);
  if (boundary && boundary[0].trim().length >= 160) return boundary[0].trim();
  return `${value}…`;
}

function words(text: string) {
  return text.toLowerCase().match(/[a-z][a-z0-9'-]{2,}/g) ?? [];
}

/** Words that come from footnotes, URLs, tables, or code rather than the prose. */
const NOISE_TERMS = new Set([
  "http",
  "https",
  "www",
  "oreil",
  "arxiv",
  "doi",
  "isbn",
  "pdf",
  "figure",
  "fig",
  "table",
  "equation",
  "page",
  "pages",
  "chapter",
  "section",
  "part",
  "copyright",
  "oceanofpdf",
  "press",
  "journal",
  "vol",
  "pp",
  "et",
  "al",
  "com",
  "org",
  "edu",
  "html",
  "available",
  "online",
  "retrieved",
  "book",
  "books",
]);

function isNoiseWord(word: string) {
  return NOISE_TERMS.has(word) || /\d/.test(word);
}

function normalizeHeading(line: string) {
  return line
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function significant(text: string) {
  return words(text).filter((word) => !STOP.has(word) && word.length > 3);
}

function titleCase(text: string) {
  return text
    .split(/\s+/)
    .map((word, index) =>
      index > 0 && ["and", "of", "for", "the", "to", "in", "with"].includes(word)
        ? word
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(" ");
}

/** Keep acronyms and product spellings (LoRA, MongoDB, CIFAR) from the source. */
function smartCase(text: string) {
  return text
    .split(/\s+/)
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (index > 0 && ["and", "of", "for", "the", "to", "in", "with"].includes(lower)) {
        return lower;
      }
      if (/[A-Z]/.test(word.slice(1))) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

function sourcePhrase(phrase: string, text: string) {
  const escaped = phrase
    .split(/\s+/)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("\\s+");
  const matches = text.match(new RegExp(`\\b${escaped}\\b`, "gi")) ?? [];
  // Prefer the spelling that preserves the most capitals (LoRA, CIFAR) when
  // the word also appears in normal sentence case.
  return matches.sort((a, b) => (b.match(/[A-Z]/g) ?? []).length - (a.match(/[A-Z]/g) ?? []).length)[0] ?? phrase;
}

function isPageNoise(line: string) {
  return (
    /^\[page \d+\]$/i.test(line) ||
    /^\d+\s*\|/.test(line) ||
    /^chapter\s+\d+\s*\|/i.test(line) ||
    /^\d+$/.test(line) ||
    /^(chapter|part)\s+\d+$/i.test(line) ||
    /^oceanofpdf/i.test(line) ||
    /^(figure|table|equation)\s+\d+[-.]\d+/i.test(line)
  );
}

function cleanLines(text: string) {
  return text
    .split("\n")
    .map((line) => stripControl(line).trim())
    .filter(Boolean)
    .filter((line) => !isPageNoise(line))
    .filter((line) => !/^(isbn|copyright|all rights reserved|printed in|www\.|https?:\/\/)/i.test(line));
}

function cleanBlock(block: string) {
  const lines = cleanLines(block);
  let joined = "";
  for (const line of lines) {
    if (!joined) {
      joined = line;
    } else if (/[A-Za-z]-$/.test(joined) && /^[a-z]/.test(line)) {
      // PDF line breaks split words: "rela-\ntionships" -> "relationships".
      joined = `${joined.slice(0, -1)}${line}`;
    } else {
      joined = `${joined} ${line}`;
    }
  }
  return tidy(joined);
}

function sentenceParts(text: string) {
  const sentences = text.match(/[^.!?]+[.!?]+["')\]]?/g) ?? [text];
  return sentences.map((sentence) => tidy(sentence)).filter(Boolean);
}

function splitLongBlock(block: string) {
  if (block.length <= 1_100) return [block];
  const parts: string[] = [];
  let current = "";
  for (const sentence of sentenceParts(block)) {
    const next = current ? `${current} ${sentence}` : sentence;
    if (next.length > 850 && current) {
      parts.push(current);
      current = sentence;
    } else {
      current = next;
    }
  }
  if (current) parts.push(current);
  return parts;
}

function isCodeLine(line: string) {
  return (
    /^(>>>|\$ |pip install|python |import |from .+ import |def |class |return |print\(|model\.|torch\.|tf\.|np\.|pd\.|plt\.|sklearn|keras|const |let |var |function\s+\w+\s*\(|async |await |public\s+(class|static|void|interface|final)\b|private\s+(class|static|void|final)\b|fn |let mut|SELECT |CREATE |npm |npx |git )/.test(
      line,
    ) ||
    /^(if|for|while|with|elif|else)\b.*:$/.test(line) ||
    /^[A-Za-z_][\w.]*\s*=\s*[^=]/.test(line)
  );
}

function looksLikeCode(text: string) {
  const lines = text.split(/\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) return false;
  const codeLines = lines.filter(isCodeLine);
  const symbolRatio = (text.match(/[={}<>]/g) ?? []).length / Math.max(1, text.length);
  const startsWithFormula = /^[ˆ\w\s()]*=\s/.test(text) && /[ˆσθ]|\bEquation\b/.test(text);
  return codeLines.length / lines.length > 0.2 || symbolRatio > 0.012 || startsWithFormula;
}

/** Blocks made mostly of numbers and commas are tables or figure labels. */
function looksLikeTable(text: string) {
  const chars = Math.max(1, text.length);
  const digits = (text.match(/[0-9]/g) ?? []).length;
  const periods = (text.match(/[.!?]/g) ?? []).length;
  const commas = (text.match(/,/g) ?? []).length;
  const periodsPer1000 = (1000 * periods) / chars;
  return (
    (digits / chars > 0.05 && periodsPer1000 < 22) ||
    (commas / chars > 0.05 && periodsPer1000 < 10)
  );
}

const EXTRACTED_JUNK =
  /(In \[\d+\]|Out\[\d+\]|tensor\(|Size\(|\bdef \w+\(|\bclass \w+\(|\bimport \w+|print\(|torch\.|tf\.|np\.|pd\.|plt\.|fit_transform|summary \[|\bcoef\b|std err|p-value|https?:|www\.|\.com\/|et al\.|arXiv|reproduced|authorization|Figure \d|Table \d|CHAPTER \d|\bEquation \d)/;

/** Prose sentences from these books should not read like code, tables, or citations. */
function isExtractedJunk(text: string) {
  const value = text.trim();
  if (value.length < 40) return true;
  if (EXTRACTED_JUNK.test(value)) return true;
  if (/…$/.test(value)) return true;
  if (/^[a-z]/.test(value)) return true;
  if (!/[A-Za-z]{3,}/.test(value)) return true;
  if ((value.match(/[0-9]/g) ?? []).length / Math.max(1, value.length) > 0.08) return true;
  if ((value.match(/,/g) ?? []).length >= 6 && (value.match(/[.!?]/g) ?? []).length <= 1)
    return true;
  // Code fragments that survived the line-based checks.
  if (/\b[A-Za-z_]\w*\s*=\s*[^=]/.test(value)) return true;
  if (/\b[a-z]+_[a-z_]+\b/.test(value)) return true;
  if (/\b(array|tensor)\(|[\[\]{}]/.test(value) && /[=()]/.test(value)) return true;
  if (/^(warning|note|tip)\b/i.test(value)) return true;
  // Display equations and their inline fragments.
  if (/[∑ˆθφϕ]/.test(value)) return true;
  if (/\b(upward|downward) arrow\b/i.test(value)) return true;
  if (/\b[a-z]\s*\(\s*\d+\s*\)/.test(value)) return true;
  if (/^(large|small|left|right|top|bottom)\b/i.test(value)) return true;
  if (/[αβγλθμσ]\s*[=*]|=\s*[αβγλθμσ]/.test(value)) return true;
  // Figure/table references read as captions, not lessons.
  if (/\b(shown in|left panel|right panel|as can be seen|this figure|the figure|in the table)\b/i.test(value))
    return true;
  // Cross-references ("as depicted in figure 2", "see chapter 4") point at
  // material instead of stating it, so they make poor claims and card backs.
  if (/\b(figure|table|chapter|section|listing)\s+\d/i.test(value)) return true;
  // Code walk-throughs and installation steps are not prose claims.
  if (/\b(pip install|importlib|following code|code snippet|source code)\b/i.test(value))
    return true;
  if (/\b[A-Za-z_]\w*\(\)/.test(value)) return true;
  if (/\b[A-Za-z]\w*Dataset\b/.test(value)) return true;
  // Sentinel values such as the -100 ignore index, and fragments that lost a
  // closing parenthesis or end on a stray footnote number.
  if (/\s-\d{2,}\b/.test(value)) return true;
  if ((value.match(/\(/g)?.length ?? 0) !== (value.match(/\)/g)?.length ?? 0)) return true;
  if (/[\s,]\d+\.$/.test(value)) return true;
  return false;
}

/** Code markers that survive block-level detection inside mixed prose/code units. */
const CODE_LIKE =
  /(In \[\d+\]|Out\[\d+\]|\bimport\s+[A-Za-z_][\w.]*|\bfrom\s+[A-Za-z_][\w.]*\s+import\b|\b(?:def|class)\s+[A-Za-z_]\w*|\bprint\s*\(|\b(?:tensor|Size|sum|len|range|exp|log|max|min)\s*\(|\b[A-Za-z_]\w*\(|\b[A-Za-z]\w*_[A-Za-z]\w*|\b[A-Za-z_]\w*\.\s+[A-Za-z_]\w*|\b[A-Za-z_]\w*\.\s*(?:shape|strip|append|encode|sum|size|log|exp|item|to|detach|numpy|tolist)\b|\b[\w.]+\.\w+\s*\(|\b(?:torch|tensorflow|tf|numpy|np|pandas|pd|matplotlib|plt|sklearn|keras|pydantic|openai)\b\.|fit_transform|summary\s*\[|https?:\/\/|www\.|\b\d+\.\s+\d+\b)/i;

function isCodeLike(text: string) {
  const value = text.trim();
  if (!value) return true;
  if (CODE_LIKE.test(value)) return true;
  if (!/[A-Za-z]{3,}/.test(value)) return true;
  // PDF extraction leaves mid-sentence fragments that begin with punctuation,
  // digits, or a lowercase word. They read like table cells, not prose.
  if (/^[\s("'“‘\-–—0-9]/.test(value)) return true;
  if (/^[a-z]/.test(value)) return true;
  if (/^(warning|note|tip|sample text)\b/i.test(value)) return true;
  if (/\bSample text\b|…"/i.test(value)) return true;
  if ((value.match(/\(/g)?.length ?? 0) !== (value.match(/\)/g)?.length ?? 0)) return true;
  if (!/[.!?…]["'”’)\]]?$/.test(value)) return true;
  // Assignment fragments such as "accuracy = 0.9" are code or pseudocode,
  // not sentences that explain an idea.
  if (/\b[A-Za-z_]\w*\s*=\s*[^=]/.test(value)) return true;
  if ((value.match(/[={}[\]]/g) ?? []).length / Math.max(1, value.length) > 0.03) return true;
  return false;
}

/** Keep only prose sentences from a unit that also contains code listings. */
function proseFromUnit(text: string) {
  const sentences = sentenceParts(text)
    .map(stripRunningHeader)
    .filter((sentence) => sentence.length >= 40 && sentence.split(/\s+/).length >= 6)
    .filter((sentence) => !isCodeLike(sentence))
    .filter(
      (sentence) =>
        !/^(chapter|appendix|listing|figure|table|source|note|outputs?|inputs?)\b/i.test(sentence),
    )
    .filter((sentence) => !/^\d+[).]\s/.test(sentence));
  const prose = sentences.join(" ").trim();
  if (prose.length < 120) return null;
  return completeParagraph(clip(prose, 760));
}

/** Running headers are repeated chapter names printed above the body text. */
function stripRunningHeader(text: string) {
  return text
    .replace(/^\d{1,4}\s+(?=[A-Z0-9])/, "")
    // "PROBABILITY AND INFORMATION THEORY When ..."
    .replace(/^(?:[A-Z][A-Z0-9&'’.:-]{1,}(?:\s+|$)){2,6}(?=[A-Z][a-z])/, "")
    // "PRACTICAL METHODOLOGY network designed ..." and
    // "SEQUENCE MODELING: RECURRENT AND RECURSIVE NETS internal ..."
    .replace(/^(?:[A-Z][A-Z0-9&'’.:-]{3,}\s+)(?:[A-Z][A-Z0-9&'’.:-]{1,}\s+){1,5}(?=[a-z])/, "")
    .replace(/^(?:[A-Z][A-Z0-9&'’.:-]{1,}(?:\s+|$)){2,6}(?=[^a-z]|$)/, "")
    // "APPLICATIONS system can ..."
    .replace(/^[A-Z][A-Z0-9&'’.:-]{5,}(?=\s+[a-z])/, "")
    .trim();
}

function stripLeadingHeading(text: string, title: string) {
  const clean = text.replace(/^[\s:–—-]+/, "");
  if (title.length >= 6 && clean.toLowerCase().startsWith(title.toLowerCase())) {
    return clean.slice(title.length).replace(/^[\s:–—-]+/, "");
  }
  return clean;
}

function unitsFor(section: SourceSection): Unit[] {
  const title = titleFor(section);
  let first = true;
  const blocks = section.text
    .split(/\n{2,}/)
    .map((block) => cleanBlock(block))
    .filter((block) => block.length >= 100 && block.length <= 3_500)
    .flatMap((block) => splitLongBlock(block))
    .filter((block) => !/^(references|bibliography|index)\b/i.test(block))
    .map((block) => {
      if (!first) return block;
      first = false;
      return stripLeadingHeading(block, title);
    });

  const frequency = new Map<string, number>();
  for (const block of blocks) {
    for (const word of significant(block)) {
      frequency.set(word, (frequency.get(word) ?? 0) + 1);
    }
  }

  return blocks.map((text, index) => {
    const code = looksLikeCode(text);
    const table = !code && looksLikeTable(text);
    let score = Math.min(5, text.length / 220);
    if (index < 3) score += 2.5;
    if (/\b(is|are|means|because|therefore|however|important|key|must|should|allows|enables|requires|for example|in practice)\b/i.test(text)) {
      score += 1.8;
    }
    if (/\b(step|first|second|third|finally|procedure|implement|build|train|evaluate|deploy)\b/i.test(text)) {
      score += 1.1;
    }
    if (code) score -= 3;
    if (table) score -= 2.2;
    if (/^(note|warning|tip)\b/i.test(text)) score += 0.6;
    if (/^(figure|table|source|see |from )/i.test(text)) score -= 1.2;
    score += significant(text).reduce((sum, word) => sum + (frequency.get(word) ?? 0), 0) / 80;
    return { index, text, code, table, score };
  });
}

function similarity(a: string, b: string) {
  const left = new Set(significant(a));
  const right = new Set(significant(b));
  if (left.size === 0 || right.size === 0) return 0;
  let shared = 0;
  for (const word of left) if (right.has(word)) shared++;
  return shared / Math.max(left.size, right.size);
}

function selectUnits(units: Unit[], desired: number) {
  const prose = units.filter((unit) => !unit.code && !unit.table);
  const pool = prose.length >= 2 ? prose : units;
  if (pool.length === 0) return [];
  const chosen: Unit[] = [];
  const add = (unit: Unit | undefined) => {
    if (!unit || chosen.includes(unit)) return;
    if (chosen.some((existing) => similarity(existing.text, unit.text) > 0.52)) return;
    chosen.push(unit);
  };
  add(pool[0]);
  for (const unit of [...pool].sort((a, b) => b.score - a.score)) {
    add(unit);
    if (chosen.length >= desired) break;
  }
  const last = pool[pool.length - 1];
  if (chosen.length < desired && last) add(last);
  return chosen.sort((a, b) => a.index - b.index);
}

const GENERIC_HEADING =
  /^(cleanup|summary|references|bibliography|exercises|appendix|preface|acknowledgments|index|contents|warning|note|tip)$/i;

function findHeading(text: string, skip?: Set<string>) {
  // Only trust headings near the start of the chunk. Headings later in a
  // chunk are arbitrary subsections (or chart/code labels), not its topic.
  const lines = cleanLines(text).slice(0, 40);
  for (const line of lines) {
    if (/^(chapter|part)\s+\d+$/i.test(line)) continue;
    if (/^(note|warning|tip|figure|table|equation|summary|key terms)$/i.test(line)) continue;
    if (skip?.has(normalizeHeading(line))) continue;
    if (
      line.length >= 7 &&
      line.length <= 72 &&
      /^[A-Z0-9]/.test(line) &&
      /[A-Za-z]{3,}/.test(line) &&
      /^[A-Z0-9][A-Za-z0-9 ,:'’&/–-]+$/.test(line) &&
      !/\d/.test(line) &&
      !/[.!?;:]$/.test(line) &&
      !/[:()]/.test(line) &&
      !/[-–—…]$/.test(line) &&
      !/[|{}<>=_]/.test(line) &&
      !/https?:|www\.|oreil|@/i.test(line) &&
      !isSentenceTitle(line) &&
      line.split(/\s+/).length <= 7
    ) {
      return line;
    }
  }
  return null;
}

function keyPhrase(text: string, limit = 2) {
  const tokens = words(text).filter((word) => !STOP.has(word) && !isNoiseWord(word));
  if (tokens.length === 0) return "";
  const counts = new Map<string, number>();
  for (let index = 0; index < tokens.length; index++) {
    const unigram = tokens[index];
    if (unigram.length > 3 && !GENERIC_TERMS.has(unigram)) {
      counts.set(unigram, (counts.get(unigram) ?? 0) + 0.8);
    }
    const next = tokens[index + 1];
    if (next) {
      const bigram = `${unigram} ${next}`;
      if (
        !GENERIC_TERMS.has(unigram) &&
        !GENERIC_TERMS.has(next) &&
        !/(figure|table|chapter|section|page|example|using|used|following|shown)/.test(bigram)
      ) {
        counts.set(bigram, (counts.get(bigram) ?? 0) + 3);
      }
    }
  }
  const entries = [...counts.entries()].filter(([phrase]) => phrase.split(" ").length <= limit);
  const phrase = entries.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return phrase ? smartCase(sourcePhrase(phrase[0], text)) : "";
}

const TITLE_ACRONYMS = new Set([
  "AI",
  "ML",
  "DL",
  "LLM",
  "LLMS",
  "GPT",
  "CNN",
  "RNN",
  "GAN",
  "API",
  "GPU",
  "CPU",
  "RAG",
  "SVM",
  "PCA",
  "LDA",
  "QDA",
  "KNN",
  "MLP",
  "KV",
  "CIFAR",
  "MNIST",
  "BART",
  "GRU",
  "LSTM",
  "HNSW",
  "BM25",
  "TTFT",
  "TPOT",
  "LSTM",
  "BERT",
  "NLP",
  "SQL",
  "JSON",
  "HTTP",
  "URL",
  "ID",
  "TF",
  "DB",
  "MLOPS",
  "RL",
  "ARES",
  "ORM",
  "CRUD",
  "PDF",
  "CSV",
  "BPE",
  "PEFT",
  "RLHF",
  "DPO",
  "SFT",
  "MOE",
  "MHA",
  "FFN",
  "REST",
  "AWS",
  "GCP",
  "CI",
  "CD",
  "RAM",
]);
const TITLE_JOINERS = new Set([
  "and",
  "of",
  "for",
  "the",
  "to",
  "in",
  "with",
  "on",
  "at",
  "by",
  "as",
  "or",
  "via",
  "versus",
  "a",
]);

const ACRONYM_CASE = new Map([
  ["MLOPS", "MLOps"],
  ["LLMS", "LLMs"],
  ["ARES", "ARES"],
]);

function titleWord(word: string): string {
  const wrapped = word.match(/^([^A-Za-z0-9]*)([A-Za-z0-9-]+)([^A-Za-z0-9]*)$/);
  const prefix = wrapped?.[1] ?? "";
  const suffix = wrapped?.[3] ?? "";
  const core = wrapped?.[2] ?? word;
  if (prefix || suffix) return `${prefix}${titleWord(core)}${suffix}`;
  if (/\d/.test(word)) return word;
  if (TITLE_ACRONYMS.has(word.toUpperCase())) {
    return ACRONYM_CASE.get(word.toUpperCase()) ?? word.toUpperCase();
  }
  const parts = word.split("-");
  return parts
    .map((part) => {
      if (!part) return part;
      if (/[a-z]/.test(part) && /[A-Z]/.test(part.slice(1))) return part;
      if (/^[A-Z]+$/.test(part)) {
        return part.length > 4 || !TITLE_ACRONYMS.has(part)
          ? part.charAt(0) + part.slice(1).toLowerCase()
          : part;
      }
      if (/^[A-Z]/.test(part)) return part;
      return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
    })
    .join("-");
}

/** Normalize extracted headings that arrive in caps or with print artifacts. */
function normalizeTitle(value: string) {
  const words = tidy(value).split(/\s+/);
  let title = words
    .map((word, index) => {
      const lower = word.toLowerCase();
      const startsClause = index === 0 || /[:–—]$/.test(words[index - 1] ?? "");
      if (!startsClause && TITLE_JOINERS.has(lower)) return lower;
      return titleWord(word);
    })
    .join(" ");
  // Trailing page references and dangling conjunctions come from print line
  // breaks rather than from the heading itself.
  title = title.replace(/\s+\d{1,4}$/, "");
  for (let pass = 0; pass < 3; pass++) {
    const next = title
      .replace(/[\s,;:–—-]+$/, "")
      .replace(/\s+(?:and|or|for|with|of|the|in|on|to|from|by|as|at|using|via)$/i, "")
      .trim();
    if (next === title) break;
    title = next;
  }
  return title.trim();
}

function shortenTitle(value: string) {
  const trimmed = value.trim();
  if (trimmed.split(/\s+/).length <= 7 && trimmed.length <= 72) return trimmed;
  const cleaned = trimmed.replace(/\s+\d{1,4}$/, "");

  // Chapter headings often list several subtopics. Keep the leading clauses
  // instead of discarding the whole heading as a sentence.
  const clauses = cleaned
    .split(/,\s+|\s+and\s+/i)
    .map((clause) => clause.replace(/^and\s+/i, "").trim())
    .filter(Boolean);
  let out = "";
  for (const clause of clauses) {
    const next = out ? `${out}, ${clause}` : clause;
    if (out && (next.length > 60 || next.split(/\s+/).length > 7)) break;
    out = next;
  }
  return out || cleaned;
}

function titleFor(section: SourceSection, skip?: Set<string>) {
  const unusable = (value: string) =>
    !value ||
    /^[a-z]/.test(value) ||
    GENERIC_TITLE.test(value) ||
    value.length < 6 ||
    value.split(/\s+/).length > 14 ||
    isSentenceTitle(value) ||
    /[-–—…]$/.test(value) ||
    /https?:|www\.|oreil|@/i.test(value) ||
    (skip?.has(normalizeHeading(value)) ?? false);

  let title = shortenTitle(
    section.title
      .replace(/\s*—\s*pages?\s*\d+(?:\s*[–-]\s*\d+)?$/i, "")
      .replace(/^(chapter|part)\s+\d+[.:]?\s*/i, "")
      .replace(/^\d+(?:\.\d+)*\s+/, "")
      .trim(),
  );

  if (unusable(title)) {
    const heading = findHeading(section.text, skip);
    if (heading && !GENERIC_HEADING.test(heading)) title = heading;
  }
  if (unusable(title)) title = keyPhrase(section.text);
  if (!title) title = `Section ${section.index + 1}`;
  if (title.length < 8) {
    const expanded = keyPhrase(section.text);
    if (expanded && expanded.length > title.length) title = expanded;
  }
  return clip(normalizeTitle(title), 92);
}

function claimsFor(units: Unit[], title: string) {
  const sentences = units
    .flatMap((unit) => sentenceParts(unit.text))
    .map(stripRunningHeader)
    .filter((sentence) => sentence.length > 0);
  const frequency = new Map<string, number>();
  for (const sentence of sentences) {
    for (const word of significant(sentence)) {
      frequency.set(word, (frequency.get(word) ?? 0) + 1);
    }
  }
  const candidates = sentences
    .filter((sentence) => sentence.length >= 45 && sentence.length <= 340)
    .filter((sentence) => sentence.split(/\s+/).length >= 9)
    .filter((sentence) => !/^\d+[).]\s/.test(sentence))
    .filter((sentence) => !/= \{|\bEquation \d/.test(sentence))
    .filter((sentence) => /^[\p{L}"“‘(\[]/u.test(sentence))
    .filter(
      (sentence) =>
        !/^(which|what|why|how|suppose|can|do|is|are|should|would|could)\b/i.test(
          sentence,
        ) && !sentence.endsWith("?"),
    );
  const scored = candidates
    .filter((sentence) => !isExtractedJunk(sentence))
    .filter((sentence) => !/^(figure|table|equation|see |source:|note:)/i.test(sentence))
    .map((sentence) => {
      let score = 1;
      if (/\b(is|are|means|because|therefore|however|important|key|must|should|allows|enables|requires|for example|in practice)\b/i.test(sentence)) {
        score += 2;
      }
      if (sentence.toLowerCase().includes(title.toLowerCase())) score += 1;
      const unitIndex = units.findIndex((unit) => unit.text.includes(sentence));
      if (unitIndex === 0) score += 3;
      else if (unitIndex === 1) score += 1.2;
      score += significant(sentence).reduce((sum, word) => sum + (frequency.get(word) ?? 0), 0) / 60;
      if (sentence.length > 260) score -= 0.6;
      return { sentence, score };
    })
    .sort((a, b) => b.score - a.score);

  const result: string[] = [];
  for (const item of scored) {
    if (result.some((existing) => similarity(existing, item.sentence) > 0.62)) continue;
    result.push(item.sentence);
    if (result.length >= 6) break;
  }
  if (result.length < 3) {
    for (const sentence of candidates) {
      if (result.some((existing) => similarity(existing, sentence) > 0.62)) continue;
      result.push(sentence);
      if (result.length >= 3) break;
    }
  }
  if (result.length === 0) {
    result.push(`This section explains ${title} and how to apply it in practice.`);
  }
  return result;
}

function topTerms(text: string, count: number) {
  const tokens = words(text).filter(
    (word) => !STOP.has(word) && !GENERIC_TERMS.has(word) && !isNoiseWord(word),
  );
  const counts = new Map<string, number>();
  for (let index = 0; index < tokens.length; index++) {
    const first = tokens[index];
    const second = tokens[index + 1];
    if (second && !GENERIC_TERMS.has(second)) {
      const phrase = `${first} ${second}`;
      if (!GENERIC_TERMS.has(first) && !/(figure|table|chapter|section|page|example|using|used|following|shown)/.test(phrase)) {
        counts.set(phrase, (counts.get(phrase) ?? 0) + 2);
      }
    }
    if (first.length > 4) counts.set(first, (counts.get(first) ?? 0) + 0.5);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([phrase]) => titleCase(phrase))
    .filter((phrase, index, all) => all.indexOf(phrase) === index)
    .slice(0, count);
}

function diagramFor(title: string, units: Unit[]) {
  const titleKey = normalizeHeading(title);
  const candidates = topTerms(units.map((unit) => unit.text).join(" "), 4).filter((term) => {
    const key = normalizeHeading(term);
    return key && key !== titleKey && !titleKey.includes(key) && !key.includes(titleKey);
  });
  const labels: string[] = [];
  const seen = new Set<string>();
  const add = (label: string) => {
    const key = normalizeHeading(label);
    if (!key || seen.has(key)) return;
    seen.add(key);
    labels.push(label);
  };
  add(title);
  for (const candidate of candidates) {
    if (labels.length >= 4) break;
    add(candidate);
  }
  for (const fallback of ["Trade-off", "Evidence", "Decision", "Next step"]) {
    if (labels.length >= 3) break;
    add(fallback);
  }
  if (labels.length < 3) return null;
  return {
    type: "hierarchy" as const,
    title: clip(`Key ideas in ${title}`, 120),
    nodes: labels.map((label, index) => ({
      id: index === 0 ? "root" : `n${index}`,
      label: clip(label, 60),
      emphasis: index === 0,
    })),
    edges: labels.slice(1).map((_, index) => ({
      from: "root",
      to: `n${index + 1}`,
      label: "involves",
    })),
  };
}

function codeSnippets(text: string) {
  const lines = cleanLines(text);
  const snippets: string[] = [];
  let current: string[] = [];
  const flush = () => {
    if (current.length > 0) {
      snippets.push(clipCode(current.join("\n"), 520));
      current = [];
    }
  };
  for (const line of lines) {
    if (isCodeLine(line)) {
      current.push(line);
    } else if (current.length > 0) {
      flush();
    }
  }
  flush();
  return [...new Set(snippets)].slice(0, 8);
}

function numberedSteps(text: string) {
  const lines = cleanLines(text);
  const steps: { title: string; detail: string }[] = [];
  for (let index = 0; index < lines.length; index++) {
    const match = lines[index].match(/^(?:step\s*)?(\d+)[.)]\s+(.{8,150})$/i);
    if (!match) continue;
    const detail = lines.slice(index + 1, index + 4).join(" ");
    steps.push({
      title: clip(match[2], 150),
      detail: clip(detail || match[2], 700),
    });
    if (steps.length >= 8) break;
  }
  return steps;
}

function stepsFor(text: string, title: string, claims: string[], keyPhrase: string, buildBook: boolean) {
  const snippets = codeSnippets(text);
  if (snippets.length > 0) {
    const used = new Set<string>();
    const pick = (test: (snippet: string) => boolean, fallback: string) => {
      const match =
        snippets.find((snippet) => !used.has(snippet) && snippet.length >= 40 && test(snippet)) ??
        snippets.find((snippet) => !used.has(snippet) && test(snippet));
      const body = match ? clipCode(match, 700) : clip(fallback, 700);
      if (match) used.add(match);
      if (body.length >= 40) return body;
      return clip(`${body} ${claims[0] ?? `Use this with ${keyPhrase}.`}`, 700);
    };
    const steps = [
      {
        title: "Set up the example",
        detail: pick(
          (snippet) => /^(import|from .+ import|pip|\$ |npm|npx)/m.test(snippet),
          "Create the example file and load the imports used in this section.",
        ),
      },
      {
        title: "Implement the core logic",
        detail: pick(
          (snippet) => /(def |class |function\s+\w+\s*\(|model\.|fit\(|train|forward|predict)/.test(snippet),
          claims[0] ?? `Implement the routine described in “${title}”.`,
        ),
      },
      {
        title: "Run the example",
        detail: pick(
          (snippet) => /(print\(|predict|fit\(|train|evaluate|plot)/.test(snippet),
          `Run the example exactly as shown in “${title}”.`,
        ),
      },
      {
        title: "Verify the result",
        detail: clip(
          claims[1] ?? claims[0] ?? `Compare the output with the book's explanation of ${keyPhrase}.`,
          700,
        ),
      },
    ];
    if (snippets.length > 2) {
      steps.push({
        title: "Change one variable and re-run",
        detail: clip(
          `Alter one input, hyperparameter, or prompt from the example, then explain the difference using ${keyPhrase}.`,
          700,
        ),
      });
    }
    return steps;
  }

  const numbered = numberedSteps(text).filter(
    (step) =>
      step.title.length >= 12 &&
      !/\d$/.test(step.title) &&
      !/(which|what|why|how|suppose|can|do|is|are|should|would|could)\b/i.test(
        step.title,
      ),
  );
  if (buildBook && numbered.length >= 4) return numbered.slice(0, 8);

  if (!buildBook) return undefined;

  const details = claims.length > 0 ? claims : [title];
  return [
    {
      title: "Set up the smallest runnable example",
      detail: clip(
        `Create the files and dependencies for this stage. Start with the smallest example that exercises ${keyPhrase}, not the full project.`,
        700,
      ),
    },
    {
      title: "Implement the mechanism",
      detail: clip(details[0], 700),
    },
    {
      title: "Run it end to end",
      detail: clip(
        details[1] ?? `Run the example from “${title}” without changing the book's defaults first.`,
        700,
      ),
    },
    {
      title: "Measure and check",
      detail: clip(
        details[2] ??
          `Compare the output, loss, accuracy, or behavior with the result described in the section.`,
        700,
      ),
    },
    {
      title: "Record the lesson",
      detail: clip(
        `Write down the input, the change, and the result. Keep the experiment reproducible before moving to the next section.`,
        700,
      ),
    },
  ];
}

function isSentenceTitle(title: string) {
  return (
    /[.!?;:]$/.test(title) ||
    /,\s*$/.test(title) ||
    /^(however|although|when|if|this|these|those|the|in|for|suppose|can|do|what|why|how|which|we|you|it|there|as|by|after|before|once|now|today|first|second|third|next|then|here|let|consider|imagine|your|their|many|most|some|all|each|every|no|not|they|since|because|while|unless|though|whereas|alternatively|unfortunately|fortunately|to|dropout|note|write|solutions|rather|moreover|therefore|thus|hence|consequently)\b/i.test(
      title,
    ) ||
    title.split(/\s+/).length > 7
  );
}

function lowerFirst(title: string) {
  const first = title.split(/\s+/)[0] ?? "";
  if (/^[A-Z]{2,}/.test(first)) return title;
  return title.charAt(0).toLowerCase() + title.slice(1);
}

function retitleSeed(seed: Seed, title: string, buildBook: boolean) {
  seed.title = title;
  seed.keyPhrase = title;
  const base = title.replace(/\s*\(continued(?:\s+\d+)?\)$/i, "");
  const key = meaningfulKey(base, seed.section.text);
  if (seed.paragraphs[0]?.startsWith("This section develops “")) {
    seed.paragraphs[0] = `This section develops “${title}” around ${key.toLowerCase()}. The aim is to leave with a usable model of the idea, not just a list of terms.`;
  }
  seed.objective = `Explain the core idea of “${title}” and apply it to a concrete example.`;
  seed.hook = buildBook
    ? `The goal here is to put ${lowerFirst(base)} into code, not just read about it.`
    : `What changes in your work once you can use ${lowerFirst(base)} deliberately?`;
}

function meaningfulKey(title: string, text: string) {
  const direct = title.replace(/^introduction to\s+/i, "").trim();
  if (
    direct.length >= 6 &&
    direct.length <= 80 &&
    !GENERIC_TITLE.test(direct) &&
    !isSentenceTitle(direct) &&
    direct.split(/\s+/).length <= 8
  ) {
    return direct;
  }
  return keyPhrase(text) || direct;
}

function seedFor(
  book: LocalBook,
  section: SourceSection,
  index: number,
  skip?: Set<string>,
): Seed {
  const title = titleFor(section, skip);
  const units = unitsFor(section);
  const selected = selectUnits(units, section.wordCount > 3_000 ? 6 : 4);
  const claims = claimsFor(selected.length > 0 ? selected : units, title);
  const key = meaningfulKey(title, section.text);
  const buildBook = BUILD_BOOKS.has(book.key);
  const proseUnits = selected.filter((unit) => !unit.code && !unit.table);
  const cleanedBodies = proseUnits
    .map((unit) => proseFromUnit(unit.text))
    .filter((body): body is string => Boolean(body));
  const paragraphBodies = [...cleanedBodies];
  for (const claim of claims) {
    const body = completeParagraph(clip(claim, 760));
    if (body.length < 120) continue;
    if (paragraphBodies.some((existing) => existing.includes(body) || body.includes(existing))) {
      continue;
    }
    paragraphBodies.push(body);
    if (paragraphBodies.length >= 3) break;
  }
  const paragraphs = [
    `This section develops “${title}” around ${key.toLowerCase()}. The aim is to leave with a usable model of the idea, not just a list of terms.`,
    ...paragraphBodies,
  ].slice(0, 5);
  const objective = `Explain the core idea of “${title}” and apply it to a concrete example.`;
  const hook = buildBook
    ? `The goal here is to put ${lowerFirst(key)} into code, not just read about it.`
    : `What changes in your work once you can use ${lowerFirst(key)} deliberately?`;
  // claimsFor already bounds claims to 340 characters; clipping here cut the
  // final words off and left takeaways (and module summaries) ending in "…".
  const claim = (claims[0] ?? clip(title, 320)).replace(/(?:…|\.\.\.)$/, "").trim();
  const takeaway = claim && /[.!?]$/.test(claim) ? claim : `${claim}.`;
  const estimatedMinutes = Math.max(
    7,
    Math.min(22, Math.round(paragraphs.join(" ").split(/\s+/).length / 115) + 3),
  );

  return {
    section,
    index,
    title,
    keyPhrase: key,
    objective,
    hook,
    paragraphs,
    claims,
    takeaway,
    diagram: diagramFor(title, selected.length > 0 ? selected : units),
    steps: stepsFor(section.text, title, claims, key, buildBook),
    estimatedMinutes,
  };
}

function genericDistractors(keyPhrase: string) {
  return [
    `It is only a presentation detail and does not change the result.`,
    `It replaces the need to measure outcomes with ${keyPhrase}.`,
    `It applies only to a single vendor's implementation and does not generalize.`,
  ];
}

function buildQuestions(seed: Seed, allSeeds: Seed[]) {
  const pool = allSeeds.filter((other) => other !== seed);
  const optionsFor = (correct: string, questionIndex: number) => {
    const answer = clip(correct, 280);
    const distractors: string[] = [];
    for (const other of pool) {
      const candidate = clip(other.claims[(questionIndex + other.index) % other.claims.length] ?? other.takeaway, 280);
      if (candidate && candidate !== answer && !distractors.includes(candidate)) {
        distractors.push(candidate);
      }
      if (distractors.length >= 8) break;
    }
    const fallback = genericDistractors(seed.keyPhrase);
    for (const candidate of fallback) {
      if (distractors.length >= 3) break;
      if (candidate !== answer) distractors.push(candidate);
    }
    const selected = distractors.slice(0, 3);
    while (selected.length < 3) selected.push(`A claim about ${seed.keyPhrase} that the section does not make.`);
    const correctIndex = (seed.index + questionIndex) % 4;
    selected.splice(correctIndex, 0, answer);
    return { options: selected, correctIndex };
  };

  const questions = [
    {
      question: `Which claim is central to “${clip(seed.title, 120)}”?`,
      source: seed.claims[0],
    },
    {
      question: `What does the book emphasize about “${clip(seed.title, 120)}”?`,
      source: seed.claims[1] ?? seed.claims[0],
    },
    {
      question: `Which statement matches the argument in this section?`,
      source: seed.claims[2] ?? seed.claims[0],
    },
  ];

  return questions.map((item, index) => {
    const { options, correctIndex } = optionsFor(item.source ?? seed.takeaway, index);
    return {
      question: item.question,
      options,
      correctIndex,
      explanation: clip(`The section states: “${item.source ?? seed.takeaway}”`, 900),
    };
  });
}

function lessonFor(seed: Seed, allSeeds: Seed[]): LessonDraft {
  if (seed.authored) {
    const authored = seed.authored;
    return {
      title: authored.title,
      objective: authored.objective,
      hook: authored.hook,
      paragraphs: authored.paragraphs,
      bullets: authored.bullets,
      steps: authored.steps,
      takeaway: authored.takeaway,
      diagram: seed.diagram,
      quiz: authored.quiz,
      extraQuestions: authored.extraQuestions,
      flashcards: authored.flashcards,
      sourceRef: {
        label: clip(
          seed.section.pageStart
            ? `${authored.title} — ${seed.section.pageStart === seed.section.pageEnd ? `page ${seed.section.pageStart}` : `pages ${seed.section.pageStart}–${seed.section.pageEnd}`}`
            : authored.title,
          190,
        ),
        pageStart: seed.section.pageStart ?? null,
        pageEnd: seed.section.pageEnd ?? null,
        note: clip("Hand-authored replacement grounded in the cited book section.", 500),
        sectionIndexes: [seed.section.index],
      },
      estimatedMinutes: authored.estimatedMinutes ?? seed.estimatedMinutes,
    };
  }

  const questions = buildQuestions(seed, allSeeds);
  const cardTitle = clip(seed.title, 64);
  const term =
    seed.keyPhrase && normalizeHeading(seed.keyPhrase) !== normalizeHeading(seed.title)
      ? seed.keyPhrase
      : null;
  // Reuse only distinct prose sentences; otherwise all three backs repeat the
  // same takeaway and the deck teaches nothing new. Sentences already used as
  // quiz answers are skipped so the quiz and deck reinforce different ideas.
  const answerKeys = questions
    .map((question) => question.options[question.correctIndex])
    .map(normalizeHeading);
  const isAnswer = (sentence: string) => {
    const key = normalizeHeading(sentence);
    return answerKeys.some(
      (answer) =>
        key === answer ||
        (answer.length >= 60 && (key.startsWith(answer) || answer.startsWith(key))),
    );
  };
  const rawCardSources = [
    ...new Set([
      ...seed.claims,
      ...seed.paragraphs
        .slice(1)
        .flatMap(sentenceParts)
        .map(stripRunningHeader)
        .filter((sentence) => !isExtractedJunk(sentence)),
    ]),
  ];
  const withoutAnswers = rawCardSources.filter((sentence) => !isAnswer(sentence));
  const cardSources = withoutAnswers.length >= 3 ? withoutAnswers : rawCardSources;
  const cardBack = (index: number) => clip(cardSources[index] ?? seed.takeaway, 600);
  const cards = [
    {
      front: term
        ? `What is ${term} in “${cardTitle}”?`
        : `What does “${cardTitle}” define?`,
      back: cardBack(0),
    },
    {
      front: `Key mechanism in “${cardTitle}”`,
      back: cardBack(1),
    },
    {
      front: `Why does “${cardTitle}” matter?`,
      back: cardBack(2),
    },
  ];

  const bullets = seed.claims.slice(0, 5).map((claim) => clip(claim, 240));
  for (const paragraph of seed.paragraphs) {
    for (const sentence of sentenceParts(paragraph)) {
      if (bullets.length >= 3) break;
      const bullet = clip(sentence, 240);
      if (bullet.length >= 20 && !bullets.includes(bullet)) bullets.push(bullet);
    }
    if (bullets.length >= 3) break;
  }
  while (bullets.length < 3) bullets.push(clip(seed.takeaway, 240));

  return {
    title: seed.title,
    objective: seed.objective,
    hook: seed.hook,
    paragraphs: seed.paragraphs,
    bullets,
    steps: seed.steps,
    takeaway: seed.takeaway,
    diagram: seed.diagram,
    quiz: questions[0],
    extraQuestions: questions.slice(1),
    flashcards: cards,
    sourceRef: {
      label: clip(
        seed.section.pageStart
          ? `${seed.title} — ${seed.section.pageStart === seed.section.pageEnd ? `page ${seed.section.pageStart}` : `pages ${seed.section.pageStart}–${seed.section.pageEnd}`}`
          : seed.title,
        190,
      ),
      pageStart: seed.section.pageStart ?? null,
      pageEnd: seed.section.pageEnd ?? null,
      note: clip(`Cited from ${seed.title}.`, 500),
      sectionIndexes: [seed.section.index],
    },
    estimatedMinutes: seed.estimatedMinutes,
  };
}

function capstoneDiagram(capstone: AuthoredLesson): LessonDraft["diagram"] {
  const steps = capstone.steps ?? [];
  if (steps.length < 2) return null;
  const labels = steps.slice(0, 6).map((step) => clip(step.title, 60));
  return {
    type: "process",
    title: clip(`Capstone build path: ${capstone.title}`, 120),
    nodes: labels.map((label, index) => ({
      id: `s${index}`,
      label,
      emphasis: index === labels.length - 1,
    })),
    edges: labels.slice(1).map((_, index) => ({
      from: `s${index}`,
      to: `s${index + 1}`,
      label: "then",
    })),
  };
}

function capstoneLesson(
  book: LocalBook,
  capstone: AuthoredLesson,
  sections: SourceSection[],
): LessonDraft {
  const cited = sections.slice(-4);
  const starts = cited
    .map((section) => section.pageStart)
    .filter((page): page is number => typeof page === "number");
  const ends = cited
    .map((section) => section.pageEnd ?? section.pageStart)
    .filter((page): page is number => typeof page === "number");
  return {
    title: capstone.title,
    objective: capstone.objective,
    hook: capstone.hook,
    paragraphs: capstone.paragraphs,
    bullets: capstone.bullets,
    steps: capstone.steps,
    takeaway: capstone.takeaway,
    diagram: capstoneDiagram(capstone),
    quiz: capstone.quiz,
    extraQuestions: capstone.extraQuestions,
    flashcards: capstone.flashcards,
    sourceRef: {
      label: clip(`Capstone — ${book.title}`, 190),
      pageStart: starts.length > 0 ? Math.min(...starts) : null,
      pageEnd: ends.length > 0 ? Math.max(...ends) : null,
      note: clip(
        "Hand-authored capstone that applies the book's final sections to a complete working artifact.",
        500,
      ),
      sectionIndexes: cited.map((section) => section.index),
    },
    estimatedMinutes: capstone.estimatedMinutes ?? 90,
  };
}

function summaryText(parts: string[], max: number) {
  const cleaned = parts
    .map((part) => tidy(part).replace(/(?:…|\.\.\.)$/, "").trim())
    .filter(Boolean);
  const joined = tidy(cleaned.join(" "));
  if (joined.length <= max) return /[.!?]$/.test(joined) ? joined : `${joined}.`;
  let out = "";
  for (const sentence of sentenceParts(joined)) {
    const next = out ? `${out} ${sentence}` : sentence;
    if (next.length > max) break;
    out = next;
  }
  if (out.length >= max * 0.5) return out;
  const cut = joined.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  const body = (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[.,;:\s]+$/, "");
  return `${body}.`;
}

/** Lines that repeat across many sections are running headers, not real titles. */
function repeatedHeadings(sections: SourceSection[]) {
  const counts = new Map<string, number>();
  for (const section of sections) {
    const seen = new Set<string>();
    for (const line of cleanLines(section.text).slice(0, 12)) {
      if (line.length < 4 || line.length > 72) continue;
      const key = normalizeHeading(line);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return new Set(
    [...counts.entries()].filter(([, count]) => count >= 3).map(([key]) => key),
  );
}

function moduleFor(seeds: Seed[], allSeeds: Seed[]): ModuleDraft {
  const first = seeds[0];
  const last = seeds[seeds.length - 1];
  const direct = first.title;
  const weak = /^(device|train|test set|training set|exercises|bibliography|index|task)$/i.test(
    direct,
  );
  const title =
    !GENERIC_TITLE.test(direct) && !isSentenceTitle(direct) && !weak
      ? direct
      : keyPhrase(seeds.map((seed) => seed.section.text).join(" "), 3) ||
        first.keyPhrase ||
        direct;
  const summary = summaryText(
    [`From “${first.title}” to “${last.title}”.`, first.takeaway],
    600,
  );
  return {
    title: clip(normalizeTitle(title.replace(/\s*\(continued(?:\s+\d+)?\)$/i, "")), 180),
    summary,
    lessons: seeds.map((seed) => lessonFor(seed, allSeeds)),
  };
}

export function buildLocalBookCourse(book: LocalBook, sections: SourceSection[]): CourseDraft {
  const presentation = PRESENTATION[book.key];
  if (!presentation) throw new Error(`No presentation metadata for ${book.key}.`);
  if (sections.length === 0) throw new Error(`No sections parsed for ${book.title}.`);

  const repeated = repeatedHeadings(sections);
  const seeds = sections.map((section, index) => seedFor(book, section, index, repeated));
  for (const seed of seeds) {
    const authored = aiBookLessonOverrides[book.key]?.[seed.section.index];
    if (!authored) continue;
    seed.authored = authored;
    seed.title = authored.title;
    seed.keyPhrase = authored.title;
    seed.estimatedMinutes = authored.estimatedMinutes ?? seed.estimatedMinutes;
  }
  const buildBook = BUILD_BOOKS.has(book.key);
  for (const seed of seeds) {
    const title = aiBookLessonTitles[book.key]?.[seed.section.index];
    if (!seed.authored && title) retitleSeed(seed, title, buildBook);
  }
  const seen = new Set<string>();
  for (const seed of seeds) {
    if (seed.authored) seen.add(seed.title.toLowerCase());
  }
  for (const seed of seeds) {
    if (seed.authored) continue;
    const base = seed.title;
    if (!seen.has(base.toLowerCase())) {
      seen.add(base.toLowerCase());
      continue;
    }
    // Splitting one chapter across chunks produces repeated titles. Mark the
    // later chunks as continued rather than substituting an arbitrary heading
    // (which often picked up chart labels or code output).
    let title = `${base} (continued)`;
    let n = 2;
    while (seen.has(title.toLowerCase())) title = `${base} (continued ${n++})`;
    retitleSeed(seed, title, buildBook);
    seen.add(title.toLowerCase());
  }
  const modules: ModuleDraft[] = [];
  const perModule = 5;
  for (let start = 0; start < seeds.length; start += perModule) {
    const draft = moduleFor(seeds.slice(start, start + perModule), seeds);
    const override = aiBookModuleTitles[book.key]?.[modules.length];
    if (override) draft.title = override;
    modules.push(draft);
  }

  const capstone = book.handsOn ? aiBookCapstones[book.key] : undefined;
  if (capstone) {
    const lastModule = modules[modules.length - 1];
    const lesson = capstoneLesson(book, capstone, sections);
    if (lastModule && lastModule.lessons.length < 8) {
      lastModule.lessons.push(lesson);
    } else {
      modules.push({
        title: "Capstone",
        summary: clip(
          `Apply the course to a complete artifact: ${capstone.objective}`,
          600,
        ),
        lessons: [lesson],
      });
    }
  }

  return {
    title: book.title,
    description: presentation.description,
    category: presentation.category,
    level: book.level,
    coverEmoji: presentation.coverEmoji,
    tags: presentation.tags,
    modules,
  };
}
