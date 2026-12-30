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

Claude Code 2.1.337, modèles `claude-haiku-5-5` et `claude-sonnet-5-5` (les deux que liste le fichier de résultats), plugin chargé depuis ce dépôt par `--plugin-dir` (pas par une installation), une session par pièce du lot A ([script](../evals/run-harness.sh), [résultat](../evals/results/2026-12-09-claude-code-lot-a.json)).

| Indicateur | Valeur |
| --- | --- |
| Rapports acceptés par `pipeau verify` | 8 sur 8 |
| Citations introuvables | 0 |
| Accord sur le soutien avec les étiquettes | 19 sur 24 (79 %) |
| Contradictions : précision, rappel | 8 sur 8, 8 sur 8 |
| Coût | environ 0,55 USD pour l'essai retenu (47 tours, 2 refus de permission) |

Les cinq écarts sont des nuances entre « rien ne soutient » (UNSUPPORTED) et « hors de nos moyens de trancher » (UNCHECKABLE) pour quatre d'entre eux, et entre SUPPORTED et PARTIAL pour D3 (vrai en valeur absolue, trompeur parce que le volume a baissé). Ce sont des cas où l'étiquette elle-même se discute : c'est exactement ce qu'une double annotation humaine doit trancher.

**À ne pas sur-interpréter.** Étiquettes posées par un agent de la même famille que le modèle évalué, un seul essai par pièce, pièces fictives courtes, un seul harnais. La « source » remise au modèle est la liste des trois affirmations de la pièce, une par paragraphe, et la pièce fait trois phrases : l'extraction des affirmations dans un vrai document et la recherche de la pièce compétente ne sont pas exercées. Ce résultat montre que la chaîne fonctionne de bout en bout (le plugin se charge, le skill se déroule, le contrôle accepte), pas que la qualité est établie. Il a aussi révélé deux défauts corrigés : le serveur MCP se fermait aussitôt, et le skill ne disait pas de passer les pièces à `verify --evidence`.

Codex 0.175.0 : le skill copié sous `.agents/skills/audit` a été trouvé et lu, mais `codex exec` non interactif a bloqué l'exécution des commandes (demande d'approbation sans client) ; aucune mesure, et le contournement du bac à sable n'a pas été utilisé.

Pas mesuré à cette date : OpenCode et Pi, Codex de bout en bout, plusieurs essais par pièce, pièces réelles, PDF et PPTX réels. Les sections datées du 2026-12-30 ci-dessous en couvrent une partie.

## Essai d'installation propre (2026-12-30)

Premier essai depuis un poste sans rien de Pipeau dans la configuration du harnais : chaque harnais pointe sur un dossier jetable (`CLAUDE_CONFIG_DIR`, `PI_CODING_AGENT_DIR`, `CODEX_HOME` sous `mktemp -d`), on suit le README tel qu'il était au commit `99966d8`, on note le premier point de rupture. Poste : Linux x64, Bun 1.4.4, Node présent. `npm view pipeau` répond 404 ce jour.

| Harnais, version | Commande | Résultat | Premier point de rupture |
| --- | --- | --- | --- |
| Claude Code 2.1.358 | `claude plugin marketplace add libre-ai/pipeau` | Réussi, sans authentification (clone HTTPS). | aucun |
| | `claude plugin install pipeau@libre-ai` | Réussi : plugin 0.5.0 au commit `99966d8`, dépendances installées dans le dossier du plugin. | aucun |
| | `<plugin>/bin/pipeau doctor` | « Permission non accordée ». | **`bin/pipeau` est suivi en mode 644** : la commande nue ne se lance pas. `bun <plugin>/bin/pipeau.ts doctor` et `ingest examples/detection.md` fonctionnent. Sans Bun dans le PATH : « Bun (ou Node avec dist/pipeau.mjs) est requis », et `dist/` n'est pas livré. |
| | `/pipeau:audit examples/detection.md` | **Non lancé.** | L'audit demande une session authentifiée. Le seul moyen était de copier les identifiants du poste, dont le jeton était expiré : la session jetable l'aurait renouvelé, au risque de déconnecter le harnais réel. À rejouer par le propriétaire après reconnexion. |
| Pi 1.12.0 | `pi install git:github.com/libre-ai/pipeau` | Réussi (clone, 129 paquets par npm). Le skill `audit` et l'outil `pipeau` sont vus par le modèle. | aucun |
| | `pi -p --model anthropic/claude-fable-5-2 "/audit examples/detection.md"` | Sortie vide, code 0, aucun appel au modèle. | **La commande `/audit` ne fait rien en mode non interactif.** Mode interactif non essayé. |
| | même commande, consigne en clair (« Utilise le skill audit sur examples/detection.md… ») | Réussi en une minute : `ingest`, `scan`, `calc`, `verify` sur les affirmations puis sur le rapport (accepté, 2 citations, 5 passages), `render`. Rapport revérifié hors session : accepté. | aucun ; l'outil tourne dans le processus de Pi, Bun n'a pas servi |
| Codex 0.174.0 | copie de `adapters/codex/.agents/skills/audit` dans `.agents/skills/` d'un dossier vide, puis `codex exec --sandbox workspace-write "Passe examples/detection.md au crible avec le skill audit"` | Skill trouvé et lu. | **`pipeau` n'est pas dans le PATH et la notice de l'adaptateur renvoie à une commande qui ne s'obtient nulle part.** L'agent a fouillé le disque, trouvé un clone du dépôt déjà présent sur ce poste et lancé `bun <clone>/bin/pipeau.ts` ; le rapport a été accepté. Un inconnu n'a pas ce clone : pour lui l'essai s'arrête ici. L'agent a aussi écrit ses fichiers dans `/tmp`, hors du dossier de travail. |
| OpenCode | non essayé | | |

Ce que l'essai change : le README dit désormais que Bun est requis, retire la voie npm, demande un clone pour Codex et donne la consigne en clair pour Pi ; `bin/pipeau` passe en mode exécutable (non revérifié dans Claude Code). Ce qu'il ne change pas : les notices des adaptateurs, générées, disent toujours « installer la commande `pipeau` ».

Les dossiers jetables ont été supprimés après l'essai.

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
