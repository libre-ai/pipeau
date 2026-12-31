// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { beforeAll, describe, expect, test } from "bun:test";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Report, SourceDoc } from "../src/core/types.ts";
import { expandCommand, runAttachment } from "../src/pack/attach.ts";
import { loadProfile } from "../src/pack/load.ts";
import { capture, cli, makePdf, makePptx } from "./helpers.ts";

const dir = mkdtempSync(join(tmpdir(), "pipeau-test-"));
const p = (name: string): string => join(dir, name);
const json = <T>(name: string): T =>
  JSON.parse(readFileSync(p(name), "utf8")) as T;

const NOTE = [
  "# Relevé A1",
  "",
  "Sur cet échantillon, le système détecte 99 % des événements recherchés.",
  "",
  "| Alerte levée par l’outil | 99 | 999 |",
].join("\n");

// No shipped profile declares a command: the attachment mechanism is tested on this one.
const PROFILE = {
  schema: "pipeau.profile.v1",
  id: "essai",
  version: "1.0.0",
  titre: "Profil d'essai",
  regles_publication: [],
  rattachements: [
    {
      id: "joindre",
      titre: "Joindre le rapport à un dossier",
      commande: [
        "outil",
        "attach",
        "{dossier}",
        "--kind",
        "report",
        "--file",
        "{rapport}",
        "--json",
      ],
      approbation: "explicite",
    },
  ],
};
mkdirSync(p("profils/essai"), { recursive: true });
writeFileSync(p("profils/essai/profile.json"), JSON.stringify(PROFILE));

beforeAll(() => {
  writeFileSync(p("note.md"), NOTE);
  writeFileSync(
    p("talk.vtt"),
    "WEBVTT\n\n00:00:01.000 --> 00:00:04.000\nNotre agent est totalement autonome\n\n00:00:04.000 --> 00:00:09.000\net il réduit les coûts de trente pour cent.\n",
  );
  writeFileSync(
    p("deck.pptx"),
    makePptx([
      { title: "Offre", bullets: ["Agent autonome"] },
      {
        title: "Chiffres",
        chart: {
          title: "Clients",
          series: {
            name: "s",
            points: [
              ["a", 52],
              ["b", 54],
            ],
          },
          axisMin: 50,
        },
      },
    ]),
  );
  writeFileSync(p("doc.pdf"), makePdf([["Texte PDF de démonstration."]]));
});

describe("help, version, errors", () => {
  test("help lists the commands, version prints the package version", async () => {
    const h = await cli("--help");
    expect(h.code).toBe(0);
    expect(h.out).toContain("ingest <source>");
    expect((await cli()).out).toContain("Codes de sortie");
    expect((await cli("-v")).out).toMatch(/^\d+\.\d+\.\d+/);
  });
  test("unknown commands and options exit with 2", async () => {
    expect((await cli("nope")).code).toBe(2);
    expect((await cli("--bogus")).code).toBe(2);
    expect((await cli("ingest")).err).toContain("ingest <chemin|url>");
    expect((await cli("verify", p("note.md"))).err).toContain("--source");
  });
});

