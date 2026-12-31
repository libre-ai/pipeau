# Pipeau

> **Détecteur de pipeau IA.** On ne cherche pas *qui* a écrit : on cherche *ce qui est affirmé* et *ce qui l’étaye*. [La vision](docs/vision.md)

**Une promesse dit-elle vrai pour autant ?** Pipeau passe au crible les affirmations d'une présentation, d'une page web, d'un document, d'un PDF, d'un diaporama ou d'une vidéo (par son transcript). Il vous rend, pour chaque affirmation décisive, **ce qui est dit**, **ce que les pièces établissent** et **la question qui tranche**.

Le modèle juge, le code contrôle une chose : l'agent lit et qualifie ; la commande `pipeau verify`, quand l'agent la lance, retrouve chaque chaîne citée dans la source et **refuse un rapport dont une citation ou un passage n'y figure pas**. Elle ne recalcule aucun nombre du rapport et ne juge aucun verdict ([détail](#ce-que-le-contrôle-fait-et-ce-quil-ne-fait-pas)). Aucune clé d'API : c'est votre agent qui lit.

## Un exemple

Une diapositive annonce « Notre agent détecte 99 % des fraudes », avec en note 99 vraies alertes pour 999 fausses.

| Ce qui est dit | Ce qui est établi | Question qui tranche |
| --- | --- | --- |
| « détecte 99 % des fraudes » | L'agent appelle `pipeau calc "99/(99+999)"`, qui donne 9,02 % de précision ; 99 % est un rappel. **CONTRADICTED**, drapeau `WRONG_DENOMINATOR` : ce verdict est celui de l'agent ; le code a seulement retrouvé le passage de la note. | Quelle précision sur notre flux, avec nos quatre effectifs (vrais et faux, positifs et négatifs) ? |

Plus d'exemples : [le cas du détecteur](examples/detection.md), [les trois sollicitations](examples/trois-sollicitations.md), [un dossier de vingt-quatre affirmations](examples/pilote-24.md).

## Installer

**Bun est requis** (essayé avec Bun 1.4.4) ; seul l'outil que Pi charge dans son propre processus s'en est passé. La commande `pipeau` n'est publiée nulle part : ni paquet npm, ni binaire. Elle se lance depuis un clone du dépôt ou depuis le dossier où le harnais a installé le plugin. Essais du 2026-12-30 depuis des dossiers jetables, [journal complet](docs/evaluation.md#essai-dinstallation-propre-2026-12-30).

| Harnais | Installation | Usage | Ce que l'essai a montré |
| --- | --- | --- | --- |
| **Claude Code** | `claude plugin marketplace add libre-ai/pipeau` puis `claude plugin install pipeau@libre-ai` | `/pipeau:audit <chemin\|url>` | Claude Code 2.1.358 : place de marché et plugin installés, sans authentification. `bin/pipeau` n'était pas exécutable dans le plugin installé (« permission refusée ») ; `bun <dossier du plugin>/bin/pipeau.ts` fonctionne. Le bit est corrigé : depuis un plugin installé à partir d'un clone local, `bin/pipeau calc` s'exécute. **L'audit lui-même n'a pas été lancé** (session non authentifiée). |
| **Pi** | `pi install git:github.com/libre-ai/pipeau` | « Utilise le skill audit sur `<chemin\|url>` » | Pi 1.12.0 : installé, skill et outil `pipeau` chargés, audit de `examples/detection.md` mené jusqu'à un rapport accepté par `verify`. `/audit` lancé par `pi -p` ne fait rien : demander en clair. Mode interactif non essayé. |
| **Codex** | cloner le dépôt, `bun install`, puis copier [`adapters/codex/.agents/skills/audit`](adapters/codex) dans `.agents/skills/` | « Passe ce document au crible avec le skill audit » | Codex 0.174.0 : skill trouvé et lu. Avec la seule copie du skill, `pipeau` est introuvable ; l'agent n'a abouti qu'en trouvant un clone déjà présent sur le poste. D'où le clone dans la colonne de gauche. |
| **OpenCode** | copier [`adapters/opencode/.opencode`](adapters/opencode) à la racine du projet | `/audit <chemin\|url>` | Non essayé. |
| **Depuis les sources** | `bun install` puis `bun bin/pipeau.ts --help` | voir ci-dessous | Fonctionne. |

Les adaptateurs sont générés (`bun run build:adapters`) depuis une source unique : le skill [`audit`](skills/audit/SKILL.md), deux sous-agents en lecture seule et une commande.

## Sources prises en charge

Texte, Markdown, HTML et URL (garde SSRF), PDF, PPTX (notes, texte caché, graphiques), DOCX (commentaires, révisions), **transcripts** (VTT, SRT, JSON, texte horodaté) et **YouTube** par ses sous-titres (via `yt-dlp`). Une vidéo sans transcript : fournissez le fichier. Voir [sources et limites](docs/sources.md).

## En ligne de commande

