// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import type { Segment } from "../core/types.ts";
import type { Lexicon, LexiconSignal } from "../pack/load.ts";

export interface SignalFinding {
  segment_id: string;
  id: string;
  signal?: string;
  catalogue?: string;
  libelle: string;
  question: string;
  poids: LexiconSignal["poids"];
  extrait: string;
}

const LEFT = "(?<![\\p{L}\\p{N}_])";
const RIGHT = "(?![\\p{L}\\p{N}_])";

/** `\b` is ASCII-only in JavaScript: turn it into a Unicode-aware boundary, left or right by position. */
export function unicodeBoundaries(source: string): string {
  let out = "";
  for (let i = 0; i < source.length; i++) {
    if (source[i] === "\\" && source[i + 1] === "b") {
      const prev = out.slice(-1);
      const left =
        out === "" ||
        prev === "(" ||
        prev === "|" ||
        out.endsWith("(?:") ||
        out.endsWith("(?=") ||
        // `.{0,40}(?:mot)`: a boundary that opens a group opens a word.
        source[i + 2] === "(" ||
        source[i + 2] === "[";
      out += left ? LEFT : RIGHT;
      i += 1;
    } else if (source[i] === "\\") {
      out += source[i] ?? "";
      out += source[i + 1] ?? "";
      i += 1;
    } else {
      out += source[i] ?? "";
    }
  }
  return out;
}

const cache = new Map<string, RegExp>();

function compile(source: string): RegExp {
  let re = cache.get(source);
  if (!re) {
    re = new RegExp(unicodeBoundaries(source), "iu");
    cache.set(source, re);
  }
  return re;
}

/** Marketing and AI-promise vocabulary found in the segments. Orients attention, never rules. */
export function scanLexicon(
  segments: readonly Segment[],
  lexicons: readonly Lexicon[],
): SignalFinding[] {
  const out: SignalFinding[] = [];
  for (const seg of segments) {
    if (seg.masque === true) continue;
    for (const lexicon of lexicons) {
      for (const sig of lexicon.signaux) {
        for (const motif of sig.motifs) {
          const m = seg.text.match(compile(motif));
          if (m?.index === undefined) continue;
          out.push({
            segment_id: seg.id,
            id: sig.id,
            ...(sig.signal !== undefined ? { signal: sig.signal } : {}),
            ...(sig.catalogue !== undefined
              ? { catalogue: sig.catalogue }
              : {}),
            libelle: sig.libelle,
            question: sig.question,
            poids: sig.poids,
            extrait: seg.text
              .slice(Math.max(0, m.index - 40), m.index + m[0].length + 40)
              .replace(/\s+/g, " "),
          });
          break;
        }
      }
    }
  }
  return out;
}
