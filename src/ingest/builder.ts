// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { sha256Hex } from "../core/schemas.ts";
import type {
  Locator,
  Provenance,
  Segment,
  SegmentRole,
  SourceDoc,
  SourceKind,
} from "../core/types.ts";

export interface AddOptions {
  role?: SegmentRole;
  provenance?: Provenance;
  masque?: boolean;
  /** `text` wraps each of its footnote marks in NOTE characters. */
  appels?: boolean;
}

/** Surrounds a footnote mark in a text handed to the builder. */
export const NOTE = "\u0001";

export interface BuildInput {
  kind: SourceKind;
  origin: string;
  bytes: Uint8Array | string;
  language?: string;
  title?: string;
  now?: Date;
}

/** Accumulates segments with stable ids and produces a SourceDoc. */
export class DocBuilder {
  readonly segments: Segment[] = [];
  readonly warnings: string[] = [];
  imagesNonLues = 0;

  add(
    text: string,
    locator: Locator,
    options: AddOptions = {},
  ): Segment | undefined {
    let clean = text
      .replace(/[ \t]+/g, " ")
      .replace(/\s*\n\s*/g, "\n")
      .trim();
    const appels: [number, number][] = [];
    if (options.appels === true) {
      const parts = clean.split(NOTE);
      clean = "";
      for (const [i, part] of parts.entries()) {
        if (i % 2 === 1) appels.push([clean.length, part.length]);
        clean += part;
      }
    }
    if (clean === "") return undefined;
    const segment: Segment = {
      id: `s${String(this.segments.length + 1).padStart(4, "0")}`,
      text: clean,
      locator,
      role: options.role ?? "corps",
      provenance: options.provenance ?? "extrait",
    };
    if (options.masque === true) segment.masque = true;
    if (appels.length > 0) segment.appels = appels;
    this.segments.push(segment);
    return segment;
  }

  warn(message: string): void {
    if (!this.warnings.includes(message)) this.warnings.push(message);
  }

  build(input: BuildInput): SourceDoc {
    const bytes =
      typeof input.bytes === "string"
        ? new TextEncoder().encode(input.bytes)
        : input.bytes;
    const sha = sha256Hex(bytes);
    const body = this.segments.map((s) => s.text).join(" ");
    const language = input.language ?? detectLanguage(body);
    const doc: SourceDoc = {
      schema: "pipeau.sourcedoc.v1",
      id: `src-${sha.slice(0, 12)}`,
      kind: input.kind,
      origin: input.origin,
      captured_at: (input.now ?? new Date()).toISOString(),
      sha256: sha,
      segments: this.segments,
      avertissements: this.warnings,
    };
    if (language !== undefined) doc.language = language;
    if (input.title !== undefined && input.title !== "")
      doc.title = input.title;
    if (this.imagesNonLues > 0) doc.images_non_lues = this.imagesNonLues;
    return doc;
  }
}

const FR = [
  "le",
  "la",
  "les",
  "des",
  "est",
  "une",
  "dans",
  "pour",
  "que",
  "qui",
  "sur",
  "avec",
  "pas",
  "nous",
  "vous",
  "ce",
  "ces",
  "au",
  "du",
  "et",
];
const EN = [
  "the",
  "and",
  "of",
  "to",
  "in",
  "is",
  "for",
  "that",
  "with",
  "on",
  "are",
  "this",
  "we",
  "you",
  "it",
  "as",
  "by",
  "be",
  "from",
  "our",
];

/** Rough fr/en guess from stop words. Returns undefined when neither dominates. */
export function detectLanguage(text: string): string | undefined {
  const words = text
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .slice(0, 4000);
  if (words.length < 20) return undefined;
  const fr = new Set(FR);
  const en = new Set(EN);
  let f = 0;
  let e = 0;
  for (const w of words) {
    if (fr.has(w)) f += 1;
    if (en.has(w)) e += 1;
  }
  if (f === 0 && e === 0) return undefined;
  if (f > e * 1.2) return "fr";
  if (e > f * 1.2) return "en";
  return undefined;
}

export interface Chunk {
  text: string;
  start: number;
  end: number;
}

/** Split a text into paragraphs, then into sentences when a paragraph exceeds `max`. */
export function chunkText(text: string, max = 900): Chunk[] {
  const chunks: Chunk[] = [];
  const paragraph = /[^\n]+(?:\n(?!\s*\n)[^\n]*)*/g;
  for (const m of text.matchAll(paragraph)) {
    const para = m[0];
    const base = m.index ?? 0;
    if (para.trim() === "") continue;
    if (para.length <= max) {
      chunks.push({ text: para, start: base, end: base + para.length });
      continue;
    }
    let from = 0;
    let acc = 0;
    const sentence = /[^.!?\n]+[.!?]+(?:\s+|$)|[^.!?\n]+$/g;
    for (const s of para.matchAll(sentence)) {
      const at = s.index ?? 0;
      if (at + s[0].length - from > max && at > from) {
        chunks.push({
          text: para.slice(from, at),
          start: base + from,
          end: base + at,
        });
        from = at;
      }
      acc = at + s[0].length;
    }
    if (acc > from) {
      chunks.push({
        text: para.slice(from, acc),
        start: base + from,
        end: base + acc,
      });
    }
  }
  return chunks;
}