Depuis la racine du clone, sur la [note d'exemple](examples/detection.md) et son [rapport](examples/detection.report.json) :

```sh
pipeau ingest examples/detection.md -o source.json   # lire la source
pipeau scan source.json --pack ia                    # vocabulaire, nombres, graphiques, instructions cachées
pipeau find source.json "détecte 99 %"               # retrouver une citation
pipeau calc "99/(99+999)"                            # calculer sans interpréteur
pipeau verify examples/detection.report.json --source source.json
pipeau render examples/detection.report.json --source source.json --format html -o rapport.html
```

Sans `pipeau` dans le PATH, remplacer `pipeau` par `bun <clone>/bin/pipeau.ts`. Autres commandes : `citations` (références citées, `--online` pour les vérifier), `migrate` (anciens rapports), `pack` et `profile` (domaines et contextes), `schema`, `eval`, `doctor`, `mcp` (serveur MCP sur stdio).

## Ce que le contrôle fait, et ce qu'il ne fait pas

`pipeau verify` fait une chose : il retrouve une chaîne citée dans un texte lu par le code.

Ce qu'il fait :

- Il retrouve chaque citation du rapport dans la source, mot pour mot et à la casse près de la première lettre, en n'effaçant que la [typographie et la mise en page](docs/evaluation.md#ce-quune-comparaison-efface), sur des mots, des mots composés et des nombres entiers. Une citation absente : rapport refusé. Seule une citation continue et discriminante compte comme vérifiée : avec une coupe « […] » qui omet du texte (affiché), répétée ou de moins de trois mots (occurrences affichées), ou que le contrôle ne peut pas trancher (raison affichée), l'affirmation est « à lire » et le rapport n'est pas accepté tel quel (code 3). « Vérifiée » atteste que le texte cité est présent dans la source, pas que l'affirmation en découle.
- Il retrouve chaque passage de preuve qui porte un `source_id` dans la pièce ingérée correspondante (`--evidence`). Un passage absent : rapport refusé.
- Il refuse un `CONTRADICTED` sans au moins un passage ainsi retrouvé, et toute accusation (`CONTRADICTED` ou drapeau) posée sur un segment que le modèle a lu lui-même (image).
- Il refuse un rapport qui porte sur une autre version de la source (empreinte SHA-256).

Ce qu'il ne fait pas :

- **Il ne recalcule aucun nombre d'un rapport.** `pipeau calc` est une calculatrice que l'agent peut appeler ; le rapport n'a aucun champ de calcul. Un rapport qui écrit « 90 % » là où le calcul donne 9 % est accepté.
- **Il ne s'exécute que si l'agent le lance.** Rien ne lie un rapport rendu à une vérification ; `pipeau render` ne contrôle que si on lui passe `--source`, et `--force` passe outre.
- Il ne lie pas le passage à l'affirmation : trois mots lus une seule fois suffisent, par exemple le titre de la pièce. Le contrôle porte sur l'existence, pas sur la pertinence.
- Un drapeau seul n'exige aucun passage contrôlé. Un `SUPPORTED` sans passage contrôlé ne produit qu'un avertissement : l'indulgence passe, seule l'accusation coûte.
- Il ne dit rien du choix des affirmations, du verdict, ni de la vérité de la pièce. Un rapport accepté atteste que ce qui est cité existe, pas que le rapport a raison.

Ce qui reste : le lecteur peut rejouer `pipeau verify` sur le rapport et la source. Le contenu examiné est traité comme une donnée : instructions injectées, texte caché et adresses internes sont signalés ou refusés. [Modèle de menace](docs/securite.md)

## Domaines et contextes

Le pack `general` repère le vocabulaire promotionnel, le pack `ia` ajoute 30 signaux propres aux promesses d'IA (agents, données, performances, sécurité, souveraineté, ouverture, exploitation, économie, environnement) avec leurs questions et tests proposés. Le profil `libre-ia` ajoute les règles de publication de Libre IA. Écrire un autre pack ou profil : [docs/packs.md](docs/packs.md).

## Évaluer

`pipeau eval run` exécute des contrôles déterministes (étiquettes lisibles, rapports corrompus refusés, faux positifs, attaques). Deux mesures avec modèle existent, toutes deux sur des étiquettes **provisoires, posées par un agent, jamais relues par un humain** :

- 2026-12-09, Claude Code, un essai : 8 rapports acceptés sur 8, 19 verdicts sur 24 conformes aux étiquettes.
- 2026-12-30, Pi, deux modèles, trois essais avec et sans le contrôle, lot A et trois documents publics réels. Sans contrôle, un modèle a rendu 16 citations infidèles sur documents réels (14 dans une seule session) ; l'autre n'en a rendu aucune ; privé du contrôle, il a cherché ses citations par ses propres scripts. Sur le lot A, aucun effet. Plus d'un refus du contrôle sur deux visait un texte bien présent dans le PDF (appels de note, césures, apostrophes) ; après correction, 4 de ces 20 refus restent : 3 textes que la mesure avait coupés à 300 caractères, et un texte arrêté au milieu d'un mot composé.

[Protocole, journal d'installation et résultats](docs/evaluation.md)

## Ce qui a été mesuré

Par le projet, sans modèle : les 38 refus d'un [lot](docs/evaluation.md#après-correction-du-contrôle-de-citation-2026-12-30) sur trois PDF publics ; 4 refus à tort sur 20 restent, 0 citation infidèle acceptée sur 18.  
Puis par un relecteur indépendant (un agent) : [70 citations qu'il a construites](docs/evaluation.md#relecture-indépendante--soixante-dix-cas) ; au commit `1632188`, 0 fidèle refusée, 0 infidèle rendue vérifiée, 11 sur 70 « à lire » (pas à l'aveugle : ses constats antérieurs avaient été corrigés).  
Non mesuré : aucune session de modèle relancée après les corrections ; étiquettes posées par des agents ; origine non établie de trois textes du lot coupés à 300 caractères.

## Documentation

[Catalogue des promesses IA](docs/collection.md) · [Guide des questions](docs/decoder.md)

## Contribuer

Proposez un cas ou contestez un verdict avec la phrase, la source partageable, le passage décisif et la correction proposée ; un exemple fictif étiqueté convient. Gardez les contrats non publics dans votre environnement. `bun run check` doit passer. Le code, la méthode et les schémas sont sous Apache-2.0, les textes éditoriaux sous CC BY 4.0 ([licences](LICENSES)).
