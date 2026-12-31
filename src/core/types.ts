// SPDX-FileCopyrightText: 2026 Libre AI contributors
// SPDX-License-Identifier: Apache-2.0

/** Where a segment sits in its source. Every field is optional; at least one is set. */
export interface Locator {
  page?: number;
  slide?: number;
  /** Seconds from the start of a recording. */
  t_start?: number;
  t_end?: number;
  char_start?: number;
  char_end?: number;
  chart_id?: string;
  heading?: string;
}

export type SegmentRole =
  | "corps"
  | "titre"
  | "note"
  | "alt"
  | "legende"
  | "donnee_graphique"
  | "commentaire"
  | "reference"
  | "metadonnee";

/** `extrait` is checkable word for word; `lu_par_modele` comes from an image or OCR. */
export type Provenance = "extrait" | "lu_par_modele";

export interface Segment {
  id: string;
  text: string;
  locator: Locator;
  role: SegmentRole;
  provenance: Provenance;
  /** Text that a reader would not see (hidden, zero size, white on white, metadata). */
  masque?: boolean;
  /**
   * Footnote marks, as [start, length] in `text`: digits the page layout shows small and
   * raised after a word. A quotation may leave them out.
   */
  appels?: [number, number][];
}

export type SourceKind =
  | "url"
  | "pdf"
  | "pptx"
  | "docx"
  | "transcript"
  | "markdown"
  | "text";

export interface SourceDoc {
  schema: "pipeau.sourcedoc.v1";
  id: string;
  kind: SourceKind;
  origin: string;
  captured_at: string;
  sha256: string;
  language?: string;
  title?: string;
  segments: Segment[];
  avertissements: string[];
  /** Images that carry no extractable text and were not read. */
  images_non_lues?: number;
}

export const SOUTIENS = [
  "SUPPORTED",
  "PARTIAL",
  "UNSUPPORTED",
  "CONTRADICTED",
  "UNCHECKABLE",
] as const;
export type Soutien = (typeof SOUTIENS)[number];

export const DRAPEAUX = [
  "WRONG_DENOMINATOR",
  "NO_BASELINE",
  "DEMO_AS_PRODUCTION",
  "SCOPE_WIDENED",
  "SOURCE_DOES_NOT_SAY_THIS",
  "COMPONENT_TO_SYSTEM",
  "STALE_VERSION",
  "SELF_REPORTED_ONLY",
] as const;
export type Drapeau = (typeof DRAPEAUX)[number];

export const TYPES_AFFIRMATION = [
  "capacite",
  "architecture",
  "engagement",
  "hypothese",
  "marketing",
  "chiffre",
] as const;
export type TypeAffirmation = (typeof TYPES_AFFIRMATION)[number];

export const NATURES_PREUVE = [
  "empirique",
  "documentaire",
  "architecturale",
  "formelle",
  "juridique",
] as const;
export type NaturePreuve = (typeof NATURES_PREUVE)[number];

export const NIVEAUX_PREUVE = [
  "E0",
  "E1",
  "E2",
  "E3",
  "E4",
  "E5",
  "E6",
] as const;
export type NiveauPreuve = (typeof NIVEAUX_PREUVE)[number];

export interface Preuve {
  source: string;
  /** Id of an ingested SourceDoc that holds the passage; enables the mechanical check. */
  source_id?: string;
  passage: string;
  nature: NaturePreuve;
  origine: string;
  limite: string;
  niveau?: NiveauPreuve;
}

export interface Couverture {
  /** What was read. */
  lu: string;
  non_lu: string[];
  images_non_lues: number;
  /** `questions_seules` when no evidence could be searched. */
  mode: "complet" | "questions_seules";
}

export interface Affirmation {
  id: string;
  citation: string;
  segment_id: string;
  type: TypeAffirmation;
  decision_en_jeu: string;
  soutien: Soutien;
  drapeaux: Drapeau[];
  motif: string;
  preuves: Preuve[];
  alternative: string;
  prochaine_action: string;
  reexaminer_si: string;
  /** Question to put to whoever can settle it; required when the support is open. */
  question?: string;
}

export interface Harnais {
  nom: string;
  version?: string;
  modele?: string;
}

export interface Report {
  schema: "pipeau.report.v2";
  date: string;
  objet: string;
  decision: string;
  langue: string;
  source: { sha256: string; origine: string; kind: SourceKind };
  harnais?: Harnais;
  pack: string;
  profil?: string;
  couverture: Couverture;
  affirmations: Affirmation[];
}

export interface Claim {
  id: string;
  citation: string;
  segment_id: string;
  type: TypeAffirmation;
  decision_en_jeu: string;
  signaux?: string[];
}

export interface Claims {
  schema: "pipeau.claims.v1";
  source_sha256: string;
  couverture: Couverture;
  claims: Claim[];
}

export type Severity = "error" | "warning";

export interface Finding {
  severity: Severity;
  code: string;
  where: string;
  message: string;
  /** For a cut quotation: the source text left out between its fragments. */
  omis?: string[];
  /** For a weakly discriminating quotation: how many times it reads in the source. */
  occurrences?: number;
  /** For a quotation the control cannot decide: why. */
  raisons?: string[];
}

export interface VerifyResult {
  ok: boolean;
  schema: string;
  findings: Finding[];
  /**
   * `a_lire`: nothing is refused, but some affirmation rests on a cut or weakly
   * discriminating quotation, so the report is not accepted as it stands.
   */
  statut: "accepte" | "a_lire" | "rejete";
  affirmations: { id: string; where: string; etat: EtatAffirmation }[];
  stats: {
    items: number;
    /** Verified: continuous and discriminating quotations only. */
    citations_ok: number;
    citations_coupe: number;
    citations_faibles: number;
    /** Found, but the control cannot decide a spelling or a case. */
    citations_incertaines: number;
    citations_missing: number;
    passages_ok: number;
    passages_coupe: number;
    passages_faibles: number;
    passages_incertains: number;
    passages_missing: number;
    passages_unchecked: number;
  };
}

export type EtatAffirmation = "verifiee" | "a_lire" | "refusee";
