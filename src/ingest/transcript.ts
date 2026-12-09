// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import type { SourceDoc } from "../core/types.ts";
import { DocBuilder } from "./builder.ts";

export interface Cue {
  start: number;
  end: number;
  text: string;
}

const TIME = /(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/;

function toSeconds(match: RegExpExecArray): number {
  const [, h, m, s, ms] = match;
  return (
    Number(h ?? 0) * 3600 +
    Number(m ?? 0) * 60 +
    Number(s ?? 0) +
    Number((ms ?? "0").padEnd(3, "0")) / 1000
  );
}

function stripMarkup(text: string): string {
  return text
    .replace(/<\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3}>/g, "")
    .replace(/<\/?[a-zA-Z][^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

/** WebVTT and SubRip share a cue layout: optional id, timing line, text lines. */
export function parseCues(raw: string): Cue[] {
  const lines = raw.replace(/^﻿/, "").replace(/\r\n?/g, "\n").split("\n");
  const cues: Cue[] = [];
  const timing = /^(\S+)\s+-->\s+(\S+)/;
  let i = 0;
  while (i < lines.length) {
    const t = timing.exec(lines[i] ?? "");
    if (!t) {
      i += 1;
      continue;
    }
    const a = TIME.exec(t[1] ?? "");
    const b = TIME.exec(t[2] ?? "");
    i += 1;
    const body: string[] = [];
    while (i < lines.length && (lines[i] ?? "").trim() !== "") {
      body.push(stripMarkup(lines[i] ?? "").trim());
      i += 1;
    }
    if (a && b) {
      const text = body.filter((l) => l !== "").join(" ");
      if (text !== "")
        cues.push({ start: toSeconds(a), end: toSeconds(b), text });
    }
  }
  return cues;
}

/** Whisper, a plain list of cues, or YouTube json3 captions. */
export function parseJsonCues(raw: string): Cue[] {
  const data: unknown = JSON.parse(raw);
  const out: Cue[] = [];
  const push = (start: unknown, end: unknown, text: unknown): void => {
    if (typeof text !== "string" || typeof start !== "number") return;
    const t = text.replace(/\s+/g, " ").trim();
    if (t === "") return;
    out.push({ start, end: typeof end === "number" ? end : start, text: t });
  };
  const list = Array.isArray(data)
    ? data
    : ((data as { segments?: unknown; events?: unknown }).segments ??
      (data as { events?: unknown }).events);
  if (!Array.isArray(list))
    throw new Error("JSON transcript: no cue list found");
  for (const item of list as Record<string, unknown>[]) {
    if ("tStartMs" in item) {
      const segs = Array.isArray(item.segs)
        ? (item.segs as { utf8?: string }[])
        : [];
      const text = segs.map((s) => s.utf8 ?? "").join("");
      const start = Number(item.tStartMs) / 1000;
      push(start, start + Number(item.dDurationMs ?? 0) / 1000, text);
    } else {
      push(item.start, item.end, item.text);
    }
  }
  return out;
}

/** Plain text with optional `[mm:ss]` or `hh:mm:ss` line prefixes. */
export function parseTimedText(raw: string): Cue[] | undefined {
  const prefix = /^\s*\[?((?:\d+:)?\d{1,2}:\d{2})\]?\s+(.*\S)\s*$/;
  const cues: Cue[] = [];
  for (const line of raw.replace(/\r\n?/g, "\n").split("\n")) {
    const m = prefix.exec(line);
    if (!m) continue;
    const parts = (m[1] ?? "").split(":").map(Number);
    const seconds =
      parts.length === 3
        ? (parts[0] ?? 0) * 3600 + (parts[1] ?? 0) * 60 + (parts[2] ?? 0)
        : (parts[0] ?? 0) * 60 + (parts[1] ?? 0);
    cues.push({ start: seconds, end: seconds, text: m[2] ?? "" });
  }
  return cues.length >= 3 ? cues : undefined;
}

/** Rolling captions repeat the previous line: keep only the new words. */
export function dedupeRolling(cues: Cue[]): Cue[] {
  const out: Cue[] = [];
  let last = "";
  for (const cue of cues) {
    let text = cue.text;
    if (last !== "" && text.startsWith(last))
      text = text.slice(last.length).trim();
    else if (last !== "" && last.endsWith(text)) text = "";
    last = cue.text;
    if (text !== "") out.push({ ...cue, text });
  }
  return out;
}

const GROUP_CHARS = 380;
const MAX_GAP_SECONDS = 6;
const MAX_GROUP_SECONDS = 45;

function group(cues: Cue[]): Cue[] {
  const out: Cue[] = [];
  let current: Cue | undefined;
  for (const cue of cues) {
    const adjacent =
      current !== undefined &&
      cue.start - current.end <= MAX_GAP_SECONDS &&
      cue.end - current.start <= MAX_GROUP_SECONDS;
    if (
      current &&
      adjacent &&
      current.text.length + cue.text.length + 1 <= GROUP_CHARS
    ) {
      current.text += ` ${cue.text}`;
      current.end = Math.max(current.end, cue.end);
    } else {
      if (current) out.push(current);
      current = { ...cue };
    }
  }
  if (current) out.push(current);
  return out;
}

export type TranscriptFormat = "vtt" | "srt" | "json" | "txt";

export function ingestTranscript(
  raw: string,
  origin: string,
  format: TranscriptFormat,
  now?: Date,
): SourceDoc {
  const builder = new DocBuilder();
  let cues: Cue[] | undefined;
  if (format === "json") cues = parseJsonCues(raw);
  else if (format === "vtt" || format === "srt") cues = parseCues(raw);
  else cues = parseTimedText(raw);

  if (cues) {
    for (const cue of group(dedupeRolling(cues))) {
      builder.add(cue.text, { t_start: cue.start, t_end: cue.end });
    }
    if (builder.segments.length === 0)
      builder.warn("Transcript sans texte exploitable.");
  } else {
    builder.warn(
      "Transcript sans horodatage : emplacements par décalage de caractères.",
    );
    let offset = 0;
    for (const line of raw.replace(/\r\n?/g, "\n").split(/\n{2,}/)) {
      builder.add(line, { char_start: offset, char_end: offset + line.length });
      offset += line.length + 2;
    }
  }
  return builder.build({
    kind: "transcript",
    origin,
    bytes: raw,
    ...(now ? { now } : {}),
  });
}

export function transcriptFormatOf(
  name: string,
  head: string,
): TranscriptFormat | undefined {
  const lower = name.toLowerCase();
  if (lower.endsWith(".vtt") || head.trimStart().startsWith("WEBVTT"))
    return "vtt";
  if (lower.endsWith(".srt")) return "srt";
  if (lower.endsWith(".json")) return "json";
  return undefined;
}
