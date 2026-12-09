// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Parse a number written the French or English way: "1 098", "1,098", "9,02", "9.02".
 * Returns undefined when the text is not a plain number.
 */
export function parseNumber(raw: string): number | undefined {
  const s = raw.replace(/[\s  ]/g, "");
  if (!/^[+-]?\d[\d.,]*$/.test(s)) return undefined;
  const dots = (s.match(/\./g) ?? []).length;
  const commas = (s.match(/,/g) ?? []).length;
  let normalized = s;
  if (dots > 0 && commas > 0) {
    const decimal = s.lastIndexOf(".") > s.lastIndexOf(",") ? "." : ",";
    const thousands = decimal === "." ? "," : ".";
    normalized = s.split(thousands).join("").replace(decimal, ".");
  } else if (commas > 0) {
    normalized = /^[+-]?\d{1,3}(,\d{3})+$/.test(s)
      ? s.replace(/,/g, "")
      : s.replace(",", ".");
  } else if (dots > 1) {
    normalized = /^[+-]?\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s;
  }
  const value = Number(normalized);
  return Number.isFinite(value) ? value : undefined;
}

/** Number of decimals written in a numeric literal ("9,02" gives 2, "1 098" gives 0). */
export function decimalsOf(raw: string): number {
  const value = parseNumber(raw);
  if (value === undefined || Number.isInteger(value)) return 0;
  const m = /[.,](\d+)$/.exec(raw.replace(/[\s  ]/g, ""));
  return m?.[1]?.length ?? 0;
}

type Token =
  | { t: "num"; v: number }
  | { t: "op"; v: "+" | "-" | "*" | "/" | "^" | "%" | "(" | ")" };

function tokenize(input: string): Token[] {
  const out: Token[] = [];
  const re = /\s*(?:(\d[\d\s.,]*\d|\d)|([+\-*/^%()×÷x]))/gy;
  let pos = 0;
  while (pos < input.length) {
    re.lastIndex = pos;
    const m = re.exec(input);
    if (!m) {
      if (input.slice(pos).trim() === "") break;
      throw new Error(
        `Caractère inattendu à la position ${pos} : « ${input.slice(pos, pos + 8)} »`,
      );
    }
    pos = re.lastIndex;
    if (m[1] !== undefined) {
      const v = parseNumber(m[1]);
      if (v === undefined) throw new Error(`Nombre illisible : ${m[1]}`);
      out.push({ t: "num", v });
    } else {
      const op = m[2] === "×" || m[2] === "x" ? "*" : m[2] === "÷" ? "/" : m[2];
      out.push({ t: "op", v: op as "+" });
    }
  }
  return out;
}

/**
 * Evaluate an arithmetic expression: + - * / ^, parentheses, postfix %.
 * No identifiers, no code: a tiny recursive-descent parser.
 */
export function calc(expression: string): number {
  const tokens = tokenize(expression);
  let i = 0;
  const peek = (): Token | undefined => tokens[i];
  const takeOp = (v: string): boolean => {
    const t = peek();
    if (t?.t === "op" && t.v === v) {
      i += 1;
      return true;
    }
    return false;
  };
  const primary = (): number => {
    if (takeOp("(")) {
      const v = sum();
      if (!takeOp(")")) throw new Error("Parenthèse fermante attendue.");
      return v;
    }
    if (takeOp("-")) return -power();
    if (takeOp("+")) return power();
    const t = peek();
    if (t?.t !== "num") throw new Error("Nombre attendu.");
    i += 1;
    return t.v;
  };
  const postfix = (): number => {
    let v = primary();
    while (takeOp("%")) v /= 100;
    return v;
  };
  const power = (): number => {
    const base = postfix();
    if (takeOp("^")) return base ** power();
    return base;
  };
  const product = (): number => {
    let v = power();
    for (;;) {
      if (takeOp("*")) v *= power();
      else if (takeOp("/")) {
        const d = power();
        if (d === 0) throw new Error("Division par zéro.");
        v /= d;
      } else return v;
    }
  };
  const sum = (): number => {
    let v = product();
    for (;;) {
      if (takeOp("+")) v += product();
      else if (takeOp("-")) v -= product();
      else return v;
    }
  };
  const result = sum();
  if (i !== tokens.length)
    throw new Error("Expression incomplète ou superflue.");
  return result;
}
