# Changelog

## Non publié

- Publication npm retirée (workflow `release`, bundle Node `dist/pipeau.mjs`) : Pipeau se lance depuis un clone ou un plugin, avec Bun. `LICENSE` porte le texte d'Apache-2.0.
- Une page HTML imbriquée sur plus de 512 niveaux est refusée : l'extraction de lisibilité y prenait un temps cubique.
- Dépôt allégé, sans changement de comportement : sessions enregistrées, scripts de collecte et de mesure, journal d'évaluation, dossier d'annotation et document de vision retirés ; les règles du contrôle sont dans [docs/controle.md](docs/controle.md).
- Contrôle de citation ([#15](https://github.com/libre-ai/pipeau/issues/15)) : « peu discriminante » désigne une citation répétée ou de moins de trois mots, et non plus de moins de cinq mots ; une coupe qui n’omet que de la mise en page (rien, ou des points de conduite) ne rend plus « à lire ».
- Contrôle de citation : mots, mots composés et nombres entiers ; la casse est comparée, sauf la première lettre ; un trait d'union de fin de ligne ambigu, ou la casse d'un premier mot court ou avec chiffre, rendent la citation « à lire » avec la raison ; `verify` compte à part les citations vérifiées, avec coupe et peu discriminantes, et rend « À LIRE » (code 3) quand une affirmation ne repose que sur les deux dernières ; `--tolerance` montre le passage le plus proche sans jamais le compter comme trouvé ; seuls la typographie et la mise en page sont effacées ; les appels de note d'un PDF sont reconnus à la composition (champ `appels` du SourceDoc) ([règles](docs/controle.md)).
- Le profil `libre-ia` ne déclare plus de rattachement : la commande `evidence` qu'il appelait n'est plus disponible. `pipeau profile attach` reste pour les profils qui en déclarent.

## 0.5.0 — 2026-12-09

- Renommé **Pipeau** (dépôt `libre-ai/pipeau`, paquet npm `pipeau`, marketplace `libre-ai`). Positionnement : détecteur de pipeau IA.
- Paquet npm avec binaire Node (`dist/pipeau.mjs`, construit à la publication) ; workflow `release` avec provenance.
- Oiseau origami candidat dans `brand/candidate/`, non publié tant que les contrôles de marque ne sont pas faits ; garde-fou `check:brand`.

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
