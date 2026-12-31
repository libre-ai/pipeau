// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import pkg from "../../package.json";
import claimsSchema from "../../schemas/claims.v1.schema.json";
import reportSchema from "../../schemas/report.v2.schema.json";
import sourcedocSchema from "../../schemas/sourcedoc.v1.schema.json";
import { isLegacyReport, migrateLegacy } from "../core/migrate.ts";
import { findQuote } from "../core/normalize.ts";
import { countLines, renderHtml, renderMarkdown } from "../core/render.ts";
import type { Report, SourceDoc } from "../core/types.ts";
import { verifyAny, verifyReport } from "../core/verify.ts";
import { type IngestOptions, ingest } from "../ingest/index.ts";
import { runAttachment } from "../pack/attach.ts";
import {
  type LoadOptions,
  listPacks,
  listProfiles,
  loadPack,
  loadProfile,
  type Pack,
  searchCatalogue,
} from "../pack/load.ts";
import { calc } from "../scan/calc.ts";
import { checkReferences, extractCitations } from "../scan/citations.ts";
import { scanDocument } from "../scan/index.ts";

export interface IO {
  out(text: string): void;
  err(text: string): void;
}

const OPTIONS = {
  out: { type: "string", short: "o" },
  as: { type: "string" },
  origin: { type: "string" },
  pack: { type: "string", multiple: true },
  "pack-dir": { type: "string", multiple: true },
  profile: { type: "string" },
  "profile-dir": { type: "string", multiple: true },
  online: { type: "boolean" },
  tolerance: { type: "string" },
  source: { type: "string" },
  evidence: { type: "string", multiple: true },
  json: { type: "boolean" },
  format: { type: "string" },
  masquer: { type: "string", multiple: true },
  force: { type: "boolean" },
  approve: { type: "boolean" },
  report: { type: "string" },
  dossier: { type: "string" },
  limit: { type: "string" },
  "allow-private-host": { type: "string", multiple: true },
  help: { type: "boolean", short: "h" },
  version: { type: "boolean", short: "v" },
  // evaluation
  harness: { type: "string" },
  model: { type: "string" },
  lot: { type: "string" },
  cases: { type: "string" },
  "dry-run": { type: "boolean" },
} as const;

const HELP = `pipeau ${pkg.version} : passer les promesses au crible

Usage : pipeau <commande> [options]

  ingest <source>              Chemin ou URL vers un SourceDoc JSON (-o fichier ; --origin adresse ; --as type)
  scan <sourcedoc>             Signaux de vocabulaire, nombres, graphiques, instructions apparentes (--pack ia)
  find <sourcedoc> <texte>     Retrouver un texte ; --tolerance asr|0.85 montre le plus proche
  calc <expression>            Calculer sans interpréteur : pipeau calc "99/(99+999)"
  citations <sourcedoc>        Références citées ; --online pour vérifier qu'elles existent
  verify <fichier.json>        Contrôler affirmations ou rapport (--source sourcedoc ; --evidence autre.json)
  render <rapport.json>        Markdown ou HTML (--format md|html ; --source ; --masquer texte ; -o)
  migrate <ancien.json>        Rapport 1.0 ou 1.1 vers 2 (--source sourcedoc)
  pack list | info <id> | catalogue <requête>
  profile list | info <id> | attach <id> <rattachement> --report r.json --dossier D [--approve]
  schema <sourcedoc|claims|report>
  eval run                     Évaluation sur les lots (voir docs)
  doctor                       Outils optionnels et packs trouvés
  mcp                          Serveur MCP sur stdio

Codes de sortie : 0 succès, 1 contrôle échoué, 2 usage ou erreur.
`;

class UsageError extends Error {}

