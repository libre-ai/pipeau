// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { spawnSync } from "node:child_process";
import { isAbsolute, resolve } from "node:path";
import type { Profile, ProfileAttachment } from "./load.ts";

export interface AttachInput {
  rapport?: string;
  dossier?: string;
}

/** Placeholders are replaced only when they make up a whole argument, never inside a larger string. */
export function expandCommand(
  attachment: ProfileAttachment,
  input: AttachInput,
): string[] {
  const values: Record<string, string | undefined> = {
    "{rapport}":
      input.rapport !== undefined
        ? isAbsolute(input.rapport)
          ? input.rapport
          : resolve(input.rapport)
        : undefined,
    "{dossier}": input.dossier,
  };
  return attachment.commande.map((arg) => {
    if (arg in values) {
      const v = values[arg];
      if (v === undefined) throw new Error(`Valeur manquante pour ${arg}.`);
      if (v.startsWith("-"))
        throw new Error(
          `Valeur refusée pour ${arg} : elle commence par « - ».`,
        );
      return v;
    }
    if (/\{[a-z]+\}/.test(arg))
      throw new Error(`Marqueur inconnu dans l'argument : ${arg}`);
    return arg;
  });
}

export interface AttachOutcome {
  command: string[];
  status: "refuse_sans_approbation" | "execute";
  exitCode?: number;
  stdout?: string;
  stderr?: string;
}

/**
 * Run a command declared by a profile. It never runs without an explicit approval from the person,
 * and it never goes through a shell.
 */
export function runAttachment(
  profile: Profile,
  attachmentId: string,
  input: AttachInput,
  approved: boolean,
  cwd: string = process.cwd(),
): AttachOutcome {
  const attachment = profile.rattachements.find((a) => a.id === attachmentId);
  if (!attachment)
    throw new Error(
      `Rattachement inconnu dans ${profile.id} : ${attachmentId}`,
    );
  const command = expandCommand(attachment, input);
  if (!approved) return { command, status: "refuse_sans_approbation" };
  const [bin, ...args] = command;
  if (bin === undefined) throw new Error("Commande vide.");
  const run = spawnSync(bin, args, {
    encoding: "utf8",
    shell: false,
    cwd,
    timeout: 60_000,
  });
  if (run.error) throw new Error(`Commande impossible : ${run.error.message}`);
  return {
    command,
    status: "execute",
    exitCode: run.status ?? -1,
    stdout: run.stdout,
    stderr: run.stderr,
  };
}
