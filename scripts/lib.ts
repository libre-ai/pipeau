// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

export const ROOT = join(import.meta.dir, "..");

export function read(path: string): string {
  return readFileSync(join(ROOT, path), "utf8");
}

/** Every file below `dir` (relative to the repository root, forward slashes). */
export function walk(dir: string): string[] {
  const out: string[] = [];
  const visit = (abs: string): void => {
    for (const name of readdirSync(abs).sort()) {
      const full = join(abs, name);
      if (statSync(full).isDirectory()) visit(full);
      else out.push(relative(ROOT, full).split(sep).join("/"));
    }
  };
  visit(join(ROOT, dir));
  return out;
}

export interface Frontmatter {
  data: Record<string, string>;
  body: string;
}

/** Flat `key: value` frontmatter; nested blocks are kept as raw text under their key. */
export function frontmatter(text: string): Frontmatter {
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text);
  if (match === null) return { data: {}, body: text };
  const data: Record<string, string> = {};
  for (const line of (match[1] as string).split("\n")) {
    const kv = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (kv) data[kv[1] as string] = kv[2] as string;
  }
  return { data, body: match[2] as string };
}

export function packageJson(): {
  name: string;
  version: string;
  description: string;
} {
  return JSON.parse(read("package.json"));
}
