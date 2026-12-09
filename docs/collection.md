# AI Bullshit Decoder · Catalogue d’investigation

Choisissez la famille de l’affirmation, posez la question indiquée et cherchez la pièce attendue sur la version examinée. Les identifiants permettent de retrouver les entrées dans le [référentiel JSON](../skills/ai-claim-auditor/references/claims.json).

## Capacités et autonomie

Délimiter les tâches couvertes, puis chercher un cas représentatif hors démonstration.

| ID | Affirmation | Question | Preuve attendue |
| --- | --- | --- | --- |
| capacites-01 | Agent IA autonome | Quelles actions réalise-t-il sans intervention humaine ? | Matrice des actions et permissions |
| capacites-02 | Multi-agent | Plusieurs agents indépendants ou plusieurs appels à un LLM ? | Architecture et traces d'exécution |
| capacites-03 | Raisonnement avancé | Sur quelles classes de problèmes ? | Évaluation comparative reproductible |
| capacites-04 | Compréhension métier | Connaissances générales ou maîtrise des processus réels ? | Tests métier hors échantillon |
| capacites-05 | IA déterministe | Sorties identiques ou contraintes déterministes ? | Tests de répétabilité |
| capacites-06 | Apprentissage continu | Modification des poids, mémoire ou enrichissement documentaire ? | Pipeline d'évolution |
| capacites-07 | Auto-amélioration | Qu'est-ce qui est modifié, évalué et déployé ? | Historique des versions et mécanisme de rollback |
| capacites-08 | IA explicable | Explication plausible ou causalité démontrée ? | Méthode et tests de fidélité |
| capacites-09 | Intelligence propriétaire | Quel composant intellectuel ou technique est réellement propriétaire ? | Cartographie des composants |
| capacites-10 | IA généraliste | Quelles tâches et distributions de données sont couvertes ? | Évaluations diversifiées |
| capacites-11 | Sans hallucination | Comment sont définies et mesurées les erreurs factuelles ? | Protocole et taux d'erreur |
| capacites-12 | Mémoire persistante | Quelles données persistent, combien de temps et pour qui ? | Architecture de stockage |
| capacites-13 | AI-powered | Quelle opération change si le modèle est désactivé ? | Comparaison sur les mêmes tâches, avec et sans modèle. |

## Architecture et données

Suivre un parcours complet de la donnée sur la version annoncée et relever les dépendances.

| ID | Affirmation | Question | Preuve attendue |
| --- | --- | --- | --- |
| architecture-01 | Entraîné sur vos données | Préentraînement, fine-tuning, RAG ou simple injection de contexte ? | Pipeline de données |
| architecture-02 | RAG sécurisé | Les permissions documentaires sont-elles appliquées à chaque recherche ? | Tests d'isolation |
| architecture-03 | Architecture native IA | Quelles différences avec une application traditionnelle appelant une API ? | Architecture réelle |
| architecture-04 | Model agnostic | Quels modèles sont effectivement interchangeables sans réécriture ? | Test de substitution |
| architecture-05 | Cloud agnostic | Le système peut-il être redéployé ailleurs avec ses données ? | Reconstruction indépendante |
| architecture-06 | API-first | Toutes les fonctionnalités sont-elles accessibles par API ? | Contrats API et tests |
| architecture-07 | Temps réel | Quelle latence, sous quelle charge et à quel percentile ? | Mesures p50, p95 et p99 |
| architecture-08 | Scalabilité illimitée | Quelles limites physiques, logicielles et économiques ? | Tests de charge |
| architecture-09 | Open source | Quels composants, quelles licences et quels droits effectifs ? | Code, licences, dépendances |
| architecture-10 | Open weights | Les poids sont-ils accompagnés des éléments permettant leur exploitation et leur modification ? | Artefacts et conditions d'utilisation |
| architecture-11 | Interopérabilité | Standards ouverts ou intégrations propriétaires ? | Tests avec implémentations tierces |
| architecture-12 | Sans vendor lock-in | Peut-on quitter le fournisseur avec données, configurations et fonctionnalités ? | Exercice de migration |
| architecture-13 | Réponses sourcées | Le passage existe-t-il et couvre-t-il exactement la réponse ? | Question, réponse, référence et passage cité dans leur version. |
| architecture-14 | GraphRAG | Quelle tâche bénéficie du graphe à budget et corpus identiques ? | Résultats de recherche comparée et coût total. |
| architecture-15 | Compatible MCP | Quelles opérations du protocole ont été essayées avec quel client et quelle identité ? | Versions, capacités déclarées et traces d’intégration. |

## Sécurité

