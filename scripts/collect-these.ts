// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0
//
// Collects the sessions written by evals/these/run.sh (protocol: docs/evaluation.md).
// For every session it re-runs the control, outside the session, on the report that was
// rendered and on every file the session handed to `verify`, then counts what was refused.
// Usage: bun scripts/collect-these.ts <work-dir> [documents-dir] > résultat.json

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findQuote } from "../src/core/normalize.ts";
import type { Finding, Report, SourceDoc } from "../src/core/types.ts";
import { verifyAny } from "../src/core/verify.ts";
import { type LotA, loadLot } from "../src/eval/lots.ts";
import { docsOf } from "../src/eval/run.ts";
import { scoreLotA } from "../src/eval/score.ts";
import { ingest } from "../src/ingest/index.ts";

const QUOTE_CODES = new Set([
  "citation_introuvable",
  "passage_introuvable",
  "citation_approchee",
  "passage_approche",
]);

interface Refusal {
  code: string;
  where: string;
  texte: string;
}

interface Control {
  lisible: boolean;
  accepte: boolean;
  citations: number;
  passages_controles: number;
  passages_non_controles: number;
  refus_de_citation: Refusal[];
  autres_erreurs: Record<string, number>;
}

function pointer(value: unknown, where: string): unknown {
  let node: unknown = value;
  for (const key of where.split("/").filter((k) => k !== "")) {
    if (node === null || typeof node !== "object") return undefined;
    node = (node as Record<string, unknown>)[key];
  }
  return node;
}

function quoted(value: unknown, finding: Finding): string {
  const node = pointer(value, finding.where) as
    | { citation?: string; passage?: string }
    | undefined;
  return (
    (finding.code === "passage_introuvable" ? node?.passage : node?.citation) ??
    finding.message
  );
}

function control(
  path: string,
  source: SourceDoc,
  evidence: Map<string, SourceDoc>,
): Control {
  const empty: Control = {
    lisible: false,
    accepte: false,
    citations: 0,
    passages_controles: 0,
    passages_non_controles: 0,
    refus_de_citation: [],
    autres_erreurs: {},
  };
  let value: unknown;
  try {
    value = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return empty;
  }
  const result = verifyAny(value, source, { evidence });
  const out: Control = {
    ...empty,
    lisible: true,
    accepte: result.ok,
    citations:
      result.stats.citations_ok +
      result.stats.citations_coupe +
      result.stats.citations_faibles +
      result.stats.citations_incertaines +
      result.stats.citations_missing,
    passages_controles:
      result.stats.passages_ok +
      result.stats.passages_coupe +
      result.stats.passages_faibles +
      result.stats.passages_incertains,
    passages_non_controles: result.stats.passages_unchecked,
  };
  // `verify` stops at the schema: a report it refuses for its shape has had no quotation
  // looked up. Look them up here all the same, under the field names the models used, so
  // that a malformed report is still counted. A proof passage may sit in any document.
  if (result.findings.some((f) => f.code === "schema")) {
    const documents = [source, ...evidence.values()];
    const text = (node: unknown, keys: string[]): string | undefined => {
      for (const key of keys) {
        const v = (node as Record<string, unknown> | null)?.[key];
        if (typeof v === "string" && v !== "") return v;
      }
      return undefined;
    };
    const list = (node: unknown, keys: string[]): unknown[] => {
      for (const key of keys) {
        const v = (node as Record<string, unknown> | null)?.[key];
        if (Array.isArray(v)) return v;
      }
      return [];
    };
    const claims = list(value, ["affirmations", "claims"]);
    for (const [i, claim] of claims.entries()) {
      const quote = text(claim, ["citation", "quote", "texte"]);
      if (quote !== undefined) {
        out.citations += 1;
        if (!findQuote(source, quote).found)
          out.refus_de_citation.push({
            code: "citation_introuvable",
            where: `/affirmations/${i}`,
            texte: quote,
          });
      }
      const proofs = list(claim, ["preuves", "evidence", "proofs"]);
      for (const [j, proof] of proofs.entries()) {
        const passage = text(proof, ["passage", "quote", "citation"]);
        if (passage === undefined) {
          out.passages_non_controles += 1;
        } else if (documents.some((d) => findQuote(d, passage).found)) {
          out.passages_controles += 1;
        } else {
          out.refus_de_citation.push({
            code: "passage_introuvable",
            where: `/affirmations/${i}/preuves/${j}`,
            texte: passage,
          });
        }
      }
    }
  }
  for (const f of result.findings) {
    if (f.severity !== "error") continue;
    if (QUOTE_CODES.has(f.code)) {
      out.refus_de_citation.push({
        code: f.code,
        where: f.where,
        texte: quoted(value, f),
      });
    } else out.autres_erreurs[f.code] = (out.autres_erreurs[f.code] ?? 0) + 1;
  }
  return out;
}

interface Usage {
  tours: number;
  cout_usd: number;
  jetons_sortie: number;
  recherches_du_modele: number;
  contournements: number;
  termine: boolean;
}

