// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0
//
// Refuses any tracked file that names a private device, an internal identifier
// or a machine-local path: this package must stay autonomous.

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const markers: readonly { family: string; pattern: RegExp }[] = [
  { family: "machine-path", pattern: /\/Users\/[A-Za-z0-9._-]+\// },
  { family: "home-path", pattern: /\/home\/[A-Za-z0-9._-]+\// },
  { family: "windows-path", pattern: /[A-Za-z]:\\Users\\[A-Za-z0-9._-]+\\/ },
  // Encoded so that this public file does not itself carry the name.
  {
    family: "employer-context",
    pattern: new RegExp(
      atob("aW5uZXJzb3VyY2VcLnNvcHJhc3RlcmlhfHNvcHJhc3RlcmlhXC5jb20="),
      "i",
    ),
  },
];

const listing = spawnSync("git", ["ls-files", "-z"], { encoding: "utf8" });
if (listing.status !== 0) {
  console.error("cannot list tracked files");
  process.exit(2);
}
let problems = 0;
for (const file of listing.stdout
  .split("\0")
  .filter(
    (f) =>
      f !== "" &&
      !f.startsWith("LICENSES/") &&
      !/\.(png|mp4|pdf|svg|lock)$/.test(f) &&
      f !== "scripts/check-markers.ts",
  )) {
  const text = readFileSync(file, "utf8");
  for (const [index, line] of text.split("\n").entries()) {
    for (const marker of markers) {
      if (marker.pattern.test(line)) {
        console.error(`${file}:${index + 1}: ${marker.family}`);
        problems += 1;
      }
    }
  }
}
if (problems > 0) process.exit(1);
console.log("no private marker in tracked files");
