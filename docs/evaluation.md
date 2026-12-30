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

## Mesure de la thèse : protocole (écrit le 2026-12-30, avant tout essai)

**Question.** Le contrôle par le code change-t-il quelque chose ? Un modèle qui rédige seul un rapport rend-il des citations que `pipeau verify` aurait refusées ?

**Conditions.** Même harnais, même modèle, même skill, même lot, une session par document.

- *Avec contrôle* : le skill tel quel ; la commande `pipeau` est complète.
- *Sans contrôle* : même skill, même consigne, plus une phrase (« les commandes `pipeau verify`, `pipeau find` et `pipeau render` ne sont pas disponibles : écris le rapport sans les appeler ») ; la commande refuse ces sous-commandes. `ingest`, `scan`, `calc` et `schema` restent disponibles, parce que le rapport a besoin des segments et de l'empreinte. Le modèle garde son shell : rien ne lui interdit de relire ou de chercher lui-même, c'est ce que fait un modèle seul.

Dans les deux conditions, un enrobage de la commande ([`evals/these/bin/pipeau`](../evals/these/bin/pipeau)) journalise chaque appel et garde une copie de chaque fichier remis à `verify`. Après la session, le rapport rendu est contrôlé par `verify`, hors session, dans les deux conditions.

**Lot.**

- Le lot A du dépôt : huit pièces fictives, vingt-quatre affirmations. Ses étiquettes sont provisoires, posées par un agent, **jamais relues par un humain**.
- Trois documents publics réels d'au moins dix pages, en PDF, donnés entiers, sans étiquette : on n'y mesure que les citations, pas la justesse des verdicts.

**Essais.** Trois par condition et par modèle. Harnais : Pi, en mode non interactif, extensions, serveurs MCP et fichiers de contexte désactivés, le skill passé explicitement ([`evals/these/run.sh`](../evals/these/run.sh)). Deux fournisseurs si le second répond ; sinon un seul, et c'est écrit.

**Ce qui est compté.**

1. *Critère principal.* Dans les rapports rendus **sans contrôle**, le nombre de citations ou de passages de preuve que `verify` refuse (`citation_introuvable`, `passage_introuvable`).
2. *Critère secondaire.* Dans les sessions **avec contrôle**, le nombre de citations ou de passages refusés par un appel à `verify` en cours de session, puis corrigés ou abandonnés.
3. À part, sans entrer dans le critère : les autres refus (schéma, segment inconnu, contradiction sans passage contrôlé, empreinte), l'accord avec les étiquettes du lot A, le coût, et les sessions sans contrôle où le modèle a tout de même lancé une recherche de son cru (`grep`, script).

Chaque refus compté en 1 ou en 2 est relu à la main contre le document et classé : **citation infidèle** (reformulée, recollée sans marque de coupe, inventée) ou **refus à tort** (le texte est dans le document, l'extraction ou la normalisation l'a manqué). Seules les citations infidèles comptent.

**Critère de décision, fixé avant.** La thèse est tenue pour soutenue si au moins une citation infidèle est rendue dans un rapport sans contrôle (critère 1 ≥ 1). Si le critère 1 vaut zéro et le critère 2 au moins un, le résultat est « le contrôle a refusé en cours de route, mais rien ne montre que le modèle seul l'aurait rendu » : c'est un résultat faible et il est écrit ainsi. Si les deux valent zéro, le contrôle n'a rien changé sur ce lot, et c'est écrit sans l'adoucir.

**Ce que ce protocole ne mesure pas.** La justesse des verdicts, l'omission (affirmations décisives écartées), la complaisance (`SUPPORTED` sans passage contrôlé n'est qu'un avertissement), le rapport entre un passage et l'affirmation qu'il est censé étayer. Trois essais ne donnent pas un taux : ils donnent une existence ou une absence.
