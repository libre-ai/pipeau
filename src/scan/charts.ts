// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import type { Segment } from "../core/types.ts";
import { parseNumber } from "./calc.ts";

export interface ChartFinding {
  segment_id: string;
  chart_id?: string;
  kind:
    | "axe_tronque"
    | "graphique_sans_titre"
    | "serie_sans_nom"
    | "secteurs_au_dela_de_100";
  detail: string;
}

const HEAD = /^Graphique « (.*?) » \((.*?)\)\./;
const AXIS_MIN = /Axe des valeurs : (?:minimum ([^\s,.;]+(?:[.,]\d+)?))?/;
const SERIES = /Série « (.*?) » : ([\s\S]*?)\.(?= Série| Axe|$)/g;
const BASELINE_KINDS = new Set([
  "barres",
  "barres horizontales",
  "colonnes",
  "aires",
]);

/** Inspect the chart segments that `ingestPptx` produced. */
export function scanCharts(segments: readonly Segment[]): ChartFinding[] {
  const findings: ChartFinding[] = [];
  for (const seg of segments) {
    if (seg.role !== "donnee_graphique") continue;
    const head = HEAD.exec(seg.text);
    if (!head) continue;
    const title = head[1] ?? "";
    const kind = head[2] ?? "";
    const base = {
      segment_id: seg.id,
      ...(seg.locator.chart_id !== undefined
        ? { chart_id: seg.locator.chart_id }
        : {}),
    };
    if (title === "sans titre") {
      findings.push({
        ...base,
        kind: "graphique_sans_titre",
        detail:
          "Le graphique n'a pas de titre : l'unité et le périmètre restent à deviner.",
      });
    }
    const axis = AXIS_MIN.exec(seg.text);
    const min = axis?.[1] !== undefined ? parseNumber(axis[1]) : undefined;
    if (BASELINE_KINDS.has(kind) && min !== undefined && min > 0) {
      findings.push({
        ...base,
        kind: "axe_tronque",
        detail: `Graphique en ${kind} dont l'axe des valeurs commence à ${min} et non à 0 : les écarts paraissent plus grands qu'ils ne sont.`,
      });
    }
    let total = 0;
    let count = 0;
    for (const s of seg.text.matchAll(SERIES)) {
      if (s[1] === "sans nom") {
        findings.push({
          ...base,
          kind: "serie_sans_nom",
          detail: "Une série n'a pas de nom.",
        });
      }
      for (const pt of (s[2] ?? "").split(" ; ")) {
        const v = parseNumber(pt.split(" = ")[1] ?? "");
        if (v !== undefined) {
          total += v;
          count += 1;
        }
      }
    }
    if (kind === "secteurs" && count > 1 && total > 100.5 && total < 400) {
      findings.push({
        ...base,
        kind: "secteurs_au_dela_de_100",
        detail: `Les parts d'un graphique en secteurs totalisent ${total}.`,
      });
    }
  }
  return findings;
}
