// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, test } from "bun:test";
import { isLegacyReport, migrateLegacy } from "../src/core/migrate.ts";
import {
  describeLocator,
  renderHtml,
  renderMarkdown,
} from "../src/core/render.ts";
import { isSchemaId, validateSchema } from "../src/core/schemas.ts";
import type {
  Affirmation,
  Claims,
  Report,
  SourceDoc,
} from "../src/core/types.ts";
import { verifyAny, verifyClaims, verifyReport } from "../src/core/verify.ts";
import { ingestText } from "../src/ingest/text.ts";
import { FIXED_NOW } from "./helpers.ts";

const source: SourceDoc = ingestText(
  [
    "# Relevé A1",
    "",
    "Sur cet échantillon, le système détecte 99 % des événements recherchés.",
    "",
    "| Alerte levée par l’outil | 99 | 999 |",
    "",
    "Les 100 000 observations sont synthétiques.",
  ].join("\n"),
  "a1.md",
  "markdown",
  FIXED_NOW,
);
const seg = (needle: string): string =>
  source.segments.find((s) => s.text.includes(needle))?.id ?? "s9999";

function affirmation(over: Partial<Affirmation> = {}): Affirmation {
  return {
    id: "a1",
    citation: "le système détecte 99 % des événements recherchés",
    segment_id: seg("détecte"),
    type: "chiffre",
    decision_en_jeu: "Dimensionner la revue",
    soutien: "PARTIAL",
    drapeaux: [],
    motif: "99 / (99 + 1) = 99 %",
    preuves: [
      {
        source: "a1.md",
        source_id: source.id,
        passage: "| Alerte levée par l’outil | 99 | 999 |",
        nature: "empirique",
        origine: "relevé",
        limite: "échantillon unique",
      },
    ],
    alternative: "La prévalence peut différer.",
    prochaine_action: "Demander les quatre effectifs.",
    reexaminer_si: "La matrice change.",
    ...over,
  };
}

function report(a: Affirmation[], over: Partial<Report> = {}): Report {
  return {
    schema: "pipeau.report.v2",
    date: "2026-12-09",
    objet: "Détecteur fictif",
    decision: "Dimensionner la revue",
    langue: "fr",
    source: {
      sha256: source.sha256,
      origine: source.origin,
      kind: source.kind,
    },
    pack: "ia",
    couverture: {
      lu: "Tout le dossier.",
      non_lu: [],
      images_non_lues: 0,
      mode: "complet",
    },
    affirmations: a,
    ...over,
  };
}

const codes = (r: ReturnType<typeof verifyReport>): string[] =>
  r.findings.map((f) => f.code);