Rapprocher le périmètre revendiqué des contrôles et des limites dans les rapports autorisés disponibles.

| ID | Affirmation | Question | Preuve attendue |
| --- | --- | --- | --- |
| securite-01 | Secure by design | Quels modèles de menace orientent les choix architecturaux ? | Threat model et contrôles |
| securite-02 | Guardrails intégrés | Quels contrôles sont indépendants du modèle ? | Matrice des contrôles et résultats documentés du dernier audit |
| securite-03 | 99 % de détection des injections | Quel corpus, quelles attaques, quels faux positifs ? | Benchmark indépendant |
| securite-04 | Zero Trust | Où les autorisations sont-elles effectivement vérifiées ? | Politiques et traces |
| securite-05 | Isolation des tenants | Les données, caches, index et identités sont-ils isolés ? | Tests inter-tenants |
| securite-06 | Chiffrement de bout en bout | Quels composants peuvent accéder aux données en clair ? | Analyse cryptographique |
| securite-07 | Aucune fuite de données | Quels canaux de sortie sont autorisés et contrôlés ? | Tests DLP et flux réseau |
| securite-08 | Human in the loop | L'humain peut-il réellement comprendre et bloquer l'action ? | Tests opérationnels |
| securite-09 | Least privilege | Les droits sont-ils bornés par tâche, identité et durée ? | Matrice IAM |
| securite-10 | Protection contre les jailbreaks | Quelle couverture contre les attaques adaptatives ? | Évaluation adversariale |
| securite-11 | Sandbox sécurisée | Quelle isolation, quelles ressources et quelles sorties réseau ? | Architecture et tests |
| securite-12 | Sécurité certifiée | Quel périmètre, quelle version et quelles exclusions ? | Certificat et rapport associé |
| securite-13 | Agent sécurisé | Qui a le droit de proposer, autoriser et exécuter chaque action ? | Matrice des identités et permissions, décisions du contrôle et traces d’exécution. |

## Souveraineté et conformité

Identifier entité, territoire, sous-traitants, version du contrat et exceptions applicables.

| ID | Affirmation | Question | Preuve attendue |
| --- | --- | --- | --- |
| souverainete-01 | IA souveraine | Qui contrôle le calcul, le logiciel, les données, les clés et l'exploitation ? | Cartographie des dépendances |
| souverainete-02 | 100 % européen | Quelles juridictions s'appliquent aux entités et sous-traitants ? | Chaîne contractuelle |
| souverainete-03 | Hébergement français | Où se trouvent les sauvegardes, journaux et plans de contrôle ? | Architecture de déploiement |
| souverainete-04 | On-premise | Existe-t-il des dépendances externes obligatoires ? | Test réseau isolé |
| souverainete-05 | Air-gapped | Le système fonctionne-t-il durablement sans connectivité externe ? | Exercice hors ligne |
| souverainete-06 | Vos données vous appartiennent | Quels droits d'utilisation sont accordés au fournisseur ? | Contrats |
| souverainete-07 | Données non utilisées pour l'entraînement | Qu'en est-il des logs, évaluations et sous-traitants ? | Politiques et engagements |
| souverainete-08 | Conforme RGPD | Pour quels traitements et quelles responsabilités ? | Analyse contextualisée |
| souverainete-09 | Conforme AI Act | Pour quel rôle, système, usage et régime applicable ? | Analyse réglementaire |
| souverainete-10 | Privacy by design | Quelles données sont évitées, minimisées ou supprimées ? | Flux et tests d'effacement |
| souverainete-11 | Zero data retention | Quels composants et quelles exceptions sont concernés ? | Configuration et contrat |
| souverainete-12 | Réversibilité garantie | La reconstruction est-elle réalisable sans le fournisseur ? | Exercice de sortie |
| souverainete-13 | Sans dépendance étrangère | Quelles dépendances demeurent pour l’activation, le calcul, les mises à jour et l’assistance ? | Inventaire des dépendances et entités opératrices, version datée. |

## Performances et benchmarks

Recalculer la métrique avec son dénominateur, ses conditions et une référence comparable.

