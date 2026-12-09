// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { findQuote } from "./normalize.ts";
import type {
  Affirmation,
  Drapeau,
  Preuve,
  Report,
  SourceDoc,
  Soutien,
  TypeAffirmation,
} from "./types.ts";

interface LegacyEvidence {
  source: string;
  passage: string;
  nature: Preuve["nature"];
  origine: string;
  limite: string;
}

interface LegacyAffirmation {
  citation: string;
  emplacement: string;
  perimetre: string;
  qualification: string;
  motif: string;
  preuves: LegacyEvidence[];
  alternative: string;
  impact: string;
  action: string;
  reexaminer_si: string;
  decodage?: {
    nature?: string;
    question?: string | null;
    piece_attendue?: string | null;
  };
}

export interface LegacyReport {
  version: "1.0" | "1.1";
  date: string;
  objet: string;
  decision: string;
  affirmations: LegacyAffirmation[];
}

const SOUTIEN: Record<string, { soutien: Soutien; drapeaux: Drapeau[] }> = {
  DEMONSTRATED: { soutien: "SUPPORTED", drapeaux: [] },
  PARTIALLY_SUPPORTED: { soutien: "PARTIAL", drapeaux: [] },
  CONTRADICTED: { soutien: "CONTRADICTED", drapeaux: [] },
  UNVERIFIED: { soutien: "UNSUPPORTED", drapeaux: [] },
  AMBIGUOUS: { soutien: "UNCHECKABLE", drapeaux: [] },
  NOT_TESTABLE: { soutien: "UNCHECKABLE", drapeaux: [] },
  NOT_APPLICABLE: { soutien: "UNCHECKABLE", drapeaux: [] },
  MISLEADING: { soutien: "PARTIAL", drapeaux: ["SCOPE_WIDENED"] },
};

const TYPE: Record<string, TypeAffirmation> = {
  capacite: "capacite",
  architecture: "architecture",
  engagement_contractuel: "engagement",
  hypothese: "hypothese",
  affirmation_marketing: "marketing",
  affirmation_factuelle: "chiffre",
};

export function isLegacyReport(value: unknown): value is LegacyReport {
  const v = value as { version?: unknown; affirmations?: unknown } | null;
  return (
    v !== null &&
    typeof v === "object" &&
    (v.version === "1.0" || v.version === "1.1") &&
    Array.isArray(v.affirmations)
  );
}

export interface MigrationResult {
  report: Report;
  /** Legacy citations that could not be located in the source: the migration is refused when any remains. */
  introuvables: string[];
}

/**
 * Convert a 1.0 or 1.1 report. Every citation must be found in the given source, because v2
 * anchors each claim on a segment. Support levels follow the mapping documented in the plan.
 */
export function migrateLegacy(
  legacy: LegacyReport,
  source: SourceDoc,
  extra: { pack?: string } = {},
): MigrationResult {
  const introuvables: string[] = [];
  const affirmations: Affirmation[] = [];
  for (const [i, a] of legacy.affirmations.entries()) {
    const match = findQuote(source, a.citation);
    const segment = match.segments[0];
    if (!match.found || segment === undefined) {
      introuvables.push(a.citation);
      continue;
    }
    const mapped = SOUTIEN[a.qualification] ?? {
      soutien: "UNCHECKABLE" as Soutien,
      drapeaux: [],
    };
    const preuves: Preuve[] = a.preuves.map((p) => {
      const found = findQuote(source, p.passage);
      return {
        source: p.source,
        ...(found.found ? { source_id: source.id } : {}),
        passage: p.passage,
        nature: p.nature,
        origine: p.origine,
        limite: p.limite,
      };
    });
    const open =
      mapped.soutien === "UNSUPPORTED" || mapped.soutien === "UNCHECKABLE";
    const question = a.decodage?.question ?? undefined;
    const claim: Affirmation = {
      id: `a${String(i + 1).padStart(2, "0")}`,
      citation: a.citation,
      segment_id: segment,
      type:
        TYPE[a.decodage?.nature ?? ""] ??
        (/\d/.test(a.citation) ? "chiffre" : "capacite"),
      decision_en_jeu: a.impact,
      soutien: mapped.soutien,
      drapeaux: mapped.drapeaux,
      motif: a.motif,
      preuves,
      alternative: a.alternative,
      prochaine_action: a.action,
      reexaminer_si: a.reexaminer_si,
    };
    if (open) claim.question = question ?? a.action;
    else if (question) claim.question = question;
    affirmations.push(claim);
  }
  const report: Report = {
    schema: "pipeau.report.v2",
    date: legacy.date,
    objet: legacy.objet,
    decision: legacy.decision,
    langue: "fr",
    source: {
      sha256: source.sha256,
      origine: source.origin,
      kind: source.kind,
    },
    pack: extra.pack ?? "ia",
    couverture: {
      lu: "Rapport migré depuis le format 1.x.",
      non_lu: [],
      images_non_lues: 0,
      mode: "complet",
    },
    affirmations,
  };
  return { report, introuvables };
}
