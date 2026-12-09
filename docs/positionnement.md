# Claim Assurance dans la fabrique Libre AI

Une personne qui relit une fiche produit doit pouvoir répondre à cette question avant publication : « Quelle pièce m’autorise à écrire cette phrase, pour quelle version et avec quelles réserves ? » Claim Assurance donne à cette personne, ou à l’agent qui l’assiste, une méthode pour retrouver la pièce, en discuter la portée et réviser la phrase. Un acheteur peut appliquer la même méthode à l’offre d’un fournisseur. La marque du projet et celle du fournisseur ne changent rien à la preuve demandée.

## Une première enquête sur Libre AI

Le 9 décembre 2026, une revue documentaire de l’accueil a examiné la phrase « Chaque action d'agent est autorisée, vérifiée et tracée. » Une personne qui envisage de déléguer une mission RH pourrait y lire trois garanties en exploitation. Chaque verbe demande une pièce différente.

| Propriété | Portée des pièces examinées | Conséquence pour la publication |
| --- | --- | --- |
| Autorisée | Le scénario RH simulé permet la lecture des candidatures et refuse l’accès aux fiches de paie. | Décrire les deux actions et préciser qu’il s’agit d’une simulation. |
| Vérifiée | L’architecture prévoit des contrôles. Leur couverture effective sur toutes les actions de la mission reste indéterminée. | Pour annoncer cette garantie, demander une recette sur une version et un mode d’exécution identifiés. |
| Tracée | Une chaîne d’empreintes permet de contrôler les événements enregistrés. La complétude du journal demande un inventaire indépendant des actions attendues. | Préciser ce que couvre la trace et ce qui permettrait d’en étendre la portée. |

