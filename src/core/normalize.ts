// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import type { SourceDoc } from "./types.ts";

const QUOTES = /[‘’‚‛′´`]/g;
const DQUOTES = /[“”„‟«»″]/g;
const DASHES = /[‐‑‒–—―−]/g;
const INVISIBLE = /­|​|‌|‍|⁠|﻿/g;

/**
 * Canonical form used to compare a quotation with its source: compatibility
 * normalisation, typographic quotes and dashes folded to ASCII, hyphenation at
 * a line end rejoined, invisible characters dropped, case and spacing folded.
 */
export function normalizeText(input: string): string {
  return input
    .normalize("NFKC")
    .replace(INVISIBLE, "")
    .replace(/-\s*\r?\n\s*/g, "")
    .replace(QUOTES, "'")
    .replace(DQUOTES, " ")
    .replace(/"/g, " ")
    .replace(DASHES, "-")
    .replace(/…/g, "...")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Word tokens of a normalised text, punctuation removed. */
export function tokens(input: string): string[] {
  return normalizeText(input)
    .split(/[^\p{L}\p{N}%]+/u)
    .filter((t) => t.length > 0);
}

/** A quotation may elide passages with "[…]" or "[...]": each fragment must appear, in order. */
export function quoteFragments(quote: string): string[] {
  return quote
    .split(/\[\s*(?:…|\.{3})\s*\]/)
    .map((f) => normalizeText(f))
    .filter((f) => f.length > 0);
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
  /** Start offset of each segment inside `text`, with its id. */
  starts: { id: string; from: number; to: number }[];
}

function join(doc: SourceDoc): Joined {
  const starts: Joined["starts"] = [];
  let text = "";
  for (const seg of doc.segments) {
    const norm = normalizeText(seg.text);
    if (norm === "") continue;
    const from = text.length;
    text += norm;
    starts.push({ id: seg.id, from, to: text.length });
    text += " ";
  }
  return { text, starts };
}

function segmentsAt(j: Joined, from: number, to: number): string[] {
  return j.starts.filter((s) => s.from < to && s.to > from).map((s) => s.id);
}

const WORD = /[\p{L}\p{N}]/u;
const isWord = (c: string | undefined) => c !== undefined && WORD.test(c);

/** A footnote mark glued to a word by the PDF text layer: « euros18 ». */
const GLUED_NOTE = /^\d{1,3}(?![\p{L}\p{N}])/u;

/** The match [from, to) neither starts nor ends inside a word or a number. */
function onBoundaries(text: string, from: number, to: number): boolean {
  const before = text.slice(Math.max(0, from - 5), from);
  const after = text.slice(to, to + 5);
  if (isWord(text[from])) {
    if (isWord(text[from - 1])) return false;
    // « 3,45 » and « 1 345 » are one number each; « 2020 500 » are two.
    if (/^\d/.test(text.slice(from)) && /\d[.,]$/.test(before)) return false;
    if (
      /^\d{3}(?!\d)/.test(text.slice(from, from + 4)) &&
      /(?<![\d.,])\d{1,3} $/.test(before)
    )
      return false;
  }
  if (isWord(text[to - 1])) {
    const note = /\p{Ll}{3}$/u.test(text.slice(to - 3, to));
    if (isWord(text[to]) && !(note && GLUED_NOTE.test(after))) return false;
    if (/\d$/.test(text.slice(to - 1, to))) {
      if (/^[.,]\d/.test(after)) return false;
      const group = /(?<![\d.,])\d{1,3}$/.test(
        text.slice(Math.max(0, to - 5), to),
      );
      if (group && /^ \d{3}(?!\d)/.test(after)) return false;
    }
  }
  return true;
}

/** Start of the first occurrence of `fragment` at or after `cursor` that lies on boundaries. */
function locate(text: string, fragment: string, cursor: number): number {
  let at = text.indexOf(fragment, cursor);
  while (at >= 0 && !onBoundaries(text, at, at + fragment.length))
    at = text.indexOf(fragment, at + 1);
  return at;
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

/** Locate a quotation in a document. Exact (after normalisation) unless a tolerance is given. */
export function findQuote(
  doc: SourceDoc,
  quote: string,
  options: FindOptions = {},
): QuoteMatch {
  const fragments = quoteFragments(quote);
  if (fragments.length === 0) return NO_MATCH;
  const joined = join(doc);

  let cursor = 0;
  const hit = new Set<string>();
  let crossSegment = false;
  let exact = true;
  for (const fragment of fragments) {
    const at = locate(joined.text, fragment, cursor);
    if (at < 0) {
      exact = false;
      break;
    }
    const segs = segmentsAt(joined, at, at + fragment.length);
    for (const s of segs) hit.add(s);
    if (segs.length > 1) crossSegment = true;
    cursor = at + fragment.length;
  }
  if (exact) {
    return {
      found: true,
      segments: [...hit],
      crossSegment,
      score: 1,
      approximate: false,
    };
  }
  if (!options.tolerance) return NO_MATCH;
  return fuzzy(doc, fragments.join(" "), options.tolerance.threshold);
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
