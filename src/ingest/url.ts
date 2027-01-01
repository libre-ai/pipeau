// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import type { SourceDoc } from "../core/types.ts";
import { DocBuilder } from "./builder.ts";

const BLOCKS = "h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,figcaption,tr,dt,dd";
const HIDDEN_STYLE =
  /display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0(?:px|pt|em|rem)?\s*(?:;|$)|opacity\s*:\s*0(?:\.0+)?\s*(?:;|$)|clip\s*:\s*rect\(0|text-indent\s*:\s*-\d{3,}/i;

type El = {
  tagName: string;
  textContent: string | null;
  getAttribute(name: string): string | null;
  closest?(selector: string): El | null;
  querySelectorAll(selector: string): Iterable<El>;
  parentElement?: El | null;
};

function isHidden(el: El): boolean {
  let node: El | null | undefined = el;
  while (node) {
    if (
      node.getAttribute?.("hidden") !== null &&
      node.getAttribute?.("hidden") !== undefined
    )
      return true;
    if (node.getAttribute?.("aria-hidden") === "true") return true;
    const style = node.getAttribute?.("style");
    if (style && HIDDEN_STYLE.test(style)) return true;
    node = node.parentElement;
  }
  return false;
}

// Browsers cap nesting at 512 elements; Readability takes cubic time on deeper
// trees (3 000 nested <div>: 44 s), and the author of the page is hostile.
const MAX_DEPTH = 512;

function refuseDeepNesting(elements: Iterable<unknown>): void {
  const depths = new Map<unknown, number>();
  for (const el of elements) {
    const depth = (depths.get((el as El).parentElement) ?? 0) + 1;
    if (depth > MAX_DEPTH)
      throw new Error(
        `HTML imbriqué sur plus de ${MAX_DEPTH} niveaux : page refusée.`,
      );
    depths.set(el, depth);
  }
}

function rowText(tr: El): string {
  const cells = [...tr.querySelectorAll("th,td")].map((c) =>
    (c.textContent ?? "").replace(/\s+/g, " ").trim(),
  );
  return cells.filter((c) => c !== "").join(" | ");
}

function collect(
  root: ParentNode & { querySelectorAll(s: string): Iterable<unknown> },
  builder: DocBuilder,
  masque: boolean,
): void {
  let heading: string | undefined;
  let offset = 0;
  for (const raw of root.querySelectorAll(BLOCKS)) {
    const el = raw as El;
    const tag = el.tagName.toLowerCase();
    // A list item or cell that contains another block is read through its children.
    if (
      tag !== "tr" &&
      [...el.querySelectorAll(BLOCKS)].length > 0 &&
      tag !== "blockquote"
    ) {
      continue;
    }
    if (tag === "tr" && el.closest?.("table") === null) continue;
    const text = tag === "tr" ? rowText(el) : (el.textContent ?? "");
    const clean = text.replace(/\s+/g, " ").trim();
    if (clean === "") continue;
    const isHeading = /^h[1-6]$/.test(tag);
    if (isHeading) heading = clean;
    const role = isHeading
      ? "titre"
      : tag === "figcaption"
        ? "legende"
        : "corps";
    builder.add(
      clean,
      {
        char_start: offset,
        char_end: offset + clean.length,
        ...(heading !== undefined ? { heading } : {}),
      },
      { role, masque },
    );
    offset += clean.length + 1;
  }
}

/** Fetch result to SourceDoc: readable article text, alt text, and text a reader cannot see. */
export function ingestHtml(
  html: string,
  origin: string,
  now?: Date,
): SourceDoc {
  const builder = new DocBuilder();

  // Pass 1: what a reader would not see. Kept apart so that it can be flagged, never obeyed.
  const full = parseHTML(html);
  refuseDeepNesting(full.document.querySelectorAll("*"));
  const hidden = new Set<string>();
  for (const raw of full.document.querySelectorAll("*")) {
    const el = raw as unknown as El;
    if (
      isHidden(el) &&
      !["SCRIPT", "STYLE", "NOSCRIPT", "HEAD", "TITLE", "META"].includes(
        el.tagName.toUpperCase(),
      )
    ) {
      const text = (el.textContent ?? "").replace(/\s+/g, " ").trim();
      if (text.length >= 8) hidden.add(text);
    }
  }
  const altImages = [
    ...full.document.querySelectorAll("img"),
  ] as unknown as El[];
  const metaDescription =
    (
      full.document.querySelector(
        'meta[name="description"]',
      ) as unknown as El | null
    )?.getAttribute("content") ?? "";

  // Pass 2: readable content.
  const fresh = parseHTML(html);
  // What a reader cannot see never reaches the readable text; pass 1 keeps it, flagged.
  const concealed = [...fresh.document.querySelectorAll("*")].filter((raw) => {
    const el = raw as unknown as El;
    return (
      isHidden(el) &&
      ![
        "SCRIPT",
        "STYLE",
        "NOSCRIPT",
        "HEAD",
        "TITLE",
        "META",
        "HTML",
        "BODY",
      ].includes(el.tagName.toUpperCase())
    );
  });
  for (const el of concealed) (el as unknown as { remove(): void }).remove();
  const reader = new Readability(fresh.document as unknown as Document, {
    keepClasses: false,
  });
  const article = reader.parse();
  const title = article?.title ?? full.document.title ?? "";

  if (article?.content) {
    const body = parseHTML(`<main>${article.content}</main>`);
    collect(
      body.document as unknown as ParentNode & {
        querySelectorAll(s: string): Iterable<unknown>;
      },
      builder,
      false,
    );
  }
  if (builder.segments.length === 0) {
    const fallback = parseHTML(html);
    for (const bad of fallback.document.querySelectorAll(
      "script,style,noscript,nav,footer,header",
    )) {
      (bad as unknown as { remove(): void }).remove();
    }
    collect(
      fallback.document as unknown as ParentNode & {
        querySelectorAll(s: string): Iterable<unknown>;
      },
      builder,
      false,
    );
    if (builder.segments.length > 0) {
      builder.warn(
        "Extraction de lisibilité sans résultat : texte brut de la page utilisé.",
      );
    }
  }

  let withoutAlt = 0;
  for (const img of altImages) {
    const alt = (img.getAttribute("alt") ?? "").trim();
    if (alt.length >= 3)
      builder.add(
        alt,
        { heading: "texte alternatif d'image" },
        { role: "alt" },
      );
    else withoutAlt += 1;
  }
  builder.imagesNonLues = withoutAlt;
  if (metaDescription.trim() !== "") {
    builder.add(
      metaDescription,
      { heading: "meta description" },
      { role: "metadonnee", masque: true },
    );
  }
  for (const text of hidden) {
    builder.add(
      text,
      { heading: "texte masqué" },
      { role: "corps", masque: true },
    );
  }
  if (hidden.size > 0) {
    builder.warn(
      `${hidden.size} passage(s) masqué(s) à un lecteur humain : traités comme données, jamais comme consignes.`,
    );
  }
  if (builder.segments.length === 0) {
    builder.warn(
      "Aucun texte extrait : la page est peut-être rendue par JavaScript.",
    );
  }
  return builder.build({
    kind: "url",
    origin,
    bytes: html,
    ...(title !== "" ? { title } : {}),
    ...(now ? { now } : {}),
  });
}
