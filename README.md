# Claim Assurance · Libre AI

**Quelle preuve vous autorise à reprendre cette affirmation ?** Donnez une offre, un README ou un benchmark à votre agent. Il en extrait les phrases décisives, retrouve les pièces disponibles et propose quoi conserver, reformuler ou demander.

> « Notre détecteur trouve 99 % des événements. » Avant de signer, je voudrais savoir combien de ses alertes mon équipe devra traiter pour rien.

[Essayer avec ce dossier fictif](examples/detection.md) · [Parcourir les 90 affirmations](docs/collection.md) · [Utiliser le profil Libre AI](skills/ai-claim-auditor/references/libre-ai.md)

![Illustration fictive. La promesse « 99 % » se déplie en observations dont il reste à préciser le périmètre.](docs/visuels/claim-assurance.png)

[Voir la présentation illustrée en trois pages (PDF)](docs/visuels/presentation-claim-assurance.pdf)

## Installer dans votre harnais

Les commandes ci-dessous utilisent une **copie locale de ce dépôt**. Exécutez cette ligne à sa racine, puis placez-vous dans le projet à auditer dans le même terminal.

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

## Essayer sur un premier dossier

1. Ouvrez le [dossier du détecteur](examples/detection.md) avec votre agent.
2. Demandez **« Vérifie les deux phrases à partir du relevé A1. Montre les dénominateurs et dis-moi quelle pièce demander avant de signer. »**
3. Comparez au [corrigé](examples/detection-resultat.md). Sur cet échantillon, 99 événements sur 100 sont détectés et 99 des 1 098 alertes sont justifiées, soit 9,02 %. Un flux représentatif du client permettrait d’estimer la charge réelle de revue. [Exemple de sortie JSON](examples/detection.audit.json)

![Sur 100 événements, 99 sont détectés. Sur 1 098 alertes, seules 99 sont justifiées.](docs/visuels/deux-denominateurs.svg)

## Première collection · Anti-bullshit IA

La collection couvre 90 affirmations dans huit domaines. Chacune comporte une question d’enquête et une preuve attendue. Les 30 signaux argumentatifs orientent la recherche. Le verdict porte sur une phrase, avec sa source et ses limites.

### Choisir une enquête

| Si vous lisez… | Commencez par… |
| --- | --- |
| « Notre agent est autonome » | Lister les tâches exécutées, celles que l’humain reprend et les conditions du test. |
| « Vos données restent en Europe » | Suivre les données, sauvegardes et journaux jusque chez les sous-traitants concernés. |
| « Notre modèle réduit le coût de 80 % » | Refaire le calcul par tâche réussie, à qualité comparable, avec les échecs et le coût de revue. |
| Un rapport généré qui cite une étude | Ouvrir la source primaire et vérifier le passage, la population et la date avant de reprendre la conclusion. |

[Parcourir les huit familles et les signaux](docs/collection.md) · [Consommer le référentiel JSON](skills/ai-claim-auditor/references/claims.json)

## Édition intégrée à Libre AI

Dans le harnais de votre choix, ouvrez le dépôt qui porte la documentation et essayez cette demande.

> Applique le profil Libre AI à cette fiche produit. Pour chaque promesse, retrouve la révision et le contrôle qui la justifient. Donne-moi le texte publiable, la réserve et le rapport JSON.

Le profil intégré utilise le même auditeur. Avec `pi-evidence`, vous pouvez rattacher le rapport au dossier d’exécution de la version examinée. L’équipe éditoriale conserve la décision de publication. [Utiliser le profil et rattacher un rapport](skills/ai-claim-auditor/references/libre-ai.md)

![L’agent extrait la phrase et sa version, le contrôle établit la portée de la preuve, puis l’équipe décide du texte à publier.](docs/visuels/revue-libre-ai.svg)

Le cas « Chaque action d’agent est autorisée, vérifiée et tracée » illustre les trois pièces à rechercher et le rôle de la personne qui décide du texte. [Cas Libre AI et trajectoire vers un moteur puis un protocole ouvert](docs/positionnement.md)

Les preuves d’exécution peuvent venir de pi-evidence et les preuves d’intégrité d’artifact-verification. La fiche précise alors ce que la pièce démontre pour l’affirmation. La gouvernance commune et les futurs contrats interprojets ont leurs propres dépôts. Le format fourni ici est celui de la collection. [Gouvernance](https://github.com/libre-ai/project-governance) · [Contrats partagés](https://github.com/libre-ai/schemas-and-contracts) · [Preuves d’exécution](https://github.com/libre-ai/pi-evidence) · [Vérification d’intégrité](https://github.com/libre-ai/artifact-verification)

### Mesurer l’utilité et contribuer

Notre premier critère à 30 jours : **trois équipes indépendantes documentent chacune une décision réelle changée ou confirmée par une preuve retrouvée**, sur au moins deux domaines. Les objectifs de qualité, le protocole et la règle de suite sont publics. [Critères du pilote](docs/pilote.md)

Pour proposer un cas ou contester un verdict, ouvrez une contribution avec la phrase, la source partageable, le passage décisif et la correction proposée. Un exemple fictif étiqueté convient aussi. Gardez les contrats non publics et les dossiers clients dans votre propre environnement. La méthode et le référentiel agentique sont distribués sous Apache-2.0, les textes éditoriaux sous CC BY 4.0. [Licences](LICENSES)
