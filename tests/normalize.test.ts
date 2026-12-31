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
    expect(fuzzy.found).toBe(false);
    expect(fuzzy.approximate).toBe(true);
    expect(fuzzy.closest?.passage).toContain("trente pour cent");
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

const source = (text: string) => ingestText(text, "s.md", "text", FIXED_NOW);
const found = (text: string, quote: string) =>
  findQuote(source(text), quote).found;

describe("findQuote: word and number boundaries (#6)", () => {
  test("a quotation does not start or end inside a word or a number", () => {
    expect(found("Le budget annuel est de 345 euros.", "45 euros")).toBe(false);
    expect(found("Le budget annuel est de 345 euros.", "de 345 euro")).toBe(
      false,
    );
    expect(found("Le budget annuel est de 345 euros.", "de 345 euros")).toBe(
      true,
    );
  });
  test("a quotation does not cut a decimal or a grouped number", () => {
    expect(
      found("Le taux atteint 3,45 points cette année.", "45 points cette"),
    ).toBe(false);
    expect(
      found("Le taux atteint 3,45 points cette année.", "Le taux atteint 3"),
    ).toBe(false);
    expect(found("Un coût de 1 345 euros par an.", "345 euros par an")).toBe(
      false,
    );
    expect(found("Un coût de 1 345 euros par an.", "Un coût de 1")).toBe(false);
    expect(
      found("En 2020 500 emplois ont disparu.", "500 emplois ont disparu"),
    ).toBe(true);
  });
  test("a later occurrence on word boundaries is found", () => {
    const m = findQuote(
      source("Il a 345 euros en caisse.\n\nPuis 45 euros en caisse."),
      "45 euros en caisse",
    );
    expect(m.segments).toEqual(["s0002"]);
  });
  test("a footnote mark glued to a word does not hide its end", () => {
    expect(
      found("Plus de 20 milliards d’euros18 par an.", "20 milliards d’euros"),
    ).toBe(true);
  });
});

describe("findQuote: hyphen at a line end (#7)", () => {
  test("a compound keeps its hyphen", () => {
    const text = "La validation reste un contre-\nexemple utile.";
    expect(found(text, "contre-exemple")).toBe(true);
    expect(found(text, "contreexemple")).toBe(false);
    expect(found(text, "un contre-exemple utile")).toBe(true);
    expect(found(text, "un contreexemple utile")).toBe(false);
    expect(
      found("La période 2020-\n2021 est close.", "La période 2020-2021"),
    ).toBe(true);
    expect(
      found("La période 2020-\n2021 est close.", "La période 20202021"),
    ).toBe(false);
  });
  test("a word cut at the line end is still found", () => {
    const text = "La charte de confiden-\ntialité est publiée.";
    expect(found(text, "La charte de confidentialité")).toBe(true);
    expect(found(text, "La charte de confiden-\ntialité")).toBe(true);
    expect(found("They co-\noperate with us.", "They cooperate with us")).toBe(
      true,
    );
  });
  test("when the line end does not say which it is, both spellings are found", () => {
    const text =
      "It suggests that state-of-\nthe-art models help in real-\nworld settings, non-\nsystematically.";
    expect(found(text, "that state-of-the-art models help")).toBe(true);
    expect(found(text, "help in real-world settings")).toBe(true);
    expect(found(text, "settings, non-systematically")).toBe(true);
  });
});

describe("findQuote: minimum length (#8)", () => {
  const text =
    "# Zéro hallucination\n\nCe service ne garantit pas la disponibilité.\n\nContact : la direction.";
  const md = ingestText(text, "c.md", "markdown", FIXED_NOW);
  test("a word, or two short ones, is not a quotation", () => {
    expect(findQuote(md, "la").found).toBe(false);
    expect(findQuote(md, "la direction").found).toBe(false);
    expect(findQuote(md, "la […] direction").found).toBe(false);
    expect(
      findQuote(md, "la direction", { tolerance: { threshold: 0.85 } }).found,
    ).toBe(false);
  });
  test("three words are, and so are two long ones", () => {
    expect(findQuote(md, "ne garantit pas").found).toBe(true);
    expect(findQuote(md, "la disponibilité").found).toBe(true);
    expect(findQuote(md, "disponibilité").found).toBe(false);
  });
  test("a shorter title or line quoted whole is one", () => {
    expect(findQuote(md, "Zéro hallucination").found).toBe(true);
    expect(findQuote(md, "« zéro hallucination »").found).toBe(true);
  });
});