| ID | Affirmation | Question | Preuve attendue |
| --- | --- | --- | --- |
| benchmarks-01 | State of the art | Sur quel benchmark, à quelle date et dans quelles conditions ? | Résultats reproductibles |
| benchmarks-02 | Plus intelligent que GPT | Selon quelles tâches et versions comparées ? | Évaluation multi-critères |
| benchmarks-03 | 10 fois plus rapide | Latence, débit, calcul ou temps métier ? | Mesures comparables |
| benchmarks-04 | 99 % de précision | Quelle métrique et quelle distribution des classes ? | Matrice de confusion |
| benchmarks-05 | 100 % de réussite | Combien d'essais et quelles exclusions ? | Résultats bruts |
| benchmarks-06 | Performances humaines | Quels humains, avec quelles ressources et quelle expertise ? | Protocole comparatif |
| benchmarks-07 | Faible latence | Temps jusqu'au premier token ou résultat complet ? | Mesures de bout en bout |
| benchmarks-08 | Millions de tokens de contexte | Quelle information est effectivement retrouvée et utilisée ? | Tests de contexte long |
| benchmarks-09 | Supporte 10 000 utilisateurs | Inscrits, actifs ou concurrents ? | Tests de concurrence |
| benchmarks-10 | Moins de ressources | À qualité et niveau de service équivalents ? | Benchmark normalisé |
| benchmarks-11 | Production-ready | Quels critères opérationnels ont été validés ? | Historique d'exploitation |
| benchmarks-12 | Niveau expert | Sur quelles tâches inédites, avec quels experts et quelles ressources ? | Échantillon tenu à part, consignes, temps et résultats individuels. |

## Économie et valeur

Recalculer le gain net à volume, qualité et horizon égaux, en incluant revue humaine et exceptions.

| ID | Affirmation | Question | Preuve attendue |
| --- | --- | --- | --- |
| economie-01 | ROI de 300 % | Quels coûts, bénéfices, horizons et hypothèses ? | Modèle économique |
| economie-02 | Gain de productivité de 80 % | Temps d'une tâche ou résultat économique du processus complet ? | Mesures avant/après |
| economie-03 | Réduction des coûts de 90 % | Les coûts de contrôle, maintenance et incidents sont-ils inclus ? | TCO |
| economie-04 | IA moins chère qu'un humain | À qualité, responsabilité et périmètre équivalents ? | Comparaison complète |
| economie-05 | Automatisation de bout en bout | Quelles exceptions nécessitent encore un traitement manuel ? | Taux d'automatisation réel |
| economie-06 | Déploiement instantané | Installation ou intégration opérationnelle complète ? | Critères de mise en service |
| economie-07 | Coût prévisible | Comment évolue-t-il avec le volume et les échecs ? | Analyse de sensibilité |
| economie-08 | Usage illimité | Quotas, limites techniques et restrictions contractuelles ? | Conditions commerciales |
| economie-09 | Solution industrialisée | Combien de déploiements sont reproductibles sans développement spécifique ? | Historique de déploiements |
| economie-10 | Time-to-market réduit | Par rapport à quelle méthode alternative ? | Mesure comparative |
| economie-11 | Aucun coût de maintenance | Qui gère les mises à jour, incidents et évolutions ? | Modèle d'exploitation |
| economie-12 | Avantage concurrentiel durable | Quelle barrière empêche la réplication de la solution ? | Analyse de différenciation |
| economie-13 | Coût par token imbattable | Combien coûte un dossier correctement traité, revue comprise ? | Consommation totale, frais de revue et nombre de dossiers acceptés. |

## Résilience et exploitation

Comparer le service promis aux exercices datés et aux incidents ou exclusions documentés.

| ID | Affirmation | Question | Preuve attendue |
| --- | --- | --- | --- |
| exploitation-01 | Haute disponibilité | Quelles défaillances simultanées sont tolérées ? | Tests de bascule |
| exploitation-02 | Résilience garantie | Le système peut-il fonctionner en mode dégradé ? | Exercices de crise |
| exploitation-03 | SLA 99,99 % | Quel service est mesuré et quelles exclusions existent ? | Contrat et télémétrie |
| exploitation-04 | Self-healing | Quelles défaillances sont détectées et réparées ? | Tests d'injection de panne |
| exploitation-05 | Observabilité complète | Peut-on reconstruire causalement une exécution ? | Traces corrélées |
| exploitation-06 | Auditabilité | Les décisions, données, versions et actions sont-elles traçables ? | Journaux d'audit |
| exploitation-07 | Disaster recovery | Les RTO et RPO ont-ils été démontrés ? | Tests de restauration |
| exploitation-08 | Maintenance automatisée | Comment sont validées les modifications automatiques ? | Pipeline de validation |
| exploitation-09 | Déploiement reproductible | Peut-on reconstruire le système depuis ses sources ? | Reconstruction vierge |
| exploitation-10 | Pas de dette technique | Comment est-elle définie et mesurée ? | Analyse longitudinale |
| exploitation-11 | Infrastructure maîtrisée | Quels composants ne peuvent pas être réparés ou remplacés indépendamment ? | Cartographie des dépendances |
| exploitation-12 | No-code | Qui prépare les règles, les connecteurs et les exceptions ? | Journal d’installation sur un environnement vierge. |

