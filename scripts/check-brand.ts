// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: LicenseRef-Libre-AI-Brand-1.0
//
// Fails closed while the mascot is an unpublished candidate (TRADEMARKS.md of
// libre-ai/project-governance): it must not reach the npm package, the README or
// the plugin manifest.

import { ROOT, read } from "./lib.ts";

const problems: string[] = [];
const pkg = JSON.parse(read("package.json")) as {
  files?: string[];
  icon?: string;
};
for (const entry of pkg.files ?? []) {
  if (entry.startsWith("brand") || entry === ".")
    problems.push(`package.json files : ${entry}`);
}
for (const file of [
  "README.md",
  ".claude-plugin/plugin.json",
  ".claude-plugin/marketplace.json",
]) {
  if (/brand\/|pipeau-oiseau/.test(read(file)))
    problems.push(`${file} référence le candidat`);
}
if (problems.length > 0) {
  console.error(
    `Oiseau candidat publié avant les contrôles de marque :\n- ${problems.join("\n- ")}`,
  );
  process.exit(1);
}
console.log(`oiseau candidat non publié (${ROOT})`);
