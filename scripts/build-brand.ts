/**
 * Dessine l'oiseau candidat de Pipeau : un oiseau origami à facettes, dans la direction
 * artistique du site libre-ia.fr (papier, nuit, facettes d'une seule teinte). Dessin original,
 * sans aucun tracé repris du martinet ni des espèces de Libre IA. Sortie : brand/candidate/*.svg.
 * Statut : candidat non publié (voir brand/candidate/README.md).
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type P = readonly [number, number];

const PT: Record<string, P> = {
  A: [206, 86],
  B: [178, 72],
  C: [181, 96],
  D: [150, 52],
  E: [122, 66],
  F: [146, 108],
  G: [170, 134],
  H: [128, 152],
  I: [92, 142],
  J: [98, 80],
  K: [60, 112],
  L: [12, 152],
  M: [28, 170],
  N: [72, 152],
  P: [112, 114],
  T1: [140, 34],
  T2: [128, 40],
  W: [60, 96],
};

// Facettes : [sommets, teinte 1 (clair) à 5 (ombre), ou "bec" / "aile"]
const FACETS: readonly (readonly [
  readonly string[],
  number | "bec" | "aile",
])[] = [
  [["E", "D", "F"], 1],
  [["D", "B", "F"], 2],
  [["B", "C", "F"], 3],
  [["B", "A", "C"], "bec"],
  [["E", "J", "P"], 2],
  [["E", "P", "F"], 3],
  [["F", "P", "G"], 1],
  [["G", "P", "H"], 2],
  [["P", "I", "H"], 4],
  [["J", "K", "P"], "aile"],
  [["K", "I", "P"], 5],
  [["K", "L", "N"], 4],
  [["L", "M", "N"], 5],
  [["K", "N", "I"], 3],
  [["D", "T1", "T2"], 3],
  [["T2", "E", "D"], 2],
  [["J", "W", "K"], 4],
];

const SHADES = ["#b6f2f1", "#5edada", "#00bfc0", "#009798", "#006b6c"] as const;
const THEMES = {
  clair: { encre: "#15213b", oeil: "#ffffff", bec: "#eeb154", aile: "#15213b" },
  sombre: {
    encre: "#e9eef6",
    oeil: "#121b31",
    bec: "#d09945",
    aile: "#0a1020",
  },
} as const;

const pts = (names: readonly string[]): string =>
  names.map((n) => (PT[n] as P).join(",")).join(" ");

export function drawBird(theme: keyof typeof THEMES): string {
  const t = THEMES[theme];
  const facets = FACETS.map(([names, tone]) => {
    const fill =
      tone === "bec"
        ? t.bec
        : tone === "aile"
          ? t.aile
          : (SHADES[(tone as number) - 1] as string);
    return `<polygon points="${pts(names)}" fill="${fill}" stroke="${t.encre}" stroke-width="1.5" stroke-linejoin="round"/>`;
  }).join("\n  ");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 200" role="img" aria-labelledby="t">
  <title id="t">Pipeau, un oiseau origami qui ne vient pas à l'appeau</title>
  ${facets}
  <circle cx="153" cy="74" r="4.5" fill="${t.oeil}" stroke="${t.encre}" stroke-width="1.5"/>
  <circle cx="154.2" cy="74" r="1.8" fill="${t.encre}"/>
  <g stroke="${t.encre}" stroke-width="2.5" stroke-linecap="round" fill="none">
    <path d="M118 152 L116 186"/><path d="M134 150 L136 186"/>
    <path d="M84 186 L172 186"/>
  </g>
</svg>
`;
}

if (import.meta.main) {
  const dir = join(import.meta.dir, "..", "brand", "candidate");
  mkdirSync(dir, { recursive: true });
  for (const theme of ["clair", "sombre"] as const) {
    writeFileSync(join(dir, `pipeau-oiseau-${theme}.svg`), drawBird(theme));
  }
  console.log("brand/candidate/pipeau-oiseau-{clair,sombre}.svg");
}
