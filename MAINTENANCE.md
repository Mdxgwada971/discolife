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
