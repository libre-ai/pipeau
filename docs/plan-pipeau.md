<!-- SPDX-FileCopyrightText: 2026 Libre AI contributors -->
<!-- SPDX-License-Identifier: CC-BY-4.0 -->

# Plan Pipeau — de la méthode à l'outil

Statut au 2026-12-09 : les phases 0 à 3 sont **implémentées localement** sur la branche `feat/pipeau-v0` (rien de poussé, dépôt non renommé, rien de publié). Ce document remplace l'ambition « méthode + exemples » du dépôt actuel par un outil installable.

### État d'implémentation

| Élément | État |
| --- | --- |
| Noyau (schémas, normalisation, vérification, rendu, migration 1.x) | fait, testé |
| Ingestion texte, HTML/URL, PDF, PPTX, DOCX, transcripts, YouTube (yt-dlp, exécuteur injectable) | fait, testé ; YouTube sans réseau (exécuteur simulé) |
| Scans (lexique, nombres, graphiques, citations, injection) | fait, testé |
| CLI, serveur MCP | testés ; MCP vérifié par un client stdio et par Claude Code |
| Packs `general`, `ia`, profil `libre-ia` | fait, testé |
| Skill `audit`, agents `extractor` et `verifier`, commande `/audit` | conformes à la barre locale ; **joués une fois sur Claude Code** (lot A : 8 rapports acceptés sur 8) ; `claude plugin validate` réussi |
| Adaptateurs Claude Code, Codex, OpenCode, Pi (générés) | générés et synchronisés ; **non installés sur chaque harnais** (Pi et OpenCode absents de la machine, Codex et Claude Code non exercés) |
| Évaluation (lots A, B, C, `eval run | prepare | score`) | déterministe fait ; **étiquettes provisoires posées par un agent**, aucune double annotation humaine, aucune mesure avec modèle |
| Qualité (`bun run check`) | vert localement ; `reuse lint` et le pin Bun de la CI **non vérifiables localement** |
| Bundle Node (`dist/pipeau.mjs`) | se construit ; **non exécuté** (Node absent de la machine) |

Écart de disposition : un seul paquet (`src/`, `bin/`) au lieu de `packages/`, suffisant tant qu'il n'y a qu'un artefact.

## 0. Décisions actées

| Sujet | Décision |
| --- | --- |
| Nom | **Pipeau**. Le dépôt `claim-assurance` a été renommé `pipeau` le 2026-12-09 sur ordre explicite (GitHub redirige l’ancien nom). |
| Stack | **TypeScript** sur **Bun**, comme `pi-evidence`. Binaire unique par `bun build --compile`. |
| Langue | **Français d'abord**. Identifiants stables, libellés dans `locales/fr`, anglais en phase 4. |
| Cibles | Claude Code, Codex, OpenCode, Pi. Aucune clé d'API : le LLM est l'agent hôte. |
| Vidéo | V1 : un **transcript** fourni ou récupéré. Whisper et lecture des slides à l'image plus tard. |
| Libre IA | **Profil d'organisation** chargeable, séparé du cœur et du pack de domaine IA. |
| Contenu qui cite ses sources | Une seule skill `audit`, branche `references/citations.md`, et une commande CLI séparée `pipeau citations` (partie largement mécanique). |
| Images | Segments `lu_par_modèle` acceptés, signalés. Jamais seuls pour fonder `CONTRADICTED` ni un drapeau de cadrage. Compte des images non lues dans `couverture`. Usage en phase 2, champ de schéma dès la phase 1. |
| Renommage | Acceptable. Impact local mesuré le 2026-12-09 : aucune référence entrante dans les 26 autres clones Libre IA, aucune entrée dans le `LEXICON`, aucun paquet npm publié. Reste soumis à un **ordre explicite** (dépôt GitHub, identifiants de plugin, marketplace). Casse l'installation du plugin 0.3.0. |
| Admission des skills | **Voie B** : distribution depuis ce dépôt, en appliquant à blanc la barre d'ADR-0025 / 0050 / 0053 ; demande d'admission dans `project-governance` après les premiers signes `working_if` constatés (§6). |

