// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export interface LexiconSignal {
  id: string;
  /** Reference to a signal of the catalogue (B01 to B30), when one applies. */
  signal?: string;
  catalogue?: string;
  libelle: string;
  question: string;
  poids: "faible" | "moyen" | "fort";
  langue: "fr" | "en" | "*";
  motifs: string[];
}

export interface Lexicon {
  schema: "pipeau.lexicon.v1";
  signaux: LexiconSignal[];
}

export interface PackManifest {
  schema: "pipeau.pack.v1";
  id: string;
  version: string;
  titre: string;
  langues: string[];
  extends?: string[];
  fichiers: { catalogue?: string; lexique?: string; echelle?: string };
}

export interface CatalogueEntry {
  id: string;
  affirmation: string;
  question: string;
  preuve: string;
  test_propose?: string;
  famille?: string;
}

export interface Catalogue {
  version: string;
  familles: {
    id: string;
    titre: string;
    verification: string;
    entrees: CatalogueEntry[];
  }[];
  signaux: { id: string; signal: string; exemple: string }[];
}

export interface Pack {
  manifest: PackManifest;
  dir: string;
  lexicon: Lexicon | undefined;
  catalogue: Catalogue | undefined;
}

export interface ProfileAttachment {
  id: string;
  titre: string;
  /** Command and arguments, never a shell string. `{rapport}` and `{dossier}` are replaced as whole values. */
  commande: string[];
  /** Always "explicite": a command from a profile runs only when the person approves it. */
  approbation: "explicite";
}

export interface Profile {
  schema: "pipeau.profile.v1";
  id: string;
  version: string;
  titre: string;
  pack: string;
  regles_publication: string[];
  rattachements: ProfileAttachment[];
  dir: string;
}

/** Root of the package: the nearest ancestor of this module that holds `packs/general`. */
export function packageRoot(
  from: string = dirname(fileURLToPath(import.meta.url)),
): string {
  let dir = from;
  for (let i = 0; i < 8; i++) {
    if (existsSync(join(dir, "packs", "general", "pack.json"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error("Racine du paquet introuvable (packs/general/pack.json).");
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

export interface LoadOptions {
  /** Extra directories that hold `<id>/pack.json`, searched before the built-in ones. */
  packDirs?: string[];
  profileDirs?: string[];
  root?: string;
}

function searchDirs(
  kind: "packs" | "profiles",
  options: LoadOptions,
): string[] {
  const root = options.root ?? packageRoot();
  const extra =
    (kind === "packs" ? options.packDirs : options.profileDirs) ?? [];
  return [
    ...extra.map((d) => resolve(d)),
    join(process.cwd(), ".pipeau", kind),
    join(root, kind),
  ];
}

function find(
  kind: "packs" | "profiles",
  id: string,
  options: LoadOptions,
): string {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id))
    throw new Error(`Identifiant invalide : ${id}`);
  for (const base of searchDirs(kind, options)) {
    const dir = join(base, id);
    if (existsSync(join(dir, kind === "packs" ? "pack.json" : "profile.json")))
      return dir;
  }
  throw new Error(
    `${kind === "packs" ? "Pack" : "Profil"} introuvable : ${id}`,
  );
}

export function loadPack(
  id: string,
  options: LoadOptions = {},
  seen: string[] = [],
): Pack[] {
  if (seen.includes(id))
    throw new Error(`Cycle de packs : ${[...seen, id].join(" → ")}`);
  const dir = find("packs", id, options);
  const manifest = readJson<PackManifest>(join(dir, "pack.json"));
  if (manifest.schema !== "pipeau.pack.v1" || manifest.id !== id) {
    throw new Error(`Manifeste de pack invalide : ${id}`);
  }
  const parents = (manifest.extends ?? []).flatMap((p) =>
    loadPack(p, options, [...seen, id]),
  );
  const lexiconPath = manifest.fichiers.lexique
    ? join(dir, manifest.fichiers.lexique)
    : undefined;
  const cataloguePath = manifest.fichiers.catalogue
    ? join(dir, manifest.fichiers.catalogue)
    : undefined;
  const own: Pack = {
    manifest,
    dir,
    lexicon:
      lexiconPath && existsSync(lexiconPath)
        ? readJson<Lexicon>(lexiconPath)
        : undefined,
    catalogue:
      cataloguePath && existsSync(cataloguePath)
        ? readJson<Catalogue>(cataloguePath)
        : undefined,
  };
  return [...parents, own];
}

export function loadProfile(id: string, options: LoadOptions = {}): Profile {
  const dir = find("profiles", id, options);
  const profile = readJson<Omit<Profile, "dir">>(join(dir, "profile.json"));
  if (profile.schema !== "pipeau.profile.v1" || profile.id !== id) {
    throw new Error(`Manifeste de profil invalide : ${id}`);
  }
  for (const a of profile.rattachements) {
    if (
      !Array.isArray(a.commande) ||
      a.commande.some((c) => typeof c !== "string")
    ) {
      throw new Error(
        `Rattachement ${a.id} : la commande doit être un tableau d'arguments.`,
      );
    }
    if (a.approbation !== "explicite") {
      throw new Error(
        `Rattachement ${a.id} : approbation explicite obligatoire.`,
      );
    }
  }
  return { ...profile, dir };
}

export function listPacks(
  options: LoadOptions = {},
): { id: string; titre: string; dir: string }[] {
  const out: { id: string; titre: string; dir: string }[] = [];
  for (const base of searchDirs("packs", options)) {
    if (!existsSync(base)) continue;
    for (const name of readdirSync(base)) {
      const manifest = join(base, name, "pack.json");
      if (existsSync(manifest) && !out.some((p) => p.id === name)) {
        out.push({
          id: name,
          titre: readJson<PackManifest>(manifest).titre,
          dir: join(base, name),
        });
      }
    }
  }
  return out;
}

export function listProfiles(
  options: LoadOptions = {},
): { id: string; titre: string; dir: string }[] {
  const out: { id: string; titre: string; dir: string }[] = [];
  for (const base of searchDirs("profiles", options)) {
    if (!existsSync(base)) continue;
    for (const name of readdirSync(base)) {
      const manifest = join(base, name, "profile.json");
      if (existsSync(manifest) && !out.some((p) => p.id === name)) {
        out.push({
          id: name,
          titre: readJson<{ titre: string }>(manifest).titre,
          dir: join(base, name),
        });
      }
    }
  }
  return out;
}

const STOP = new Set([
  "le",
  "la",
  "les",
  "de",
  "du",
  "des",
  "un",
  "une",
  "et",
  "en",
  "à",
  "au",
  "aux",
  "the",
  "of",
  "and",
  "a",
  "to",
  "ia",
  "ai",
]);

function words(s: string): string[] {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
}

/** Catalogue entries closest to a free-text query, best first. */
export function searchCatalogue(
  packs: readonly Pack[],
  query: string,
  limit = 8,
): { entry: CatalogueEntry; score: number }[] {
  const q = new Set(words(query));
  if (q.size === 0) return [];
  const scored: { entry: CatalogueEntry; score: number }[] = [];
  for (const pack of packs) {
    for (const family of pack.catalogue?.familles ?? []) {
      for (const entry of family.entrees) {
        const target = new Set(
          words(`${entry.affirmation} ${entry.question} ${entry.preuve}`),
        );
        const head = new Set(words(entry.affirmation));
        let score = 0;
        for (const w of q) {
          if (head.has(w)) score += 3;
          else if (target.has(w)) score += 1;
        }
        if (score > 0)
          scored.push({ entry: { ...entry, famille: family.id }, score });
      }
    }
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}