describe("findQuote: a cut quotation shows what it leaves out (#9)", () => {
  const cut = (text: string, quote: string) => {
    const m = findQuote(source(text), quote);
    return m.found ? m.omitted : "introuvable";
  };
  test("whatever the omitted words are, they are handed to the reader", () => {
    expect(
      cut(
        "Le service ne garantit pas la confidentialité des données.",
        "Le service […] garantit […] la confidentialité des données",
      ),
    ).toEqual(["ne", "pas"]);
    expect(
      cut(
        "The policy applies only to trained personnel.",
        "The policy applies […] to trained personnel",
      ),
    ).toEqual(["only"]);
    expect(
      cut(
        "Le chiffrement couvre tout, sauf les Journaux d’Accès, en transit.",
        "Le chiffrement couvre tout […] en transit",
      ),
    ).toEqual([", sauf les Journaux d'Accès,"]);
  });
  test("there is no size bound, and the shortest reading is shown", () => {
    const long = `Le service chiffre les fichiers. ${"Une autre phrase sans rapport ici. ".repeat(12)}La clé reste chez le client.`;
    expect(
      cut(long, "Le service chiffre […] chez le client")?.[0]?.length,
    ).toBeGreaterThan(300);
    expect(
      cut(
        "Le service est lent. Rien. Le service, hébergé à Lyon, chiffre les fichiers.",
        "Le service […] chiffre les fichiers",
      ),
    ).toEqual([", hébergé à Lyon,"]);
  });
  test("fragments stay in order and exact; a continuous quotation has nothing omitted", () => {
    const text = "Le service chiffre les fichiers chez le client.";
    expect(cut(text, "chez le client […] Le service chiffre")).toBe(
      "introuvable",
    );
    expect(cut(text, "Le service chiffre les fichiers")).toBeUndefined();
  });
});

describe("findQuote: typography and layout of extracted text (#12)", () => {
  test("a footnote mark glued to a word may be left out", () => {
    const text =
      "Un montant total de plus de 20 milliards d’euros18\nd’investissements par an.";
    expect(found(text, "20 milliards d’euros d’investissements")).toBe(true);
    expect(found(text, "20 milliards d’euros18 d’investissements")).toBe(true);
    expect(
      found(
        "Listed in this document.13 Suggested actions.",
        "in this document. Suggested actions",
      ),
    ).toBe(true);
    expect(
      found("Le modèle GPT4 est utilisé ici.", "Le modèle GPT est utilisé"),
    ).toBe(false);
    expect(
      found("Un budget de 20 millions par an.", "Un budget de millions"),
    ).toBe(false);
  });
  test("the modifier apostrophe is an apostrophe", () => {
    expect(
      found("Weʼre off to a strong start.", "We’re off to a strong start"),
    ).toBe(true);
    expect(
      found("Weʼre off to a strong start.", "We're off to a strong start"),
    ).toBe(true);
  });
  test("bullets and the semicolons of a list", () => {
    expect(
      found(
        "Companies should:\n● Encourage policy solutions.",
        "Companies should: Encourage policy solutions",
      ),
    ).toBe(true);
    const list =
      "Our tools are used to:\nSpeed up development\nAccelerate research";
    expect(
      found(list, "used to: Speed up development; Accelerate research"),
    ).toBe(true);
    expect(
      found(list, "used to: Speed up development Accelerate research"),
    ).toBe(true);
    expect(found(list, "used to: Speed up; development Accelerate")).toBe(
      false,
    );
  });
  test("a line that ends on a closing quotation mark leaves no gap", () => {
    expect(
      found(
        "Ses actions «antérieures»\nDans ce cas.",
        "Ses actions «antérieures» Dans ce cas",
      ),
    ).toBe(true);
  });
  test("parentheses extracted as private-use characters", () => {
    const text = "Content Provenance and Authenticity \ue081C2PA\ue082";
    expect(found(text, "Authenticity C2PA")).toBe(true);
    expect(found(text, "Authenticity (C2PA)")).toBe(true);
    expect(found(text, "(C2PA) Content Provenance")).toBe(false);
    expect(found(`${text} est cité ici.`, "(C2PA) est cité")).toBe(true);
    expect(found(text, "Authenticity, C2PA")).toBe(false);
  });
});