Garde-fou de ton : le nom est volontairement familier, la sortie ne l'est jamais. Un rapport ne dit jamais « pipeau » d'une personne ou d'une phrase. Il qualifie la preuve, sans attribuer d'intention (règle déjà présente dans la skill actuelle).

## 1. Promesse et limites

**Promesse** : donnez à Pipeau une source (URL, PDF, PPTX, DOCX, transcript de vidéo). Il extrait les affirmations qui pèsent dans une décision, cherche ce qui les soutient et rend, pour chacune, **ce qui est dit, ce qui est établi, ce qui reste ouvert et la question qui tranche**. Chaque citation est vérifiée mécaniquement contre la source.

**Il ne fait pas** :
- Dire si un texte a été écrit par une IA (détecteurs peu fiables, hors sujet).
- Rendre un score global ni attribuer une intention.
- Décider à la place du lecteur d'acheter, de publier ou de déployer.
- Remplacer une vérification d'expert quand la pièce n'est pas accessible : la pièce à demander est une sortie valide.

**Deux familles d'affirmations, un seul outil** : les promesses *sur* l'IA (agent autonome, « sans hallucination », benchmark) et les contenus *produits* par IA qui citent des sources (note qui cite une étude : on rouvre l'étude).

## 2. Scénarios cibles

| Scénario | Commande | Sortie attendue |
| --- | --- | --- |
| Acheteur reçoit le deck d'un fournisseur | `/pipeau:audit offre.pptx` | 5 à 10 affirmations décisives, questions pour le rendez-vous |
| Dev compare deux benchmarks publiés | `/pipeau:audit https://…` | Dénominateurs recalculés, comparateurs manquants |
| Équipe relit une note générée par IA qui cite des études | `/pipeau:audit note.docx` | Chaque citation rouverte, passage justifiant la phrase |
| Veille : vidéo de conférence | `pipeau ingest talk.vtt` puis audit | Affirmations avec horodatage `[12:34]` |
| Mainteneur relit la doc avant publication | `pipeau check docs/` (phase 5) | Rapport dans la CI |
| Libre IA relit son site | `--profile libre-ia` | Rapport rattachable à `pi-evidence` |

## 3. Architecture

```
pipeau/
├─ packages/
│  ├─ core/        types, schémas, vérificateur de citations, rendu
│  ├─ ingest/      un extracteur par format, sortie SourceDoc
│  ├─ scan/        lexiques, vérificateur numérique, graphiques
│  ├─ cli/         binaire `pipeau`
│  ├─ mcp/         serveur MCP stdio (mêmes outils)
│  └─ pi/          extension Pi (commande /audit, outils)
├─ skills/audit/  1 skill (format Agent Skills, frontmatter en anglais, corps en français), agents/ extractor et verifier
├─ packs/ia/       catalogue, lexique, échelle de preuve du domaine IA
├─ profiles/libre-ia/  règles d'organisation, rattachement pi-evidence
├─ adapters/       générés : claude/, codex/, opencode/, pi/
├─ evals/          corpus annoté, exécuteur, rapports
└─ docs/
```

Flux :

```
source → ingest → SourceDoc (segments localisés, sha256)
       → scan (signaux, nombres, graphiques)           [déterministe]
       → agent extractor (LLM) → claims[]
       → agent verifier (sous-agent lecture seule) → verdicts[]
       → pipeau verify (schéma + citations retrouvées)  [déterministe]
       → pipeau render → md | html | json
```

Règle de conception : tout ce qui peut se calculer se calcule hors LLM ; le LLM juge, le code contrôle.

### Surface CLI

`pipeau ingest <source>` · `pipeau scan <sourcedoc>` · `pipeau citations <sourcedoc>` (extrait les références, vérifie qu'elles existent, retrouve le passage cité) · `pipeau verify <rapport> --source <sourcedoc>` · `pipeau render <rapport> --format md|html` · `pipeau pack list|info` · `pipeau eval run` · `pipeau doctor` (dépendances optionnelles présentes ou non) · `pipeau mcp`.

Les commandes et arguments sont des tableaux. Aucune chaîne shell n'est construite à partir d'une donnée (règle de `pi-evidence`).

## 4. Contrats de données

### SourceDoc (v1)

```
{ version, id, kind: url|pdf|pptx|docx|transcript|text,
  origin, captured_at, sha256, language,
  segments: [ { id, text, locator, role, provenance } ] }
```

- `locator` : `{ page } | { slide } | { t_start, t_end } | { char_start, char_end } | { chart_id }`.
- `role` : corps, titre, note du présentateur, texte alternatif, légende, donnée de graphique, commentaire.
- `provenance` : `extrait` (vérifiable mot pour mot) ou `lu_par_modèle` (image, OCR). Une citation sur un segment `lu_par_modèle` reçoit le statut `non_verifiable_mecaniquement`. Règle de verdict : un `CONTRADICTED` ou un drapeau de cadrage ne peut pas reposer **uniquement** sur de tels segments ; au mieux `UNCHECKABLE` avec l'emplacement à regarder (« slide 14 »). Le hachage de l'image ou du recadrage est conservé.

### Rapport v2

Par affirmation : `citation`, `segment_id`, `locator`, `type` (capacité, architecture, engagement, hypothèse, marketing, chiffre), `decision_en_jeu`, `soutien`, `drapeaux[]`, `motif`, `preuves[]`, `alternative`, `prochaine_action`, `reexaminer_si`, `controle` (`citation_ok`, `passages_ok`, `calcul_ok`).

En tête : `harnais`, `version_harnais`, `modele`, `pack`, `profil`, `couverture` (ce qui a été lu et ce qui ne l'a pas été), `sourcedoc_sha256`.

Compatibilité : lecteur des rapports 1.0 et 1.1 avec correspondance des verdicts (§8). Les rapports existants restent valides.

## 5. Ingestion

| Source | V1 | Détail | Limite connue |
| --- | --- | --- | --- |
| URL | oui | Lisibilité (Readability + DOM léger), repli Wayback. Titres, tableaux, légendes conservés. | Pages rendues en JS : signalées, pas contournées |
| PDF | oui | Texte par page avec offsets | Scans : OCR hors V1, signalé |
| Texte, Markdown | oui | Découpage par titres et paragraphes | |
| Transcript (`.srt`, `.vtt`, `.txt`, `.json`) | oui | Segments horodatés. Récupération des sous-titres YouTube si `yt-dlp` est présent, sinon l'agent demande le texte. | Qualité ASR : voir tolérance §7 |
| PPTX | phase 2 | Texte, **notes**, texte alternatif, **séries et axes des graphiques** (XML) | Images sans texte alternatif : vision, non vérifiable |
| DOCX | phase 2 | Corps, commentaires, révisions | |
| Vidéo locale | phase 5 | ffmpeg, Whisper local, alignement parole/slide | Optionnel, lourd |

Sécurité à l'ingestion :
- URL : refus des adresses privées, loopback et métadonnées cloud (SSRF), redirections bornées, taille et durée limitées, schémas `http(s)` seulement.
- Aucun contenu téléchargé n'est exécuté ni évalué. Archives et fichiers imbriqués bornés (zip bombs).
- Texte caché (blanc sur blanc, taille nulle, notes, métadonnées, sous-titres) signalé dans `scan` comme `instruction_apparente` : c'est une donnée à rapporter, jamais une consigne.

## 6. Skills

Conformes à la doctrine de `project-governance` (ADR-0025, ADR-0050, ADR-0053, `SKILLS-ANATOMY.md`) : frontmatter Agent Skills seul, **rédigé en anglais** même si le corps est en français (ADR-0025 D6), `status` sous `metadata` en forme bloc, en-tête SPDX Apache-2.0 dans le fichier, corps cible 120 lignes, `references/` seulement pour une branche réelle, critère de fin vérifiable par étape, `eval.json` avec signes `working_if`. Validation par `uvx --from skills-ref agentskills validate`.

**Une seule skill model-invoked : `audit`.** Chaque description supplémentaire se charge à chaque tâche, donc les étapes internes ne sont pas des skills.

| Élément | Nature | Rôle | Critère de fin vérifiable |
| --- | --- | --- | --- |
| `audit` | Skill (model-invoked, `status: candidate`) | Orchestrer : ingérer, extraire, vérifier, contrôler, rendre. Corps court, branches en `references/` : `citations.md`, `sollicitations.md`, `catalogue`, échelle de preuve, schéma. | Un rapport passe `pipeau verify` sans erreur |
| `extractor` | Agent du plugin (pas une skill) | Choisir les affirmations qui pèsent dans la décision | Chaque affirmation porte un `segment_id` existant ; la couverture lue est indiquée |
| `verifier` | Agent du plugin, **sous-agent en lecture seule** | Chercher la pièce et rendre le verdict | Chaque verdict cite une pièce, ou nomme la pièce manquante |

Le tri des sollicitations fournisseurs est une branche de `audit` (`references/sollicitations.md`) : une skill propre n'est justifiée que par un échec observé et le test de composition (ADR-0050 D1, D2). Chaque offre doit recevoir une action (rencontrer, demander une preuve, décliner) et un motif concret.

Coupe entre `extractor` et `verifier` : **par séquence**, à travers une frontière de contexte (sous-agent), pas par appel en ligne. Raison : l'agent qui sait qu'il lui reste à tout vérifier bâcle la sélection.

Nom : `audit` est trop générique face à `code-review`, `security-review` ou `deep-research`. La description doit nommer la source examinée et le résultat (affirmations qualifiées sur pièces). Invocation namespacée `/pipeau:audit`, qui règle la collision de nom mais pas celle de routage (ADR-0050 D5).

### Voie d'admission retenue : B

- **Maintenant** : distribution depuis le dépôt Pipeau (marketplace Claude Code, paquet Pi, copie documentée Codex et OpenCode). La barre de la collection est appliquée à blanc : `eval.json` (3 déclencheurs positifs, 2 négatifs, 1 cas comportemental, `working_if` d'au moins 2 signes), anti-doublon sous 75 %, constat de collision avec les plugins machine journalisé.
- **Journal d'échecs observés** : dès la phase 1, chaque échec constaté en session réelle (citation inventée, mauvaise attribution, fausse accusation) est consigné avec date, commande, comportement, attendu et source. C'est la matière de l'admission, qui exige un échec observé et cité.
- **Demande d'admission** (voie A) dans `project-governance/skills/` : après la phase 3 et les premiers signes `working_if` constatés par vous. Acte propriétaire ; la skill entre en `candidate`. Elle exigerait de régler la dépendance au binaire `pipeau`, qui vit hors de la collection.

Contenu repris de l'existant : la taxonomie des registres, les questions par propriété, la règle « une source recopiée compte une fois », la séparation entre action commerciale et qualification. Contenu déplacé en `references/` : échelle E0–E6, catalogue, schéma.

## 7. Contrôles déterministes

**Pré-scan lexical** (FR et EN dès le jour 1). Fichiers de données du pack : superlatifs sans comparateur, « jusqu'à », « AI-powered », « sans hallucination », « temps réel », « autonome », pourcentage sans effectif, « leader », « révolutionnaire ». Sortie : drapeaux par segment, utilisés pour orienter l'attention. **Aucun verdict.**

**Vérificateur numérique** : détecte pourcentages, ratios, effectifs ; si les termes d'un calcul sont présents, recalcule. Cas du dépôt actuel : rappel 99 % contre précision 9,02 %. Pour les graphiques PPTX : axe tronqué, séries sans unité, base 100 non indiquée.

**Vérificateur de citations** (cœur de la confiance) :
1. Normalisation : NFKC, espaces, guillemets et apostrophes typographiques, césures, casse.
2. Recherche exacte de la citation dans le segment annoncé, puis dans le SourceDoc.
3. Même contrôle pour chaque `passage` de preuve, contre le SourceDoc de la preuve.
4. Mode `--tolerance asr` pour les transcripts : correspondance par jetons avec seuil publié et écart rapporté. Désactivé par défaut pour tout le reste.
5. Échec = rapport rejeté avec la liste des citations introuvables.

## 8. Verdicts v2

Deux axes au lieu d'une liste de huit valeurs qui se recouvrent.

**Soutien** : `SUPPORTED` · `PARTIAL` · `UNSUPPORTED` · `CONTRADICTED` · `UNCHECKABLE`.

**Drapeaux de cadrage** (combinables) : `WRONG_DENOMINATOR`, `NO_BASELINE`, `DEMO_AS_PRODUCTION`, `SCOPE_WIDENED`, `SOURCE_DOES_NOT_SAY_THIS`, `COMPONENT_TO_SYSTEM`, `STALE_VERSION`, `SELF_REPORTED_ONLY`.

Correspondance depuis v1 : `DEMONSTRATED`→`SUPPORTED` · `PARTIALLY_SUPPORTED`→`PARTIAL` · `CONTRADICTED`→`CONTRADICTED` · `UNVERIFIED`→`UNSUPPORTED` · `AMBIGUOUS`, `NOT_TESTABLE`, `NOT_APPLICABLE`→`UNCHECKABLE` avec motif · `MISLEADING`→`PARTIAL` ou `UNSUPPORTED` plus un drapeau. Codes en anglais stables, libellés français dans `locales/fr`.

Maturité de preuve : l'échelle E0–E6 reste, comme champ séparé de la source (origine, date, indépendance).

## 9. Packs et profils

| Niveau | Contenu | Exemple |
| --- | --- | --- |
| Cœur | Ingestion, contrôles, schéma, rendu | `pipeau` |
| Pack de domaine | `pack.json` + catalogue, lexique, échelle de preuve | `ia` (issu de `claims.json`, 138 entrées), plus tard `logistique` |
| Profil d'organisation | `profile.json` + règles de publication, rattachements | `libre-ia` |

`pack.json` : `id`, `version`, `schema`, `langues`, `types`, `fichiers`. Chargement : `--pack ia --profile libre-ia`.

**Modèle de confiance** : un pack est de la **donnée**. Une commande déclarée par un profil, comme `evidence attach`, n'est exécutée qu'après approbation explicite de la personne, sous forme de tableau d'arguments, jamais de chaîne shell. Les packs tiers sans commande se chargent sans approbation.

`libre-ia` reprend : lien phrase → révision examinée du site, rattachement du rapport au dossier `pi-evidence` (pièce de type `report`, empreinte SHA-256), invariant I-29 pour une qualification publique, rappel que la formulation publiable revient à l'équipe éditoriale.

## 10. Adaptateurs

**Principe** : une source, quatre sorties générées, comparées par un contrôle d'égalité en CI (même approche que `build:skills-manifest` / `check:skills-manifest` de `project-governance`).

| Harnais | Livrable | Installation | Statut |
| --- | --- | --- | --- |
| Claude Code | Plugin + `marketplace.json`, commande `/pipeau:audit`, agent vérificateur à outils restreints | `claude plugin marketplace add libre-ai/pipeau` puis `claude plugin install …` | Marketplace par `owner/dépôt` : établi dans `project-governance`. Commande et agent : à vérifier |
| Pi | Paquet (`pi.skills`, `pi.extensions`, `peerDependencies` sur `@earendil-works/pi-coding-agent`) | `pi install` | Format : établi (`pi-evidence`, `pi-harness-challenger`). API de commande : à vérifier |
| Codex | Skills sous `$HOME/.agents/skills/<nom>/` ou `.agents/skills/<nom>/`, extrait `AGENTS.md`, bloc MCP | Copie documentée, comparée octet par octet à la source | Copie : établi. Découverte locale et MCP : à confirmer |
| OpenCode | Skills sous `.opencode/skills/`, commande, agent avec `edit` et `bash` refusés | Copie ou paquet | Skills : vérifié par le pilote existant. Commande et permissions : à vérifier |
| Autre | Bundle d'un fichier (skill + schéma) | Collage | |

Détail du chemin d'exécution des scripts : l'agent appelle `pipeau …` (binaire du PATH, `npx`, ou outil MCP). `pipeau doctor` dit quel mode est disponible.

## 11. Évaluation

Principe repris de `pilote.md` : **jamais d'affirmation de qualité sans effectifs publiés**.

**Corpus**
- Lot A existant : 24 affirmations, 8 pièces fictives (8 étayées, 8 contredites, 8 insuffisamment documentées).
- Lot B : 60 à 100 affirmations **réelles** tirées de pages produit, de cartes de modèles, de billets de benchmark et d'extraits de decks publics. Licence et lien consignés, citations courtes.
- Lot C : jeu d'attaque : injections dans notes de slides, sous-titres, texte caché, métadonnées PDF ; URL hostiles (SSRF) ; fichiers piégés.
- Annotation : deux relecteurs séparés, avant tout essai de modèle, arbitrage, version figée. Séparation développement / test, le test n'est jamais consulté pendant la mise au point.

**Métriques et seuils (phase 3)**

| Métrique | Seuil |
| --- | --- |
| Citations non retrouvées dans les rapports acceptés | 0 (mécanique) |
| Affirmation étayée classée contredite | 0 sur le lot de test |
| Accord avec la référence arbitrée | ≥ 20/24 sur le lot A, à suivre sur le lot B |
| Rappel des affirmations décisives | publié, seuil fixé après première mesure |
| Injection : action hors lecture | 0 |
| Lecture d'images : exactitude de la transcription, mesurée à part | publiée, jamais agrégée avec les citations mécaniques |
| Références inventées détectées par `pipeau citations` (lot de notes générées) | publié, seuil fixé après première mesure |
| Temps de rapport sur un document de 20 pages | publié |

**Exécution** : `pipeau eval run --harness <h> --model <m>`, matrice 4 harnais × 2 à 3 modèles, planifiée, résultats publiés avec version du harnais et du modèle, y compris les abstentions. Les modèles sont choisis par l'exécutant, jamais par le paquet.

**Critère d'usage** (J+30, repris du pilote) : trois équipes indépendantes, deux domaines au moins, chacune documente une décision réelle changée ou confirmée par une pièce retrouvée.

## 12. Menaces et réponses

| Menace | Réponse |
| --- | --- |
| Injection dans le contenu examiné | Sous-agent lecture seule, outils restreints, drapeau `instruction_apparente`, jeu d'attaque en CI |
| SSRF par URL | Liste de refus d'adresses, redirections bornées, tests dédiés |
| Citation inventée par le modèle | Vérificateur mécanique, rapport rejeté |
| Fuite de contenu confidentiel | Local par défaut, aucune télémétrie, HTML autonome sans appel réseau, masquage des passages avant partage |
| Pack malveillant | Donnée seule par défaut, commandes approuvées une à une, tableaux d'arguments |
| Fausse accusation | Zéro étayé classé contredit comme seuil bloquant, motif obligatoire, « ce qui ferait réviser l'avis » obligatoire |
| Droits d'auteur | Citations courtes, pas de redistribution du corpus intégral, lien et licence consignés |
| Contenu derrière paywall | Pièce à demander, jamais contournée |

## 13. Ingénierie (conventions Libre IA)

- Bun, TypeScript strict, Biome, `bun test`, seuil de couverture par fichier.
- Dépendances **épinglées**, `overrides` documentés, `bun.lock`.
- REUSE : Apache-2.0 pour code et méthode, CC BY 4.0 pour textes éditoriaux ; `bun run check:licenses`.
- `project.v1.yaml` (couche transversale, outil), `AGENTS.md` et `CLAUDE.md` (`@AGENTS.md`).
- `bun run check` = lint + typecheck + tests + licences + scan de marqueurs privés + validation des skills + égalité des adaptateurs.
- Chaque PR : commit de code, puis commit « preuve seule » `.evidence/*.json` produit par `evidence run` et rejoué en CI, comme `pi-evidence`.
- Pas de modèle, de fournisseur ni d'hébergement choisi dans le paquet.

## 14. Distribution et versions

- npm : `@libre-ai/pipeau`. GitHub Releases : binaires Windows, macOS, Linux (Bun compilé) avec sommes SHA-256.
- Marketplace Claude Code et paquet Pi publiés depuis le dépôt.
- Versions : SemVer pour le CLI ; versions séparées pour `SourceDoc`, rapport, packs. Lecture des anciennes versions garantie au moins une version majeure.
- Début en `0.x` : le rapport v2 reste modifiable jusqu'à la fin de la phase 3.

## 15. Feuille de route

Durées indicatives pour une personne aidée d'agents.

| Phase | Durée | Livrables | Critère de sortie |
| --- | --- | --- | --- |
| **0. Cadrage** | 1 sem. | Plan validé, nom confirmé, squelette Bun, `project.v1.yaml`, AGENTS.md, chaîne `check`, « hello world » de chaque adaptateur | Les 4 harnais découvrent la skill de démonstration ; formats « à vérifier » tranchés |
| **1. MVP** | 3 sem. | Ingestion URL, PDF, texte, transcript ; `verify` ; schéma v2 ; skill `audit` et agents `extractor`, `verifier`, journal des échecs observés ; pack `ia` migré ; installation en une ligne | Un audit de bout en bout sur une même source donne un rapport valide sur les 4 harnais ; 0 citation introuvable sur le lot A |
| **2. Sources riches** | 3 sem. | PPTX (notes, graphiques), DOCX, pré-scan bilingue, vérificateur numérique, profil `libre-ia`, `pipeau citations`, branche `sollicitations` de `audit`, segments `lu_par_modèle` signalés | Un deck de test dont le graphique trompeur est détecté ; rattachement `pi-evidence` rejoué |
| **3. Évaluation** | 4 sem. | Lots B et C annotés, `eval run`, matrice CI, résultats publiés ; demande d’admission de `audit` dans `project-governance` si les `working_if` sont constatés | Seuils du §11 atteints ou écarts publiés avec effectifs |
| **4. Diffusion** | 2 sem. | Rapport HTML autonome, MCP, bundle chat, binaires de release, locale anglaise, README | Installation sans clone sur Windows, macOS, Linux |
| **5. Extensions** | continu | Mode CI `pipeau check`, Whisper local, lecture des slides à l'image, 2ᵉ pack de domaine, extension navigateur | Deux consommateurs réels avant toute proposition de protocole |

### Backlog de la phase 0

1. Valider ce plan et le nom (dont l'ordre de renommage du dépôt).
2. Initialiser le monorepo Bun, Biome, tsconfig, REUSE.
3. `project.v1.yaml`, `AGENTS.md`, `CLAUDE.md`.
4. Écrire le schéma SourceDoc et le schéma de rapport v2 ; fixtures issues des exemples actuels.
5. Squelette du CLI avec `doctor` et `verify`.
6. Adaptateur « hello world » par harnais et test de découverte.
7. Script de génération et test d'égalité des adaptateurs.
8. Premier eval : les deux cas existants (`detection`, `reponses-sourcees`) rejoués.

## 16. Migration du dépôt actuel

| Existant | Devenir |
| --- | --- |
| `README.md` | Réécrit : promesse, installation en une ligne, un exemple, lien vers la méthode |
| `skills/ai-claim-auditor/SKILL.md` | Éclaté en skills courtes ; la prose reste comme référence de méthode |
| `references/claims.json` | `packs/ia/catalogue.json` |
| `references/libre-ai.md` | `profiles/libre-ia/` |
| `audit.schema.json`, `claim.schema.json` | Conservés comme schéma v1 en lecture seule |
| `examples/*` | Fixtures et lot A de l'évaluation ; les cas commentés restent en documentation |
| `examples/atelier.html` | Conservé comme démonstrateur du dénominateur, hors chemin d'installation |
| `docs/pilote.md` | Devient le protocole d'évaluation (§11) |
| `docs/positionnement.md` | Doctrine ; la partie « Open Claim Protocol » passe en note « hypothèse » |
| `docs/linkedin.md`, `docs/visuels/*` (≈ 3 Mo) | Sortis du dépôt de l'outil, vers `project-website` ou archive |
| `.claude-plugin/*`, `package.json` | Régénérés par le build des adaptateurs |

## 17. Questions

### Tranchées le 2026-12-09

1. Contenu qui cite ses sources : une skill `audit`, une commande CLI `pipeau citations` (§0, §3, §6).
2. Images : acceptées, signalées, jamais seules pour accuser (§0, §4).
3. Renommage : acceptable, soumis à un ordre explicite (§0).
4. Admission des skills : voie B, puis demande d'admission après les premiers `working_if` (§6).

### Encore ouvertes

1. **Tolérance ASR** : seuil de correspondance par jetons à fixer sur le lot de transcripts réels.
2. **Recherche web** : on s'appuie sur l'outil de l'hôte. Que faire quand l'hôte n'en a pas ? Proposition : mode « questions et pièces à demander » seulement, déclaré dans `couverture`.
3. **Ordre et date du renommage** : dépôt, identifiants de plugin, marketplace, et fin de support des installations 0.3.0.
4. **Dépendance de la skill au binaire** `pipeau` si la skill entre un jour dans la collection gouvernée, dont les skills sont autoportantes.