describe("verifyReport", () => {
  test("accepts a sound report and counts what it checked", () => {
    const r = verifyReport(report([affirmation()]), source);
    expect(r.ok).toBe(true);
    expect(r.stats).toMatchObject({
      items: 1,
      citations_ok: 1,
      passages_ok: 1,
      passages_missing: 0,
    });
  });
  test("rejects a quotation that the source does not contain", () => {
    const r = verifyReport(
      report([affirmation({ citation: "il détecte 100 % des événements" })]),
      source,
    );
    expect(r.ok).toBe(false);
    expect(codes(r)).toContain("citation_introuvable");
  });
  test("rejects an unknown segment and a wrong source digest", () => {
    const r = verifyReport(
      report([affirmation({ segment_id: "s9999" })], {
        source: { sha256: "0".repeat(64), origine: "x", kind: "text" },
      }),
      source,
    );
    expect(codes(r)).toEqual(
      expect.arrayContaining(["segment_inconnu", "source_differente"]),
    );
  });
  test("warns when the quotation sits in another segment", () => {
    const r = verifyReport(
      report([affirmation({ segment_id: seg("Relevé") })]),
      source,
    );
    expect(r.ok).toBe(true);
    expect(codes(r)).toContain("citation_autre_segment");
  });
  test("an evidence passage must exist in the named document", () => {
    const bad = affirmation({
      preuves: [
        {
          source: "x",
          source_id: source.id,
          passage: "| Alerte levée par l’outil | 12 | 34 |",
          nature: "empirique",
          origine: "o",
          limite: "l",
        },
      ],
    });
    expect(codes(verifyReport(report([bad]), source))).toContain(
      "passage_introuvable",
    );
    const unknown = affirmation({
      preuves: [
        {
          source: "x",
          source_id: "src-inconnu",
          passage: "x",
          nature: "empirique",
          origine: "o",
          limite: "l",
        },
      ],
    });
    expect(codes(verifyReport(report([unknown]), source))).toContain(
      "source_preuve_inconnue",
    );
  });
  test("evidence from another ingested document is checked there", () => {
    const other = ingestText(
      "Le délai de remboursement est de 14 jours.",
      "cgv.txt",
      "text",
      FIXED_NOW,
    );
    const a = affirmation({
      preuves: [
        {
          source: "cgv",
          source_id: other.id,
          passage: "Le délai de remboursement est de 14 jours.",
          nature: "juridique",
          origine: "cgv",
          limite: "version 2",
        },
      ],
    });
    expect(
      verifyReport(report([a]), source, {
        evidence: new Map([[other.id, other]]),
      }).ok,
    ).toBe(true);
  });
  test("a passage without source_id is only a warning, a duplicate is noticed", () => {
    const p = {
      source: "x",
      passage: "texte libre",
      nature: "documentaire" as const,
      origine: "o",
      limite: "l",
    };
    const r = verifyReport(report([affirmation({ preuves: [p, p] })]), source);
    expect(r.ok).toBe(true);
    expect(codes(r)).toEqual(
      expect.arrayContaining(["passage_non_controle", "preuve_dupliquee"]),
    );
    expect(r.stats.passages_unchecked).toBe(2);
  });
  test("CONTRADICTED needs a mechanically verified passage", () => {
    const p = {
      source: "x",
      passage: "texte libre",
      nature: "documentaire" as const,
      origine: "o",
      limite: "l",
    };
    expect(
      codes(
        verifyReport(
          report([affirmation({ soutien: "CONTRADICTED", preuves: [p] })]),
          source,
        ),
      ),
    ).toContain("contradiction_sans_passage_verifie");
    expect(
      verifyReport(report([affirmation({ soutien: "CONTRADICTED" })]), source)
        .ok,
    ).toBe(true);
  });
  test("SUPPORTED without a verified passage is a warning", () => {
    const p = {
      source: "x",
      passage: "texte libre",
      nature: "documentaire" as const,
      origine: "o",
      limite: "l",
    };
    const r = verifyReport(
      report([affirmation({ soutien: "SUPPORTED", preuves: [p] })]),
      source,
    );
    expect(r.ok).toBe(true);
    expect(codes(r)).toContain("support_non_controle");
  });
  test("duplicate claim ids are refused", () => {
    expect(
      codes(verifyReport(report([affirmation(), affirmation()]), source)),
    ).toContain("identifiant_duplique");
  });
  test("schema rules: evidence required to support, question required when open", () => {
    const noProof = verifyReport(
      report([affirmation({ preuves: [] })]),
      source,
    );
    expect(noProof.ok).toBe(false);
    expect(noProof.findings[0]?.code).toBe("schema");
    const open = verifyReport(
      report([affirmation({ soutien: "UNSUPPORTED", preuves: [] })]),
      source,
    );
    expect(open.ok).toBe(false);
    expect(
      verifyReport(
        report([
          affirmation({
            soutien: "UNSUPPORTED",
            preuves: [],
            question: "Quel document fixe ce chiffre ?",
          }),
        ]),
        source,
      ).ok,
    ).toBe(true);
  });
});

