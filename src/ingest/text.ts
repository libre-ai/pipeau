// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import type { SourceDoc } from "../core/types.ts";
import { chunkText, DocBuilder } from "./builder.ts";

/** Plain text and Markdown. Headings become titles and give a locator to what follows. */
export function ingestText(
  raw: string,
  origin: string,
  kind: "text" | "markdown",
  now?: Date,
): SourceDoc {
  const text = raw.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const builder = new DocBuilder();
  let heading: string | undefined;
  let title: string | undefined;
  const lines = text.split("\n");
  let offset = 0;
  let buffer: { text: string; start: number }[] = [];

  const flush = (): void => {
    if (buffer.length === 0) return;
    const start = buffer[0]?.start ?? 0;
    const body = buffer.map((b) => b.text).join("\n");
    for (const chunk of chunkText(body)) {
      builder.add(chunk.text, {
        char_start: start + chunk.start,
        char_end: start + chunk.end,
        ...(heading !== undefined ? { heading } : {}),
      });
    }
    buffer = [];
  };

  for (const line of lines) {
    const h =
      kind === "markdown" ? /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line) : null;
    if (h) {
      flush();
      heading = h[2] ?? "";
      if (title === undefined && h[1]?.length === 1) title = heading;
      builder.add(
        heading,
        { char_start: offset, char_end: offset + line.length, heading },
        { role: "titre" },
      );
    } else if (line.trim() === "") {
      flush();
    } else {
      buffer.push({ text: line, start: offset });
    }
    offset += line.length + 1;
  }
  flush();
  return builder.build({
    kind,
    origin,
    bytes: raw,
    ...(title !== undefined ? { title } : {}),
    ...(now ? { now } : {}),
  });
}
