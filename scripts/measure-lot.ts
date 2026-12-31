// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0
//
// Replays the reference lot of the stop criterion (docs/evaluation.md): the refused quotations
// recorded in evals/results/2026-12-30-pi-these.json, looked up again with `findQuote` in the
// three public documents. Then looks up « witnesses »: whole-word excerpts cut from the extracted
// text, quotations by construction, to count the refusals a stricter control adds. No model is called.
// Usage: bun scripts/measure-lot.ts <documents-dir>   (holds R1.pdf, R2.pdf, R3.pdf)

import { join } from "node:path";
import results from "../evals/results/2026-12-30-pi-these.json";
import { findQuote } from "../src/core/normalize.ts";
import type { SourceDoc } from "../src/core/types.ts";
import { ingest } from "../src/ingest/index.ts";

interface Case {
  classe: "infidele" | "refus_a_tort";
  document: string;
  modele: string;
  condition: string;
  essai: number;
  texte: string;
}

/** One case per text and per session, in the order of the table of issue 13. */
function casesOf(): Case[] {
  const found = new Map<string, Case>();
  const walk = (node: unknown, s: Omit<Case, "classe" | "texte">): void => {
    if (node === null || typeof node !== "object") return;
    const { classe, texte } = node as Partial<Case>;
    if (classe !== undefined && texte !== undefined) {
      const c = { classe, ...s, texte };
      found.set(JSON.stringify(c), c);
    }
    for (const child of Object.values(node)) walk(child, s);
  };
  for (const s of results.sessions) {
    const { document, modele, condition, essai } = s;
    walk(s, { document, modele, condition, essai });
  }
  const key = (c: Case) => [c.classe, c.document, c.texte].join("\u0000");
  return [...found.values()].sort((a, b) =>
    key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0,
  );
}

const dir = process.argv[2];
if (dir === undefined) {
  console.error("usage: measure-lot.ts <documents-dir>");
  process.exit(2);
}
const documents = new Map<string, SourceDoc>();
for (const d of results.documents) {
  if (d.sha256 === undefined) continue;
  const doc = await ingest(join(dir, `${d.id}.pdf`));
  if (doc.sha256 !== d.sha256)
    throw new Error(`${d.id} : empreinte différente`);
  documents.set(d.id, doc);
}

const count = {
  refus_a_tort: { total: 0, refuses: 0 },
  infidele: { total: 0, refuses: 0 },
};
for (const [i, c] of casesOf().entries()) {
  const found = findQuote(
    documents.get(c.document) as SourceDoc,
    c.texte,
  ).found;
  count[c.classe].total += 1;
  if (!found) count[c.classe].refuses += 1;
  console.log(
    `${i + 1}\t${c.classe}\t${c.document}\t${found ? "accepté" : "refusé"}`,
  );
}
const { refus_a_tort: tort, infidele } = count;
console.log(`refus à tort : ${tort.refuses} sur ${tort.total}`);
// A text that is found is not yet verified: count the three kinds apart.
const kinds = { verifiees: 0, coupees: 0, incertaines: 0, faibles: 0 };
for (const c of casesOf()) {
  const m = findQuote(documents.get(c.document) as SourceDoc, c.texte);
  if (!m.found) continue;
  if (m.omitted) kinds.coupees += 1;
  else if (m.doubts.length > 0) kinds.incertaines += 1;
  else kinds[m.weak ? "faibles" : "verifiees"] += 1;
  if (m.doubts.length > 0) console.log(`à trancher : ${m.doubts.join(" ; ")}`);
}
console.log(
  `textes retrouvés : ${kinds.verifiees} vérifiés, ${kinds.coupees} avec coupe, ${kinds.faibles} peu discriminants, ${kinds.incertaines} à trancher`,
);
// The script that wrote the results file cut every recorded text at 300 characters: say what
// that changes. The recorded texts stay as they are.
const truncated = casesOf().filter(
  (c) =>
    c.texte.length === 300 &&
    !findQuote(documents.get(c.document) as SourceDoc, c.texte).found,
);
for (const c of truncated) {
  const whole = c.texte.slice(0, c.texte.lastIndexOf(" "));
  const found = findQuote(documents.get(c.document) as SourceDoc, whole).found;
  console.log(
    `texte coupé à 300 caractères (${c.classe}, ${c.document}), sans son dernier mot : ${found ? "accepté" : "refusé"}`,
  );
}
console.log(`refus justifiés : ${infidele.refuses} sur ${infidele.total}`);
console.log(
  `citations infidèles acceptées : ${infidele.total - infidele.refuses} sur ${infidele.total}`,
);

// Witnesses, per shape: windows of whole words of a segment. An elided witness leaves four words
// out. A refusal is expected only where a window starts or ends inside a compound word.
const shapes = new Map<string, { total: number; refuses: number }>();
function witness(shape: string, doc: SourceDoc, quote: string): void {
  const c = shapes.get(shape) ?? { total: 0, refuses: 0 };
  c.total += 1;
  if (!findQuote(doc, quote).found) c.refuses += 1;
  shapes.set(shape, c);
}
for (const doc of documents.values()) {
  for (const segment of doc.segments) {
    // Cut from the segment text itself, line breaks included.
    const words = [...segment.text.matchAll(/\S+/g)];
    const cut = (from: number, to: number) =>
      segment.text.slice(
        words[from]?.index,
        (words[to - 1]?.index ?? 0) + (words[to - 1]?.[0].length ?? 0),
      );
    for (let i = 0; i < words.length; i += 5) {
      for (const n of [1, 2, 3, 5, 8, 13, 21]) {
        if (i + n > words.length) continue;
        const shape =
          n < 3 ? "extraits d’un ou deux mots" : "extraits de 3 à 21 mots";
        witness(shape, doc, cut(i, i + n));
      }
      if (i + 12 > words.length) continue;
      const shape = "extraits coupés";
      witness(shape, doc, `${cut(i, i + 4)} […] ${cut(i + 8, i + 12)}`);
    }
  }
}
for (const [shape, c] of shapes)
  console.log(`témoins, ${shape} : ${c.refuses} refusés sur ${c.total}`);

// How discriminating an excerpt of n words is: the share found more than once in its document.
for (let n = 1; n <= 10; n++) {
  let total = 0;
  let repeated = 0;
  for (const doc of documents.values()) {
    for (const segment of doc.segments) {
      const words = [...segment.text.matchAll(/\S+/g)];
      for (let i = 0; i + n <= words.length; i += 11) {
        const last = words[i + n - 1] as RegExpMatchArray;
        const quote = segment.text.slice(
          words[i]?.index,
          (last.index ?? 0) + last[0].length,
        );
        const m = findQuote(doc, quote);
        if (!m.found) continue;
        total += 1;
        if (m.occurrences > 1) repeated += 1;
      }
    }
  }
  console.log(
    `extraits de ${n} mot(s) présents plus d’une fois : ${repeated} sur ${total} (${((100 * repeated) / total).toFixed(1)} %)`,
  );
}
