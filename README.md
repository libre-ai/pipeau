# Pipeau

> **Détecteur de pipeau IA.** On ne cherche pas *qui* a écrit : on cherche *ce qui est affirmé* et *ce qui l’étaye*.

Petite expérimentation faite pour le plaisir, sans autre ambition. Elle passe au crible les affirmations d'une présentation, d'une page web, d'un document, d'un PDF, d'un diaporama ou d'une vidéo (par son transcript) et rend, pour chaque affirmation décisive, **ce qui est dit**, **ce que les pièces établissent** et **la question qui tranche**. Votre agent lit et juge, sans clé d'API ; la commande `pipeau` contrôle les citations. Exemples : [le cas du détecteur](examples/detection.md), [les trois sollicitations](examples/trois-sollicitations.md).

## La limite

`pipeau verify` **vérifie qu'une citation est présente dans la source, pas que l'affirmation en découle.** Il refuse un rapport dont une citation ou un passage de preuve est introuvable. Il ne juge aucun verdict, ne recalcule aucun nombre du rapport, ne dit rien de la vérité de la pièce, et ne s'exécute que si on le lance. Code 3 : rien n'est refusé, mais une citation reste « à lire ». [Règles du contrôle](docs/controle.md)

## Lancer

**Bun est requis.** La commande `pipeau` n'est publiée ni sur npm ni en binaire : elle se lance depuis un clone ou depuis le plugin installé.

| Harnais | Installation | Usage |
| --- | --- | --- |
| Claude Code | `claude plugin marketplace add libre-ai/pipeau` puis `claude plugin install pipeau@libre-ai` | `/pipeau:audit <chemin\|url>` |
| Pi | `pi install git:github.com/libre-ai/pipeau` | « Utilise le skill audit sur `<chemin\|url>` » |
| Codex | cloner, `bun install`, copier [`adapters/codex/.agents/skills/audit`](adapters/codex) dans `.agents/skills/` ; le clone reste nécessaire | « Passe ce document au crible avec le skill audit » |
| OpenCode (non essayé) | copier [`adapters/opencode/.opencode`](adapters/opencode) dans le projet | `/audit <chemin\|url>` |

En ligne de commande, depuis un clone après `bun install` (`pipeau` désigne `bun bin/pipeau.ts`) :

```sh
pipeau ingest examples/detection.md -o source.json   # lire la source
pipeau scan source.json --pack ia                    # vocabulaire, nombres, graphiques, instructions cachées
pipeau find source.json "détecte 99 %"               # retrouver une citation
pipeau calc "99/(99+999)"                            # calculer sans interpréteur
pipeau verify examples/detection.report.json --source source.json
pipeau render examples/detection.report.json --source source.json --format html -o rapport.html
```

`pipeau --help` liste les autres commandes.

## Pour aller plus loin

[Sources prises en charge](docs/sources.md) · [Modèle de menace](docs/securite.md) · [Packs et profils](docs/packs.md) · [Guide des questions](docs/decoder.md) · [Catalogue des promesses IA](docs/collection.md)

`bun run check` doit passer avant une contribution. Code et schémas sous Apache-2.0, textes éditoriaux sous CC BY 4.0 ([licences](LICENSING.md)).
