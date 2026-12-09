# Oiseau de Pipeau : candidat non publié

Un oiseau origami à facettes, dessiné pour Pipeau dans la direction artistique de libre-ia.fr
(papier, nuit, facettes d'une seule teinte, contour à l'encre). Le dessin est **original** : aucun
tracé du martinet ni des espèces de Libre IA n'a été repris, seules les valeurs de la palette le sont.
Il s'agit de l'oiseau qui ne vient pas à l'appeau (voir [la vision](../../docs/vision.md)).

Régénérer : `bun scripts/build-brand.ts`.

## Statut : candidat

`TRADEMARKS.md` de `libre-ai/project-governance` interdit de publier un élément figuratif tant que
deux contrôles ne sont pas faits : le texte de licence accepté par le propriétaire, et une revue de
similarité visuelle datée (EUIPO, INPI, WIPO, références nommées). Ni l'un ni l'autre n'est fait pour
ce dessin. En conséquence :

- le dessin vit dans le code source comme candidat explicite, sous `LicenseRef-Libre-AI-Brand-1.0`
  (tous droits réservés) ;
- il n'est **pas** dans le paquet npm, **pas** dans le README, **pas** utilisé comme icône du plugin ;
- `bun run check:brand` fait échouer le contrôle de qualité si l'un de ces trois points change.

Pour le publier : faire les deux contrôles, archiver la revue, puis retirer ce garde-fou dans le
même changement.