function readJsonFile<T>(path: string): T {
  if (!existsSync(path)) throw new UsageError(`Fichier introuvable : ${path}`);
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function loadSource(path: string | undefined): SourceDoc {
  if (!path) throw new UsageError("Option --source <sourcedoc.json> requise.");
  const doc = readJsonFile<SourceDoc>(path);
  if (doc.schema !== "pipeau.sourcedoc.v1")
    throw new UsageError(`${path} n'est pas un SourceDoc pipeau.`);
  return doc;
}

function emit(
  io: IO,
  value: unknown,
  out: string | undefined,
  summary?: string,
): void {
  const text = `${JSON.stringify(value, null, 2)}\n`;
  if (out) {
    writeFileSync(out, text, "utf8");
    if (summary) io.err(`${summary}\n`);
  } else {
    io.out(text);
  }
}

function toolPresent(
  bin: string,
  args: string[] = ["--version"],
): string | undefined {
  const run = spawnSync(bin, args, {
    encoding: "utf8",
    shell: false,
    timeout: 8000,
  });
  if (run.error || run.status !== 0) return undefined;
  return (run.stdout || run.stderr).split("\n")[0]?.trim() || "présent";
}

function packsFor(
  values: { pack?: string[] | undefined } & Record<string, unknown>,
  load: LoadOptions,
): Pack[] {
  const ids = values.pack && values.pack.length > 0 ? values.pack : ["general"];
  const seen = new Set<string>();
  const out: Pack[] = [];
  for (const id of ids) {
    for (const p of loadPack(id, load)) {
      if (!seen.has(p.manifest.id)) {
        seen.add(p.manifest.id);
        out.push(p);
      }
    }
  }
  return out;
}

const STATUT = { accepte: "ACCEPTÉ", a_lire: "À LIRE", rejete: "REJETÉ" };

function toleranceOf(
  value: string | undefined,
): { tolerance: { threshold: number } } | undefined {
  if (value === undefined) return undefined;
  if (value === "asr") return { tolerance: { threshold: 0.88 } };
  const n = Number(value);
  if (Number.isFinite(n) && n > 0.5 && n <= 1)
    return { tolerance: { threshold: n } };
  throw new UsageError("--tolerance : « asr » ou un seuil entre 0,5 et 1.");
}

export async function run(argv: string[], io: IO): Promise<number> {
  try {
    const { values, positionals } = parseArgs({
      args: argv,
      options: OPTIONS,
      allowPositionals: true,
      strict: true,
    });
    const [command, ...rest] = positionals;
    if (values.version) {
      io.out(`${pkg.version}\n`);
      return 0;
    }
    if (values.help || command === undefined || command === "help") {
      io.out(HELP);
      return 0;
    }
    const load: LoadOptions = {
      packDirs: values["pack-dir"] ?? [],
      profileDirs: values["profile-dir"] ?? [],
    };
    const net = values["allow-private-host"]
      ? { allowPrivateHosts: values["allow-private-host"] }
      : undefined;

    switch (command) {
      case "ingest": {
        const source = rest[0];
        if (!source) throw new UsageError("ingest <chemin|url>");
        const doc = await ingest(source, {
          ...(values.as
            ? { as: values.as as NonNullable<IngestOptions["as"]> }
            : {}),
          ...(values.origin ? { origin: values.origin } : {}),
          ...(net ? { net } : {}),
        });
        emit(
          io,
          doc,
          values.out,
          `${doc.id} : ${doc.kind}, ${doc.segments.length} segment(s), ${doc.avertissements.length} avertissement(s)${doc.images_non_lues ? `, ${doc.images_non_lues} image(s) non lue(s)` : ""}.`,
        );
        for (const w of doc.avertissements) io.err(`attention : ${w}\n`);
        return 0;
      }
      case "scan": {
        const doc = loadSource(rest[0]);
        const lexicons = packsFor(values, load).flatMap((p) =>
          p.lexicon ? [p.lexicon] : [],
        );
        const result = scanDocument(doc, lexicons);
        emit(
          io,
          result,
          values.out,
          `${result.signaux.length} signal(aux), ${result.nombres.length} contrôle(s) numérique(s), ${result.graphiques.length} remarque(s) de graphique, ${result.instructions_apparentes.length} instruction(s) apparente(s).`,
        );
        return 0;
      }
      case "find": {
        const doc = loadSource(rest[0]);
        const text = rest.slice(1).join(" ");
        if (!text) throw new UsageError("find <sourcedoc> <texte>");
        const opts = toleranceOf(values.tolerance);
        const match = findQuote(doc, text, opts ?? {});
        const located = match.segments.map((id) => {
          const s = doc.segments.find((x) => x.id === id);
          return {
            segment_id: id,
            locator: s?.locator,
            role: s?.role,
            provenance: s?.provenance,
          };
        });
        emit(
          io,
          {
            trouve: match.found,
            approche: match.approximate,
            similarite: match.score,
            ...(match.closest
              ? {
                  passage_proche: match.closest.passage,
                  ecart: {
                    omis_de_la_source: match.closest.extra,
                    absent_de_la_source: match.closest.missing,
                  },
                }
              : {}),
            ...(match.omitted ? { avec_coupe: true, omis: match.omitted } : {}),
            occurrences: match.occurrences,
            peu_discriminante: match.weak,
            a_trancher: match.doubts,
            a_cheval: match.crossSegment,
            segments: located,
          },
          undefined,
        );
        return match.found ? 0 : 1;
      }
      case "calc": {
        const expr = rest.join(" ");
        if (!expr) throw new UsageError('calc "<expression>"');
        const value = calc(expr);
        io.out(`${Number.parseFloat(value.toPrecision(12))}\n`);
        return 0;
      }
      case "citations": {
        const doc = loadSource(rest[0]);
        const result = extractCitations(doc);
        if (values.online)
          result.verifications = await checkReferences(
            result,
            net ? { net } : {},
          );
        emit(
          io,
          result,
          values.out,
          `${result.references.length} référence(s), ${result.problemes.length} problème(s)${result.verifications ? `, ${result.verifications.filter((v) => v.existe === "non").length} inexistante(s)` : ""}.`,
        );
        return 0;
      }
      case "verify": {
        const file = rest[0];
        if (!file)
          throw new UsageError(
            "verify <fichier.json> --source <sourcedoc.json>",
          );
        const doc = loadSource(values.source);
        const evidence = new Map<string, SourceDoc>();
        for (const path of values.evidence ?? []) {
          const e = readJsonFile<SourceDoc>(path);
          evidence.set(e.id, e);
        }
        const value = readJsonFile<unknown>(file);
        if (isLegacyReport(value)) {
          io.err(
            "Rapport au format 1.x : le convertir avec `pipeau migrate` avant de le contrôler.\n",
          );
          return 1;
        }
        const find = toleranceOf(values.tolerance);
        const result = verifyAny(value, doc, {
          evidence,
          ...(find ? { find } : {}),
        });
        if (values.json) {
          io.out(`${JSON.stringify(result, null, 2)}\n`);
        } else {
          const s = result.stats;
          io.out(
            `${STATUT[result.statut]} (${result.schema})\n${countLines(s).join("\n")}\n`,
          );
          for (const a of result.affirmations.filter(
            (x) => x.etat === "a_lire",
          ))
            io.out(
              `à lire ${a.where} (${a.id}) : repose sur une citation ou des passages coupés, peu discriminants ou à trancher, non tenus pour vérifiés.\n`,
            );
          for (const f of result.findings)
            io.out(
              `${f.severity === "error" ? "erreur" : "avertissement"} [${f.code}] ${f.where} : ${f.message}\n`,
            );
        }
        return { accepte: 0, rejete: 1, a_lire: 3 }[result.statut];
      }
      case "render": {
        const file = rest[0];
        if (!file)
          throw new UsageError(
            "render <rapport.json> [--source sourcedoc.json]",
          );
        const report = readJsonFile<Report>(file);
        let source: SourceDoc | undefined;
        let verification: ReturnType<typeof verifyReport> | undefined;
        if (values.source) {
          source = loadSource(values.source);
          const evidence = new Map<string, SourceDoc>();
          for (const path of values.evidence ?? []) {
            const e = readJsonFile<SourceDoc>(path);
            evidence.set(e.id, e);
          }
          const find = toleranceOf(values.tolerance);
          verification = verifyReport(report, source, {
            evidence,
            ...(find ? { find } : {}),
          });
          if (!verification.ok && !values.force) {
            io.err(
              "Rapport rejeté par le contrôle mécanique, rendu refusé (--force pour passer outre) :\n",
            );
            for (const f of verification.findings.filter(
              (x) => x.severity === "error",
            ))
              io.err(`  [${f.code}] ${f.where} : ${f.message}\n`);
            return 1;
          }
        }
        const opts = {
          ...(source ? { source } : {}),
          ...(verification ? { verification } : {}),
          ...(values.masquer ? { masquer: values.masquer } : {}),
        };
        const format = values.format ?? "md";
        if (format !== "md" && format !== "html")
          throw new UsageError("--format : md ou html.");
        const text =
          format === "html"
            ? renderHtml(report, opts)
            : renderMarkdown(report, opts);
        if (values.out) writeFileSync(values.out, text, "utf8");
        else io.out(text);
        return 0;
      }
      case "migrate": {
        const file = rest[0];
        if (!file)
          throw new UsageError(
            "migrate <ancien.json> --source <sourcedoc.json>",
          );
        const legacy = readJsonFile<unknown>(file);
        if (!isLegacyReport(legacy))
          throw new UsageError("Ce fichier n'est pas un rapport 1.0 ou 1.1.");
        const { report, introuvables } = migrateLegacy(
          legacy,
          loadSource(values.source),
          values.pack?.[0] ? { pack: values.pack[0] } : {},
        );
        if (introuvables.length > 0) {
          io.err(
            `Citations introuvables dans la source, migration refusée :\n${introuvables.map((c) => `  - ${c}`).join("\n")}\n`,
          );
          return 1;
        }
        emit(
          io,
          report,
          values.out,
          `${report.affirmations.length} affirmation(s) migrée(s).`,
        );
        return 0;
      }
      case "pack": {
        const [sub, arg] = rest;
        if (sub === "list") {
          for (const p of listPacks(load)) io.out(`${p.id}\t${p.titre}\n`);
          return 0;
        }
        if (sub === "info") {
          if (!arg) throw new UsageError("pack info <id>");
          const packs = loadPack(arg, load);
          emit(
            io,
            packs.map((p) => ({
              ...p.manifest,
              signaux_lexique: p.lexicon?.signaux.length ?? 0,
              familles: p.catalogue?.familles.length ?? 0,
              entrees:
                p.catalogue?.familles.reduce(
                  (n, f) => n + f.entrees.length,
                  0,
                ) ?? 0,
            })),
            undefined,
          );
          return 0;
        }
        if (sub === "catalogue") {
          const query = rest.slice(1).join(" ");
          if (!query)
            throw new UsageError("pack catalogue <requête> [--pack ia]");
          const packs = packsFor(
            { pack: values.pack?.length ? values.pack : ["ia"] },
            load,
          );
          const hits = searchCatalogue(
            packs,
            query,
            values.limit ? Number(values.limit) : 8,
          );
          emit(
            io,
            hits.map((h) => ({ score: h.score, ...h.entry })),
            undefined,
          );
          return hits.length > 0 ? 0 : 1;
        }
        throw new UsageError("pack list | info <id> | catalogue <requête>");
      }
      case "profile": {
        const [sub, id, attachmentId] = rest;
        if (sub === "list") {
          for (const p of listProfiles(load)) io.out(`${p.id}\t${p.titre}\n`);
          return 0;
        }
        if (sub === "info") {
          if (!id) throw new UsageError("profile info <id>");
          const { dir: _dir, ...profile } = loadProfile(id, load);
          emit(io, profile, undefined);
          return 0;
        }
        if (sub === "attach") {
          if (!id || !attachmentId)
            throw new UsageError(
              "profile attach <profil> <rattachement> --report r.json --dossier D [--approve]",
            );
          const profile = loadProfile(id, load);
          const outcome = runAttachment(
            profile,
            attachmentId,
            {
              ...(values.report ? { rapport: values.report } : {}),
              ...(values.dossier ? { dossier: values.dossier } : {}),
            },
            values.approve === true,
          );
          if (outcome.status === "refuse_sans_approbation") {
            io.err(
              `Commande déclarée par le profil ${id}, non exécutée sans approbation explicite :\n  ${outcome.command.join(" ")}\nRelancer avec --approve pour l'exécuter.\n`,
            );
            return 1;
          }
          io.out(outcome.stdout ?? "");
          io.err(outcome.stderr ?? "");
          return outcome.exitCode === 0 ? 0 : 1;
        }
        throw new UsageError(
          "profile list | info <id> | attach <id> <rattachement> ...",
        );
      }
      case "schema": {
        const name = rest[0];
        const map: Record<string, unknown> = {
          sourcedoc: sourcedocSchema,
          claims: claimsSchema,
          report: reportSchema,
        };
        if (!name || !(name in map))
          throw new UsageError("schema <sourcedoc|claims|report>");
        emit(io, map[name], undefined);
        return 0;
      }
      case "doctor": {
        const tools = {
          bun: toolPresent("bun"),
          "yt-dlp": toolPresent("yt-dlp"),
          ffmpeg: toolPresent("ffmpeg", ["-version"]),
        };
        const packs = listPacks(load).map((p) => p.id);
        const profiles = listProfiles(load).map((p) => p.id);
        emit(
          io,
          {
            version: pkg.version,
            runtime:
              typeof Bun !== "undefined"
                ? `bun ${Bun.version}`
                : `node ${process.versions.node}`,
            outils_optionnels: tools,
            packs,
            profils: profiles,
            note: "yt-dlp : sous-titres YouTube. ffmpeg : phase ultérieure.",
          },
          undefined,
        );
        return 0;
      }
      case "eval": {
        const { runEvalCommand } = await import("../eval/command.ts");
        return await runEvalCommand(rest, values, io);
      }
      case "mcp": {
        const { serveMcp } = await import("../mcp/server.ts");
        await serveMcp();
        return 0;
      }
      default:
        throw new UsageError(`Commande inconnue : ${command}`);
    }
  } catch (error) {
    io.err(
      `pipeau : ${error instanceof Error ? error.message : String(error)}\n`,
    );
    return 2;
  }
}
