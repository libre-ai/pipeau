// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { IO } from "../cli/main.ts";
import { type Check, runLotA, runLotB, runLotC } from "./run.ts";
import { prepareLotA, scoreLotA } from "./score.ts";

const USAGE = `pipeau eval run [--lot a|b|c] [-o résultats.json]   contrôles déterministes (aucun modèle)
pipeau eval prepare <dossier>                          prépare les entrées du lot A pour un harnais
pipeau eval score <dossier> [-o score.json]            compare les rapports d'un harnais aux étiquettes du lot A
`;

function table(checks: Check[]): string {
  return `${checks
    .map(
      (c) =>
        `lot ${c.lot} · ${c.name} : ${c.passed}/${c.total}${c.passed === c.total ? "" : " ÉCHEC"}`,
    )
    .join("\n")}\n`;
}

export async function runEvalCommand(
  rest: string[],
  values: Record<string, unknown>,
  io: IO,
): Promise<number> {
  const [action, arg] = rest;
  const output = typeof values.out === "string" ? values.out : undefined;
  const write = (data: unknown): void => {
    const text = `${JSON.stringify(data, null, 2)}\n`;
    if (output === undefined) io.out(text);
    else {
      mkdirSync(dirname(output), { recursive: true });
      writeFileSync(output, text);
    }
  };
  switch (action) {
    case "run": {
      const wanted = typeof values.lot === "string" ? values.lot : "abc";
      if (!/^[abc]+$/.test(wanted)) {
        io.err("--lot attend a, b ou c.\n");
        return 2;
      }
      const checks: Check[] = [];
      if (wanted.includes("a")) checks.push(...runLotA());
      if (wanted.includes("b")) checks.push(...runLotB());
      if (wanted.includes("c")) checks.push(...(await runLotC()));
      io.err(table(checks));
      for (const c of checks) for (const f of c.failures) io.err(`  - ${f}\n`);
      write({
        schema: "pipeau.eval.result.v1",
        statut_etiquettes: "provisoire-agent",
        checks,
      });
      return checks.every((c) => c.passed === c.total) ? 0 : 1;
    }
    case "prepare": {
      if (arg === undefined) {
        io.err(USAGE);
        return 2;
      }
      const folders = prepareLotA(arg);
      io.err(`${folders.length} dossiers préparés sous ${arg}\n`);
      return 0;
    }
    case "score": {
      if (arg === undefined) {
        io.err(USAGE);
        return 2;
      }
      const score = scoreLotA(arg);
      io.err(
        `rapports acceptés ${score.rapports_acceptes}/${score.pieces} · accord ${(score.accord * 100).toFixed(0)} % · contradictions : précision ${fmt(score.precision_contradiction)}, rappel ${fmt(score.rappel_contradiction)} · étiquettes : ${score.statut_etiquettes}\n`,
      );
      write(score);
      return score.rapports_trouves === score.pieces ? 0 : 1;
    }
    default:
      io.err(USAGE);
      return 2;
  }
}

function fmt(v: number | null): string {
  return v === null ? "n/a" : `${(v * 100).toFixed(0)} %`;
}
