# Pipeau pour Codex

1. Installer la commande `pipeau` (voir le README du dépôt).
2. Copier `.agents/skills/audit` dans `.agents/skills/` du dépôt audité.
3. Optionnel : coller `AGENTS.snippet.md` dans `AGENTS.md` et `config.toml.snippet` dans le `config.toml` du dossier de configuration de Codex.
4. Dans Codex, demander : « Passe ce document au crible avec le skill audit ».

Codex n'a pas de sous-agents nommés : les consignes de `extractor` et `verifier` sont dans `references/agents/`, à appliquer par l'agent lui-même.
