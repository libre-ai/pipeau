// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { createHash } from "node:crypto";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import claimsSchema from "../../schemas/claims.v1.schema.json";
import reportSchema from "../../schemas/report.v2.schema.json";
import sourcedocSchema from "../../schemas/sourcedoc.v1.schema.json";
import type { Claims, Finding, Report, SourceDoc } from "./types.ts";

// ajv ships CommonJS default exports; unwrap whichever shape the runtime hands over.
const AjvCtor = ((Ajv2020 as unknown as { default?: unknown }).default ??
  Ajv2020) as typeof Ajv2020;
const addFormatsFn = ((addFormats as unknown as { default?: unknown })
  .default ?? addFormats) as typeof addFormats;

const ajv = new AjvCtor({ allErrors: true, strict: false });
addFormatsFn(ajv);

const validators = {
  "pipeau.sourcedoc.v1": ajv.compile(sourcedocSchema),
  "pipeau.claims.v1": ajv.compile(claimsSchema),
  "pipeau.report.v2": ajv.compile(reportSchema),
} as const;

export type SchemaId = keyof typeof validators;

export function isSchemaId(value: unknown): value is SchemaId {
  return typeof value === "string" && value in validators;
}

/** Schema violations as findings. Empty when the value conforms. */
export function validateSchema(id: SchemaId, value: unknown): Finding[] {
  const validate = validators[id];
  if (validate(value)) return [];
  return (validate.errors ?? []).map((e) => ({
    severity: "error" as const,
    code: "schema",
    where: e.instancePath === "" ? "/" : e.instancePath,
    message: `${e.message ?? "invalid"}${
      e.params && Object.keys(e.params).length > 0
        ? ` ${JSON.stringify(e.params)}`
        : ""
    }`,
  }));
}

export function sha256Hex(data: Uint8Array | string): string {
  return createHash("sha256").update(data).digest("hex");
}

export type { Claims, Report, SourceDoc };
