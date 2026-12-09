<!-- SPDX-FileCopyrightText: 2026 Libre AI contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Verdicts et drapeaux

**Soutien** (une valeur par affirmation) :

| Valeur | Sens | Exige |
| --- | --- | --- |
| SUPPORTED | Une pièce couvre les conditions annoncées | ≥ 1 preuve, passage retrouvé |
| PARTIAL | La pièce couvre une portée plus étroite | ≥ 1 preuve, ce qui manque |
| UNSUPPORTED | Rien ne soutient la phrase dans les pièces disponibles | une `question` |
| CONTRADICTED | Une pièce est incompatible à périmètre égal | ≥ 1 passage **vérifié mécaniquement** |
| UNCHECKABLE | Vérification hors des moyens disponibles | une `question` |

**Drapeaux** (plusieurs possibles, chacun est une accusation précise) :

- `WRONG_DENOMINATOR` : pourcentage rapporté au mauvais effectif (recalculer avec `pipeau calc`).
- `NO_BASELINE` : amélioration sans point de comparaison.
- `DEMO_AS_PRODUCTION` : démonstration présentée comme exploitation.
- `SCOPE_WIDENED` : portée élargie (une tâche devient « toutes », un cas devient la règle).
- `SOURCE_DOES_NOT_SAY_THIS` : la source citée ne contient pas la phrase.
- `COMPONENT_TO_SYSTEM` : propriété d'un composant promue en garantie du système.
- `STALE_VERSION` : mesure sur une version autre que celle vendue.
- `SELF_REPORTED_ONLY` : seule preuve = déclaration de l'auteur.

**Types** : capacite, architecture, engagement, hypothese, marketing, chiffre. **Nature de la preuve** : empirique, documentaire, architecturale, formelle, juridique.

Une accusation (CONTRADICTED ou drapeau) est interdite quand le segment cité a la provenance `lu_par_modele`. Un SUPPORTED sans passage vérifié produit un avertissement.

Anciens verdicts (rapports 1.x) : DEMONSTRATED→SUPPORTED, PARTIALLY_SUPPORTED→PARTIAL, UNVERIFIED→UNSUPPORTED, AMBIGUOUS, NOT_TESTABLE et NOT_APPLICABLE→UNCHECKABLE, MISLEADING→PARTIAL + SCOPE_WIDENED.
