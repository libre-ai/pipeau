# Anti-bullshit marketing IA

**Le kit de Libre AI pour préparer votre prochaine démo fournisseur.** Donnez la slide à votre agent. Il relève les mots qui engagent le vendeur, les confronte à la démo ou au contrat, puis vous aide à rédiger la question à poser avant de signer.

![Anti-bullshit marketing IA. Sur la plaquette « Agent autonome », le mot autonome est entouré. Une note demande qui clique sur Envoyer.](docs/visuels/claim-assurance.png)

## Le mot de trop dans la plaquette

> « Notre agent traite les demandes de remboursement de bout en bout, sans intervention humaine. »

Dans notre exemple fictif, l’agent retrouve la commande et rédige la réponse. **La conseillère vérifie le montant, valide le remboursement et clique sur « Envoyer ».** Si vous achetez un outil pour rédiger les réponses, la démo montre cette capacité. Si vous comptez déléguer tout le remboursement, demandez à voir qui autorise et déclenche le paiement sur un dossier de votre choix.

**À essayer dans votre agent** — joignez le [dossier du remboursement](examples/agent-autonome.md) et la [méthode](skills/ai-claim-auditor/SKILL.md), puis copiez cette demande :

> Je prépare le deuxième rendez-vous avec ce fournisseur. Cite la promesse, montre-moi où un humain reprend la main, puis rédige la ligne de ma note d’achat et le test à demander en démo.

![Qui fait vraiment le travail dans la démonstration de remboursement ?](docs/visuels/qui-clique.svg)

## Trois autres phrases à sortir de la slide

| La promesse | La question à poser en rendez-vous | La pièce à obtenir |
| --- | --- | --- |
| « Vos données restent en France. » | Où vont les sauvegardes et les journaux quand le support intervient ? | La carte des flux, avec le lieu de stockage de chaque copie et les accès du support. |
| « Le déploiement se fait en un clic. » | Pouvez-vous repartir d’un compte vierge et nous montrer ce qu’il faut configurer avant ce clic ? | Le relevé de l’installation, y compris les étapes manuelles. |
| « Notre IA réduit vos coûts. » | Sur un dossier accepté, combien coûtent la génération, les reprises et la validation humaine ? | Un comparatif sur la même tâche, au même niveau de qualité. |

[Parcourir les 90 promesses du catalogue](docs/collection.md) · [Voir la fiche illustrée pour un rendez-vous](docs/visuels/revue-libre-ai.svg) · [Télécharger le carrousel de présentation](docs/visuels/presentation-claim-assurance.pdf)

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
