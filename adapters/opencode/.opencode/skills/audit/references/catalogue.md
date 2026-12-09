<!-- SPDX-FileCopyrightText: 2026 Libre AI contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Catalogue de signaux

Le pack `ia` embarque 30 signaux (B01 à B30) : autonomie, précision, « prouvé », sécurité, souveraineté, gain de temps, comparaison sans base, benchmark choisi, démo-production, etc. Chaque signal porte une ou plusieurs **questions** et un **test proposé**.

- Chercher : `pipeau pack catalogue "agent autonome"`
- Détail du pack : `pipeau pack info ia`
- Un signal déclenche une question, jamais un verdict. Une note générée par IA qui cite une étude se vérifie en ouvrant l'étude et en retrouvant le passage qui justifie la phrase (`pipeau citations`).
- Quand une règle contient `test_propose`, adapte-le au périmètre et précise s'il a été exécuté ; une question posée, un test proposé et un résultat observé restent trois choses distinctes.
