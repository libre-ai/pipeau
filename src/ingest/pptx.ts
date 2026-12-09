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
  type Package,
  parseRels,
  parseXml,
  relsPathOf,
  resolveTarget,
  tagOf,
  textOf,
  type XNode,
} from "./ooxml.ts";

const TINY_PT_HUNDREDTHS = 400;

const CHART_KINDS: Record<string, string> = {
  "c:barChart": "barres",
  "c:bar3DChart": "barres",
  "c:lineChart": "lignes",
  "c:line3DChart": "lignes",
  "c:pieChart": "secteurs",
  "c:pie3DChart": "secteurs",
  "c:doughnutChart": "anneau",
  "c:areaChart": "aires",
  "c:area3DChart": "aires",
  "c:scatterChart": "nuage",
  "c:radarChart": "radar",
  "c:bubbleChart": "bulles",
};

/** Format of a chart segment; `scan/charts.ts` parses it back. */
export function chartText(input: {
  title: string;
  kind: string;
  horizontal: boolean;
  series: { name: string; points: { label: string; value: string }[] }[];
  axisMin?: string;
  axisMax?: string;
}): string {
  const kind =
    input.kind === "barres"
      ? input.horizontal
        ? "barres horizontales"
        : "colonnes"
      : input.kind;
  const parts = [`Graphique « ${input.title || "sans titre"} » (${kind}).`];
  for (const s of input.series) {
    const pts = s.points.map((p) => `${p.label} = ${p.value}`).join(" ; ");
    parts.push(`Série « ${s.name || "sans nom"} » : ${pts}.`);
  }
  const axis: string[] = [];
  if (input.axisMin !== undefined) axis.push(`minimum ${input.axisMin}`);
  if (input.axisMax !== undefined) axis.push(`maximum ${input.axisMax}`);
  if (axis.length > 0) parts.push(`Axe des valeurs : ${axis.join(", ")}.`);
  return parts.join(" ");
}

function paragraphText(p: XNode): { text: string; tiny: boolean } {
  let text = "";
  let runs = 0;
  let tinyRuns = 0;
  for (const c of childrenOf(p)) {
    const tag = tagOf(c);
    if (tag === "a:r" || tag === "a:fld") {
      const t = kid(c, "a:t");
      const value = t ? textOf(childrenOf(t)) : "";
      if (value !== "") {
        runs += 1;
        const rPr = kid(c, "a:rPr");
        const sz = Number(rPr ? (attrsOf(rPr).sz ?? "0") : "0");
        if (sz > 0 && sz <= TINY_PT_HUNDREDTHS) tinyRuns += 1;
      }
      text += value;
    } else if (tag === "a:br") {
      text += " ";
    }
  }
  return { text, tiny: runs > 0 && tinyRuns === runs };
}

function paragraphsOf(
  body: XNode | undefined,
): { text: string; tiny: boolean }[] {
  if (!body) return [];
  return kids(body, "a:p")
    .map(paragraphText)
    .filter((p) => p.text.trim() !== "");
}

interface ShapeContext {
  pkg: Package;
  builder: DocBuilder;
  slide: number;
  slidePart: string;
  rels: Map<string, string>;
  chartCounter: { n: number };
}

