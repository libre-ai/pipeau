# Critères de succès du premier service

Le point d’entrée est l’annonce dans le README GitHub. Le service rendu est une collection consultable et utilisable dans le harnais de l’utilisateur. Le dossier et le corrigé permettent un essai sans installation. La date J0 est celle de la première consultation anonyme vérifiée sur GitHub.

| Échéance | Question | Critère proposé et mode de vérification |
| --- | --- | --- |
| J0 | Le service est-il accessible ? | Depuis une session anonyme, ouvrir le dépôt, le catalogue, le cas, le corrigé et le schéma. Refaire les deux calculs et valider le rapport JSON sur cette même révision. |
| J+7 | Un lecteur peut-il démarrer seul ? | Sur 5 volontaires découvrant la collection, au moins 4 retrouvent la pièce pertinente et expliquent les deux dénominateurs en moins de 5 minutes, sans aide. Noter durée et abandons. |
| J+30 | Les qualifications sont-elles fiables ? | Sur 24 affirmations annotées avant l’essai par deux relecteurs, 8 étayées, 8 contredites et 8 insuffisamment documentées, obtenir au moins 20 accords sur 24 avec la référence arbitrée, zéro affirmation étayée classée contredite et zéro source inventée. Publier les effectifs par classe, le harnais et sa version, y compris les abstentions. |
| J+30 | Le premier usage justifie-t-il une suite ? | 3 équipes indépendantes, couvrant ensemble au moins 2 domaines, consignent une décision réelle, leur choix avant lecture, la pièce retrouvée et le choix final. Une équipe compte une fois. Au moins une doit avoir découvert la collection par le README ou un partage du cas. |

Le mainteneur recueille les retours volontaires par contribution publique assainie ou par décompte agrégé convenu avec l’équipe. Pas de suivi individuel automatique. Un téléchargement ou une étoile n’établit ni un essai ni une décision.

Au lancement, seul l’exemple synthétique est corrigé ici. Les seuils sont des objectifs à mesurer. À J+30, publier les nombres observés avec leurs dénominateurs. Si les critères de qualité et d’usage sont atteints, choisir la deuxième collection avec les équipes participantes. Si l’essai démarre mal, revoir l’entrée du README. Si une source est inventée ou une affirmation étayée accusée à tort, corriger la méthode et rejouer le corpus avant de promouvoir son automatisation.

## Évaluer le décodage

Donner les quatre [pièces fictives sur les réponses sourcées](../examples/reponses-sourcees.md) avant de montrer le corrigé. Vérifier si le lecteur retrouve le passage décisif, reconnaît la première réponse étayée, laisse le délai de paiement indéterminé et adresse sa question au bon interlocuteur. Tester ensuite la révision du verdict en apportant une procédure qui précise réellement le délai de remboursement. Consigner séparément les résultats de l’agent et les cas déjà corrigés à la main.

## Essayer le tri avant rendez-vous

Remettre à chaque relecteur les [trois sollicitations](../examples/trois-sollicitations.md) avec le besoin et le créneau disponible. Recueillir son choix initial, le passage qui le justifie et sa réponse au fournisseur. Faire ensuite relire le tri produit par le harnais. Consigner ce qui a changé et pourquoi. Le [tri commenté](../examples/tri-commente.md) illustre la sortie attendue. Il ne constitue pas une mesure de performance du plugin.

## Essai local du 9 décembre 2026

Le parcours du README conduit au dossier, à la méthode, au catalogue et au corrigé. À partir du tableau A1, on retrouve 99 événements détectés sur 100 et 99 vraies alertes sur 1 098 alertes, soit 9,02 %. Les deux citations du rapport figurent dans le dossier. Le rapport passe la validation JSON Schema 2020-12 avec Ajv et sa date a été contrôlée séparément. Cette vérification porte sur les fichiers locaux. L’accès anonyme à GitHub reste à confirmer pour dater J0. [Dossier A1](../examples/detection.md) · [Rapport vérifié](../examples/detection.audit.json)

| Harnais local | Manipulation effectuée dans un dossier temporaire | Observation |
| --- | --- | --- |
| Claude Code 2.1.340 | Ajouter la marketplace depuis la copie locale, installer le plugin avec la portée locale et consulter la liste des plugins. | Plugin 0.1.0 activé. La copie installée contient la skill et le profil Libre AI. La commande séparée de validation du manifeste a échoué au démarrage de son contrôle. |
| Pi 0.80.6 | Installer le paquet avec `pi install -l` puis appeler `get_commands` dans une session RPC hors ligne qui charge la configuration du projet. | La liste contient `skill:ai-claim-auditor`. Le chargement direct par `--skill` a également été vérifié. |
| OpenCode 1.1.48 | Copier la skill sous `.opencode/skills/ai-claim-auditor/` et lancer `opencode debug skill`. | La liste contient `ai-claim-auditor`. |
| Codex CLI 0.174.0 | Tenter de démarrer le serveur local pour interroger la liste des skills. | Le serveur s’arrête au démarrage sur un système de fichiers en lecture seule. La découverte reste à confirmer. |

Ces essais portent sur l’installation et la découverte de la méthode. Un essai complet par harnais devra enregistrer l’entrée fournie, le rapport obtenu, le modèle, la version du harnais et les pièces effectivement citées.

## Rattachement à Libre AI

Essai local avec pi-evidence à la révision `26dc08b`. Dans un dépôt Git temporaire contenant le rapport A1, la recette a vérifié que le rapport comptait deux affirmations. La CLI a produit un dossier `conformant` pour ce critère. La commande `attach` a rattaché le JSON comme pièce de type `report` à cet identifiant. La relecture par `show`, la comparaison octet par octet et le recalcul SHA-256 ont confirmé le rattachement. L’empreinte était `4e23e00bb97ba1264ed8f7e29c5502713a4a0e90f12f326a27851d93ccaff30d`. Les deux qualifications individuelles sont restées dans le JSON et le verdict générique de la pièce valait `UNKNOWN`. [Procédure intégrée](../skills/ai-claim-auditor/references/libre-ai.md)

## Recueil des premières lectures

Pour mesurer le démarrage sans dévoiler l’arithmétique, remettre le lien direct vers le dossier A1 et la méthode. Remettre le corrigé du détecteur après la première lecture. Comptabiliser séparément les lecteurs qui l’ont déjà vu. Consigner le temps jusqu’à l’explication des deux dénominateurs, l’aide reçue et les abandons.

Le [lot A à annoter](../examples/pilote-24.md) fournit 24 affirmations sur huit pièces fictives. Chaque relecteur renseigne séparément « ID, qualification, justification, passage ou calcul, réserve ». Avant tout essai de modèle, rapprocher les deux feuilles, consigner les divergences et figer la référence arbitrée avec la version du lot. Vérifier la répartition prévue de huit cas par classe avant de lancer la mesure. Transmettre uniquement le dossier et la méthode au harnais évalué.

Pour une décision réelle, recueillir avec l’accord de l’équipe le domaine, la décision envisagée avant lecture, la pièce retrouvée, la décision finale et le canal de découverte. Les effectifs de volontaires, les accords indépendants et les décisions d’équipes restent à recueillir.
