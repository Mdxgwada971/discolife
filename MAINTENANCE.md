# Maintenance automatique Discolife (tickets du salon 🐛・bugs-et-idées)

1. Lire les tickets et les erreurs JS des joueurs : `https://discolife.warren-molongo.workers.dev/api/bugs`
   (`tickets[]` avec `answered:false` = à traiter ; `clientErrors[]` = erreurs JavaScript remontées par les clients).
1 bis. **Priorité** : traiter d'abord les tickets d'Eleazar / Tiwizi (co-admin de Warren), avant tous les autres.
2. Pour chaque bug : trouver la cause dans le code (`src/*.js` côté serveur ; côté client tout est dans `public/index.html`,
   à modifier directement : `client_app.js` n'est pas dans le dépôt), corriger, tester localement
   (`npm install` puis `npx wrangler dev --port 8799 --var DEV:1`, Playwright avec `#t=dev:<id>:<nom>` et `window.__dl`, ou petits tests node).
3. Ajouter la réponse dans `src/bug-replies.json` : `{ "id": <n° ticket>, "status": "corrigé"|"ajouté"|"en cours"|"info"|"refusé", "text": "<réponse courte en français, tutoiement>" }`.
   Le bot la poste en réponse au message du membre après le déploiement (5 max par minute).
4. Idées : ajouter seulement si c'est simple et sans risque, sinon status "info" pour dire que c'est noté pour plus tard.
   Jamais de monétisation. Ne jamais toucher aux secrets (BOT_TOKEN, HENRIK_KEY…). Le combo secret de la Sportive GT reste secret.
5. Commit + push sur main (déploiement automatique Cloudflare), vérifier `gh api repos/Mdxgwada971/discolife/commits/<sha>/check-runs`.

## Ville 3D (salon 🌴 ville)
- Monde ouvert 3D dans `public/ville3d.js` (module chargé à la demande), moteur `public/vendor/three.module.min.js` (Three.js r170, ne pas modifier).
- Logique serveur dans `src/ville.js` (métiers, services sur place, livraisons, braquages en direct, PNJ). Les lieux `SPOTS`, `HEIST`, `HOUSES` doivent rester identiques dans les deux fichiers.
- Test local : `window.__v3d._dbg()` (setPos, setHour, setYaw, setD) ; Playwright avec `--use-angle=swiftshader --enable-unsafe-swiftshader` pour le WebGL.
- Économie de la ville (pièces Discolife, les mêmes partout) : tenues (Mode Caraïbes), terrains à bâtir et 10 niveaux de maison (HLEVELS), stands (revenus quand le propriétaire est en ville, plafond par jour), véhicules (trottinette, scooter, moto + voiture du garage, essence), projets collectifs financés par dons (PROJ). Résumé visible dans /profil (section « En ville »).
- `devcoins` (100 000 pièces) ne marche qu'en local avec `--var DEV:1` : ne jamais ajouter DEV dans wrangler.toml.
- Modèles 3D Blender : `tools/blender/build_models.py` fabrique `public/models/human.glb`, `palm.glb`, `car.glb` (chargés par ville3d.js via `public/vendor/addons/GLTFLoader.js`). Relancer : `pip install bpy==5.3.1` puis `python tools/blender/build_models.py`, ou dans Blender : onglet Scripting > Ouvrir > Exécuter. Les noms de matériaux (skin, shirt, pants, hair, paint…) sont recolorés par le jeu : ne pas les renommer.

## Ville : maire, villas, circuit (décembre 2026)
- **Maire** (`src/ville.js`, `mairie()`) : influence ⭐ gagnée par les services de maire (+12, +6 si bonne réponse) et la présence en ville (+1 / 5 min, 24 max par jour) ; −25 % par jour sans jouer. Rangs à 100 et 250 ⭐ gagnés pendant le mandat. Pouvoirs : équipements de plage, événements de 15 min (feu d'artifice, carnaval, happy hour, concert), budget (impôt chantier 0/5/10 %, salaires +5/+10 % pendant 24 h), décors. Plage et décors restent après le mandat. Action DEV seulement : `devinf` (+300 ⭐).
- **Villas** (niveau ≥ 6, terrains en ville) : parking des invités (2 places). Pendant une fête : voitures des invités garées, 30 invités max, +25 🪙 par invité et +15 🪙 pour l'hôte.
- **Circuit des Alizés** : île au nord, reliée par une digue (x = 0). Tours chronométrés côté client (3 points de passage), vérifiés côté serveur (`case 'lap'`, tour ≥ 10 s, véhicule possédé, joueur sur l'île). Top 10 dans `world.ville.circuit`. Récompenses : +20 🪙 au premier tour du jour, +10 🪙 par record perso battu, +100 🪙 pour un record du circuit.
- Warren a validé que ce circuit dans la ville est une exception à la règle « la course reste en ligne droite simple, sans nitro ni circuit » : cette règle vaut toujours pour la course Discolife existante (ne pas y toucher, pas de nitro).

## Économie (rééquilibrage de décembre 2026) : objectif ≈ 500 🪙/h en jouant normalement, même seul
- Revenu « appli ouverte » : 1 🪙 / 30 s + 1 si actif, +15 toutes les 10 min (≈ 330 🪙/h quand on joue). Jouer à la ville compte comme une activité (`vMark` dans src/ville.js).
- Mini-jeux : 15 parties payées par jeu et par jour (`mgPay`, Grand Prix, test de clic) ; duels 10/jour (inchangé).
- Coffres vocaux : le temps de vocal n'est plus compté deux fois (live.js).
- Habitants de la ville : 12 conversations récompensées par jour.
- Essence : plein à 20 🪙 (0,2 🪙 par %), réservoirs ≈ 6 fois plus grands : rouler coûte ≈ 15 à 70 🪙/h selon la voiture.
- Stands : 4 / 6 / 8 🪙 par minute, plafonds 200 / 300 / 400 🪙 par jour.

## Carte : île longue (décembre 2026)
- Plan partagé serveur/client : `public/ville_map.js` (forme de l'île `ISLANDS.ile`, `VOLCAN`, `TOUR_VOLCAN`, routes `CURVES`, terrains `LOTS`, `CIRCUIT_OFF`, `onLand`).
- Une grande île longue ouest-est (façon Basse-Terre) : à l'ouest le gros volcan La Soufrière et la route du Tour du Volcan ; le quartier des Flamboyants (rues qui tournent : route des Flamboyants, rue des Flamboyants, boulevard du Lagon + lagon et récif au sud) ; le centre-ville historique en petit quadrillage (x, z entre -80 et 80) avec la darse du port ; le circuit sur la pointe est.
- Circuit : dessiné autour de son origine historique puis décalé de `CIRCUIT_OFF` (client et serveur : points de passage et zone de départ).
- Terrains : gardent leur numéro (maisons enregistrées par numéro). 0-5 rue des Flamboyants (1500), 6-13 boulevard du Lagon côté lagon (3000), 14-19 plage des Raisins-Clairs au pied du volcan (4500). Générés le long des rues, tournés vers la route.
- Le volcan se gravit à pied (relief pris en compte par `groundY`, plus de collision) ; sentier en lacets jusqu'au sommet ; serveur : `vClimb` donne +20 🪙 une fois par jour au sommet si le joueur a été vu au pied du volcan entre 40 s et 30 min avant (anti-téléportation).
- Routes : un seul réseau (`ROADNET`) avec carrefours détectés automatiquement (bitume, passages piétons en ville, cédez-le-passage), marquages blancs. Le GPS (carte M : clic = destination) calcule l'itinéraire par les routes (Dijkstra) et le trace en violet sur la mini-carte.
- Maisons : `tools/blender/houses.py` → `public/models/houses.glb` (ti-case, bungalow, cabane et bungalow de plage, case créole, case à galerie, maison à étage, villas). Le jeu teinte les matériaux nommés `wall`, `roof`, `shut` (et `conc` si mur choisi). Maisons des voisins le long des rues sur PC, regroupées par zones de 80 m.
- Radio de voiture (touche R) : musique générée (zouk lent, biguine), pas de fichier ni de droits.
- Cohérence « vraie vie » (se renseigner avant de créer) : sentier de la Soufrière d'après la fiche du Parc national (Bains Jaunes 950 m, Pas du Roy pavé, Ravine à Vache, Savane à Mulets 1142 m, Grande Faille, abri, La Découverte 1467 m), balisage PR jaune FFRandonnée, poteaux à lames jaune d'or avec temps de marche réels, panneau de départ, balises de secours « SOU 01… », barrières « gaz toxiques ». Routes : panneaux de direction en flèche (blanc local, marron touristique), confirmation après carrefour, EB10/EB20 « LES ALIZÉS », cédez-le-passage AB3a sur les routes secondaires, priorité à droite dans le quadrillage (pas de panneau), plaques de rue bleues. Quartiers : clôtures, boîtes aux lettres, poubelles, citernes, voitures garées, bananeraie.

## Personnages réalistes (décembre 2026)
- `tools/blender/human2.py` remplace le personnage « chibi » : vraies proportions (~1,78 m, tête ~24 cm), corps habillé par le modificateur Skin (cuisses, genoux, mollets, hanches, buste, épaules, bras), tête sculptée (mâchoire, menton, yeux blanc + iris, paupières, nez, lèvres, oreilles), baskets. Mêmes noms d'objets/matériaux que l'ancien modèle (LegL, LegR, Torso, ArmL, ArmR, Head, Hair_*, Beard_* ; skin, shirt, pants…) : le jeu l'anime et le recolore sans changement. Les coiffures de l'ancien modèle sont remises à l'échelle.
- Dans `human()` du client, les accessoires (casquette, chapeaux, lunettes, chaîne) sont remis à l'échelle de la vraie tête ; la nage descend de 1,40 m au lieu de 1,62 m.
- Textures : `tools/textures/gen_textures.py` (bitume, dalles, herbe, roche, sable + normal maps) → `public/tex/`.

## Réalisme et PC d'abord (décembre 2026)
- Le jeu vise d'abord le PC : modèles détaillés `human_hd.glb` et `trees_hd.glb` (versions allégées `human.glb` / `trees.glb` pour les téléphones, choisies au chargement), ombres 4096 px, résolution native jusqu'à ×2, végétation bien plus dense.
- Arbres : `tools/blender/trees.py` (manguier, flamboyant, arbre à pain, buissons) ; instanciés par zones de 60 m pour que seules les zones à l'écran soient dessinées.
- Ciel en dégradé + reflets (PMREM), mer en matériau physique, écume animée le long des côtes (shader `SWASH`), herbe avec variation dans le shader (`macroVary`).
- La corniche ne passe plus par le port (à l'est on reprend la rue x = 80) ; la route de la Pointe part de la rue z = 40.

## Niveaux de ville (30/12/2026, demandé par Warren)
- L'île démarre en **village** (niveau 1 : mairie, ponton, Ti Kafé, marché, chemins de terre) et grandit jusqu'au niveau 8 (`CITY` dans `src/ville.js`).
- Barre commune `world.ville.city` : 1 🪙 donnée = 1 point jusqu'à 1000 🪙/jour/joueur puis ×0,25 jusqu'à 3000 (`cityDonate`, aussi depuis Discord et le tableau de bord), services/livraisons +5, tour de circuit +2, course +5, sommet du volcan +10, fêtes du maire (défilé du carnaval, feu d'artifice, concert) +10 ; activités plafonnées à 150 points par joueur et par jour. L'impôt du maire et ce qu'il dépense en influence (×4) comptent aussi ; au plus un niveau toutes les 20 h.
- Déblocages : `UNLOCK` (métiers, véhicules, stands, boutiques, circuit, braquages) ; maisons (Warren, 30/12) : tous les terrains dès le niveau 1, maisons de plage limitées (`BEACH_MAX` : 2 au niveau 1 → 6 au niveau 7), boulevard du Lagon aussi (`PREM_MAX` : 3 → 8), étape max (`houseCap`) : plage = niveau + 2, boulevard du Lagon = niveau + 4, rue des Flamboyants sans limite. Les projets (statue, kiosque, roue, piscine, feu) se construisent avec les niveaux (`PROJ_LV`).
- Client (`public/ville3d.js`) : chaque morceau du décor retient son niveau (`LV = n;` avant chaque zone, groupes `LVG` / maillages `LVM`, `applyCity(n)`), routes en terre au niveau 1 puis bitume, circulation à partir du niveau 4. Pour ajouter un bâtiment : le placer après le bon `LV = n;`.
- Nouveau départ (`cityReset1`, une seule fois) : sauvegarde dans le stockage (`bk1:ville`, `bk1:p:<id>`), remboursement de tout ce qui avait été dépensé en ville (terrains + travaux, véhicules sauf trottinette, stands + améliorations + caisse, dons aux projets), message de remboursement à l'entrée en ville.
- Maire : thèmes de 24 h (`M_THEMES`, fanions au-dessus des rues), défilé du carnaval qui fait le tour du centre (`PARADE`, même calcul serveur/client), feu d'artifice tiré de partout. Toujours payé en influence ⭐, jamais avec ses pièces.
- Tests locaux : actions DEV `devlvl` (n), `devreset`, `devev` (k), `devinf`, `devcoins`.
- Maire (suite) : annonce aux habitants (5 ⭐, toutes les 30 min), prime de la ville (+15 🪙 à chaque joueur en ville, payée par la ville, 50 ⭐, toutes les 6 h), grand chantier (activités ×2 pour la barre pendant 30 min, 60 ⭐, toutes les 6 h), +30 ⭐ d'inauguration à chaque niveau de ville.
- Annonce Discord @everyone de la mise à jour « la ville grandit » : `announceVille` (une seule fois, drapeau `annVille1`).

## Mise à jour avec maintenance (procédure demandée par Warren, 30/12/2026)
1. Dans `src/maint.js`, mettre `on: true`, puis commit + push : à la mise en ligne, tous les joueurs voient l'écran « maintenance » et le jeu ignore les actions.
2. Mettre `on: false`, changer `v` et écrire la liste `news` (phrases courtes, tutoiement), puis commit + push : le jeu rouvre et chaque joueur voit la fenêtre « ✨ Nouveautés » une fois.
- Âges de la ville : `AGES` (serveur) ; décor par âge avec `LV = -3` (visible avant le niveau 3), `LV = 35` (du niveau 3 au niveau 4), `LV = 5`… ; routes terre / pavés / bitume dans `applyCity`.
- 30/12/2026 : dédommagement unique de MD et Kuma (maison retirée, +50 000 🪙) : `cityComp1`, drapeau `city.comp1`.
- Modèles Blender (30/12/2026) : `tools/blender/village.py` → village.glb (case_commune, ajoupa, case, case2, tente, puits, poste_garde, torche, charrette), `port.py` → port.glb (entrepot, grue, conteneur, saintoise, capitainerie, ponton, bollard), `landmarks.py` → landmarks.glb (roue_base, roue_spin axe à 14,5 m, kiosque, statue, piscine, phare). Placés par `gModel()` (fusion dans le décor, matériaux `wall`/`paint`/`hull` teintables) ; repli sur l'ancien décor si un modèle manque.
- Bâtiments coloniaux (31/12/2026) : `tools/blender/town.py` → town.glb (banque, commissariat, hopital, epicerie, tikafe, mode, agence, garage, concession) ; `building({ model: ['town', …] })`, enseignes posées sur les panneaux des modèles, ancien décor gardé en secours (`TM()`).
- Cohérence (31/12/2026) : quotas de maisons visibles côté client (`lotBlock`), lieux de travail selon l'âge (`spotName` / `spotLbl`), braquage de la banque seulement à partir du niveau 5, scooter au niveau 4, ancienne « ville de La Maison » du tableau de bord branchée sur la 🌴 Ville (`cityLegacy`).
- Âge moderne (31/12/2026) : `tools/blender/modern.py` → modern.glb (*_m + mairie_m + hotel_or) ; `building()` pose la version coloniale de son niveau jusqu'au 4 (tag 25/35/45) et la moderne au 5 ; hôtel des Alizés au niveau 7 (-60, 98). Maisons des joueurs : cases du village pour les étapes 1-2 avant le niveau 3.
- Économie (audit 31/12/2026) : `cityDonate` (1:1 jusqu'à 1000 🪙/jour, puis ×0,25 jusqu'à 3000, ensuite refus ; XP des dons ≤ 20/jour), un niveau max toutes les 20 h (`LEVEL_GAP`), maire ×4, course payée si ≥ 2 arrivants, fêtes 4 payées/jour/invité et 100 🪙 max/hôte, concert 1 ⭐/spectateur, grand chantier compté avant la limite, Flamboyants étape ≤ niveau + 5, améliorations de stand 1500/2500.
- Événements éparpillés (31/12/2026) : concert du maire dans un lieu tiré au sort (`CONCERT_SPOTS`, la scène s'y déplace), événements surprises toutes les 10–20 min (`SPONT`, 8 min, +15 🪙 et +5 points sur place), repérés sur la carte, la mini-carte et par des colonnes lumineuses (orange : maire, verte : surprise).
- Correctif 31/12 : le passage de niveau plantait (ligne `const L` mise en commentaire) ; tests locaux : action DEV `devpts`.
- 31/12 (suite) : habitants habillés selon l'âge (`pedLook`/`pedRefresh`), noms des grandes maisons à l'âge colonial, modèles allégés pour téléphones (`tools/blender/lite.py` → *_lite.glb, chargés sur appareils tactiles), lieux de concert vérifiés (dégagés, hors routes), pas de récompense d'événement après un saut de position. Vérifier toujours avec `esbuild src/worker.js --bundle --platform=neutral --external:cloudflare:*` en plus de `node --check` (un commentaire `//` en milieu de ligne a déjà cassé le serveur).
- Équité des autres jeux (audit 31/12/2026) : paris du Grand Prix remboursés s'il y a moins de 2 pilotes, défis « bats mon temps » sans création de pièces (gagnant = mise, sinon mise rendue), 4 coffres vocaux/jour (`vocDay`/`vocN`), 15 lancers de pêche/jour, starboard : réaction de l'auteur ignorée et 3 récompenses/jour, victoires de « Devine la mélodie » annoncées seulement à 2 joueurs ou plus, ancienne annonce de novembre désactivée, anciennes `city()/cityAdd()` de minigames.js supprimées.
- Restent à décider (pas faits) : anti-triche plus strict du test de clic, quêtes validées au clic « rejoindre », prime d'invitation versée à l'arrivée (+100).
- Lagon (31/12/2026, Warren) : 4 terrains du boulevard du Lagon au bord de l'eau (`lagoon`, n° 5/7/9/11) à 4500 🪙, maisons de style plage (`buildBeach`), noms de bord de mer (`prices.hll`) mais travaux au prix normal ; ils restent dans le quota du boulevard (`PREM_MAX`).
