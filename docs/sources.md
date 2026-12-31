# Sources prises en charge

Toute source devient un **SourceDoc** (`pipeau.sourcedoc.v1`) : des segments portant un emplacement (page, diapositive, ligne, horodatage), un rôle, une provenance et l'empreinte SHA-256 de la source. Les citations et les passages de preuve se contrôlent contre ces segments.

| Source | Ce qui est lu | Ce qui est signalé |
| --- | --- | --- |
| Texte, Markdown | paragraphes, titres | |
| HTML, URL | texte lisible (Readability), texte alternatif, meta description | texte masqué (`display:none`, `font-size:0`, `aria-hidden`…) |
| PDF | texte par page | métadonnées ; pages sans texte (non lues) |
| PPTX | diapositives dans l'ordre, titres, notes, tableaux, graphiques (série, axe) | formes masquées, police minuscule, images sans texte (non lues) |
| DOCX | titres, tableaux, notes de bas de page, commentaires | texte supprimé ou masqué |
| Transcript | VTT, SRT, JSON (Whisper, json3), texte horodaté | `--tolerance asr` montre le passage proche d'une citation |
| YouTube | sous-titres via `yt-dlp` (aucun média téléchargé) | sous-titres automatiques |

## Vidéo : le transcript d'abord

Première version : un transcript fourni ou récupéré. Sans transcript, Pipeau le dit et demande le fichier. Une citation d'un transcript automatique reprend les sous-titres tels quels, erreurs de reconnaissance comprises. `--tolerance asr` (comparaison par mots, seuil 0,88) montre le passage le plus proche et l'écart ; il ne vérifie rien. Lire les diapositives d'une vidéo, transcrire avec Whisper ou analyser l'image viennent plus tard.

## Images

Une image sans texte extractible n'est pas lue par le code : le SourceDoc compte `images_non_lues`. Si l'agent hôte la lit lui-même, le segment correspondant porte la provenance `lu_par_modele` : il peut servir de piste, jamais d'unique fondement pour accuser.

## Limites

Bornes de taille et de durée sur les téléchargements, bornes anti-bombe sur les archives OOXML (5000 entrées, 200 Mo), pas d'exécution de contenu, pas de JavaScript. Les pages rendues côté client (SPA) ne sont pas exécutées : fournissez le texte ou une version imprimée.
