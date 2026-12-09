// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import type { Segment } from "../core/types.ts";
import { decimalsOf, parseNumber } from "./calc.ts";

export interface NumericFinding {
  segment_id: string;
  kind: "ecart_calcul" | "calcul_concordant" | "pourcentage_sans_effectif";
  detail: string;
  annonce?: number;
  calcule?: number;
}

const NUM = String.raw`(\d[\d\s  .,]*\d|\d)`;
const PERCENT = new RegExp(`${NUM}\\s*(?:%|pour\\s?cent|percent)`, "giu");
const RATIO_WORDS = new RegExp(
  `${NUM}(?:\\s+[\\p{L}'’-]+){0,3}\\s+(?:sur|parmi|out\\s+of|of)\\s+${NUM}`,
  "giu",
);
const RATIO_SUR_FIRST = new RegExp(
  `(?:sur|parmi)\\s+${NUM}(?:\\s+[\\p{L}'’-]+){0,3}\\s*[,:]\\s*${NUM}`,
  "giu",
);
const RATIO_SLASH = new RegExp(`${NUM}\\s*/\\s*${NUM}`, "giu");

function percentsOf(text: string): { raw: string; value: number }[] {
  const out: { raw: string; value: number }[] = [];
  for (const m of text.matchAll(PERCENT)) {
    const raw = m[1] ?? "";
    const value = parseNumber(raw);
    if (value !== undefined) out.push({ raw, value });
  }
  return out;
}

function ratiosOf(text: string): { label: string; value: number }[] {
  const out: { label: string; value: number }[] = [];
  // "Sur 200 fiches, 198 sont utilisables" : the denominator comes first.
  for (const m of text.matchAll(RATIO_SUR_FIRST)) {
    const b = parseNumber(m[1] ?? "");
    const a = parseNumber(m[2] ?? "");
    if (a !== undefined && b !== undefined && b !== 0) {
      out.push({ label: `${m[2]} sur ${m[1]}`, value: (a / b) * 100 });
    }
  }
  for (const re of [RATIO_WORDS, RATIO_SLASH]) {
    for (const m of text.matchAll(re)) {
      const a = parseNumber(m[1] ?? "");
      const b = parseNumber(m[2] ?? "");
      // "1/2" or "24/7" are fractions and schedules, not counts.
      const schedule =
        a !== undefined &&
        b !== undefined &&
        a <= 31 &&
        b <= 31 &&
        /^\d{1,2}\s*\/\s*\d{1,2}$/.test(m[0]);
      if (a !== undefined && b !== undefined && b !== 0 && !schedule) {
        out.push({ label: `${m[1]} sur ${m[2]}`, value: (a / b) * 100 });
      }
    }
  }
  return out;
}

/**
 * Recompute a percentage whenever its numerator and denominator are written next to it,
 * and flag a percentage that comes with no count at all.
 */
export function scanNumbers(segments: readonly Segment[]): NumericFinding[] {
  const findings: NumericFinding[] = [];
  for (const seg of segments) {
    const percents = percentsOf(seg.text);
    if (percents.length === 0) continue;
    const ratios = ratiosOf(seg.text);
    if (ratios.length === 0) {
      findings.push({
        segment_id: seg.id,
        kind: "pourcentage_sans_effectif",
        detail: `${percents.map((p) => `${p.raw} %`).join(", ")} sans numérateur ni dénominateur dans le même passage.`,
      });
      continue;
    }
    for (const p of percents) {
      const tolerance = 0.5 * 10 ** -decimalsOf(p.raw) + 1e-9;
      const best = ratios
        .map((r) => ({ r, gap: Math.abs(r.value - p.value) }))
        .sort((x, y) => x.gap - y.gap)[0];
      if (!best) continue;
      if (best.gap <= tolerance) {
        findings.push({
          segment_id: seg.id,
          kind: "calcul_concordant",
          detail: `${p.raw} % correspond à ${best.r.label}.`,
          annonce: p.value,
          calcule: best.r.value,
        });
      } else {
        findings.push({
          segment_id: seg.id,
          kind: "ecart_calcul",
          detail: `${p.raw} % annoncé, mais ${best.r.label} donne ${best.r.value.toFixed(2)} %.`,
          annonce: p.value,
          calcule: best.r.value,
        });
      }
    }
  }
  return findings;
}
