<!-- SPDX-FileCopyrightText: 2026 Libre AI contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Vérifier les références citées

`pipeau citations source.json` liste hors ligne les références repérées : URL, DOI, arXiv, renvois numérotés, « auteur (année) » et mentions sans source (« une étude récente prouve… »).

Avec `--online`, les URL, DOI et arXiv sont interrogés (accès public uniquement, même garde SSRF que l'ingestion). Une référence qui existe ne prouve pas qu'elle dit ce que la phrase lui fait dire : ouvre-la, retrouve le passage, ajoute-le comme preuve avec `pipeau find`. Une mention sans source est une question à poser à l'auteur, pas une contradiction.
