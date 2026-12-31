# 3-en-1 — Cahier des charges

> Jeu Android 3D — Mob Control + 2 mini-jeux (Match-3 et Mahjong)
> Dernière mise à jour : 29/12/2026
> Règles détaillées de référence : [`GAMEPLAY.md`](GAMEPLAY.md)
> (source : Google Doc « 3-en-1 — Règles établies, cahier des charges et gameplay »)

## 1. Concept général

- Jeu principal : **Mob Control en 3D**, en **face à face**
- 2 mini-jeux intégrés qui font gagner des **gemmes** :
  1. **Match-3** (aligner 3 éléments identiques)
  2. **Mahjong**
- Boucle de jeu :
  > Jouer aux mini-jeux → gagner des gemmes → améliorer les mobs → être plus fort dans Mob Control

## 2. Plateforme cible (mise à jour importante)

- **Android : vraie APK indépendante**
- **Hors ligne** : le jeu doit fonctionner sans internet (solo, mini-jeux, gemmes, équipements, sauvegarde locale sur l'appareil)
- Une version en ligne pourra servir uniquement d'**espace de test pendant le développement**, le produit final est l'APK Android autonome

## 3. Modes de jeu

- **Solo** : contre l'IA de l'appareil
- **Multijoueur en Wi-Fi direct** : face à face entre 2 joueurs, sans passer par un serveur en ligne
  - Connexion locale (même réseau Wi-Fi / point d'accès / Wi-Fi Direct selon faisabilité technique)
  - Fonctionne donc aussi sans internet

## 4. Gameplay général

- Mob Control : **face à face** — les équipes de mobs se font face
- Gameplay réaliste et lisible, **pas extravagant** : pas de monde ouvert, pas d'effets surchargés

## 5. Économie : les gemmes

- Les gemmes sont gagnées dans le Match-3 et le Mahjong
- Elles servent à améliorer les **matériaux / équipements boosters** des mobs, par exemple :
  - **Veste** → augmente la puissance des mobs
  - **Pantalon** → booste la vitesse de déplacement des mobs
  - **Gilet** → donne plus de PV
  - **Potion** → fait évoluer le mob en adulte, plus endurant
  - Autres équipements à définir

## 6. Exigences de fluidité

- Jouable à 60 images/seconde sur Android courant
- 3D stylisée / low-poly propre, nombre de mobs limité à l'écran
- Contrôles tactiles simples, adaptés au mobile

## 7. Étapes prévues

0. Cadrer le concept (ce document) + maquette des écrans
1. Prototype Mob Control solo face à face, jouable et fluide
2. Mini-jeu Match-3 + gain de gemmes — prototype web fait (plateau 8x8, 15 coups, objectif 1500 points, gemmes collectées au compteur du menu)
3. Boutique d'équipements (veste, pantalon, gilet, potion) + sauvegarde locale — prototype web fait (achat avec les gemmes des mini-jeux, inventaire, équiper/retirer par mob dans « Mes Mobs », stats recalculées, potion = évolution adulte, le tout sauvegardé sur l'appareil)
4. Mini-jeu Mahjong solo — prototype web fait (70 tuiles empilées, plateau solvable, indice/annuler/mélanger, chrono, gemmes par paire)
5. Multijoueur Wi-Fi direct face à face
6. APK Android indépendante et hors ligne, tests sur vrais téléphones, optimisation

## 8. Règle de mise à jour GitHub (décidée le 29/12/2026)

- À **chaque modification validée et testée** : commit + push sur la branche de travail, puis pull request **fusionnée vers `main`** dans la foulée, pour que GitHub (branche `main`) soit toujours à jour.
- Le site de test Vercel est ensuite redéployé sur la même adresse.
- Le **gameplay et les décisions prises** sont consignés dans [`GAMEPLAY.md`](GAMEPLAY.md) : les règles du Google Doc de référence y sont reprises, avec l'état d'alignement du code actuel. Les chiffres Match-3 et le format Mahjong sont alignés sur les règles de référence (29/12/2026), et la carte principale 3D interactive est créée (tactile 1 doigt, zoom 2 doigts sans rotation, jour/nuit, herbe) ; Mob Control Plus reste à construire sur cette carte.

## 9. En attente

- Aligner le code sur les règles de référence de `GAMEPLAY.md` : chiffres du Match-3 (25 coups, 2 500 points, 100 points/gemme × cascade, 120 + 5 gemmes/coup restant) et format du Mahjong (24 tuiles, 6 symboles, 12 paires, 5 gemmes/paire), avec boutons Mélanger et Indice sur les deux jeux
- Construire Mob Control Plus dans ce dépôt (armée Cavalier/Infanterie/Archer, capacité 75-300 selon niveau 1-10, triangle d'avantage, marches de 30 s, contrôle cumulé du Nid de 300 s, match de 900 s, mode démo ×10) ou importer les fichiers de référence s'ils existent ailleurs
- Construire la carte principale 3D interactive dans ce dépôt (tactile 1 doigt dans le sens du geste, zoom 2 doigts sans rotation, vue fixe, route verticale, Nid, escouades bleues/rouges, boutons jour/nuit et herbe) ou importer `carte-3d.html/.js` s'ils existent ailleurs
- Validation tactile de la carte 3D sur un appareil Android physique (critère du document de référence, à confirmer)
