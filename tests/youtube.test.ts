// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import {
  ingestYoutube,
  isYoutubeUrl,
  TranscriptUnavailable,
  type YtRunner,
} from "../src/ingest/youtube.ts";

const VTT = "WEBVTT\n\n00:00:01.000 --> 00:00:04.000\nBonjour à tous\n";

/** Fake yt-dlp: writes the given subtitle files next to the `-o` template. */
function fake(
  files: Record<string, string>,
  status = 0,
): { run: YtRunner; calls: string[][] } {
  const calls: string[][] = [];
  const run: YtRunner = (_bin, args) => {
    calls.push(args);
    const template = args[args.indexOf("-o") + 1] as string;
    const base = template.replace("%(id)s", "vid");
    for (const [suffix, body] of Object.entries(files))
      writeFileSync(`${base}${suffix}`, body);
    return {
      status,
      stderr: "ERROR: nothing",
      error: undefined,
    };
  };
  return { run, calls };
}

describe("isYoutubeUrl", () => {
  test("recognises the usual hosts only", () => {
    expect(isYoutubeUrl("https://www.youtube.com/watch?v=a")).toBe(true);
    expect(isYoutubeUrl("https://youtu.be/a")).toBe(true);
    expect(isYoutubeUrl("https://m.youtube.com/watch?v=a")).toBe(true);
    expect(isYoutubeUrl("https://music.youtube.com/watch?v=a")).toBe(true);
    expect(isYoutubeUrl("https://youtube.com.evil.test/x")).toBe(false);
    expect(isYoutubeUrl("not a url")).toBe(false);
  });
});

describe("ingestYoutube", () => {
  test("manual captions: no warning, never a shell, no media download", () => {
    const f = fake({ ".fr.vtt": VTT });
    const doc = ingestYoutube("https://youtu.be/a", { runner: f.run });
    expect(doc.kind).toBe("transcript");
    expect(doc.origin).toBe("https://youtu.be/a");
    expect(doc.avertissements.some((w) => w.includes("automatiques"))).toBe(
      false,
    );
    expect(f.calls[0]).toContain("--skip-download");
    expect(f.calls[0]?.at(-1)).toBe("https://youtu.be/a");
  });
  test("automatic captions carry a warning", () => {
    const f = fake({ ".fr-auto.vtt": VTT });
    const doc = ingestYoutube("https://youtu.be/a", {
      runner: f.run,
      langs: "fr",
    });
    expect(doc.avertissements.join(" ")).toContain("automatiques");
    expect(f.calls[0]).toContain("fr");
  });
  test("missing yt-dlp and missing captions explain how to supply a file", () => {
    const missing: YtRunner = () => ({
      error: new Error("ENOENT"),
      status: null,
      stderr: "",
    });
    expect(() =>
      ingestYoutube("https://youtu.be/a", { runner: missing }),
    ).toThrow(TranscriptUnavailable);
    expect(() =>
      ingestYoutube("https://youtu.be/a", { runner: missing }),
    ).toThrow("--origin");
    expect(() =>
      ingestYoutube("https://youtu.be/a", { runner: fake({}, 1).run }),
    ).toThrow("Aucun sous-titre");
  });
});
