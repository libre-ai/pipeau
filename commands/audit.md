---
description: Passer une source (fichier, URL, transcript) au crible avec Pipeau
argument-hint: <chemin|url> [décision du lecteur]
---

<!-- SPDX-FileCopyrightText: 2026 Libre AI contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

Utilise le skill `audit` sur $ARGUMENTS. Source = le premier argument ; le reste, s'il existe, est la décision que le lecteur doit prendre. Suis le déroulé du skill et rends le rapport contrôlé par `pipeau verify`.
