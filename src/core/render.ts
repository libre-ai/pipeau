// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import fr from "../../locales/fr.json";
import { quoteFragments } from "./normalize.ts";
import type {
  Affirmation,
  Locator,
  Report,
  SourceDoc,
  VerifyResult,
} from "./types.ts";

export interface RenderOptions {
  source?: SourceDoc;
  verification?: VerifyResult;
  /** Substrings replaced by a mask in the output, for sharing a report without sensitive passages. */
  masquer?: string[];
}

export function describeLocator(l: Locator | undefined): string {
  if (!l) return "";
  const parts: string[] = [];
  if (l.slide !== undefined) parts.push(`slide ${l.slide}`);
  if (l.page !== undefined) parts.push(`page ${l.page}`);
  if (l.t_start !== undefined) parts.push(`[${clock(l.t_start)}]`);
  if (l.chart_id !== undefined) parts.push(`graphique ${l.chart_id}`);
  if (l.heading !== undefined) parts.push(`« ${l.heading} »`);
  if (parts.length === 0 && l.char_start !== undefined) {
    parts.push(`caractères ${l.char_start}-${l.char_end ?? l.char_start}`);
  }
  return parts.join(", ");
}

function clock(seconds: number): string {
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n: number): string => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
}

function applyMask(
  text: string,
  masquer: readonly string[] | undefined,
): string {
  let out = text;
  for (const m of masquer ?? []) {
    if (m !== "") out = out.split(m).join(fr.mentions.masque);
  }
  return out;
}

/** A quotation with « […] » is marked wherever it appears: it is not a continuous one. */
const isCut = (quote: string): boolean => quoteFragments(quote).length > 1;

/** What the control found between the fragments of the quotation at `where`. */
function omittedAt(v: VerifyResult | undefined, where: string): string[] {
  return v?.findings.find((f) => f.where === where && f.omis)?.omis ?? [];
}

/** « , peu discriminante, 3 occurrence(s) », or nothing. */
function weakMark(v: VerifyResult | undefined, where: string): string {
  const n = v?.findings.find(
    (f) => f.where === where && f.occurrences !== undefined,
  )?.occurrences;
  const weak =
    n === undefined
      ? ""
      : `, ${fr.mentions.faible}, ${n} occurrence${n > 1 ? "s" : ""}`;
  const why = v?.findings.find((f) => f.where === where && f.raisons)?.raisons;
  return why ? `${weak}, ${why.join(", ")}` : weak;
}

function omittedLine(
  omis: string[],
  mask: (t: string) => string,
): string | undefined {
  if (omis.length === 0) return undefined;
  return `${fr.mentions.omis} : ${omis.map((t) => `« ${mask(t)} »`).join(" ; ")}`;
}

function whereOf(a: Affirmation, source?: SourceDoc): string {
  const seg = source?.segments.find((s) => s.id === a.segment_id);
  return describeLocator(seg?.locator) || a.segment_id;
}

function soutienLabel(a: Affirmation): string {
  return fr.soutien[a.soutien];
}

/** The three counts of what was retrieved, kept apart, then what was not. */
export function countLines(s: VerifyResult["stats"]): string[] {
  const line = (
    name: string,
    ok: number,
    cut: number,
    weak: number,
    unsure: number,
    missing: number,
  ) =>
    `${name} : ${ok} vérifiée(s), ${cut} avec coupe (texte omis affiché, à lire), ${weak} peu discriminante(s) (occurrences affichées), ${unsure} à trancher (raison affichée), ${missing} introuvable(s)`;
  return [
    line(
      "Citations",
      s.citations_ok,
      s.citations_coupe,
      s.citations_faibles,
      s.citations_incertaines,
      s.citations_missing,
    ),
    `${line(
      "Passages de preuve",
      s.passages_ok,
      s.passages_coupe,
      s.passages_faibles,
      s.passages_incertains,
      s.passages_missing,
    )}, ${s.passages_unchecked} non contrôlé(s)`,
  ];
}