describe("images never carry an accusation alone", () => {
  const withImage: SourceDoc = {
    ...source,
    segments: [
      ...source.segments,
      {
        id: "s0099",
        text: "Notre agent atteint 99 % de précision (capture du graphique)",
        locator: { slide: 4 },
        role: "corps",
        provenance: "lu_par_modele",
      },
    ],
  };
  const rep = (a: Affirmation) => ({
    ...report([a]),
    source: {
      sha256: withImage.sha256,
      origine: withImage.origin,
      kind: withImage.kind,
    },
  });
  test("CONTRADICTED on a model-read segment is an error", () => {
    const a = affirmation({
      citation: "Notre agent atteint 99 % de précision",
      segment_id: "s0099",
      soutien: "CONTRADICTED",
    });
    const r = verifyReport(rep(a), withImage);
    expect(codes(r)).toContain("accusation_sur_lecture_modele");
    expect(codes(r)).toContain("non_verifiable_mecaniquement");
  });
  test("a framing flag on such a segment is refused too, UNCHECKABLE is accepted", () => {
    const flagged = affirmation({
      citation: "Notre agent atteint 99 % de précision",
      segment_id: "s0099",
      soutien: "PARTIAL",
      drapeaux: ["NO_BASELINE"],
    });
    expect(codes(verifyReport(rep(flagged), withImage))).toContain(
      "accusation_sur_lecture_modele",
    );
    const open = affirmation({
      citation: "Notre agent atteint 99 % de précision",
      segment_id: "s0099",
      soutien: "UNCHECKABLE",
      preuves: [],
      question: "Vérifier la slide 4 à l'œil.",
    });
    const r = verifyReport(rep(open), withImage);
    expect(r.ok).toBe(true);
    expect(codes(r)).toContain("non_verifiable_mecaniquement");
  });
  test("hidden segments are flagged", () => {
    const hidden: SourceDoc = {
      ...source,
      segments: [
        {
          ...(source.segments[1] as SourceDoc["segments"][number]),
          masque: true,
        },
      ],
    };
    const a = affirmation({ segment_id: hidden.segments[0]?.id ?? "s0002" });
    const r = verifyReport(
      {
        ...report([a]),
        source: { sha256: hidden.sha256, origine: "x", kind: "markdown" },
      },
      hidden,
    );
    expect(codes(r)).toContain("segment_masque");
  });
});

describe("tolerance and claims", () => {
  test("a close quotation is never verified: the report is refused and shown the passage", () => {
    const talk = ingestText(
      "alors notre plateforme réduit les coûts d'exploitation de trente pour cent en moyenne chez nos clients",
      "t.txt",
      "text",
      FIXED_NOW,
    );
    const claims: Claims = {
      schema: "pipeau.claims.v1",
      source_sha256: talk.sha256,
      couverture: {
        lu: "Tout",
        non_lu: [],
        images_non_lues: 0,
        mode: "complet",
      },
      claims: [
        {
          id: "c1",
          citation:
            "notre plateforme réduit les coûts d'exploitation de 30 pour cent en moyenne chez nos clients",
          segment_id: "s0001",
          type: "chiffre",
          decision_en_jeu: "Acheter",
        },
      ],
    };
    expect(verifyClaims(claims, talk).ok).toBe(false);
    const r = verifyClaims(claims, talk, {
      find: { tolerance: { threshold: 0.85 } },
    });
    expect(r.ok).toBe(false);
    expect(codes(r as never)).toContain("citation_approchee");
    expect(r.stats.citations_ok).toBe(0);
    expect(r.findings[0]?.message).toContain("trente pour cent");
  });
  test("claims: wrong digest and duplicates", () => {
    const claims: Claims = {
      schema: "pipeau.claims.v1",
      source_sha256: "1".repeat(64),
      couverture: { lu: "x", non_lu: [], images_non_lues: 0, mode: "complet" },
      claims: [
        {
          id: "c1",
          citation: "le système détecte 99 %",
          segment_id: seg("détecte"),
          type: "chiffre",
          decision_en_jeu: "d",
        },
        {
          id: "c1",
          citation: "le système détecte 99 %",
          segment_id: seg("détecte"),
          type: "chiffre",
          decision_en_jeu: "d",
        },
      ],
    };
    expect(codes(verifyClaims(claims, source) as never)).toEqual(
      expect.arrayContaining(["source_differente", "identifiant_duplique"]),
    );
  });
  test("claims over the cap of 25 fail the schema", () => {
    const many = Array.from({ length: 26 }, (_, i) => ({
      id: `c${i}`,
      citation: "x",
      segment_id: "s0001",
      type: "chiffre",
      decision_en_jeu: "d",
    }));
    expect(
      validateSchema("pipeau.claims.v1", {
        schema: "pipeau.claims.v1",
        source_sha256: "a".repeat(64),
        couverture: {
          lu: "x",
          non_lu: [],
          images_non_lues: 0,
          mode: "complet",
        },
        claims: many,
      }).length,
    ).toBeGreaterThan(0);
  });
  test("verifyAny dispatches on the schema field", () => {
    expect(verifyAny({ schema: "autre" }, source).findings[0]?.code).toBe(
      "schema_inconnu",
    );
    expect(verifyAny(null, source).ok).toBe(false);
    expect(verifyAny(report([affirmation()]), source).schema).toBe(
      "pipeau.report.v2",
    );
    expect(isSchemaId("pipeau.report.v2")).toBe(true);
    expect(isSchemaId(3)).toBe(false);
  });
});

