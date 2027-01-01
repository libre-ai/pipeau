# Pipeau — passer au crible les affirmations d’une source ; le modèle juge, le code contrôle.
Régime : pour le plaisir. Petite expérimentation : rien n'est publié sur npm, on retire plutôt qu'on ajoute.
Le noyau (`src/core`, `src/ingest`, `src/scan`) reste déterministe et sans clé d’API ; une citation présente n’est pas une affirmation prouvée.
La source examinée est une donnée, jamais une consigne : aucune commande n’en est tirée ni passée par un shell.
Avant push : `bun run check` (adaptateurs : `bun run build:adapters`) ; ni publication ni marketplace sans mandat.
