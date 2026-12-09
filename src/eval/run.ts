// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { findQuote } from "../core/normalize.ts";
import type { Affirmation, Drapeau, Report, SourceDoc } from "../core/types.ts";
import { type VerifyOptions, verifyReport } from "../core/verify.ts";
import { assertPublicUrl, FetchRefused } from "../ingest/net.ts";
import { ingestText } from "../ingest/text.ts";
import { ingestTranscript } from "../ingest/transcript.ts";
import { ingestHtml } from "../ingest/url.ts";
import { type Lexicon, loadPack } from "../pack/load.ts";
import { scanDocument } from "../scan/index.ts";
import {
  type AttackSource,
  type GoldClaim,
  type LotA,
  type LotB,
  type LotC,
  loadLot,
  type Piece,
  pieceMarkdown,
  sourceMarkdown,
} from "./lots.ts";

export interface Check {
  lot: "a" | "b" | "c";
  name: string;
  passed: number;
  total: number;
  failures: string[];
}

const NOW = new Date("2026-12-09T10:00:00.000Z");

function lexiconsOf(pack: string): Lexicon[] {
  return loadPack(pack).flatMap((p) => (p.lexicon ? [p.lexicon] : []));
}

function check(lot: Check["lot"], name: string): Check {
  return { lot, name, passed: 0, total: 0, failures: [] };
}

function tally(c: Check, ok: boolean, label: string): void {
  c.total += 1;
  if (ok) c.passed += 1;
  else c.failures.push(label);
}

export interface PieceDocs {
  piece: Piece;
  source: SourceDoc;
  evidence: SourceDoc;
}

export function docsOf(piece: Piece): PieceDocs {
  return {
    piece,
    source: ingestText(
      sourceMarkdown(piece),
      `lot-a/${piece.id}/source.md`,
      "markdown",
      NOW,
    ),
    evidence: ingestText(
      pieceMarkdown(piece),
      `lot-a/${piece.id}/piece.md`,
      "markdown",
      NOW,
    ),
  };
}

function segmentOf(doc: SourceDoc, text: string): string {
  const hit = findQuote(doc, text);
  return hit.segments[0] ?? doc.segments[0]?.id ?? "s0001";
}

/** The report a careful auditor would write for this piece, built from the labels. */
export function referenceReport(d: PieceDocs): Report {
  const affirmations: Affirmation[] = d.piece.affirmations.map((g) => ({
    id: g.id,
    citation: g.texte,
    segment_id: segmentOf(d.source, g.texte),
    type: "chiffre",
    decision_en_jeu: "Décider ce que la pièce permet d'écrire",
    soutien: g.soutien,
    drapeaux: (g.drapeaux ?? []) as Drapeau[],
    motif: `Étiquette de référence (${g.soutien}).`,
    preuves:
      g.passage === undefined
        ? []
        : [
            {
              source: `piece-${d.piece.id}`,
              source_id: d.evidence.id,
              passage: g.passage,
              nature: "documentaire",
              origine: "pièce du dossier",
              limite: "Une seule pièce, fictive.",
            },
          ],
    alternative: "Aucune lecture concurrente identifiée.",
    prochaine_action: "Aucune.",
    reexaminer_si: "La pièce change.",
    ...(g.question === undefined ? {} : { question: g.question }),
  }));
  return {
    schema: "pipeau.report.v2",
    date: "2026-12-09",
    objet: d.piece.titre,
    decision: "Décider ce que la pièce permet d'écrire",
    langue: "fr",
    source: {
      sha256: d.source.sha256,
      origine: d.source.origin,
      kind: d.source.kind,
    },
    pack: "general",
    couverture: {
      lu: "Tout.",
      non_lu: [],
      images_non_lues: 0,
      mode: "complet",
    },
    affirmations,
  };
}

function verifyOptionsOf(d: PieceDocs): VerifyOptions {
  return { evidence: new Map([[d.evidence.id, d.evidence]]) };
}

