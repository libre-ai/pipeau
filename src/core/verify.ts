// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { type FindOptions, findQuote, type QuoteMatch } from "./normalize.ts";
import { isSchemaId, type SchemaId, validateSchema } from "./schemas.ts";
import type {
  Claims,
  Finding,
  Report,
  SourceDoc,
  VerifyResult,
} from "./types.ts";

export interface VerifyOptions {
  /** Other ingested documents that hold evidence passages, by SourceDoc id. */
  evidence?: ReadonlyMap<string, SourceDoc>;
  find?: FindOptions;
}

function emptyStats(): VerifyResult["stats"] {
  return {
    items: 0,
    citations_ok: 0,
    citations_missing: 0,
    passages_ok: 0,
    passages_missing: 0,
    passages_unchecked: 0,
  };
}

function finish(
  schema: string,
  findings: Finding[],
  stats: VerifyResult["stats"],
): VerifyResult {
  return {
    ok: !findings.some((f) => f.severity === "error"),
    schema,
    findings,
    stats,
  };
}

/** What separates an approximate quotation from its source, for whoever has to copy it. */
function nearness(match: QuoteMatch): string {
  const words = (w: string[] | undefined) =>
    w?.length ? w.join(", ") : "aucun";
  return `Passage le plus proche (${match.segments.join(", ")}, similarité ${match.score.toFixed(2)}) : « ${match.closest?.passage} » ; mots de la source omis : ${words(match.closest?.extra)} ; mots absents de la source : ${words(match.closest?.missing)}.`;
}

/** A cut quotation passes, but the reader is told what stood between its fragments. */
function cutFinding(
  kind: "citation" | "passage",
  where: string,
  omis: string[],
): Finding {
  return {
    severity: "warning",
    code: `${kind}_avec_coupe`,
    where,
    message: `Avec coupe, à lire : texte omis : ${omis.map((t) => `« ${t} »`).join(" ; ")}.`,
    omis,
  };
}

/** Exact, but short or repeated: it may prove nothing. */
function weakFinding(
  kind: "citation" | "passage",
  where: string,
  { occurrences }: QuoteMatch,
): Finding {
  return {
    severity: "warning",
    code:
      kind === "citation"
        ? "citation_peu_discriminante"
        : "passage_peu_discriminant",
    where,
    message: `Retrouvé, mais peu discriminant (court ou répété) : ${occurrences} occurrence(s) dans la source.`,
    occurrences,
  };
}

/** Check one quotation against the segment it names, then against the whole document. */
function checkCitation(
  source: SourceDoc,
  quote: string,
  segmentId: string,
  where: string,
  options: VerifyOptions,
  findings: Finding[],
  stats: VerifyResult["stats"],
): void {
  const segment = source.segments.find((s) => s.id === segmentId);
  if (!segment) {
    findings.push({
      severity: "error",
      code: "segment_inconnu",
      where,
      message: `Le segment ${segmentId} n'existe pas dans la source.`,
    });
    stats.citations_missing += 1;
    return;
  }
  const match = findQuote(source, quote, options.find);
  if (match.approximate) {
    findings.push({
      severity: "error",
      code: "citation_approchee",
      where,
      message: `Citation approchée, non vérifiée. ${nearness(match)}`,
    });
    stats.citations_missing += 1;
    return;
  }
  if (!match.found) {
    findings.push({
      severity: "error",
      code: "citation_introuvable",
      where,
      message: `Citation absente de la source, ou trop courte : « ${quote.slice(0, 120)} »`,
    });
    stats.citations_missing += 1;
    return;
  }
  stats.citations_ok += 1;
  if (match.omitted)
    findings.push(cutFinding("citation", where, match.omitted));
  if (match.weak) findings.push(weakFinding("citation", where, match));
  if (!match.segments.includes(segmentId)) {
    findings.push({
      severity: "warning",
      code: "citation_autre_segment",
      where,
      message: `La citation figure dans ${match.segments.join(", ")}, pas dans ${segmentId}.`,
    });
  }
  if (segment.provenance === "lu_par_modele") {
    findings.push({
      severity: "warning",
      code: "non_verifiable_mecaniquement",
      where,
      message: `Le segment ${segmentId} a été lu par le modèle (image ou OCR) : la citation ne prouve pas ce que dit la source.`,
    });
  }
  if (segment.masque === true) {
    findings.push({
      severity: "warning",
      code: "segment_masque",
      where,
      message: `Le segment ${segmentId} n'est pas visible d'un lecteur.`,
    });
  }
}

/** Verify a list of retained claims against the source they quote. */
export function verifyClaims(
  claims: Claims,
  source: SourceDoc,
  options: VerifyOptions = {},
): VerifyResult {
  const findings = validateSchema("pipeau.claims.v1", claims);
  const stats = emptyStats();
  if (findings.length > 0) return finish("pipeau.claims.v1", findings, stats);
  if (claims.source_sha256 !== source.sha256) {
    findings.push({
      severity: "error",
      code: "source_differente",
      where: "/source_sha256",
      message: "Les affirmations portent sur une autre version de la source.",
    });
  }
  const seen = new Set<string>();
  for (const [i, claim] of claims.claims.entries()) {
    stats.items += 1;
    if (seen.has(claim.id)) {
      findings.push({
        severity: "error",
        code: "identifiant_duplique",
        where: `/claims/${i}/id`,
        message: `Identifiant ${claim.id} répété.`,
      });
    }
    seen.add(claim.id);
    checkCitation(
      source,
      claim.citation,
      claim.segment_id,
      `/claims/${i}`,
      options,
      findings,
      stats,
    );
  }
  return finish("pipeau.claims.v1", findings, stats);
}

