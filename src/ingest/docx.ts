// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import type { SourceDoc } from "../core/types.ts";
import { DocBuilder } from "./builder.ts";
import {
  attrsOf,
  childrenOf,
  findAll,
  findFirst,
  kid,
  kids,
  openPackage,
  parseXml,
  tagOf,
  textOf,
  type XNode,
} from "./ooxml.ts";

interface Para {
  text: string;
  hidden: boolean;
  deleted: string;
  style: string;
}

function runText(run: XNode): {
  text: string;
  hidden: boolean;
  deleted: string;
} {
  const rPr = kid(run, "w:rPr");
  const hidden = rPr ? kid(rPr, "w:vanish") !== undefined : false;
  let text = "";
  let deleted = "";
  for (const c of childrenOf(run)) {
    const tag = tagOf(c);
    if (tag === "w:t") text += textOf(childrenOf(c));
    else if (tag === "w:delText") deleted += textOf(childrenOf(c));
    else if (tag === "w:tab") text += " ";
    else if (tag === "w:br") text += " ";
  }
  return { text, hidden, deleted };
}

function paragraph(p: XNode): Para {
  let text = "";
  let deleted = "";
  let visibleRuns = 0;
  let hiddenRuns = 0;
  const walk = (nodes: XNode[]): void => {
    for (const n of nodes) {
      const tag = tagOf(n);
      if (tag === "w:r") {
        const r = runText(n);
        if (r.text !== "") {
          text += r.text;
          if (r.hidden) hiddenRuns += 1;
          else visibleRuns += 1;
        }
        deleted += r.deleted;
      } else if (
        tag === "w:ins" ||
        tag === "w:del" ||
        tag === "w:hyperlink" ||
        tag === "w:smartTag" ||
        tag === "w:sdt" ||
        tag === "w:sdtContent"
      ) {
        walk(childrenOf(n));
      }
    }
  };
  walk(childrenOf(p));
  const pPr = kid(p, "w:pPr");
  const styleNode = pPr ? kid(pPr, "w:pStyle") : undefined;
  const style = styleNode ? (attrsOf(styleNode)["w:val"] ?? "") : "";
  return { text, hidden: hiddenRuns > 0 && visibleRuns === 0, deleted, style };
}

function isHeading(style: string): boolean {
  return /^(heading|titre|title)/i.test(style);
}

export function ingestDocx(
  bytes: Uint8Array,
  origin: string,
  now?: Date,
): SourceDoc {
  const pkg = openPackage(bytes);
  const builder = new DocBuilder();
  const main = pkg.text("word/document.xml");
  if (main === undefined)
    throw new Error("word/document.xml introuvable : ce n'est pas un DOCX.");
  const body = findFirst(parseXml(main), "w:body");
  let heading: string | undefined;
  let title: string | undefined;
  let offset = 0;

  const emit = (para: Para, extra?: { heading?: string }): void => {
    if (para.text.trim() !== "") {
      const head = isHeading(para.style);
      if (head) {
        heading = para.text.trim();
        title ??= heading;
      }
      const clean = para.text.trim();
      const where = extra?.heading ?? heading;
      builder.add(
        clean,
        {
          char_start: offset,
          char_end: offset + clean.length,
          ...(where !== undefined ? { heading: where } : {}),
        },
        { role: head ? "titre" : "corps", masque: para.hidden },
      );
      offset += clean.length + 1;
    }
    if (para.deleted.trim() !== "") {
      builder.add(
        para.deleted,
        { heading: "révision supprimée" },
        { role: "commentaire", masque: true },
      );
    }
  };

  if (body) {
    for (const node of childrenOf(body)) {
      const tag = tagOf(node);
      if (tag === "w:p") emit(paragraph(node));
      else if (tag === "w:tbl") {
        for (const tr of findAll(childrenOf(node), "w:tr")) {
          const cells = kids(tr, "w:tc").map((tc) =>
            kids(tc, "w:p")
              .map((p) => paragraph(p).text.trim())
              .filter((t) => t !== "")
              .join(" "),
          );
          const row = cells.filter((c) => c !== "").join(" | ");
          if (row !== "") builder.add(row, { heading: heading ?? "tableau" });
        }
      }
    }
    for (const doc of findAll(childrenOf(body), "wp:docPr")) {
      const a = attrsOf(doc);
      if (a.descr && a.descr.trim().length >= 3)
        builder.add(a.descr, { heading: "image" }, { role: "alt" });
      else builder.imagesNonLues += 1;
    }
  }

  for (const [part, label] of [
    ["word/footnotes.xml", "note de bas de page"],
    ["word/endnotes.xml", "note de fin"],
  ] as const) {
    const xml = pkg.text(part);
    if (xml === undefined) continue;
    for (const note of findAll(
      parseXml(xml),
      label === "note de fin" ? "w:endnote" : "w:footnote",
    )) {
      const id = attrsOf(note)["w:id"];
      if (id === "-1" || id === "0") continue;
      const text = kids(note, "w:p")
        .map((p) => paragraph(p).text.trim())
        .join(" ")
        .trim();
      builder.add(text, { heading: label }, { role: "reference" });
    }
  }
  const comments = pkg.text("word/comments.xml");
  if (comments !== undefined) {
    for (const c of findAll(parseXml(comments), "w:comment")) {
      const author = attrsOf(c)["w:author"] ?? "?";
      const text = kids(c, "w:p")
        .map((p) => paragraph(p).text.trim())
        .join(" ")
        .trim();
      builder.add(
        text,
        { heading: `commentaire de ${author}` },
        { role: "commentaire" },
      );
    }
  }
  const core = pkg.text("docProps/core.xml");
  if (core !== undefined) {
    const t = findFirst(parseXml(core), "dc:title");
    const value = t ? textOf(childrenOf(t)).trim() : "";
    if (value !== "") title ??= value;
  }
  if (builder.imagesNonLues > 0) {
    builder.warn(
      `${builder.imagesNonLues} image(s) sans texte alternatif, non lue(s).`,
    );
  }
  return builder.build({
    kind: "docx",
    origin,
    bytes,
    ...(title !== undefined ? { title } : {}),
    ...(now ? { now } : {}),
  });
}