## Environnement

Comparer par tâche réussie à qualité égale, sur des frontières matérielles et temporelles explicites.

| ID | Affirmation | Question | Preuve attendue |
| --- | --- | --- | --- |
| environnement-01 | IA verte | Quel impact environnemental et quel périmètre ? | Analyse de cycle de vie |
| environnement-02 | Modèle 10 fois plus efficient | Énergie, coût, mémoire ou calcul à qualité équivalente ? | Mesures normalisées |
| environnement-03 | Infrastructure décarbonée | Émissions directes, indirectes, fabrication ou compensation ? | Inventaire d'émissions |
| environnement-04 | Neutre en carbone | Réduction effective ou compensation ? | Méthodologie |
| environnement-05 | IA frugale | Faible consommation absolue ou relative ? | Mesures par tâche réussie |
| environnement-06 | Quantification écologique | La baisse des ressources compense-t-elle les éventuelles pertes de qualité ? | Benchmark de bout en bout |
| environnement-07 | Réduction de l'empreinte grâce à l'IA | Les effets rebond sont-ils pris en compte ? | Scénarios comparatifs |
| environnement-08 | 100 % renouvelable | Correspondance annuelle ou alimentation effective au moment du calcul ? | Données énergétiques |
| environnement-09 | Green AI | Quelle consommation par tâche réussie à qualité égale ? | Mesure énergétique avec périmètre, charge et taux de réussite. |

## Signaux argumentatifs

Chaque signal appelle une investigation. Consignez la pièce qui confirme ou dissipe le doute.

| ID | Signal | Exemple |
| --- | --- | --- |
| B01 | Absence de référence comparative | « 10 fois plus performant » |
| B02 | Sélection favorable des résultats | Publication des seuls benchmarks gagnants |
| B03 | Confusion entre corrélation et causalité | Attribution de tous les gains à l'IA |
| B04 | Substitution de métrique | Tokens générés assimilés à du travail utile |
| B05 | Déplacement du périmètre | Certification de l'hébergeur présentée comme celle du produit |
| B06 | Argument d'autorité | « Utilisé par les plus grandes banques » |
| B07 | Généralisation abusive | Prototype réussi présenté comme industrialisé |
| B08 | Fausse dichotomie | Adopter cette solution ou disparaître |
| B09 | Promesse future | Roadmap présentée comme fonctionnalité disponible |
| B10 | Omission économique | Prix d'inférence sans coûts d'exploitation |
| B11 | Complexité artificielle | Multiplication des agents sans bénéfice mesuré |
| B12 | Redéfinition opportuniste | Workflow renommé système agentique |
| B13 | Confusion entre moyen et finalité | Utiliser Rust présenté comme une garantie de sécurité |
| B14 | Argument d'origine | Origine européenne assimilée à la souveraineté |
| B15 | Précision artificielle | ROI annoncé à 347 % sans intervalle d'incertitude |
| B16 | Biais du survivant | Présentation exclusive des projets réussis |
| B17 | Dilution des responsabilités | « L'IA a pris la décision » |
| B18 | Asymétrie comparative | Produit optimisé comparé à une alternative mal configurée |
| B19 | Affirmation irréfutable | « Intelligence révolutionnaire » |
| B20 | Démonstration scénarisée | Exemple choisi sans possibilité de tests libres |
| B21 | Effet de halo | Qualité du modèle assimilée à celle du produit |
| B22 | Confusion contractuelle | Fonctionnalité disponible assimilée à une garantie |
| B23 | Omission du dénominateur | Nombre de clients sans taux d'abandon |
| B24 | Déplacement des coûts | Gains internes obtenus en externalisant les contraintes |
| B25 | Confusion des versions | Benchmark d'un modèle différent de celui commercialisé |
| B26 | Dépendance occultée | Produit indépendant reposant sur une API externe critique |
| B27 | Validation circulaire | Agent évalué exclusivement par un modèle apparenté non calibré |
| B28 | Optimisation de la métrique | Performance sur benchmark sans amélioration métier |
| B29 | Confusion entre possibilité et probabilité | Une capacité ponctuelle présentée comme systématique |
| B30 | Argument de nouveauté | Technologie récente présentée comme intrinsèquement supérieure |

Les entrées enrichies du [catalogue JSON](../skills/ai-claim-auditor/references/claims.json) comportent aussi une vérification proposée. Chaque entrée garde son identifiant lors d’une extension. [Schéma du catalogue](../skills/ai-claim-auditor/references/claim.schema.json)
