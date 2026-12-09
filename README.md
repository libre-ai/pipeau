# AI Bullshit Decoder

**Une réponse cite le bon document. Dit-elle vrai pour autant ?** Libre IA propose un décodeur des promesses de l’IA. Donnez-lui la phrase et les pièces disponibles. Il vous rend ce que vous pouvez affirmer, la limite de cette conclusion et, quand la preuve manque, la question précise qui permettra d’avancer.

## Un lien juste, une conclusion de trop

Dans notre dossier fictif, un assistant dit à un client : « Vous serez remboursé sous 30 jours. » Il cite l’article 4. Ouvrons-le : « Vous disposez de 30 jours après réception pour demander un retour. »

| Ce qui est dit | Ce qui est établi | Question qui tranche |
| --- | --- | --- |
| « Vous avez 30 jours après réception pour demander un retour. » | L’article 4 fixe ce délai. Le support peut reprendre la phrase pour les commandes couvertes par ce guide. | La question sur la demande de retour est résolue. |
| « Vous serez remboursé sous 30 jours. » | La référence existe. Elle traite d’une autre étape. Le délai de paiement reste inconnu. | Quel texte fixe le délai de remboursement, et à partir de quel événement ? |

[Ouvrir les quatre pièces](examples/reponses-sourcees.md) · [Comparer avec le décodage complet](examples/reponses-sourcees-decodees.md) · [Voir le rapport JSON](examples/reponses-sourcees.audit.json)

![Trois promesses IA décodées sur pièces. RAG et entraînement, autonomie et validation humaine, modèle sur site et confidentialité.](docs/visuels/decoder.svg)

[Voir la vidéo](docs/visuels/decoder.mp4) · [Feuilleter les trois cas IA](docs/visuels/decoder.pdf)

## Essayer sur votre propre document

Joignez une fiche produit, un benchmark ou un contrat, puis la [méthode de la skill](skills/ai-claim-auditor/SKILL.md). Vous pouvez aussi travailler à la main avec le [catalogue des promesses IA](docs/collection.md).

> Cite la promesse exacte. Qu’est-ce que les pièces démontrent, sur quelle version et dans quelles conditions ? Quelle partie reste hypothétique ? Donne-moi la question à poser, la pièce à demander et une phrase que je peux reprendre aujourd’hui.

## Quel genre de preuve chercher ?

| Vous lisez… | Regardez… |
| --- | --- |
| Une capacité démontrée | La tâche réellement terminée, les interventions humaines et les conditions de l’essai. |
| Une propriété architecturale | Le mécanisme décrit et la trace qui montre où il intervient. Une recherche de documents peut alimenter un modèle au moment de la réponse. Un entraînement demande sa propre preuve. |
| Une garantie contractuelle | La clause signée, son périmètre, ses exclusions et les conséquences prévues. |
| Une hypothèse | Le résultat observable qui permettrait de la confirmer ou de l’écarter. |
| Une affirmation marketing | Le sens concret du terme employé et la première pièce qui permettrait de le vérifier. |

L’IA fournit les premiers cas : agents, données, performances, sécurité, souveraineté, ouverture, exploitation, économie et environnement. La même méthode s’applique ailleurs. Un scan de prise en charge peut établir quand un colis est parti. Vérifier une promesse « livré en 24 h » demande aussi la preuve de remise au destinataire.

[Guide des questions et des raccourcis à éviter](docs/decoder.md) · [Exemple d’une métrique exacte mal interprétée](examples/detection-resultat.md) · [Application au tri des fournisseurs](examples/tri-commente.md)

Pour explorer les limites d’un chiffre ou consigner une revue, ouvrez [l’atelier HTML](examples/atelier.html) dans un navigateur depuis une copie locale du dépôt. Le simulateur recalcule les alertes quand la fréquence des attaques varie. La grille permet de copier une qualification par dimension avec sa réserve critique.

## Installer dans votre harnais

Le dépôt et le plugin portent le nom technique `claim-assurance`. Les commandes utilisent une **copie locale du dépôt**. Exécutez cette ligne à sa racine, puis placez-vous dans le projet à auditer dans le même terminal.

```sh
CLAIM_ASSURANCE_DIR="$(pwd -P)"
```

| Votre environnement | Depuis le projet à auditer |
| --- | --- |
| **Claude Code** | Pour la session, lancez `claude --plugin-dir "$CLAIM_ASSURANCE_DIR"`. Invoquez ensuite `/claim-assurance:ai-claim-auditor`. |
| **Pi** | `pi install -l "$CLAIM_ASSURANCE_DIR"` enregistre le paquet dans le projet. Dans une nouvelle session qui charge la configuration du projet, invoquez `/skill:ai-claim-auditor`. |
| **OpenCode** | Copiez le dossier complet `skills/ai-claim-auditor` sous `.opencode/skills/` dans le projet, puis ouvrez une session. |
| **Codex** | Copiez ce même dossier sous `.agents/skills/` dans le projet, puis demandez `$ai-claim-auditor`. La découverte locale sur Codex reste à confirmer dans le pilote. |
| **Autre agent ou chat** | Fournissez le dossier à examiner, la [méthode](skills/ai-claim-auditor/SKILL.md) et les entrées pertinentes du [catalogue](docs/collection.md). Pour une sortie JSON, joignez aussi le [schéma](skills/ai-claim-auditor/references/audit.schema.json). |

Pour conserver le plugin Claude Code dans votre projet local, exécutez les deux commandes suivantes depuis ce projet, puis ouvrez une nouvelle session.

```sh
claude plugin marketplace add "$CLAIM_ASSURANCE_DIR" --scope local
claude plugin install claim-assurance@libre-ai-claim-assurance --scope local
```

## Libre IA passe aussi ses propres promesses au crible

« Chaque action d’agent est autorisée, vérifiée et tracée. » Pour reprendre cette phrase sur son site, l’équipe doit pouvoir montrer quelles actions ont été contrôlées et quelles traces ont été conservées. Le profil Libre IA permet de rattacher le rapport au dossier `pi-evidence` de la version examinée. L’équipe éditoriale décide ensuite de la formulation publiable. [Revue de la promesse](docs/positionnement.md) · [Profil intégré](skills/ai-claim-auditor/references/libre-ai.md)

Les outils peuvent relire le [référentiel JSON](skills/ai-claim-auditor/references/claims.json) et le [schéma du rapport](skills/ai-claim-auditor/references/audit.schema.json). Le [cas du détecteur](examples/detection.md) fournit un [exemple de rapport structuré](examples/detection.audit.json).

### Mesurer l’utilité et contribuer

Notre premier critère à 30 jours : **trois équipes indépendantes documentent chacune une décision réelle changée ou confirmée par une preuve retrouvée**, sur au moins deux domaines. Les objectifs de qualité, le protocole et la règle de suite sont publics. [Critères du pilote](docs/pilote.md)

Pour proposer un cas ou contester un verdict, ouvrez une contribution avec la phrase, la source partageable, le passage décisif et la correction proposée. Un exemple fictif étiqueté convient aussi. Gardez les contrats non publics et les dossiers clients dans votre propre environnement. La méthode et le référentiel agentique sont distribués sous Apache-2.0, les textes éditoriaux sous CC BY 4.0. [Licences](LICENSES)
