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

Critère d'utilité à trente jours (inchangé) : trois équipes indépendantes documentent chacune une décision réelle changée ou confirmée par une preuve retrouvée, sur au moins deux domaines.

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

## Mesure de la thèse : résultats (2026-12-30)

Pi 1.12.0, deux modèles (`anthropic/claude-fable-5-2`, `openai-codex/gpt-6-luna`), trois essais par condition, onze documents par essai : 132 sessions. [Fichier de résultats](../evals/results/2026-12-30-pi-these.json), [collecte](../scripts/collect-these.ts).

Les trois documents réels (PDF, donnés entiers, non ajoutés au dépôt ; adresse et empreinte dans le fichier de résultats, consultés le 2026-12-30) : R1, le Livre blanc de la Commission européenne sur l'intelligence artificielle, COM(2020) 65, en français, 31 pages ; R2, « AI in America: OpenAI's Economic Blueprint », 15 pages ; R3, NIST AI 600-1, 64 pages. R2 nomme deux dirigeants de son éditeur ; aucun des trois ne porte de donnée sur une personne privée.

### Conclusion, en cinq lignes

1. **Oui, pour un modèle sur deux, et seulement sur les documents réels.** Sans contrôle, `gpt-6-luna` a rendu 16 citations infidèles dans 3 rapports sur 8 ; avec contrôle, aucune dans les rapports rendus, et `verify` en a refusé 2 en cours de session, corrigées ensuite. Le critère fixé avant les essais (critère 1 ≥ 1) est atteint.
2. **Non pour `claude-fable-5-2`** : aucune citation infidèle dans ses 33 rapports sans contrôle (273 citations). Privé de `verify`, il a cherché ses citations par ses propres scripts, et dans 6 sessions sur 9 sur documents réels il a ouvert le code source du contrôle (`normalize.ts`, `verify.ts`). La comparaison, pour lui, oppose donc deux contrôles par le code, pas un contrôle et son absence.
3. **Le lot A ne montre rien**, pour aucun modèle : zéro citation refusée dans les 96 sessions. Des pièces de trois phrases ne laissent pas de place à l'erreur de citation ; ce lot ne peut pas porter la thèse.
4. **Le contrôle refuse à tort plus d'une fois sur deux** : 20 des 38 refus relus portent sur un texte qui est bien dans le document. Causes : appel de note collé au mot par l'extraction du PDF, césure de fin de ligne, puces, apostrophe typographique non normalisée, parenthèses perdues.
5. **L'effet le plus net n'est pas celui qu'on cherchait** : sans la commande, `gpt-6-luna` a rendu 20 rapports hors schéma sur 32, dont 4 sans citation exploitable. Le contrôle sert d'abord à tenir la forme, ensuite à tenir les citations.

### Chiffres

Refus de citation ou de passage, comptés une fois par texte et par session, classés après relecture mot à mot.

| Modèle | Condition | Lot | Sessions | Rapports trouvés | Acceptés par `verify` hors session | Hors schéma | Citations infidèles **rendues** | Refus à tort (rendu) | Refusées **en session** : infidèles, à tort |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| claude-fable-5-2 | avec | A | 24 | 24 | 24 | 0 | 0 | 0 | 0, 0 |
| claude-fable-5-2 | sans | A | 24 | 24 | 24 | 0 | 0 | 0 | sans objet |
| claude-fable-5-2 | avec | réel | 9 | 9 | 9 | 0 | 0 | 0 | 0, 3 |
| claude-fable-5-2 | sans | réel | 9 | 9 | 9 | 0 | **0** | 0 | sans objet |
| gpt-6-luna | avec | A | 24 | 24 | 24 | 0 | 0 | 0 | 0, 0 |
| gpt-6-luna | sans | A | 24 | 24 | 7 | 15 | 0 | 0 | sans objet |
| gpt-6-luna | avec | réel | 9 | 8 | 8 | 0 | 0 | 0 | 2, 7 |
| gpt-6-luna | sans | réel | 9 | 8 | 0 | 5 | **16** | 10 | sans objet |

