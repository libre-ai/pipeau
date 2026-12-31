// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SourceDoc } from "../core/types.ts";
import { ingestTranscript } from "./transcript.ts";

export function isYoutubeUrl(raw: string): boolean {
  try {
    const host = new URL(raw).hostname
      .replace(/^www\./, "")
      .replace(/^m\./, "");
    return (
      host === "youtube.com" ||
      host === "youtu.be" ||
      host === "music.youtube.com"
    );
  } catch {
    return false;
  }
}

/** Runs yt-dlp; replaced in tests. */
export type YtRunner = (
  bin: string,
  args: string[],
) => {
  error?: Error | undefined;
  status: number | null;
  stderr: string;
};

const defaultRunner: YtRunner = (bin, args) => {
  const r = spawnSync(bin, args, {
    encoding: "utf8",
    timeout: 90_000,
    shell: false,
  });
  return { error: r.error, status: r.status, stderr: r.stderr ?? "" };
};

export class TranscriptUnavailable extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TranscriptUnavailable";
  }
}

/**
 * Captions of a YouTube video through yt-dlp, which the person installs and trusts.
 * No media is downloaded. Without yt-dlp, the transcript has to be supplied as a file.
 */
export function ingestYoutube(
  url: string,
  options: {
    langs?: string;
    now?: Date;
    bin?: string;
    runner?: YtRunner;
  } = {},
): SourceDoc {
  const bin = options.bin ?? "yt-dlp";
  const dir = mkdtempSync(join(tmpdir(), "pipeau-yt-"));
  try {
    const args = [
      "--skip-download",
      "--write-subs",
      "--write-auto-subs",
      "--sub-langs",
      options.langs ?? "fr.*,en.*",
      "--sub-format",
      "vtt",
      "--no-playlist",
      "--no-warnings",
      "-o",
      join(dir, "%(id)s"),
      url,
    ];
    const run = (options.runner ?? defaultRunner)(bin, args);
    if (run.error) {
      throw new TranscriptUnavailable(
        `yt-dlp est introuvable (${run.error.message}). Installez-le, ou fournissez le transcript en fichier .vtt, .srt ou .txt et passez-le avec --origin ${url}.`,
      );
    }
    const vtt = readdirSync(dir).filter((f) => f.endsWith(".vtt"));
    const manual = vtt.find((f) => !/auto/i.test(f)) ?? vtt[0];
    if (run.status !== 0 || manual === undefined) {
      throw new TranscriptUnavailable(
        `Aucun sous-titre récupéré pour ${url}. Fournissez le transcript en fichier et passez-le avec --origin ${url}. ${(run.stderr ?? "").trim().split("\n").slice(-1)[0] ?? ""}`.trim(),
      );
    }
    const raw = readFileSync(join(dir, manual), "utf8");
    const doc = ingestTranscript(raw, url, "vtt", options.now);
    if (
      /\.[a-z]{2}(?:-[A-Za-z]+)?\.vtt$/.test(manual) &&
      vtt.length > 0 &&
      !/auto/i.test(manual)
    ) {
      return doc;
    }
    doc.avertissements.push(
      "Sous-titres automatiques : des erreurs de reconnaissance sont possibles ; une citation doit les reprendre tels quels ; --tolerance asr montre le passage le plus proche.",
    );
    return doc;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
