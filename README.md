# 3-en-1

Jeu Android 3D composé de **Mob Control** (face à face), du **Match-3** et du **Mahjong**.
Les mini-jeux font gagner des gemmes, dépensées pour équiper les mobs qui se battent dans Mob Control.

- **Produit final visé :** APK Android indépendante, hors ligne (solo + multijoueur Wi-Fi direct).
- **Version de test en ligne :** https://3-en-1.vercel.app

## Documentation

- [**Gameplay et règles établies** (`GAMEPLAY.md`)](GAMEPLAY.md) — règles du Match-3, du Mahjong,
  de Mob Control Plus et de la carte principale 3D ; cahier des charges ; décisions prises.
  Source : Google Doc « 3-en-1 — Règles établies, cahier des charges et gameplay ».
- [**Cahier des charges** (`CAHIER_DES_CHARGES.md`)](CAHIER_DES_CHARGES.md) — concept, plateforme,
  modes de jeu, économie des gemmes, étapes prévues et règle de mise à jour GitHub.

## État actuel (29/12/2026)

- Menu principal avec arène 3D animée (Three.js embarqué).
- Match-3 jouable (8×8, cascades, combos, Indice, gemmes au compteur).
- Mahjong jouable (tuiles libres par paires, Indice/Annuler/Mélanger, chrono, gemmes par paire).
- Boutique fonctionnelle (veste, pantalon, gilet, potion ; équipements par mob sauvegardés).

## Prochaines étapes

Aligner les chiffres des mini-jeux sur les règles de référence, construire Mob Control Plus
et la carte principale 3D interactive, puis le multijoueur Wi-Fi Direct et l'APK Android.
Voir `GAMEPLAY.md` et `CAHIER_DES_CHARGES.md`.

## Règle GitHub

À chaque modification validée et testée : commit + push sur la branche de travail,
pull request fusionnée vers `main`, puis redéploiement du site de test sur la même adresse.
