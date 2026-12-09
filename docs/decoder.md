# Décoder une promesse en réunion

Soulignez les mots qui portent l’engagement : « chaque », « garanti », « sur nos données », « sans intervention ». Demandez ce qu’un utilisateur pourrait observer si la phrase était vraie. Identifiez ensuite la pièce qui permettrait de distinguer deux explications plausibles. Si la pièce manque, vous avez déjà une sortie utile : la question et la personne capable d’y répondre.

## Neuf portes d’entrée pour les sujets IA

| Domaine et promesse | Question discriminante | Pièce ou essai attendu |
| --- | --- | --- |
| Capacités · « agent autonome » | Sur notre tâche, que peut proposer le modèle, quels droits possède son identité et qui autorise l’action finale ? | Une trace reliant proposition, décision d’autorisation, action exécutée et intervention humaine sur la même version. |
| Données · « entraîné sur vos documents » | Les poids ont-ils changé, ou retrouvez-vous des passages au moment de la requête ? Les deux mécanismes coexistent-ils ? | Historique du modèle et trace de récupération. Pour un RAG, vérifier les droits documentaires dans la configuration auditée. Comparer les contrôles effectivement appliqués pour juger la sécurité du RAG ou du fine-tuning. |
| Performance · « 99 % de détection » | Combien d’événements sont manqués et combien d’alertes doit traiter l’équipe sur son propre flux ? | Quatre effectifs, seuil, fréquence des événements et temps de revue. Un taux exact peut conduire à une charge intenable. |
| Sécurité · « garde-fou dans le code » | Quelles actions passent obligatoirement par ce contrôle et que montrent les résultats de validation sur cette version ? | Politique déployée, périmètre, rapport de contrôles autorisés, décisions enregistrées et limites connues. |
| Souveraineté · « tout est local » | Qui peut accéder aux journaux, aux sauvegardes et au support distant ? Qui détient les clés ? | Cartographie des flux et accès, configuration observée et engagements applicables. L’emplacement du calcul établit une seule de ces propriétés. |
| Ouverture et sortie · « réversible » | Après l’export, une équipe tierce peut-elle redémarrer le service avec ses données, règles et historiques ? | Reprise sur une installation indépendante, droits sur les composants, fonctions perdues et coût de migration. |
| Exploitation · « production ready » | Sur quelle version une restauration a-t-elle abouti, dans quel délai et avec quelle perte de données ? | Chronologie de l’exercice et vérification métier après reprise. Une cible dans un contrat reste un engagement. |
| Valeur · « ce n’est qu’un wrapper » | Que coûte un dossier correctement terminé, avec intégration, contrôle et reprises, face à la solution la plus simple ? | Comparaison à qualité égale avec le processus actuel. Une interface simple peut produire un gain réel. |
| Conformité, éthique et environnement · « IA responsable » | Parle-t-on d’un traitement conforme, d’erreurs comparées entre populations ou d’énergie économisée ? | Selon la propriété : analyse contextualisée, évaluation par population ou énergie par tâche réussie avec périmètre et référence. |

Le [catalogue](collection.md) détaille les questions métier et les signaux argumentatifs. Un logo client appelle une référence applicable. Un benchmark gagnant appelle les cas exclus. Une certification de l’hébergeur appelle le périmètre du certificat. Appliquer le même contrôle à une critique comme « l’open source est gratuit » en chiffrant exploitation et maintenance.

## Choisir une preuve qui répond à la question

Pour les observations empiriques, la collection utilise E0 (déclaration), E1 (documentation), E2 (démo), E3 (mesure documentée), E4 (reproduction indépendante), E5 (conditions opérationnelles représentatives) et E6 (contrôle continu). Cette convention locale décrit la maturité de l’observation. Noter à part la source, son indépendance, sa fraîcheur, la reproductibilité, la couverture et l’applicabilité au cas. Un essai ancien sur une autre version peut avoir peu de poids dans la décision actuelle.

Pour une garantie, identifier la clause applicable, les parties, l’objet, les exceptions et les suites d’un écart. Pour une propriété d’architecture, rapprocher conception, déploiement et trace. Pour une hypothèse économique, choisir à l’avance un comparateur et une mesure par résultat utile. Un essai envisagé conserve la mention **proposé** jusqu’à l’obtention d’un résultat.

## Dix questions à garder sous la main

1. Quelle tâche votre produit échoue-t-il encore à réaliser dans notre cas ?
2. Quel mécanisme fait la différence pour cette tâche ?
3. Quelles briques maîtrisez-vous et lesquelles dépendent d’un tiers ?
4. À quelle alternative simple avez-vous comparé le résultat ?
5. Peut-on le reproduire sur nos cas aux mêmes contraintes ?
6. Que fait l’équipe quand le système se trompe ?
7. Quel est le coût complet à qualité et service équivalents ?
8. Quelle défaillance reste critique et qui la traite ?
9. Que pourra-t-on continuer d’exploiter après votre départ ?
10. Quelle propriété, mesurée comment, figure dans le contrat ?

Choisir la question qui ferait changer la décision. Le fournisseur documente le mécanisme et l’engagement, le métier fixe le résultat attendu, l’évaluateur conserve les mesures et les contre-exemples, le responsable nommé décide du risque résiduel. Examiner séparément définition, architecture, comparaison, mesure, reproductibilité, représentativité, limites, économie, résilience et réversibilité. Une inconnue critique reste visible même si le reste du dossier est solide.

## Références pour approfondir

Le profil génératif du NIST aide à organiser un examen des risques. Pour un agent doté d’outils, la fiche OWASP sur l’autonomie excessive aide à distinguer fonctionnalités, permissions et autonomie. [NIST AI 600-1](https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence) · [OWASP LLM06:2025](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/)

ISO/IEC 42001 traite du système de management de l’IA d’une organisation. ISO/IEC 23894 fournit des lignes directrices de gestion des risques. Pour examiner un produit, relever l’entité, le périmètre et la propriété que la pièce présentée permet effectivement d’établir. [ISO/IEC 42001](https://www.iso.org/standard/42001) · [ISO/IEC 23894](https://www.iso.org/standard/77304.html)
