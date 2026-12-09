# Pipeau pour OpenCode

1. Installer la commande `pipeau` (voir le README du dépôt).
2. Copier `.opencode/` à la racine du dépôt audité (ou dans `~/.config/opencode/`).
3. Optionnel : fusionner `opencode.json.snippet` dans `opencode.json` pour exposer le serveur MCP.
4. Lancer `/audit <chemin|url>`.

Les sous-agents `extractor` et `verifier` n'ont pas le droit d'éditer ; seule la commande `pipeau` est autorisée sans confirmation.
