# Cet appel commercial était-il interdit ?

Un petit outil pour les particuliers en France : on entre la date, l'heure et le motif d'un appel de démarchage, il applique les règles en vigueur depuis le 11 août 2026.

**Utiliser : https://businessiajc.github.io/appel-interdit/**

Il fait trois choses :

- il dit quelle règle a été enfreinte, avec l'article ;
- il tient un journal et compte les appels d'une même entreprise (4 au maximum sur 30 jours, tentatives comprises) ;
- il prépare un texte factuel à coller sur [SignalConso](https://signal.conso.gouv.fr).

Exemple : un appel pour de l'isolation un samedi matin, même avec votre accord, relève deux manquements (L223-1 et D223-9).

## Données

Tout reste dans le navigateur (`localStorage`). Aucun serveur, aucun cookie, aucune mesure d'audience. La page interdit les connexions sortantes (`Content-Security-Policy`).

## Sources

Code de la consommation L223-1, L223-5, R223-1 à R223-4, D223-9 ; Code du travail L3133-1 (jours fériés). Lus sur Légifrance le 2 décembre 2026.

## Limites

Information générale, pas un conseil juridique. Non couverts : règles propres à l'assurance et au compte formation, jours fériés locaux (Alsace-Moselle, outre-mer), appels non commerciaux. La loi peut changer : vérifiez la date ci-dessus.

## Développer

`regles.js` contient toute la logique, sans dépendance. Tests : `node test.js`.

Écrit avec l'aide d'une IA (Claude). Licence MIT.
Le sujet en vidéo : [Pas Si Vite](https://www.youtube.com/@pas.si.vite8).
