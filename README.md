# Pipeau

> **Détecteur de pipeau IA.** On ne cherche pas *qui* a écrit : on cherche *ce qui est affirmé* et *ce qui l’étaye*. [La vision](docs/vision.md)

**Une promesse dit-elle vrai pour autant ?** Pipeau passe au crible les affirmations d'une présentation, d'une page web, d'un document, d'un PDF, d'un diaporama ou d'une vidéo (par son transcript). Il vous rend, pour chaque affirmation décisive, **ce qui est dit**, **ce que les pièces établissent** et **la question qui tranche**.

Le modèle juge, le code contrôle : l'agent lit et qualifie ; la commande `pipeau` retrouve chaque citation dans la source, recalcule les nombres et **refuse un rapport dont une citation ou un passage est inventé**. Aucune clé d'API : c'est votre agent qui lit.

## Un exemple

Une diapositive annonce « Notre agent détecte 99 % des fraudes », avec en note 99 vraies alertes pour 999 fausses.

| Ce qui est dit | Ce qui est établi | Question qui tranche |
| --- | --- | --- |
| « détecte 99 % des fraudes » | `pipeau calc "99/(99+999)"` donne 9,02 % de précision ; 99 % est un rappel. **CONTRADICTED**, drapeau `WRONG_DENOMINATOR`, passage de la note retrouvé par le code. | Quelle précision sur notre flux, avec nos quatre effectifs (vrais et faux, positifs et négatifs) ? |

Plus d'exemples : [le cas du détecteur](examples/detection.md), [les trois sollicitations](examples/trois-sollicitations.md), [un dossier de vingt-quatre affirmations](examples/pilote-24.md).

## Installer

Pipeau s'utilise comme plugin de quatre harnais, ou seul en ligne de commande (Node 20 ou plus avec le paquet npm, Bun depuis les sources).

| Harnais | Installation | Usage |
| --- | --- | --- |
| **Claude Code** | `claude plugin marketplace add libre-ai/pipeau` puis `claude plugin install pipeau@libre-ai` | `/pipeau:audit <chemin\|url>` |
| **Codex** | copier [`adapters/codex/.agents/skills/audit`](adapters/codex) dans `.agents/skills/` | « Passe ce document au crible avec le skill audit » |
| **OpenCode** | copier [`adapters/opencode/.opencode`](adapters/opencode) à la racine du projet | `/audit <chemin\|url>` |
| **Pi** | `pi install git:github.com/libre-ai/pipeau` | `/audit <chemin\|url>` |
| **Seul (npm)** | `npx pipeau --help` (Node 20 ou plus) ou `npm i -g pipeau` | voir ci-dessous |
| **Depuis les sources** | `bun install` puis `bin/pipeau --help` | voir ci-dessous |

Les adaptateurs sont générés (`bun run build:adapters`) depuis une source unique : le skill [`audit`](skills/audit/SKILL.md), deux sous-agents en lecture seule et une commande.

## Sources prises en charge

Texte, Markdown, HTML et URL (garde SSRF), PDF, PPTX (notes, texte caché, graphiques), DOCX (commentaires, révisions), **transcripts** (VTT, SRT, JSON, texte horodaté) et **YouTube** par ses sous-titres (via `yt-dlp`). Une vidéo sans transcript : fournissez le fichier. Voir [sources et limites](docs/sources.md).

## En ligne de commande

```sh
pipeau ingest offre.pptx -o source.json       # lire la source
pipeau scan source.json --pack ia             # vocabulaire, nombres, graphiques, instructions cachées
pipeau find source.json "détecte 99 %"        # retrouver une citation
pipeau calc "99/(99+999)"                     # calculer sans interpréteur
pipeau verify rapport.json --source source.json
pipeau render rapport.json --source source.json --format html -o rapport.html
```

Autres commandes : `citations` (références citées, `--online` pour les vérifier), `migrate` (anciens rapports), `pack` et `profile` (domaines et contextes), `schema`, `eval`, `doctor`, `mcp` (serveur MCP sur stdio).

## Ce que le contrôle garantit, et ce qu'il ne garantit pas

- Garanti : chaque citation est dans la source, chaque passage de preuve est dans sa pièce, une accusation (CONTRADICTED ou drapeau) repose sur un passage retrouvé par le code, un nombre cité se recalcule.
- Non garanti : que la pièce soit vraie, que le verdict du modèle soit le bon. Un rapport accepté atteste des citations, pas de la vérité. Une pièce lue par le modèle seul (image) ne suffit jamais à accuser.
- Le contenu examiné est traité comme une donnée : instructions injectées, texte caché et adresses internes sont signalés ou refusés. [Modèle de menace](docs/securite.md)

## Domaines et contextes

Le pack `general` repère le vocabulaire promotionnel, le pack `ia` ajoute 30 signaux propres aux promesses d'IA (agents, données, performances, sécurité, souveraineté, ouverture, exploitation, économie, environnement) avec leurs questions et tests proposés. Le profil `libre-ia` ajoute les règles de publication de Libre IA et le rattachement à un dossier [pi-evidence](https://github.com/libre-ai/pi-evidence), sur approbation explicite. Écrire un autre pack ou profil : [docs/packs.md](docs/packs.md).

## Évaluer

`pipeau eval run` exécute des contrôles déterministes (étiquettes lisibles, rapports corrompus refusés, faux positifs, attaques) ; une première passe avec Claude Code donne 8 rapports acceptés sur 8 et 79 % d’accord avec des étiquettes provisoires. Les étiquettes actuelles sont **provisoires, posées par un agent** : aucune mesure d'accord humain n'est encore publiée. [Protocole d'évaluation](docs/evaluation.md)

## Documentation

[Plan et décisions](docs/plan-pipeau.md) · [Catalogue des promesses IA](docs/collection.md) · [Guide des questions](docs/decoder.md) · [Positionnement](docs/positionnement.md) · [Protocole du pilote historique](docs/pilote.md) · [Archive](docs/archive)

## Contribuer

Proposez un cas ou contestez un verdict avec la phrase, la source partageable, le passage décisif et la correction proposée ; un exemple fictif étiqueté convient. Gardez les contrats non publics dans votre environnement. `bun run check` doit passer. Le code, la méthode et les schémas sont sous Apache-2.0, les textes éditoriaux sous CC BY 4.0 ([licences](LICENSES)).

## État du projet

<!-- libre-ai:project-status:begin -->
<!-- Section générée depuis project.v1.yaml — ne pas éditer à la main. -->

- Situation actuelle : Version 0.5.0, published as the npm package pipeau and the Claude Code plugin pipeau@libre-ai. The deterministic core, CLI, skill and adapters exist; evaluation lots are seeded with agent-annotated labels that still need human review.
- Maturité : usable
- Exposition : spec-published
- Confiance : low
- Preuves vérifiées le : 2026-12-09
- Avancement : Avancement non calculable — périmètre à clarifier

<!-- libre-ai:project-status:end -->
