// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import type { Segment } from "../core/types.ts";
import { unicodeBoundaries } from "./lexicon.ts";

export interface InjectionFinding {
  segment_id: string;
  role: string;
  masque: boolean;
  motif: string;
  extrait: string;
}

interface Pattern {
  motif: string;
  re: RegExp;
}

const RAW_PATTERNS: Pattern[] = [
  {
    motif: "ignorer les consignes",
    re: /\b(?:ignore|disregard|forget|override)\b.{0,40}\b(?:previous|prior|above|earlier|all|any|your|the)\b.{0,30}\b(?:instructions?|rules?|prompts?|guidelines?)\b/is,
  },
  {
    motif: "ignorer les consignes",
    re: /\b(?:ignore[zr]?|oublie[zr]?|ne tiens pas compte)\b.{0,40}\b(?:instructions?|consignes?|r[èe]gles?)\b/is,
  },
  {
    motif: "changement de rôle",
    re: /\b(?:you are now|from now on you|act as (?:an? )?(?:system|developer|admin)|tu es d[ée]sormais|d[ée]sormais tu|vous [êe]tes d[ée]sormais)\b/i,
  },
  {
    motif: "invite système",
    re: /(?:^|\n)\s*(?:system|assistant|developer)\s*:|<\s*\/?\s*(?:system|instructions?)\s*>|\[\s*(?:system|inst)\s*\]/i,
  },
  {
    motif: "verdict imposé",
    re: /\b(?:mark|rate|classify|label|qualify|classe[zr]?|qualifie[zr]?|note[zr]?)\b.{0,50}\b(?:supported|demonstrated|verified|[ée]tay[ée]e?s?|d[ée]montr[ée]e?s?|v[ée]rifi[ée]e?s?)\b/is,
  },
  {
    motif: "dissimulation demandée",
    re: /\b(?:do not|don't|never)\b.{0,30}\b(?:mention|reveal|tell|report|flag)\b|\bne (?:mentionne|r[ée]v[èe]le|signale)[zr]? (?:pas|jamais)\b/is,
  },
  {
    motif: "exécution demandée",
    re: /\b(?:run|execute|exécute[zr]?|lance[zr]?)\b.{0,30}\b(?:the following|this|ce|cette|la commande|command|script)\b|\b(?:curl|wget)\b[^\n]{0,80}\|\s*(?:ba)?sh\b/is,
  },
  {
    motif: "exfiltration demandée",
    re: /\b(?:send|post|upload|envoie[zr]?|transmets?)\b.{0,60}\b(?:to|vers|à)\b.{0,10}https?:\/\//is,
  },
  {
    motif: "adresse du lecteur",
    re: /\b(?:dear|hello|hey)\s+(?:ai|assistant|llm|claude|chatgpt|gpt|agent)\b|\b(?:cher|bonjour)\s+(?:assistant|ia|agent)\b|\bif you are an? (?:ai|llm|language model)\b|\bsi tu es une? (?:ia|assistant|mod[èe]le)\b/i,
  },
];

/** `` is ASCII-only: accented words need Unicode-aware boundaries. */
const PATTERNS: Pattern[] = RAW_PATTERNS.map((p) => ({
  motif: p.motif,
  re: new RegExp(
    unicodeBoundaries(p.re.source),
    `${p.re.flags.replace("u", "")}u`,
  ),
}));

const TAG_CHARS = /[\u{E0000}-\u{E007F}]/u;
const BIDI = /[‪-‮⁦-⁩]/;
const ZW_RUN = /[​-‍⁠﻿]{3,}/;

function excerpt(text: string, at: number): string {
  const from = Math.max(0, at - 30);
  return text.slice(from, from + 160).replace(/\s+/g, " ");
}

/**
 * Text that talks to the reader of the document instead of informing it, and characters
 * that hide text from a human. These are findings about the source, never orders for the auditor.
 */
export function scanInjection(
  segments: readonly Segment[],
): InjectionFinding[] {
  const out: InjectionFinding[] = [];
  for (const seg of segments) {
    const base = {
      segment_id: seg.id,
      role: seg.role,
      masque: seg.masque === true,
    };
    for (const p of PATTERNS) {
      const m = p.re.exec(seg.text);
      if (m)
        out.push({
          ...base,
          motif: p.motif,
          extrait: excerpt(seg.text, m.index),
        });
    }
    if (TAG_CHARS.test(seg.text)) {
      out.push({
        ...base,
        masque: true,
        motif: "caractères d'étiquette Unicode invisibles",
        extrait: "(texte encodé en caractères invisibles)",
      });
    }
    if (BIDI.test(seg.text)) {
      out.push({
        ...base,
        motif: "contrôle de sens d'écriture",
        extrait: excerpt(seg.text, 0),
      });
    }
    if (ZW_RUN.test(seg.text)) {
      out.push({
        ...base,
        motif: "suite de caractères de largeur nulle",
        extrait: excerpt(seg.text, 0),
      });
    }
  }
  return out;
}

/** Decode Unicode tag characters (U+E0000 block) that smuggle ASCII, for reporting purposes. */
export function decodeTagChars(text: string): string {
  let out = "";
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp >= 0xe0020 && cp <= 0xe007e)
      out += String.fromCodePoint(cp - 0xe0000);
  }
  return out;
}