describe("pipeline through the command line", () => {
  let source: SourceDoc;
  test("ingest writes a SourceDoc and prints a summary on stderr", async () => {
    const r = await cli("ingest", p("note.md"), "-o", p("source.json"));
    expect(r.code).toBe(0);
    expect(r.err).toContain("markdown");
    source = json<SourceDoc>("source.json");
    expect(source.segments.length).toBeGreaterThan(2);
  });
  test("ingest handles deck, pdf and transcript with an origin override", async () => {
    expect(
      (await cli("ingest", p("deck.pptx"), "-o", p("deck.json"))).err,
    ).toContain("pptx");
    expect(
      (await cli("ingest", p("doc.pdf"), "-o", p("doc.json"))).err,
    ).toContain("pdf");
    const t = await cli(
      "ingest",
      p("talk.vtt"),
      "--origin",
      "https://youtu.be/abc",
      "-o",
      p("talk.json"),
    );
    expect(t.err).toContain("transcript");
    expect(json<SourceDoc>("talk.json").origin).toBe("https://youtu.be/abc");
    expect((await cli("ingest", p("deck.pptx"))).out).toContain(
      '"pipeau.sourcedoc.v1"',
    );
    expect((await cli("ingest", p("absent.pdf"))).code).toBe(2);
  });
  test("scan reports vocabulary, numbers and charts", async () => {
    const r = await cli("scan", p("deck.json"), "--pack", "ia");
    expect(r.code).toBe(0);
    const scan = JSON.parse(r.out);
    expect(
      scan.signaux.some((s: { id: string }) => s.id === "ia-autonome"),
    ).toBe(true);
    expect(scan.graphiques[0].kind).toBe("axe_tronque");
    const r2 = await cli("scan", p("source.json"), "-o", p("scan.json"));
    expect(r2.err).toContain("signal(aux)");
  });
  test("find locates text, with tolerance for speech", async () => {
    const hit = await cli(
      "find",
      p("source.json"),
      "détecte 99 % des événements",
    );
    expect(hit.code).toBe(0);
    expect(JSON.parse(hit.out).trouve).toBe(true);
    expect(
      (await cli("find", p("source.json"), "absent du document")).code,
    ).toBe(1);
    expect(
      (
        await cli(
          "find",
          p("talk.json"),
          "notre agent est totalement autonome et il réduit les coûts de 30 pour cent",
          "--tolerance",
          "asr",
        )
      ).code,
    ).toBe(1);
    const near = await cli(
      "find",
      p("talk.json"),
      "notre agent est totalement autonome et il réduit les coûts de 30 pour cent",
      "--tolerance",
      "asr",
    );
    expect(JSON.parse(near.out).trouve).toBe(false);
    expect(JSON.parse(near.out).approche).toBe(true);
    expect(JSON.parse(near.out).passage_proche).toContain("réduit les coûts");
    expect(
      (await cli("find", p("source.json"), "x", "--tolerance", "2")).code,
    ).toBe(2);
    expect((await cli("find", p("source.json"))).code).toBe(2);
  });
  test("calc evaluates, refuses code", async () => {
    expect((await cli("calc", "99/(99+999)")).out.trim()).toBe(
      "0.0901639344262",
    );
    expect((await cli("calc", "process.exit()")).code).toBe(2);
    expect((await cli("calc")).code).toBe(2);
  });
  test("verify accepts a good report and rejects an invented quotation", async () => {
    const report: Report = {
      schema: "pipeau.report.v2",
      date: "2026-12-09",
      objet: "Détecteur",
      decision: "Dimensionner la revue",
      langue: "fr",
      source: {
        sha256: source.sha256,
        origine: source.origin,
        kind: source.kind,
      },
      pack: "ia",
      couverture: {
        lu: "Tout.",
        non_lu: [],
        images_non_lues: 0,
        mode: "complet",
      },
      affirmations: [
        {
          id: "a1",
          citation: "le système détecte 99 % des événements recherchés",
          segment_id:
            source.segments.find((s) => s.text.includes("détecte"))?.id ??
            "s0002",
          type: "chiffre",
          decision_en_jeu: "Dimensionner la revue",
          soutien: "CONTRADICTED",
          drapeaux: ["WRONG_DENOMINATOR"],
          motif: "99/(99+999) = 9,02 %",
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
          alternative: "99 % est le rappel, pas la précision.",
          prochaine_action: "Demander les quatre effectifs.",
          reexaminer_si: "La matrice change.",
          question: "Quelle précision sur notre flux ?",
        },
      ],
    };
    writeFileSync(p("report.json"), JSON.stringify(report));
    const ok = await cli(
      "verify",
      p("report.json"),
      "--source",
      p("source.json"),
    );
    expect(ok.code).toBe(0);
    expect(ok.out).toContain("ACCEPTÉ");
    const asJson = await cli(
      "verify",
      p("report.json"),
      "--source",
      p("source.json"),
      "--json",
    );
    expect(JSON.parse(asJson.out).ok).toBe(true);
    const bad = structuredClone(report);
    (bad.affirmations[0] as { citation: string }).citation = "il détecte tout";
    writeFileSync(p("bad.json"), JSON.stringify(bad));
    const rej = await cli(
      "verify",
      p("bad.json"),
      "--source",
      p("source.json"),
    );
    expect(rej.code).toBe(1);
    expect(rej.out).toContain("citation_introuvable");
  });
  test("render prints Markdown or HTML, writes files, and refuses a rejected report", async () => {
    const md = await cli(
      "render",
      p("report.json"),
      "--source",
      p("source.json"),
    );
    expect(md.code).toBe(0);
    expect(md.out).toContain("rapport accepté");
    expect(
      (
        await cli(
          "render",
          p("report.json"),
          "--source",
          p("source.json"),
          "--format",
          "html",
          "-o",
          p("out.html"),
        )
      ).code,
    ).toBe(0);
    expect(readFileSync(p("out.html"), "utf8")).toContain("<!doctype html>");
    expect(
      (
        await cli(
          "render",
          p("report.json"),
          "--format",
          "md",
          "--masquer",
          "Dimensionner la revue",
        )
      ).out,
    ).toContain("[masqué]");
    const refused = await cli(
      "render",
      p("bad.json"),
      "--source",
      p("source.json"),
    );
    expect(refused.code).toBe(1);
    expect(refused.err).toContain("rendu refusé");
    expect(
      (
        await cli(
          "render",
          p("bad.json"),
          "--source",
          p("source.json"),
          "--force",
        )
      ).code,
    ).toBe(0);
    expect(
      (await cli("render", p("report.json"), "--format", "pdf")).code,
    ).toBe(2);
  });
  test("migrate converts an old report and refuses to guess", async () => {
    const legacy = {
      version: "1.0",
      date: "2026-12-09",
      objet: "O",
      decision: "D",
      affirmations: [
        {
          citation: "le système détecte 99 % des événements recherchés",
          emplacement: "x",
          perimetre: "p",
          qualification: "DEMONSTRATED",
          motif: "m",
          preuves: [
            {
              source: "n",
              passage: "| Alerte levée par l’outil | 99 | 999 |",
              nature: "empirique",
              origine: "o",
              limite: "l",
            },
          ],
          alternative: "a",
          impact: "i",
          action: "x",
          reexaminer_si: "r",
        },
      ],
    };
    writeFileSync(p("legacy.json"), JSON.stringify(legacy));
    const m = await cli(
      "migrate",
      p("legacy.json"),
      "--source",
      p("source.json"),
      "-o",
      p("migrated.json"),
    );
    expect(m.code).toBe(0);
    expect(
      (await cli("verify", p("migrated.json"), "--source", p("source.json")))
        .code,
    ).toBe(0);
    expect(
      (await cli("verify", p("legacy.json"), "--source", p("source.json"))).err,
    ).toContain("migrate");
    writeFileSync(
      p("legacy2.json"),
      JSON.stringify({
        ...legacy,
        affirmations: [
          { ...legacy.affirmations[0], citation: "phrase inventée" },
        ],
      }),
    );
    expect(
      (await cli("migrate", p("legacy2.json"), "--source", p("source.json")))
        .code,
    ).toBe(1);
    expect(
      (await cli("migrate", p("report.json"), "--source", p("source.json")))
        .code,
    ).toBe(2);
  });
  test("citations lists references offline", async () => {
    writeFileSync(p("cit.md"), "Voir https://exemple.test/a pour le détail.\n");
    await cli("ingest", p("cit.md"), "-o", p("cit.json"));
    const r = await cli("citations", p("cit.json"));
    expect(JSON.parse(r.out).references[0].raw).toBe("https://exemple.test/a");
    const online = await cli(
      "citations",
      p("cit.json"),
      "--online",
      "-o",
      p("cit.out.json"),
    );
    expect(online.code).toBe(0);
    expect(online.err).toContain("référence(s)");
  });
});

