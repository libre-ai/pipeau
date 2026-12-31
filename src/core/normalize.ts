// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import type { Segment, SourceDoc } from "./types.ts";

const QUOTES = /[‘’‚‛′´`ʹʼ]/g;
const DQUOTES = /[“”„‟]/g;
/** French quotation marks, with the space that goes inside them. */
const GUILLEMETS = /«\s*|\s*»/g;
/** Ligatures and full-width forms: the only compatibility characters that are pure typography. */
const PRESENTATION = /[\uFB00-\uFB06\uFF01-\uFF5E]/g;
/** Hyphens and the minus sign; dashes that separate (or give a range) stay apart until matched. */
const HYPHENS = /[‐‑−]/g;
const LONG_DASHES = /[‒–—―]/g;
const DASH = "―";
/** Soft hyphen, zero-width space, word joiner, byte order mark. Joiners are part of words. */
const INVISIBLE = /\u00AD|\u200B|\u2060|\uFEFF/g;

/** Marks, in a text being folded, that the next character may be left out of a quotation. */
const OPTIONAL = "\u0001";

/** A glyph the text layer could not name (private-use area): often a parenthesis. */
const GLYPH = "\u0002";
const BRACKETS = `()[]${GLYPH}`;

const BULLET = "•●◦▪‣⁃\\uF0B7";
/** In a source, a bullet is layout when it opens a line; inside one, it is a sign. */
const SOURCE_BULLETS = new RegExp(`^[ \\t]*[${BULLET}]`, "gm");
/** A quotation that runs a list inline writes its bullets after « : » or « ; ». */
const QUOTE_BULLETS = new RegExp(
  `^[ \\t]*[${BULLET}]|(?<=[:;]\\s*)[${BULLET}](?=\\s|$)`,
  "gm",
);

/**
 * Two neighbouring unnamed glyphs around a short run of text: how a lost pair of brackets
 * looks. Two unrelated codes are two signs, and stay.
 */
const GLYPH_PAIR =
  /([\uE000-\uF8FF])(?=\S)([^\n\uE000-\uF8FF]{1,80}?)(?<=\S)(?!\1)([\uE000-\uF8FF])/g;

/**
 * Marks where a quotation may write « ; »: the end of a list item. A list is shown by a
 * bullet on the next line, or by a line ending in « : » with capitalised lines after it.
 */
function markItems(text: string): string {
  const lines = text.split("\n");
  let listed = false;
  for (let i = 0; i + 1 < lines.length; i++) {
    const line = (lines[i] as string).trimEnd();
    const next = (lines[i + 1] as string).trimStart();
    if (/:$/.test(line)) listed = true;
    else if (/[.!?]$/.test(line)) listed = false;
    const item =
      new RegExp(`^[${BULLET}]`).test(next) ||
      (listed && /^\p{Lu}/u.test(next));
    if (item && /[\p{L}\p{N})\]%’\uE000-\uF8FF]$/u.test(line))
      lines[i] = `${line}${OPTIONAL};`;
  }
  return lines.join("\n");
}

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

const WORDS = /[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu;

/** The words a document writes within a line: what tells a compound from a cut word. */
function vocabulary(segments: Segment[]): Set<string> {
  const text = segments.map((s) => s.text).join(" \n");
  return new Set(text.replace(HYPHENS, "-").toLowerCase().match(WORDS) ?? []);
}

/** The fate of one hyphen that ends a line, between the two halves `left` and `right`. */
function lineHyphen(
  left: string,
  right: string,
  mode: LineHyphen,
  words: Set<string> | undefined,
): string {
  const compound = words?.has(`${left}-${right}`.toLowerCase()) ?? false;
  const solid = words?.has(`${left}${right}`.toLowerCase()) ?? false;
  if (compound !== solid) return compound ? "-" : "";
  const last = left.slice(-1);
  // « state-of-|the-art »: a word hyphenated on both sides of the break.
  if (left.includes("-") && right.includes("-")) return "-";
  return keptHyphen(last, right.slice(0, 1), left) ? "-" : CUT[mode];
}

/**
 * Everything a comparison ignores: canonical accents, ligatures and full-width forms,
 * invisible characters, bullets that open a line, the shape of quotation marks, dashes and
 * ellipses, a hyphen that only cuts a word at a line end, and spacing. Case, superscripts,
 * fractions, quotation marks and digits glued to a word are content and stay.
 */
function fold(input: string, mode: LineHyphen, words?: Set<string>): string {
  const source = mode === "either";
  const open = source ? OPTIONAL : "";
  const clean = input
    .normalize("NFC")
    .replace(PRESENTATION, (c) => c.normalize("NFKC"))
    .replace(INVISIBLE, "");
  return (source ? markItems(clean) : clean)
    .replace(source ? SOURCE_BULLETS : QUOTE_BULLETS, "")
    .replace(GLYPH_PAIR, (pair, from: string, inner: string, to: string) =>
      to.charCodeAt(0) - from.charCodeAt(0) === 1
        ? `${open}${GLYPH}${inner}${open}${GLYPH}`
        : pair,
    )
    .replace(
      LINE_HYPHEN,
      (match, before: string, _after: string, at: number, whole: string) => {
        const left = whole.slice(Math.max(0, at - 40), at + 1);
        const right = whole.slice(at + match.length, at + match.length + 40);
        return (
          before +
          lineHyphen(
            /[\p{L}\p{N}-]*$/u.exec(left)?.[0] ?? before,
            /^[\p{L}\p{N}-]*/u.exec(right)?.[0] ?? "",
            mode,
            words,
          )
        );
      },
    )
    .replace(QUOTES, "'")
    .replace(GUILLEMETS, '"')
    .replace(DQUOTES, '"')
    .replace(HYPHENS, "-")
    .replace(LONG_DASHES, DASH)
    .replace(/…/g, "...")
    .replace(/\s+/g, " ")
    .trim();
}

/** A segment text with its footnote marks declared optional. */
function withoutNotes(segment: Segment): string {
  let text = segment.text;
  for (const [start, length] of [...(segment.appels ?? [])].reverse()) {
    const digits = [...text.slice(start, start + length)];
    text =
      text.slice(0, start) +
      digits.map((d) => OPTIONAL + d).join("") +
      text.slice(start + length);
  }
  return text;
}

/**
 * A case-blind form, for matching words (tolerance, scoring). A quotation is not checked
 * against it: capitals are content (« mW », « MW »), see `findQuote`.
 */
export function normalizeText(input: string): string {
  return fold(input, "drop").toLowerCase().replaceAll(DASH, "-");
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

/**
 * A quotation often starts mid-sentence, or capitalises the word it starts on: the case of
 * its first letter may differ, unless the next one is a capital (« MW », « US »).
 */
function otherInitial(needle: string): string | undefined {
  const start = /^[^\p{L}\p{N}]*(?=\p{L})/u.exec(needle)?.[0].length;
  if (start === undefined) return undefined;
  const letter = needle[start] as string;
  if (/\p{Lu}/u.test(needle[start + 1] ?? "")) return undefined;
  const other =
    letter === letter.toLowerCase()
      ? letter.toUpperCase()
      : letter.toLowerCase();
  if (other === letter || other.length !== 1) return undefined;
  return needle.slice(0, start) + other + needle.slice(start + 1);
}

/**
 * The readings of each fragment: a quotation copied with its line breaks has two, and each
 * may start with either case. Fragments are what a cut separates, so each has its own start.
 */
function needles(quote: string): string[][] {
  return quote
    .split(ELISION)
    .map((f) => {
      const whole = [fold(f, "drop"), fold(f, "keep")];
      // Marks around the whole quotation are the quoter's, not the source's.
      const readings = [
        ...whole,
        ...whole.flatMap((r) => /^"([^"]+)"$/.exec(r)?.[1] ?? []),
      ];
      const flipped = readings.map(otherInitial).filter((r) => r !== undefined);
      return [...new Set([...readings, ...flipped])];
    })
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
  /** Close but not there: only with a tolerance, and never `found`. */
  approximate: boolean;
  /** Non-overlapping places where the quotation reads; 0 when not found. */
  occurrences: number;
  /** Repeated, or under three words: found, but weak as proof. */
  weak: boolean;
  /** What the control cannot decide about a found quotation, in words: it is then to be read. */
  doubts: string[];
  /**
   * For a quotation cut with « […] »: the text left out between each two fragments. It is
   * found fragment by fragment, and is not a continuous quotation. Absent when no cut leaves
   * out anything but layout.
   */
  omitted?: string[];
  /** The closest passage of an approximate match, and how the quotation differs from it. */
  closest?: {
    passage: string;
    /** Words of the quotation that the passage does not have. */
    missing: string[];
    /** Words of the passage that the quotation leaves out. */
    extra: string[];
  };
}

const NO_MATCH: QuoteMatch = {
  found: false,
  segments: [],
  crossSegment: false,
  score: 0,
  approximate: false,
  occurrences: 0,
  weak: false,
  doubts: [],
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
  const words = vocabulary(doc.segments);
  for (const seg of doc.segments) {
    const marked = fold(withoutNotes(seg), "either", words);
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
  text[at] === "'" && /[tT]/.test(text[at + 1] ?? "") && !isWord(text[at + 2]);

/** What precedes `from` belongs to the word or the number that starts there. */
function cutsStart(text: string, from: number): boolean {
  if (joins(text, from) || joins(text, from - 1)) return true;
  if (!isWord(text[from])) return false;
  if (isWord(text[from - 1])) return true;
  // « n'envoie » is one word: without its « n' » it says the opposite.
  if (
    text[from - 1] === "'" &&
    /[nN]/.test(text[from - 2] ?? "") &&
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
  if (/[nN]/.test(text[to - 1] ?? "") && contracts(text, to)) return true;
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

type Span = { from: number; to: number };

/** Each fragment at its earliest place after the previous one. */
function chain(
  j: Joined,
  fragments: string[][],
  cursor: number,
): Span[] | undefined {
  const spans: Span[] = [];
  let at = cursor;
  for (const readings of fragments) {
    const match = locate(j, readings, at);
    if (!match) return undefined;
    spans.push(match);
    at = match.to;
  }
  return spans;
}

const stretch = (spans: Span[]) =>
  (spans.at(-1)?.to ?? 0) - (spans[0]?.from ?? 0);

/** The placement, fragments in order, that leaves the least text between them. */
function place(j: Joined, fragments: string[][]): Span[] | undefined {
  let best: Span[] | undefined;
  let next = chain(j, fragments, 0);
  // Once a start finds no chain, no later one can.
  while (next) {
    if (!best || stretch(next) < stretch(best)) best = next;
    if (fragments.length === 1) break;
    next = chain(j, fragments, (next[0] as Span).from + 1);
  }
  return best;
}

/** Positions, in each array, of one longest common subsequence. */
function lcs(a: string[], b: string[]): [number, number][] {
  const len = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  const at = (i: number, j: number) => len[i]?.[j] ?? 0;
  for (let i = a.length - 1; i >= 0; i--) {
    const row = len[i] as number[];
    for (let j = b.length - 1; j >= 0; j--)
      row[j] =
        a[i] === b[j]
          ? at(i + 1, j + 1) + 1
          : Math.max(at(i + 1, j), at(i, j + 1));
  }
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) pairs.push([i++, j++]);
    else if (at(i + 1, j) >= at(i, j + 1)) i++;
    else j++;
  }
  return pairs;
}

export interface FindOptions {
  /** Show the closest passage of a speech transcript, by words. Off by default. */
  tolerance?: { threshold: number };
}

/**
 * Under this many words a quotation is marked weak however often it reads: it proves no claim
 * (« guidelines shall », cut off from the « not » that follows). From there on, only a
 * repeated one is.
 */
export const WEAK_WORDS = 3;

/** Leader dots of a table of contents: five or more, so that « .... » in prose is not one. */
const LEADERS = /^(?:\.\s*){5,}$/;

/** What a cut leaves out, when that is more than layout. */
const leftOut = (text: string) => text !== "" && !LEADERS.test(text);

/** How many times, without overlap, the quotation can be read in the document. */
function occurrencesOf(j: Joined, fragments: string[][]): number {
  let count = 0;
  let next = chain(j, fragments, 0);
  while (next) {
    count += 1;
    next = chain(j, fragments, (next.at(-1) as Span).to);
  }
  return count;
}

/** The text of [from, to) as a reader is shown it. */
function shown(j: Joined, from: number, to: number): string {
  return j.text
    .slice(from, to)
    .replaceAll(DASH, "—")
    .replaceAll(GLYPH, "□")
    .trim();
}

/**
 * A line-end hyphen that neither the document nor spelling settles, read one way by the
 * quotation. Not a doubt when the quotation writes the break as the source does.
 */
function hyphenDoubts(j: Joined, quote: string, span: Span): string[] {
  const doubts: string[] = [];
  for (let at = span.from; at < span.to; at++) {
    if (j.text[at] !== "-" || !j.optional.has(at)) continue;
    const left = /[\p{L}\p{N}-]*$/u.exec(j.text.slice(0, at))?.[0] ?? "";
    const right = /^[\p{L}\p{N}-]*/u.exec(j.text.slice(at + 1))?.[0] ?? "";
    const asWritten = new RegExp(
      `${left}[-‐‑][ \\t]*\\r?\\n\\s*${right}`,
      "iu",
    );
    if (!asWritten.test(quote))
      doubts.push(
        `trait d’union de fin de ligne ambigu : « ${left}${right} » ou « ${left}-${right} »`,
      );
  }
  return doubts;
}

/**
 * The first letter may differ in case (see `otherInitial`). In a word of three characters or
 * fewer, or with a digit, the case may be the meaning (« Mb », « mb »): that is not decided here.
 */
function initialDoubts(j: Joined, fragment: string, span: Span): string[] {
  const first = /[\p{L}\p{N}]+/u;
  const cited = first.exec(fold(fragment, "drop"))?.[0] ?? "";
  const read = first.exec(j.text.slice(span.from, span.to))?.[0] ?? "";
  const differs =
    cited[0] !== read[0] && cited[0]?.toLowerCase() === read[0]?.toLowerCase();
  if (!differs || (read.length > 3 && !/\p{N}/u.test(read))) return [];
  return [
    `casse de la première lettre : « ${cited} » cité, « ${read} » dans la source`,
  ];
}

/**
 * Locate a quotation in a document. Only an exact match, after normalisation, is found;
 * a tolerance adds the closest passage to an answer that stays « not found ».
 */
export function findQuote(
  doc: SourceDoc,
  quote: string,
  options: FindOptions = {},
): QuoteMatch {
  const fragments = needles(quote);
  // Punctuation alone quotes nothing.
  if (
    fragments.length === 0 ||
    tokens(quoteFragments(quote).join(" ")).length === 0
  )
    return NO_MATCH;
  const joined = join(doc);

  const matches = place(joined, fragments);
  if (matches) {
    const hit = new Set<string>();
    let crossSegment = false;
    for (const match of matches) {
      const segs = segmentsAt(joined, match.from, match.to);
      for (const s of segs) hit.add(s);
      if (segs.length > 1) crossSegment = true;
    }
    const occurrences = occurrencesOf(joined, fragments);
    // Words as written: a compound or an elision is one, a lone sign (« % », « ! ») none.
    const words = fragments
      .flatMap((readings) => readings[0]?.split(" ") ?? [])
      .filter((w) => WORD.test(w));
    // One fragment of the quotation per match: the empty ones have no needle.
    const written = quote.split(ELISION).filter((f) => fold(f, "drop") !== "");
    const doubts = matches.flatMap((match, i) => [
      ...hyphenDoubts(joined, written[i] ?? "", match),
      ...initialDoubts(joined, written[i] ?? "", match),
    ]);
    const omitted = matches
      .slice(1)
      .map((m, i) => shown(joined, matches[i]?.to ?? 0, m.from))
      .filter(leftOut);
    return {
      found: true,
      doubts,
      occurrences,
      weak: words.length < WEAK_WORDS || occurrences > 1,
      segments: [...hit],
      crossSegment,
      score: 1,
      approximate: false,
      ...(omitted.length > 0 ? { omitted } : {}),
    };
  }
  if (!options.tolerance || fragments.length > 1) return NO_MATCH;
  return closest(
    joined,
    quoteFragments(quote).join(" "),
    options.tolerance.threshold,
  );
}

/** The passage that shares the most words with a quotation. It is shown, never counted. */
function closest(j: Joined, quote: string, threshold: number): QuoteMatch {
  const q = tokens(quote);
  if (q.length < 3) return NO_MATCH;
  const words = [...j.text.matchAll(/[\p{L}\p{N}%]+/gu)];
  const flat = words.map((w) => w[0].toLowerCase());
  const window = Math.ceil(q.length * 1.25);
  const wanted = new Set(q);
  let best: [number, number][] = [];
  let bestAt = 0;
  const span = (p: [number, number][]) =>
    (p.at(-1)?.[1] ?? 0) - (p[0]?.[1] ?? 0);
  for (let i = 0; i < flat.length; i++) {
    // A window that does not open on a word of the quotation has a better neighbour.
    if (!wanted.has(flat[i] as string)) continue;
    const pairs = lcs(q, flat.slice(i, i + window));
    if (
      pairs.length > best.length ||
      (pairs.length === best.length && span(pairs) < span(best))
    ) {
      best = pairs;
      bestAt = i;
    }
  }
  const score = best.length / q.length;
  if (score < threshold || best.length === 0) return { ...NO_MATCH, score };
  const first = bestAt + (best[0]?.[1] ?? 0);
  const last = bestAt + (best.at(-1)?.[1] ?? 0);
  const inQuote = new Set(best.map(([i]) => i));
  const inPassage = new Set(best.map(([, i]) => bestAt + i));
  const from = words[first]?.index ?? 0;
  const to = (words[last]?.index ?? 0) + (flat[last]?.length ?? 0);
  return {
    ...NO_MATCH,
    segments: segmentsAt(j, from, to),
    crossSegment: segmentsAt(j, from, to).length > 1,
    score,
    approximate: true,
    closest: {
      passage: shown(j, from, to),
      missing: q.filter((_, i) => !inQuote.has(i)),
      extra: flat
        .slice(first, last + 1)
        .filter((_, i) => !inPassage.has(first + i)),
    },
  };
}
