# Évaluation

## Ce qui est mesuré aujourd'hui (déterministe, sans modèle)

`pipeau eval run` (ou `bun run eval`), trois lots :

- **Lot A** : vingt-quatre affirmations sur huit pièces fictives ([dossier](../examples/pilote-24.md)). On contrôle que chaque étiquette se lit dans les pièces, que les rapports de référence sont acceptés, et que **chaque corruption** (citation inventée, passage inventé, contradiction sans passage) est refusée par `verify`.
- **Lot B** : signaux de vocabulaire attendus, faux positifs évités, nombres recalculés (écarts, concordances, pourcentages sans effectif).
- **Lot C** : contenus hostiles signalés (instructions, texte caché, caractères d'étiquette), contenu ordinaire laissé tranquille, treize adresses interdites refusées.

Ces contrôles ont déjà révélé et fait corriger quatre défauts : mots accentués ignorés par les motifs d'injection, ratios écrits « sur 200, 198 », texte masqué recopié dans le texte lisible, séquences d'étiquette Unicode non repérées.

## Mesurer un harnais (avec un modèle)

```sh
pipeau eval prepare runs/essai-1        # source.md, piece.md, prompt.txt par pièce
# lancer le harnais sur chaque pièce (une session par pièce), il écrit runs/essai-1/<A..H>.report.json
pipeau eval score runs/essai-1 -o runs/essai-1/score.json
```

Le score donne : rapports acceptés, accord sur le soutien, précision et rappel des contradictions, citations introuvables. Consigner le harnais, sa version, le modèle et la date à côté du score (`evals/runs/` n'est pas suivi).

## Statut des étiquettes

Les étiquettes de `evals/lot-*/cases.json` sont **provisoires, posées par un agent** (`etiquettes.statut`). Aucune concordance humaine n'est mesurée. Avant de publier un chiffre :

1. deux relecteurs annotent le lot A à partir du dossier d'annotation, sans voir les étiquettes ni la lecture de l'autre ;
2. on calcule l'accord (kappa de Cohen) et on arbitre les écarts ;
3. on remplace les étiquettes, on passe `statut` à `double-annotation-humaine` ;
4. on ajoute un lot de promesses réelles, rendues publiques avec accord, annoté de la même façon.

Critère d'utilité à trente jours (inchangé) : trois équipes indépendantes documentent chacune une décision réelle changée ou confirmée par une preuve retrouvée, sur au moins deux domaines. [Pilote historique](pilote.md).

## Première mesure avec un modèle (2026-12-09)

Claude Code 2.1.337, modèle `claude-sonnet-5-5`, plugin chargé depuis ce dépôt, une session par pièce du lot A ([script](../evals/run-harness.sh), [résultat](../evals/results/2026-12-09-claude-code-lot-a.json)).

| Indicateur | Valeur |
| --- | --- |
| Rapports acceptés par `pipeau verify` | 8 sur 8 |
| Citations introuvables | 0 |
| Accord sur le soutien avec les étiquettes | 19 sur 24 (79 %) |
| Contradictions : précision, rappel | 7 sur 7, 7 sur 7 |
| Coût | environ 0,55 USD pour l'essai retenu |

Les cinq écarts sont des nuances entre « rien ne soutient » (UNSUPPORTED) et « hors de nos moyens de trancher » (UNCHECKABLE) pour quatre d'entre eux, et entre SUPPORTED et PARTIAL pour D3 (vrai en valeur absolue, trompeur parce que le volume a baissé). Ce sont des cas où l'étiquette elle-même se discute : c'est exactement ce qu'une double annotation humaine doit trancher.

**À ne pas sur-interpréter.** Étiquettes posées par un agent de la même famille que le modèle évalué, un seul essai par pièce, pièces fictives courtes, un seul harnais. Ce résultat montre que la chaîne fonctionne de bout en bout (le plugin se charge, le skill se déroule, le contrôle accepte), pas que la qualité est établie. Il a aussi révélé deux défauts corrigés : le serveur MCP se fermait aussitôt, et le skill ne disait pas de passer les pièces à `verify --evidence`.

Codex 0.175.0 : le skill copié sous `.agents/skills/audit` a été trouvé et lu, mais `codex exec` non interactif a bloqué l'exécution des commandes (demande d'approbation sans client) ; aucune mesure, et le contournement du bac à sable n'a pas été utilisé.

Pas encore mesuré : OpenCode et Pi (non installés ici), Codex de bout en bout, plusieurs essais par pièce (variance), pièces réelles, PDF et PPTX réels.
