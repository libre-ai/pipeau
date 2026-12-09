// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, test } from "bun:test";
import type { Segment } from "../src/core/types.ts";
import { calc, decimalsOf, parseNumber } from "../src/scan/calc.ts";
import { scanNumbers } from "../src/scan/numbers.ts";

describe("parseNumber", () => {
  test("reads French and English notations", () => {
    expect(parseNumber("1 098")).toBe(1098);
    expect(parseNumber("1 098")).toBe(1098);
    expect(parseNumber("1,098")).toBe(1098);
    expect(parseNumber("9,02")).toBe(9.02);
    expect(parseNumber("9.02")).toBe(9.02);
    expect(parseNumber("1.098.000")).toBe(1098000);
    expect(parseNumber("1.234,56")).toBe(1234.56);
    expect(parseNumber("1,234.56")).toBe(1234.56);
    expect(parseNumber("abc")).toBeUndefined();
    expect(parseNumber("")).toBeUndefined();
  });
  test("counts written decimals", () => {
    expect(decimalsOf("9,02")).toBe(2);
    expect(decimalsOf("1 098")).toBe(0);
    expect(decimalsOf("99")).toBe(0);
    expect(decimalsOf("x")).toBe(0);
  });
});

describe("calc", () => {
  test("evaluates arithmetic with precedence, powers, percent and French operators", () => {
    expect(calc("99/(99+999)")).toBeCloseTo(0.0901639, 6);
    expect(calc("2+3*4")).toBe(14);
    expect(calc("(2+3)*4")).toBe(20);
    expect(calc("50%")).toBe(0.5);
    expect(calc("2^3^2")).toBe(512);
    expect(calc("-3+5")).toBe(2);
    expect(calc("+4")).toBe(4);
    expect(calc("1 098 / 2")).toBe(549);
    expect(calc("10 x 2 ÷ 4")).toBe(5);
    expect(calc("10 × 3")).toBe(30);
    expect(calc("7-2")).toBe(5);
  });
  test("refuses anything that is not arithmetic", () => {
    expect(() => calc("1/0")).toThrow("Division par zéro");
    expect(() => calc("2+")).toThrow();
    expect(() => calc("(1+2")).toThrow("Parenthèse");
    expect(() => calc("process.exit(1)")).toThrow();
    expect(() => calc("1 + a")).toThrow();
    expect(() => calc("")).toThrow();
    expect(() => calc("1 )")).toThrow("superflue");
  });
});

const seg = (id: string, text: string): Segment => ({
  id,
  text,
  locator: { char_start: 0 },
  role: "corps",
  provenance: "extrait",
});

describe("scanNumbers", () => {
  test("confirms a percentage that matches its counts", () => {
    const r = scanNumbers([
      seg("s0001", "99 alertes sur 1 098 sont de vraies alertes, soit 9,02 %."),
    ]);
    expect(r).toHaveLength(1);
    expect(r[0]?.kind).toBe("calcul_concordant");
  });
  test("flags a percentage that its own counts contradict", () => {
    const r = scanNumbers([
      seg(
        "s0001",
        "99 alertes sur 100 correspondent à un événement, soit 9,02 %.",
      ),
    ]);
    expect(r[0]?.kind).toBe("ecart_calcul");
    expect(r[0]?.calcule).toBeCloseTo(99, 5);
  });
  test("flags a percentage with no counts, and ignores schedules", () => {
    const r = scanNumbers([
      seg("s0001", "Il détecte 99 % des événements."),
      seg("s0002", "Support 24/7 et 1/2 tarif."),
    ]);
    expect(r.map((x) => x.kind)).toEqual(["pourcentage_sans_effectif"]);
  });
  test("handles a slash ratio and several percentages", () => {
    const r = scanNumbers([
      seg("s0001", "Résultat 45/90 soit 50 % et 12 % ailleurs."),
    ]);
    expect(r.map((x) => x.kind).sort()).toEqual([
      "calcul_concordant",
      "ecart_calcul",
    ]);
  });
  test("segments without a percentage produce nothing", () => {
    expect(scanNumbers([seg("s0001", "Rien à signaler ici.")])).toEqual([]);
  });
});
