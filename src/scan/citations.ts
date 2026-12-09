// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import type { Segment, SourceDoc } from "../core/types.ts";
import { type SafeFetchOptions, safeFetch } from "../ingest/net.ts";

export type ReferenceKind =
  | "url"
  | "doi"
  | "arxiv"
  | "renvoi_numerote"
  | "auteur_annee"
  | "mention_sans_source";

export interface Reference {
  id: string;
  kind: ReferenceKind;
  raw: string;
  segment_id: string;
  /** Sentence that carries the reference: what the author says the source supports. */
  phrase: string;
  /** Resolvable address, when the reference has one. */
  cible?: string;
  /** For a numbered marker: the reference-list entry it points to. */
  entree?: string;
}

export interface CitationsResult {
  schema: "pipeau.citations.v1";
  source_sha256: string;
  references: Reference[];
  problemes: { code: string; segment_id: string; detail: string }[];
  verifications?: ReferenceCheck[];
}

export interface ReferenceCheck {
  id: string;
  cible: string;
  existe: "oui" | "non" | "inconnu";
  detail: string;
}

const URL_RE = /https?:\/\/[^\s<>"'\])]+/gi;
const DOI_RE = /\b10\.\d{4,9}\/[^\s"<>]+/g;
const ARXIV_RE = /\barxiv\s?:\s?(\d{4}\.\d{4,5})(?:v\d+)?/gi;
const NUMERIC_RE = /\[(\d{1,3}(?:\s*[,–-]\s*\d{1,3})*)\]/g;
const AUTHOR_YEAR_RE =
  /\(([A-ZÀ-Ý][\p{L}'’-]+(?:\s+(?:et\s+al\.?|and\s+[A-Z][\p{L}'’-]+|&\s+[A-Z][\p{L}'’-]+|et\s+[A-Z][\p{L}'’-]+))?),?\s+((?:19|20)\d{2}[a-z]?)\)/gu;
const MENTION_RE = new RegExp(
  [
    String.raw`(?<![\p{L}])(?:selon|d['\u2019]apr[\u00E8e]s)\s+(?:une?|l['\u2019]|le|la|les|des|[\p{L}]+)\s*(?:[\u00E9e]tude|rapport|enqu[\u00EAe]te|recherche|chercheurs|universit[\u00E9e]|livre\s+blanc)(?![\p{L}])`,
    String.raw`(?<![\p{L}])(?:une?|des|les|l['\u2019])\s*(?:r[\u00E9e]cente?s?\s+)?(?:[\u00E9e]tudes?|enqu[\u00EAe]tes?|rapports?|recherches?|travaux)\s+(?:r[\u00E9e]cente?s?\s+)?(?:montre|montrent|prouve|prouvent|r[\u00E9e]v[\u00E8e]le|r[\u00E9e]v[\u00E8e]lent|indique|indiquent|d[\u00E9e]montre|d[\u00E9e]montrent|conclut|concluent|confirme|confirment|affirme|affirment|estime|estiment)(?![\p{L}])`,
    String.raw`(?<![\p{L}])(?:des\s+chercheurs|des\s+experts|les\s+experts|les\s+chercheurs)\s+(?:ont|affirment|estiment|montrent)(?![\p{L}])`,
    String.raw`(?<![\p{L}])(?:according\s+to|a\s+(?:recent\s+)?study|studies\s+(?:show|find|have\s+shown)|research\s+(?:shows|from|by)|a\s+report\s+(?:by|from)|researchers\s+(?:at|from)|experts\s+(?:say|agree))(?![\p{L}])`,
  ].join("|"),
  "giu",
);
const HEADING_RE =
  /^(?:r[ée]f[ée]rences?|bibliographie|sources?|notes|references|bibliography|footnotes)\s*:?$/i;

function trimTail(s: string): string {
  return s.replace(/[.,;:!?)\]}'"»]+$/u, "");
}

function sentenceAround(text: string, index: number): string {
  const before = text.slice(0, index);
  const start = Math.max(
    before.lastIndexOf(". "),
    before.lastIndexOf("\n"),
    before.lastIndexOf("! "),
    before.lastIndexOf("? "),
  );
  const after = text.slice(index);
  const m = /[.!?](?:\s|$)|\n/.exec(after);
  const end = m ? index + m.index + 1 : text.length;
  return text.slice(start < 0 ? 0 : start + 1, end).trim();
}

