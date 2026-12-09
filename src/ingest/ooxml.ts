// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { XMLParser } from "fast-xml-parser";
import { strFromU8, unzipSync } from "fflate";

export type XNode = Record<string, unknown>;

const parser = new XMLParser({
  preserveOrder: true,
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  trimValues: false,
  parseTagValue: false,
  parseAttributeValue: false,
  processEntities: true,
});

export function parseXml(xml: string): XNode[] {
  return parser.parse(xml) as XNode[];
}

export function tagOf(node: XNode): string | undefined {
  for (const key of Object.keys(node)) {
    if (key !== ":@") return key;
  }
  return undefined;
}

export function childrenOf(node: XNode): XNode[] {
  const tag = tagOf(node);
  if (tag === undefined) return [];
  const value = node[tag];
  return Array.isArray(value) ? (value as XNode[]) : [];
}

export function attrsOf(node: XNode): Record<string, string> {
  const raw = (node[":@"] ?? {}) as Record<string, string>;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) out[k.replace(/^@_/, "")] = v;
  return out;
}

/** Direct child elements with a given tag. */
export function kids(node: XNode, tag: string): XNode[] {
  return childrenOf(node).filter((c) => tagOf(c) === tag);
}

export function kid(node: XNode, tag: string): XNode | undefined {
  return kids(node, tag)[0];
}

/** Depth-first, document-order search over a forest. */
export function findAll(nodes: XNode[], tag: string): XNode[] {
  const out: XNode[] = [];
  const visit = (list: XNode[]): void => {
    for (const n of list) {
      if (tagOf(n) === tag) out.push(n);
      visit(childrenOf(n));
    }
  };
  visit(nodes);
  return out;
}

export function findFirst(nodes: XNode[], tag: string): XNode | undefined {
  return findAll(nodes, tag)[0];
}

/** Concatenated character data below a node, document order. */
export function textOf(nodes: XNode[]): string {
  let out = "";
  const visit = (list: XNode[]): void => {
    for (const n of list) {
      const text = n["#text"];
      if (typeof text === "string") out += text;
      else visit(childrenOf(n));
    }
  };
  visit(nodes);
  return out;
}

export interface Package {
  names: string[];
  text(path: string): string | undefined;
  bytes(path: string): Uint8Array | undefined;
}

const MAX_ENTRIES = 5000;
const MAX_TOTAL = 200 * 1024 * 1024;

/** Open an OOXML zip with bounds on entry count and expanded size (zip bombs). */
export function openPackage(data: Uint8Array): Package {
  let total = 0;
  let count = 0;
  const files = unzipSync(data, {
    filter: (file) => {
      count += 1;
      total += file.originalSize;
      if (count > MAX_ENTRIES) throw new Error("Archive : trop d'entrées.");
      if (total > MAX_TOTAL)
        throw new Error("Archive : taille décompressée excessive.");
      return /\.(xml|rels)$/i.test(file.name);
    },
  });
  return {
    names: Object.keys(files),
    text: (path) => {
      const f = files[path];
      return f ? strFromU8(f) : undefined;
    },
    bytes: (path) => files[path],
  };
}

export interface Relationship {
  id: string;
  type: string;
  target: string;
}

export function parseRels(xml: string | undefined): Relationship[] {
  if (xml === undefined) return [];
  return findAll(parseXml(xml), "Relationship").map((n) => {
    const a = attrsOf(n);
    return { id: a.Id ?? "", type: a.Type ?? "", target: a.Target ?? "" };
  });
}

/** Resolve a relationship target against the folder of the part that owns it. */
export function resolveTarget(fromPart: string, target: string): string {
  if (target.startsWith("/")) return target.slice(1);
  const base = fromPart.split("/").slice(0, -1);
  for (const piece of target.split("/")) {
    if (piece === "..") base.pop();
    else if (piece !== "." && piece !== "") base.push(piece);
  }
  return base.join("/");
}

export function relsPathOf(part: string): string {
  const i = part.lastIndexOf("/");
  return `${part.slice(0, i + 1)}_rels/${part.slice(i + 1)}.rels`;
}