describe("findQuote: part of a word is not a quotation (compounds, contractions)", () => {
  test("a quotation does not stop or start inside a compound", () => {
    const text = "It can emit as much carbon as 300 round-trip flights.";
    expect(found(text, "as much carbon as 300 round-")).toBe(false);
    expect(found(text, "as much carbon as 300 round")).toBe(false);
    expect(found(text, "trip flights")).toBe(false);
    expect(found(text, "300 round-trip flights")).toBe(true);
  });
  test("the same across a line end", () => {
    const text = "It can emit as much carbon as 300 round-\ntrip flights.";
    expect(found(text, "as much carbon as 300 round-")).toBe(false);
    expect(found(text, "as much carbon as 300 round")).toBe(false);
    expect(found(text, "trip flights")).toBe(false);
    expect(
      found(
        "La charte de confiden-\ntialité est publiée.",
        "La charte de confiden",
      ),
    ).toBe(false);
  });
  test("a negating contraction or elision is not cut off its word", () => {
    expect(found("The tool doesn’t store any data.", "The tool does")).toBe(
      false,
    );
    expect(found("The tool doesn’t store any data.", "The tool doesn")).toBe(
      false,
    );
    expect(
      found("L’outil n’envoie aucune donnée.", "envoie aucune donnée"),
    ).toBe(false);
    expect(
      found(
        "L’entreprise publie ses comptes.",
        "entreprise publie ses comptes",
      ),
    ).toBe(true);
  });
  test("a sign and a range belong to their numbers", () => {
    expect(
      found("Le solde atteint −45 euros par mois.", "45 euros par mois"),
    ).toBe(false);
    expect(
      found("Le solde atteint −45 euros par mois.", "-45 euros par mois"),
    ).toBe(true);
    expect(
      found("Un gain de 10–15 points est annoncé.", "15 points est annoncé"),
    ).toBe(false);
    expect(
      found("Trois pistes – rapides – sont citées.", "rapides – sont citées"),
    ).toBe(true);
  });
});

describe("findQuote: with a tolerance, close is not found", () => {
  const talk = source(
    "This service does not guarantee the confidentiality of any information shared during processing.",
  );
  const dropped =
    "This service does guarantee the confidentiality of any information shared during processing";
  test("a dropped negation is reported as a near miss, with the passage and the gap", () => {
    const m = findQuote(talk, dropped, { tolerance: { threshold: 0.85 } });
    expect(m.found).toBe(false);
    expect(m.approximate).toBe(true);
    expect(m.segments).toEqual(["s0001"]);
    expect(m.closest?.passage).toBe(
      "This service does not guarantee the confidentiality of any information shared during processing",
    );
    expect(m.closest?.extra).toEqual(["not"]);
    expect(m.closest?.missing).toEqual([]);
  });
  test("no threshold turns it into a match", () => {
    for (const threshold of [0.5, 0.85, 1]) {
      expect(findQuote(talk, dropped, { tolerance: { threshold } }).found).toBe(
        false,
      );
      expect(
        findQuote(talk, dropped.replace("does ", "does […] "), {
          tolerance: { threshold },
        }).approximate,
      ).toBe(false);
    }
  });
});
