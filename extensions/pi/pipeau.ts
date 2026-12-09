// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0
//
// Pi extension: `/audit <source> [décision]` starts the audit skill, and the
// `pipeau` tool lets the model run the deterministic checks in-process.
// Structural types only: the host (@earendil-works/pi-coding-agent) is not a dependency.

import { run } from "../../src/cli/main.ts";

interface PiLike {
  registerCommand(
    name: string,
    spec: {
      description: string;
      handler: (args: string, ctx: unknown) => Promise<void> | void;
    },
  ): void;
  registerTool(spec: {
    name: string;
    label: string;
    description: string;
    parameters: unknown;
    execute(
      id: string,
      params: { args: string[] },
    ): Promise<{ content: { type: "text"; text: string }[]; details: unknown }>;
  }): void;
  sendUserMessage(text: string): void;
}

/** Subcommands the model may call; `profile attach` and `mcp` stay out of reach. */
const ALLOWED = new Set([
  "ingest",
  "scan",
  "find",
  "calc",
  "citations",
  "verify",
  "render",
  "migrate",
  "schema",
  "pack",
]);

export function refuse(args: readonly string[]): string | undefined {
  const [command] = args;
  if (command === undefined || !ALLOWED.has(command)) {
    return `commande refusée : ${command ?? "(vide)"} ; permises : ${[...ALLOWED].join(", ")}`;
  }
  return undefined;
}

export default function (pi: PiLike): void {
  pi.registerCommand("audit", {
    description: "Passer une source au crible : /audit <chemin|url> [décision]",
    handler: (args) => {
      pi.sendUserMessage(
        `Utilise le skill audit sur : ${args.trim() || "(source à demander)"}. Suis son déroulé et ne rends que ce que pipeau verify accepte.`,
      );
    },
  });
  pi.registerTool({
    name: "pipeau",
    label: "Contrôles déterministes Pipeau",
    description:
      "Lance une commande pipeau (ingest, scan, find, calc, citations, verify, render, migrate, schema, pack). Le rattachement à un dossier de preuves n'est pas disponible ici : il demande l'approbation d'une personne.",
    parameters: {
      type: "object",
      properties: {
        args: {
          type: "array",
          items: { type: "string" },
          description:
            'Arguments, par exemple ["verify", "report.json", "--source", "source.json"]',
        },
      },
      required: ["args"],
    },
    async execute(_id, params) {
      const refused = refuse(params.args);
      if (refused !== undefined) throw new Error(refused);
      let out = "";
      let err = "";
      const code = await run(params.args, {
        out: (t) => {
          out += t;
        },
        err: (t) => {
          err += t;
        },
      });
      return {
        content: [
          { type: "text", text: `${out}${err}`.trim() || `(code ${code})` },
        ],
        details: { code },
      };
    },
  });
}
