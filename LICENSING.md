<!--
SPDX-FileCopyrightText: 2026 Libre AI contributors
SPDX-License-Identifier: Apache-2.0
-->

# Licences de Pipeau

Pipeau mêle plusieurs licences ; la licence d'un fichier est celle de son en-tête SPDX ou, à défaut,
de l'annotation la plus proche de `REUSE.toml`. Le champ `license` du paquet renvoie ici.

## `Apache-2.0`

Le code (`src/`, `bin/`, `scripts/`, `tests/`), les schémas, les packs, les profils, les skills, les
agents, les commandes et les adaptateurs générés.

## `CC-BY-4.0`

Les textes éditoriaux (`docs/`, `README.md`) et les exemples et visuels (`examples/`,
`docs/archive/visuels/`).

## `LicenseRef-Libre-AI-Brand-1.0`

L'oiseau candidat et son générateur (`brand/`, `scripts/build-brand.ts`) : tous droits réservés,
non publié, exclu du paquet npm (voir `brand/candidate/README.md`).