function controlLine(v: VerifyResult | undefined): string | undefined {
  if (!v) return undefined;
  const warnings = v.findings.filter((f) => f.severity === "warning").length;
  const unread = v.affirmations.filter((a) => a.etat === "a_lire").length;
  const status = {
    accepte: "rapport accepté",
    a_lire: `rapport à lire, ${unread} affirmation(s) non vérifiée(s)`,
    rejete: "rapport rejeté",
  }[v.statut];
  return `${status}. ${countLines(v.stats).join(". ")}. ${warnings} avertissement(s).`;
}

/** Whether the control holds the affirmation at `where` for unverified, though not refused. */
const toRead = (v: VerifyResult | undefined, where: string): boolean =>
  v?.affirmations.some((a) => a.where === where && a.etat === "a_lire") ??
  false;

/** Markdown report in French: what is said, what is established, what stays open, the deciding question. */
export function renderMarkdown(
  report: Report,
  options: RenderOptions = {},
): string {
  const mask = (t: string): string => applyMask(t, options.masquer);
  const out: string[] = [];
  out.push(`# ${fr.titres.rapport} · ${mask(report.objet)}`, "");
  out.push(`**${fr.titres.decision}.** ${mask(report.decision)}`, "");
  out.push(
    `**${fr.titres.source}.** ${mask(report.source.origine)} (${report.source.kind}, empreinte ${report.source.sha256.slice(0, 12)}), rapport du ${report.date}.`,
    "",
  );
  const cov = report.couverture;
  out.push(
    `**${fr.titres.couverture}.** ${mask(cov.lu)}${
      cov.non_lu.length > 0
        ? ` ${fr.mentions.non_lu} : ${cov.non_lu.map(mask).join(" ; ")}.`
        : ""
    }${cov.images_non_lues > 0 ? ` ${cov.images_non_lues} ${fr.mentions.images}.` : ""}`,
  );
  if (cov.mode === "questions_seules")
    out.push("", `> ${fr.mentions.mode_questions}`);
  const control = controlLine(options.verification);
  if (control) out.push("", `**${fr.titres.controle}.** ${control}`);
  out.push(
    "",
    `## ${fr.titres.synthese}`,
    "",
    "| # | Affirmation | Soutien | Points d'attention |",
    "| --- | --- | --- | --- |",
  );
  for (const [i, a] of report.affirmations.entries()) {
    const flags = a.drapeaux.map((d) => fr.drapeaux[d]).join(", ") || "—";
    out.push(
      `| ${i + 1} | ${toRead(options.verification, `/affirmations/${i}`) ? `(${fr.mentions.a_lire}) ` : ""}${isCut(a.citation) ? `(${fr.mentions.coupe}) ` : ""}${mask(a.citation).replace(/\|/g, "\\|").slice(0, 110)} | ${soutienLabel(a)} | ${flags} |`,
    );
  }
  for (const [i, a] of report.affirmations.entries()) {
    out.push("", `## ${i + 1}. ${fr.types[a.type]} · ${soutienLabel(a)}`, "");
    const cut = `${isCut(a.citation) ? `, ${fr.mentions.coupe}` : ""}${weakMark(options.verification, `/affirmations/${i}`)}`;
    out.push(
      `**${fr.titres.dit}** (${whereOf(a, options.source)}${cut}) : « ${mask(a.citation)} »`,
      "",
    );
    const omitted = omittedLine(
      omittedAt(options.verification, `/affirmations/${i}`),
      mask,
    );
    if (omitted) out.push(omitted, "");
    if (toRead(options.verification, `/affirmations/${i}`))
      out.push(`> **${fr.mentions.non_verifiee}**`, "");
    if (a.drapeaux.length > 0) {
      out.push(
        `**Points d'attention** : ${a.drapeaux.map((d) => fr.drapeaux[d]).join(", ")}.`,
        "",
      );
    }
    out.push(`**${fr.titres.etabli}.** ${mask(a.motif)}`, "");
    if (a.preuves.length > 0) {
      out.push(`${fr.titres.pieces} :`);
      for (const [j, p] of a.preuves.entries()) {
        const at = `/affirmations/${i}/preuves/${j}`;
        const mark = `${isCut(p.passage) ? `, ${fr.mentions.coupe}` : ""}${weakMark(options.verification, at)}`;
        out.push(
          `- ${mask(p.source)}${p.niveau ? ` (${p.niveau})` : ""}${mark} : « ${mask(p.passage)} » — limite : ${mask(p.limite)}`,
        );
        const left = omittedLine(
          omittedAt(options.verification, `/affirmations/${i}/preuves/${j}`),
          mask,
        );
        if (left) out.push(`  ${left}`);
      }
      out.push("");
    }
    out.push(`**${fr.titres.ouvert}.** ${mask(a.alternative)}`, "");
    if (a.question)
      out.push(`**${fr.titres.question}.** ${mask(a.question)}`, "");
    out.push(`**${fr.titres.action}.** ${mask(a.prochaine_action)}`, "");
    out.push(`**${fr.titres.revoir}.** ${mask(a.reexaminer_si)}`);
  }
  out.push("", "---", "", `*${fr.mentions.pied}*`, "");
  return out.join("\n");
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const CSS = `
:root{--bg:#fff;--fg:#1d2330;--mut:#5a6275;--line:#dde1ea;--card:#f6f7fa;--ok:#1b7f4b;--part:#8a6a00;--no:#a8321f;--unk:#4b5565}
@media (prefers-color-scheme:dark){:root{--bg:#14171f;--fg:#e8eaf0;--mut:#9aa3b5;--line:#2c3242;--card:#1b1f2a;--ok:#5bc58d;--part:#e3b94f;--no:#f08a78;--unk:#aab2c4}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.55 system-ui,sans-serif}
main{max-width:52rem;margin:0 auto;padding:1.5rem 1rem 4rem}h1{font-size:1.5rem;margin:0 0 .5rem}h2{font-size:1.1rem;margin:2rem 0 .5rem}
p{margin:.4rem 0}.meta{color:var(--mut)}table{border-collapse:collapse;width:100%;font-size:.92rem}th,td{border-bottom:1px solid var(--line);padding:.4rem .5rem;text-align:left;vertical-align:top}
.card{background:var(--card);border:1px solid var(--line);border-radius:.6rem;padding:.9rem 1rem;margin:1rem 0}blockquote{margin:.4rem 0;padding-left:.8rem;border-left:3px solid var(--line)}
.tag{display:inline-block;border:1px solid currentColor;border-radius:1rem;padding:0 .55rem;font-size:.82rem;margin-right:.3rem}
.SUPPORTED{color:var(--ok)}.PARTIAL{color:var(--part)}.UNSUPPORTED,.UNCHECKABLE{color:var(--unk)}.CONTRADICTED{color:var(--no)}
footer{margin-top:2rem;color:var(--mut);font-size:.9rem}
`;

/** `mask` already escapes, so the line is safe to place in the page. */
function cutNote(omis: string[], mask: (t: string) => string): string {
  const line = omittedLine(omis, mask);
  return line ? `<p class="meta">${line}</p>` : "";
}

/** Self-contained HTML: no script, no external resource, a Content-Security-Policy that forbids both. */
export function renderHtml(
  report: Report,
  options: RenderOptions = {},
): string {
  const mask = (t: string): string => esc(applyMask(t, options.masquer));
  const cov = report.couverture;
  const control = controlLine(options.verification);
  const rows = report.affirmations
    .map(
      (a, i) =>
        `<tr><td>${i + 1}</td><td>${toRead(options.verification, `/affirmations/${i}`) ? `(${fr.mentions.a_lire}) ` : ""}${isCut(a.citation) ? `(${fr.mentions.coupe}) ` : ""}${mask(a.citation).slice(0, 160)}</td><td class="${a.soutien}">${esc(soutienLabel(a))}</td><td>${esc(a.drapeaux.map((d) => fr.drapeaux[d]).join(", ") || "—")}</td></tr>`,
    )
    .join("");
  const cards = report.affirmations
    .map((a, i) => {
      const proofs = a.preuves
        .map((p, j) => {
          const at = `/affirmations/${i}/preuves/${j}`;
          const mark = `${isCut(p.passage) ? `, ${fr.mentions.coupe}` : ""}${weakMark(options.verification, at)}`;
          const left = omittedLine(
            omittedAt(options.verification, `/affirmations/${i}/preuves/${j}`),
            (t) => mask(t),
          );
          return `<li>${mask(p.source)}${p.niveau ? ` (${esc(p.niveau)})` : ""}${mark} : <q>${mask(p.passage)}</q> — limite : ${mask(p.limite)}${left ? `<br>${left}` : ""}</li>`;
        })
        .join("");
      return `<section class="card"><h2>${i + 1}. ${esc(fr.types[a.type])} · <span class="${a.soutien}">${esc(soutienLabel(a))}</span></h2>
<p><strong>${fr.titres.dit}</strong> <span class="meta">(${esc(whereOf(a, options.source))}${isCut(a.citation) ? `, ${fr.mentions.coupe}` : ""}${weakMark(options.verification, `/affirmations/${i}`)})</span></p><blockquote>${mask(a.citation)}</blockquote>${toRead(options.verification, `/affirmations/${i}`) ? `<p><strong>${esc(fr.mentions.non_verifiee)}</strong></p>` : ""}${cutNote(omittedAt(options.verification, `/affirmations/${i}`), mask)}
${a.drapeaux.length > 0 ? `<p>${a.drapeaux.map((d) => `<span class="tag">${esc(fr.drapeaux[d])}</span>`).join("")}</p>` : ""}
<p><strong>${fr.titres.etabli}.</strong> ${mask(a.motif)}</p>${proofs ? `<ul>${proofs}</ul>` : ""}
<p><strong>${fr.titres.ouvert}.</strong> ${mask(a.alternative)}</p>
${a.question ? `<p><strong>${fr.titres.question}.</strong> ${mask(a.question)}</p>` : ""}
<p><strong>${fr.titres.action}.</strong> ${mask(a.prochaine_action)}</p>
<p><strong>${fr.titres.revoir}.</strong> ${mask(a.reexaminer_si)}</p></section>`;
    })
    .join("\n");
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<title>Pipeau · ${mask(report.objet)}</title><style>${CSS}</style></head><body><main>
<h1>${fr.titres.rapport} · ${mask(report.objet)}</h1>
<p><strong>${fr.titres.decision}.</strong> ${mask(report.decision)}</p>
<p class="meta">${esc(fr.titres.source)} : ${mask(report.source.origine)} (${esc(report.source.kind)}, empreinte ${esc(report.source.sha256.slice(0, 12))}) · ${esc(report.date)}</p>
<p class="meta">${esc(fr.titres.couverture)} : ${mask(cov.lu)}${
    cov.non_lu.length > 0
      ? ` ${esc(fr.mentions.non_lu)} : ${cov.non_lu
          .map((c) => applyMask(c, options.masquer))
          .map(esc)
          .join(" ; ")}.`
      : ""
  }${cov.images_non_lues > 0 ? ` ${cov.images_non_lues} ${esc(fr.mentions.images)}.` : ""}</p>
${cov.mode === "questions_seules" ? `<p class="meta"><em>${esc(fr.mentions.mode_questions)}</em></p>` : ""}
${control ? `<p class="meta">${esc(fr.titres.controle)} : ${esc(control)}</p>` : ""}
<h2>${fr.titres.synthese}</h2>
<table><thead><tr><th>#</th><th>Affirmation</th><th>Soutien</th><th>Points d'attention</th></tr></thead><tbody>${rows}</tbody></table>
${cards}
<footer>${esc(fr.mentions.pied)}</footer></main></body></html>
`;
}
