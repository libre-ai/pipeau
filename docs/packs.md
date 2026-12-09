# Packs et profils

Un **pack** décrit un domaine : un lexique de signaux (motifs d'expressions régulières Unicode, FR et EN) et, facultativement, un catalogue de questions et de tests. Un **profil** décrit un contexte d'usage : règles de publication et rattachements.

## Pack

```
packs/<id>/pack.json        {"schema":"pipeau.pack.v1","id","version","titre","langues","extends":["general"],"fichiers":{"lexique","catalogue"}}
packs/<id>/lexique.json     {"schema":"pipeau.lexicon.v1","signaux":[{"id","libelle","question","poids","langue","motifs":[…]}]}
packs/<id>/catalogue.json   familles d'entrées (affirmation, question, preuve, test_propose)
```

`pipeau pack list | info <id> | catalogue "<requête>"`. Ajouter un dossier d'autres packs avec `--pack-dir`. Un signal oriente l'attention, il ne qualifie jamais.

## Profil

```
profiles/<id>/profile.json  {"schema":"pipeau.profile.v1","id","version","titre","pack","regles_publication":[…],"rattachements":[{"id","titre","commande":[…],"approbation":"explicite"}]}
```

Une commande est un **tableau d'arguments** ; les paramètres (`{dossier}`, `{rapport}`) ne remplacent que des arguments entiers, jamais une sous-chaîne, et une valeur qui commence par `-` est refusée. Sans `--approve`, `pipeau profile attach` affiche la commande et ne lance rien.

Le profil `libre-ia` n'ajoute aucune règle au cœur : la méthode reste la même, seul le contexte change.
