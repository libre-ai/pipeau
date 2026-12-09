// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, test } from "bun:test";
import {
  findQuote,
  normalizeText,
  quoteFragments,
  tokens,
} from "../src/core/normalize.ts";
import { ingestText } from "../src/ingest/text.ts";
import { FIXED_NOW } from "./helpers.ts";

const doc = ingestText(
  "# Offre\n\nNotre agent est « totalement autonome » et traite 99 % des cas.\n\nLa mise en pro-\nduction prend une semaine.\n\nTroisième paragraphe sur la sécurité.",
  "offre.md",
  "markdown",
  FIXED_NOW,
);

describe("normalizeText", () => {
  test("folds typography, case, spacing and hyphenation", () => {
    expect(normalizeText("  L’agent   « Autonome »  – prêt ")).toBe(
      "l'agent autonome - prêt",
    );
    expect(normalizeText("mise en pro-\nduction")).toBe("mise en production");
    expect(normalizeText("a​b­c")).toBe("abc");
    expect(normalizeText("ﬁn … ")).toBe("fin ...");
  });
  test("tokens drop punctuation but keep percent signs", () => {
    expect(tokens("99 % des cas, jusqu'à 3x")).toEqual([
      "99",
      "%",
      "des",
      "cas",
      "jusqu",
      "à",
      "3x",
    ]);
  });
  test("fragments split on elisions", () => {
    expect(quoteFragments("Notre agent [...] des cas")).toEqual([
      "notre agent",
      "des cas",
    ]);
    expect(quoteFragments("a [ … ] b")).toEqual(["a", "b"]);
  });
});

describe("findQuote", () => {
  test("exact match after normalisation, with the segment that holds it", () => {
    const m = findQuote(doc, 'notre agent est "totalement autonome"');
    expect(m.found).toBe(true);
    expect(m.approximate).toBe(false);
    expect(m.segments).toHaveLength(1);
  });
  test("elided quotation matches in order only", () => {
    expect(findQuote(doc, "Notre agent [...] 99 % des cas").found).toBe(true);
    expect(findQuote(doc, "99 % des cas [...] Notre agent").found).toBe(false);
  });
  test("rejoins a word hyphenated across lines", () => {
    expect(
      findQuote(doc, "La mise en production prend une semaine").found,
    ).toBe(true);
  });
  test("quotation across adjacent segments is flagged", () => {
    const m = findQuote(doc, "des cas. La mise en production");
    expect(m.found).toBe(true);
    expect(m.crossSegment).toBe(true);
    expect(m.segments.length).toBe(2);
  });
  test("absent text and empty quotation are not found", () => {
    expect(findQuote(doc, "Notre agent est garanti sans erreur").found).toBe(
      false,
    );
    expect(findQuote(doc, "   ").found).toBe(false);
  });
  test("tolerance finds a speech-recognition variant, exactness does not", () => {
    const talk = ingestText(
      "alors notre plateforme réduit les coûts d'exploitation de trente pour cent en moyenne chez nos clients",
      "t.txt",
      "text",
      FIXED_NOW,
    );
    const q =
      "notre plateforme réduit les coûts d'exploitation de 30 pour cent en moyenne chez nos clients";
    expect(findQuote(talk, q).found).toBe(false);
    const fuzzy = findQuote(talk, q, { tolerance: { threshold: 0.85 } });
    expect(fuzzy.found).toBe(true);
    expect(fuzzy.approximate).toBe(true);
    expect(fuzzy.score).toBeGreaterThan(0.85);
    expect(
      findQuote(
        talk,
        "totalement autre chose sans rapport avec le texte précédent",
        { tolerance: { threshold: 0.85 } },
      ).found,
    ).toBe(false);
    expect(
      findQuote(talk, "trop court", { tolerance: { threshold: 0.85 } }).found,
    ).toBe(false);
  });
});