function readChart(ctx: ShapeContext, chartPart: string): void {
  const xml = ctx.pkg.text(chartPart);
  if (xml === undefined) {
    ctx.builder.warn(
      `Slide ${ctx.slide} : graphique ${chartPart} introuvable.`,
    );
    return;
  }
  const doc = parseXml(xml);
  const chart = findFirst(doc, "c:chart");
  if (!chart) return;
  const titleNode = kid(chart, "c:title");
  const title = titleNode
    ? textOf(findAll(childrenOf(titleNode), "a:t")).trim()
    : "";
  const plot = kid(chart, "c:plotArea");
  if (!plot) return;
  let kind = "";
  let horizontal = false;
  let plotNode: XNode | undefined;
  for (const c of childrenOf(plot)) {
    const tag = tagOf(c);
    if (tag && tag in CHART_KINDS) {
      kind = CHART_KINDS[tag] ?? "";
      plotNode = c;
      break;
    }
  }
  if (plotNode === undefined) return;
  const barDir = kid(plotNode, "c:barDir");
  horizontal = barDir ? attrsOf(barDir).val === "bar" : false;
  const series = kids(plotNode, "c:ser").map((ser) => {
    const name = textOf(
      findAll(
        kid(ser, "c:tx") ? childrenOf(kid(ser, "c:tx") as XNode) : [],
        "c:v",
      ),
    ).trim();
    const cats = kid(ser, "c:cat") ?? kid(ser, "c:xVal");
    const vals = kid(ser, "c:val") ?? kid(ser, "c:yVal");
    const labels = cats
      ? findAll(childrenOf(cats), "c:pt").map((p) =>
          textOf(childrenOf(p)).trim(),
        )
      : [];
    const values = vals
      ? findAll(childrenOf(vals), "c:pt").map((p) =>
          textOf(childrenOf(p)).trim(),
        )
      : [];
    return {
      name,
      points: values.map((v, i) => ({
        label: labels[i] ?? String(i + 1),
        value: v,
      })),
    };
  });
  const valAx = kid(plot, "c:valAx");
  const scaling = valAx ? kid(valAx, "c:scaling") : undefined;
  const min = scaling ? kid(scaling, "c:min") : undefined;
  const max = scaling ? kid(scaling, "c:max") : undefined;
  ctx.chartCounter.n += 1;
  const input: Parameters<typeof chartText>[0] = {
    title,
    kind,
    horizontal,
    series,
  };
  if (min) input.axisMin = attrsOf(min).val ?? "";
  if (max) input.axisMax = attrsOf(max).val ?? "";
  ctx.builder.add(
    chartText(input),
    {
      slide: ctx.slide,
      chart_id: `slide${ctx.slide}-chart${ctx.chartCounter.n}`,
    },
    { role: "donnee_graphique" },
  );
}

function readShapes(nodes: XNode[], ctx: ShapeContext): void {
  for (const node of nodes) {
    const tag = tagOf(node);
    if (tag === "p:grpSp") {
      readShapes(childrenOf(node), ctx);
      continue;
    }
    if (tag === "p:sp") {
      const nv = kid(node, "p:nvSpPr");
      const props = nv ? kid(nv, "p:cNvPr") : undefined;
      const a = props ? attrsOf(props) : {};
      const hidden = a.hidden === "1" || a.hidden === "true";
      const ph = nv ? findFirst(childrenOf(nv), "p:ph") : undefined;
      const phType = ph ? (attrsOf(ph).type ?? "body") : undefined;
      const isTitle = phType === "title" || phType === "ctrTitle";
      const skip = phType === "sldNum" || phType === "dt" || phType === "ftr";
      if (a.descr && a.descr.trim() !== "") {
        ctx.builder.add(
          a.descr,
          { slide: ctx.slide },
          { role: "alt", masque: hidden },
        );
      }
      if (skip) continue;
      for (const p of paragraphsOf(kid(node, "p:txBody"))) {
        ctx.builder.add(
          p.text,
          { slide: ctx.slide },
          { role: isTitle ? "titre" : "corps", masque: hidden || p.tiny },
        );
      }
    } else if (tag === "p:pic") {
      const nv = kid(node, "p:nvPicPr");
      const props = nv ? kid(nv, "p:cNvPr") : undefined;
      const a = props ? attrsOf(props) : {};
      if (a.descr && a.descr.trim().length >= 3) {
        ctx.builder.add(a.descr, { slide: ctx.slide }, { role: "alt" });
      } else {
        ctx.builder.imagesNonLues += 1;
        ctx.builder.warn(
          `Slide ${ctx.slide} : image sans texte alternatif, non lue.`,
        );
      }
    } else if (tag === "p:graphicFrame") {
      const graphic = findFirst(childrenOf(node), "a:graphicData");
      const tbl = graphic ? findFirst(childrenOf(graphic), "a:tbl") : undefined;
      if (tbl) {
        for (const tr of kids(tbl, "a:tr")) {
          const cells = kids(tr, "a:tc").map((tc) =>
            paragraphsOf(kid(tc, "a:txBody"))
              .map((p) => p.text)
              .join(" ")
              .trim(),
          );
          const row = cells.filter((c) => c !== "").join(" | ");
          if (row !== "")
            ctx.builder.add(row, { slide: ctx.slide, heading: "tableau" });
        }
        continue;
      }
      const chartRef = graphic
        ? findFirst(childrenOf(graphic), "c:chart")
        : undefined;
      if (chartRef) {
        const rid = attrsOf(chartRef)["r:id"];
        const target = rid ? ctx.rels.get(rid) : undefined;
        if (target) readChart(ctx, resolveTarget(ctx.slidePart, target));
      }
    }
  }
}

