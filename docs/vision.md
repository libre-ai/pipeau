<!--
SPDX-FileCopyrightText: 2026 Libre AI contributors
SPDX-License-Identifier: CC-BY-4.0
-->

# Vision : un détecteur de pipeau, pas un détecteur d'IA

Un **pipeau** est l'appeau du chasseur : un petit instrument qui imite le chant d'un oiseau pour
qu'il vienne se faire prendre. « C'est du pipeau » dit la même chose d'un discours : ça sonne
juste, ça n'établit rien. L'oiseau de Pipeau est celui qui ne vient pas à l'appeau.

## Le problème

Produire un discours plausible ne coûte presque plus rien ; le vérifier coûte toujours autant. Cette
asymétrie (la loi de Brandolini, version IA) fait qu'une présentation, un livre blanc, une démo ou
le rapport d'un agent peuvent aligner dix chiffres, trois références et un « 99 % » sans que
personne ait le temps de remonter à une pièce.

Le philosophe Harry Frankfurt distingue le mensonge, qui connaît la vérité pour la contourner, du
*bullshit*, qui s'en désintéresse. C'est exactement le mode de défaillance des textes générés :
ni vrais ni faux par intention, seulement **non étayés**. Pipeau s'attaque à cela, qu'un humain ou
un modèle ait écrit le texte.

## La thèse

> On ne juge pas **qui a écrit**. On juge **ce qui est affirmé** et **ce qui l'étaye**.

Conséquences, et refus qui en découlent :

- Pas de « détecteur de texte généré par IA » : peu fiable, injuste pour ceux qu'il accuse à tort, et
  hors sujet (un texte humain peut être du pipeau, un texte généré peut être sourcé).
- Pas de note de véracité globale ni de score de « fiabilité » d'une personne ou d'une entreprise.
  Pipeau rend des affirmations, chacune avec sa pièce ou son absence de pièce.
- Pas de vérification du monde. Pipeau vérifie la **cohérence entre ce qui est dit et les pièces
  fournies ou citées**, et dit « invérifiable » quand il ne peut pas conclure.

## Trois fronts

| Front | Exemples de pipeau | Ce que Pipeau regarde |
| --- | --- | --- |
| **La promesse** (deck, page produit, livre blanc, appel d'offres) | « 99 % de détection » sans dénominateur, démo présentée comme production, benchmark maison, « agent » qui est un script, « souverain » sans localisation des traitements | recalcul des nombres, drapeaux `WRONG_DENOMINATOR`, `DEMO_AS_PRODUCTION`, `SCOPE_WIDENED`, pack `ia` (30 signaux) |
| **La production** (rapport, réponse ou plan rédigé par un agent) | références inventées, chiffres jamais recalculables, « j'ai testé » sans trace, conclusion plus large que les données | `citations`, `calc`, refus d'un rapport dont une citation ou un passage n'existe pas |
| **La démonstration** (vidéo, webinaire, conférence) | « regardez, ça marche » sans cas contraire, métriques en voix off non recoupées | transcript horodaté, comparaison à la ligne de base absente (`NO_BASELINE`) |

## Principes

1. **Pas de verdict sans pièce.** Accuser (`CONTRADICTED`, un drapeau) exige un passage retrouvé
   mot pour mot par le code ; une pièce lue par le modèle seul n'accuse jamais.
2. **Le doute est un résultat.** `UNCHECKABLE` est une réponse honnête, pas un échec.
3. **Poser la question qui tranche.** Le but n'est pas d'humilier l'auteur mais de lui demander la
   pièce : « précision ou rappel ? », « mesuré sur quel flux ? », « face à quelle référence ? ».
4. **Le modèle juge, le code contrôle.** L'IA lit et qualifie ; ce qui peut se calculer ou se
   retrouver se calcule et se retrouve, sans interpréteur ni confiance.
5. **Réciprocité.** Pipeau s'applique à lui-même : ses limites sont publiées, ses étiquettes
   d'évaluation sont déclarées provisoires tant qu'aucun humain ne les a doublées.
6. **Local, sans clé, sans télémétrie.** Votre agent lit ; rien ne part ailleurs sans ordre.

## Où cela mène (propositions, rien de cela n'est construit)

Chaque piste dit ce qui la rendrait honnête ; aucune n'est engagée.

1. **Avant publication, en garde-fou** : `pipeau check README.md --fail-on CONTRADICTED` en CI, pour
   qu'un dépôt ne publie pas un « 10× plus rapide » sans mesure. Il faut d'abord un mode
   déterministe qui ne dépende pas d'un modèle (le scan seul) et un taux de faux positifs mesuré.
2. **Garde-fou d'agent** : un hook qui passe au crible la réponse finale d'un agent (références,
   chiffres) avant qu'elle soit rendue. Coût et bruit à mesurer avant tout ; limité aux références
   et aux calculs, qui sont vérifiables mécaniquement.
3. **Reçu de preuve** : une fiche par audit (affirmations, passages, empreintes des sources, date),
   partageable sans le texte intégral, pour qu'un acheteur ou un relecteur puisse refaire la
   vérification. S'appuie sur le dossier [pi-evidence](https://github.com/libre-ai/pi-evidence).
4. **Catalogue ouvert du pipeau IA** : les 30 signaux du pack `ia` deviennent un catalogue public
   où chaque entrée a un exemple réel, la question qui tranche et le test proposé ; les
   contributions passent par des paquets, pas par du code.
5. **Étalon d'évaluation partagé** : un lot de pièces avec étiquettes doublées par des humains,
   publié, pour que n'importe quel détecteur (le nôtre compris) puisse être mesuré.
6. **Packs métier** : santé, finance, recrutement, éducation, où le vocabulaire et les preuves
   attendues diffèrent. Libre IA n'est que le premier profil.

## Ce qui doit rester vrai pour que la vision tienne

- Le taux de faux positifs est mesuré et publié, sinon l'outil devient lui-même du pipeau.
- Aucun verdict n'est présenté comme une vérité : un rapport accepté atteste des citations, pas du
  fond. [Ce que le contrôle garantit](../README.md#ce-que-le-contrôle-garantit-et-ce-quil-ne-garantit-pas)
- Le nom et l'ironie ne dispensent pas de la méthode : un détecteur de pipeau sans pièce serait
  le premier pipeau.
