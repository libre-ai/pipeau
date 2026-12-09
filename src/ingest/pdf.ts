// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { extractText, getDocumentProxy, getMeta } from "unpdf";
import type { SourceDoc } from "../core/types.ts";
import { chunkText, DocBuilder } from "./builder.ts";

/** PDF with a text layer: one set of segments per page, plus the document information dictionary. */
export async function ingestPdf(
  bytes: Uint8Array,
  origin: string,
  now?: Date,
): Promise<SourceDoc> {
  const builder = new DocBuilder();
  // pdf.js transfers the buffer, so keep a copy for the digest.
  const copy = new Uint8Array(bytes);
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const { text } = await extractText(pdf, { mergePages: false });
  let empty = 0;
  for (const [index, pageText] of text.entries()) {
    const page = index + 1;
    const normalized = pageText
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    if (normalized === "") {
      empty += 1;
      continue;
    }
    for (const chunk of chunkText(normalized)) {
      builder.add(chunk.text, {
        page,
        char_start: chunk.start,
        char_end: chunk.end,
      });
    }
  }
  if (empty > 0) {
    builder.warn(
      `${empty} page(s) sans couche texte (scan ou image) : non lues, OCR hors périmètre.`,
    );
    builder.imagesNonLues = empty;
  }

  let title: string | undefined;
  try {
    const meta = await getMeta(pdf);
    const info = (meta.info ?? {}) as unknown as Record<string, unknown>;
    if (typeof info.Title === "string" && info.Title.trim() !== "")
      title = info.Title.trim();
    for (const key of ["Title", "Subject", "Keywords", "Author"]) {
      const value = info[key];
      if (typeof value === "string" && value.trim().length >= 8) {
        builder.add(
          `${key} : ${value}`,
          { heading: "métadonnées PDF" },
          { role: "metadonnee", masque: true },
        );
      }
    }
  } catch {
    builder.warn("Métadonnées PDF illisibles.");
  }
  return builder.build({
    kind: "pdf",
    origin,
    bytes: copy,
    ...(title !== undefined ? { title } : {}),
    ...(now ? { now } : {}),
  });
}
