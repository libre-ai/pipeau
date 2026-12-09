# 99 % de détection. Que contiennent les alertes ?

Sur 100 événements recherchés, 99 ont déclenché une alerte. Le taux de détection annoncé est **étayé** pour cet échantillon. Sur les 1 098 alertes à traiter, 99 correspondent à ces événements. La seconde affirmation est **contredite** : la proportion est **9,02 %**.

| Question pour l’équipe | Calcul | Résultat |
| --- | --- | ---: |
| Quels événements le système trouve-t-il ? | 99 / (99 + 1) | 99 % |
| Quelle part des cas ordinaires déclenche une alerte ? | 999 / (999 + 98 901) | 1 % |
| Quelle part des alertes correspond à l’événement recherché ? | 99 / (99 + 999) | 9,02 % |

**Décision d’achat.** Demander les quatre effectifs sur un flux représentatif du client, au seuil qui sera déployé, puis mesurer le temps de revue des alertes. Le relevé synthétique suffit pour vérifier l’arithmétique. Le coût et les performances réelles du produit restent à mesurer.

Pour contester la conclusion, indiquer la cellule ou le dénominateur en cause. Une nouvelle fréquence des événements ou un nouveau seuil impose une nouvelle estimation. [Relevé A1](detection.md) · [Rapport structuré](detection.audit.json)
