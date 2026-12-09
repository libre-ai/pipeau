# Changelog

## Non publié

- Refonte complète : Pipeau, outil autonome (TypeScript sur Bun) qui ingère texte, Markdown, HTML,
  URL, PDF, PPTX, DOCX, transcripts et YouTube (sous-titres), repère les signaux, recalcule les
  nombres, vérifie chaque citation dans la source et rend un rapport Markdown ou HTML.
- Schémas `pipeau.sourcedoc.v1`, `pipeau.claims.v1`, `pipeau.report.v2` ; migration des rapports 1.x
  (la migration refuse un passage qu'elle ne retrouve pas).
- Packs `general` et `ia` (30 signaux, lexiques FR/EN), profil `libre-ia` (rattachement
  `pi-evidence` sur approbation explicite).
- Skill `audit`, sous-agents `extractor` et `verifier` (lecture seule), commande `/audit`.
- Adaptateurs générés : Claude Code (plugin + MCP), Codex, OpenCode, Pi.
- Défenses : garde SSRF, bornes anti-bombe zip, détection du texte caché et des instructions injectées.
- Le skill `ai-claim-auditor` est remplacé par `audit` ; sa version 1.x se migre avec `pipeau migrate`.
