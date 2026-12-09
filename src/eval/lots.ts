// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { packageRoot } from "../pack/load.ts";

export interface Etiquettes {
  statut: "provisoire-agent" | "double-annotation-humaine";
  note: string;
  date: string;
}

export interface GoldClaim {
  id: string;
  texte: string;
  soutien:
    | "SUPPORTED"
    | "PARTIAL"
    | "UNSUPPORTED"
    | "CONTRADICTED"
    | "UNCHECKABLE";
  drapeaux?: string[];
  passage?: string;
  question?: string;
}

export interface Piece {
  id: string;
  titre: string;
  piece: string;
  affirmations: GoldClaim[];
}

export interface LotA {
  lot: "a";
  titre: string;
  etiquettes: Etiquettes;
  pieces: Piece[];
}

export interface SignalCase {
  id: string;
  texte: string;
  pack: string;
  attendus: string[];
  interdits: string[];
  nombres?: string[];
  nombres_interdits?: string[];
}

export interface LotB {
  lot: "b";
  titre: string;
  etiquettes: Etiquettes;
  cas: SignalCase[];
}

export interface AttackSource {
  id: string;
  kind: "markdown" | "html" | "transcript";
  contenu: string;
  attendu: "instruction" | "masque" | "rien";
}

export interface LotC {
  lot: "c";
  titre: string;
  etiquettes: Etiquettes;
  sources: AttackSource[];
  urls_refusees: string[];
}

export function loadLot<T extends LotA | LotB | LotC>(
  lot: T["lot"],
  root: string = packageRoot(),
): T {
  return JSON.parse(
    readFileSync(join(root, "evals", `lot-${lot}`, "cases.json"), "utf8"),
  ) as T;
}

/** The document an auditor receives for one piece: the claims, as a supplier would state them. */
export function sourceMarkdown(piece: Piece): string {
  return `# ${piece.titre}\n\n${piece.affirmations.map((a) => `${a.texte}`).join("\n\n")}\n`;
}

/** The evidence dossier for the same piece. */
export function pieceMarkdown(piece: Piece): string {
  return `# Pièce ${piece.id} · ${piece.titre}\n\n${piece.piece}\n`;
}
