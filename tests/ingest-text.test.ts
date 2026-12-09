// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, test } from "bun:test";
import { validateSchema } from "../src/core/schemas.ts";
import { chunkText, detectLanguage } from "../src/ingest/builder.ts";
import { ingestText } from "../src/ingest/text.ts";
import {
  dedupeRolling,
  ingestTranscript,
  parseCues,
  parseJsonCues,
  parseTimedText,
  transcriptFormatOf,
} from "../src/ingest/transcript.ts";
import { FIXED_NOW } from "./helpers.ts";

describe("text and markdown", () => {
  test("headings become titles and carry a locator to what follows", () => {
    const doc = ingestText(
      "# Titre\n\nPremier paragraphe.\n\n## Suite\n\nSecond paragraphe.",
      "a.md",
      "markdown",
      FIXED_NOW,
    );
    expect(doc.title).toBe("Titre");
    expect(doc.segments.map((s) => s.role)).toEqual([
      "titre",
      "corps",
      "titre",
      "corps",
    ]);
    expect(doc.segments[3]?.locator.heading).toBe("Suite");
    expect(validateSchema("pipeau.sourcedoc.v1", doc)).toEqual([]);
  });
  test("plain text keeps character offsets and the SHA-256 of the input", () => {
    const doc = ingestText("Un.\r\n\r\nDeux.", "a.txt", "text", FIXED_NOW);
    expect(doc.segments).toHaveLength(2);
    expect(doc.segments[1]?.locator.char_start).toBe(5);
    expect(doc.sha256).toHaveLength(64);
    expect(doc.id).toBe(`src-${doc.sha256.slice(0, 12)}`);
  });
  test("long paragraphs split on sentences", () => {
    const long = Array.from(
      { length: 40 },
      (_, i) => `Phrase numéro ${i} avec assez de mots pour grossir.`,
    ).join(" ");
    const chunks = chunkText(long, 300);
    expect(chunks.length).toBeGreaterThan(4);
    expect(chunks.every((c) => c.text.length <= 400)).toBe(true);
  });
  test("language detection needs enough words", () => {
    expect(detectLanguage("trop court")).toBeUndefined();
    expect(
      detectLanguage(
        "le projet est dans une phase que nous pensons utile pour les équipes qui sont sur le terrain et pour des clients avec du temps".repeat(
          2,
        ),
      ),
    ).toBe("fr");
    expect(
      detectLanguage(
        "the team is working on the project for our customers and that is why we are in the process of building it from the ground up".repeat(
          2,
        ),
      ),
    ).toBe("en");
    expect(detectLanguage("zzz qqq xxx ".repeat(30))).toBeUndefined();
  });
});

const VTT = `WEBVTT

00:00:01.000 --> 00:00:04.000
<c.colorE5E5E5>Bonjour à tous</c> et bienvenue

00:00:04.000 --> 00:00:08.500
Notre agent est <00:00:05.000><c>totalement autonome</c>.

00:01:02.000 --> 00:01:05.000
Il réduit les coûts de trente pour cent.
`;

describe("transcripts", () => {
  test("WebVTT cues keep timestamps and lose markup", () => {
    const cues = parseCues(VTT);
    expect(cues).toHaveLength(3);
    expect(cues[1]?.text).toBe("Notre agent est totalement autonome.");
    expect(cues[2]?.start).toBe(62);
  });
  test("SRT uses commas for milliseconds", () => {
    const cues = parseCues(
      "1\n00:00:01,500 --> 00:00:03,000\nHello &amp; welcome\n\n2\n01:00:00,000 --> 01:00:02,000\nLate\n",
    );
    expect(cues[0]?.start).toBe(1.5);
    expect(cues[0]?.text).toBe("Hello & welcome");
    expect(cues[1]?.start).toBe(3600);
  });
  test("ingestTranscript groups cues and records the time range", () => {
    const doc = ingestTranscript(VTT, "https://youtu.be/x", "vtt", FIXED_NOW);
    expect(doc.kind).toBe("transcript");
    expect(doc.segments[0]?.locator.t_start).toBe(1);
    expect(doc.segments[0]?.text).toContain("totalement autonome");
    expect(doc.segments.at(-1)?.locator.t_start).toBe(62);
    expect(validateSchema("pipeau.sourcedoc.v1", doc)).toEqual([]);
  });
  test("rolling captions are deduplicated", () => {
    const out = dedupeRolling([
      { start: 0, end: 2, text: "bonjour à tous" },
      { start: 2, end: 4, text: "bonjour à tous et bienvenue" },
      { start: 4, end: 6, text: "et bienvenue" },
    ]);
    expect(out.map((c) => c.text)).toEqual(["bonjour à tous", "et bienvenue"]);
  });
  test("JSON transcripts: whisper, plain list, YouTube json3", () => {
    expect(
      parseJsonCues(
        JSON.stringify({ segments: [{ start: 1, end: 2, text: " a " }] }),
      )[0]?.text,
    ).toBe("a");
    expect(
      parseJsonCues(JSON.stringify([{ start: 3, text: "b" }]))[0]?.end,
    ).toBe(3);
    const j3 = parseJsonCues(
      JSON.stringify({
        events: [
          {
            tStartMs: 1500,
            dDurationMs: 1000,
            segs: [{ utf8: "salut " }, { utf8: "toi" }],
          },
        ],
      }),
    );
    expect(j3[0]).toEqual({ start: 1.5, end: 2.5, text: "salut toi" });
    expect(() => parseJsonCues("{}")).toThrow("no cue list");
  });
  test("timed plain text, with or without brackets", () => {
    const cues = parseTimedText(
      "[00:10] premier\n01:05 deuxième\n1:02:03 troisième\nligne sans temps",
    );
    expect(cues?.map((c) => c.start)).toEqual([10, 65, 3723]);
    expect(parseTimedText("pas de temps ici")).toBeUndefined();
  });
  test("untimed text falls back to offsets with a warning", () => {
    const doc = ingestTranscript(
      "Premier bloc.\n\nSecond bloc.",
      "t.txt",
      "txt",
      FIXED_NOW,
    );
    expect(doc.avertissements[0]).toContain("sans horodatage");
    expect(doc.segments[1]?.locator.char_start).toBeGreaterThan(0);
  });
  test("an empty subtitle file is reported", () => {
    const doc = ingestTranscript("WEBVTT\n\n", "e.vtt", "vtt", FIXED_NOW);
    expect(doc.segments).toHaveLength(0);
    expect(doc.avertissements.join(" ")).toContain("sans texte");
  });
  test("format detection by name and header", () => {
    expect(transcriptFormatOf("a.vtt", "")).toBe("vtt");
    expect(transcriptFormatOf("a.txt", "WEBVTT\n")).toBe("vtt");
    expect(transcriptFormatOf("a.srt", "")).toBe("srt");
    expect(transcriptFormatOf("a.json", "")).toBe("json");
    expect(transcriptFormatOf("a.txt", "x")).toBeUndefined();
  });
});
