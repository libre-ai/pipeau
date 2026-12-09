// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import type { SourceDoc } from "../core/types.ts";
import { ingestDocx } from "./docx.ts";
import { type SafeFetchOptions, safeFetch } from "./net.ts";
import { ingestPdf } from "./pdf.ts";
import { ingestPptx } from "./pptx.ts";
import { ingestText } from "./text.ts";
import { ingestTranscript, transcriptFormatOf } from "./transcript.ts";
import { ingestHtml } from "./url.ts";
import { ingestYoutube, isYoutubeUrl } from "./youtube.ts";

export interface IngestOptions {
  net?: SafeFetchOptions;
  now?: Date;
  /** Address to record as the origin of a local file, for example the video URL of a transcript. */
  origin?: string;
  /** Force the kind instead of guessing it from the name or content type. */
  as?: "pdf" | "pptx" | "docx" | "transcript" | "markdown" | "text" | "html";
}

const HTTP = /^https?:\/\//i;

function decode(bytes: Uint8Array): string {
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

function isZipOf(bytes: Uint8Array): boolean {
  return bytes[0] === 0x50 && bytes[1] === 0x4b;
}

/** Turn a path or URL into a SourceDoc. */
export async function ingest(
  source: string,
  options: IngestOptions = {},
): Promise<SourceDoc> {
  const doc = await ingestRaw(source, options);
  if (options.origin !== undefined) doc.origin = options.origin;
  return doc;
}

async function ingestRaw(
  source: string,
  options: IngestOptions = {},
): Promise<SourceDoc> {
  if (HTTP.test(source)) {
    if (isYoutubeUrl(source))
      return ingestYoutube(source, options.now ? { now: options.now } : {});
    const fetched = await safeFetch(source, options.net);
    if (fetched.status >= 400) {
      throw new Error(`HTTP ${fetched.status} pour ${source}`);
    }
    const type = fetched.contentType.toLowerCase();
    const origin = fetched.finalUrl;
    if (
      options.as === "pdf" ||
      type.includes("application/pdf") ||
      origin.toLowerCase().endsWith(".pdf")
    ) {
      return ingestPdf(fetched.bytes, origin, options.now);
    }
    if (type.includes("text/vtt") || origin.toLowerCase().endsWith(".vtt")) {
      return ingestTranscript(
        decode(fetched.bytes),
        origin,
        "vtt",
        options.now,
      );
    }
    if (type.startsWith("text/plain") || options.as === "text") {
      return ingestText(decode(fetched.bytes), origin, "text", options.now);
    }
    if (type.includes("markdown") || options.as === "markdown") {
      return ingestText(decode(fetched.bytes), origin, "markdown", options.now);
    }
    return ingestHtml(decode(fetched.bytes), origin, options.now);
  }

  const bytes = new Uint8Array(await readFile(source));
  const ext = extname(source).toLowerCase();
  const kind =
    options.as ??
    (ext === ".pdf"
      ? "pdf"
      : ext === ".pptx"
        ? "pptx"
        : ext === ".docx"
          ? "docx"
          : ext === ".md" || ext === ".markdown"
            ? "markdown"
            : ext === ".html" || ext === ".htm"
              ? "html"
              : transcriptFormatOf(source, decode(bytes.slice(0, 64))) !==
                  undefined
                ? "transcript"
                : "text");
  if (kind === "pdf") return ingestPdf(bytes, source, options.now);
  if (kind === "pptx" || kind === "docx") {
    if (!isZipOf(bytes))
      throw new Error(`${source} n'est pas une archive OOXML.`);
    return kind === "pptx"
      ? ingestPptx(bytes, source, options.now)
      : ingestDocx(bytes, source, options.now);
  }
  const text = decode(bytes);
  if (kind === "html") return ingestHtml(text, source, options.now);
  if (kind === "transcript") {
    const format = transcriptFormatOf(source, text.slice(0, 64)) ?? "txt";
    return ingestTranscript(text, source, format, options.now);
  }
  if (kind === "markdown")
    return ingestText(text, source, "markdown", options.now);
  if (ext === ".txt" || kind === "text") {
    // A timed text file is a transcript even without a subtitle extension.
    const timed =
      /^\s*\[?\d{1,2}:\d{2}/m.test(text) &&
      text
        .split("\n")
        .filter((l) => /^\s*\[?(?:\d+:)?\d{1,2}:\d{2}\]?\s+\S/.test(l))
        .length >= 3;
    if (timed) return ingestTranscript(text, source, "txt", options.now);
  }
  return ingestText(text, source, "text", options.now);
}