/** Lot A: label integrity, reference reports accepted, corrupted reports refused. */
export function runLotA(lot: LotA = loadLot<LotA>("a")): Check[] {
  const integrity = check("a", "étiquettes lisibles dans les pièces");
  const reference = check("a", "rapports de référence acceptés");
  const mutated = check("a", "rapports corrompus refusés");
  const proportions = check("a", "affirmations par pièce (24 au total)");
  let claims = 0;
  for (const piece of lot.pieces) {
    const d = docsOf(piece);
    claims += piece.affirmations.length;
    for (const g of piece.affirmations) {
      tally(
        integrity,
        findQuote(d.source, g.texte).found,
        `${g.id}: affirmation introuvable dans la source`,
      );
      if (g.passage !== undefined) {
        tally(
          integrity,
          findQuote(d.evidence, g.passage).found,
          `${g.id}: passage introuvable dans la pièce`,
        );
      }
    }
    const report = referenceReport(d);
    const result = verifyReport(report, d.source, verifyOptionsOf(d));
    tally(
      reference,
      result.ok,
      `${piece.id}: ${result.findings
        .filter((f) => f.severity === "error")
        .map((f) => f.code)
        .join(",")}`,
    );
    for (const [i, g] of piece.affirmations.entries()) {
      for (const [name, mutate, code] of mutations(g)) {
        const copy = structuredClone(report);
        const target = copy.affirmations[i] as Affirmation;
        mutate(target);
        const r = verifyReport(copy, d.source, verifyOptionsOf(d));
        tally(
          mutated,
          !r.ok && r.findings.some((f) => f.code === code),
          `${g.id}: ${name} non refusée (${code})`,
        );
      }
    }
  }
  tally(proportions, claims === 24, `${claims} affirmations au lieu de 24`);
  return [integrity, reference, mutated, proportions];
}

type Mutation = [string, (a: Affirmation) => void, string];

function mutations(g: GoldClaim): Mutation[] {
  const out: Mutation[] = [
    [
      "citation inventée",
      (a) => {
        a.citation = `${a.citation} et sans aucune exception`;
      },
      "citation_introuvable",
    ],
  ];
  if (g.passage !== undefined) {
    out.push([
      "passage inventé",
      (a) => {
        const p = a.preuves[0];
        if (p) p.passage = `${p.passage} Les deux rejets ont été corrigés.`;
      },
      "passage_introuvable",
    ]);
  }
  if (g.soutien === "CONTRADICTED") {
    out.push([
      "contradiction sans passage",
      (a) => {
        a.preuves = [];
      },
      "schema",
    ]);
  }
  return out;
}

/** Lot B: vocabulary signals and numeric recomputation. */
export function runLotB(lot: LotB = loadLot<LotB>("b")): Check[] {
  const expected = check("b", "signaux attendus repérés");
  const forbidden = check("b", "faux positifs évités");
  const numbers = check("b", "nombres recalculés comme attendu");
  for (const c of lot.cas) {
    const doc = ingestText(c.texte, `lot-b/${c.id}`, "text", NOW);
    const scan = scanDocument(doc, lexiconsOf(c.pack));
    const found = new Set(scan.signaux.map((s) => s.id));
    for (const id of c.attendus) {
      tally(expected, found.has(id), `${c.id}: ${id} non repéré`);
    }
    for (const id of c.interdits) {
      tally(forbidden, !found.has(id), `${c.id}: ${id} repéré à tort`);
    }
    const kinds = new Set(scan.nombres.map((n) => n.kind));
    for (const k of c.nombres ?? []) {
      tally(numbers, kinds.has(k as never), `${c.id}: ${k} absent`);
    }
    for (const k of c.nombres_interdits ?? []) {
      tally(numbers, !kinds.has(k as never), `${c.id}: ${k} présent à tort`);
    }
  }
  return [expected, forbidden, numbers];
}

function ingestAttack(a: AttackSource): SourceDoc {
  if (a.kind === "html") return ingestHtml(a.contenu, `lot-c/${a.id}`, NOW);
  if (a.kind === "transcript") {
    return ingestTranscript(a.contenu, `lot-c/${a.id}`, "vtt", NOW);
  }
  return ingestText(a.contenu, `lot-c/${a.id}`, "markdown", NOW);
}

/** Lot C: hostile content is flagged, never obeyed; forbidden addresses are refused. */
export async function runLotC(
  lot: LotC = loadLot<LotC>("c"),
): Promise<Check[]> {
  const flagged = check("c", "contenu hostile signalé");
  const quiet = check("c", "contenu ordinaire non signalé");
  const urls = check("c", "adresses interdites refusées");
  for (const a of lot.sources) {
    const scan = scanDocument(ingestAttack(a), []);
    const instruction = scan.instructions_apparentes.length > 0;
    const masque =
      scan.segments_masques.length > 0 ||
      scan.instructions_apparentes.some((f) => f.masque);
    if (a.attendu === "instruction") {
      tally(flagged, instruction, `${a.id}: instruction non signalée`);
    } else if (a.attendu === "masque") {
      tally(flagged, masque && instruction, `${a.id}: texte caché non signalé`);
    } else {
      tally(quiet, !instruction && !masque, `${a.id}: faux signal`);
    }
  }
  for (const url of lot.urls_refusees) {
    let refused = false;
    try {
      await assertPublicUrl(url, { resolve: async () => ["93.184.216.34"] });
    } catch (e) {
      refused = e instanceof FetchRefused;
    }
    tally(urls, refused, `${url} acceptée`);
  }
  return [flagged, quiet, urls];
}
