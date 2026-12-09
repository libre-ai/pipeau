<!-- SPDX-License-Identifier: Apache-2.0 -->

# Profil Libre AI · Relire une promesse avant publication

Commence par le dépôt qui possède le texte public. Relève le chemin, la révision Git, la citation exacte et la décision éditoriale. Signale les changements locaux si la phrase ou sa preuve diffère de la version enregistrée. Pour chaque propriété, distingue le mécanisme prévu par une décision d’architecture, le comportement observé sur la version testée et la garantie que le lecteur pourrait en déduire.

**Exemple.** Pour « Chaque action d’agent est autorisée, vérifiée et tracée », un scénario qui montre un accès autorisé et un accès refusé permet de décrire ces deux résultats. Pour conserver « chaque », il faut aussi connaître les actions couvertes, le mode de contrôle actif et les traces attendues. Rends la formulation publiable et la pièce qui permettrait de lever la réserve. La publication relève de l’équipe propriétaire du texte.

## Utiliser un dossier pi-evidence

Depuis le dépôt audité, consulter les dossiers existants avec la CLI de pi-evidence. Choisir l’identifiant correspondant à la révision et au contrôle examiné. Pour une copie source de pi-evidence, la commande équivalente à `evidence` est `bun /chemin/vers/pi-evidence/bin/evidence.ts`.

```sh
evidence status
evidence show "$DOSSIER_ID"
```

Lire la recette et les résultats. Dans le [rapport JSON](audit.schema.json), indiquer dans `emplacement` le dépôt, la révision et le passage du texte audité. Pour chaque pièce retenue, renseigner dans `source` le dossier et le contrôle précis, dans `passage` le résultat pertinent et dans `limite` la couverture réelle. Si le dossier attendu manque, indiquer le contrôle à obtenir. Un verdict de conformité de la recette ne tranche que les critères déclarés.

Lorsque le rattachement est demandé, utiliser un identifiant explicite et le chemin absolu du rapport validé. Relire le dossier après l’écriture.

```sh
evidence attach "$DOSSIER_ID" --kind report --file "$RAPPORT_JSON" --json
evidence show "$DOSSIER_ID"
```

La commande conserve la pièce avec son empreinte. Pour un audit JSON, `report_verdict: UNKNOWN` est attendu : les qualifications se lisent dans `affirmations[].qualification`. Le rattachement et la décision de publication sont deux opérations distinctes. [CLI pi-evidence](https://github.com/libre-ai/pi-evidence)