const ACCUSATION_SOUTIENS = new Set(["CONTRADICTED"]);

/** Verify a report: schema, quotations, evidence passages and the verdict rules. */
export function verifyReport(
  report: Report,
  source: SourceDoc,
  options: VerifyOptions = {},
): VerifyResult {
  const findings = validateSchema("pipeau.report.v2", report);
  const stats = emptyStats();
  if (findings.length > 0) return finish("pipeau.report.v2", findings, stats);

  if (report.source.sha256 !== source.sha256) {
    findings.push({
      severity: "error",
      code: "source_differente",
      where: "/source/sha256",
      message: "Le rapport porte sur une autre version de la source.",
    });
  }
  const documents = new Map<string, SourceDoc>(options.evidence ?? []);
  documents.set(source.id, source);

  const seen = new Set<string>();
  for (const [i, a] of report.affirmations.entries()) {
    const where = `/affirmations/${i}`;
    stats.items += 1;
    if (seen.has(a.id)) {
      findings.push({
        severity: "error",
        code: "identifiant_duplique",
        where: `${where}/id`,
        message: `Identifiant ${a.id} répété.`,
      });
    }
    seen.add(a.id);
    checkCitation(
      source,
      a.citation,
      a.segment_id,
      where,
      options,
      findings,
      stats,
    );

    let verifiedPassages = 0;
    const duplicates = new Set<string>();
    for (const [j, p] of a.preuves.entries()) {
      const pw = `${where}/preuves/${j}`;
      const key = `${p.source_id ?? p.source}::${p.passage}`;
      if (duplicates.has(key)) {
        findings.push({
          severity: "warning",
          code: "preuve_dupliquee",
          where: pw,
          message:
            "Même passage cité deux fois : une source recopiée compte une fois.",
        });
      }
      duplicates.add(key);
      if (p.source_id === undefined) {
        stats.passages_unchecked += 1;
        findings.push({
          severity: "warning",
          code: "passage_non_controle",
          where: pw,
          message: "Passage sans source_id : non contrôlé mécaniquement.",
        });
        continue;
      }
      const doc = documents.get(p.source_id);
      if (!doc) {
        stats.passages_missing += 1;
        findings.push({
          severity: "error",
          code: "source_preuve_inconnue",
          where: pw,
          message: `Aucune source ingérée n'a l'identifiant ${p.source_id} (option --evidence).`,
        });
        continue;
      }
      const match = findQuote(doc, p.passage, options.find);
      if (match.approximate) {
        stats.passages_missing += 1;
        findings.push({
          severity: "error",
          code: "passage_approche",
          where: pw,
          message: `Passage approché dans ${p.source_id}, non vérifié. ${nearness(match)}`,
        });
        continue;
      }
      if (!match.found) {
        stats.passages_missing += 1;
        findings.push({
          severity: "error",
          code: "passage_introuvable",
          where: pw,
          message: `Passage absent de ${p.source_id}, ou trop court : « ${p.passage.slice(0, 120)} »`,
        });
        continue;
      }
      stats.passages_ok += 1;
      if (match.omitted)
        findings.push(cutFinding("passage", pw, match.omitted));
      if (match.weak) findings.push(weakFinding("passage", pw, match));
      verifiedPassages += 1;
    }

    const accusation =
      ACCUSATION_SOUTIENS.has(a.soutien) || a.drapeaux.length > 0;
    if (accusation) {
      const segment = source.segments.find((s) => s.id === a.segment_id);
      if (segment?.provenance === "lu_par_modele") {
        findings.push({
          severity: "error",
          code: "accusation_sur_lecture_modele",
          where,
          message:
            "Une contradiction ou un drapeau de cadrage ne peut pas reposer sur un segment lu par le modèle : utiliser UNCHECKABLE et demander une vérification humaine de l'emplacement.",
        });
      }
    }
    if (a.soutien === "CONTRADICTED" && verifiedPassages === 0) {
      findings.push({
        severity: "error",
        code: "contradiction_sans_passage_verifie",
        where,
        message:
          "Une contradiction exige au moins un passage retrouvé mécaniquement (source_id valide).",
      });
    }
    if (a.soutien === "SUPPORTED" && verifiedPassages === 0) {
      findings.push({
        severity: "warning",
        code: "support_non_controle",
        where,
        message: "Soutien affirmé sans passage contrôlé mécaniquement.",
      });
    }
  }
  return finish("pipeau.report.v2", findings, stats);
}

/** Dispatch on the `schema` field of an arbitrary JSON value. */
export function verifyAny(
  value: unknown,
  source: SourceDoc,
  options: VerifyOptions = {},
): VerifyResult {
  const id = (value as { schema?: unknown } | null)?.schema;
  if (!isSchemaId(id) || id === "pipeau.sourcedoc.v1") {
    return finish(
      String(id ?? "?"),
      [
        {
          severity: "error",
          code: "schema_inconnu",
          where: "/schema",
          message:
            "Champ schema attendu : pipeau.claims.v1 ou pipeau.report.v2.",
        },
      ],
      emptyStats(),
    );
  }
  const schemaId: SchemaId = id;
  if (schemaId === "pipeau.claims.v1") {
    return verifyClaims(value as Claims, source, options);
  }
  return verifyReport(value as Report, source, options);
}
