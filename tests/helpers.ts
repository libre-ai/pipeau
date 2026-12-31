// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { strToU8, zipSync } from "fflate";
import type { IO } from "../src/cli/main.ts";
import { run } from "../src/cli/main.ts";

export const FIXED_NOW = new Date("2026-12-09T10:00:00.000Z");

export function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function pdfString(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

/** A small, valid PDF with one text stream per page and an optional information dictionary. */
export function makePdf(
  /** A page is a list of lines, or a content stream of its own. */
  pages: (string[] | string)[],
  info: Record<string, string> = {},
): Uint8Array {
  const objs: string[] = [];
  const pageIds: number[] = [];
  // 1 catalog, 2 pages, 3 font, (4 info), then page/content pairs
  objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objs[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
  let next = 4;
  let infoId = 0;
  if (Object.keys(info).length > 0) {
    infoId = next++;
    objs[infoId] = `<< ${Object.entries(info)
      .map(([k, v]) => `/${k} (${pdfString(v)})`)
      .join(" ")} >>`;
  }
  for (const lines of pages) {
    const pageId = next++;
    const contentId = next++;
    pageIds.push(pageId);
    const stream =
      typeof lines === "string"
        ? lines
        : `BT /F1 12 Tf 72 720 Td 14 TL ${lines
            .map((l) => `(${pdfString(l)}) Tj T*`)
            .join(" ")} ET`;
    objs[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`;
    objs[contentId] =
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  }
  objs[2] = `<< /Type /Pages /Kids [${pageIds.map((i) => `${i} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let i = 1; i < objs.length; i++) {
    if (objs[i] === undefined) continue;
    offsets[i] = out.length;
    out += `${i} 0 obj\n${objs[i]}\nendobj\n`;
  }
  const xref = out.length;
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objs.length; i++) {
    out += `${String(offsets[i] ?? 0).padStart(10, "0")} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${objs.length} /Root 1 0 R${infoId > 0 ? ` /Info ${infoId} 0 R` : ""} >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}

const NS =
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"';

export interface SlideSpec {
  title?: string;
  bullets?: string[];
  tinyText?: string;
  hiddenText?: string;
  notes?: string[];
  picture?: { alt?: string };
  table?: string[][];
  chart?: {
    title?: string;
    kind?: "bar" | "pie" | "line";
    series: { name?: string; points: [string, number][] };
    axisMin?: number;
  };
}

function para(text: string, sz?: number): string {
  return `<a:p><a:r>${sz ? `<a:rPr sz="${sz}"/>` : ""}<a:t>${esc(text)}</a:t></a:r></a:p>`;
}

function chartXml(spec: NonNullable<SlideSpec["chart"]>): string {
  const kind = spec.kind ?? "bar";
  const tag =
    kind === "bar"
      ? "c:barChart"
      : kind === "pie"
        ? "c:pieChart"
        : "c:lineChart";
  const cats = spec.series.points
    .map(([label], i) => `<c:pt idx="${i}"><c:v>${esc(label)}</c:v></c:pt>`)
    .join("");
  const vals = spec.series.points
    .map(([, v], i) => `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>`)
    .join("");
  const name = spec.series.name
    ? `<c:tx><c:strRef><c:strCache><c:pt idx="0"><c:v>${esc(spec.series.name)}</c:v></c:pt></c:strCache></c:strRef></c:tx>`
    : "";
  return `<?xml version="1.0"?><c:chartSpace ${NS}><c:chart>${
    spec.title
      ? `<c:title><c:tx><c:rich><a:p><a:r><a:t>${esc(spec.title)}</a:t></a:r></a:p></c:rich></c:tx></c:title>`
      : ""
  }<c:plotArea><${tag}>${kind === "bar" ? '<c:barDir val="col"/>' : ""}<c:ser>${name}<c:cat><c:strRef><c:strCache>${cats}</c:strCache></c:strRef></c:cat><c:val><c:numRef><c:numCache>${vals}</c:numCache></c:numRef></c:val></c:ser></${tag}>${
    spec.axisMin !== undefined
      ? `<c:valAx><c:scaling><c:min val="${spec.axisMin}"/></c:scaling></c:valAx>`
      : ""
  }</c:plotArea></c:chart></c:chartSpace>`;
}

export function makePptx(slides: SlideSpec[], title?: string): Uint8Array {
  const files: Record<string, Uint8Array> = {};
  const presRels: string[] = [];
  const sldIds: string[] = [];
  let chartCount = 0;
  slides.forEach((s, i) => {
    const n = i + 1;
    const shapes: string[] = [];
    const rels: string[] = [];
    if (s.title) {
      shapes.push(
        `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Titre"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/>${para(s.title)}</p:txBody></p:sp>`,
      );
    }
    if (s.bullets) {
      shapes.push(
        `<p:sp><p:nvSpPr><p:cNvPr id="3" name="Corps"/><p:cNvSpPr/><p:nvPr><p:ph type="body"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/>${s.bullets.map((b) => para(b)).join("")}</p:txBody></p:sp>`,
      );
    }
    if (s.tinyText) {
      shapes.push(
        `<p:sp><p:nvSpPr><p:cNvPr id="4" name="Petit"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/>${para(s.tinyText, 100)}</p:txBody></p:sp>`,
      );
    }
    if (s.hiddenText) {
      shapes.push(
        `<p:sp><p:nvSpPr><p:cNvPr id="5" name="Caché" hidden="1"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/>${para(s.hiddenText)}</p:txBody></p:sp>`,
      );
    }
    if (s.picture) {
      shapes.push(
        `<p:pic><p:nvPicPr><p:cNvPr id="6" name="Image"${s.picture.alt ? ` descr="${esc(s.picture.alt)}"` : ""}/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill/><p:spPr/></p:pic>`,
      );
    }
    if (s.table) {
      shapes.push(
        `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="7" name="Tableau"/></p:nvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl>${s.table
          .map(
            (row) =>
              `<a:tr>${row.map((c) => `<a:tc><a:txBody>${para(c)}</a:txBody></a:tc>`).join("")}</a:tr>`,
          )
          .join("")}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`,
      );
    }
    if (s.chart) {
      chartCount += 1;
      files[`ppt/charts/chart${chartCount}.xml`] = strToU8(chartXml(s.chart));
      rels.push(
        `<Relationship Id="rIdC" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${chartCount}.xml"/>`,
      );
      shapes.push(
        `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="8" name="Graphique"/></p:nvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart r:id="rIdC"/></a:graphicData></a:graphic></p:graphicFrame>`,
      );
    }
    if (s.notes) {
      rels.push(
        `<Relationship Id="rIdN" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide${n}.xml"/>`,
      );
      files[`ppt/notesSlides/notesSlide${n}.xml`] = strToU8(
        `<?xml version="1.0"?><p:notes ${NS}><p:cSld><p:spTree><p:sp><p:nvSpPr><p:cNvPr id="2" name="Notes"/><p:cNvSpPr/><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/>${s.notes.map((t) => para(t)).join("")}</p:txBody></p:sp></p:spTree></p:cSld></p:notes>`,
      );
    }
    files[`ppt/slides/slide${n}.xml`] = strToU8(
      `<?xml version="1.0"?><p:sld ${NS}><p:cSld><p:spTree>${shapes.join("")}</p:spTree></p:cSld></p:sld>`,
    );
    files[`ppt/slides/_rels/slide${n}.xml.rels`] = strToU8(
      `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join("")}</Relationships>`,
    );
    presRels.push(
      `<Relationship Id="rId${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${n}.xml"/>`,
    );
    sldIds.push(`<p:sldId id="${255 + n}" r:id="rId${n}"/>`);
  });
  files["ppt/presentation.xml"] = strToU8(
    `<?xml version="1.0"?><p:presentation ${NS}><p:sldIdLst>${sldIds.join("")}</p:sldIdLst></p:presentation>`,
  );
  files["ppt/_rels/presentation.xml.rels"] = strToU8(
    `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${presRels.join("")}</Relationships>`,
  );
  if (title) {
    files["docProps/core.xml"] = strToU8(
      `<?xml version="1.0"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(title)}</dc:title></cp:coreProperties>`,
    );
  }
  return zipSync(files);
}

const WNS =
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';

export interface DocxSpec {
  paragraphs: {
    text: string;
    style?: string;
    hidden?: boolean;
    deleted?: string;
  }[];
  table?: string[][];
  comments?: { author: string; text: string }[];
  footnotes?: string[];
  images?: { alt?: string }[];
}

export function makeDocx(spec: DocxSpec): Uint8Array {
  const body = spec.paragraphs
    .map((p) => {
      const ppr = p.style
        ? `<w:pPr><w:pStyle w:val="${p.style}"/></w:pPr>`
        : "";
      const rpr = p.hidden ? "<w:rPr><w:vanish/></w:rPr>" : "";
      const del = p.deleted
        ? `<w:del><w:r><w:delText>${esc(p.deleted)}</w:delText></w:r></w:del>`
        : "";
      return `<w:p>${ppr}<w:r>${rpr}<w:t>${esc(p.text)}</w:t></w:r>${del}</w:p>`;
    })
    .join("");
  const table = spec.table
    ? `<w:tbl>${spec.table.map((r) => `<w:tr>${r.map((c) => `<w:tc><w:p><w:r><w:t>${esc(c)}</w:t></w:r></w:p></w:tc>`).join("")}</w:tr>`).join("")}</w:tbl>`
    : "";
  const images = (spec.images ?? [])
    .map(
      (im, i) =>
        `<w:p><w:r><w:drawing><wp:inline><wp:docPr id="${i + 1}" name="Image ${i + 1}"${im.alt ? ` descr="${esc(im.alt)}"` : ""}/></wp:inline></w:drawing></w:r></w:p>`,
    )
    .join("");
  const files: Record<string, Uint8Array> = {
    "word/document.xml": strToU8(
      `<?xml version="1.0"?><w:document ${WNS}><w:body>${body}${table}${images}</w:body></w:document>`,
    ),
  };
  if (spec.comments) {
    files["word/comments.xml"] = strToU8(
      `<?xml version="1.0"?><w:comments ${WNS}>${spec.comments.map((c, i) => `<w:comment w:id="${i}" w:author="${esc(c.author)}"><w:p><w:r><w:t>${esc(c.text)}</w:t></w:r></w:p></w:comment>`).join("")}</w:comments>`,
    );
  }
  if (spec.footnotes) {
    files["word/footnotes.xml"] = strToU8(
      `<?xml version="1.0"?><w:footnotes ${WNS}><w:footnote w:id="-1"><w:p><w:r><w:t>sep</w:t></w:r></w:p></w:footnote>${spec.footnotes.map((t, i) => `<w:footnote w:id="${i + 1}"><w:p><w:r><w:t>${esc(t)}</w:t></w:r></w:p></w:footnote>`).join("")}</w:footnotes>`,
    );
  }
  return zipSync(files);
}

export interface Captured {
  io: IO;
  out: () => string;
  err: () => string;
}

export function capture(): Captured {
  let out = "";
  let err = "";
  return {
    io: {
      out: (t) => {
        out += t;
      },
      err: (t) => {
        err += t;
      },
    },
    out: () => out,
    err: () => err,
  };
}

export async function cli(
  ...argv: string[]
): Promise<{ code: number; out: string; err: string }> {
  const c = capture();
  const code = await run(argv, c.io);
  return { code, out: c.out(), err: c.err() };
}

export function serve(
  routes: Record<string, (req: Request) => Response | Promise<Response>>,
) {
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: async (req) => {
      const url = new URL(req.url);
      const handler = routes[url.pathname];
      return handler
        ? handler(req)
        : new Response("not found", { status: 404 });
    },
  });
  return {
    server,
    base: `http://127.0.0.1:${server.port}`,
    stop: () => server.stop(true),
  };
}
