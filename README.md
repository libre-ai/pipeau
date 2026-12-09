# Anti-bullshit marketing IA

**Votre agenda n’est pas une décharge à pitchs IA.** Trois fournisseurs « révolutionnent » votre métier avant même le premier café. Vous avez un créneau jeudi. À qui le donner ?

Collez les sollicitations dans votre agent, avec deux lignes sur votre besoin. Le kit de Libre AI vous aide à choisir **qui rencontrer, à qui demander une preuve par mail et quelle offre décliner**. Pour chaque décision, vous récupérez le passage qui la justifie et une réponse prête à relire.

![Anti-bullshit marketing IA, par Libre AI. Une enveloppe bleu nuit propose trente minutes. Sur un agenda en papier ivoire, une note demande « Pour me montrer quoi ? ».](docs/visuels/claim-assurance.png)

## Jeudi, qui prend le créneau ?

Vous gérez un support e-commerce. Le suivi des colis est réglé. Ce qui coince, ce sont les remboursements où le montant réclamé dépasse la facture. Voici ce qui arrive dans votre boîte mail.

| Ce qu’on vous vend | Ce que vous répondez |
| --- | --- |
| « Notre IA divise par deux le temps de traitement des tickets. » Le seul lien mène à un agenda. | **Une preuve par mail.** « Sur quels litiges, temps de relecture compris ? Envoyez-moi un avant/après. » |
| Un fournisseur joint une fiche qui signale l’écart de montant et réserve la validation au conseiller. Il propose de rejouer votre cas. | **Rendez-vous jeudi.** « Nous apportons notre dossier. Montrez-nous comment vous passez de la facture à cette fiche. » |
| Un spécialiste du suivi de colis précise que les litiges sortent de son périmètre. | **On décline.** « Merci, ce besoin est déjà couvert chez nous. » |

**Essayez avec votre propre boîte mail.** Donnez à votre agent les messages, les pièces que vous pouvez partager et la [méthode de tri](skills/ai-claim-auditor/SKILL.md). Copiez cette demande :

> Voilà les pitchs reçus et le problème que mon équipe veut résoudre. À qui donner mon prochain créneau ? Pour chaque offre, cite le passage qui fait la différence. Rédige ma réponse. Si une preuve par mail suffit, demande-la.

[Essayer les trois sollicitations fictives](examples/trois-sollicitations.md) · [Lire le tri commenté](examples/tri-commente.md) · [Télécharger le carrousel](docs/visuels/presentation-claim-assurance.pdf)

![Le seul lien du pitch mène à un agenda. Avant de réserver, demander un avant/après sur un litige, relecture humaine comprise.](docs/visuels/le-lien-du-pitch.svg)

## Et si le fournisseur décroche le rendez-vous ?

Choisissez le travail que vous voulez le voir faire. Pour un « agent autonome », apportez un dossier où un humain doit autoriser le remboursement. Pour une offre « souveraine », faites situer les sauvegardes et les accès du support. Le catalogue associe à chaque promesse une question et une pièce à demander. [Catalogue](docs/collection.md) · [Exercice de démo](examples/agent-autonome.md)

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

## Libre AI passe aussi ses propres promesses au crible

« Chaque action d’agent est autorisée, vérifiée et tracée. » Pour reprendre cette phrase sur son site, l’équipe doit pouvoir montrer quelles actions ont été contrôlées et quelles traces ont été conservées. Le profil Libre AI permet de rattacher le rapport au dossier `pi-evidence` de la version examinée. L’équipe éditoriale décide ensuite de la formulation publiable. [Revue de la promesse](docs/positionnement.md) · [Profil intégré](skills/ai-claim-auditor/references/libre-ai.md)

Les outils peuvent relire le [référentiel JSON](skills/ai-claim-auditor/references/claims.json) et le [schéma du rapport](skills/ai-claim-auditor/references/audit.schema.json). Le [cas du détecteur](examples/detection.md) fournit un [exemple de rapport structuré](examples/detection.audit.json).

### Mesurer l’utilité et contribuer

Notre premier critère à 30 jours : **trois équipes indépendantes documentent chacune une décision réelle changée ou confirmée par une preuve retrouvée**, sur au moins deux domaines. Les objectifs de qualité, le protocole et la règle de suite sont publics. [Critères du pilote](docs/pilote.md)

Pour proposer un cas ou contester un verdict, ouvrez une contribution avec la phrase, la source partageable, le passage décisif et la correction proposée. Un exemple fictif étiqueté convient aussi. Gardez les contrats non publics et les dossiers clients dans votre propre environnement. La méthode et le référentiel agentique sont distribués sous Apache-2.0, les textes éditoriaux sous CC BY 4.0. [Licences](LICENSES)
