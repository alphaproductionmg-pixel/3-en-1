# 3-en-1 — Gameplay et règles établies

> Source de référence : document Google « 3-en-1 — Règles établies, cahier des charges et gameplay »
> (https://docs.google.com/document/d/1EChnmcWBl8rwIeFOC9fO8iXrvH8NqaD0cpp97QVMNHk/edit?usp=drivesdk)
> Ajouté au dépôt GitHub le 29/12/2026.

## Décisions prises

- Le **document Google ci-dessus est la référence** pour les règles du Match-3, du Mahjong,
  de Mob Control Plus et de la carte principale 3D (règles détaillées, cahier des charges
  fonctionnel/visuel/technique et gameplay de chaque jeu).
- **Produit final : vraie APK Android indépendante et hors ligne.**
  La version web (Vercel) sert uniquement d'espace de test pendant le développement.
- **Modes : solo + multijoueur en Wi-Fi direct, face à face** (aucun serveur en ligne requis).
- **Gameplay réaliste et fluide, pas extravagant** : 3D stylisée propre, contrôles tactiles simples.
- **Économie :** les mini-jeux font gagner des gemmes, dépensées dans la boutique
  (veste = puissance, pantalon = vitesse, gilet = PV, potion = évolution adulte).
- **GitHub :** à chaque modification validée et testée, commit + push puis pull request
  fusionnée vers `main`, pour que la branche `main` soit toujours à jour.

### État du code par rapport à ces règles (au 29/12/2026)

Déjà en place dans ce dépôt et jouables en ligne (https://3-en-1.vercel.app) :

- Menu principal avec arène 3D animée.
- Match-3 **aligné sur les règles de référence** : 8×8, 25 coups, objectif 2 500 points,
  100 points par gemme × cascade, victoire = 120 gemmes + 5 par coup restant,
  boutons Indice / Mélanger / Recommencer, échange annulé sans alignement.
- Mahjong **aligné sur les règles de référence** : pyramide de 24 tuiles,
  6 symboles (4 tuiles par symbole), 12 paires à libérer, 5 gemmes par paire,
  Indice / Annuler / Mélanger, chrono, plateau solvable.
- Boutique fonctionnelle : achat veste/pantalon/gilet/potion avec les gemmes gagnées,
  inventaire et équipements par mob (Bibo, Tiko, Momo) sauvegardés sur l'appareil,
  statistiques recalculées immédiatement.

Match-3 et Mahjong sont alignés (29/12/2026, tests automatisés 29/29 PASS).
Prochaines étapes codées :

- **Mob Control Plus** complet (composition d'armée, triangle d'avantage, Nid, minuteurs).
- **Carte principale 3D** créée et intégrée à la page principale (écran « Carte principale »,
  `js/carte3d.js`, ouvert par JOUER → Solo → Commencer le combat) : tactile 1 doigt dans le sens
  du geste, zoom 2 doigts sans rotation, vue fixe, jour/nuit, herbe affichable/masquable,
  route verticale, Nid central, escouades bleues/rouges, étang animé, montagnes et socle
  de diorama. Mob Control Plus reste à construire **sur** cette carte.

---

## 1. Règles établies

### Match-3

- Grille de **8 × 8** avec **six couleurs de gemmes**.
- Échanger deux gemmes **adjacentes** pour former une ligne ou une colonne d'au moins
  **3 gemmes identiques**.
- Un échange sans alignement est **annulé** et ne compte pas comme un coup.
- Chaque gemme retirée rapporte **100 points**, multipliés par le numéro de la cascade en cours.
- La partie dure **25 coups**. L'objectif est d'atteindre **2 500 points**.
- En cas de victoire, la récompense est de **120 gemmes + 5 gemmes par coup restant**.
- Les boutons **Mélanger** et **Indice** aident à trouver un coup valide.

### Mahjong

- La pyramide contient **24 tuiles**, avec **six symboles** et **quatre tuiles par symbole**.
- Sélectionner deux tuiles **libres et de même symbole** pour les retirer.
- Une tuile est libre lorsqu'aucune tuile au-dessus ne la recouvre et qu'elle n'est pas bloquée
  des deux côtés.
- Il faut retirer **12 paires** pour terminer la partie.
- Chaque paire retirée rapporte **5 gemmes**.
- Les boutons **Mélanger** et **Indice** sont disponibles pour débloquer la pyramide.
- S'il ne reste aucune paire libre, utiliser **Mélanger**.

### Mob Control Plus

- Composer une armée de **Cavaliers, Infanteries et Archers** dans la capacité disponible.
- La capacité va de **75 à 300 mobs** selon le niveau, de **1 à 10**.
- Triangle d'avantage : **Cavalier > Infanterie > Archer > Cavalier**.
- Le temps de match est de **900 secondes (15 minutes)**.
- La marche vers le Nid dure **30 secondes**.
- Le contrôle du Nid est **cumulé** et doit atteindre **300 secondes (5 minutes)** pour gagner ;
  il se met en pause pendant la contestation.
- Le mode démo accélère les minuteurs **×10** sans changer les règles officielles.
- Les bonus et équipements peuvent modifier les statistiques des unités ;
  le fichier `mob-control-core.js` contient le moteur de règles.

## 2. Carte principale 3D — règles d'interaction et de rendu

- Ouvrir `carte-3d.html` depuis le menu pour explorer le monde en **Three.js**.
- **Android uniquement** : une seule vue fixe, **sans rotation** et sans changement d'orientation.
- **Un doigt** glisse directement sur la carte pour la déplacer, **dans le sens du geste**.
  Glisser vers le haut fait monter la carte avec le doigt.
- **Deux doigts** pincent ou écartent pour zoomer sur la carte.
- Pas de rotation à deux doigts et pas de vue libre.
- Pas de manette, flèches, WASD, clavier ou croix tactile directionnelle pour la carte.
- La souris ne déplace pas la carte ; les commandes de déplacement et de zoom sont tactiles.
- La route reste **verticale à l'écran** et les escouades **bleues et rouges** sont placées
  de part et d'autre du Nid, pas sur les côtés.
- Les boutons permettent de passer du **jour à la nuit** et de **masquer/afficher l'herbe**.
- La scène contient un terrain vallonné, de l'herbe 3D, des arbres, des rochers, un étang,
  le Nid et des ombres portées.
- Le relief combine collines localisées, ceinture de montagnes, brouillard assorti au ciel
  et socle de diorama pour éviter un horizon coupé.
- Les vertex colors mélangent herbes, terre tassée du chemin, mousse humide près de l'eau
  et roche sur les pentes.
- Des micro-textures procédurales, un bump map et une normal map subtile révèlent les détails
  sous la lumière.
- `carte-3d.html` est **autonome** : Three.js et la scène sont intégrés dans le fichier,
  pour fonctionner aussi dans l'aperçu du workspace.
- `carte-3d.js` et `vendor/three/` restent les sources de développement ;
  aucun fichier image externe n'est nécessaire.

## 3. Cahier des charges

### Périmètre

- Collection **3-en-1** : Match-3, Mahjong, Mob Control Plus et carte principale 3D.
- Conserver les autres jeux, leurs règles et l'archive `/home/user/3-en-1-jeux_archive/`.
- La carte principale est une carte **réelle en 3D**, avec herbe, ombres, relief et Nid.
- Le pipeline 3D est conservé. La planche Dark Knight reste une référence visuelle,
  pas une copie exacte du maillage ; gorille/guerrier et `dark_knight.glb` restent distincts.
- Les textures et géométries sont générées localement, sans fichier externe.
- Ne pas étendre un futur remplacement Drive à `assets/3d/` sans nouvelle confirmation.

### Exigences fonctionnelles

- Menu permettant d'ouvrir chaque jeu et la carte.
- Match-3 et Mahjong : règles, scoring, récompenses et aides **Mélanger/Indice** conformes
  à la section 1.
- Mob Control Plus : composition d'armée, triangle d'avantage, marches, combats,
  contrôle cumulé du Nid et minuteurs conformes à la section 1.
- Carte 3D : déplacement direct au doigt, zoom à deux doigts, vue fixe sans rotation,
  boutons jour/nuit/herbe, route verticale, Nid et escouades bleues/rouges.
- Aperçu réparé et utilisable en **`file://`** et dans un **iframe sandboxé**.

### Exigences visuelles et techniques

- **Herbe plus crédible** : touffes courbées avec cartes alpha croisées ou billboards orientés
  et *wind sway* dans le shader ; variation de taille et de teinte selon la pente.
- **Arbres variés** : variation d'échelle et de rotation, **2 à 3 silhouettes de canopée**,
  troncs plus organiques et léger balancement au vent.
- **Eau vivante** : shader avec normales animées, reflets spéculaires du ciel, écume au contact
  du terrain/chemin et légère transparence/réfraction.
- Conserver le rendu allégé pour Android et éviter les ralentissements.
- Optimisations conservées : `antialias:false`, pixel ratio `1`, `PCFShadowMap`,
  ombre `1024×1024`, terrain `80×80`, herbe cible `1600`, rendu ciblé autour de **30 fps**
  et ombres statiques.

### Critères de validation

- Aucune régression des règles des trois mini-jeux.
- Carte autonome, route verticale, soldats bleus/rouges, Nid et boutons jour/nuit/herbe fonctionnels.
- Glissement tactile dans le sens du doigt et zoom à deux doigts sans rotation.
- Chargement en `file://` et dans un iframe sandboxé sans erreur JavaScript.
- Validation visuelle jour/nuit et test tactile sur un appareil Android physique à confirmer.

## 4. Gameplay

### Match-3

1. Sélectionner une gemme, puis une gemme adjacente pour les échanger.
2. Si l'échange forme une ligne ou une colonne d'au moins trois gemmes identiques,
   les gemmes sont retirées et le score augmente.
3. Si aucun alignement n'est formé, l'échange est annulé et aucun coup n'est consommé.
4. Les cascades suivantes augmentent le multiplicateur de score.
5. Atteindre **2 500 points** dans les **25 coups** pour gagner et obtenir la récompense de victoire.
6. Utiliser **Indice** pour repérer un coup valide ou **Mélanger** pour réorganiser la grille.

### Mahjong

1. Observer les tuiles libres de la pyramide.
2. Sélectionner deux tuiles libres ayant le même symbole.
3. Les deux tuiles sont retirées : la progression avance d'une paire et **5 gemmes** sont ajoutées.
4. Retirer **12 paires** pour terminer la partie.
5. Si aucune paire libre n'est disponible, utiliser **Mélanger** ;
   **Indice** signale une paire libre possible.

### Mob Control Plus

1. Choisir le niveau et composer l'armée dans la capacité autorisée.
2. Lancer une vague : la marche vers le Nid dure **30 secondes**.
3. Pendant la marche, le détenteur conserve le Nid jusqu'à l'arrivée de la vague adverse.
4. À l'arrivée des deux vagues, le combat commence ; si les deux camps sont encore vivants,
   le Nid est contesté.
5. Pendant le combat, le camp qui reste seul vivant prend le contrôle du Nid.
6. Pendant la contestation ou en l'absence de détenteur, le compteur de contrôle est mis en pause
   sans être remis à zéro.
7. Le contrôle cumulé de **300 secondes** fait gagner la partie.
8. Si les **900 secondes** de match sont écoulées, le dernier détenteur du Nid est départagé ;
   si le Nid est neutre, les points de l'armée départagent.
9. Le mode démo accélère les minuteurs ×10, sans modifier les règles officielles.

### Carte principale 3D

1. Ouvrir la carte depuis le menu.
2. Glisser avec un doigt pour déplacer la carte dans le sens du geste.
3. Pincer ou écarter deux doigts pour zoomer, sans rotation ni changement de vue.
4. Utiliser les boutons tactiles pour alterner jour/nuit et masquer/afficher l'herbe.
5. Explorer le terrain, les arbres, l'étang, le Nid et les escouades bleues/rouges dans une vue fixe.

## 5. Fichiers de référence

- `index.html` : menu des jeux et de la carte.
- `match3.html`, `mahjong.html`, `mob-control.html` : jeux autonomes.
- `mob-control-core.js` : moteur et règles de Mob Control.
- `carte-3d.html` et `carte-3d.js` : carte principale 3D interactive.
- `vendor/three/` : bibliothèque Three.js locale utilisée par la carte.
- `RÈGLES.md` : fiche locale des règles.

### État de ces fichiers dans ce dépôt (au 29/12/2026)

- `index.html` + `css/styles.css` + `js/` (`match3.js`, `mahjong.js`, `shop.js`, `hero3d.js`,
  `carte3d.js`) : menu, Match-3, Mahjong, boutique et carte principale 3D intégrés dans la même page.
- `vendor/three.min.js` : bibliothèque Three.js locale embarquée (fonctionne hors ligne).
- Pages autonomes et `mob-control-core.js` : à créer lors de l'étape Mob Control.
  Les fichiers autonomes `carte-3d.html/.js` de référence sont remplacés par l'écran intégré
  `js/carte3d.js`, qui applique les mêmes règles (section 2) et fonctionne hors ligne.
