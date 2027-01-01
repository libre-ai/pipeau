// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0
//
// Fails closed while the mascot is an unpublished candidate (brand/candidate/README.md):
// it must not reach the README or the plugin manifest. No npm package is published
// (package.json is private).

import { read } from "./lib.ts";

const problems: string[] = [];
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
console.log("oiseau candidat non publié");
