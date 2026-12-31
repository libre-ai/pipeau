// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import type { SourceDoc } from "./types.ts";

const QUOTES = /[‘’‚‛′´`ʹʼ]/g;
const DQUOTES = /[“”„‟«»″]/g;
/** Hyphens and the minus sign; dashes that separate (or give a range) stay apart until matched. */
const HYPHENS = /[‐‑−]/g;
const LONG_DASHES = /[‒–—―]/g;
const DASH = "―";
const INVISIBLE = /­|​|‌|‍|⁠|﻿/g;

/** Marks, in a text being folded, that the next character may be left out of a quotation. */
const OPTIONAL = "\u0001";

/** A glyph the text layer could not name (private-use area): often a parenthesis. */
const GLYPH = "\u0002";
const BRACKETS = `()[]${GLYPH}`;

/** A footnote mark glued to a word, possibly after its punctuation: « euros18 », « document.13 ». */
const FOOTNOTE =
  /(?<=\p{Ll}{3}[.,;:!?)\]»”"’']?)\d{1,3}(?![\p{L}\p{N}]|[.,]\d)/gu;

/** The end of a line that the next one continues as a list item: a model may write « ; » there. */
const ITEM_END =
  /(?<=[\p{L}\p{N})\]%’\uE000-\uF8FF])(?=[ \t]*\n[ \t]*[•●◦▪▫■□‣⁃∙\p{Lu}\uE000-\uF8FF])/gu;

const BULLETS = /[•●◦▪▫■□‣⁃∙][ \t]*/g;

/** A hyphen that ends a line: the letter before it, the letter or digit after it. */
const LINE_HYPHEN = /([\p{L}\p{N}])[-‐‑][ \t]*\r?\n\s*(?=([\p{L}\p{N}]))/gu;

/**
 * Whether the hyphen that ends a line belongs to the word: a number, a capital after a
 * small letter (« Provence-Alpes »), or the same vowel on both sides of a long first part
 * (« contre-exemple »), which is not where a word is cut.
 */
function keptHyphen(before: string, after: string, head: string): boolean {
  if (/\p{N}/u.test(before + after)) return true;
  if (/\p{Ll}/u.test(before) && /\p{Lu}/u.test(after)) return true;
  const vowel = before.toLowerCase();
  return (
    "aeiou".includes(vowel) &&
    vowel === after.toLowerCase() &&
    /\p{L}{4}$/u.test(head)
  );
}

/**
 * How to read a hyphen that ends a line and may be either a cut or part of the word:
 * drop it, keep it, or (in a source) let a quotation do one or the other.
 */
type LineHyphen = "drop" | "keep" | "either";
const CUT: Record<LineHyphen, string> = {
  drop: "",
  keep: "-",
  either: `${OPTIONAL}-`,
};

/** What only a source may leave out, marked before the text is folded. */
function markSource(text: string): string {
  return text
    .replace(FOOTNOTE, (digits) =>
      [...digits].map((d) => OPTIONAL + d).join(""),
    )
    .replace(ITEM_END, `${OPTIONAL};`)
    .replace(/[\uE000-\uF8FF]/g, `${OPTIONAL}${GLYPH}`);
}

function fold(input: string, hyphen: LineHyphen): string {
  const clean = input.normalize("NFKC").replace(INVISIBLE, "");
  return (hyphen === "either" ? markSource(clean) : clean)
    .replace(/[\uE000-\uF8FF]/g, GLYPH)
    .replace(BULLETS, "")
    .replace(
      LINE_HYPHEN,
      (_, before: string, after: string, at: number, whole: string) => {
        const head = whole.slice(Math.max(0, at - 3), at + 1);
        return before + (keptHyphen(before, after, head) ? "-" : CUT[hyphen]);
      },
    )
    .replace(QUOTES, "'")
    .replace(DQUOTES, " ")
    .replace(/"/g, " ")
    .replace(HYPHENS, "-")
    .replace(LONG_DASHES, DASH)
    .replace(/…/g, "...")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Canonical form used to compare a quotation with its source: compatibility
 * normalisation, typographic quotes and dashes folded to ASCII, hyphenation at
 * a line end rejoined, invisible characters dropped, case and spacing folded.
 */
export function normalizeText(input: string): string {
  return fold(input, "drop").replaceAll(DASH, "-");
}

/** Word tokens of a normalised text, punctuation removed. */
export function tokens(input: string): string[] {
  return normalizeText(input)
    .split(/[^\p{L}\p{N}%]+/u)
    .filter((t) => t.length > 0);
}

const ELISION = /\[\s*(?:…|\.{3})\s*\]/;

/** A quotation may elide passages with "[…]" or "[...]": each fragment must appear, in order. */
export function quoteFragments(quote: string): string[] {
  return quote
    .split(ELISION)
    .map((f) => normalizeText(f))
    .filter((f) => f.length > 0);
}

/** The readings of each fragment: a quotation copied with its line breaks has two. */
function needles(quote: string): string[][] {
  return quote
    .split(ELISION)
    .map((f) => [...new Set([fold(f, "drop"), fold(f, "keep")])])
    .filter((readings) => readings[0] !== "");
}

export interface QuoteMatch {
  found: boolean;
  /** Segment ids that hold the quotation (or the first fragment). */
  segments: string[];
  /** The quotation straddles several adjacent segments. */
  crossSegment: boolean;
  /** Similarity in [0, 1]; 1 for an exact match. */
  score: number;
  approximate: boolean;
}

const NO_MATCH: QuoteMatch = {
  found: false,
  segments: [],
  crossSegment: false,
  score: 0,
  approximate: false,
};

interface Joined {
  text: string;
  /** Positions of `text` that a quotation may leave out. */
  optional: Set<number>;
  /** Start offset of each segment inside `text`, with its id. */
  starts: { id: string; from: number; to: number }[];
}

function join(doc: SourceDoc): Joined {
  const starts: Joined["starts"] = [];
  let text = "";
  const optional = new Set<number>();
  for (const seg of doc.segments) {
    const marked = fold(seg.text, "either");
    if (marked === "") continue;
    const from = text.length;
    for (const [i, part] of marked.split(OPTIONAL).entries()) {
      if (i > 0) optional.add(text.length);
      text += part;
    }
    starts.push({ id: seg.id, from, to: text.length });
    text += " ";
  }
  return { text, optional, starts };
}

function segmentsAt(j: Joined, from: number, to: number): string[] {
  return j.starts.filter((s) => s.from < to && s.to > from).map((s) => s.id);
}

const WORD = /[\p{L}\p{N}]/u;
const isWord = (c: string | undefined) => c !== undefined && WORD.test(c);

/** `at` is a hyphen that joins two parts of one word: « round-trip ». */
const joins = (text: string, at: number) =>
  text[at] === "-" && isWord(text[at - 1]) && isWord(text[at + 1]);

/** `at` is the apostrophe of « doesn't »: cutting there would drop the negation. */
const contracts = (text: string, at: number) =>
  text[at] === "'" && text[at + 1] === "t" && !isWord(text[at + 2]);

/** What precedes `from` belongs to the word or the number that starts there. */
function cutsStart(text: string, from: number): boolean {
  if (joins(text, from) || joins(text, from - 1)) return true;
  if (!isWord(text[from])) return false;
  if (isWord(text[from - 1])) return true;
  // « n'envoie » is one word: without its « n' » it says the opposite.
  if (
    text[from - 1] === "'" &&
    text[from - 2] === "n" &&
    !isWord(text[from - 3])
  )
    return true;
  if (!/^\d/.test(text.slice(from, from + 1))) return false;
  const before = text.slice(Math.max(0, from - 5), from);
  // A sign, a range (« 10–15 ») or the rest of a number (« 3,45 », « 1 345 »).
  if (/(?<![\p{L}\p{N}])[-+]$/u.test(before) || /\d[.,―]$/.test(before))
    return true;
  return (
    /^\d{3}(?!\d)/.test(text.slice(from, from + 4)) &&
    /(?<![\d.,])\d{1,3} $/.test(before)
  );
}

/** What follows `to` belongs to the word or the number that ends there. */
function cutsEnd(j: Joined, to: number): boolean {
  const { text } = j;
  if (joins(text, to - 1) || joins(text, to) || contracts(text, to))
    return true;
  if (!isWord(text[to - 1])) return false;
  // « doesn » without its « 't ».
  if (text[to - 1] === "n" && contracts(text, to)) return true;
  // A footnote mark, seen as such before the text was folded, ends a word.
  if (isWord(text[to]) && !j.optional.has(to)) return true;
  if (!/^\d/.test(text.slice(to - 1, to))) return false;
  const after = text.slice(to, to + 5);
  if (/^[.,―]\d/.test(after)) return true;
  const group = /(?<![\d.,])\d{1,3}$/.test(text.slice(Math.max(0, to - 5), to));
  return group && /^ \d{3}(?!\d)/.test(after);
}

/** The match [from, to) neither starts nor ends inside a word or a number. */
const onBoundaries = (j: Joined, from: number, to: number) =>
  !cutsStart(j.text, from) && !cutsEnd(j, to);

/** End of the match of `needle` that starts at `from`, or -1. */
function matchAt(j: Joined, needle: string, from: number): number {
  let at = from;
  for (let n = 0; n < needle.length; at++) {
    const c = needle[n] as string;
    const here = j.text[at];
    if (
      here === c ||
      (here === GLYPH && BRACKETS.includes(c)) ||
      (here === DASH && c === "-")
    )
      n++;
    else if (!j.optional.has(at)) return -1;
  }
  return at;
}

/** First match of one of the readings, at or after `cursor`, that lies on boundaries. */
function locate(
  j: Joined,
  readings: string[],
  cursor: number,
): { from: number; to: number } | undefined {
  let best: { from: number; to: number } | undefined;
  for (const needle of readings) {
    const first = needle[0] as string;
    // A quotation may open on a bracket that the source holds as an unnamed glyph.
    const openings = BRACKETS.includes(first) ? [first, GLYPH] : [first];
    for (const opening of openings) {
      let at = j.text.indexOf(opening, cursor);
      while (at >= 0 && (!best || at < best.from)) {
        const to = matchAt(j, needle, at);
        if (to >= 0 && onBoundaries(j, at, to)) {
          best = { from: at, to };
          break;
        }
        at = j.text.indexOf(opening, at + 1);
      }
    }
  }
  return best;
}

/** The most characters one « […] » may stand for. */
export const MAX_CUT = 300;

const NEGATION =
  /(?<!\p{L})(ne|pas|jamais|aucune?|rien|sans|non(?!-)|ni|not|no|never|without|nor|neither|cannot|none|nothing)(?!\p{L})|(?<!\p{L})n'(?=\p{L})|n't(?!\p{L})|^'t(?!\p{L})/u;

/** A negation left out would turn the sentence round; a long cut joins unrelated text. */
function mayCut(omitted: string): boolean {
  return omitted.length <= MAX_CUT && !NEGATION.test(omitted);
}

/** Matches of the fragments, in order, with acceptable cuts between them. */
function place(
  j: Joined,
  fragments: string[][],
  cursor: number,
  first: boolean,
): { from: number; to: number }[] | undefined {
  const [readings, ...rest] = fragments;
  if (!readings) return [];
  let at = cursor;
  while (true) {
    const match = locate(j, readings, at);
    // A later match only makes the omitted text longer.
    if (!match || (!first && !mayCut(j.text.slice(cursor, match.from))))
      return undefined;
    const next = place(j, rest, match.to, false);
    if (next) return [match, ...next];
    at = match.from + 1;
  }
}

/** Longest common subsequence length over token arrays. */
function lcs(a: string[], b: string[]): number {
  const prev = new Array<number>(b.length + 1).fill(0);
  for (const x of a) {
    let diag = 0;
    for (let j = 1; j <= b.length; j++) {
      const up = prev[j] ?? 0;
      prev[j] = x === b[j - 1] ? diag + 1 : Math.max(up, prev[j - 1] ?? 0);
      diag = up;
    }
  }
  return prev[b.length] ?? 0;
}

export interface FindOptions {
  /** Token-level fuzzy matching for speech transcripts. Off by default. */
  tolerance?: { threshold: number };
}

/**
 * A quotation is three words, or two that carry twelve letters or digits (« contre-exemple »).
 * A shorter one must be a whole segment: a title, a line of a slide.
 */
export const MIN_WORDS = 3;
export const MIN_PAIR_LENGTH = 12;

function tooShort(doc: SourceDoc, quote: string): boolean {
  // A hyphen at a line end separates words here, as it does for the segment below.
  const words = tokens(
    needles(quote)
      .map((readings) => readings.at(-1))
      .join(" "),
  );
  if (words.length >= MIN_WORDS) return false;
  if (words.length === 2 && words.join("").length >= MIN_PAIR_LENGTH)
    return false;
  const whole = words.join(" ");
  return !doc.segments.some(
    (s) => tokens(fold(s.text, "keep")).join(" ") === whole,
  );
}

/** Locate a quotation in a document. Exact (after normalisation) unless a tolerance is given. */
export function findQuote(
  doc: SourceDoc,
  quote: string,
  options: FindOptions = {},
): QuoteMatch {
  const fragments = needles(quote);
  if (fragments.length === 0 || tooShort(doc, quote)) return NO_MATCH;
  const joined = join(doc);

  const matches = place(joined, fragments, 0, true);
  if (matches) {
    const hit = new Set<string>();
    let crossSegment = false;
    for (const match of matches) {
      const segs = segmentsAt(joined, match.from, match.to);
      for (const s of segs) hit.add(s);
      if (segs.length > 1) crossSegment = true;
    }
    return {
      found: true,
      segments: [...hit],
      crossSegment,
      score: 1,
      approximate: false,
    };
  }
  // Token matching would step over what a cut may not: an elided quotation is exact only.
  if (!options.tolerance || fragments.length > 1) return NO_MATCH;
  return fuzzy(
    doc,
    quoteFragments(quote).join(" "),
    options.tolerance.threshold,
  );
}

function fuzzy(doc: SourceDoc, quote: string, threshold: number): QuoteMatch {
  const q = tokens(quote);
  if (q.length < 3) return NO_MATCH;
  const flat: { tok: string; seg: string }[] = [];
  for (const seg of doc.segments) {
    for (const tok of tokens(seg.text)) flat.push({ tok, seg: seg.id });
  }
  const window = Math.ceil(q.length * 1.25);
  const words = flat.map((f) => f.tok);
  let best = 0;
  let bestAt = -1;
  for (let i = 0; i + 1 <= words.length; i++) {
    const slice = words.slice(i, i + window);
    const score = lcs(q, slice) / q.length;
    if (score > best) {
      best = score;
      bestAt = i;
    }
    if (best === 1) break;
  }
  if (best < threshold || bestAt < 0) return { ...NO_MATCH, score: best };
  const segs = new Set(flat.slice(bestAt, bestAt + window).map((f) => f.seg));
  return {
    found: true,
    segments: [...segs],
    crossSegment: segs.size > 1,
    score: best,
    approximate: true,
  };
}
