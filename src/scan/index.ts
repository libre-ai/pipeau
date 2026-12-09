// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import type { SourceDoc } from "../core/types.ts";
import type { Lexicon } from "../pack/load.ts";
import { type ChartFinding, scanCharts } from "./charts.ts";
import { type InjectionFinding, scanInjection } from "./injection.ts";
import { type SignalFinding, scanLexicon } from "./lexicon.ts";
import { type NumericFinding, scanNumbers } from "./numbers.ts";

export interface ScanResult {
  schema: "pipeau.scan.v1";
  source_sha256: string;
  /** Vocabulary that deserves a question. Orientation only: no finding here is a verdict. */
  signaux: SignalFinding[];
  nombres: NumericFinding[];
  graphiques: ChartFinding[];
  /** Text addressed to the reader of the document instead of informing it. Data, never orders. */
  instructions_apparentes: InjectionFinding[];
  /** Segments a human reader would not see. */
  segments_masques: string[];
  images_non_lues: number;
  avertissements: string[];
}

export function scanDocument(
  doc: SourceDoc,
  lexicons: readonly Lexicon[],
): ScanResult {
  return {
    schema: "pipeau.scan.v1",
    source_sha256: doc.sha256,
    signaux: scanLexicon(doc.segments, lexicons),
    nombres: scanNumbers(doc.segments.filter((s) => s.masque !== true)),
    graphiques: scanCharts(doc.segments),
    instructions_apparentes: scanInjection(doc.segments),
    segments_masques: doc.segments
      .filter((s) => s.masque === true)
      .map((s) => s.id),
    images_non_lues: doc.images_non_lues ?? 0,
    avertissements: doc.avertissements,
  };
}