describe("packs, profiles, schema, doctor", () => {
  test("pack list, info and catalogue search", async () => {
    expect((await cli("pack", "list")).out).toContain("ia\t");
    const info = JSON.parse((await cli("pack", "info", "ia")).out);
    expect(info.map((x: { id: string }) => x.id)).toEqual(["general", "ia"]);
    const hits = JSON.parse(
      (await cli("pack", "catalogue", "agent autonome")).out,
    );
    expect(hits[0].id).toBe("capacites-01");
    expect((await cli("pack", "catalogue", "xyzzy")).code).toBe(1);
    expect((await cli("pack", "catalogue")).code).toBe(2);
    expect((await cli("pack", "info")).code).toBe(2);
    expect((await cli("pack", "info", "absent")).code).toBe(2);
    expect((await cli("pack", "x")).code).toBe(2);
  });
  test("profile info shows the publication rules and the declared commands", async () => {
    expect((await cli("profile", "list")).out).toContain("libre-ia");
    const info = JSON.parse((await cli("profile", "info", "libre-ia")).out);
    expect(info.regles_publication.length).toBeGreaterThan(3);
    expect(info.rattachements).toEqual([]);
    expect((await cli("profile", "info")).code).toBe(2);
    expect((await cli("profile", "x")).code).toBe(2);
  });
  test("a profile command never runs without approval", async () => {
    const attach = (...rest: string[]) =>
      cli("profile", "attach", ...rest, "--profile-dir", p("profils"));
    const r = await attach(
      "essai",
      "joindre",
      "--report",
      p("report.json"),
      "--dossier",
      "D-1",
    );
    expect(r.code).toBe(1);
    expect(r.err).toContain("approbation explicite");
    expect(r.err).toContain("outil attach D-1 --kind report --file");
    expect((await attach("essai")).code).toBe(2);
    expect((await attach("essai", "absent", "--dossier", "D")).code).toBe(2);
  });
  test("schema prints the JSON Schema, doctor describes the environment", async () => {
    expect(JSON.parse((await cli("schema", "report")).out).title).toContain(
      "Rapport v2",
    );
    expect((await cli("schema", "nope")).code).toBe(2);
    const d = JSON.parse((await cli("doctor")).out);
    expect(d.packs).toContain("ia");
    expect(d.profils).toContain("libre-ia");
    expect(d.runtime).toStartWith("bun");
  });
});

