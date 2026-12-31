// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, test } from "bun:test";
import {
  findQuote,
  normalizeText,
  quoteFragments,
  tokens,
} from "../src/core/normalize.ts";
import { validateSchema } from "../src/core/schemas.ts";
import { ingestPdf } from "../src/ingest/pdf.ts";
import { ingestText } from "../src/ingest/text.ts";
import { FIXED_NOW, makePdf } from "./helpers.ts";

const doc = ingestText(
  "# Offre\n\nNotre agent est « totalement autonome » et traite 99 % des cas.\n\nLa mise en pro-\nduction prend une semaine.\n\nTroisième paragraphe sur la sécurité.",
  "offre.md",
  "markdown",
  FIXED_NOW,
);

describe("normalizeText", () => {
  test("folds typography, case, spacing and hyphenation", () => {
    expect(normalizeText("  L’agent   « Autonome »  – prêt ")).toBe(
      'l\'agent "autonome" - prêt',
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

describe("findQuote: a short quotation is found, and marked as proving little (#8)", () => {
  const md = ingestText(
    "# Zéro hallucination\n\nThe parties agree. AI systems are listed. AI systems are not certified by any of the parties involved here.",
    "c.md",
    "markdown",
    FIXED_NOW,
  );
  const seen = (quote: string) => {
    const m = findQuote(md, quote);
    return [m.found, m.occurrences, m.weak];
  };
  test("an exact quotation of one or two words is not refused", () => {
    expect(seen("the parties")).toEqual([true, 2, true]);
    expect(seen("AI systems")).toEqual([true, 2, true]);
    expect(seen("certified")).toEqual([true, 1, true]);
    expect(seen("parties")).toEqual([true, 2, true]);
  });
  test("under three words it stays marked, even when it reads once", () => {
    expect(seen("Zéro hallucination")).toEqual([true, 1, true]);
    expect(seen("certified by")).toEqual([true, 1, true]);
  });
  test("a lone sign is no word, a compound or an elision is one", () => {
    const weak = (text: string, quote: string) =>
      findQuote(source(text), quote).weak;
    expect(weak("Un taux de 99 % ! annoncé.", "99 % !")).toBe(true);
    expect(weak("L'outil détecte-t-il ?", "L'outil détecte-t-il ?")).toBe(true);
  });
  test("three words or more that read once are not marked (#15)", () => {
    expect(seen("not certified by")).toEqual([true, 1, false]);
    expect(seen("are not certified by any")).toEqual([true, 1, false]);
    expect(seen("absent")).toEqual([false, 0, false]);
    expect(seen("…")).toEqual([false, 0, false]);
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
  test("a cut that leaves out only layout is not a cut (#15)", () => {
    const toc = "1. INTRODUCTION ................................ 5";
    expect(cut(toc, "1. INTRODUCTION […] 5")).toBeUndefined();
    expect(cut(toc, "1. INTRODUCTION […] .....")).toBeUndefined();
    const text = "Le service chiffre les fichiers chez le client.";
    expect(cut(text, "Le service chiffre […] les fichiers")).toBeUndefined();
  });
  test("punctuation, a number or a short run of dots left out is still shown (#15)", () => {
    expect(
      cut("Il vient.... peut-être demain.", "Il vient […] peut-être demain"),
    ).toEqual(["...."]);
    expect(
      cut("Chapitre un ........ 12 ........ fin", "Chapitre un […] fin"),
    ).toEqual(["........ 12 ........"]);
    expect(cut("Vient-il ? Demain.", "Vient-il […] Demain")).toEqual(["?"]);
    const m = findQuote(
      source("Partie A ........ 3. Partie B ........ 9."),
      "Partie A […] 3 […] 9",
    );
    expect(m.omitted).toEqual([". Partie B ........"]);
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
  test("digits glued to a word are content when nothing shows a footnote mark", () => {
    expect(
      found("Covid19 disease is widespread.", "Covid disease is widespread"),
    ).toBe(false);
    expect(
      found(
        "Plus de 20 milliards d’euros18 par an.",
        "20 milliards d’euros par an",
      ),
    ).toBe(false);
    expect(
      found(
        "Plus de 20 milliards d’euros18 par an.",
        "20 milliards d’euros18 par an",
      ),
    ).toBe(true);
  });
  test("a small raised number in a PDF is a footnote mark, and may be left out", async () => {
    // « euros » then 18 at 7 points, 4 points higher; « Covid19 » and « 10 6 » beside it.
    const page =
      "BT /F1 11 Tf 72 720 Td (Plus de 20 milliards d'euros) Tj /F1 7 Tf 4 Ts (18) Tj /F1 11 Tf 0 Ts ( par an.) Tj " +
      "0 -20 Td (Covid19 disease is widespread in the region.) Tj " +
      "0 -20 Td (The count reaches 10) Tj /F1 7 Tf 4 Ts (6) Tj /F1 11 Tf 0 Ts ( tokens here.) Tj ET";
    const pdf = await ingestPdf(makePdf([page]), "n.pdf", FIXED_NOW);
    const has = (quote: string) => findQuote(pdf, quote).found;
    expect(validateSchema("pipeau.sourcedoc.v1", pdf)).toEqual([]);
    expect(pdf.segments.flatMap((s) => s.appels ?? []).length).toBe(1);
    expect(has("20 milliards d'euros par an")).toBe(true);
    expect(has("20 milliards d'euros18 par an")).toBe(true);
    expect(has("Covid disease is widespread")).toBe(false);
    expect(has("The count reaches 10 tokens")).toBe(false);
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

describe("findQuote: what normalisation erases is layout or typography, never content", () => {
  test("superscripts, fractions and inch marks stay", () => {
    expect(
      found("Une salle de 40 m² au total.", "Une salle de 40 m2 au total"),
    ).toBe(false);
    expect(
      found("On compte 10⁶ jetons par jour.", "On compte 106 jetons par jour"),
    ).toBe(false);
    expect(found('A 6" pipe is used here.', "A 6 pipe is used here")).toBe(
      false,
    );
    expect(found("A 6″ pipe is used here.", "A 6 pipe is used here")).toBe(
      false,
    );
    expect(
      found('The "top 10" list is public.', "The top 10 list is public"),
    ).toBe(false);
    expect(
      found("Une ﬁche ＡＢＣ est jointe.", "Une fiche ABC est jointe"),
    ).toBe(true);
  });
  test("a bullet is layout; the same sign between two figures or as a box is not", () => {
    expect(
      found("Le produit 2•3 vaut six ici.", "Le produit 23 vaut six ici"),
    ).toBe(false);
    expect(
      found("Réponse : □ oui ■ non à cocher.", "Réponse : oui non à cocher"),
    ).toBe(false);
    expect(
      found(
        "The list:\n•Encourage the solutions now.",
        "Encourage the solutions now",
      ),
    ).toBe(true);
  });
  test("an unnamed glyph is skipped only when it pairs like a bracket", () => {
    expect(
      found(
        "Résultat \uf0fc validé par le comité.",
        "Résultat validé par le comité",
      ),
    ).toBe(false);
    expect(
      found(
        "Résultat \uf0fc validé par le comité.",
        "Résultat \uf0fc validé par le comité",
      ),
    ).toBe(true);
  });
  test("a semicolon may stand at the end of a list item, not of any line", () => {
    expect(
      found("We met\nJohn at the station.", "We met; John at the station"),
    ).toBe(false);
  });
  test("the document says which hyphen at a line end is part of the word", () => {
    const compound = "A real-world test. Another real-\nworld test follows.";
    expect(found(compound, "Another realworld test follows")).toBe(false);
    expect(found(compound, "Another real-world test follows")).toBe(true);
    const cut = "The dataset is large. The data-\nset is public.";
    expect(found(cut, "The data-set is public")).toBe(false);
    expect(found(cut, "The dataset is public")).toBe(true);
  });
});

describe("findQuote: case is content, except the first letter of a quotation", () => {
  test("a unit does not change with its capitals (the reviewer's case)", () => {
    const pump = "The pump outputs 4 mW under load.";
    expect(found(pump, "The pump outputs 4 MW under load")).toBe(false);
    expect(found(pump, "The pump outputs 4 mW under load")).toBe(true);
    expect(found(pump, "4 MW under load")).toBe(false);
    expect(found("Les mW suffisent ici.", "MW suffisent ici")).toBe(false);
    expect(found("La sortie est en MW ici.", "mW ici")).toBe(false);
    expect(found("They join us in the US today.", "us in the us today")).toBe(
      false,
    );
  });
  test("a quotation may start mid-sentence, or capitalise what it starts on", () => {
    const text =
      "The policy applies to staff. Le service chiffre les fichiers.";
    expect(found(text, "the policy applies to staff")).toBe(true);
    expect(found(text, "Policy applies to staff")).toBe(true);
    expect(found(text, "policy Applies to staff")).toBe(false);
    expect(found(text, "The Policy applies to staff")).toBe(false);
  });
  test("so may each fragment after a cut", () => {
    const text = "Le service, hébergé à Lyon, chiffre les fichiers du client.";
    expect(found(text, "le service […] Chiffre les fichiers")).toBe(true);
    expect(found(text, "le service […] chiffre Les fichiers")).toBe(false);
  });
});

describe("findQuote: no kept rule erases a content character", () => {
  test("quotation marks change shape only", () => {
    const text = "Le système est « sécurisé » selon l’éditeur.";
    expect(found(text, 'Le système est "sécurisé" selon l’éditeur')).toBe(true);
    expect(found(text, "Le système est “sécurisé” selon l’éditeur")).toBe(true);
    expect(found(text, "Le système est sécurisé selon l’éditeur")).toBe(false);
  });
  test("quotation marks around a whole quotation belong to whoever quotes", () => {
    expect(
      found(
        "Le produit est garanti deux ans.",
        "« Le produit est garanti deux ans »",
      ),
    ).toBe(true);
  });
  test("a joiner is a character of its word", () => {
    expect(
      found("Le mot می\u200cخواهم figure ici.", "Le mot میخواهم figure ici"),
    ).toBe(false);
  });
  test("a bullet sign inside a line stays", () => {
    expect(
      found("Le couple vaut 3 • 4 en tout.", "Le couple vaut 3 4 en tout"),
    ).toBe(false);
    expect(
      found("Le couple vaut 3 • 4 en tout.", "Le couple vaut 3 • 4 en tout"),
    ).toBe(true);
    expect(
      found(
        "Companies should:\n● Encourage policy solutions.",
        "Companies should: ● Encourage policy solutions",
      ),
    ).toBe(true);
  });
  test("only two neighbouring glyphs read as brackets", () => {
    expect(
      found(
        "Essai \uf0fc réussi \uf0fb selon le banc.",
        "Essai réussi selon le banc",
      ),
    ).toBe(false);
    expect(
      found("Norme \ue081C2PA\ue082 citée ici.", "Norme C2PA citée ici"),
    ).toBe(true);
  });
});

describe("findQuote: what the control cannot decide is left to the reader", () => {
  const doubts = (text: string, quote: string) => {
    const m = findQuote(source(text), quote);
    return m.found ? m.doubts : "introuvable";
  };
  const roof = "The team will re-\ncover the roof before the rain.";
  test("a line-end hyphen read one way (the reviewer's case)", () => {
    for (const spelling of ["recover", "re-cover"])
      expect(
        doubts(roof, `The team will ${spelling} the roof before the rain.`),
      ).toEqual([
        "trait d’union de fin de ligne ambigu : « recover » ou « re-cover »",
      ]);
  });
  test("nothing changes when the spelling is certain, or the break is quoted as is", () => {
    expect(doubts(roof, "The team will re-\ncover the roof")).toEqual([]);
    const known = `We recover data. ${roof}`;
    expect(doubts(known, "The team will recover the roof")).toEqual([]);
    expect(
      doubts(
        "La période 2020-\n2021 est close depuis.",
        "La période 2020-2021 est close",
      ),
    ).toEqual([]);
  });
  test("the case of the first letter of a short word or of one with a digit (the reviewer's case)", () => {
    expect(
      doubts("The rate is reported in Mb per second.", "mb per second."),
    ).toEqual([
      "casse de la première lettre : « mb » cité, « Mb » dans la source",
    ]);
    expect(
      doubts("Le banc X86b reste allumé la nuit.", "x86b reste allumé la nuit"),
    ).toHaveLength(1);
    expect(
      doubts("We ship it. The end is near now.", "the end is near now"),
    ).toHaveLength(1);
    expect(
      doubts(
        "Le service, mb compris, reste ouvert.",
        "Le service […] Compris, reste ouvert",
      ),
    ).toEqual([]);
    expect(
      doubts(
        "Le débit, en Mb par seconde, est mesuré.",
        "Le débit […] mb par seconde",
      ),
    ).toEqual([
      "casse de la première lettre : « mb » cité, « Mb » dans la source",
    ]);
  });
  test("a longer first word keeps the tolerance", () => {
    expect(
      doubts("A mark is weakly discriminating.", "Weakly discriminating."),
    ).toEqual([]);
  });
});