interface ListEntry {
  marker: string;
  text: string;
}

function referenceList(segments: readonly Segment[]): {
  entries: Map<string, string>;
  ids: Set<string>;
} {
  const entries = new Map<string, string>();
  const ids = new Set<string>();
  let inList = false;
  for (const seg of segments) {
    if (seg.role === "titre") {
      inList = HEADING_RE.test(seg.text.trim());
      if (inList) ids.add(seg.id);
      continue;
    }
    const looksListed =
      inList ||
      seg.role === "reference" ||
      /^\s*(?:\[\d{1,3}\]|\d{1,3}[.)])\s+\S/.test(seg.text);
    if (!looksListed) continue;
    for (const line of seg.text.split("\n")) {
      const m = /^\s*(?:\[(\d{1,3})\]|(\d{1,3})[.)])\s+(\S.*)$/.exec(line);
      if (m) {
        const entry: ListEntry = {
          marker: m[1] ?? m[2] ?? "",
          text: m[3] ?? "",
        };
        if (!entries.has(entry.marker)) entries.set(entry.marker, entry.text);
        ids.add(seg.id);
      }
    }
  }
  return { entries, ids };
}

function expand(marker: string): string[] {
  const out: string[] = [];
  for (const part of marker.split(/\s*,\s*/)) {
    const range = /^(\d+)\s*[–-]\s*(\d+)$/.exec(part);
    if (range) {
      const a = Number(range[1]);
      const b = Number(range[2]);
      if (b >= a && b - a <= 20)
        for (let n = a; n <= b; n++) out.push(String(n));
    } else if (/^\d+$/.test(part)) {
      out.push(part);
    }
  }
  return out;
}