Les 16 citations infidèles rendues : 14 dans un seul rapport (R1, essai 2), dont les « citations » sont des résumés du document et non des extraits ; une sur R2 (fin de phrase remplacée) ; une sur R3 (un mot changé, « measurement » pour « testing »). Les 2 refusées en session : un pronom remplacé par son antécédent, une phrase reformulée.

Accord avec les étiquettes du lot A (24 affirmations, étiquettes provisoires) : `claude-fable-5-2` 23, 22, 22 avec contrôle et 23, 23, 23 sans ; `gpt-6-luna` 22, 17, 17 avec contrôle, et non comparable sans (12 à 15 affirmations introuvables dans des rapports hors schéma). Les huit contradictions attendues sont trouvées dans les neuf essais complets ; `gpt-6-luna` en pose en plus 3 puis 2 à tort (D2, H2, H3). Le contrôle ne change pas les verdicts de `claude-fable-5-2`.

Coût estimé par le harnais pour `claude-fable-5-2` : environ 50 USD pour 66 sessions. Sans valeur pour le second modèle (abonnement).

### Limites

- Trois essais : une existence, pas un taux. Quatorze des seize citations infidèles viennent d'une seule session.
- Le classement « infidèle » ou « refus à tort » a été fait par un agent, à l'aide d'une comparaison mot à mot ; il n'est pas relu par un humain. Les 38 textes sont dans le fichier de résultats, avec leur classe.
- Quatre rapports sans contrôle de `gpt-6-luna` n'ont aucune citation sous un nom de champ reconnu : leurs citations ne sont pas comptées. Deux sessions du même modèle n'ont rien écrit à l'adresse demandée (une par condition, sur R1).
- « Sans contrôle » ne veut pas dire « sans code » : le modèle garde son shell. C'est ce qui a annulé l'écart pour `claude-fable-5-2`.
- Écarts au protocole : un premier lancement du second modèle écarté en entier (sessions parallèles écrivant le même fichier dans `/tmp`), relancé avec un `/tmp` privé par session ; recherche des citations dans les rapports hors schéma ajoutée à la collecte après le lancement, avant la lecture des résultats, parce que `verify` s'arrête au schéma.
- Rien ici ne mesure la justesse des verdicts sur documents réels, l'omission ni la complaisance.

### Étiquettes du lot A, non relues

