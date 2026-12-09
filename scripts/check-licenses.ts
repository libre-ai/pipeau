// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0
//
// `reuse lint` when the REUSE tool is installed (CI always has it); otherwise a
// structural check: every license named in REUSE.toml has its text in LICENSES/.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT, read } from "./lib.ts";

const reuse = spawnSync("reuse", ["lint"], { cwd: ROOT, encoding: "utf8" });
if (!reuse.error) {
  process.stdout.write(reuse.stdout);
  process.stderr.write(reuse.stderr);
  process.exit(reuse.status ?? 1);
}

console.warn(
  "reuse introuvable : contrôle structurel seulement (la CI exécute reuse lint).",
);
const ids = new Set(
  [...read("REUSE.toml").matchAll(/SPDX-License-Identifier = "([^"]+)"/g)].map(
    (m) => m[1] as string,
  ),
);
let bad = 0;
for (const id of ids) {
  if (!existsSync(join(ROOT, "LICENSES", `${id}.txt`))) {
    console.error(`LICENSES/${id}.txt manquant`);
    bad += 1;
  }
}
if (bad > 0) process.exit(1);
console.log(`licences déclarées : ${[...ids].join(", ")}`);