/** References found in the text: addresses, identifiers, numbered markers, author-year, and unsourced mentions. */
export function extractCitations(doc: SourceDoc): CitationsResult {
  const references: Reference[] = [];
  const problemes: CitationsResult["problemes"] = [];
  const { entries, ids: listSegments } = referenceList(doc.segments);
  const seen = new Set<string>();
  let n = 0;
  const push = (r: Omit<Reference, "id">): void => {
    const key = `${r.kind}|${r.raw}|${r.segment_id}`;
    if (seen.has(key)) return;
    seen.add(key);
    n += 1;
    references.push({ id: `r${String(n).padStart(3, "0")}`, ...r });
  };

  for (const seg of doc.segments) {
    const text = seg.text;
    for (const m of text.matchAll(URL_RE)) {
      const raw = trimTail(m[0]);
      push({
        kind: "url",
        raw,
        cible: raw,
        segment_id: seg.id,
        phrase: sentenceAround(text, m.index ?? 0),
      });
    }
    for (const m of text.matchAll(DOI_RE)) {
      const raw = trimTail(m[0]);
      push({
        kind: "doi",
        raw,
        cible: raw,
        segment_id: seg.id,
        phrase: sentenceAround(text, m.index ?? 0),
      });
    }
    for (const m of text.matchAll(ARXIV_RE)) {
      push({
        kind: "arxiv",
        raw: m[0],
        cible: m[1] ?? "",
        segment_id: seg.id,
        phrase: sentenceAround(text, m.index ?? 0),
      });
    }
    if (!listSegments.has(seg.id)) {
      for (const m of text.matchAll(NUMERIC_RE)) {
        for (const marker of expand(m[1] ?? "")) {
          const entry = entries.get(marker);
          push({
            kind: "renvoi_numerote",
            raw: `[${marker}]`,
            segment_id: seg.id,
            phrase: sentenceAround(text, m.index ?? 0),
            ...(entry !== undefined ? { entree: entry } : {}),
          });
          if (entry === undefined) {
            problemes.push({
              code: "renvoi_sans_entree",
              segment_id: seg.id,
              detail: `Le renvoi [${marker}] n'a aucune entrée dans la liste de références.`,
            });
          }
        }
      }
      for (const m of text.matchAll(AUTHOR_YEAR_RE)) {
        push({
          kind: "auteur_annee",
          raw: m[0],
          segment_id: seg.id,
          phrase: sentenceAround(text, m.index ?? 0),
        });
      }
      for (const m of text.matchAll(MENTION_RE)) {
        const phrase = sentenceAround(text, m.index ?? 0);
        const hasPointer =
          /https?:\/\/|\b10\.\d{4,9}\/|\[\d{1,3}\]|\((?:[A-ZÀ-Ý][\p{L}'’-]+)[^)]{0,30}(?:19|20)\d{2}\)/u.test(
            phrase,
          );
        if (!hasPointer) {
          push({
            kind: "mention_sans_source",
            raw: m[0],
            segment_id: seg.id,
            phrase,
          });
          problemes.push({
            code: "mention_sans_source",
            segment_id: seg.id,
            detail: `« ${m[0]} » sans lien, identifiant ni renvoi : la source reste à demander.`,
          });
        }
      }
    }
  }
  // Entries of the reference list carry the addresses the markers point to.
  for (const ref of references) {
    if (ref.kind === "renvoi_numerote" && ref.entree !== undefined) {
      const url = ref.entree.match(URL_RE)?.[0];
      const doi = ref.entree.match(DOI_RE)?.[0];
      if (url) ref.cible = trimTail(url);
      else if (doi) ref.cible = trimTail(doi);
    }
  }
  return {
    schema: "pipeau.citations.v1",
    source_sha256: doc.sha256,
    references,
    problemes,
  };
}

export interface CheckOptions {
  net?: SafeFetchOptions;
  doiBase?: string;
  arxivBase?: string;
}

/** Does the cited thing exist? One request per reference, same network policy as ingestion. */
export async function checkReferences(
  result: CitationsResult,
  options: CheckOptions = {},
): Promise<ReferenceCheck[]> {
  const net: SafeFetchOptions = {
    maxBytes: 1_500_000,
    timeoutMs: 12_000,
    ...(options.net ?? {}),
  };
  const checks: ReferenceCheck[] = [];
  const done = new Set<string>();
  for (const ref of result.references) {
    if (ref.cible === undefined || done.has(ref.cible)) continue;
    done.add(ref.cible);
    const isDoi = /^10\.\d{4,9}\//.test(ref.cible);
    const isArxiv = ref.kind === "arxiv";
    try {
      if (isDoi) {
        const base = options.doiBase ?? "https://doi.org/api/handles/";
        const got = await safeFetch(`${base}${encodeURI(ref.cible)}`, net);
        const code = (
          JSON.parse(new TextDecoder().decode(got.bytes)) as {
            responseCode?: number;
          }
        ).responseCode;
        checks.push({
          id: ref.id,
          cible: ref.cible,
          existe: code === 1 ? "oui" : code === 100 ? "non" : "inconnu",
          detail: `Registre DOI : code ${code ?? "?"}.`,
        });
      } else if (isArxiv) {
        const base =
          options.arxivBase ?? "https://export.arxiv.org/api/query?id_list=";
        const got = await safeFetch(`${base}${ref.cible}`, net);
        const xml = new TextDecoder().decode(got.bytes);
        const entry = /<entry>[\s\S]*?<title>([\s\S]*?)<\/title>/.exec(xml);
        const missing = !entry || /<title>\s*Error\s*<\/title>/i.test(xml);
        checks.push({
          id: ref.id,
          cible: ref.cible,
          existe: missing ? "non" : "oui",
          detail: missing
            ? "Aucune notice arXiv."
            : `Titre arXiv : ${(entry?.[1] ?? "").replace(/\s+/g, " ").trim()}`,
        });
      } else {
        const got = await safeFetch(ref.cible, net);
        const ok = got.status >= 200 && got.status < 400;
        checks.push({
          id: ref.id,
          cible: ref.cible,
          existe: ok
            ? "oui"
            : got.status === 404 || got.status === 410
              ? "non"
              : "inconnu",
          detail: `HTTP ${got.status}${got.redirects.length > 0 ? `, ${got.redirects.length} redirection(s)` : ""}.`,
        });
      }
    } catch (error) {
      checks.push({
        id: ref.id,
        cible: ref.cible,
        existe: "inconnu",
        detail: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return checks;
}