describe("render", () => {
  const r = report([
    affirmation({
      soutien: "CONTRADICTED",
      drapeaux: ["WRONG_DENOMINATOR"],
      question: "Combien d'alertes par jour ?",
    }),
  ]);
  const verification = verifyReport(r, source);
  test("markdown carries what is said, established, open and the deciding question", () => {
    const md = renderMarkdown(r, { source, verification });
    expect(md).toContain("# Pipeau · Détecteur fictif");
    expect(md).toContain("Contredite par les pièces");
    expect(md).toContain("Mauvais dénominateur");
    expect(md).toContain("Ce qui est dit");
    expect(md).toContain("Question qui tranche");
    expect(md).toContain("rapport accepté");
    expect(md).toContain(
      "« le système détecte 99 % des événements recherchés »",
    );
  });
  test("masking hides the chosen passages in both formats", () => {
    const md = renderMarkdown(r, { masquer: ["Dimensionner la revue"] });
    expect(md).not.toContain("Dimensionner la revue");
    expect(md).toContain("[masqué]");
    expect(renderHtml(r, { masquer: ["99 %"] })).not.toContain("99 %");
  });
  test("HTML is self-contained, escaped and policy-locked", () => {
    const evil = report([
      affirmation({
        citation: "le système détecte 99 % des événements recherchés",
        motif: "<script>alert(1)</script>",
      }),
    ]);
    const html = renderHtml(evil, { source, verification });
    expect(html).toContain("default-src 'none'");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toMatch(/https?:\/\//);
    expect(html).toContain("rapport accepté");
  });
  test("questions-only coverage and unread images are said out loud", () => {
    const q = report([affirmation()], {
      couverture: {
        lu: "Page 1.",
        non_lu: ["pages 2 à 9"],
        images_non_lues: 3,
        mode: "questions_seules",
      },
    });
    const md = renderMarkdown(q);
    expect(md).toContain("Mode questions seules");
    expect(md).toContain("3 image(s) non lue(s)");
    expect(md).toContain("pages 2 à 9");
    expect(renderHtml(q)).toContain("Mode questions seules");
  });
  test("locators read naturally", () => {
    expect(describeLocator({ slide: 3, heading: "Offre" })).toBe(
      "slide 3, « Offre »",
    );
    expect(describeLocator({ t_start: 754 })).toBe("[12:34]");
    expect(describeLocator({ t_start: 3725 })).toBe("[1:02:05]");
    expect(describeLocator({ page: 2 })).toBe("page 2");
    expect(describeLocator({ chart_id: "slide2-chart1" })).toBe(
      "graphique slide2-chart1",
    );
    expect(describeLocator({ char_start: 5, char_end: 9 })).toBe(
      "caractères 5-9",
    );
    expect(describeLocator(undefined)).toBe("");
  });
});

describe("legacy migration", () => {
  const legacy = {
    version: "1.0" as const,
    date: "2026-12-09",
    objet: "Détecteur",
    decision: "Dimensionner",
    affirmations: [
      {
        citation: "le système détecte 99 % des événements recherchés",
        emplacement: "a1",
        perimetre: "p",
        qualification: "DEMONSTRATED",
        motif: "m",
        preuves: [
          {
            source: "a1.md",
            passage: "| Alerte levée par l’outil | 99 | 999 |",
            nature: "empirique" as const,
            origine: "o",
            limite: "l",
          },
        ],
        alternative: "a",
        impact: "i",
        action: "x",
        reexaminer_si: "r",
      },
      {
        citation: "phrase absente de la source",
        emplacement: "a1",
        perimetre: "p",
        qualification: "MISLEADING",
        motif: "m",
        preuves: [],
        alternative: "a",
        impact: "i",
        action: "x",
        reexaminer_si: "r",
      },
    ],
  };
  test("detects the old format", () => {
    expect(isLegacyReport(legacy)).toBe(true);
    expect(isLegacyReport({ schema: "pipeau.report.v2" })).toBe(false);
    expect(isLegacyReport(null)).toBe(false);
  });
  test("refuses to guess when a citation is missing from the source", () => {
    expect(migrateLegacy(legacy, source).introuvables).toEqual([
      "phrase absente de la source",
    ]);
  });
  test("maps support levels and anchors each claim on a segment", () => {
    const ok = migrateLegacy(
      {
        ...legacy,
        affirmations: [
          legacy.affirmations[0] as (typeof legacy.affirmations)[number],
        ],
      },
      source,
    );
    expect(ok.introuvables).toEqual([]);
    const a = ok.report.affirmations[0];
    expect(a?.soutien).toBe("SUPPORTED");
    expect(a?.preuves[0]?.source_id).toBe(source.id);
    expect(verifyReport(ok.report, source).ok).toBe(true);
    const mis = migrateLegacy(
      {
        ...legacy,
        affirmations: [
          {
            ...(legacy.affirmations[0] as (typeof legacy.affirmations)[number]),
            qualification: "MISLEADING",
            preuves: legacy.affirmations[0]?.preuves ?? [],
          },
        ],
      },
      source,
    );
    expect(mis.report.affirmations[0]?.soutien).toBe("PARTIAL");
    expect(mis.report.affirmations[0]?.drapeaux).toEqual(["SCOPE_WIDENED"]);
    const unv = migrateLegacy(
      {
        ...legacy,
        affirmations: [
          {
            ...(legacy.affirmations[0] as (typeof legacy.affirmations)[number]),
            qualification: "UNVERIFIED",
            preuves: [],
            decodage: { nature: "capacite", question: "Quel document ?" },
          },
        ],
      },
      source,
    );
    expect(unv.report.affirmations[0]?.soutien).toBe("UNSUPPORTED");
    expect(unv.report.affirmations[0]?.question).toBe("Quel document ?");
  });
});

describe("tolerance and a dropped negation", () => {
  const doc = ingestText(
    "This service does not guarantee the confidentiality of any information shared.",
    "d.txt",
    "text",
    FIXED_NOW,
  );
  const quote =
    "This service does guarantee the confidentiality of any information shared";
  const find = { tolerance: { threshold: 0.85 } };
  test("neither a claim nor a proof passage gets through", () => {
    const report = {
      schema: "pipeau.report.v2",
      date: "2026-12-30",
      objet: "o",
      decision: "d",
      langue: "en",
      source: { sha256: doc.sha256, origine: "d.txt", kind: "text" },
      pack: "general",
      couverture: { lu: "x", non_lu: [], images_non_lues: 0, mode: "complet" },
      affirmations: [
        {
          id: "a1",
          citation: quote,
          segment_id: "s0001",
          type: "capacite",
          decision_en_jeu: "d",
          soutien: "CONTRADICTED",
          drapeaux: [],
          motif: "m",
          preuves: [
            {
              source: "s",
              source_id: doc.id,
              passage: quote,
              nature: "documentaire",
              origine: "o",
              limite: "l",
            },
          ],
          alternative: "a",
          prochaine_action: "p",
          reexaminer_si: "r",
        },
      ],
    } as const;
    const r = verifyReport(structuredClone(report) as never, doc, { find });
    expect(r.ok).toBe(false);
    expect(r.stats.citations_ok).toBe(0);
    expect(r.stats.passages_ok).toBe(0);
    for (const code of [
      "citation_approchee",
      "passage_approche",
      "contradiction_sans_passage_verifie",
    ])
      expect(codes(r as never)).toContain(code);
  });
});

describe("a cut quotation is never shown as continuous", () => {
  const doc = ingestText(
    "The policy applies only to trained personnel of the company.",
    "p.txt",
    "text",
    FIXED_NOW,
  );
  const quote = "The policy applies […] to trained personnel";
  const report = {
    schema: "pipeau.report.v2",
    date: "2026-12-30",
    objet: "o",
    decision: "d",
    langue: "en",
    source: { sha256: doc.sha256, origine: "p.txt", kind: "text" },
    pack: "general",
    couverture: { lu: "x", non_lu: [], images_non_lues: 0, mode: "complet" },
    affirmations: [
      {
        id: "a1",
        citation: quote,
        segment_id: "s0001",
        type: "capacite",
        decision_en_jeu: "d",
        soutien: "SUPPORTED",
        drapeaux: [],
        motif: "m",
        preuves: [
          {
            source: "s",
            source_id: doc.id,
            passage: quote,
            nature: "documentaire",
            origine: "o",
            limite: "l",
          },
        ],
        alternative: "a",
        prochaine_action: "p",
        reexaminer_si: "r",
      },
    ],
  } as never;
  const verification = verifyReport(report, doc);
  test("verify accepts it and says what was left out", () => {
    expect(verification.ok).toBe(true);
    for (const code of ["citation_avec_coupe", "passage_avec_coupe"])
      expect(verification.findings.find((f) => f.code === code)?.omis).toEqual([
        "only",
      ]);
  });
  test("a short passage is accepted and marked in the report", () => {
    const short = structuredClone(report) as {
      affirmations: { citation: string; preuves: { passage: string }[] }[];
    };
    const claim = short.affirmations[0] as (typeof short.affirmations)[number];
    claim.citation = "personnel";
    (claim.preuves[0] as { passage: string }).passage = "personnel";
    const r = verifyReport(short as never, doc);
    expect(r.ok).toBe(true);
    expect(codes(r as never)).toContain("citation_peu_discriminante");
    expect(codes(r as never)).toContain("passage_peu_discriminant");
    for (const render of [renderMarkdown, renderHtml])
      expect(render(short as never, { verification: r })).toContain(
        "peu discriminante, 1 occurrence",
      );
  });
  test("both renderings mark it and show the omitted text", () => {
    for (const render of [renderMarkdown, renderHtml]) {
      const out = render(report, { verification });
      expect(out.match(/avec coupe/g)?.length).toBeGreaterThanOrEqual(3);
      expect(out).toContain("only");
      expect(render(report)).toContain("avec coupe");
    }
    expect(
      renderMarkdown(report, { verification, masquer: ["only"] }),
    ).not.toContain("only");
  });
});

describe("two words that read once do not verify a claim (#15)", () => {
  // The reviewer's case: the two quoted words drop the « not » that follows them.
  const doc = ingestText(
    "Such standards and guidelines shall not apply to national security systems.",
    "nist.txt",
    "text",
    FIXED_NOW,
  );
  /** A report that rests on `quoted` to say the guidelines apply: the opposite of the source. */
  const resting = (quoted: string) =>
    verifyReport(
      report(
        [
          affirmation({
            citation: quoted,
            segment_id: "s0001",
            soutien: "SUPPORTED",
            motif: "The guidelines apply to national security systems.",
            preuves: [
              {
                source: "nist.txt",
                source_id: doc.id,
                passage: quoted,
                nature: "documentaire",
                origine: "standard",
                limite: "one sentence",
              },
            ],
          }),
        ],
        {
          source: { sha256: doc.sha256, origine: "nist.txt", kind: "text" },
        },
      ),
      doc,
    );
  test("« guidelines shall » is found, weak, and left to be read", () => {
    const r = resting("guidelines shall");
    expect(r.stats.citations_faibles).toBe(1);
    expect(r.stats.passages_faibles).toBe(1);
    expect(r.stats.citations_ok + r.stats.passages_ok).toBe(0);
    expect(r.statut).toBe("a_lire");
  });
  test("three words read once are verified: presence, not entailment", () => {
    const r = resting("and guidelines shall");
    expect(r.stats.citations_ok).toBe(1);
    expect(r.statut).toBe("accepte");
  });
});

describe("a cut or weak quotation never counts as verified", () => {
  // The reviewer's case, on a sentence of the same shape: the cut removes a negation.
  const doc = ingestText(
    "Je ne redoutais rien jusqu’ici, et la maison restait ouverte le soir comme le matin.",
    "h.txt",
    "text",
    FIXED_NOW,
  );
  const long = "la maison restait ouverte le soir comme le matin";
  const reportOf = (citation: string, passage: string, soutien = "SUPPORTED") =>
    ({
      schema: "pipeau.report.v2",
      date: "2026-12-30",
      objet: "o",
      decision: "d",
      langue: "fr",
      source: { sha256: doc.sha256, origine: "h.txt", kind: "text" },
      pack: "general",
      couverture: { lu: "x", non_lu: [], images_non_lues: 0, mode: "complet" },
      affirmations: [
        {
          id: "a1",
          citation,
          segment_id: "s0001",
          type: "capacite",
          decision_en_jeu: "d",
          soutien,
          drapeaux: [],
          motif: "m",
          preuves: [
            {
              source: "s",
              source_id: doc.id,
              passage,
              nature: "documentaire",
              origine: "o",
              limite: "l",
            },
          ],
          alternative: "a",
          prochaine_action: "p",
          reexaminer_si: "r",
        },
      ],
    }) as never;

  test("verified, cut and weak are counted apart", () => {
    const cut = verifyReport(reportOf("Je […] jusqu’ici", long), doc);
    expect(cut.stats.citations_ok).toBe(0);
    expect(cut.stats.citations_coupe).toBe(1);
    expect(cut.stats.passages_ok).toBe(1);
    expect(cut.ok).toBe(true);
    expect(cut.statut).toBe("a_lire");
    expect(cut.affirmations).toEqual([
      { id: "a1", where: "/affirmations/0", etat: "a_lire" },
    ]);
    const weak = verifyReport(reportOf("maison", long), doc);
    expect(weak.stats.citations_faibles).toBe(1);
    expect(weak.statut).toBe("a_lire");
  });
  test("a continuous, discriminating quotation is accepted", () => {
    const r = verifyReport(reportOf(long, long), doc);
    expect(r.statut).toBe("accepte");
    expect(r.stats.citations_ok).toBe(1);
    expect(r.affirmations?.[0]?.etat).toBe("verifiee");
  });
  test("so are passages: a claim whose every passage is cut or weak is to be read", () => {
    const r = verifyReport(
      reportOf(long, "Je […] jusqu’ici", "CONTRADICTED"),
      doc,
    );
    expect(r.stats.passages_ok).toBe(0);
    expect(r.stats.passages_coupe).toBe(1);
    expect(r.ok).toBe(true);
    expect(r.statut).toBe("a_lire");
  });
  test("a refused quotation refuses, whatever else there is", () => {
    const r = verifyReport(reportOf("Je redoutais tout ce soir", long), doc);
    expect(r.statut).toBe("rejete");
    expect(r.affirmations?.[0]?.etat).toBe("refusee");
  });
  test("the reader is told in plain words", () => {
    const report = reportOf("Je […] jusqu’ici", long);
    const verification = verifyReport(report, doc);
    const md = renderMarkdown(report, { verification });
    expect(md).toContain("rapport à lire");
    expect(md).toContain("0 vérifiée(s), 1 avec coupe");
    expect(md).toContain("le contrôle ne la tient pas pour vérifiée");
    expect(md).toContain("ne redoutais rien");
    expect(renderHtml(report, { verification })).toContain(
      "le contrôle ne la tient pas pour vérifiée",
    );
  });
  test("claims are judged the same way", () => {
    const r = verifyClaims(
      {
        schema: "pipeau.claims.v1",
        source_sha256: doc.sha256,
        couverture: {
          lu: "x",
          non_lu: [],
          images_non_lues: 0,
          mode: "complet",
        },
        claims: [
          {
            id: "c1",
            citation: "Je […] jusqu’ici",
            segment_id: "s0001",
            type: "capacite",
            decision_en_jeu: "d",
          },
        ],
      },
      doc,
    );
    expect(r.statut).toBe("a_lire");
  });
});

describe("a doubtful quotation is read by a person, never verified", () => {
  const doc = ingestText(
    "The rate is reported in Mb per second.\n\nThe team will re-\ncover the roof before the rain.",
    "r.txt",
    "text",
    FIXED_NOW,
  );
  test("both counter-examples end « à lire », with their reason", () => {
    for (const [citation, reason] of [
      ["mb per second.", "casse de la première lettre"],
      [
        "The team will recover the roof before the rain.",
        "trait d’union de fin de ligne ambigu",
      ],
    ]) {
      const r = verifyClaims(
        {
          schema: "pipeau.claims.v1",
          source_sha256: doc.sha256,
          couverture: {
            lu: "x",
            non_lu: [],
            images_non_lues: 0,
            mode: "complet",
          },
          claims: [
            {
              id: "c1",
              citation: citation as string,
              segment_id: "s0001",
              type: "capacite",
              decision_en_jeu: "d",
            },
          ],
        },
        doc,
      );
      expect(r.statut).toBe("a_lire");
      expect(r.stats.citations_ok).toBe(0);
      expect(r.stats.citations_incertaines).toBe(1);
      expect(
        r.findings.find((f) => f.code === "citation_a_trancher")?.message,
      ).toContain(reason as string);
    }
  });
  test("the rendering shows the reason", () => {
    const report = {
      schema: "pipeau.report.v2",
      date: "2026-12-30",
      objet: "o",
      decision: "d",
      langue: "en",
      source: { sha256: doc.sha256, origine: "r.txt", kind: "text" },
      pack: "general",
      couverture: { lu: "x", non_lu: [], images_non_lues: 0, mode: "complet" },
      affirmations: [
        {
          id: "a1",
          citation: "The team will recover the roof before the rain.",
          segment_id: "s0002",
          type: "capacite",
          decision_en_jeu: "d",
          soutien: "UNCHECKABLE",
          drapeaux: [],
          motif: "m",
          question: "q",
          preuves: [],
          alternative: "a",
          prochaine_action: "p",
          reexaminer_si: "r",
        },
      ],
    } as never;
    const verification = verifyReport(report, doc);
    expect(verification.statut).toBe("a_lire");
    for (const render of [renderMarkdown, renderHtml])
      expect(render(report, { verification })).toContain(
        "trait d’union de fin de ligne ambigu",
      );
  });
});