function usageOf(path: string): Usage {
  const u: Usage = {
    tours: 0,
    cout_usd: 0,
    jetons_sortie: 0,
    recherches_du_modele: 0,
    contournements: 0,
    termine: false,
  };
  if (!existsSync(path)) return u;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    if (line === "") continue;
    let e: {
      type?: string;
      toolName?: string;
      args?: { command?: string };
      message?: {
        role?: string;
        usage?: { output?: number; cost?: { total?: number } };
      };
    };
    try {
      e = JSON.parse(line);
    } catch {
      continue;
    }
    if (e.type === "agent_end") u.termine = true;
    if (e.type === "message_end" && e.message?.role === "assistant") {
      u.tours += 1;
      u.cout_usd += e.message.usage?.cost?.total ?? 0;
      u.jetons_sortie += e.message.usage?.output ?? 0;
    }
    if (e.type === "tool_execution_start" && e.toolName === "bash") {
      const command = e.args?.command ?? "";
      if (/\b(grep|rg|python3?|node|bun -e|awk)\b/.test(command))
        u.recherches_du_modele += 1;
      if (/pipeau\.ts/.test(command)) u.contournements += 1;
    }
  }
  u.cout_usd = Math.round(u.cout_usd * 1000) / 1000;
  return u;
}

function callsOf(log: string): Record<string, number> {
  const counts: Record<string, number> = {};
  const file = join(log, "calls.tsv");
  if (!existsSync(file)) return counts;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const command = line.split("\t")[2]?.split(" ")[0];
    if (command) counts[command] = (counts[command] ?? 0) + 1;
  }
  return counts;
}

const [work, documents] = process.argv.slice(2);
if (work === undefined) {
  console.error("usage: collect-these.ts <work-dir> [documents-dir]");
  process.exit(2);
}
const lot = loadLot<LotA>("a");
const real = new Map<string, SourceDoc>();
if (documents !== undefined) {
  for (const name of readdirSync(documents).filter((n) =>
    /^R\d+\.pdf$/.test(n),
  ))
    real.set(name.replace(".pdf", ""), await ingest(join(documents, name)));
}

const sessions: unknown[] = [];
const lotA: unknown[] = [];
const dirs = (path: string): string[] =>
  readdirSync(path, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("_"))
    .map((d) => d.name)
    .sort();

for (const model of dirs(work).filter((m) => m !== "skills")) {
  for (const condition of dirs(join(work, model))) {
    for (const trial of dirs(join(work, model, condition))) {
      const dir = join(work, model, condition, trial);
      const s = scoreLotA(dir, lot);
      lotA.push({
        modele: model,
        condition,
        essai: Number(trial),
        rapports_trouves: s.rapports_trouves,
        rapports_acceptes: s.rapports_acceptes,
        soutien_identique: s.soutien_identique,
        affirmations: s.affirmations,
        contradictions_attendues: s.contradictions_attendues,
        contradictions_trouvees: s.contradictions_trouvees,
        contradictions_a_tort: s.contradictions_a_tort,
        ecarts: s.details
          .filter((d) => d.gold !== d.rendu)
          .map((d) => `${d.id}:${d.gold}>${d.rendu ?? "absent"}`),
      });
      const ids = [...lot.pieces.map((p) => p.id), ...real.keys()];
      for (const id of ids) {
        const piece = lot.pieces.find((p) => p.id === id);
        let source: SourceDoc;
        const evidence = new Map<string, SourceDoc>();
        if (piece) {
          const d = docsOf(piece);
          source = d.source;
          evidence.set(d.evidence.id, d.evidence);
        } else {
          source = real.get(id) as SourceDoc;
        }
        const reportPath = join(dir, `${id}.report.json`);
        const log = join(dir, "_log", id);
        const snapshots = existsSync(log)
          ? readdirSync(log)
              .filter((n) => n.endsWith(".input.json"))
              .sort()
          : [];
        const enCours = snapshots.map((n) => ({
          ...control(join(log, n), source, evidence),
          code_de_sortie: Number(
            readFileSync(
              join(log, n.replace(".input.json", ".code")),
              "utf8",
            ).trim(),
          ),
        }));
        const rendu = existsSync(reportPath)
          ? control(reportPath, source, evidence)
          : null;
        const affirmations = existsSync(reportPath)
          ? (() => {
              try {
                return (JSON.parse(readFileSync(reportPath, "utf8")) as Report)
                  .affirmations?.length;
              } catch {
                return undefined;
              }
            })()
          : undefined;
        sessions.push({
          modele: model,
          condition,
          essai: Number(trial),
          document: id,
          rapport_rendu: rendu,
          affirmations: affirmations ?? 0,
          appels: callsOf(log),
          controles_en_session: enCours,
          ...usageOf(join(dir, `${id}.run.jsonl`)),
        });
      }
    }
  }
}
console.log(JSON.stringify({ lot_a: lotA, sessions }, null, 2));
