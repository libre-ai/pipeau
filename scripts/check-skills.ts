// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0
//
// Applies the Libre AI skills bar locally: frontmatter, SPDX header, body length,
// eval.json shape, working links, read-only agents.

import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { frontmatter, ROOT, read } from "./lib.ts";

const problems: string[] = [];
const fail = (where: string, what: string): void => {
  problems.push(`${where}: ${what}`);
};

const MAX_BODY = 120;

for (const name of readdirSync(join(ROOT, "skills"))) {
  const dir = `skills/${name}`;
  const file = `${dir}/SKILL.md`;
  if (!existsSync(join(ROOT, file))) {
    fail(dir, "SKILL.md manquant");
    continue;
  }
  const text = read(file);
  const { data, body } = frontmatter(text);
  if (data.name !== name) fail(file, `name (${data.name}) ≠ dossier (${name})`);
  if (!data.description || data.description.length < 80)
    fail(file, "description trop courte pour décider du déclenchement");
  if (data.description && data.description.length > 1024)
    fail(file, "description > 1024 caractères");
  if (data.license !== "Apache-2.0") fail(file, "license: Apache-2.0 attendu");
  if (!/^metadata:\n\s+status: (candidate|admitted)$/m.test(text))
    fail(file, "metadata.status (candidate|admitted) manquant");
  if (!body.includes(["SPDX-License-Identifier", "Apache-2.0"].join(": ")))
    fail(file, "en-tête SPDX manquant dans le corps");
  const lines = body.trim().split("\n").length;
  if (lines > MAX_BODY) fail(file, `corps de ${lines} lignes (> ${MAX_BODY})`);
  for (const [, target] of body.matchAll(
    /\]\((?!https?:|#)([^)#]+)(?:#[^)]*)?\)/g,
  )) {
    if (!existsSync(join(ROOT, dirname(file), target as string)))
      fail(file, `lien cassé : ${target}`);
  }

  const evalPath = `${dir}/eval.json`;
  if (!existsSync(join(ROOT, evalPath))) {
    fail(dir, "eval.json manquant");
    continue;
  }
  const evalJson = JSON.parse(read(evalPath)) as {
    skill?: string;
    positive?: string[];
    negative?: string[];
    behavioral?: { scenario?: string; expected?: string };
    working_if?: string[];
  };
  if (evalJson.skill !== name) fail(evalPath, "champ skill ≠ nom du dossier");
  if ((evalJson.positive?.length ?? 0) < 3) fail(evalPath, "< 3 cas positifs");
  if ((evalJson.negative?.length ?? 0) < 2) fail(evalPath, "< 2 cas négatifs");
  if (!evalJson.behavioral?.scenario || !evalJson.behavioral.expected)
    fail(evalPath, "cas comportemental incomplet");
  if ((evalJson.working_if?.length ?? 0) < 2) fail(evalPath, "working_if < 2");
}

for (const dir of ["agents", "commands"]) {
  for (const f of readdirSync(join(ROOT, dir))) {
    const path = `${dir}/${f}`;
    const { data, body } = frontmatter(read(path));
    if (!data.description) fail(path, "description manquante");
    if (!body.includes("SPDX-License-Identifier")) fail(path, "SPDX manquant");
    if (
      dir === "agents" &&
      /\b(Edit|Write|NotebookEdit)\b/.test(data.tools ?? "")
    )
      fail(path, "un sous-agent doit rester en lecture seule");
  }
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("skills, agents et commandes conformes");
