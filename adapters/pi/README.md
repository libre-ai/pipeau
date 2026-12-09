# Pipeau pour Pi

Pi charge le paquet depuis les clés `pi` de `package.json` : l'extension `extensions/pi/pipeau.ts` (commande `/audit`, outil `pipeau`) et le dossier `skills/`.

    pi install git:github.com/libre-ai/claim-assurance

Puis `/audit <chemin|url>`. Pi n'a pas de sous-agents : les consignes de `extractor` et `verifier` sont dans `agents/`, à appliquer par l'agent lui-même.