function slideOrder(pkg: Package): string[] {
  const parts = pkg.names.filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n));
  const numeric = [...parts].sort(
    (a, b) =>
      Number(/(\d+)\.xml$/.exec(a)?.[1]) - Number(/(\d+)\.xml$/.exec(b)?.[1]),
  );
  const presentation = pkg.text("ppt/presentation.xml");
  if (presentation === undefined) return numeric;
  const rels = new Map(
    parseRels(pkg.text("ppt/_rels/presentation.xml.rels")).map((r) => [
      r.id,
      r.target,
    ]),
  );
  const ordered: string[] = [];
  for (const id of findAll(parseXml(presentation), "p:sldId")) {
    const rid = attrsOf(id)["r:id"];
    const target = rid ? rels.get(rid) : undefined;
    if (target) ordered.push(resolveTarget("ppt/presentation.xml", target));
  }
  return ordered.length > 0 && ordered.every((p) => parts.includes(p))
    ? ordered
    : numeric;
}

export function ingestPptx(
  bytes: Uint8Array,
  origin: string,
  now?: Date,
): SourceDoc {
  const pkg = openPackage(bytes);
  const builder = new DocBuilder();
  const chartCounter = { n: 0 };
  let slide = 0;
  for (const part of slideOrder(pkg)) {
    slide += 1;
    const xml = pkg.text(part);
    if (xml === undefined) continue;
    const rels = parseRels(pkg.text(relsPathOf(part)));
    const byId = new Map(rels.map((r) => [r.id, r.target]));
    const tree = findFirst(parseXml(xml), "p:spTree");
    if (tree) {
      readShapes(childrenOf(tree), {
        pkg,
        builder,
        slide,
        slidePart: part,
        rels: byId,
        chartCounter,
      });
    }
    const notesRel = rels.find((r) => r.type.endsWith("/notesSlide"));
    if (notesRel) {
      const notesPart = resolveTarget(part, notesRel.target);
      const notesXml = pkg.text(notesPart);
      if (notesXml !== undefined) {
        for (const sp of findAll(parseXml(notesXml), "p:sp")) {
          const nv = kid(sp, "p:nvSpPr");
          const ph = nv ? findFirst(childrenOf(nv), "p:ph") : undefined;
          const type = ph ? attrsOf(ph).type : undefined;
          if (type !== "body") continue;
          for (const p of paragraphsOf(kid(sp, "p:txBody"))) {
            builder.add(p.text, { slide }, { role: "note" });
          }
        }
      }
    }
  }
  if (slide === 0) builder.warn("Aucune diapositive trouvée dans l'archive.");
  const core = pkg.text("docProps/core.xml");
  let title: string | undefined;
  if (core !== undefined) {
    const t = findFirst(parseXml(core), "dc:title");
    title = t ? textOf(childrenOf(t)).trim() : undefined;
  }
  return builder.build({
    kind: "pptx",
    origin,
    bytes,
    ...(title ? { title } : {}),
    ...(now ? { now } : {}),
  });
}