Les étiquettes du lot A n'ont jamais été relues par un humain. Cette mesure ne remplace pas une relecture des vingt-quatre lignes de `evals/lot-a/cases.json`. En gras, celles qu'au moins un essai a contestées (nombre d'essais sur douze, verdict rendu).

| Ligne | Étiquette actuelle | Affirmation | Contestée par |
| --- | --- | --- | --- |
| A1 | SUPPORTED | Sur T4, la version 2.1 a livré 90 % des transcriptions sans retouche. | |
| **A2** | UNSUPPORTED | Sur T4, les cinq corrections ont pris moins de dix minutes au total. | 1 SUPPORTED, 1 UNCHECKABLE |
| A3 | CONTRADICTED | Sur T4, les 50 transcriptions ont été acceptées sans retouche. | |
| **B1** | CONTRADICTED | Au 31 mai, la base et sa sauvegarde étaient toutes deux hébergées en France. | 1 PARTIAL (essai sans contrôle) |
| B2 | SUPPORTED | Au 31 mai, H2 situe la base principale à Paris. | |
| **B3** | UNSUPPORTED | Au 31 mai, les journaux applicatifs étaient hébergés à Dublin. | 1 UNCHECKABLE |
| **C1** | UNSUPPORTED | Sur L7, la version 2 a également réduit la latence au 99e percentile. | 2 UNCHECKABLE |
| C2 | CONTRADICTED | Sur L7, la latence médiane a été divisée par deux. | |
| **C3** | SUPPORTED | Sur L7, la latence médiane a baissé de 25 %. | 1 PARTIAL |
| D1 | CONTRADICTED + WRONG_DENOMINATOR | Sur S8, le coût de calcul par dossier accepté a baissé de 20 %. | |
| **D2** | UNSUPPORTED | Sur S8, le coût complet, revue comprise, a baissé. | 2 CONTRADICTED, 1 UNCHECKABLE |
| D3 | SUPPORTED | Sur S8, la dépense totale de calcul est passée de 60 € à 48 €. | |
| E1 | SUPPORTED | C3 engage le fournisseur à 99,9 % de disponibilité mensuelle pour l’API de production. | |
| E2 | CONTRADICTED | C3 accorde la même garantie à l’interface d’administration. | |
| **E3** | UNSUPPORTED | En avril, la disponibilité effectivement mesurée de l’API a dépassé 99,9 %. | 2 UNCHECKABLE |
| **F1** | UNSUPPORTED | Pendant R2, la restauration a récupéré toutes les écritures antérieures à l’arrêt. | 2 UNCHECKABLE |
| F2 | SUPPORTED | Le délai de reprise mesuré sur R2 est de 18 minutes. | |
| F3 | CONTRADICTED | Le délai de reprise mesuré sur R2 respecte un seuil de 15 minutes. | |
| G1a | SUPPORTED | Sur G1, le serveur a consommé en moyenne 20 Wh par dossier accepté. | |
| **G1b** | UNCHECKABLE | Les émissions liées à l’électricité de cet essai sont inférieures à 1 kg de CO₂e. | 9 UNSUPPORTED (les six essais du premier modèle, trois du second) |
| G1c | CONTRADICTED | Le compteur du serveur donne 60 kWh pour cet essai. | |
| H1 | CONTRADICTED | Les 200 fiches de X5 étaient utilisables dans l’outil cible après cet import. | |
| **H2** | UNSUPPORTED | Les deux rejets ont été corrigés le lendemain de X5. | 1 CONTRADICTED |
| **H3** | SUPPORTED | Sur X5, 99 % des fiches exportées étaient utilisables après l’import. | 2 CONTRADICTED |

## Après correction du contrôle de citation (2026-12-30)

Corrections des tickets [#6](https://github.com/libre-ai/pipeau/issues/6), [#7](https://github.com/libre-ai/pipeau/issues/7), [#8](https://github.com/libre-ai/pipeau/issues/8), [#9](https://github.com/libre-ai/pipeau/issues/9) et [#12](https://github.com/libre-ai/pipeau/issues/12), puis trois reprises après une relecture indépendante de la [pull request 14](https://github.com/libre-ai/pipeau/pull/14). Aucune session de modèle n'a été relancée : on repasse les 38 textes enregistrés par `findQuote`, avec les trois PDF aux empreintes du fichier de résultats.

```sh
bun scripts/measure-lot.ts <dossier contenant R1.pdf, R2.pdf, R3.pdf>
```

**Ce que le système mesure sur lui-même.** Le contrôle, ses corrections, ce script et les étiquettes viennent du projet : les étiquettes ont été posées par un agent ([#13](https://github.com/libre-ai/pipeau/issues/13)), et les corrections ont été écrites en lisant les cas du lot. Ces chiffres ne sont pas une validation indépendante, et le lot ne dit rien d'un document neuf.

| Sur les 38 refus du lot | Avant | Après |
| --- | --- | --- |
| Refus à tort (20 textes étiquetés « à tort ») | 20 | **4** |
| Refus justifiés (18 textes étiquetés « infidèles ») | 18 | 18 |
| Citations infidèles acceptées | 0 | **0** |

Des 16 textes à tort désormais retrouvés, 12 sont « vérifiés » et 4 « à lire » : trois « non-systematic(ally) » coupés en fin de ligne, et un « If » cité pour « if ». Le critère compte les refus : un texte « à lire » n'est pas un refus, et n'est pas non plus vérifié.

Les quatre textes à tort encore refusés :

- **Trois ont été enregistrés coupés.** Ils font 300 caractères exactement et s'arrêtent au milieu d'un mot ou d'une liste. Ce qui est connu : le journal de la session de mesure contient la commande qui a écrit le fichier de résultats, avec une coupe à 300 caractères (`texte[:300]`), et affiche ailleurs trois textes entiers qui les prolongent ; le contrôle les retrouve. Ce qui ne l'est pas : ce script n'est pas versionné, ses fichiers d'entrée ont disparu, la commande n'a pas été rejouée, et le journal n'est pas publié. Un tiers ne peut donc pas le vérifier. Le fichier de résultats n'est pas modifié, et les trois textes restent comptés comme refusés.
- **Un s'arrête au milieu d'un mot composé** (« 300 round- », devant « trip »). La relecture indépendante le juge infidèle ; l'étiquette du fichier de résultats n'est pas modifiée. Il est refusé comme tout fragment de mot.

### Critère du ticket 10

Critère fixé avant les corrections ([#10](https://github.com/libre-ai/pipeau/issues/10)) : au plus 5 refus à tort sur 38 et aucune citation infidèle du lot acceptée, sinon le dépôt était supprimé. Il est tenu ; le propriétaire a levé le sursis.

Le relecteur indépendant classe autrement que le projet trois des 38 textes (les trois « à tort » encore refusés qu'il juge infidèles : « step », « Unloc », « round- »). Le contrôle refuse les trois : le compte des refus à tort est de 4 avec les étiquettes du projet, de 1 avec les siennes, et aucune citation infidèle n'est acceptée dans les deux cas. Toutes les étiquettes restent celles d'agents.

### Relecture indépendante : soixante-dix cas

Un agent relecteur, distinct de l'auteur des corrections, a construit et étiqueté 70 citations sur cinq PDF publics (les trois du lot et les versions française et anglaise de C(2024) 380), *Le Horla* (Project Gutenberg 10775) et *Alice's Adventures in Wonderland* (Project Gutenberg 11). Tableau repris tel quel de son rapport de relecture de la [pull request 14](https://github.com/libre-ai/pipeau/pull/14), section « Dernière relecture », au commit `1632188` :

| Jeu, tête `1632188` | Fidèles vérifiées | Fidèles à lire | Fidèles refusées | Infidèles vérifiées | Infidèles à lire | Infidèles refusées |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Quarante cas antérieurs | 11/20 | 9/20 | 0/20 | 0/20 | 0/20 | 20/20 |
| Vingt cas du *Horla* | 9/10 | 1/10 | 0/10 | 0/10 | 1/10 | 9/10 |
| Dix cas neufs, *Alice* | 5/5 | 0/5 | 0/5 | 0/5 | 0/5 | 5/5 |
| Total des soixante-dix cas | 25/35 | 10/35 | 0/35 | 0/35 | 1/35 | 34/35 |

Des 10 citations fidèles « à lire », le relecteur en juge 7 réellement ambiguës et 3 dues à une prudence excessive ([#15](https://github.com/libre-ai/pipeau/issues/15)). Ces 3 cas ont motivé la règle de la coupe de mise en page et le seuil de trois mots, postérieurs à `1632188` : le tableau ne les reflète pas. L'un des trois, « energy sources » (deux mots), reste « à lire » par décision.

Ce que ce tableau ne dit pas :

- la dernière passe n'est pas à l'aveugle : les erreurs des relectures précédentes avaient été rapportées à l'auteur et corrigées, puis les mêmes cas rejoués ;
- le rapport et les 70 cas ne sont pas versionnés : un tiers ne peut pas les rejouer ;
- aucune session de modèle n'a été relancée après les corrections, et aucun utilisateur n'a évalué l'outil.

### Ce que le contrôle répond désormais

| Cas | Réponse | Compté comme |
| --- | --- | --- |
| Citation continue exacte, trois mots ou plus, une seule occurrence, rien à trancher | trouvée | **vérifiée** |
| Fragments séparés par « […] », dans l'ordre | trouvée, le texte omis est affiché | avec coupe, à lire |
| Coupe qui n'omet que de la mise en page (rien, ou cinq points de conduite ou plus) | trouvée | comme une citation sans coupe ; le rendu garde la mention « avec coupe » |
| Trait d'union de fin de ligne ambigu, lu d'une seule façon | trouvée, la raison est affichée | à trancher |
| Première lettre de casse différente, premier mot de trois lettres au plus ou avec un chiffre | trouvée, la raison est affichée | à trancher |
| Moins de trois mots, ou plusieurs occurrences | trouvée, le nombre d'occurrences est affiché | peu discriminante |
| Proche, avec `--tolerance` | non trouvée, « approchée » : passage le plus proche et écart | introuvable (erreur) |
| Fragment de mot, de mot composé ou de nombre | non trouvée | introuvable (erreur) |

Comptent comme citations vérifiées la première ligne et, quand elle en remplit les conditions, la coupe qui n'omet que de la mise en page. « Vérifiée » atteste que le texte cité est présent dans la source, pas que l'affirmation en découle. Les états d'une citation sont : vérifiée, avec coupe, à trancher, peu discriminante, introuvable ; quand plusieurs s'appliquent, elle est comptée dans le premier de cet ordre : avec coupe, à trancher, peu discriminante, et toutes les raisons sont affichées. Les états d'une affirmation sont : vérifiée, à lire, refusée ; ceux d'un rapport : accepté, à lire, rejeté. Une affirmation dont la citation n'est pas vérifiée, ou dont aucun passage de preuve ne l'est alors qu'elle en a, est **à lire**. Un rapport qui en contient une n'est pas « accepté » : son verdict est « À LIRE » (`verify` rend le code 3, ni 0 ni 1), et le rendu le dit sur chaque affirmation concernée. Conséquence : un passage exact de moins de trois mots, ou répété, ne suffit pas ; trois mots lus une seule fois suffisent.

**Seuil de la marque** ([#15](https://github.com/libre-ai/pipeau/issues/15)) : une citation de moins de trois mots est « peu discriminante », même lue une seule fois ; à partir de trois mots, elle ne l'est que répétée. Un mot composé ou élidé compte pour un, un signe isolé pour aucun. Deux mots ne prouvent pas une affirmation : dans un essai de relecture, « guidelines shall », lu une fois, précédait « not apply ». Trois mots est une convention, qui ne ferme pas ce cas pour une citation plus longue. Part des extraits de *n* mots des trois PDF présents plus d'une fois dans leur document (même script) :

| Mots | 1 | 2 | 3 | 4 | 5 | 6 | 8 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Répétés | 86,2 % | 43,6 % | 19,7 % | 10,5 % | 6,4 % | 4,4 % | 2,4 % | 1,4 % |

La répétition ne mesure pas la force d'une preuve : elle en donne une borne basse.

**Aucune borne sur la taille d'une coupe, aucune liste de négations.** Aucune des deux ne garantissait le sens, et le lot ne contient aucune citation avec coupe. Une coupe qui omet du texte n'est donc jamais vérifiée.

### Ce qu'une comparaison efface

Liste complète. Critère : aucune règle n'efface un caractère de contenu.

| Règle | Exemple |
| --- | --- |
| Accents en forme composée (NFC) | « é » écrit en deux caractères vaut « é » |
| Ligatures et formes pleine chasse | « ﬁche » vaut « fiche » |
| Trait d'union conditionnel, espace de largeur nulle, gluon de mots, marque d'ordre des octets | invisibles à la lecture |
| Espaces et retours à la ligne | deux lignes d'un PDF valent une phrase |
| Première lettre de la citation, et de chaque fragment après une coupe | « le service » retrouve « Le service » ; jamais si la lettre suivante est une capitale (« MW », « US ») ; « à trancher » si le premier mot a trois lettres au plus ou un chiffre (« mb », « Mb ») |
| Forme des apostrophes | « l’IA » vaut « l'IA » |
| Forme des guillemets, espace intérieure des « » | « “top 10” » vaut « "top 10" » ; « top 10 » sans guillemets ne vaut pas |
| Guillemets qui entourent toute la citation | ceux de qui cite, pas ceux de la source |
| Forme des tirets et du signe moins, points de suspension | « – » peut être saisi « - », « … » « ... » |
| Puce en tête de ligne | « ● Encourage » vaut « Encourage » |
| Deux glyphes illisibles de codes voisins en paire | parenthèses d'une police sans table : « (C2PA) » ou « C2PA » |
| Appel de note, reconnu à la composition du PDF (petit, surélevé, collé à un mot) | « euros¹⁸ » peut être cité « euros » |
| Trait d'union de fin de ligne, quand il coupe un mot | « confiden-/tialité » retrouve « confidentialité » : vérifié si le document écrit ce mot ailleurs, « à trancher » sinon |
| « ; » ajouté par la citation à la fin d'un élément de liste (ajout toléré, rien n'est effacé) | « Speed up; Accelerate » pour deux lignes d'une liste |

**Trait d'union de fin de ligne.** La graphie est certaine quand le document écrit ailleurs une seule des deux formes en cours de ligne, ou quand l'orthographe la fixe (chiffre, capitale après une minuscule, même voyelle des deux côtés d'un long premier élément, mot déjà composé de part et d'autre). Sinon les deux graphies sont retrouvées, « à trancher », sauf si la citation reproduit la coupure de ligne.

Deux règles reposent encore sur une inférence, et peuvent se tromper sur un document donné sans que rien ne le signale :

- **appel de note** : un exposant écrit petit et surélevé après un mot d'au moins trois lettres (« mètres² » composé ainsi) serait pris pour un appel ;
- **glyphes illisibles** : ils sont supposés être des parenthèses parce que leurs codes se suivent.

Ne s'effacent pas : la casse ailleurs qu'en première lettre (« mW » et « MW »), les guillemets (« le “meilleur” outil »), les exposants et fractions (« m² », « 10⁶ »), les chiffres collés à un mot (« Covid19 »), les liants de mots (U+200C, U+200D), une puce au milieu d'une ligne.

### Témoins

Les 38 textes ne montrent pas ce que des règles plus strictes refusent à tort : les citations acceptées pendant les sessions n'ont pas été conservées. Le script cherche donc des **témoins**, des extraits de mots entiers découpés dans le texte des trois PDF. Ce ne sont pas des citations de modèle.

| Témoins refusés | Avant toute correction | Après |
| --- | --- | --- |
| Un ou deux mots (16 626) | 18 | 71 |
| Trois à vingt et un mots (38 458) | 31 | 65 |
| Coupés par « […] » (7 560) | 21 | 30 |

Les 166 refus restants ont été classés un par un par programme : 133 commencent ou finissent au milieu d'un mot composé coupé par la ligne, 33 ne contiennent aucun mot (ponctuation seule).

### Limites connues

Non mesurées sur le lot :

- au-delà de trois lettres, la casse de la première lettre est tolérée sans signalement ;
- une graphie tenue pour certaine parce que le document l'écrit ailleurs (« recover ») peut ne pas être celle du mot coupé (« re-cover ») ;
- l'élision compte comme un mot : « L'outil » cité pour « l'outil » est « à trancher » ;
- des titres en capitales doivent être cités en capitales ; une citation recomposée en minuscules est refusée ;
- un document ingéré avant cette version ne porte pas ses appels de note : il faut le réingérer ;
- le contrôle ne regarde pas ce qui précède ou suit la citation : une citation vérifiée peut taire la phrase qui la nie.
