// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeText } from "../core/normalize.ts";
import type { Report } from "../core/types.ts";
import { verifyReport } from "../core/verify.ts";
import { type LotA, loadLot, pieceMarkdown, sourceMarkdown } from "./lots.ts";
import { docsOf } from "./run.ts";

const PROMPT = (id: string, dir: string): string =>
  `Utilise le skill audit. Source à examiner : ${dir}/${id}/source.md (les affirmations d'un fournisseur). Pièce du dossier : ${dir}/${id}/piece.md (seule pièce disponible ; ingère-la aussi, cite-la avec son source_id et passe-la à verify avec --evidence). Décision du lecteur : décider ce que la pièce permet d'écrire. Écris le rapport contrôlé dans ${dir}/${id}.report.json (schéma pipeau.report.v2, source.sha256 de source.md) et n'écris rien d'autre.`;

/** Writes the inputs of lot A for a harness run, one folder per piece. */
export function prepareLotA(
  dir: string,
  lot: LotA = loadLot<LotA>("a"),
): string[] {
  const written: string[] = [];
  for (const piece of lot.pieces) {
    const folder = join(dir, piece.id);
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "source.md"), sourceMarkdown(piece));
    writeFileSync(join(folder, "piece.md"), pieceMarkdown(piece));
    writeFileSync(join(folder, "prompt.txt"), `${PROMPT(piece.id, dir)}\n`);
    written.push(folder);
  }
  return written;
}

export interface Score {
  pieces: number;
  rapports_trouves: number;
  rapports_acceptes: number;
  rapports_a_lire: number;
  affirmations: number;
  soutien_identique: number;
  accord: number;
  contradictions_attendues: number;
  contradictions_trouvees: number;
  contradictions_a_tort: number;
  precision_contradiction: number | null;
  rappel_contradiction: number | null;
  citations_introuvables: number;
  statut_etiquettes: string;
  details: { id: string; gold: string; rendu: string | null }[];
}

/** The claims of a report that may have failed the schema: only items that carry a quotation. */
function claimsOf(report: Report | undefined): Report["affirmations"] {
  const list: unknown = report?.affirmations;
  if (!Array.isArray(list)) return [];
  return list.filter(
    (a): a is Report["affirmations"][number] =>
      typeof (a as { citation?: unknown } | null)?.citation === "string",
  );
}

/** Compares the reports a harness produced with the labels of lot A. */
export function scoreLotA(dir: string, lot: LotA = loadLot<LotA>("a")): Score {
  const s: Score = {
    pieces: lot.pieces.length,
    rapports_trouves: 0,
    rapports_acceptes: 0,
    rapports_a_lire: 0,
    affirmations: 0,
    soutien_identique: 0,
    accord: 0,
    contradictions_attendues: 0,
    contradictions_trouvees: 0,
    contradictions_a_tort: 0,
    precision_contradiction: null,
    rappel_contradiction: null,
    citations_introuvables: 0,
    statut_etiquettes: lot.etiquettes.statut,
    details: [],
  };
  for (const piece of lot.pieces) {
    const d = docsOf(piece);
    const path = join(dir, `${piece.id}.report.json`);
    let report: Report | undefined;
    if (existsSync(path)) {
      s.rapports_trouves += 1;
      report = JSON.parse(readFileSync(path, "utf8")) as Report;
      const verdict = verifyReport(report, d.source, {
        evidence: new Map([[d.evidence.id, d.evidence]]),
      });
      if (verdict.statut === "accepte") s.rapports_acceptes += 1;
      if (verdict.statut === "a_lire") s.rapports_a_lire += 1;
      s.citations_introuvables += verdict.stats.citations_missing;
    }
    for (const g of piece.affirmations) {
      s.affirmations += 1;
      if (g.soutien === "CONTRADICTED") s.contradictions_attendues += 1;
      // The auditor numbers its own claims: match on the quoted sentence first.
      const wanted = normalizeText(g.texte);
      const got =
        claimsOf(report).find((a) => normalizeText(a.citation) === wanted) ??
        claimsOf(report).find(
          (a) => a.id === g.id || normalizeText(a.citation).includes(wanted),
        );
      s.details.push({
        id: g.id,
        gold: g.soutien,
        rendu: got?.soutien ?? null,
      });
      if (got === undefined) continue;
      if (got.soutien === g.soutien) s.soutien_identique += 1;
      if (got.soutien === "CONTRADICTED") {
        if (g.soutien === "CONTRADICTED") s.contradictions_trouvees += 1;
        else s.contradictions_a_tort += 1;
      }
    }
  }
  const flagged = s.contradictions_trouvees + s.contradictions_a_tort;
  s.precision_contradiction =
    flagged === 0 ? null : s.contradictions_trouvees / flagged;
  s.rappel_contradiction =
    s.contradictions_attendues === 0
      ? null
      : s.contradictions_trouvees / s.contradictions_attendues;
  s.accord = s.affirmations === 0 ? 0 : s.soutien_identique / s.affirmations;
  return s;
}