La révision examinée du site est `760817eb9d55e5200a90900fc1e0cfbb8a2d8f74`. Au terme de la revue, la reformulation restait une proposition à la personne responsable de l’accueil. La question à tester est pratique : retrouver la pièce change-t-il son choix de mots par rapport à sa relecture habituelle ? [Texte examiné](https://github.com/libre-ai/project-website/blob/760817eb9d55e5200a90900fc1e0cfbb8a2d8f74/src/content/home-sections.ts) · [Scénario RH de cette révision](https://github.com/libre-ai/project-website/blob/760817eb9d55e5200a90900fc1e0cfbb8a2d8f74/src/content/trial.ts)

## Trois ambitions, trois conditions de passage

| Ambition | Usage dans Libre AI | Ce qui justifie la suite |
| --- | --- | --- |
| Collection Anti-bullshit IA | Un acheteur ou une équipe produit ouvre une enquête dans son environnement habituel. La skill, le catalogue, le cas fictif et le rapport JSON local constituent le premier livrable. | Mesurer sur le pilote si des utilisateurs retrouvent la preuve, évitent une accusation injustifiée et documentent une décision. |
| Claim Assurance Engine | Un mainteneur pourrait relire un changement de documentation en CI. Un acheteur pourrait réutiliser la même évaluation dans une qualification fournisseur. Une CLI servirait le premier usage et un outil MCP ou une API le second, selon les besoins observés. | Identifier deux consommateurs, leur faire échanger une fiche sur une révision précise, puis vérifier que chacun en conserve les réserves et la condition de réexamen. |
| Open Claim Protocol | Des opérateurs indépendants pourraient publier, contester et réviser des évaluations d’une même phrase tout en choisissant leur politique de confiance. | Faire circuler une évaluation, une objection et une révision entre deux implémentations indépendantes. Les contrats éprouvés deviennent candidats à la standardisation. |

Le premier essai utilise le langage naturel et les fichiers du dépôt. La compatibilité avec un harnais se démontrera en y réalisant un audit de bout en bout et en consignant sa version. Le plugin Claude Code et le paquet Pi s’installent depuis une copie locale. La distribution via un registre public, les commandes comme `/verify`, les extensions navigateur, le service web sans compte et les rapports graphiques partageables sont des pistes de distribution. Le partage d’un rapport relève de la personne qui détient les droits sur les pièces. [Essayer la collection](../README.md) · [Seuils de qualité et d’usage du pilote](pilote.md)

## Qui conserve quoi ?

| Acteur ou dépôt | Responsabilité proposée |
| --- | --- |
| Équipe propriétaire du document | Conserver la phrase et sa révision. Décider d’une correction, d’une publication ou de l’acceptation d’un risque. |
| claim-assurance | Maintenir la méthode, les questions par domaine, les cas d’étalonnage et le format local. Examiner séparément ce qui est établi, ce qui reste incertain et la décision qu’en tire le lecteur. |
| pi-evidence et artifact-verification | Fournir respectivement une pièce sur le contrôle exécuté et une vérification d’intégrité de l’artefact. L’auditeur doit encore relier le contenu de la pièce à la propriété annoncée. |
| product-research et project-governance | Accueillir respectivement les hypothèses produit assainies et les décisions communes. Pour une qualification publique, appliquer l’invariant I-29. L’admission d’une skill dans la collection gouvernée suit sa procédure propre. |
| schemas-and-contracts | Examiner la promotion d’un format local lorsque des projets distincts en dépendent. Préserver la version du contrat et la possibilité de relire une ancienne évaluation. |

[Preuves d’exécution](https://github.com/libre-ai/pi-evidence) · [Intégrité des artefacts](https://github.com/libre-ai/artifact-verification) · [Recherche produit](https://github.com/libre-ai/product-research) · [Invariants de gouvernance](https://github.com/libre-ai/project-governance/blob/HEAD/docs/decisions/INVARIANTS.md) · [Admission des skills](https://github.com/libre-ai/project-governance/blob/HEAD/docs/adr/0050-amend-adr-0025-observed-failure-working-signs-collision-replay.md) · [Contrats partagés](https://github.com/libre-ai/schemas-and-contracts)

## De l’audit ponctuel à une preuve réutilisable

1. **Qualifier.** La skill extrait les affirmations atomiques. Le référentiel fournit questions et preuves attendues. Le rapport associe à chacune citation, périmètre, qualification motivée, pièces, action et condition de révision. Les niveaux E0 à E6 décrivent la maturité empirique. Une garantie contractuelle se vérifie dans la clause applicable. [Méthode](../skills/ai-claim-auditor/SKILL.md) · [Contrat local](../skills/ai-claim-auditor/references/audit.schema.json)
2. **Tester.** Pour une promesse mesurable, consigner version, population, métrique, référence comparative et seuil avant l’essai. Un futur contrôle de publication pourrait relire le résultat et appliquer une politique propre au document. Une note exploratoire peut publier une hypothèse explicite. Une fiche qui annonce une performance mesurée requiert le résultat de la mesure. L’exécution reste soumise aux permissions du harnais.
3. **Réexaminer.** Un futur graphe relierait chaque évaluation à ses pièces et aux révisions concernées. Si une nouvelle version change le périmètre d’un benchmark, retrouver les fiches touchées, garder le résultat historique et demander une mesure à jour. Pour évaluer l’indépendance d’une corroboration, remonter aux sources primaires, y compris lorsque deux agents sont d’accord.
4. **Échanger et contester.** Un fournisseur pourrait joindre un dossier de preuves versionné. Un tiers pourrait y répondre par un contre-exemple et un autre opérateur conserver les deux évaluations. La signature servirait au contrôle d’origine et d’intégrité. Le travail de rapprochement avec des vocabulaires de provenance et de publication viendrait au moment d’échanger effectivement ces données.

Les packs sectoriels, le moteur de surveillance et le registre fédéré restent des hypothèses produit. Pour choisir le prochain investissement, le pilote vise trois équipes indépendantes dans au moins deux domaines, avec une décision documentée par équipe. Son protocole mesure aussi les citations inventées et les accusations injustifiées. Un éventuel service payant financerait l’exécution, la maintenance de packs ou l’hébergement de dossiers privés. La contestation resterait ouverte et tout financement d’une évaluation serait déclaré. [Protocole du pilote](pilote.md)
