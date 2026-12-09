// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0
//
// Bundles the CLI into dist/pipeau.mjs so Node can run it without installing
// dependencies. dist/ is a build product (not tracked): `--dry` only proves that
// the bundle builds, which is what the quality gate runs.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./lib.ts";

const result = await Bun.build({
  entrypoints: [join(ROOT, "bin/pipeau.ts")],
  target: "node",
  format: "esm",
  minify: false,
  sourcemap: "none",
});
if (!result.success) {
  for (const log of result.logs) console.error(String(log));
  process.exit(1);
}
const output = result.outputs[0];
if (output === undefined) throw new Error("bundle vide");
const header = "#!/usr/bin/env node\n";
const text = header + (await output.text()).replace(/^#!.*\n/, "");
const target = join(ROOT, "dist/pipeau.mjs");

if (process.argv.includes("--dry")) {
  console.log(`bundle construit (${text.length} octets), rien écrit`);
} else {
  mkdirSync(join(ROOT, "dist"), { recursive: true });
  writeFileSync(target, text);
  console.log(`écrit dist/pipeau.mjs (${text.length} octets)`);
}