describe("attachment safety", () => {
  const profile = loadProfile("essai", { profileDirs: [p("profils")] });
  const attach = profile
    .rattachements[0] as (typeof profile.rattachements)[number];
  test("placeholders are replaced only as whole arguments, absolute paths resolved", () => {
    const cmd = expandCommand(attach, {
      rapport: "rapport.json",
      dossier: "D-42",
    });
    expect(cmd.slice(0, 3)).toEqual(["outil", "attach", "D-42"]);
    expect(cmd.at(-2)).toMatch(/rapport\.json$/);
    expect(cmd.at(-2)).not.toBe("rapport.json");
  });
  test("a value that looks like an option, or a missing value, is refused", () => {
    expect(() =>
      expandCommand(attach, { rapport: "r.json", dossier: "--force" }),
    ).toThrow("commence par");
    expect(() => expandCommand(attach, { dossier: "D" })).toThrow("manquante");
    expect(() =>
      expandCommand({ ...attach, commande: ["x", "{inconnu}"] }, {}),
    ).toThrow("inconnu");
  });
  test("without approval nothing runs; with approval a missing tool is reported", () => {
    expect(
      runAttachment(
        profile,
        attach.id,
        { rapport: "r.json", dossier: "D" },
        false,
      ).status,
    ).toBe("refuse_sans_approbation");
    expect(() =>
      runAttachment(
        {
          ...profile,
          rattachements: [
            { ...attach, commande: ["pipeau-outil-absent-xyz", "{dossier}"] },
          ],
        },
        attach.id,
        { dossier: "D" },
        true,
      ),
    ).toThrow("impossible");
    expect(() => runAttachment(profile, "absent", {}, true)).toThrow("inconnu");
  });
  test("an approved command runs without a shell and returns its output", () => {
    const echo = {
      ...profile,
      rattachements: [
        {
          ...attach,
          id: "echo",
          commande: [
            process.execPath,
            "-e",
            "console.log(process.argv[1])",
            "{dossier}",
          ],
        },
      ],
    };
    const out = runAttachment(echo, "echo", { dossier: "D-7; rm -rf /" }, true);
    expect(out.status).toBe("execute");
    expect(out.exitCode).toBe(0);
    expect(out.stdout).toContain("D-7; rm -rf /");
  });
  test("profiles must declare argument arrays and require approval", () => {
    const dir2 = mkdtempSync(join(tmpdir(), "pipeau-prof-"));
    const mk = (id: string, body: object): void => {
      const d = join(dir2, id);
      require("node:fs").mkdirSync(d, { recursive: true });
      writeFileSync(
        join(d, "profile.json"),
        JSON.stringify({
          schema: "pipeau.profile.v1",
          id,
          version: "1",
          titre: "t",
          pack: "ia",
          regles_publication: [],
          ...body,
        }),
      );
    };
    mk("shell", {
      rattachements: [
        { id: "a", titre: "t", commande: "rm -rf /", approbation: "explicite" },
      ],
    });
    mk("auto", {
      rattachements: [
        { id: "a", titre: "t", commande: ["x"], approbation: "automatique" },
      ],
    });
    expect(() => loadProfile("shell", { profileDirs: [dir2] })).toThrow(
      "tableau",
    );
    expect(() => loadProfile("auto", { profileDirs: [dir2] })).toThrow(
      "approbation explicite",
    );
  });
});

describe("capture helper", () => {
  test("collects both streams", () => {
    const c = capture();
    c.io.out("a");
    c.io.err("b");
    expect([c.out(), c.err()]).toEqual(["a", "b"]);
  });
});

describe("verify says « à lire » apart from accepted and refused", () => {
  test("a cut claim exits 3", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pipeau-lire-"));
    const file = (name: string) => join(dir, name);
    writeFileSync(
      file("s.md"),
      "Je ne redoutais rien jusqu’ici, ni la nuit.\n",
    );
    await cli("ingest", file("s.md"), "-o", file("s.json"));
    const doc = JSON.parse(readFileSync(file("s.json"), "utf8"));
    writeFileSync(
      file("c.json"),
      JSON.stringify({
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
      }),
    );
    const r = await cli("verify", file("c.json"), "--source", file("s.json"));
    expect(r.code).toBe(3);
    expect(r.out).toContain("À LIRE");
    expect(r.out).toContain("ne redoutais rien");
    expect(r.out).not.toContain("ACCEPTÉ");
    rmSync(dir, { recursive: true, force: true });
  });
});
