// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { getDocumentProxy, getMeta } from "unpdf";
import type { SourceDoc } from "../core/types.ts";
import { chunkText, DocBuilder, NOTE } from "./builder.ts";

interface Item {
  str: string;
  height: number;
  width: number;
  /** [a, b, c, d, x, y] */
  transform: number[];
  hasEOL: boolean;
}

/**
 * Whether `item` is set as a footnote mark after `prev`: a number, smaller, raised, stuck to
 * a word. The characters alone cannot tell « euros18 » from « Covid19 »; the layout does.
 * A raised number after a figure or a short unit (10⁶, m²) is an exponent and stays content.
 */
function isFootnoteMark(item: Item, prev: Item, textBefore: string): boolean {
  if (!/^\d{1,3}(?:,\d{1,3})*$/.test(item.str.trim())) return false;
  const size = prev.height;
  const rise = (item.transform[5] ?? 0) - (prev.transform[5] ?? 0);
  const gap = (item.transform[4] ?? 0) - (prev.transform[4] ?? 0) - prev.width;
  return (
    item.height < 0.8 * size &&
    rise > 0.15 * size &&
    rise < 0.9 * size &&
    gap > -0.2 * size &&
    gap < 0.5 * size &&
    /\p{L}{3}[.,;:!?)\]»”"’']?$/u.test(textBefore.normalize("NFC"))
  );
}

/** The text layer of a page, one line break per end of line, footnote marks wrapped. */
function pageText(items: Item[]): string {
  let text = "";
  let prev: Item | undefined;
  for (const item of items) {
    const str = item.str.replaceAll(NOTE, "");
    const note = prev !== undefined && isFootnoteMark(item, prev, text);
    text += note ? `${NOTE}${str}${NOTE}` : str;
    if (item.hasEOL) {
      text += "\n";
      prev = undefined;
    } else if (str.trim() !== "" && !note) prev = item;
  }
  return text;
}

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
  let empty = 0;
  for (let page = 1; page <= pdf.numPages; page++) {
    const content = await (await pdf.getPage(page)).getTextContent();
    const marked = pageText(
      content.items.filter((i) => "str" in i) as unknown as Item[],
    )
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    // Chunk the text without its marks, then put each chunk's marks back.
    const marks: number[] = [];
    let normalized = "";
    for (const [i, part] of marked.split(NOTE).entries()) {
      if (i > 0) marks.push(normalized.length);
      normalized += part;
    }
    if (normalized === "") {
      empty += 1;
      continue;
    }
    for (const chunk of chunkText(normalized)) {
      let text = "";
      let from = chunk.start;
      for (const at of marks) {
        if (at < chunk.start || at > chunk.end) continue;
        text += normalized.slice(from, at) + NOTE;
        from = at;
      }
      text += normalized.slice(from, chunk.end);
      builder.add(
        text,
        { page, char_start: chunk.start, char_end: chunk.end },
        { appels: true },
      );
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
