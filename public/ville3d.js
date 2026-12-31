// Discolife — 🌴 la Ville en 3D (monde ouvert multijoueur, low-poly, Three.js)
// Chargé à la demande depuis index.html : import('./ville3d.js').then(m => m.createVille(api))
// Plan de la ville en mètres : grille de rues tous les 40 m (x, z de -80 à 80), port à l'est, plage au sud.
// Les lieux (SPOTS, HEIST, HOUSES) doivent rester identiques à ceux de src/ville.js.
import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/addons/GLTFLoader.js';
import { mergeGeometries } from './vendor/addons/BufferGeometryUtils.js';
import { ISLANDS, BRIDGES, onLand, inPoly, LOTS, CURVES, VOLCAN, CIRCUIT_OFF, lotPrice } from './ville_map.js';

// modèles fabriqués avec Blender (tools/blender/build_models.py) ; si l'un manque, le jeu garde ses formes simples
async function loadModels() { const L = new GLTFLoader(), out = {}; const one = k => new Promise(res => { const t = setTimeout(() => res(null), 8000); L.load(`./models/${k}.glb`, g => { clearTimeout(t); res(g); }, undefined, () => { clearTimeout(t); res(null); }); });
  const PCQ = !(('ontouchstart' in window) || navigator.maxTouchPoints > 0); // PC d'abord : modèles détaillés ; téléphones : versions allégées
  const keys = ['human', 'palm', 'car', 'trees', 'houses', 'village', 'port', 'landmarks', 'town', 'modern', 'life', 'meteo', 'port_ages', 'eclairage', 'fetes', 'civique', 'loisirs', 'commerces', 'interieurs'], files ={ human: PCQ ? 'human_hd' : 'human', trees: PCQ ? 'trees_hd' : 'trees', ...(PCQ ? {} : { village: 'village_lite', port: 'port_lite', landmarks: 'landmarks_lite', town: 'town_lite', modern: 'modern_lite', life: 'life_lite', meteo: 'meteo_lite', port_ages: 'port_ages_lite', eclairage: 'eclairage_lite', fetes: 'fetes_lite', civique: 'civique_lite', loisirs: 'loisirs_lite', commerces: 'commerces_lite', interieurs: 'interieurs_lite' }) }; /* téléphones : modèles allégés (tools/blender/lite.py) */ const res = await Promise.all(keys.map(k => one(files[k] || k).then(g => g || (files[k] ? one(k) : null)))); keys.forEach((k, i) => out[k] = res[i]);
  // les véhicules se chargent ensuite en arrière-plan (la ville s'ouvre plus vite, surtout sur téléphone)
  out.vehReady = Promise.all(VKINDS.map(k => one('veh_' + k).then(g => { out['veh_' + k] = g; }))); return out; }
const VKINDS = ['trott', 'scoot', 'moto', 'citadine', 'berline', 'van', 'suv', 'pickup', 'sportive', 'supercar'];
const VEH_LV0 = { trott: 1, scoot: 4, moto: 4, citadine: 4, berline: 4, car: 4, van: 5, suv: 6, pickup: 6, sportive: 8, supercar: 8 }; /* copie de UNLOCK.veh (src/ville.js), remplacée par VS.city.unlock.veh dès que le serveur l'envoie */
let VEH_LV = VEH_LV0; const vehLv = k => VEH_LV[k] || 1; const vehAt = (n, L) => L.filter(k => vehLv(k) <= n); /* voitures du décor et de la circulation : seulement les modèles débloqués au niveau */

const SPOTS = { mairie: [-20, -16.5, '🏛️ Mairie'], commissariat: [28, -18.5, '👮 Commissariat'], hopital: [-20, 23.5, '🏥 Hôpital'], banque: [13, -18.5, '🏦 Banque'],
  epicerie: [-66, -19.5, '🛒 Épicerie'], garage: [13, -57.5, '🔧 Garage'], concession: [28, -57.5, '🚗 Concession'], ponton: [121, -20, '🎣 Ponton'],
  port: [54, -17.5, '📦 Entrepôt du port'], kafe: [-53, -19.5, '🍹 Ti Kafé'] };
const spotLbl = k => k === 'commissariat' && CLG() < 3 ? '👮 Poste de garde' : k === 'hopital' && CLG() < 6 ? '⛺ Tente médicale' : (SPOTS[k] || [0, 0, ''])[2]; let CLG = () => 1; /* lieux de travail selon l'âge */
const JOBSPOT = { maire: 'mairie', policier: 'commissariat', medecin: 'hopital', infirmier: 'hopital', banquier: 'banque', epicier: 'epicerie', mecanicien: 'garage',
  pecheur: 'ponton', docker: 'port', serveur: 'kafe', vendeur: 'concession' };
const HEIST = { banque: [13, -31.5, 'la banque'], epicerie: [-66, -30.5, 'l\'épicerie'] };
const ANNONCES = [-60, -11];
const RES = [[0, 0, 'rue des Flamboyants'], [3, 0, 'chemin du Morne'], [0, 2, 'rue des Cannes'], [0, 3, 'allée des Manguiers'], [1, 3, 'rue de l\'École'], [2, 3, 'rue du Lagon'], [3, 3, 'boulevard de la Plage']];
const WEAR = { shirt: [['T-shirt rouge', '#e53945', 60], ['T-shirt bleu', '#3b7bff', 60], ['T-shirt jaune', '#ffd84a', 60], ['T-shirt vert', '#3bd16f', 60], ['T-shirt rose', '#ff5c8a', 60], ['T-shirt blanc', '#f4f4f4', 60], ['T-shirt noir', '#2a2a2a', 80], ['Chemise madras', 'madras', 250], ['Maillot de foot', 'foot', 150]],
  hat: [['Casquette', 'cap', 80], ['Chapeau de paille', 'straw', 120], ['Bob', 'bob', 100], ['Couronne dorée', 'crown', 1500]], glasses: [['Lunettes de soleil', 'sun', 90], ['Lunettes star', 'star', 300]], chain: [['Chaîne en or', 'gold', 600]] };
const LOOKP = { skin: ['#f1c27d', '#e0ac69', '#c58c5c', '#a86a40', '#8a5a3a', '#6b3e23', '#5a3420', '#3d2314'], hc: ['#1b1410', '#3a2414', '#5a3a1a', '#8a5a2b', '#d9a441', '#e8e2d4', '#c0392b', '#3b7bff'],
  hair: [['court', 'Court'], ['afro', 'Afro'], ['locks', 'Locks'], ['nattes', 'Nattes collées'], ['tresses', 'Tresses longues'], ['chignon', 'Chignon'], ['rase', 'Rasé']], beard: [['', 'Aucune'], ['barbe', 'Barbe'], ['bouc', 'Bouc']],
  pants: ['#2b3a67', '#3b3b3b', '#6b4a2b', '#1f4f3f', '#c9b8a0', '#f4f4f4', '#7a1f2b', '#4a6fa5'], shoes: ['#f2f2f2', '#1b1b1b', '#e53945', '#3b7bff', '#ffd84a', '#3bd16f'] };
const VSPEC = { trott: { e: '🛴', n: 'Trottinette', max: 8, acc: 6, r: .5, fuel: 0 }, scoot: { e: '🛵', n: 'Scooter', max: 12.5, acc: 7, r: .6, fuel: 700 }, moto: { e: '🏍️', n: 'Moto', max: 19, acc: 11, r: .6, fuel: 500 },
  citadine: { e: '🚗', n: 'Citadine', max: 15, acc: 8, r: 1.15, fuel: 600 }, berline: { e: '🚘', n: 'Berline', max: 17, acc: 9, r: 1.25, fuel: 550 }, van: { e: '🚐', n: 'Van', max: 14, acc: 7, r: 1.3, fuel: 450 },
  suv: { e: '🚙', n: 'SUV', max: 16, acc: 9, r: 1.3, fuel: 450 }, pickup: { e: '🛻', n: 'Pick-up', max: 16, acc: 9, r: 1.3, fuel: 420 }, sportive: { e: '🏎️', n: 'Sportive', max: 25, acc: 15, r: 1.25, fuel: 350 }, supercar: { e: '🚀', n: 'Supercar', max: 30, acc: 19, r: 1.3, fuel: 300 }, car: { e: '🚗', n: 'Ma voiture Discolife', max: 17, acc: 9, r: 1.25, fuel: 550 } };
const SHELLS = [[-80, 100], [-55, 103], [-30, 98], [-8, 104], [15, 101], [35, 105], [58, 99], [82, 103], [-101, 60], [-104, 20], [-100, -30], [102, 60], [104, 30], [-60, -101], [30, -103]];
const VCOL = ['#e53945', '#3b7bff', '#ffffff', '#1b1b2e', '#3bd16f', '#ffd84a', '#ff8a3d', '#ff5c8a', '#b07cff', '#9aa0aa', '#2bb5b0', '#7a4a1c'];
const DISCO2GLB = m => ({ citadine: 'citadine', berline: 'berline', van: 'van', suv: 'suv', offroad: 'suv', pickup: 'pickup' }[m] || (/sport|super|hyper|muscle|jdm|rallye|cabriolet/.test(m || '') ? 'sportive' : 'berline'));
const WSLOT = { shirt: '👕 Hauts', hat: '🧢 Chapeaux', glasses: '🕶️ Lunettes', chain: '📿 Bijoux' };
const SHOPS = { mode: [-28, -46.5, '👕 Mode Caraïbes'], agence: [-13, -46.5, '🏠 Agence immobilière'], station: [-20, -71, '⛽ Station-service'] };
const STANDS = [['accras', '🥟', 'Stand d\'accras', -68, -7.6], ['canne', '🥤', 'Jus de canne', -61, -7.6], ['bokit', '🥪', 'Bokits', -54, -7.6], ['coco', '🍨', 'Glaces coco', -62, 90], ['sorbet', '🍧', 'Sorbets', -42, 90], ['poisson', '🐟', 'Poisson grillé', -22, 90]];
const HCOL = ['#ffe1a8', '#b8e6ff', '#ffc2d1', '#c9f2c2', '#fff3b0', '#e3d0ff', '#ffd6a5', '#ffffff'];
const PROJ_AT = { statue: [-28.5, -13], feu: [10, 104], kiosque: [27, 27], roue: [40, 97], piscine: [72, 96] };
const housePrice = lotPrice;
const JOBE = { maire: '🏛️', policier: '👮', medecin: '🩺', infirmier: '💉', banquier: '🏦', epicier: '🛒', mecanicien: '🔧', pecheur: '🎣', docker: '📦', serveur: '🍹', vendeur: '🚗', casseur: '🦹' };
const JOBN = { maire: 'Maire', policier: 'Policier', medecin: 'Médecin', infirmier: 'Infirmier', banquier: 'Banquier', epicier: 'Épicier', mecanicien: 'Mécanicien', pecheur: 'Pêcheur', docker: 'Docker-livreur', serveur: 'Serveur', vendeur: 'Vendeur de voitures', casseur: 'Casseur' };
const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const DAY_LEN = 2400; // une journée en ville = 40 min réelles, la même pour tout le monde
const GRID = [-80, -40, 0, 40, 80];

let seed = 12345; const R = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const hashStr = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export async function createVille(api) {
  const MODELS = await loadModels();
  let inside = null; const INT = { g: null, coll: [] }; const PIERS = []; const onPrivPier = (x, z) => PIERS.some(p => x > p[0] && x < p[2] && z > p[1] && z < p[3]);
  // ================================================================ DOM
  const root = document.createElement('div'); root.id = 'v3d';
  root.innerHTML = `<style>
#v3d{position:fixed;inset:0;z-index:9000;background:#7ec8e8;font-family:system-ui,'Segoe UI',sans-serif;color:#fff;user-select:none;-webkit-user-select:none;touch-action:none;overflow:hidden}
#v3d canvas{display:block;width:100%;height:100%}
#v3d .vh{position:absolute;pointer-events:none}#v3d .vh *{pointer-events:auto}
#v3d .vc{background:rgba(14,18,36,.78);border:1px solid #ffffff2a;border-radius:12px;padding:7px 12px;font-weight:800;font-size:14px;backdrop-filter:blur(6px)}
#v3d .vb{background:rgba(14,18,36,.82);border:1px solid #ffffff33;color:#fff;border-radius:12px;padding:8px 13px;font-weight:800;font-size:14px;cursor:pointer;font-family:inherit}
#v3d .vb.pri{background:linear-gradient(135deg,#7b6bff,#5865f2);border-color:#a99bff}#v3d .vb:disabled{opacity:.45}
#v3d #vTL{left:12px;top:12px;display:flex;gap:8px;flex-wrap:wrap;max-width:62vw}
#v3d #vTR{right:12px;top:12px;display:flex;gap:8px;align-items:center}
#v3d #vMis{left:50%;top:60px;transform:translateX(-50%);text-align:center;max-width:56vw}
#v3d #vMis .vc{display:inline-block;font-size:15px}
#v3d #vLights{position:absolute;left:50%;top:22%;transform:translateX(-50%);display:none;gap:10px;padding:12px 16px;border-radius:14px;background:rgba(15,15,25,.85);pointer-events:none;z-index:5;font:800 40px system-ui;color:#3bd16f}
#v3d #vLights i{display:inline-block;width:38px;height:38px;border-radius:50%;background:#333;border:3px solid #111}
#v3d #vLights i.on{background:#ff2b2b;box-shadow:0 0 18px #ff2b2b}
#v3d #vTuto{left:12px;top:60px;max-width:280px}#v3d #vTuto .vc{display:block;font-size:13px;line-height:1.35;border-color:#4fe3ff}#v3d #vEmo{left:50%;bottom:118px;transform:translateX(-50%);display:none;gap:6px}#v3d #vEmo .vb{font-size:22px;padding:6px 10px}
#v3d #vGoals{left:12px;top:60px;max-width:270px}#v3d #vGoals .vc{display:block;border-color:#c6ff3d;font-size:12px;line-height:1.35;padding:6px 10px}#v3d #vGoals.c .vc{display:inline-block}
#v3d #vGoals .gh{cursor:pointer;display:flex;justify-content:space-between;gap:10px}#v3d #vGoals .gr{display:flex;gap:5px;margin-top:3px;font-weight:700;align-items:flex-start}#v3d #vGoals .gr.ok{opacity:.6}#v3d #vGoals .gr.ok .gt{text-decoration:line-through}
#v3d #vGoals .gs{margin-left:auto;background:none;border:0;color:#c6ff3d;cursor:pointer;font-size:13px;padding:0 2px}#v3d #vGoals .ga{margin-top:5px;cursor:pointer;color:#dfe6ff}#v3d #vGoals .gb{height:5px;border-radius:3px;background:#ffffff25;margin-top:3px;overflow:hidden}#v3d #vGoals .gb i{display:block;height:100%;background:#c6ff3d}
#v3d #vNeeds{right:12px;top:60px;display:flex;gap:5px;align-items:center}#v3d #vNeeds .nd{width:34px;height:34px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 2px 8px #0005}#v3d #vNeeds .nd b{width:27px;height:27px;border-radius:50%;background:rgba(14,18,36,.88);display:flex;align-items:center;justify-content:center;font-size:14px}#v3d #vNeeds .ndm{font-size:12px;padding:5px 8px;cursor:pointer;white-space:nowrap}
#v3d #vMini{left:12px;bottom:12px;width:150px;height:150px;border-radius:50%;border:4px solid #0f1428;box-shadow:0 4px 18px #0006;cursor:pointer}
#v3d #vClock{left:50%;bottom:14px;transform:translateX(-50%)}#v3d #vClock .vc{font-size:16px;padding:8px 16px}
#v3d #vKeys{right:12px;bottom:12px;display:flex;flex-direction:column;gap:5px;align-items:flex-end;font-size:12px}
#v3d #vKeys div{background:rgba(14,18,36,.7);border-radius:8px;padding:3px 8px}#v3d kbd{background:#fff;color:#111;border-radius:5px;padding:1px 6px;font-weight:900;margin-right:5px;font-family:inherit}
#v3d #vPrompt{left:50%;bottom:70px;transform:translateX(-50%);display:none}#v3d #vPrompt .vc{font-size:17px;background:rgba(255,255,255,.95);color:#151530;border:0;box-shadow:0 4px 18px #0005}
#v3d #vDlg{left:50%;bottom:16px;transform:translateX(-50%);width:min(560px,94vw);display:none;background:rgba(250,248,240,.97);color:#1b1b2e;border-radius:16px;padding:14px 16px;box-shadow:0 8px 30px #0007}
#v3d #vDlg h4{margin:0 0 6px;font-size:13px;color:#5865f2;text-transform:uppercase;letter-spacing:.04em}#v3d #vDlg .t{font-size:16px;line-height:1.45;white-space:pre-line}
#v3d #vDlg .o{display:flex;flex-direction:column;gap:6px;margin-top:10px}#v3d #vDlg .o button{background:#1f2040;color:#fff;border:0;border-radius:10px;padding:10px;font-weight:800;font-size:15px;cursor:pointer;text-align:left;font-family:inherit}
#v3d #vDlg .o button b{display:inline-block;background:#ffd84a;color:#111;border-radius:5px;padding:0 6px;margin-right:8px}#v3d #vDlg .x{margin-top:8px;font-size:12px;color:#666}
#v3d .vpn{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(640px,94vw);max-height:84vh;overflow:auto;background:rgba(16,18,38,.96);border:1px solid #ffffff2a;border-radius:18px;padding:16px;display:none;box-shadow:0 10px 40px #0008}
#v3d .vpn h3{margin:0 0 8px}#v3d .vm{color:#b9bfdc;font-size:13px}
#v3d .vjbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:7px;margin-top:10px}
#v3d .vjb{background:#ffffff10;border:1px solid #ffffff22;border-radius:12px;padding:8px;text-align:center;cursor:pointer;color:#fff;font-family:inherit;font-size:12px}
#v3d .vjb b{display:block;font-size:14px}#v3d .vjb .e{font-size:28px}#v3d .vjb.mine{outline:2px solid #ffd84a}#v3d .vjb.full{opacity:.45}#v3d .vjb.hon{border-color:#3bd16f}
#v3d #vMap canvas{width:100%;height:auto;border-radius:12px}
#v3d #vChat{left:50%;bottom:120px;transform:translateX(-50%);display:none}#v3d #vChat input{width:min(420px,80vw);font-size:16px;padding:10px 12px;border-radius:12px;border:2px solid #5865f2;background:#0f1428;color:#fff}
#v3d #vJoy{left:22px;bottom:180px;width:130px;height:130px;border-radius:50%;background:#ffffff18;border:2px solid #ffffff40;display:none}
#v3d #vJoy i{position:absolute;left:40px;top:40px;width:50px;height:50px;border-radius:50%;background:#ffffffaa}
#v3d #vTouchB{right:16px;bottom:170px;display:none;flex-direction:column;gap:12px;align-items:flex-end}
#v3d #vTouchB button{width:68px;height:68px;border-radius:50%;font-size:24px;padding:0}
#v3d #vToast{left:50%;top:64px;transform:translateX(-50%);display:none}#v3d #vToast .vc{background:#ffd84a;color:#151530;font-size:15px}
#v3d #vLoad{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:10px;background:linear-gradient(#0b4a5e,#0d6f93);font-size:22px;font-weight:900}
@media (max-width:700px){#v3d #vKeys{display:none}#v3d #vMini{width:110px;height:110px;bottom:10px}#v3d #vTL{top:52px;max-width:calc(100vw - 24px);flex-wrap:nowrap}#v3d #vTR{gap:5px}#v3d #vTR .vb,#v3d #vTR .vc{padding:6px 9px;font-size:13px}#v3d #vMis{top:152px;width:92vw;max-width:92vw}#v3d #vTuto{top:96px;max-width:calc(100vw - 150px)}#v3d #vGoals{top:auto;bottom:320px;left:10px;max-width:calc(100vw - 110px);max-height:calc(100vh - 500px);overflow:auto}#v3d #vMis .vc{font-size:13px}#v3d #vClock{bottom:auto;top:96px;left:auto;right:12px;transform:none}#v3d #vClock .vc{font-size:13px}#v3d #vJob{font-size:12px;padding:6px 8px}#v3d #vNeeds{top:auto;right:10px;bottom:12px}}
@media (max-height:500px){#v3d #vGoals{top:auto;bottom:130px;left:8px;max-width:200px;max-height:calc(100vh - 190px);overflow:auto}#v3d #vGoals .vc{font-size:11px;padding:5px 8px}#v3d #vKeys{display:none}#v3d #vTouchB{right:10px;bottom:10px;flex-direction:row;align-items:center;gap:6px}#v3d #vTouchB button{width:48px;height:48px;font-size:19px}#v3d #vJoy{left:108px;bottom:12px;width:110px;height:110px}#v3d #vJoy i{left:28px;top:28px;width:50px;height:50px}#v3d #vMini{width:88px;height:88px;bottom:8px;left:8px}#v3d #vEmo{bottom:70px}#v3d #vClock{bottom:auto;top:52px;left:auto;right:12px;transform:none}#v3d #vMis{left:290px;right:12px;top:80px;transform:none;width:auto;max-width:none}#v3d #vTL{top:12px;flex-wrap:wrap}#v3d #vTuto{top:60px}#v3d #vClock{top:52px}#v3d #vNeeds{top:auto;right:auto;left:232px;bottom:12px}#v3d #vNeeds .nd{width:30px;height:30px}#v3d #vNeeds .nd b{width:24px;height:24px;font-size:12px}}
</style>
<div id="vLoad">🌴 Chargement de la ville…<div class="vm" id="vLoadT"></div></div>
<div class="vh" id="vTL"><button class="vb" id="vQuit">✕ Quitter</button><span class="vc" id="vJob"></span><span class="vc" id="vCity" style="cursor:pointer"></span></div>
<div class="vh" id="vTR"><span class="vc" id="vCoins">🪙 0</span><button class="vb" id="vSetB">⚙️</button><button class="vb" id="vSndB">🔊</button><button class="vb" id="vLookB">🧍</button><button class="vb" id="vBoardB">📋 Métiers</button><button class="vb" id="vFeedB" style="position:relative" title="Le fil de l'île">📢<i id="vFeedDot" style="display:none;position:absolute;top:2px;right:2px;width:9px;height:9px;border-radius:50%;background:#ff3b4f"></i></button><button class="vb" id="vMapB">🗺️</button></div>
<div class="vh" id="vMis"></div><div id="vLights"></div><div class="vh" id="vTuto"></div><div class="vh" id="vGoals"></div><div class="vh" id="vNeeds"></div><div class="vh" id="vEmo"></div>
<div class="vh" id="vToast"><span class="vc"></span></div>
<canvas class="vh" id="vMini" width="300" height="300"></canvas>
<div class="vh" id="vClock"><span class="vc" id="vClockT"></span></div>
<div class="vh" id="vKeys"><div><kbd>ZQSD</kbd>Marcher</div><div><kbd>Maj</kbd>Courir</div><div><kbd>E</kbd>Agir / parler</div><div><kbd>F</kbd>Monter / descendre (véhicule)</div><div><kbd>Espace</kbd>Frein à main (drift)</div><div><kbd>R</kbd>Radio (en voiture)</div><div><kbd>1</kbd>…<kbd>5</kbd>Émotes</div><div><kbd>M</kbd>Carte + GPS</div><div>🏊 Va dans le lagon pour nager</div><div><kbd>Entrée</kbd>Parler aux joueurs</div><div><kbd>Clic + glisser</kbd>Tourner la vue</div></div>
<div class="vh" id="vPrompt"><span class="vc"></span></div>
<div class="vh" id="vDlg"></div>
<div class="vh" id="vChat"><input id="vChatIn" maxlength="90" placeholder="Dis quelque chose aux joueurs autour…" autocomplete="off"></div>
<div class="vh" id="vJoy"><i></i></div>
<div class="vh" id="vTouchB"><button class="vb" id="vRunB">🏃</button><button class="vb pri" id="vActB">✋</button><button class="vb" id="vHbB" style="display:none">🅿️</button><button class="vb" id="vEmoB">😀</button><button class="vb" id="vRideB">🛵</button><button class="vb" id="vSayB">💬</button></div>
<div class="vpn vh" id="vBoard"></div>
<div class="vpn vh" id="vMap"></div>`;
  const $ = s => root.querySelector(s);
  const TOUCH = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

  // ================================================================ rendu
  let QUAL = 'auto'; try { QUAL = localStorage.getItem('v3dQ') || 'auto'; } catch { } const LOWDEV = TOUCH || (navigator.hardwareConcurrency || 8) <= 4; let LOW = QUAL === 'bas' || (QUAL === 'auto' && LOWDEV);
  const renderer = new THREE.WebGLRenderer({ antialias: !TOUCH, powerPreference: 'high-performance' });
  const PC = !TOUCH; renderer.setPixelRatio(LOW ? 1 : Math.min(window.devicePixelRatio || 1, PC ? 2 : 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = !LOW; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  root.insertBefore(renderer.domElement, root.firstChild);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#8fd3f2'); scene.fog = new THREE.Fog('#bfe3f2', 140, 420);
  // 🌤️ ciel en dégradé (zénith → horizon) avec soleil et halo ; sert aussi de reflet (environnement) aux matériaux brillants
  const SKYU = { top: { value: new THREE.Color('#2f7fd6') }, hor: { value: new THREE.Color('#bfe3f2') }, sunDir: { value: new THREE.Vector3(.3, .6, .4).normalize() }, sunCol: { value: new THREE.Color('#fff2d0') }, sunK: { value: 1 } };
  const skyMat = new THREE.ShaderMaterial({ uniforms: SKYU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }',
    fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunK; varying vec3 vD; void main(){ float h = max(vD.y, 0.); vec3 c = mix(hor, top, pow(h, .55)); if (vD.y < 0.) c = hor * .92; float s = max(dot(normalize(vD), sunDir), 0.); c += sunCol * (pow(s, 900.) * 3. + pow(s, 12.) * .25) * sunK; gl_FragColor = vec4(c, 1.); }' });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), skyMat); skyDome.frustumCulled = false; skyDome.renderOrder = -1; scene.add(skyDome);
  const pmrem = new THREE.PMREMGenerator(renderer); const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 12), skyMat)); let envRT = null, envKey = '';
  function updateEnv() { if (LOW && envRT) return; /* 📱 téléphone : une seule génération du reflet de ciel */ const q = c => Math.round(c.r * 24) + ',' + Math.round(c.g * 24) + ',' + Math.round(c.b * 24), k = q(SKYU.top.value) + '|' + q(SKYU.hor.value); if (k === envKey) return; /* clé quantifiée : pas de nouveau PMREM pour une variation de couleur invisible */ envKey = k; const old = envRT; envRT = pmrem.fromScene(envScene, 0, .1, 100); scene.environment = envRT.texture; if (old) old.dispose(); }
  /* couleurs du ciel, de la lumière et des nuages précalculées une fois (la boucle d'image ne fait que copy / lerp) */
  const SKC = { night: new THREE.Color('#0c1430'), day: new THREE.Color('#8fd3f2'), grey: new THREE.Color('#8a9aa8'), dusk: new THREE.Color('#ffb07a'), topN: new THREE.Color('#06102a'), topD: new THREE.Color('#2f7fd6'), topG: new THREE.Color('#68788a'), topK: new THREE.Color('#4a5aa0'),
    white: new THREE.Color('#ffffff'), sunK: new THREE.Color('#ffb070'), sunD: new THREE.Color('#fff2d0'), sunL: new THREE.Color('#fff3dc'), hemD: new THREE.Color('#dff3ff'), hemN: new THREE.Color('#8fa8ff'), gndK: new THREE.Color('#8a6a4a'), gndD: new THREE.Color('#5a7a4a'), glowN: new THREE.Color('#ffd27a'), rain: new THREE.Color('#cfe3ff'),
    sky: new THREE.Color(), top: new THREE.Color(), hor: new THREE.Color(), t1: new THREE.Color() };
  // nuages : amas de boules douces, très haut, qui dérivent lentement
  const CLOUDS = new THREE.Group(); scene.add(CLOUDS); { const cm = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: .92, fog: false }); CLOUDS.userData.m = cm; for (let k = 0; k < 18; k++) { const c = new THREE.Group(), n = 4 + (k % 4); for (let q = 0; q < n; q++) { const b = new THREE.Mesh(new THREE.SphereGeometry(6 + (q * 7 + k) % 6, 10, 8), cm); b.position.set(q * 7 - n * 3.5, (q % 2) * 2.5, ((q * 13 + k) % 7) - 3); b.scale.y = .55; c.add(b); } const a = k / 18 * 6.28; c.position.set(Math.cos(a) * (220 + (k % 3) * 60), 85 + (k % 5) * 8, Math.sin(a) * (220 + (k % 3) * 60)); CLOUDS.add(c); } }
  const camera = new THREE.PerspectiveCamera(42, 1, .5, 600);
  // 🎬 post-traitement (PC) : occlusion ambiante (GTAO, ombres de contact dans les coins), halo des lumières (bloom), étalonnage couleur + vignettage
  let PP = null;
  if (!TOUCH) try { const [{ EffectComposer }, { RenderPass }, { GTAOPass }, { UnrealBloomPass }, { OutputPass }, { ShaderPass }] = await Promise.all(['EffectComposer', 'RenderPass', 'GTAOPass', 'UnrealBloomPass', 'OutputPass', 'ShaderPass'].map(n => import(`./vendor/addons/pp/${n}.js`)));
    const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 }); const composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    const gtao = new GTAOPass(scene, camera, 2, 2); gtao.blendIntensity = .85; gtao.updateGtaoMaterial({ radius: 1.4, distanceExponent: 1.6, thickness: 2, scale: 1, samples: 12, distanceFallOff: 1 }); gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 }); composer.addPass(gtao);
    const bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), .22, .45, .92); composer.addPass(bloom);
    const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, sat: { value: 1.08 }, warm: { value: .03 }, vig: { value: .28 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: 'uniform sampler2D tDiffuse; uniform float sat; uniform float warm; uniform float vig; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(.2126,.7152,.0722)); c.rgb = mix(vec3(l), c.rgb, sat); c.r += warm * l; c.b -= warm * .6 * l; float d = distance(vUv, vec2(.5)); c.rgb *= 1. - vig * smoothstep(.35, .85, d); gl_FragColor = c; }' });
    composer.addPass(grade); composer.addPass(new OutputPass());
    PP = { composer, gtao, bloom }; } catch (e) { console.log('post-traitement indisponible', e); PP = null; }
  const hemi = new THREE.HemisphereLight('#dff3ff', '#5a7a4a', 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3dc', 2.2); sun.castShadow = !LOW; sun.shadow.mapSize.set(PC ? 4096 : 2048, PC ? 4096 : 2048); sun.shadow.normalBias = .04;
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 }); sun.shadow.bias = -0.0008; scene.add(sun, sun.target);

  const matCache = {}; const mat = c => matCache[c] || (matCache[c] = new THREE.MeshLambertMaterial({ color: c }));
  const PAINTM = {}; /* peinture des véhicules GLB (glbVeh) : un matériau par couleur, partagé (pas de nouveau matériau à chaque montée en selle ou joueur qui passe) */
  const hmatCache = {}; const hmat = c => hmatCache[c] || (hmatCache[c] = new THREE.MeshStandardMaterial({ color: c, roughness: .45, metalness: .05 })); // cheveux avec un léger reflet
  // ================================================================ décor fusionné (un seul gros maillage = rapide, même sur téléphone)
  const RESERVE = [[-69, 91, -51, 105]]; /* emplacements réservés (hôtel de l'âge d'or) : pas d'arbre dessus */
  const PARTS = { op: [], glow: [] }; const COLL = []; const MAPR = []; const LABELS = []; const PARASOL = { o: [], c: [], m: [] }; /* ⛱️ parasols ouverts / fermés (maillages à part, basculés selon la météo) */
  // 🏗️ niveaux de ville : chaque morceau du décor retient le niveau à partir duquel il apparaît (LV) ; négatif = visible seulement AVANT ce niveau
  let LV = 1, CL = 1; const LVG = {}, LVM = []; CLG = () => CL;
  const TM = name => !!((MODELS.town && MODELS.town.scene.getObjectByName(name)) || (MODELS.modern && MODELS.modern.scene.getObjectByName(name + '_m'))); /* bâtiments de l'âge colonial modélisés (tools/blender/town.py) */
  const SIGN_COL = { banque: [0, -4.79, 4.15], commissariat: [0, -5.09, 7.1], epicerie: [0, -3.79, 3.8], tikafe: [0, -3.79, 3.55], mode: [0, -3.79, 4.1], agence: [0, -3.79, 2.4], garage: [0, -5.11, 6.7], concession: [0, -4.79, 4.45] };
  const SIGN_MOD = { banque: [0, -5.92, 8.2], commissariat: [0, -7.07, 3.12], hopital: [0, -6.64, 15], epicerie: [0, -3.98, 4.4], tikafe: [0, -3.94, 3.6], mode: [0, -4.44, 6.85], agence: [0, -4.74, 3.72], garage: [-1.92, -5.19, 5.55], concession: [0, -7.02, 5.4] }; /* centre des panneaux des modèles (repère Blender) */
  const SIGN_OR = { banque: [0, -6.26, 7.42], commissariat: [0, -5.26, 4.35], epicerie: [0, -4.19, 4.3], tikafe: [0, -4.77, 3.95], mode: [0, -4.31, 7.7], agence: [0, -4.24, 3.6], garage: [0, -5.3, 5.25], concession: [0, -5.34, 4.95], hopital: [0, -7.4, 11.4] }; /* âge d'or (tools/blender/commerces.py, *_or) */
  const CNODE = name => !!(MODELS.commerces && MODELS.commerces.scene.getObjectByName(name)); /* modèles de commerces.glb : cases, âge d'or, habitations coloniales */
  const lvOk = (t, n) => !t || t === 1 || (t >= 10 ? n >= Math.floor(t / 10) && n < t % 10 : t > 0 ? n >= t : n < -t); /* 35 = du niveau 3 au niveau 4 */
  for (const A of [COLL, MAPR, LABELS]) A.push = function (...e) { for (const x of e) if (x && typeof x === 'object') x.lv = LV; return Array.prototype.push.apply(this, e); };
  const _sceneAdd = scene.add; /* pendant la construction du décor, ce qui n'est pas du niveau 1 va dans un groupe par niveau */
  function installLvHook() { scene.add = function (...o) { if (LV === 1) return _sceneAdd.apply(this, o); let G = LVG[LV]; if (!G) { G = LVG[LV] = new THREE.Group(); G.userData.lv = LV; _sceneAdd.call(this, G); } G.add(...o); return this; }; }
  const UNIT = { box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), cyl: new THREE.CylinderGeometry(.5, .5, 1, 10).toNonIndexed(), cyl6: new THREE.CylinderGeometry(.5, .5, 1, 6).toNonIndexed(),
    cone4: new THREE.ConeGeometry(.7071, 1, 4).toNonIndexed().rotateY(Math.PI / 4), sph: new THREE.IcosahedronGeometry(.5, 0).toNonIndexed(), sph1: new THREE.IcosahedronGeometry(.5, 1).toNonIndexed() };
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();
  function lamb(x0, x1, y, z, col = '#ffffff', ax = 'x') { const n = Math.max(2, Math.round(Math.abs(x1 - x0) / .32)); for (let i = 0; i <= n; i++) { const t = x0 + (x1 - x0) * i / n; if (ax === 'x') add('op', UNIT.box, t, y, z, .2, .2, .04, col, 0, 0, Math.PI / 4); else add('op', UNIT.box, z, y, t, .04, .2, .2, col, 0, Math.PI / 4, 0); } box(ax === 'x' ? (x0 + x1) / 2 : z, y + .1, ax === 'x' ? z : (x0 + x1) / 2, ax === 'x' ? Math.abs(x1 - x0) : .05, .08, ax === 'x' ? .05 : Math.abs(x1 - x0), col); } // lambrequins : dentelle de bois des cases créoles
  function add(kind, geo, x, y, z, sx, sy, sz, col, ry = 0, rx = 0, rz = 0) {
    _q.setFromEuler(_e.set(rx, ry, rz, 'YZX')); _m.compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(sx, sy, sz));
    const g = geo.clone().applyMatrix4(_m); g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3); _c.set(col);
    const v = R() * .06 - .03; for (let i = 0; i < n; i++) { a[i * 3] = clamp(_c.r + v, 0, 1); a[i * 3 + 1] = clamp(_c.g + v, 0, 1); a[i * 3 + 2] = clamp(_c.b + v, 0, 1); }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.userData = { lv: LV }; /* objet neuf : clone() partage userData avec la forme d'origine */ PARTS[kind].push(g);
  }
  const box = (x, y, z, w, h, d, col, ry = 0) => add('op', UNIT.box, x, y + h / 2, z, w, h, d, col, ry);
  const glowBox = (x, y, z, w, h, d, col, ry = 0) => add('glow', UNIT.box, x, y + h / 2, z, w, h, d, col, ry);
  const cyl = (x, y, z, r, h, col, six) => add('op', six ? UNIT.cyl6 : UNIT.cyl, x, y + h / 2, z, r * 2, h, r * 2, col);
  const roof4 = (x, y, z, w, d, h, col) => add('op', UNIT.cone4, x, y + h / 2, z, w, h, d, col);
  const ball = (x, y, z, r, col, sy = 1) => add('op', UNIT.sph1, x, y, z, r * 2, r * 2 * sy, r * 2, col);
  function gable(x, y, z, w, d, h, col, ry = 0) { // toit à deux pans, faîtage selon x
    const g = new THREE.BufferGeometry(); const W = w / 2, D = d / 2;
    const v = [-W, 0, -D, W, 0, -D, W, h, 0, -W, 0, -D, W, h, 0, -W, h, 0, -W, 0, D, -W, h, 0, W, h, 0, -W, 0, D, W, h, 0, W, 0, D, -W, 0, -D, -W, h, 0, -W, 0, D, W, 0, -D, W, 0, D, W, h, 0];
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(v.length / 3 * 2).fill(0), 2));
    add('op', g, x, y, z, 1, 1, 1, col, ry);
  }
  let NOSOLID = false; const solid = (x, z, w, d) => NOSOLID || COLL.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
  const mapR = (x, z, w, d, col) => MAPR.push([x - w / 2, z - d / 2, w, d, col]);
  // panneau dessiné sur un canevas (forme libre, recto seul) : panneaux de randonnée, signalisation routière française
  function plate(draw, x, y, z, w, h, ry, res = 256) { const c = document.createElement('canvas'); c.width = res; c.height = Math.max(8, Math.round(res * h / w)); const g = c.getContext('2d'); draw(g, c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: .4 })); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; }
  function fitText(g, txt, maxW, size, weight = 800) { let fs = Math.max(6, size); g.font = `${weight} ${fs}px system-ui,sans-serif`; while (g.measureText(txt).width > maxW && fs > 6) { fs -= 1; g.font = `${weight} ${fs}px system-ui,sans-serif`; } }
  function arrowPlate(txt, x, y, z, w, h, ry, dir, bg, fg, border) { return plate((g, W, H) => { const b = H * .07, tip = H * .5; g.beginPath(); if (dir > 0) { g.moveTo(b, b); g.lineTo(W - tip, b); g.lineTo(W - b, H / 2); g.lineTo(W - tip, H - b); g.lineTo(b, H - b); } else { g.moveTo(W - b, b); g.lineTo(tip, b); g.lineTo(b, H / 2); g.lineTo(tip, H - b); g.lineTo(W - b, H - b); } g.closePath();
      g.fillStyle = bg; g.fill(); g.lineWidth = b * .9; g.strokeStyle = border; g.stroke(); g.fillStyle = fg; g.textBaseline = 'middle'; g.textAlign = dir > 0 ? 'left' : 'right'; fitText(g, txt, W - tip - b * 3, H * .52, 800); g.fillText(txt, dir > 0 ? b * 2.5 : W - b * 2.5, H / 2 + 1); }, x, y, z, w, h, ry, 512); }
  function giveWay(x, y, z, ry) { plate((g, W, H) => { g.beginPath(); g.moveTo(W * .04, H * .06); g.lineTo(W * .96, H * .06); g.lineTo(W / 2, H * .94); g.closePath(); g.fillStyle = '#d7262e'; g.fill(); g.beginPath(); g.moveTo(W * .22, H * .17); g.lineTo(W * .78, H * .17); g.lineTo(W / 2, H * .7); g.closePath(); g.fillStyle = '#fff'; g.fill(); }, x, y, z, .8, .7, ry, 128); box(x, y - .35, z, .7, .6, .02, '#8a9099', ry); }
  function townSign(name, x, z, ry) { /* EB10 entrée d'agglomération (bord rouge) au recto, EB20 sortie (barre noire) au verso */ cyl(x - Math.cos(ry) * .6, 0, z + Math.sin(ry) * .6, .04, 2.55, '#a9adb3'); cyl(x + Math.cos(ry) * .6, 0, z - Math.sin(ry) * .6, .04, 2.55, '#a9adb3');
    const fz = Math.sin(ry) * .02, fx = Math.cos(ry) * .02, nx = Math.sin(ry) * .03, nz = Math.cos(ry) * .03;
    plate((g, W, H) => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.strokeStyle = '#d7262e'; g.lineWidth = H * .1; g.strokeRect(H * .05, H * .05, W - H * .1, H - H * .1); g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, name, W * .82, H * .42, 900); g.fillText(name, W / 2, H / 2 + 2); }, x + nx, 2.15, z + nz, 1.7, .55, ry, 256);
    plate((g, W, H) => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.strokeStyle = '#111'; g.lineWidth = H * .05; g.strokeRect(H * .07, H * .07, W - H * .14, H - H * .14); g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, name, W * .82, H * .42, 900); g.fillText(name, W / 2, H / 2 + 2); g.strokeStyle = '#111'; g.lineWidth = H * .1; g.beginPath(); g.moveTo(W * .9, H * .12); g.lineTo(W * .1, H * .88); g.stroke(); }, x - nx, 2.15, z - nz, 1.7, .55, ry + Math.PI, 256); }
  const DIRC = { w: ['#ffffff', '#111111', '#111111'], b: ['#7a4b2a', '#ffffff', '#ffffff'] }; /* blanc : destinations locales · marron : sites touristiques */
  function dirSign(x, z, ry, panels) { cyl(x, 0, z, .045, 2.95, '#a9adb3'); cyl(x, 2.95, z, .055, .04, '#7d8187'); panels.forEach(([txt, dir, c], k) => { const C = DIRC[c], y = 2.65 - k * .42, bx = x + Math.cos(ry) * dir * .95 - Math.sin(ry) * .03, bz = z - Math.sin(ry) * dir * .95 - Math.cos(ry) * .03; box(bx, y - .19, bz, 1.98, .38, .025, '#8f949b', ry); /* dos en aluminium */ if (dir) arrowPlate(txt, x + Math.cos(ry) * dir * .95, y, z - Math.sin(ry) * dir * .95, 2, .36, ry, dir, C[0], C[1], C[2]);
      else plate((g, W, H) => { g.fillStyle = C[0]; g.fillRect(0, 0, W, H); g.strokeStyle = C[2]; g.lineWidth = H * .07; g.strokeRect(H * .05, H * .05, W - H * .1, H - H * .1); g.fillStyle = C[1]; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, txt, W * .9, H * .5, 800); g.fillText(txt, W / 2, H / 2 + 1); }, x, y, z, 2, .36, ry, 512); }); }
  function sign(text, x, y, z, w, h, ry, bg = '#ffffff', fg = '#1b1b2e', font = 900) {
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = c.height * .62; g.font = `${font} ${fs}px system-ui,sans-serif`; while (g.measureText(text).width > c.width * .9 && fs > 10) { fs -= 2; g.font = `${font} ${fs}px system-ui,sans-serif`; }
    g.fillText(text, c.width / 2, c.height / 2 + 2); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t })); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m;
  }
  // fenêtres sur une façade (z = face avant si dir = 1)
  // fenêtres façon Antilles : vitre sombre, encadrement blanc, appui, persiennes colorées de chaque côté
  const SHUT = ['#2f7d8c', '#3f8f4a', '#1f4e8c', '#7a4a1c', '#b8443a', '#4a6b8a'];
  function windows(cx, cz, w, d, h, floors, side = 'all', shut = SHUT[0], g0 = 0) {
    const fh = h / floors; const has = c => side === 'all' || side.includes(c);
    const win = (x, y, z, ax, wh) => { // ax : 'z' = façade nord/sud, 'x' = façade est/ouest ; wh : hauteur de la vitre
      const W = 1, sx = ax === 'z', sgn = Math.sign(sx ? z - cz : x - cx), o = (q, t) => sx ? [x + q, z + sgn * t] : [x + sgn * t, z + q];
      { const [a, b2] = o(0, .03); glowBox(a, y, b2, sx ? W : .06, wh, sx ? .06 : W, '#5d7f99'); }
      { const [a, b2] = o(0, .07); box(a, y + wh, b2, sx ? W + .3 : .1, .12, sx ? .1 : W + .3, '#f4f1ea'); }
      { const [a, b2] = o(0, .12); box(a, y - .12, b2, sx ? W + .35 : .22, .12, sx ? .22 : W + .35, '#f4f1ea'); }
      for (const q of [-1, 1]) { const [a, b2] = o(q * (W / 2 + .3), .08); box(a, y, b2, sx ? .5 : .06, wh, sx ? .06 : .5, shut); } };
    for (let f = 0; f < floors; f++) {
      const y = f * fh + fh * .28, wh = fh * .5; const n = Math.max(1, Math.floor(w / 2.9));
      if (has('s')) for (let i = 0; i < n; i++) { const x = cx - w / 2 + (i + .5) * w / n; if (f === 0 && (Math.abs(x - cx) < 1.6 || g0)) continue; win(x, y, cz + d / 2, 'z', wh); }
      if (has('n')) for (let i = 0; i < n; i++) win(cx - w / 2 + (i + .5) * w / n, y, cz - d / 2, 'z', wh);
      const m = Math.max(1, Math.floor(d / 3));
      if (has('e')) for (let i = 0; i < m; i++) win(cx + w / 2, y, cz - d / 2 + (i + .5) * d / m, 'x', wh);
      if (has('w')) for (let i = 0; i < m; i++) win(cx - w / 2, y, cz - d / 2 + (i + .5) * d / m, 'x', wh);
    }
  }
  function building(o) { // {x,z,w,d,h,col,floors,roof:'flat'|'gable'|'hip',roofCol,label,mapCol}
    const { x, z, w, d, h, col } = o;
    if (o.model) { /* modèles Blender : version coloniale jusqu'au niveau 4, version moderne à partir du niveau 5 (tools/blender/town.py, modern.py) */
      const [file, nm] = o.model, MOD = file === 'town' && !!(MODELS.modern && MODELS.modern.scene.getObjectByName(nm + '_m')), L0 = LV;
      const place = (f, n, sp) => { if (!gModel(f, n, x, z, o.rot || 0, o.tint || {})) return false; solid(x, z, w, d); mapR(x, z, w, d, o.mapCol || '#cfd6e6'); if (o.label) LABELS.push([x, z, o.label]); if (o.sign && sp) sign(o.sign[0], x + sp[0], sp[2], z - sp[1] + .04, 3, .55, 0, o.sign[1], o.sign[2]); return true; };
      const modOr = lm => { const OR = file === 'town' && lm < 7 && CNODE(nm + '_or'); LV = OR ? lm * 10 + 7 : lm; const ok = place('modern', nm + '_m', SIGN_MOD[nm]); if (OR) { LV = 7; place('commerces', nm + '_or', SIGN_OR[nm]); } return ok; }; /* version moderne jusqu'au niveau 6, puis âge d'or (commerces.glb) */
      if (MOD && L0 < 5) { if (L0 < 3 && CNODE(nm + '_cases')) { LV = L0 * 10 + 3; place('commerces', nm + '_cases', { epicerie: [0, -4.75, 2.45] }[nm]); } /* âge des cases : boutique créole en planches (commerces.glb) */
        else if (L0 < 3 && MODELS.village) { LV = L0 * 10 + 3; if (gModel('village', 'case2', x, z, 0)) { solid(x, z, w, d); if (o.label) LABELS.push([x, z, o.label]); if (o.sign) sign(o.sign[0], x, 2.6, z + d / 2 + .9, 2.6, .5, 0, o.sign[1], o.sign[2]); } } /* âge des cases : une case en bois en attendant le bâtiment en dur */
        LV = Math.max(L0, 3) * 10 + 5; const okC = place(file, nm, SIGN_COL[nm]); modOr(5); LV = L0; if (okC) return; LV = L0 * 10 + 5; }
      else if (MOD) { if (modOr(L0)) { LV = L0; return; } LV = L0; } else if (place(file, nm, SIGN_COL[nm])) return; }
    box(x, 0, z, w, h, d, col); solid(x, z, w, d); mapR(x, z, w, d, o.mapCol || '#cfd6e6');
    const fl = o.floors || Math.max(1, Math.round(h / 3.2)), shut = SHUT[Math.abs(Math.round(x * 7 + z * 3)) % SHUT.length];
    box(x, 0, z, w + .12, .55, d + .12, shadeHex(col, .78)); // soubassement
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(x + sx * (w / 2 - .12), 0, z + sz * (d / 2 - .12), .42, h, .42, shadeHex(col, 1.06)); // chaînages d'angle
    box(x, h - .45, z, w + .3, .22, d + .3, '#f4f1ea'); // corniche
    for (let f = 1; f < fl; f++) box(x, f * h / fl - .06, z, w + .08, .14, d + .08, shadeHex(col, .9)); // bandeaux entre étages
    const gal = o.gallery ?? (fl >= 2 && w >= 9); // galerie à arcades + balcon en fer forgé (comme à Pointe-à-Pitre)
    if (gal) { const gh = h / fl, gz = z + d / 2 + 1.25; box(x, gh - .2, gz, w, .2, 2.5, '#f4f1ea'); for (let q = -w / 2 + .3; q <= w / 2 - .2; q += 2.6) box(x + q, 0, gz + 1.1, .32, gh - .2, .32, '#f4f1ea');
      for (let q = -w / 2 + .1; q <= w / 2; q += .28) box(x + q, gh, gz + 1.2, .04, .95, .04, '#2b2b2b'); box(x, gh + .95, gz + 1.2, w, .07, .09, '#2b2b2b'); for (const sx of [-1, 1]) box(x + sx * w / 2, gh, gz, .07, .95, 2.4, '#2b2b2b'); solid(x, gz, w, 2.6); }
    if (o.roof === 'gable') gable(x, h, z, w + .6, d + .6, o.rh || 2.2, o.roofCol || '#c0453f'); else if (o.roof === 'hip') roof4(x, h, z, w + .8, d + .8, o.rh || 2.4, o.roofCol || '#c0453f');
    else { box(x, h, z, w + .3, .35, d + .3, o.roofCol || '#e9e4d8'); box(x, h + .35, z, w - .6, .25, d - .6, '#b8b2a6'); }
    windows(x, z, w, d, h, fl, o.win || 'all', shut);
    box(x, 0, z + d / 2, 1.8, 2.4, .12, '#4a3020'); box(x, 2.4, z + d / 2 + .05, 2.1, .18, .16, '#f4f1ea'); // porte et linteau
    if (o.label) LABELS.push([x, z, o.label]);
  }
  const PALMS = [];
  // 🛖 âge des cases (niveaux 1-2) : cases en planches au toit de chaume, torches, tentes ; âge colonial : réverbères anciens
  function hut(x, z, w, d, o = {}) { if (o.model && gModel('village', o.model, x, z, o.rot || 0)) { solid(x, z, w + .4, d + .4); mapR(x, z, w, d, '#c9a06a'); if (o.label) LABELS.push([x, z, o.label]); return; } const h = o.h || 2.8, wood = o.col || '#9b6a3f'; box(x, 0, z, w + .3, .35, d + .3, '#7a5534'); box(x, .35, z, w, h - .35, d, wood);
    for (let q = -w / 2 + .5; q < w / 2; q += 1) { box(x + q, .35, z + d / 2 + .02, .07, h - .35, .04, '#6b4a2c'); box(x + q, .35, z - d / 2 - .02, .07, h - .35, .04, '#6b4a2c'); }
    gable(x, h, z, w + 1.2, d + 1.2, o.rh || 1.9, '#c9a35a'); box(x, 0, z + d / 2 + .04, 1.1, 2, .08, '#4a3020'); for (const sx of [-1, 1]) box(x + sx * w * .28, 1.2, z + d / 2 + .05, .8, .7, .06, '#3a2a1a');
    solid(x, z, w + .4, d + .4); mapR(x, z, w, d, '#c9a06a'); if (o.label) LABELS.push([x, z, o.label]); }
  /* 💡 éclairage par âge (tools/blender/eclairage.py) : flammes (1–2), fonte (3–4), LED (5–6), dorures (7–8) ; formes codées en repli si le modèle manque. lit = ajouter un halo au sol (LAMPS) */
  const EOK = n => !!(MODELS.eclairage && MODELS.eclairage.scene.getObjectByName(n));
  function torch(x, z, lit) { if (lit) litAt(x, z, 'f'); if (gModel('eclairage', 'torche_bambou', x, z) || gModel('village', 'torche', x, z)) { solid(x, z, .3, .3); return; } cyl(x, 0, z, .07, 1.9, '#5a3a24', 1); box(x, 1.85, z, .3, .12, .3, '#3a2a1a'); glowBox(x, 1.95, z, .2, .38, .2, '#ff9a2e'); solid(x, z, .3, .3); }
  function oldLamp(x, z) { litAt(x, z, 'c'); if (gModel('eclairage', 'reverbere_fonte', x, z)) { solid(x, z, .3, .3); return; } cyl(x, 0, z, .09, 3.5, '#1f3b2c', 1); box(x, 3.45, z, .56, .12, .56, '#1f3b2c'); glowBox(x, 3.57, z, .4, .45, .4, '#ffcf7a'); roof4(x, 4.02, z, .7, .7, .35, '#1f3b2c'); solid(x, z, .3, .3); }
  function tent(x, z, w, d, label) { if (gModel('village', 'tente', x, z)) { solid(x, z, w * .9, d * .9); mapR(x, z, w, d, '#ffffff'); if (label) LABELS.push([x, z, label]); return; } roof4(x, 0, z, w, d, 3.4, '#f2f2ee'); box(x, 0, z, w * .5, .08, d * .5, '#d9d4c8'); const fz = z + d / 2 + .5;
    cyl(x + w / 2 - .3, 0, fz, .05, 2.7, '#8a8f99', 1); box(x + w / 2 - .3, 1.9, fz, 1, .8, .04, '#ffffff'); box(x + w / 2 - .3, 1.9, fz + .03, .5, .14, .02, '#e53945'); box(x + w / 2 - .3, 1.9, fz + .03, .14, .5, .02, '#e53945');
    box(x - .8, 0, z, .9, .5, 2, '#c7ccd6'); solid(x, z, w * .9, d * .9); mapR(x, z, w, d, '#ffffff'); if (label) LABELS.push([x, z, label]); }
  function palm(x, z, h = 6.5 + R() * 3) { if (RESERVE.some(r => x > r[0] && x < r[2] && z > r[1] && z < r[3])) return; if (typeof CURVES !== 'undefined' && CURVES.some(C => C.pts.some(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 < (C.w / 2 + 2.2) ** 2))) return; PALMS.push([x, z, h]); { const l0 = LV; LV = 1; solid(x, z, .7, .7); LV = l0; } }
  function palmGeo(h, lean) { // un palmier détaillé, centré en 0 (sera instancié partout)
    const dir = 0, segs = 9; let px = 0, pz = 0, py = 0;
    for (let i = 0; i < segs; i++) { const k = (i + 1) / segs, off = lean * h * k * k, nx = Math.cos(dir) * off, nz = Math.sin(dir) * off, sh = h / segs;
      const mx = (px + nx) / 2, mz = (pz + nz) / 2, tilt = Math.atan2(Math.hypot(nx - px, nz - pz), sh), rad = .3 - k * .11;
      add('op', UNIT.cyl6, mx, py + sh / 2, mz, rad * 2, sh + .04, rad * 2, i % 2 ? '#a07a4c' : '#8f6a3e', -dir + Math.PI / 2, 0, -tilt);
      add('op', UNIT.cyl6, nx, py + sh - .03, nz, rad * 2 + .09, .08, rad * 2 + .09, '#6e4e2a'); px = nx; pz = nz; py += sh; }
    const nf = 13;
    for (let f = 0; f < nf; f++) { const a = f / nf * 6.28 + R() * .3, L = 3.6 + R() * 1.3, up = f % 3 === 0 ? 1.4 : .5 + R() * .5, droop = f % 3 === 0 ? 1.6 : 2.3 + R() * .8, ca = Math.cos(a), sa = Math.sin(a), n = 7;
      const pt = t => [px + ca * L * t, py + up * t - droop * t * t, pz + sa * L * t];
      for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, A = pt(t0), B = pt(t1), ds = Math.hypot(B[0] - A[0], B[2] - A[2]), dy = B[1] - A[1], len = Math.hypot(ds, dy) + .03;
        const pitch = Math.atan2(dy, ds), cx = (A[0] + B[0]) / 2, cy = (A[1] + B[1]) / 2, cz = (A[2] + B[2]) / 2, tm = (t0 + t1) / 2;
        add('op', UNIT.box, cx, cy, cz, len, .05, .07, '#6a8a32', -a, 0, pitch); // nervure
        const ll = (.35 + 1.0 * Math.sin(Math.PI * Math.min(1, tm * 1.15))) , col = ['#2f7f36', '#358c3a', '#3d9a40', '#46a845', '#52b44b', '#62c055', '#78cc62'][i];
        for (const sd of [-1, 1]) { const ya = a + sd * 1.05, drop = .55 + tm * .3, lx = cx + Math.cos(ya) * ll / 2 * Math.cos(drop), lz = cz + Math.sin(ya) * ll / 2 * Math.cos(drop), ly = cy - ll / 2 * Math.sin(drop);
          add('op', UNIT.box, lx, ly, lz, ll, .025, .26, col, -ya, sd * .25, -drop);
          const ya2 = a + sd * .6, lx2 = cx + Math.cos(ya2) * ll * .45 * Math.cos(drop), lz2 = cz + Math.sin(ya2) * ll * .45 * Math.cos(drop), ly2 = cy - ll * .45 * Math.sin(drop);
          add('op', UNIT.box, lx2, ly2, lz2, ll * .9, .025, .22, col, -ya2, sd * .25, -drop * .9); } } }
    for (let i = 0; i < 5; i++) ball(px + Math.cos(i * 1.3) * .3, py - .35 - (i % 2) * .15, pz + Math.sin(i * 1.3) * .3, .2, i % 2 ? '#5a6b2a' : '#6b4a22');
  }
  const TREES = []; // arbres Blender instanciés (manguier, flamboyant, arbre à pain, buissons) ; formes simples si le modèle manque
  TREES.push = function (...e) { for (const x of e) if (x && typeof x === 'object' && x.lv === undefined) x.lv = LV; return Array.prototype.push.apply(this, e); }; /* chaque arbre garde le niveau de ville où il apparaît (parc, jardinières…) */
  function tree(x, z, s = 1, kind) { if (RESERVE.some(r => x > r[0] && x < r[2] && z > r[1] && z < r[3])) return; const r = R(); TREES.push([x, z, s, kind || (r < .5 ? 'mango' : r < .75 ? 'flamboyant' : 'breadfruit'), R() * 6.28]); solid(x, z, .6, .6); }
  function treeOld(x, z, s = 1) { cyl(x, 0, z, .25 * s, 2.2 * s, '#6b4420'); ball(x, 3 * s, z, 1.6 * s, R() < .5 ? '#3f9e45' : '#4fb04f', .85); ball(x + .7 * s, 2.6 * s, z + .3 * s, 1 * s, '#3a8f40'); }
  function lamp(x, z, r = 0, dbl) { /* lampadaire LED (5–6, tête tournée vers la rue par r, double crosse sur les avenues) puis lampadaire doré (7+) au même pied ; r : rotation Y, le +x local du modèle vise la chaussée */
    if (EOK('lampadaire_rue') && EOK('lampadaire_or')) { const L0 = LV; solid(x, z, .3, .3); LV = L0 < 7 ? L0 * 10 + 7 : L0; gModel('eclairage', dbl ? 'lampadaire_double' : 'lampadaire_rue', x, z, r); litAt(dbl ? x : x + .38 * Math.cos(r), dbl ? z : z - .38 * Math.sin(r), 'm');
      LV = Math.max(L0, 7); gModel('eclairage', 'lampadaire_or', x, z, r); litAt(x, z, 'o'); LV = L0; return; }
    cyl(x, 0, z, .09, 4.2, '#2b2f3a', 1); box(x, 4.1, z, .9, .12, .2, '#2b2f3a'); glowBox(x + .35, 3.9, z, .4, .2, .3, '#fff1c2'); litAt(x + .35, z, 'm'); solid(x, z, .3, .3); }
  const shadeHex = (h, f) => '#' + new THREE.Color(h).multiplyScalar(f).getHexString();
  const LAMPS = []; /* halos au sol : [x, z, niveau LV de la lampe, famille f flamme | c colonial | m moderne | o or] */ function litAt(x, z, k) { LAMPS.push([x, z, LV, k]); } const CAR_PARK =['#e53945', '#3b7bff', '#ffffff', '#3bd16f', '#ffd84a', '#1b1b2e', '#c0c0c0', '#ff8a3d'];
  const PARKED = []; // voitures garées dessinées avec l'ancien modèle en attendant le chargement des nouveaux
  function car(x, z, col, ry = 0, y = 0, model) { // voiture garée (décor)
    const lv0 = LV >= 10 ? Math.floor(LV / 10) : LV > 0 ? LV : 1, PM = vehAt(lv0, ['citadine', 'berline', 'suv', 'pickup', 'van']), rr = model ? 0 : R(); if (!model && !PM.length) return; /* modèle débloqué dès le premier niveau où la voiture se voit (pas de SUV garé à l'âge colonial) */
    const mname = model || PM[Math.floor(rr * PM.length)]; const src = MODELS['veh_' + mname] || MODELS.car;
    if (src && !NOSOLID) { const c = src.scene.clone(true); const pm = new THREE.MeshStandardMaterial({ color: col, roughness: .35, metalness: .25 }); c.traverse(n => { if (n.isMesh) { if (n.material.name === 'paint') n.material = pm; n.castShadow = true; } }); c.position.set(x, y + .15 * (y > 0 ? 0 : 1) * 0, z); c.rotation.y = ry + Math.PI / 2; scene.add(c); if (!MODELS['veh_' + mname]) PARKED.push({ c, mname, pm }); const cc = Math.cos(ry), ss = Math.sin(ry); COLL.push([x - (Math.abs(cc) * 4.3 + Math.abs(ss) * 2) / 2, z - (Math.abs(ss) * 4.3 + Math.abs(cc) * 2) / 2, x + (Math.abs(cc) * 4.3 + Math.abs(ss) * 2) / 2, z + (Math.abs(ss) * 4.3 + Math.abs(cc) * 2) / 2]); return; }
    const c = Math.cos(ry), s = Math.sin(ry); const P = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
    let [a, b] = P(0, 0); box(a, y + .35, b, 4.2, .75, 1.9, col, ry); [a, b] = P(-.3, 0); box(a, y + 1.1, b, 2.3, .65, 1.7, '#bfe6ff', ry);
    for (const [dx, dz] of [[-1.35, .95], [1.35, .95], [-1.35, -.95], [1.35, -.95]]) { [a, b] = P(dx, dz); add('op', UNIT.cyl, a, y + .4, b, .8, .32, .8, '#151515', ry, Math.PI / 2); }
    solid(x, z, Math.abs(c) * 4.3 + Math.abs(s) * 2, Math.abs(s) * 4.3 + Math.abs(c) * 2);
  }

  // ---------------------------------------------------------------- sol : sable, herbe, routes, trottoirs
  function noiseTex(base, dots, strokes, size = 256, rep = 1) { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, size, size);
    for (let i = 0; i < size * size / 9; i++) { g.fillStyle = dots[i % dots.length]; const x = R() * size, y = R() * size, r = .6 + R() * 1.6; g.globalAlpha = .25 + R() * .45; g.fillRect(x, y, r, r); }
    if (strokes) { g.lineWidth = 1.2; for (let i = 0; i < size * 3; i++) { g.strokeStyle = strokes[i % strokes.length]; g.globalAlpha = .35 + R() * .4; const x = R() * size, y = R() * size; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - .5) * 3, y - 3 - R() * 4); g.stroke(); } }
    if (strokes) for (let i = 0; i < 14; i++) { const x = R() * size, y = R() * size, r = 20 + R() * 50; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, R() < .5 ? 'rgba(255,255,200,.10)' : 'rgba(0,40,0,.10)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, 0, size, size); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  // variation à grande échelle (taches plus sèches / plus sombres) calculée dans le shader à partir de la position : fini l'aspect « moquette »
  function macroVary(m, a, b, sc = .025, k = 1) { m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvMW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMW; float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hsh(i), hsh(i+vec2(1,0)), f.x), mix(hsh(i+vec2(0,1)), hsh(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n{ vec2 q = vMW.xz * ${sc.toFixed(4)}; float n = vn(q) * .55 + vn(q * 2.7) * .3 + vn(q * 7.3) * .15; diffuseColor.rgb *= mix(vec3(${a}), vec3(${b}), smoothstep(.25, .75, n) * ${k.toFixed(2)} + (1. - ${k.toFixed(2)}) * .5); }`); }; m.customProgramCacheKey = () => 'mv' + a + b + sc; return m; }
  /* textures « façon photo » générées par tools/textures/gen_textures.py (bitume, dalles, herbe, roche, sable) + reliefs (normal maps) */
  const TL = new THREE.TextureLoader(), ptex = (n, srgb = true) => { const t = TL.load(`./tex/${n}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const NTEX = { road: ptex('asphalt_n', false), pave: ptex('pavers_n', false), grass: ptex('grass_n', false), sand: ptex('sand_n', false), rock: ptex('rock_n', false) }, ROCKT = ptex('rock');
  const TEX0 = { grass: noiseTex('#6aa552', ['#5b9446', '#7db562', '#4e8a3f', '#8fbf6c', '#72a957'], ['#4f8f42', '#84bb66', '#3f7d38']), sand: noiseTex('#ecd8a2', ['#dcc58a', '#f6e7bd', '#d2b878', '#fff3d0'], null),
    road: noiseTex('#454952', ['#3c4048', '#4e525c', '#383b43', '#565b65'], null), pave: noiseTex('#c2c4ca', ['#b5b8bf', '#cfd1d6', '#aeb1b9', '#c9b99c'], null) };
  const TEX = { grass: ptex('grass'), sand: ptex('sand'), road: ptex('asphalt'), pave: ptex('pavers') }; /* (TEX0 : anciennes textures dessinées, gardées en secours) */
  function texPlane(tex, x, y, z, w, d, tile) { const t = tex.clone(); t.repeat.set(w / tile, d / tile); const nk = Object.keys(TEX).find(k => TEX[k] === tex), nm = nk && NTEX[nk] ? NTEX[nk].clone() : null; if (nm) nm.repeat.copy(t.repeat); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: t, normalMap: nm })); m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m; }
  LV = 1; installLvHook();
  // 🏝️ les îles : sable tout autour, herbe à l'intérieur (formes dans public/ville_map.js)
  const inset = (P, d) => { const n = P.length, out = [], sg = area(P) > 0 ? -1 : 1; for (let i = 0; i < n; i++) { const a = P[(i - 1 + n) % n], b = P[(i + 1) % n], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1; out.push([P[i][0] - tz / l * d * sg, P[i][1] + tx / l * d * sg]); } return out; };
  function area(P) { let A = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) A += (P[j][0] + P[i][0]) * (P[j][1] - P[i][1]); return A; }
  const shapeOf = P => { const sh = new THREE.Shape(); P.forEach(([x, z], i) => i ? sh.lineTo(x, -z) : sh.moveTo(x, -z)); sh.closePath(); return sh; };
  const GRASSP = {}, STEAM = [];
  for (const [k, P] of Object.entries(ISLANDS)) {
    const sg = new THREE.ExtrudeGeometry(shapeOf(P), { depth: 1.2, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(0, -1.23, 0); const st = TEX.sand.clone(); st.wrapS = st.wrapT = THREE.RepeatWrapping; st.repeat.set(.1, .1);
    const sm = new THREE.Mesh(sg, macroVary(new THREE.MeshLambertMaterial({ map: st, normalMap: (() => { const n = NTEX.sand.clone(); n.repeat.set(.1, .1); return n; })() }), '.9, .87, .8', '1.04, 1.02, .98', .05)); sm.receiveShadow = true; scene.add(sm);
    let G = inset(P, 11); if (k === 'ile') G = G.map(([x, z]) => z > 86 && x > -116 && x < 116 ? [x, 86 + 2.5 * Math.sin(x * .07) + 1.5 * Math.sin(x * .23)] : [x, z]); GRASSP[k] = G; /* grande plage de sable au sud */ const gg = new THREE.ShapeGeometry(shapeOf(G)).rotateX(-Math.PI / 2); const gt = TEX.grass.clone(); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(1 / 9, 1 / 9);
    const gm = new THREE.Mesh(gg, macroVary(new THREE.MeshLambertMaterial({ map: gt, normalMap: (() => { const n = NTEX.grass.clone(); n.repeat.set(1 / 9, 1 / 9); return n; })(), normalScale: new THREE.Vector2(.6, .6) }), '.78, .86, .66', '1.12, 1.06, .86', .02)); gm.position.y = -.005; gm.receiveShadow = true; scene.add(gm); }
  { const G = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); } 
  { const l0 = LV; LV = -3; for (const g of GRID) { mapR(0, g, 172, 8, '#d8bf94'); mapR(g, 0, 8, 172, '#d8bf94'); } LV = 35; for (const g of GRID) { mapR(0, g, 172, 8, '#c9c3b8'); mapR(g, 0, 8, 172, '#c9c3b8'); } LV = 5; for (const g of GRID) { mapR(0, g, 172, 8, '#e9edf4'); mapR(g, 0, 8, 172, '#e9edf4'); } LV = l0; } /* rues sur la carte : terre, pavés, bitume */ /* les rues elles-mêmes : réseau routier unifié plus bas */
  const BLOCKTYPE = { '1,0': 'pave', '1,1': 'pave', '0,1': 'pave', '2,1': 'pave', '2,0': 'pave', '3,1': 'pave' };
  LV = 3; /* pavés des pâtés de maisons : âge colonial */
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const cx = -60 + 40 * i, cz = -60 + 40 * j; box(cx, 0, cz, 31.8, .14, 31.8, '#c9ccd4'); texPlane(TEX.pave, cx, .142, cz, 31.8, 31.8, 4); box(cx, 0, cz, 27.2, .155, 27.2, '#8a8f99'); texPlane(BLOCKTYPE[`${i},${j}`] ? TEX.pave : TEX.grass, cx, .162, cz, 27, 27, BLOCKTYPE[`${i},${j}`] ? 3 : 9); }
  // trottoirs extérieurs (tour de ville)
  LV = 1;
  const ROADNET = []; /* réseau routier (pour le GPS) */
  let VOLC_REF = null; /* relief du volcan (rempli quand le volcan est construit) : on peut le gravir */
  const groundY = (x, z) => { if (VOLC_REF) { const V = VOLCAN, dx = x - V.x, dz = z - V.z; if (dx * dx + dz * dz < (V.r * 1.35) ** 2) return Math.max(0, VOLC_REF.surf(x, z)); } const inX = Math.abs(x) < 84 && Math.abs(((x + 100) % 40 + 40) % 40 - 20) < 15.9, inZ = Math.abs(z) < 84 && Math.abs(((z + 100) % 40 + 40) % 40 - 20) < 15.9; return inX && inZ ? .16 : 0; };

  // ---------------------------------------------------------------- 🛖 âge des cases (niveaux 1-2) : le village
  LV = -3;
  box(-20, 0, -20, 27, .16, 27, '#a9855a'); mapR(-20, -20, 27, 27, '#d9c29a'); /* place en terre battue */
  const mairieM = !!(MODELS.village && MODELS.village.scene.getObjectByName('case_commune')); hut(-20, -24, 14, 9, { model: 'case_commune', h: 3.4, rh: 2.6, col: '#a87443', label: '🏛️ Mairie (case commune)' }); if (mairieM) sign('MAIRIE', -20, 3.45, -19.31, 2.5, .58, 0, '#efe0b8', '#3a2a1a'); else sign('MAIRIE', -20, 3.05, -19.35, 4.2, .75, 0, '#efe0b8', '#3a2a1a'); /* sur le panneau sculpté du modèle Blender */
  if (!mairieM) { cyl(-11, 0, -18.5, .06, 6, '#6b4a2c', 1); box(-10.55, 5.1, -18.5, .3, .6, .04, '#2f4fb3'); box(-10.25, 5.1, -18.5, .3, .6, .04, '#ffffff'); box(-9.95, 5.1, -18.5, .3, .6, .04, '#e53945'); } /* drapeau */
  if (gModel('village', 'puits', -20, -8)) solid(-20, -8, 2.8, 2.8); else { cyl(-20, 0, -8, 1.3, .9, '#8d8880'); cyl(-20, .9, -8, 1.1, .05, '#2a5a7a'); for (const sx of [-1, 1]) box(-20 + sx * 1.1, .9, -8, .12, 1.9, .12, '#6b4a2c'); gable(-20, 2.7, -8, 2.8, 1.6, .7, '#c9a35a'); solid(-20, -8, 2.8, 2.8); } /* puits */
  for (const [x, z] of [[-33, -7], [-7, -7], [-33, -31], [-7, -31], [-58, -16], [-48, -16], [101, -17.5], [101, -22.5]]) torch(x, z, true);
  if (gModel('eclairage', 'feu_de_camp', -27, -13, .4, {}, .16)) { solid(-27, -13, 2, 2); litAt(-27, -13, 'F'); } /* feu de camp de la place du village */
  for (const [x, z] of [[12, 12], [28, 28], [12, 28], [-67, 14], [-53, 27], [-67, 27], [12, -11]]) { const r = ((x * 7 + z) % 3) * .35 - .35, lx = x + 2 * Math.cos(r) + 3.4 * Math.sin(r), lz = z - 2 * Math.sin(r) + 3.4 * Math.cos(r); if (gModel('eclairage', 'lanterne_suspendue', lx, lz, r)) { solid(lx, lz, .3, .3); litAt(lx + .6 * Math.cos(r), lz - .6 * Math.sin(r), 'f'); } } /* calebasse à huile sur perche devant chaque case */
  for (const [x, z] of [[12, 12], [28, 28], [12, 28], [-67, 14], [-53, 27], [-67, 27], [12, -11]]) hut(x, z, 5.5, 4.5, { model: Math.abs(x + z) % 2 ? 'case2' : 'case', rot: ((x * 7 + z) % 3) * .35 - .35, col: ['#9b6a3f', '#8a5a33', '#a87443'][Math.abs(x + z) % 3] }); /* cases des habitants */
  gModel('village', 'charrette', -61, -15, -1.9); gModel('village', 'charrette', -14, -12, -.9);
  const gardeM = !!(MODELS.village && MODELS.village.scene.getObjectByName('poste_garde')); hut(28, -23, 6, 5, { model: 'poste_garde', label: '👮 Poste de garde' }); if (gardeM) sign('POLICE', 27.4, 2.75, -20.34, 1.4, .38, 0, '#2c4fa3', '#ffffff'); else sign('POLICE', 28, 2.45, -20.35, 2.6, .55, 0, '#2c4fa3', '#ffffff');
  LV = -6; tent(-20, 18.5, 7, 6, '⛺ Tente médicale'); /* médecins et infirmiers exercent ici jusqu'à l'hôpital */
  LV = 3; /* âge colonial : la vraie mairie en pierre et sa place pavée */
  // ---------------------------------------------------------------- centre : place de la mairie (1,1)
  texPlane(TEX.pave, -20, .175, -20, 27, 27, 3); mapR(-20, -20, 27, 27, '#efe3c8');
  const civN = n => !!(MODELS.civique && MODELS.civique.scene.getObjectByName(n)), mairieOr = civN('mairie_or'); /* models/civique.glb (tools/blender/civique.py) */
  LV = MODELS.modern && MODELS.modern.scene.getObjectByName('mairie_m') ? 35 : mairieOr ? 37 : 3; /* mairie coloniale jusqu'au niveau 4 */
  if (gModel('civique', 'mairie_col', -20, -24)) { solid(-20, -24, 20, 12); solid(-20, -16.8, 12, 2.4); solid(-20, -15.4, 8, .4); mapR(-20, -24, 20, 12, '#fff6e0'); LABELS.push([-20, -24, '🏛️ Mairie']); sign('MAIRIE', -20, 8.05, -15.65, 4, .44, 0, '#f1ead8', '#3a2a1a'); } /* hôtel de ville colonial : portique, perron, campanile à horloge */
  else {
    building({ x: -20, z: -24, w: 20, d: 12, h: 9, col: '#f5efe1', floors: 2, roofCol: '#e2d6bd', label: '🏛️ Mairie', mapCol: '#fff6e0', win: 'sew' });
    gable(-20, 9.6, -17.6, 12, 1.6, 2.6, '#efe6d2'); box(-20, 0, -16.6, 13, .5, 2.2, '#ddd3bd'); box(-20, .5, -16.2, 11, .4, 1.4, '#e6dcc6');
    for (let i = 0; i < 6; i++) cyl(-25.5 + i * 2.2, .9, -17.2, .38, 8.1, '#ffffff');
    sign('MAIRIE', -20, 10.6, -16.75, 7, 1.2, 0, '#efe6d2', '#3a2a1a'); sign('Liberté · Égalité · Fraternité', -20, 8.2, -17.9, 9, .7, 0, '#f5efe1', '#5a4a3a', 700);
    cyl(-20, 12, -24, .08, 5, '#666', 1); glowBox(-19.2, 15.6, -24, 1.6, 1, .05, '#3b7bff');
    cyl(-20, 6.6, -17.95, .9, .1, '#ffffff'); /* horloge */
  }
  LV = 7; if (gModel('civique', 'mairie_or', -20, -24)) { solid(-20, -24, 20, 12); solid(-20, -16.55, 14.8, 2.9); mapR(-20, -24, 20, 12, '#fff6e0'); LABELS.push([-20, -24, '🏛️ Mairie']); sign('MAIRIE', -20, 9.8, -17.62, 4, .4, 0, '#3f6e62', '#ffd84a'); } /* âge d'or : hôtel de ville blanc et or, grand escalier, dôme doré */
  LV = mairieOr ? 57 : 5; if (gModel('modern', 'mairie_m', -20, -24, 0, { wall: '#f5efe1' })) { solid(-20, -24, 20, 12); mapR(-20, -24, 20, 12, '#fff6e0'); LABELS.push([-20, -24, '🏛️ Mairie']); sign('MAIRIE', -20, 9.5, -17.57, 4, .7, 0, '#f5efe1', '#1b2b4b'); } /* mairie moderne (âge moderne) */
  LV = 3;
  /* fontaines par âge (civique.glb) : bassin de pierre et fonte (colonial), béton à jets (moderne), marbre et or (âge d'or) ; repli : fontaine codée */
  function fountain(x, z, py) { if (!['fontaine_col', 'fontaine_moderne', 'fontaine_or'].every(civN)) return false; const L0 = LV;
    for (const [n, lv, s] of [['fontaine_col', 35, 6.4], ['fontaine_moderne', 57, 6.8], ['fontaine_or', 7, 6.8]]) { LV = lv; gModel('civique', n, x, z, 0, {}, py); solid(x, z, s, s); } LV = L0; return true; }
  // fontaine de la place
  if (!fountain(-20, -8, .17)) { cyl(-20, 0, -8, 3.4, .7, '#d9d4c8'); cyl(-20, .7, -8, 3.0, .05, '#4fc3ff'); cyl(-20, 0, -8, .5, 2.6, '#e8e2d4'); cyl(-20, 2.6, -8, 1.3, .3, '#e8e2d4'); solid(-20, -8, 6.6, 6.6); }
  for (const [x, z] of [[-31, -10], [-31, -30], [-9, -30]]) palm(x, z);
  for (const [x, z] of [[-27, -11], [-13, -11]]) { LV = 35; const okB = gModel('life', 'banc_fer', x, z, 0, {}, .17); if (okB) { LV = 5; gModel('life', 'banc_moderne', x, z, 0, {}, .17); } LV = 3; if (!okB) { box(x, 0, z, 2.6, .5, .7, '#a8743f'); box(x, .5, z - .3, 2.6, .6, .12, '#a8743f'); } solid(x, z, 2.6, .8); } /* bancs de la place : fer forgé (âge colonial) puis béton et bois (âge moderne) */

  // ---------------------------------------------------------------- banque + commissariat (2,1)
  LV = 5; /* banque */
  building({ x: 13, z: -25, w: 12, d: 10, h: 7.5, col: '#e3cf9f', floors: 2, model: ['town', 'banque'], sign: ['BANQUE', '#f4ecd8', '#5a3e12'], tint: { wall: '#e3cf9f' }, label: '🏦 Banque', mapCol: '#f2d98a', win: 'sew' });
    if (!TM('banque')) { for (let i = 0; i < 4; i++) cyl(8.5 + i * 3, 0, -19.6, .32, 7.4, '#fffaf0'); sign('BANQUE', 13, 6.4, -19.9, 6, 1, 0, '#e3cf9f', '#5a3e12'); glowBox(13, 8, -20.2, 12.2, .25, .2, '#ffd84a'); }
  box(13, 0, -30.05, 1.6, 2.3, .12, '#3a3a3a'); // porte arrière
  LV = 3; /* commissariat */
  building({ x: 28, z: -25, w: 10, d: 10, h: 6.5, col: '#f2f5fa', floors: 2, model: ['town', 'commissariat'], sign: ['POLICE', '#2c4fa3', '#ffffff'], tint: { wall: '#f2f5fa' }, label: '👮 Commissariat', mapCol: '#bcd3ff', win: 'sew' });
    if (!TM('commissariat')) { box(28, 4.6, -19.95, 10, .9, .1, '#2c4fa3'); sign('POLICE', 28, 5.05, -19.85, 5, .8, 0, '#2c4fa3', '#ffffff'); glowBox(26.6, 6.9, -21, .8, .3, .5, '#ff3b3b'); glowBox(29.4, 6.9, -21, .8, .3, .5, '#3b7bff'); }
  LV = 5; car(24, -12.5, '#f4f7ff', 0, 0, 'berline'); car(31.5, -12.5, '#f4f7ff', 0, 0, 'berline'); box(24, 1.55, -12.5, .9, .18, 1.2, '#2c4fa3'); box(31.5, 1.55, -12.5, .9, .18, 1.2, '#2c4fa3'); LV = 3; /* voitures de police modernes : âge moderne seulement (pas de modèle ancien) */
  LV = 1;
  tree(8, -10); palm(17, -9);

  // ---------------------------------------------------------------- épicerie, marché et Ti Kafé (0,1)
  LV = 2; /* épicerie */
  building({ x: -66, z: -25, w: 10, d: 8, h: 4.5, col: '#9fe0cb', floors: 1, model: ['town', 'epicerie'], sign: ['ÉPICERIE', '#2f8f73', '#ffffff'], tint: { wall: '#9fe0cb' }, label: '🛒 Épicerie', mapCol: '#9fe0cb', win: 'sew' });
    if (!TM('epicerie')) { for (let i = 0; i < 8; i++) add('op', UNIT.box, -70.4 + i * 1.26, 3.6, -20.2, 1.26, .08, 2, i % 2 ? '#ffffff' : '#ff5c6c', 0, .35); }
  if (!TM('epicerie')) sign('ÉPICERIE', -66, 4.15, -20.95, 6, .8, 0, '#2f8f73', '#ffffff'); box(-66, 0, -29.05, 1.5, 2.3, .12, '#3a3a3a');
    if (!TM('epicerie')) { for (let i = 0; i < 4; i++) { box(-70 + i * 2.6, 0, -18.6, 1.8, .8, 1, '#a8743f'); ball(-70 + i * 2.6, 1, -18.6, .55, ['#ff9a2e', '#ffd84a', '#7ac943', '#e53945'][i], .55); } solid(-66, -18.6, 10, 1.2); }
  LV = -3; /* ajoupa du Ti Kafé (âge des cases) */
  if (gModel('commerces', 'kafe_cases', -53, -25)) { sign('TI KAFÉ', -53, 2.5, -25 + 4.3 + .04, 3, .55, 0, '#7a3e12', '#ffe9b0'); solid(-53, -27.2, 8.4, 4); } /* case-buvette (commerces.glb, plus légère que l'ajoupa) : enseigne sur la poutre de l'auvent */
  else { if (!gModel('village', 'ajoupa', -53, -25)) { for (const [dx, dz] of [[-4, -3], [4, -3], [-4, 3], [4, 3]]) cyl(-53 + dx, 0, -25 + dz, .14, 2.7, '#7a5534', 1); roof4(-53, 2.7, -25, 10.5, 8.5, 2.2, '#c9a35a'); box(-53, 0, -22.4, 7, 1.1, .8, '#8a5a33'); box(-53, 1.1, -22.4, 7.4, .1, 1, '#6b4420'); }
    cyl(-47.6, 0, -19.4, .06, 2.1, '#6b4a2c', 1); sign('TI KAFÉ', -47.6, 2.25, -19.36, 1.7, .5, 0, '#7a3e12', '#ffe9b0'); solid(-53, -25, 9, 7); } /* panneau sur poteau devant l'ajoupa */
  LABELS.push([-53, -25, '🍹 Ti Kafé']);
  LV = 3; /* Ti Kafé en dur */
  building({ x: -53, z: -25, w: 10, d: 8, h: 4.2, col: '#ffcf8a', floors: 1, model: ['town', 'tikafe'], sign: ['TI KAFÉ', '#7a3e12', '#ffe9b0'], tint: { wall: '#ffcf8a' }, label: '🍹 Ti Kafé', mapCol: '#ffcf8a', win: 'sew', roof: 'gable', roofCol: '#a0522d', rh: 1.8 });
    if (!TM('tikafe')) { sign('TI KAFÉ', -53, 3.6, -20.95, 5, .9, 0, '#7a3e12', '#ffe9b0'); }
  for (const [x, z] of [[-56.5, -16.5], [-52, -16.5], [-47.5, -16.5]]) { cyl(x, 0, z, .7, .75, '#ffffff'); cyl(x, 0, z, .05, 2.6, '#888', 1); add('op', UNIT.cone4, x, 2.8, z, 2.8, .7, 2.8, '#ff5c8a'); solid(x, z, 1.4, 1.4); }
  LV = 1;
  // marché couvert + panneau des petites annonces
  if (['marche_cases', 'marche_col', 'marche_moderne', 'marche_or'].every(civN)) { /* marché par âge (civique.glb) : abri de palmes, halle de fonte, halle d'acier, halle restaurée ; comptoirs aux 3 stands */
    for (const [n, lv, py] of [['marche_cases', 13, 0], ['marche_col', 35, .16], ['marche_moderne', 57, .16], ['marche_or', 7, .16]]) { LV = lv; gModel('civique', n, -61, -10, 0, {}, py); }
    LV = 1; for (const x of [-68, -61, -54]) solid(x, -10, 5, 2); for (const dx of [-10.3, -3.5, 3.5, 10.3]) for (const dz of [-2, 2]) solid(-61 + dx, -10 + dz, .4, .4); /* comptoirs et poteaux */
    LV = 13; for (const dx of [-10.3, -3.5, 3.5, 10.3]) solid(-61 + dx, -10, .3, .3);
    LV = 35; sign('MARCHÉ', -61, 5.01, -7.86, 3.2, .5, 0, '#f1ead8', '#3a2a1a'); LV = 7; sign('MARCHÉ', -61, 5.26, -7.84, 3.4, .52, 0, '#3f6e62', '#ffd84a'); LV = 1; } /* enseignes au-dessus de l'arc central */ /* poteaux de faîtage de l'abri de palmes */
  else for (let i = 0; i < 3; i++) { const x = -68 + i * 7; box(x, 0, -10, 5, .9, 2, '#b07a46'); for (const dx of [-2.3, 2.3]) for (const dz of [-.9, .9]) cyl(x + dx, 0, -10 + dz, .08, 2.6, '#6b4420', 1); add('op', UNIT.box, x, 2.8, -10, 5.6, .1, 3, ['#3bd16f', '#ffd84a', '#4fa3ff'][i], 0, .15); solid(x, -10, 5, 2); ball(x - 1, 1.1, -10, .5, '#ff9a2e', .5); ball(x + 1, 1.1, -10, .5, '#7ac943', .5); }
  box(ANNONCES[0], 0, ANNONCES[1] - 2.2, 2.6, 2.6, .25, '#8a5a2b'); sign('PETITES ANNONCES', ANNONCES[0], 2.25, ANNONCES[1] - 2.06, 2.4, .45, 0, '#fff4d6', '#3a2a1a', 800);
  for (let i = 0; i < 5; i++) glowBox(ANNONCES[0] - .9 + i * .45, 1.2 + (i % 2) * .4, ANNONCES[1] - 2.06, .35, .45, .02, ['#ffffff', '#ffe9a8', '#cfe8ff'][i % 3]); solid(ANNONCES[0], ANNONCES[1] - 2.2, 2.6, .4);
  palm(-73, -8); palm(-47, -8); palm(-73, -32);

  LV = 6; /* hôpital */
  // ---------------------------------------------------------------- hôpital (1,2)
  building({ x: -20, z: 16, w: 22, d: 12, h: 10.5, col: '#f6f8fb', floors: 3, model: ['town', 'hopital'], sign: ['HÔPITAL', '#ffffff', '#c0283a'], tint: { wall: '#f6f8fb' }, label: '🏥 Hôpital', mapCol: '#ffd1d6', win: 'sewn' });
    if (!TM('hopital')) { box(-20, 0, 23, 8, .2, 3, '#e3e7ee'); box(-20, 3, 23.6, 8, .25, 3.4, '#ffffff'); for (const dx of [-3.7, 3.7]) cyl(-20 + dx, 0, 25, .12, 3, '#cfd6e0'); }
    if (!TM('hopital')) { box(-20, 8.2, 22.04, 1, 3, .1, '#e53945'); box(-20, 9.2, 22.05, 3, 1, .1, '#e53945'); sign('HÔPITAL', -20, 6.7, 22.08, 6, .9, 0, '#ffffff', '#c0283a'); }
  car(-30, 27, '#ffffff', 0, 0, 'van'); box(-30, 1.6, 27, 1, .2, 1.4, '#e53945'); tree(-9, 28); tree(-31, 9); tree(-9, 9);

  LV = 4; /* garage + concession */
  // ---------------------------------------------------------------- garage + concession (2,0)
  building({ x: 13, z: -64, w: 12, d: 10, h: 5.5, col: '#8b93a6', floors: 1, model: ['town', 'garage'], sign: ['GARAGE · MÉCANO', '#ff8a3d', '#1b1b2e'], tint: { wall: '#b9bfcc' }, label: '🔧 Garage', mapCol: '#b5bccb', win: 'ew' });
    if (!TM('garage')) { box(13, 0, -58.95, 9, 4.2, .1, '#2a2e38'); box(13, 4.4, -58.9, 12, .9, .12, '#ff8a3d'); sign('GARAGE · MÉCANO', 13, 4.85, -58.8, 7, .75, 0, '#ff8a3d', '#1b1b2e'); }
  for (let i = 0; i < 4; i++) add('op', UNIT.cyl, 6 + i * .3, .3 + i * .55, -57.5, .9, .32, .9, '#151515', 0, 0, 0); solid(6.5, -57.5, 1.4, 1.4); car(15, -54.5, '#ffd84a', 0.2);
  building({ x: 28, z: -64, w: 10, d: 10, h: 5, col: '#dfe9f2', floors: 1, model: ['town', 'concession'], sign: ['AUTO CARAÏBES', '#1b1b2e', '#ffd84a'], tint: { wall: '#dfe9f2' }, label: '🚗 Concession', mapCol: '#cfe2f2', win: 'ew' });
    if (!TM('concession')) { glowBox(28, .2, -58.97, 9.4, 4.2, .1, '#9ccbe8'); sign('AUTO CARAÏBES', 28, 5.4, -58.8, 7, .8, 0, '#1b1b2e', '#ffd84a'); }
  { const SR = ['citadine', 'berline', 'moto', 'van', 'suv', 'pickup', 'sportive', 'supercar'], SHOW = n => { const L = vehAt(n, SR).sort((a, b) => vehLv(b) - vehLv(a)); return [L[0], L[1] || L[0], L[2] || L[1] || L[0]]; }; let a = 4; /* vitrine de la concession : les 3 derniers véhicules débloqués, une vitrine par tranche de niveaux */
    for (let n = 5; n <= 9; n++) if (n === 9 || SHOW(n).join() !== SHOW(a).join()) { const M = SHOW(a); LV = n === 9 ? a : a * 10 + n; car(24.5, -54, '#e53945', 0.5, 0, M[0]); car(31.5, -54, '#3b7bff', -0.5, 0, M[1]); car(28, -50, '#ffd84a', 1.57, 0, M[2]); a = n; } LV = 4; }
  palm(7, -48); palm(33, -72);

  LV = 2; /* port */
  // ---------------------------------------------------------------- port (3,1) + docks + ponton
  /* port par âge (tools/blender/port_ages.py) : cases (niv. 2), colonial (3–4), moderne (5–6), âge d'or (7–8) ; ancien port.glb en repli */
  const PA = n => !!(MODELS.port_ages && MODELS.port_ages.scene.getObjectByName(n)), PAOK = PA('entrepot_cases') && PA('quai_cases') && PA('levage_cases') && PA('cargo_cases') && PA('bureau_cases');
  const PAGES = [['cases', 23], ['colonial', 35], ['moderne', 57], ['or', 7]];
  if (PAOK) { for (const [x, col, lab, mc] of [[54, '#c96a3b', '📦 Entrepôt', '#e0a07c'], [67, '#3b8bd9', '📦 Entrepôt 2', '#9cc5ee']]) for (const [a, t] of PAGES) { LV = t; building({ x, z: -25, w: 11, d: 12, h: 7, col, floors: 1, model: ['port_ages', 'entrepot_' + a], tint: a === 'moderne' || a === 'or' ? { wall: col } : {}, label: lab, mapCol: mc }); }
    LV = 57; sign('ENTREPÔT 1', 54, 5.8, -18.9, 5, .8, 0, '#c96a3b', '#ffffff');
    for (const [a, t] of PAGES) { LV = t; gModel('port_ages', 'quai_' + a, 95, -20, 0, {}, .15); }
    LV = 2; mapR(95, -20, 18, 34, '#c4c9d2'); }
  else {
  building({ x: 54, z: -25, w: 11, d: 12, h: 7, col: '#c96a3b', floors: 1, model: ['port', 'entrepot'], tint: { wall: '#c96a3b' }, label: '📦 Entrepôt', mapCol: '#e0a07c', win: 'ew', roof: 'gable', roofCol: '#7d8597', rh: 1.6 });
  box(54, 0, -18.95, 6, 5, .1, '#5a3a24'); sign('ENTREPÔT 1', 54, 5.8, -18.9, 5, .8, 0, '#c96a3b', '#ffffff');
  building({ x: 67, z: -25, w: 11, d: 12, h: 7, col: '#3b8bd9', floors: 1, model: ['port', 'entrepot'], tint: { wall: '#3b8bd9' }, label: '📦 Entrepôt 2', mapCol: '#9cc5ee', win: 'ew', roof: 'gable', roofCol: '#7d8597', rh: 1.6 });
  box(95, -.6, -20, 18, .75, 34, '#a7adb8'); mapR(95, -20, 18, 34, '#c4c9d2'); } // quai
  if (PAOK) { /* marchandises (4 lots à la place des 4 rangées de conteneurs) et engin de levage (bras vers la mer, +x) de chaque âge ; bittes et défenses font partie des quais */
    for (const [a, t] of PAGES) { LV = t; for (let c = 0; c < 4; c++) { const z = -33 + c * 6.6; if (gModel('port_ages', 'cargo_' + a, 91.7, z, c % 2 ? Math.PI : 0, {}, .15)) solid(91.7, z, 7.8, 6.2); }
      if (gModel('port_ages', 'levage_' + a, 99, -9, Math.PI / 2, {}, .15)) solid(99, -9, 3.6, 3.6); } }
  else {
  LV = 5; /* conteneurs et grue : âge moderne */
  function container(x, y, z, col, ry = 0) { if (gModel('port', 'conteneur', x, z, ry, { paint: col }, y)) return; box(x, y, z, 2.4, 2.5, 6, col, ry); for (let q = -2.6; q <= 2.6; q += .52) box(x + (ry ? q : 1.22), y + .1, z + (ry ? 1.22 : q), ry ? .12 : .06, 2.3, ry ? .06 : .12, shadeHex(col, .78), 0); box(x, y + 2.5, z, 2.45, .06, 6.05, shadeHex(col, 1.12), ry); }
  const CC = ['#c0392b', '#2e6fb7', '#e2a32b', '#2f9e5f', '#d96b2b', '#7d8597'];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const x = 89 + r * 2.7, z = -33 + c * 6.6, st = 1 + ((r * 3 + c) % 3 === 0 ? 1 : 0) + ((r + c) % 5 === 0 ? 1 : 0); for (let k = 0; k < st; k++) container(x, .15 + k * 2.55, z, CC[(r * 4 + c + k) % CC.length]); solid(x, z, 2.5, 6.2); }
  // grue
  if (!gModel('port', 'grue', 99, -9, Math.PI / 2, {}, .15)) {
  for (const dx of [-1.6, 1.6]) for (const dz of [-1.6, 1.6]) { box(99 + dx, .15, -9 + dz, .3, 13, .3, '#f0a020'); } for (let y = 2; y < 13; y += 2.2) { box(99, .15 + y, -10.6, 3.5, .15, .15, '#f0a020'); box(99, .15 + y, -7.4, 3.5, .15, .15, '#f0a020'); box(97.4, .15 + y, -9, .15, .15, 3.5, '#f0a020'); box(100.6, .15 + y, -9, .15, .15, 3.5, '#f0a020'); }
  box(99, 13.1, -9, 3.8, .6, 3.8, '#f0a020'); box(105, 13.7, -9, 15, .5, .8, '#f0a020'); box(95, 13.7, -9, 5, .5, .8, '#f0a020'); box(93.5, 12.4, -9, 2, 1.4, 1.6, '#7d8597'); box(99.6, 13.7, -9, 2.2, 1.8, 2, '#f4f4f4'); glowBox(100.75, 14.4, -9, .05, .7, 1.4, '#9ccbe8'); box(108, 9, -9, .06, 4.7, .06, '#333'); box(108, 8.6, -9, .8, .4, .8, '#333'); solid(99, -9, 3.6, 3.6); }
  for (let z = -36; z <= -4; z += 4) cyl(103.6, .15, z, .25, .5, '#3a3a3a'); for (let i = 0; i < 6; i++) { box(96 + (i % 3) * 1.4, .15, -2.5 - Math.floor(i / 3) * 1.4, 1.1, .2, 1.1, '#a8743f'); box(96 + (i % 3) * 1.4, .35, -2.5 - Math.floor(i / 3) * 1.4, 1, .8, 1, ['#d9b48a', '#c89c6a'][i % 2]); } solid(97.4, -3.2, 4.4, 3); }
  LV = 4;
  // camion de livraison
  { const x = 60, z = -11; box(x, .5, z, 2.4, 2.6, 5.5, '#ffffff'); box(x, .5, z + 3.6, 2.3, 1.8, 1.8, '#e53945'); glowBox(x, 1.6, z + 4.51, 2, .7, .04, '#9ccbe8'); for (const [dx, dz] of [[-1.2, -1.8], [1.2, -1.8], [-1.2, 3.4], [1.2, 3.4]]) add('op', UNIT.cyl, x + dx, .45, z + dz, .9, .32, .9, '#151515', 0, 0, Math.PI / 2); sign('LIVRAISONS DE L\'ÎLE', x - 1.22, 2.3, z - .6, 4.6, .8, -Math.PI / 2, '#ffffff', '#c0392b'); solid(x, z + 1, 2.6, 8); }
  LV = 2;
  if (PAOK) { for (const [a, t] of PAGES) { LV = t; const m = a === 'moderne' ? ['port', 'capitainerie'] : ['port_ages', 'bureau_' + a]; building({ x: 70.8, z: -10, w: 8, d: 6, h: 3.4, col: '#e8e2d4', floors: 1, model: m, label: a === 'cases' ? '⚓ Case du port' : '⚓ Capitainerie', mapCol: '#e8e2d4', win: 'sew' }); if (a === 'moderne') sign('CAPITAINERIE', 70.8, 3, -6.94, 5, .6, 0, '#e8e2d4', '#2c4fa3'); } LV = 2; } /* bureau du port de chaque âge ; la capitainerie de port.glb sert à l'âge moderne */
  else { building({ x: 70.8, z: -10, w: 8, d: 6, h: 3.4, col: '#e8e2d4', floors: 1, model: ['port', 'capitainerie'], label: '⚓ Capitainerie', mapCol: '#e8e2d4', win: 'sew' }); sign('CAPITAINERIE', 70.8, 3, -6.94, 5, .6, 0, '#e8e2d4', '#2c4fa3'); }
  LV = 4;
  for (let i = 0; i < 4; i++) car(47 + i * 3.2, -9.5, CAR_PARK[i], Math.PI / 2);
  LV = 1; /* ponton des pêcheurs : dès le village */
  mapR(112, -20, 24, 5, '#c9a06a'); { const src = MODELS.port && MODELS.port.scene.getObjectByName('ponton'); if (src && MODELS.eclairage) { /* âge des cases : le même ponton sans ses lampadaires en fonte (retirés du maillage : vitres « lamp » + fûts « dark » au-dessus du platelage), avec 2 torches de bambou */
      const cl = src.clone(true), drop = []; cl.traverse(o => { if (!o.isMesh) return; const nm = (o.material.name || '').replace(/\.\d+$/, ''); if (nm === 'lamp') { drop.push(o); return; } if (nm !== 'dark') return;
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), P = g.attributes.position, keep = []; for (let i = 0; i < P.count; i += 3) { let hi = false; for (let k = 0; k < 3; k++) if (P.getY(i + k) > 1.25 || (P.getY(i + k) > .5 && Math.abs(Math.abs(P.getX(i + k)) - 7.5) < .3 && Math.abs(P.getZ(i + k) - 2.1) < .3)) hi = true; if (!hi) keep.push(i); }
        const ng = new THREE.BufferGeometry(); for (const [nk, at] of Object.entries(g.attributes)) { const n = at.itemSize, A = new at.array.constructor(keep.length * 3 * n); keep.forEach((i, j) => A.set(at.array.subarray(i * n, (i + 3) * n), j * 3 * n)); ng.setAttribute(nk, new THREE.BufferAttribute(A, n)); } o.geometry = ng; });
      drop.forEach(o => o.parent.remove(o)); const wrap = new THREE.Group(); wrap.add(cl); MODELS._ponton_cases = { scene: wrap };
      LV = -3; if (gModel('_ponton_cases', 'ponton', 112, -20, 0, {}, -.45)) { for (const x of [104.5, 119.5]) if (gModel('eclairage', 'torche_bambou', x, -18, 0, {}, .05)) litAt(x, -18, 'f'); LV = 3; } else LV = 1; } }
  const LOI = n => !!(MODELS.loisirs && MODELS.loisirs.scene.getObjectByName(n)), PMOD = LV === 3 && LOI('ponton_moderne'); if (PMOD) LV = 35; /* ponton colonial (port.glb) aux niv. 3–4, puis ponton moderne et ponton de l'âge d'or (loisirs.glb) */
  if (gModel('port', 'ponton', 112, -20, 0, {}, -.45)) { if (LV === 3 || LV === 35) for (const x of [104.5, 119.5]) litAt(x, -18.4, 'c');
    if (PMOD) { const or = LOI('ponton_or'); LV = or ? 57 : 5; gModel('loisirs', 'ponton_moderne', 112, -20, 0, {}, -.45); for (const x of [104.5, 119.5]) litAt(x, -18.2, 'm'); if (or) { LV = 7; gModel('loisirs', 'ponton_or', 112, -20, 0, {}, -.45); for (const x of [106, 118]) litAt(x, -18, 'o'); } } } else { box(112, -.5, -20, 24, .55, 5, '#a8743f'); for (let x = 101; x <= 123; x += 3) for (const dz of [-2.3, 2.3]) cyl(x, -2.5, -20 + dz, .18, 3, '#6b4420'); }
  LV = 1; gModel('port', 'saintoise', 110, -14.6, Math.PI / 2, {}, -.3); gModel('port', 'saintoise', 118, -25.4, -Math.PI / 2, { hull: '#3b7bff' }, -.3); gModel('port', 'saintoise', 121.5, -14.6, Math.PI / 2, { hull: '#ffd84a' }, -.3); /* saintoises des pêcheurs */
  for (const [x, z, r, h, G] of [[109, -29, Math.PI / 2, '#e8e2d4'], [127, -27, -Math.PI / 2, '#e53945', ['#5a1f24', Math.PI / 2, 129.5, -27.5]], [-120, 40, .6, '#ffd84a'], [40, 130, 2.2, '#3b7bff', ['#1f2f4a', 2.2, 40, 130]]]) { LV = G && LOI('goelette') ? -3 : -5; gModel('port', 'saintoise', x, z, r, { hull: h }, -.3);
    if (LV === -3) { const [gh, gr, gx, gz] = G, c = Math.abs(Math.cos(gr)), s = Math.abs(Math.sin(gr)); LV = 35; gModel('loisirs', 'goelette', gx, gz, gr, { hull: gh }, -.3); solid(gx, gz, 3.8 * c + 15 * s, 3.8 * s + 15 * c); } } /* âge colonial : une goélette (coque sombre, étrave vers le large) remplace deux des saintoises au mouillage */ /* avant l'âge moderne : des saintoises au mouillage à la place des vedettes à moteur */
  LV = 1;
  const BOATS = [];
  LV = 3; /* parc */
  // ---------------------------------------------------------------- parc (2,2)
   mapR(20, 20, 27, 27, '#98e08e');
  box(20, .2, 20, 27, .01, 2.4, '#e8d6a8'); box(20, .201, 20, 2.4, .01, 27, '#e8d6a8');
  if (!fountain(20, 20, .16)) { cyl(20, 0, 20, 3, .6, '#c7ccd6'); cyl(20, .6, 20, 2.6, .05, '#4fc3ff'); cyl(20, 0, 20, .4, 2.2, '#e8e2d4'); solid(20, 20, 6, 6); } /* fontaine du parc : mêmes variantes par âge que la place */
  for (const [x, z] of [[10, 10], [30, 11], [11, 30], [29, 30], [8, 20], [32, 22]]) tree(x, z, 1 + R() * .3);
  for (const [x, z, ry0] of [[14, 24, 0], [26, 16, 0], [16, 13.5, Math.PI / 2]]) { const ry = Math.atan2(20 - x, 20 - z); LV = 35; const okB = gModel('life', 'banc_fer', x, z, ry, {}, .16); if (okB) { LV = 5; gModel('life', 'banc_moderne', x, z, ry, {}, .16); } LV = 3; if (!okB) box(x, 0, z, 2.6, .5, .7, '#a8743f', ry0); solid(x, z, 2.6, 2.6); } /* bancs du parc tournés vers la fontaine */
  { const rF = civN('fontaine_moderne') ? 5.7 : 5; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; ball(20 + Math.cos(a) * rF, .35, 20 + Math.sin(a) * rF, .4, ['#ff5c8a', '#ffd84a', '#ff8a3d', '#c06bff'][i % 4], .7); } } /* massif de fleurs autour de la fontaine (élargi pour le bassin carré moderne) */
  LV = 1; /* stade : dès le village (models/loisirs.glb, tools/blender/loisirs.py : terrain des cases, colonial, moderne, or ; tribune côté +z) */
  // ---------------------------------------------------------------- stade (3,2)
  texPlane(TEX.grass, 60, .17, 20, 27, 27, 5); mapR(60, 20, 27, 27, '#5fbf5f');
  { let okS = false; for (const [a, t, s] of [['cases', 13, [60, 30.7, 20.4, 2.9]], ['col', 35, [60, 31.6, 22.4, 2.9]], ['moderne', 57, [60, 31.3, 27, 4.3]], ['or', 7, [60, 31.3, 27, 4.3]]]) { LV = t; if (!gModel('loisirs', 'stade_' + a, 60, 20, 0, {}, .15)) continue; okS = true; solid(...s); if (a === 'moderne' || a === 'or') for (const [dx, dz] of [[-13.2, -12.8], [13.2, -12.8], [-13.2, 13.1], [13.2, 13.1]]) solid(60 + dx, 20 + dz, .8, .8); } /* tribune (+ pylônes d'éclairage à partir de l'âge moderne) */
    if (!okS) { LV = 5; box(60, .2, 20, 24, .01, 16, '#57b957'); /* repli sans modèle : terrain dessiné, à partir de l'âge moderne */
      for (const [x, z, w, d] of [[60, 12, 24, .2], [60, 28, 24, .2], [48, 20, .2, 16], [72, 20, .2, 16], [60, 20, .2, 16]]) box(x, .21, z, w, .01, d, '#ffffff');
      for (const gx of [48.3, 71.7]) { box(gx, 0, 18.2, .15, 2.4, .15, '#fff'); box(gx, 0, 21.8, .15, 2.4, .15, '#fff'); box(gx, 2.3, 20, .15, .15, 3.7, '#fff'); }
      for (let k = 0; k < 3; k++) box(60, 0, 31.2 + k * .9, 24, .6 + k * .6, .9, ['#3b7bff', '#ffffff', '#3b7bff'][k]); solid(60, 32.5, 24, 3);
      ball(62, .4, 21, .35, '#ffffff'); } }
  LV = 3; /* cases du centre */
  // ---------------------------------------------------------------- quartiers résidentiels : cases créoles
  const HOUSES = [];
  const WALLS = ['#ffe1a8', '#b8e6ff', '#ffc2d1', '#c9f2c2', '#fff3b0', '#e3d0ff', '#ffd6a5'], ROOFS = ['#c2453f', '#2f7d8c', '#3f8f4a', '#b5552b', '#5b4a9e'];
  RES.forEach(([i, j, rue]) => { const cx = -60 + 40 * i, cz = -60 + 40 * j;
    [[-7, -6], [7, -6], [-7, 6], [7, 6]].forEach(([dx, dz], k) => { const x = cx + dx, z = cz + dz, w = 8, d = 7, wc = WALLS[(i * 7 + j * 3 + k) % WALLS.length];
      if (MODELS.houses && PC) { /* vraies cases créoles, chacune tournée vers sa rue, implantation un peu irrégulière (pas d'alignement au cordeau) */ const ty = ['case3', 'case4', 'case3', 'maison5'][(i * 3 + j * 5 + k) % 4], rot = (dz < 0 ? Math.PI : 0) + (R() - .5) * .12, ox = (R() - .5) * 1.6, oz = (R() - .5) * 1.2 + (ty === 'case4' ? (dz < 0 ? .8 : -.8) : 0);
        houseModel(ty, x + ox, z + oz, { wall: wc, roof: ROOFS[(i + j * 2 + k) % ROOFS.length], shut: SHUT[(i + j + k) % SHUT.length] }, rot); solid(x + ox, z + oz, w + .4, d + .4); mapR(x, z, w, d, '#f6c9a0');
        if (R() < .7) palm(x + (dx > 0 ? 4.6 : -4.6), z + (dz < 0 ? 3 : -3), 5 + R() * 2); else tree(x + (dx > 0 ? 4.4 : -4.4), z + (dz < 0 ? 3 : -3), .8 + R() * .3); return; }
      box(x, 0, z, w, 3.6, d, wc); box(x, 0, z, w + .2, .45, d + .2, shadeHex(wc, .8)); solid(x, z, w + .6, d + .6); mapR(x, z, w, d, '#f6c9a0'); box(x, 3.6, z, w + .5, .18, d + .5, '#ffffff'); roof4(x, 3.78, z, w + .9, d + .9, 1.9, ROOFS[(i + j * 2 + k) % ROOFS.length]);
      box(x, 0, z + d / 2 + .9, w, .25, 1.8, '#c79a6a'); for (const px of [-3.6, -1.2, 1.2, 3.6]) cyl(x + px, .25, z + d / 2 + 1.6, .09, 3.1, '#ffffff', 1); lamb(x - w / 2 - .1, x + w / 2 + .1, 2.92, z + d / 2 + 2.08); add('op', UNIT.box, x, 3.25, z + d / 2 + 1, w + .3, .1, 2.1, ROOFS[(i + j * 2 + k) % ROOFS.length], 0, -.18); for (let q = -3.6; q <= 3.6; q += .45) box(x + q, .25, z + d / 2 + 1.75, .06, .75, .06, '#ffffff'); box(x, .95, z + d / 2 + 1.75, w, .07, .07, '#ffffff');
      box(x, 0, z + d / 2 + .02, 1.3, 2.3, .1, ['#3f8f4a', '#2f6fa8', '#a33', '#7a4a1c'][k]); for (const wx of [-2.5, 2.5]) { glowBox(x + wx, 1, z + d / 2 + .04, 1.1, 1.1, .06, '#9ccbe8'); box(x + wx - .75, 1, z + d / 2 + .05, .35, 1.2, .06, '#2f7d8c'); box(x + wx + .75, 1, z + d / 2 + .05, .35, 1.2, .06, '#2f7d8c'); }
      glowBox(x + w / 2 + .03, 1, z, .06, 1.1, 1.3, '#9ccbe8'); glowBox(x - w / 2 - .03, 1, z, .06, 1.1, 1.3, '#9ccbe8');
      if (R() < .6) palm(x + (dx > 0 ? 4.6 : -4.6), z - 2.5, 5 + R() * 2); });
  });
  LV = 1;
  // 🏝️ île des Flamboyants (habitation) : tous les terrains à bâtir, rues, parc, pont
  LOTS.forEach((l, k) => { HOUSES.push({ ...l, wc: l.beach ? ['#fff3d6', '#bfe9ff', '#ffd6e0', '#d8f5c8', '#fff0b3', '#e3d0ff'][k % 6] : WALLS[k % WALLS.length], rc: l.beach ? '#3fb6c9' : ROOFS[k % ROOFS.length] }); mapR(l.cx, l.cz, l.beach ? 13 : 12, l.beach ? 13 : 12, l.beach ? '#f2d9a0' : '#d9c79a'); });
  // 🛣️ routes courbes (boucle des Flamboyants, bretelle du pont, corniche du Centre) : ruban de bitume, lignes, lampadaires
  const CURV = CURVES.map(C => { const P = C.pts, n = P.length, L = [], cum = [0]; const m = C.closed ? n : n - 1; for (let i = 0; i < m; i++) { const a = P[i], b = P[(i + 1) % n]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); } return { ...C, cum }; });
  const nearRoad = (x, z, m) => CURV.some(C => C.pts.some(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 < (m + C.w / 2) ** 2));
  const RDM = {}; /* matériaux des routes : bitume à partir du niveau 2, chemin de terre avant */
  const ROADM = (() => { const t = TEX.road.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshLambertMaterial({ map: t, normalMap: NTEX.road, normalScale: new THREE.Vector2(.7, .7) }); })();
  function ribbon(C, o0, o1, y, mtl, uv) { const P = C.pts, n = P.length, pos = [], uvs = [], idx = [], cnt = C.closed ? n + 1 : n;
    for (let i = 0; i < cnt; i++) { const p = P[i % n], a = P[Math.max(0, (C.closed ? i - 1 + n : i - 1)) % n] || p, b = P[Math.min(C.closed ? i + 1 : n - 1, i + 1) % n], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1, nx = -tz / l, nz = tx / l;
      const v = (C.cum[i] ?? C.cum[C.cum.length - 1]) / 6; pos.push(p[0] + nx * o0, y, p[1] + nz * o0, p[0] + nx * o1, y, p[1] + nz * o1); uvs.push(0, v, (o1 - o0) / 6, v); if (i) { const q = (i - 1) * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mtl); m.receiveShadow = true; scene.add(m); return m; }
  const WHITE = new THREE.MeshBasicMaterial({ color: '#e9e9e9', side: THREE.DoubleSide }); ROADM.side = THREE.DoubleSide;
  const PAVEM = (() => { const t = TEX.pave.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshLambertMaterial({ map: t, normalMap: NTEX.pave, side: THREE.DoubleSide }); })(), CURBM = new THREE.MeshLambertMaterial({ color: '#d9dbe0', side: THREE.DoubleSide });
  // 🛣️ RÉSEAU ROUTIER UNIFIÉ : rues du centre (quadrillage), routes courbes, raccords, route du circuit.
  //    Carrefours détectés automatiquement : plaque de bitume, marquages et trottoirs coupés proprement,
  //    passages piétons en ville, ligne « cédez le passage » sur la route secondaire. Marquages blancs (normes françaises).
  { const LINEM = new THREE.MeshLambertMaterial({ color: '#ecebe6', side: THREE.DoubleSide }); RDM.line = LINEM;
    const resample = (P, closed, st) => { const out = [], n = P.length, m = closed ? n : n - 1; for (let i = 0; i < m; i++) { const a = P[i], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(l / st)); for (let q = 0; q < k; q++) out.push([a[0] + (b[0] - a[0]) * q / k, a[1] + (b[1] - a[1]) * q / k]); } if (!closed) out.push(P[n - 1]); return out; };
    const NET = ROADNET;
    const addRoad = (P, closed, w, town, edge) => { const pts = resample(P, closed, 1.5), cum = [0]; for (let i = 1; i < pts.length + (closed ? 1 : 0); i++) { const a = pts[i - 1], b = pts[i % pts.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); } NET.push({ pts, closed, w, town, edge, cum }); };
    for (const g of GRID) { addRoad([[-80, g], [80, g]], false, 8.2, true, false); addRoad([[g, -80], [g, 80]], false, 8.2, true, false); }
    for (const C of CURVES) addRoad(C.pts, !!C.closed, C.w, false, true);
    { const K = CURVES[2].pts, hit = (fx, fz, dx, dz) => { for (let t = 0; t < 30; t += .5) { const x = fx + dx * t, z = fz + dz * t; if (K.some(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 < 9)) return t; } return null; };
      for (const g of GRID) for (const [fx, fz, dx, dz] of [[g, -80, 0, -1], [-80, g, -1, 0], [80, g, 1, 0]]) { if ((dx && Math.abs(g) === 80 && g > 0) || (dz && g === 0)) continue; if (CURVES.some(C => !C.closed && [C.pts[0], C.pts[C.pts.length - 1]].some(q => Math.hypot(q[0] - fx, q[1] - fz) < 3))) continue; /* déjà relié par une route courbe */ const t = hit(fx, fz, dx, dz); if (t === null) continue; addRoad([[fx, fz], [fx + dx * (t + 1.5), fz + dz * (t + 1.5)]], false, 8.2, true, false); } }
    /* --- carrefours --- */
    const near = (R, x, z) => { let bd = 1e9, bi = -1; R.pts.forEach(([px, pz], i) => { const d = (px - x) ** 2 + (pz - z) ** 2; if (d < bd) { bd = d; bi = i; } }); return [Math.sqrt(bd), bi]; };
    const dirAt = (R, i) => { const n = R.pts.length, a = R.pts[Math.max(0, i - 1)], b = R.pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const J = [], addJ = (x, z, rA, iA, rB, iB, minor) => { const dA = dirAt(rA, iA), dB = dirAt(rB, iB), sn = Math.max(.35, Math.abs(dA[0] * dB[1] - dA[1] * dB[0])), w = Math.max(rA.w, rB.w), R = Math.min(12, w / 2 / sn + 1.6);
      const ex = J.find(j => Math.hypot(j.x - x, j.z - z) < 6); if (ex) { ex.R = Math.max(ex.R, R); ex.roads.add(rA); ex.roads.add(rB); if (minor) ex.minor.add(minor); if (rA.town || rB.town) ex.town = true; return; }
      J.push({ x, z, R, roads: new Set([rA, rB]), minor: new Set(minor ? [minor] : []), town: rA.town || rB.town }); };
    for (let a = 0; a < NET.length; a++) for (let b = a + 1; b < NET.length; b++) { const A = NET[a], B = NET[b];
      A.pts.forEach(([x, z], i) => { const [d, j] = near(B, x, z); if (d < .8) { const pa = A.pts[i], pb = B.pts[j]; addJ((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, A, i, B, j); } }); }
    for (const A of NET) if (!A.closed) for (const ei of [0, A.pts.length - 1]) { const [x, z] = A.pts[ei]; for (const B of NET) { if (B === A) continue; const [d, j] = near(B, x, z); if (d < B.w / 2 + 2.5) { addJ(B.pts[j][0], B.pts[j][1], A, ei, B, j, A); break; } } }
    /* --- dessin --- */
    const inJ = (x, z, pad) => J.some(j => (j.x - x) ** 2 + (j.z - z) ** 2 < (j.R + pad) ** 2);
    const runs = (R, pad) => { const out = []; let cur = []; const n = R.pts.length, m = R.closed ? n + 1 : n; for (let i = 0; i < m; i++) { const p = R.pts[i % n]; if (inJ(p[0], p[1], pad)) { if (cur.length > 1) out.push(cur); cur = []; } else cur.push(i); } if (cur.length > 1) out.push(cur); return out; };
    const BK = new Map(), strip = (R, idxs, o0, o1, y, mtl) => { const n = R.pts.length, pts = idxs.map(i => R.pts[i % n]), cum = idxs.map(i => R.cum[i] ?? R.cum[R.cum.length - 1]); const m = ribbon({ pts, closed: false, cum }, o0, o1, y, mtl); scene.remove(m); if (!BK.has(mtl)) BK.set(mtl, []); BK.get(mtl).push(m.geometry); }; /* regroupés par matériau : quelques appels de dessin au lieu de centaines */
    NET.forEach((R, k) => { const y = .043 + (k % 5) * .0007, all = [...Array(R.pts.length + (R.closed ? 1 : 0)).keys()];
      strip(R, all, -R.w / 2, R.w / 2, y, ROADM);
      const pm = R.town ? 2.8 : .6;
      for (const run of runs(R, pm)) { if (R.edge) { strip(R, run, -R.w / 2 + .3, -R.w / 2 + .45, .056, LINEM); strip(R, run, R.w / 2 - .45, R.w / 2 - .3, .056, LINEM); }
        /* ligne centrale discontinue : 3 m de trait, 7 m d'espace (ville 2,5 / 4) */ const per = R.town ? 6.5 : 10, dl = R.town ? 2.5 : 3; let i0 = null;
        for (let q = 0; q < run.length; q++) { const c = R.cum[run[q]] ?? 0, on = (c % per) < dl; if (on && i0 === null) i0 = q; if ((!on || q === run.length - 1) && i0 !== null) { if (q - i0 >= 1) strip(R, run.slice(i0, q + 1), -.08, .08, .057, LINEM); i0 = null; } } }
      if (R.edge) for (const run of runs(R, 0)) for (const sd of [-1, 1]) { strip(R, run, sd * (R.w / 2 + .18), sd * (R.w / 2 + 1.15), .09, PAVEM); strip(R, run, sd * R.w / 2, sd * (R.w / 2 + .2), .13, CURBM); } });
    for (const [mtl, list] of BK) { const m = new THREE.Mesh(mergeGeometries(list), mtl); m.receiveShadow = true; scene.add(m); }
    const plateM = (() => { const t = TEX.road.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 6, 1 / 6); const n = NTEX.road.clone(); n.repeat.set(1 / 6, 1 / 6); return new THREE.MeshLambertMaterial({ map: t, normalMap: n, normalScale: new THREE.Vector2(.7, .7) }); })(); RDM.plate = plateM;
    const hull = P => { P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = []; for (const p of P) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); } for (const p of P.reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); } return lo.slice(0, -1).concat(up.slice(0, -1)); };
    const PLATES = [];
    LV = 5; /* passages piétons et cédez-le-passage */
    for (const j of J) { const corners = [], arms = [];
      for (const R of j.roads) { const [, ci] = near(R, j.x, j.z); for (const sg of [-1, 1]) { /* chaque branche du carrefour */ let i = ci; const n = R.pts.length; let ok = false;
          for (let s2 = 0; s2 < 40; s2++) { i += sg; if (R.closed) i = (i + n) % n; else if (i < 0 || i >= n) break; const p = R.pts[i]; if (Math.hypot(p[0] - j.x, p[1] - j.z) > j.R) { ok = true; break; } }
          if (!ok) continue; const p = R.pts[i], d = dirAt(R, i), ang = Math.atan2(d[0], d[1]), hw = R.w / 2 + .05;
          corners.push([p[0] + d[1] * hw, p[1] - d[0] * hw], [p[0] - d[1] * hw, p[1] + d[0] * hw]);
          const o = j.town ? 1.4 : .35, q0 = [p[0] + d[0] * sg * o, p[1] + d[1] * sg * o]; arms.push([R, d, ang, sg, q0]); } }
      for (const [R, d, ang, sg, q0] of arms) { if (arms.length < 3 || J.some(o => o !== j && Math.hypot(o.x - q0[0], o.z - q0[1]) < o.R + 3)) continue; /* pas de marquage sur une simple continuation ni dans un carrefour voisin */
          if (j.town) { for (let q = -R.w / 2 + .7; q <= R.w / 2 - .6; q += 1.05) box(q0[0] + d[1] * q, .058, q0[1] - d[0] * q, .55, .01, 2.2, '#f4f4f4', ang); }
          else if (j.minor.has(R)) { for (let q = -R.w / 2 + .5; q <= .1; q += .9) box(q0[0] - d[1] * q * sg, .058, q0[1] + d[0] * q * sg, .5, .01, .22, '#f4f4f4', ang);
            /* panneau « cédez le passage » (AB3a, triangle pointe en bas) à droite de la voie qui arrive */ const vx = -sg * d[0], vz = -sg * d[1], rx = -vz, rz = vx, sx = q0[0] + rx * (R.w / 2 + .9) - vx * .8, sz = q0[1] + rz * (R.w / 2 + .9) - vz * .8;
            if (onLand(sx, sz)) { cyl(sx, 0, sz, .04, 2.05, '#a9adb3'); giveWay(sx, 2.15, sz, Math.atan2(-vx, -vz)); } } }
      if (corners.length < 2) continue; /* plaque = bandes de chaque branche jusqu'au centre + un disque central (pas de grande dalle) */
      const geos = [new THREE.CircleGeometry(Math.max(...[...j.roads].map(r => r.w)) / 2 + .1, 24)];
      for (let q = 0; q + 1 < corners.length; q += 2) { const [a, b] = [corners[q], corners[q + 1]], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, ux = j.x - mx, uz = j.z - mz; const sh = new THREE.Shape(); [a, b, [b[0] + ux, b[1] + uz], [a[0] + ux, a[1] + uz]].forEach(([x, z], i) => i ? sh.lineTo(x - j.x, -(z - j.z)) : sh.moveTo(x - j.x, -(z - j.z))); sh.closePath(); geos.push(new THREE.ShapeGeometry(sh)); }
      for (const gg of geos) PLATES.push(gg.rotateX(-Math.PI / 2).translate(j.x, .05, j.z)); }
    LV = 1;
    { const m = new THREE.Mesh(mergeGeometries(PLATES.map(g => g.index ? g.toNonIndexed() : g)), plateM); m.receiveShadow = true; scene.add(m); }
  }
  LV = 5; /* lampadaires des routes courbes ; aux mêmes points : torches de bambou (1–2) et réverbères en fonte (3–4), avec leurs halos (LAMPS) ; rien avant l'âge d'or sur l'accès au circuit (circuit au niveau 8) */
  const curvLamp = (C, x, z, r) => { lamp(x, z, r); if (C.name === 'accès circuit') return; LV = 13; torch(x, z, true); LV = 35; oldLamp(x, z); LV = 5; };
  for (const C of CURV) { const P = C.pts, n = P.length;
    let lacc = 0; for (let i = 0; i < (C.closed ? n : n - 1); i++) { const a = P[i], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); lacc += l; if (lacc < 22) continue; const tx = (b[0] - a[0]) / (l || 1), tz = (b[1] - a[1]) / (l || 1);
      for (const sd of [1, -1]) { const x = a[0] - tz * sd * (C.w / 2 + .7), z = a[1] + tx * sd * (C.w / 2 + .7); if (!onLand(x, z) || HOUSES.some(h => Math.hypot(h.cx - x, h.cz - z) < 8.6) || nearRoad(x, z, -1.5) || ROADNET.some(R => R.pts.some(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 < (R.w / 2 + .3) ** 2))) continue; curvLamp(C, x, z, Math.atan2(sd * tx, sd * tz)); lacc = 0; break; } } }
  LV = 7; /* terrains de plage */
  // sable sous les terrains de plage
  for (const h of HOUSES) if (h.beach) { const t = TEX.sand.clone(); t.repeat.set(1.6, 1.6); const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: t })); m.position.set(h.cx, -.002, h.cz); m.rotation.y = h.rot; scene.add(m); }
  LV = 1;
  // ⛰️ « La Soufrière » : vrai volcan antillais — large base couverte de forêt tropicale, savane d'altitude, dôme de lave
  //    nu et raide au sommet (roche grise et ocre, soufre jaune), fumerolles qui fument et chapeau de nuages
  const VOLC_H = (() => { const V = VOLCAN, H = V.h * .72 + 4, rad = a => V.r * 1.2 * (1 + .05 * Math.sin(a * 3 + 1) + .03 * Math.sin(a * 7 + 2) + .015 * Math.sin(a * 13)); /* base large (piémont) qui s'arrête avant la route du Tour du Volcan */
    const prof = t => { const u = Math.min(1, t), ss = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k); if (u < .3) return .6 + .35 * ss((u - .1) / .2); if (u < .35) return .95; return .95 * Math.pow((1 - u) / .65, 1.55); }; /* vrai volcan : cône aux flancs creusés, sommet plat (rebord) et cratère creux au milieu (fond à 60 % de la hauteur) */
    const rav = (a, t) => (t > .3 && t < .97 ? Math.sin(Math.PI * (t - .3) / .67) : 0) * (Math.pow(Math.abs(Math.sin(a * 8 + t * 3.2 + 1)), 10) * .08 + Math.pow(Math.abs(Math.sin(a * 13 - t * 4.5)), 14) * .045);
    const fiss = (a, t) => t < .3 ? .07 * Math.pow(Math.abs(Math.sin(a * 3 + .6)), 40) * Math.min(1, (.3 - t) * 8) : 0; /* fractures radiales du dôme */
    const bump = (a, t) => .025 * Math.sin(a * 17 + t * 21) * Math.sin(t * 29 - a * 5) + .02 * Math.sin(a * 31 + t * 9) + (t < .18 ? .035 * Math.sin(a * 23) * Math.sin(t * 70) : 0);
    const CONES = [[.42, .36, .2, .33, 'L’Échelle'], [-.38, .52, .16, .22, 'La Citerne']]; /* cônes voisins (position relative, rayon, hauteur) avec petit cratère */
    const cone = (a, t) => { let h = 0; const x = Math.cos(a) * t, z = Math.sin(a) * t; for (const [cx, cz, cr, ch] of CONES) { const d = Math.hypot(x - cx, z - cz) / cr; if (d < 1) { const c = Math.pow(1 - d, 1.3) - (d < .28 ? .35 * (1 - d / .28) : 0); h = Math.max(h, ch * c); } } return h; };
    const hAt = (a, t) => t >= 1 ? -.3 : Math.max(-.3, H * (Math.max(prof(t), prof(t) * .6 + cone(a, t)) - rav(a, t) - fiss(a, t) + bump(a, t) * Math.min(1, t * 3) * (1 - t)) - .3 * t * t);
    const at = (x, z) => { const dx = x - V.x, dz = z - V.z, a = Math.atan2(dz, dx); return hAt(a, Math.hypot(dx, dz) / rad(a)); };
    const G = { NR: 56, NS: 220 }; /* résolution du maillage (fixée plus bas), pour retrouver la hauteur exacte de la surface affichée */
    const meshY = (x, z) => { const dx = x - V.x, dz = z - V.z; let a = Math.atan2(dz, dx); if (a < 0) a += Math.PI * 2; const fj = a / (Math.PI * 2) * G.NS, j0 = Math.floor(fj) % G.NS, j1 = (j0 + 1) % G.NS, fa = fj - Math.floor(fj), A0 = j0 / G.NS * Math.PI * 2, A1 = j1 / G.NS * Math.PI * 2;
      const t = Math.hypot(dx, dz) / rad(a); if (t >= 1) return -.3; const fi = G.NR * Math.pow(t, 1 / 1.35), i0 = Math.floor(fi), fr = fi - i0, i1 = Math.min(G.NR, i0 + 1), h = (i, aa) => i === 0 ? hAt(0, 0) + .2 : hAt(aa, Math.pow(i / G.NR, 1.35));
      return (1 - fr) * ((1 - fa) * h(i0, A0) + fa * h(i0, A1)) + fr * ((1 - fa) * h(i1, A0) + fa * h(i1, A1)); };
    const surf = (x, z) => Math.max(at(x, z), meshY(x, z));
    return { H, rad, hAt, at, prof, rav, CONES, G, meshY, surf }; })(); VOLC_REF = VOLC_H;
  /* fond du cratère : croûte sombre fissurée puis lave rougeoyante au centre */
  const LAVA = (() => { const V = VOLCAN, y = VOLC_H.surf(V.x, V.z) + .25, g = new THREE.Group();
    const crust = new THREE.Mesh(new THREE.CircleGeometry(10.5, 40), new THREE.MeshLambertMaterial({ color: '#2a2420' })); crust.rotation.x = -Math.PI / 2; crust.position.set(V.x, y, V.z); g.add(crust);
    const lava = new THREE.Mesh(new THREE.CircleGeometry(6, 40), new THREE.MeshBasicMaterial({ color: '#ff5a14' })); lava.rotation.x = -Math.PI / 2; lava.position.set(V.x, y + .06, V.z); g.add(lava);
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2 + .3, L = 2.5 + (k % 3), c = new THREE.Mesh(new THREE.PlaneGeometry(.35, L), new THREE.MeshBasicMaterial({ color: '#ff7a1a' })); c.rotation.x = -Math.PI / 2; c.rotation.z = -a; c.position.set(V.x + Math.cos(a) * (6 + L / 2), y + .04, V.z + Math.sin(a) * (6 + L / 2)); g.add(c); } /* fissures de lave dans la croûte */
    const glow = new THREE.PointLight('#ff6a20', 30, 28, 1.6); glow.position.set(V.x, y + 3, V.z); g.add(glow); scene.add(g); return lava; })();
  { const V = VOLCAN, VH = VOLC_H, NR = PC ? 56 : 30, NS = PC ? 220 : 110, _g = (VH.G.NR = NR, VH.G.NS = NS), pos = [], col = [], idx = [], tc = new THREE.Color(), hx = s => new THREE.Color(s);
    const C = { f1: hx('#30702f'), f2: hx('#3d8337'), f3: hx('#4e9241'), sav: hx('#7a8a47'), sav2: hx('#8f8a58'), rock: hx('#7b7064'), rock2: hx('#8e8a84'), ox: hx('#8a5a3e'), sul: hx('#d8c24c'), ash: hx('#c9c3b5'), lich: hx('#a85f36'), lich2: hx('#b9823f'), dark: hx('#55504b') };
    const vent = [[Math.PI * .5, .1], [Math.PI * .62, .14], [Math.PI * .1, .16]]; /* gouffre Tarissan, gouffre Dupuy, fumerolles Lacroix (côté sud) */ /* Cratère Sud et fumerolles du centre (angle, distance relative) */
    pos.push(V.x, VH.hAt(0, 0) + .2, V.z); col.push(C.rock.r, C.rock.g, C.rock.b);
    for (let i = 1; i <= NR; i++) { const t = Math.pow(i / NR, 1.35); for (let j = 0; j < NS; j++) { const a = j / NS * Math.PI * 2, r = VH.rad(a) * t, x = V.x + Math.cos(a) * r, z = V.z + Math.sin(a) * r, h = VH.hAt(a, t), k = h / VH.H;
        const n1 = Math.sin(a * 23 + t * 17) * Math.sin(a * 7 - t * 31), n2 = Math.sin(a * 41 + t * 53);
        tc.copy(C.f1).lerp(n1 > 0 ? C.f2 : C.f3, Math.abs(n1));
        if (k > .5) tc.lerp(n2 > 0 ? C.sav : C.sav2, Math.min(1, (k - .5 + n1 * .03) / .1)); /* végétation rabougrie */
        if (k > .58) tc.lerp(n1 > 0 ? C.lich : C.lich2, Math.min(.85, (k - .58 + n2 * .02) / .08)); /* tapis de lichens et mousses orangés */
        if (t < .3 && k > .62) tc.lerp(n1 > .5 ? C.dark : (n2 > 0 ? C.rock : C.rock2), Math.min(1, (.3 - t) / .05)); /* dôme de lave nu */
        const rv = VH.rav(a, t); if (rv > .02) tc.multiplyScalar(1 - Math.min(.35, rv * 3)); /* ravines plus sombres */
        for (const [va, vd] of vent) { const vx = Math.cos(va) * vd, vz = Math.sin(va) * vd, d = Math.hypot(Math.cos(a) * t - vx, Math.sin(a) * t - vz); if (d < .09) tc.lerp(d < .04 ? C.sul : C.ash, (1 - d / .09) * .85); }
        tc.multiplyScalar(.93 + .14 * (.5 + .5 * n2)); pos.push(x, h, z); col.push(tc.r, tc.g, tc.b); } }
    for (let j = 0; j < NS; j++) idx.push(0, 1 + (j + 1) % NS, 1 + j);
    for (let i = 1; i < NR; i++) for (let j = 0; j < NS; j++) { const a = 1 + (i - 1) * NS + j, b = 1 + (i - 1) * NS + (j + 1) % NS, c = a + NS, d = b + NS; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    { const uv = []; for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] / 9, pos[i + 2] / 9 + pos[i + 1] / 14); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); }
    /* texture « canopée » : couronnes d'arbres serrées vues de loin (claires au sommet, ombre en bas) */
    const cc = document.createElement('canvas'); cc.width = cc.height = 512; { const q = cc.getContext('2d'); q.fillStyle = '#ababab'; q.fillRect(0, 0, 512, 512); for (let i = 0; i < 1400; i++) { const x = R() * 512, y = R() * 512, r = 6 + R() * 16; for (const [ox, oy] of [[0, 0], [512, 0], [-512, 0], [0, 512], [0, -512]]) { const gr = q.createRadialGradient(x + ox - r * .3, y + oy - r * .35, r * .1, x + ox, y + oy, r); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.6, 'rgba(205,205,205,.9)'); gr.addColorStop(1, 'rgba(110,110,110,0)'); q.fillStyle = gr; q.beginPath(); q.arc(x + ox, y + oy, r, 0, 6.29); q.fill(); } } }
    const ct = new THREE.CanvasTexture(cc); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.anisotropy = 8;
    const vm = new THREE.MeshStandardMaterial({ vertexColors: true, map: ct, roughness: .96, metalness: 0 }); /* en haut : vraie texture de roche volcanique (lichens, alvéoles) à la place de la canopée */
    vm.onBeforeCompile = sh => { sh.uniforms.rockMap = { value: ROCKT }; sh.uniforms.rockN = { value: NTEX.rock };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvMW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMW; uniform sampler2D rockMap;').replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 rk = texture2D(rockMap, vMW.xz / 7.0 + vMW.y / 11.0).rgb; float rf = smoothstep(${(VH.H * .5).toFixed(1)}, ${(VH.H * .66).toFixed(1)}, vMW.y); diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb * rk * 1.9, rf); }`); };
    const m = new THREE.Mesh(g, vm); m.castShadow = m.receiveShadow = true; scene.add(m);
    /* forêt tropicale dense sur les pentes (jusqu'à la savane d'altitude) */
    for (let k = 0; k < (PC ? 200 : 80); k++) { const a = R() * 6.28, t = .4 + Math.pow(R(), .7) * .58, x = V.x + Math.cos(a) * VH.rad(a) * t, z = V.z + Math.sin(a) * VH.rad(a) * t, y = VH.at(x, z); if (y / VH.H > .42 + R() * .12 || VH.rav(a, t) > .04 || y > VH.prof(t) * VH.H * .6 + 2) continue; const q = R(), kd = y / VH.H < .22 ? (q < .35 ? 'gommier' : q < .65 ? 'mango' : q < .85 ? 'breadfruit' : 'fern') : (q < .55 ? 'fern' : q < .8 ? 'mango' : 'bush'); TREES.push([x, z, (kd === 'gommier' ? .8 : .65) + R() * .45, kd, R() * 6.28, y - .3]); }
    /* sous-bois de la forêt dense humide : fougères arborescentes « particulièrement abondantes » (Parc national) sur le milieu des pentes */
    for (let k = 0; k < (PC ? 260 : 90); k++) { const a = R() * 6.28, t = .45 + R() * .45, x = V.x + Math.cos(a) * VH.rad(a) * t, z = V.z + Math.sin(a) * VH.rad(a) * t, y = VH.surf(x, z); if (y / VH.H > .52 || VH.rav(a, t) > .05) continue; TREES.push([x, z, .7 + R() * .5, 'fern', R() * 6.28, y - .2]); }
    for (let k = 0; k < (PC ? 60 : 25); k++) { const a = R() * 6.28, t = .25 + R() * .25, x = V.x + Math.cos(a) * VH.rad(a) * t, z = V.z + Math.sin(a) * VH.rad(a) * t, y = VH.at(x, z); if (y / VH.H < .44 || y / VH.H > .58) continue; TREES.push([x, z, .3 + R() * .2, R() < .7 ? 'bush' : 'bushF', R() * 6.28, y - .15]); }
    for (const [cx, cz, , , nm] of VH.CONES) LABELS.push([V.x + cx * V.r, V.z + cz * V.r, '⛰️ ' + nm]);
    /* fumerolles et chapeau de nuages : sprites doux animés */
    const sc = document.createElement('canvas'); sc.width = sc.height = 64; { const q = sc.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.45, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64); }
    const st = new THREE.CanvasTexture(sc);
    for (const [va, vd] of vent) { const bx = V.x + Math.cos(va) * vd * V.r, bz = V.z + Math.sin(va) * vd * V.r, by = VOLC_H.at(bx, bz); for (let k = 0; k < (PC ? 16 : 8); k++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, color: '#f2efe8', transparent: true, depthWrite: false, opacity: 0 })); sp.userData = { bx, by, bz, ph: k / (PC ? 16 : 8), sp: .05 + R() * .03 }; scene.add(sp); STEAM.push(sp); } }
    for (let k = 0; k < (PC ? 14 : 7); k++) { const a = k / (PC ? 14 : 7) * 6.28 + R(), r = V.r * (.15 + R() * .25), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, color: '#ffffff', transparent: true, depthWrite: false, opacity: .55 + R() * .2 })); const s = 14 + R() * 12; sp.scale.set(s * 1.6, s * .7, 1); sp.position.set(V.x + Math.cos(a) * r, VH.H + 1 + R() * 4, V.z + Math.sin(a) * r); sp.userData = { cloud: 1, a, r, y: sp.position.y, w: .01 + R() * .01 }; scene.add(sp); STEAM.push(sp); }
    MAPR.push([V.x - V.r * 1.1, V.z - V.r * 1.1, V.r * 2.2, V.r * 2.2, '#4f8f48', 1], [V.x - V.r * .4, V.z - V.r * .4, V.r * .8, V.r * .8, '#8a7a66', 1]);
    LABELS.push([V.x, V.z, '⛰️ La Soufrière']);
    /* 🥾 La Soufrière « par le Pas du Roy », reproduit d'après la fiche du Parc national de la Guadeloupe :
       parking des Bains Jaunes (950 m) et son bassin, sentier pavé du Pas du Roy (passerelle sur la Ravine à Vache), Savane à Mulets (1142 m),
       puis chemin caillouteux qui grimpe en lacets (marches en bois, Grande Faille), plateau sommital, abri et sommet « La Découverte » (1467 m).
       Balisage PR jaune de la FFRandonnée (rectangle jaune = bonne direction, flèche = changement de direction), poteaux directionnels à lames jaune d'or,
       panneau de départ, balises de secours numérotées, barrières et panneaux « gaz toxiques » autour des gouffres. */
    LV = 6; /* sentier et parking des Bains Jaunes */
    { const a0 = .35, N = 900, pts = [], hy = (x, z) => Math.max(0, VH.surf(x, z)), at = u => pts[Math.min(N, Math.max(0, Math.round(u * N)))];
      for (let k = 0; k <= N; k++) { const u = k / N, t = .94 - u * .89, /* départ au pied du piémont, avant la route */ a = a0 + u * Math.PI * 2.3 + Math.sin(u * 40) * .05 * (1 - u); pts.push([V.x + Math.cos(a) * VH.rad(a) * t, V.z + Math.sin(a) * VH.rad(a) * t]); }
      const dirAt = i => { const q = pts[Math.min(N, i + 1)], r = pts[Math.max(0, i - 1)], l = Math.hypot(q[0] - r[0], q[1] - r[1]) || 1; return [(q[0] - r[0]) / l, (q[1] - r[1]) / l]; };
      const U_SAV = .4, U_PLAT = .93; /* Savane à Mulets, plateau du sommet */
      const pos = [], idx = [], col = [], cPave = [new THREE.Color('#8d8880'), new THREE.Color('#77736c')], cDirt = [new THREE.Color('#8a6a4c'), new THREE.Color('#6f5640')], cRock = [new THREE.Color('#7a746c'), new THREE.Color('#5f5a54')];
      for (let i = 0; i <= N; i++) { const u = i / N, p = pts[i], [tx, tz] = dirAt(i), wdt = u < U_SAV ? 1.25 : .95, nx = -tz * wdt, nz = tx * wdt, pal = u < U_SAV ? cPave : u < .62 ? cDirt : cRock;
        for (const sd of [-1, 1]) { const x = p[0] + nx * sd, z = p[1] + nz * sd; pos.push(x, hy(x, z) + .14, z); const c = pal[((i >> 1) + (sd > 0 ? 1 : 0)) % 2]; col.push(c.r, c.g, c.b); }
        if (i) { const b = (i - 1) * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
      const tm = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })); tm.receiveShadow = true; scene.add(tm);
      /* poteau directionnel (lames jaune d'or en flèche, bague avec le lieu-dit et l'altitude) */
      const post = (u, place, alt, blades) => { const i = Math.round(u * N), p = pts[i], [tx, tz] = dirAt(i), x = p[0] - tz * 2.2, z = p[1] + tx * 2.2, y = hy(x, z), face = Math.atan2(-tx, -tz);
        cyl(x, y, z, .09, 2.3, '#7a5534'); plate((G, W, H) => { G.fillStyle = '#4a3322'; G.fillRect(0, 0, W, H); G.fillStyle = '#fff'; G.textAlign = 'center'; G.textBaseline = 'middle'; fitText(G, place, W * .92, H * .42, 800); G.fillText(place, W / 2, H * .34); fitText(G, alt, W * .9, H * .36, 700); G.fillText(alt, W / 2, H * .74); }, x - tx * .1, y + 2.15, z - tz * .1, .9, .32, face);
        blades.forEach(([txt, dir], k) => { const ry = face + (dir === 'up' ? 0 : dir === 'back' ? Math.PI : 0), w = 1.3, h = .26; arrowPlate(txt, x - tx * .12 * (dir === 'back' ? -1 : 1), y + 1.85 - k * .32, z - tz * .12 * (dir === 'back' ? -1 : 1), w, h, ry, 1, '#f2c230', '#2a2418', '#2a2418'); }); };
      /* parking des Bains Jaunes, bassin d'eau chaude, panneau de départ */
      { const r = VH.rad(a0) * 1.2, cx = V.x + Math.cos(a0) * r, cz = V.z + Math.sin(a0) * r, ry = Math.atan2(Math.cos(a0), Math.sin(a0));
        texPlane(TEX.road, cx, .03, cz, 12, 8, 6).rotation.y = 0; for (let k = -2; k <= 2; k++) box(cx + k * 2.4, .035, cz - 1, .1, .01, 3.6, '#f4f4f4'); mapR(cx, cz, 12, 8, '#cfd3da');
        const bx = cx + Math.cos(a0 + 1.6) * 7, bz = cz + Math.sin(a0 + 1.6) * 7; for (const [ox, oz, w2, d2] of [[0, -1.6, 5, .3], [0, 1.6, 5, .3], [-2.35, 0, .3, 3.5], [2.35, 0, .3, 3.5]]) box(bx + ox, 0, bz + oz, w2, .55, d2, '#8c847a'); box(bx, .05, bz, 4.4, .3, 2.9, '#b9a85e'); /* bassin en pierre, eau chaude ferrugineuse */ LABELS.push([bx, bz - 4, '♨️ Bains Jaunes']);
        const s0 = pts[0], [t0x, t0z] = dirAt(0); const px = s0[0] - t0z * 2.6, pz = s0[1] + t0x * 2.6, pr = Math.atan2(-t0x, -t0z);
        for (const d of [-.85, .85]) box(px + Math.cos(pr) * d, 0, pz - Math.sin(pr) * d, .12, 2.1, .12, '#6b4a2e');
        plate((G, W, H) => { G.fillStyle = '#1f4d2b'; G.fillRect(0, 0, W, H); G.fillStyle = '#f2c230'; G.fillRect(0, 0, W, H * .17); G.fillStyle = '#1f2a18'; G.textAlign = 'left'; G.textBaseline = 'middle'; fitText(G, 'Parc national de la Guadeloupe', W * .9, H * .1, 800); G.fillText('Parc national de la Guadeloupe', W * .04, H * .09);
          G.fillStyle = '#fff'; const L2 = [['LA SOUFRIÈRE par le Pas du Roy', .11, 900], ['Départ : Bains Jaunes · 950 m', .075, 700], ['Aller-retour 6 km · 4 h 30 · +510 m', .075, 700], ['Difficulté : difficile · Balisage jaune', .075, 700], ['⚠ Gaz soufrés très toxiques au sommet :', .07, 800], ['ne franchissez pas les barrières.', .07, 700], ['Cratères : guide de montagne obligatoire.', .07, 700]];
          let yy = H * .26; for (const [t, sz, wt] of L2) { fitText(G, t, W * .92, H * sz, wt); G.fillText(t, W * .04, yy); yy += H * (sz + .028); } }, px + Math.sin(pr) * .05, 1.55, pz + Math.cos(pr) * .05, 1.6, 1.1, pr, 512);
        box(px - Math.sin(pr) * .02, .95, pz - Math.cos(pr) * .02, 1.7, 1.2, .04, '#4a3322', pr); } /* dos du panneau */
      } } /* (sentier sans objets sur les pentes : seulement le chemin, le parking et le panneau de départ) */
  LV = 1;
  function stepSteam(t) { for (const sp of STEAM) { const u = sp.userData; if (u.cloud) { const a = u.a + t * u.w; if (u.o0 === undefined) u.o0 = sp.material.opacity; const dS = Math.hypot(me.x - VOLCAN.x, me.z - VOLCAN.z); sp.material.opacity = u.o0 * Math.min(1, Math.max(.12, (dS - 15) / 45)); /* on voit quand même le sommet quand on y est */ sp.position.set(VOLCAN.x + Math.cos(a) * u.r, u.y + Math.sin(t * .2 + u.a) * .8, VOLCAN.z + Math.sin(a) * u.r); continue; }
    const f = (u.ph + t * u.sp) % 1, s = 2 + f * 7; sp.position.set(u.bx + f * 7 + Math.sin(t * .7 + u.ph * 9) * .8, u.by + .5 + f * 16, u.bz + f * 2); sp.scale.set(s, s, 1); sp.material.opacity = Math.min(1, f * 6) * (1 - f) * .5; } }
  // croix au bout de la pointe de l'est
  box(328, 0, 66, .5, 6, .5, '#ffffff'); box(328, 4.2, 66, 2.6, .5, .5, '#ffffff'); solid(328, 66, 1, 1); LABELS.push([318, 76, '✝️ Pointe des Châteaux']);
  // pont entre l'île du Centre et l'île des Flamboyants

  LABELS.push([-190, 30, '🏘️ Quartier des Flamboyants']); LABELS.push([-200, 76, '🏠 boulevard du Lagon']); LABELS.push([-196, -60, '🏠 rue des Flamboyants']); LABELS.push([-440, 100, '🏖️ Plage des Raisins-Clairs']); LABELS.push([0, -60, '🏙️ Centre-ville']); LABELS.push([-200, 132, '🐠 Lagon et récif']); LABELS.push([-205, -106, '🌿 Mangrove']); LABELS.push([-370, -98, '🛣️ Tour du Volcan']);
  // ---------------------------------------------------------------- quartier commerçant (1,0) : Mode Caraïbes, agence immobilière, station-service
  LV = 3; /* Mode Caraïbes */
  building({ x: -28, z: -52, w: 10, d: 8, h: 5, col: '#ff8fb1', floors: 1, model: ['town', 'mode'], sign: ['MODE CARAÏBES', '#2b1b3b', '#ffd84a'], tint: { wall: '#ff8fb1' }, label: '👕 Mode Caraïbes', mapCol: '#ffb3c8', win: 'ew' });
    if (!TM('mode')) { glowBox(-28, .2, -47.97, 8.4, 3.6, .1, '#bfe6ff'); sign('MODE CARAÏBES', -28, 4.4, -47.85, 7, .9, 0, '#2b1b3b', '#ffd84a'); }
    if (!TM('mode')) { for (let i = 0; i < 3; i++) { const x = -31 + i * 3; cyl(x, .2, -48.6, .06, 1.6, '#888', 1); ball(x, 2, -48.6, .3, '#c58c5c'); box(x, .9, -48.6, .7, .9, .4, ['#e53945', '#ffd84a', '#3b7bff'][i]); } }
  LV = 3; /* agence immobilière */
  building({ x: -13, z: -52, w: 8, d: 8, h: 5.5, col: '#cfe7f5', floors: 2, model: ['town', 'agence'], sign: ['AGENCE IMMOBILIÈRE', '#ffffff', '#1b3b5a'], tint: { wall: '#cfe7f5' }, label: '🏠 Agence immobilière', mapCol: '#cfe7f5', win: 'sew' }); if (!TM('agence')) sign('AGENCE IMMOBILIÈRE', -13, 4.9, -47.85, 6, .7, 0, '#1f4f7a', '#ffffff');
  // station-service, à l'arrière du pâté (côté rue nord)
  LV = 45; /* station de l'âge colonial (niveau 4) : 2 pompes à essence anciennes à globe, cabane en bois au toit de tôle */
  box(-20, .15, -70, 12, .05, 7, '#a89a80'); for (const dx of [-2.2, 2.2]) { const px = -20 + dx; box(px, .2, -71, .8, .25, .8, '#5a5a5a'); cyl(px, .45, -71, .26, 2, '#c0283a'); box(px, 1.2, -70.73, .34, .4, .04, '#f4ecd8'); glowBox(px, 2.45, -71, .42, .42, .42, '#fff2c8'); box(px, 2.87, -71, .2, .12, .2, '#c0283a'); box(px + .3, 1, -71, .06, .9, .06, '#1b1b1b'); solid(px, -71, 1, .8); }
  box(-29, .15, -68, 5, 2.7, 5, '#b07a46'); roof4(-29, 2.85, -68, 6, 6, 1.1, '#9aa0a8'); box(-29, .15, -65.47, 1.2, 2.1, .06, '#6b4420'); sign('ESSENCE · PÉTROLE', -29, 2.25, -65.42, 3.2, .45, 0, '#f4ecd8', '#7a1f1f'); solid(-29, -68, 5, 5);
  LV = 4; mapR(-20, -70, 13, 8, '#ffd0d0'); LABELS.push([-20, -71, '⛽ Station']);
  LV = 5; /* station-service moderne (auvent, pompes, boutique) : âge moderne */
  box(-20, .15, -70, 12, .05, 7, '#8a8f99'); for (const [dx, dz] of [[-5, -2.5], [5, -2.5], [-5, 2.5], [5, 2.5]]) cyl(-20 + dx, .2, -70 + dz, .2, 4.4, '#e8e8e8', 1);
  box(-20, 4.6, -70, 13, .6, 8, '#e53945'); box(-20, 4.5, -70, 13.2, .15, 8.2, '#ffffff'); sign('⛽ STATION', -20, 4.9, -65.95, 4, .55, 0, '#e53945', '#ffffff');
  for (const dx of [-2.2, 2.2]) { box(-20 + dx, .2, -71, .9, 1.7, .6, '#f4f4f4'); glowBox(-20 + dx, 1.2, -70.69, .6, .35, .03, '#7fe3a0'); box(-20 + dx, .2, -71, 1.2, .2, 1.2, '#c9ccd4'); solid(-20 + dx, -71, 1, .8); }
  box(-29, .15, -68, 5, 3, 5, '#f4f1ea'); glowBox(-29, .4, -65.47, 3.6, 2, .05, '#bfe6ff'); sign('BOUTIQUE', -29, 2.6, -65.4, 3, .45, 0, '#e53945', '#ffffff'); solid(-29, -68, 5, 5);
  LV = 45; /* stands de la plage à l'âge colonial : étals en bois (life.glb etal_colonial), repli en charrette-étal */
  for (const [, , , x, z] of STANDS.slice(3)) { if (!gModel('life', 'etal_colonial', x, z + 2.6, Math.PI)) { box(x, .5, z + 2.6, 3.4, .9, 1.8, '#a8743f'); for (const dx of [-1.2, 1.2]) add('op', UNIT.cyl, x + dx, .5, z + 3.6, 1, .12, 1, '#6b4420', 0, 0, Math.PI / 2); for (const dx of [-1.6, 1.6]) cyl(x + dx, 1.4, z + 2, .05, 1.4, '#6b4420'); add('op', UNIT.box, x, 2.8, z + 2.3, 3.8, .08, 2.2, '#e8d8b0', 0, .15); } solid(x, z + 2.6, 3.4, 1.8); }
  LV = 5; /* food trucks : âge moderne */
  // stands : 3 étals du marché (déjà construits) + 3 food trucks sur la plage
  for (const [k, e, n, x, z] of STANDS.slice(3)) { box(x, 0, z + 2.6, 5, 2.6, 2.4, ['#ffffff', '#ffd84a', '#7fd6ff'][STANDS.findIndex(q => q[0] === k) - 3]); box(x, 2.6, z + 2.6, 5.1, .6, 2.5, '#e53945');
    add('op', UNIT.box, x, 2.2, z + 1.2, 5, .08, 1.3, '#ff5c8a', 0, .3); glowBox(x, 1, z + 1.39, 3.4, 1.2, .05, '#ffe9a8'); for (const dx of [-1.6, 1.6]) add('op', UNIT.cyl, x + dx, .4, z + 3.6, .8, .3, .8, '#151515', 0, 0, Math.PI / 2); solid(x, z + 2.6, 5, 2.4); }
  LV = 1;
  // ---------------------------------------------------------------- végétation tropicale : hibiscus, bougainvilliers, bananiers
  function hibiscus(x, z, s2 = 1) { if (MODELS.trees) { TREES.push([x, z, s2 * 1.1, R() < .7 ? 'bushF' : 'bush', R() * 6.28]); solid(x, z, 1.2 * s2, 1.2 * s2); return; } const fl = ['#ff3b5c', '#ff8a3d', '#ffd84a', '#ff5cc8', '#ffffff'][Math.floor(R() * 5)]; ball(x, .5 * s2, z, .7 * s2, '#2f8f3a', .8); ball(x + .45 * s2, .55 * s2, z + .2, .5 * s2, '#3a9e42', .8); ball(x - .4 * s2, .45 * s2, z - .2, .45 * s2, '#2a7f34', .8);
    for (let i = 0; i < 7; i++) { const a = i * 2.4, rr = .55 * s2; ball(x + Math.cos(a) * rr, .45 * s2 + (i % 3) * .2 * s2, z + Math.sin(a) * rr, .13 * s2, fl); } solid(x, z, 1.2 * s2, 1.2 * s2); }
  function banana(x, z, h = 3.2) { if (MODELS.trees && MODELS.trees.scene.getObjectByName('banana')) { TREES.push([x, z, h / 3.2, 'banana', R() * 6.28]); solid(x, z, .7, .7); return; } /* bananier Blender (trees.glb), formes simples en secours */ for (let i = 0; i < 4; i++) add('op', UNIT.cyl6, x, h / 4 * (i + .5), z, .36 - i * .05, h / 4 + .02, .36 - i * .05, i % 2 ? '#7a8a3a' : '#6b7a30');
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + R() * .4, L = 2.6 + R() * .7, n = 6; for (let k = 0; k < n; k++) { const t = (k + .5) / n, cx = x + Math.cos(a) * L * t, cz = z + Math.sin(a) * L * t, cy = h + .9 * t - 1.5 * t * t;
        const w = .62 * Math.sin(Math.PI * (t * .9 + .08)); add('op', UNIT.box, cx, cy, cz, L / n + .04, .025, w, ['#3f9c3a', '#4aa83f', '#56b546', '#62bf4e', '#6fc756', '#7ccf60'][k], -a, (k % 2 ? .25 : -.25), .6 - t * 1.9); } add('op', UNIT.box, x + Math.cos(a) * L * .5, h + .1, z + Math.sin(a) * L * .5, L, .04, .05, '#8aa04a', -a, 0, .05); } solid(x, z, .7, .7); }
  for (const [i, j] of [[0, 0], [3, 0], [0, 2], [0, 3], [1, 3], [2, 3], [3, 3]]) { const cx = -60 + 40 * i, cz = -60 + 40 * j; hibiscus(cx - 12.3, cz + 12.3, .9); hibiscus(cx + 12.3, cz + 12.3, .9); hibiscus(cx, cz - 12.4, .8); banana(cx + 12.2, cz - 12.2); }
  for (const [x, z] of [[11, 26], [29, 13], [24, 31], [8, 14], [-31, 33], [-9, 33]]) hibiscus(x, z, 1.1);
  for (let t = -95; t <= 95; t += 19) { banana(t + 4, 89.5, 2.8 + R()); hibiscus(t - 3, 89, .9); }
  for (const [x, z] of [[-32, -8], [-8, -32], [-74, -14], [-45, -14], [6, -8], [33, -33]]) hibiscus(x, z, .85);
  LV = 5; /* mobilier urbain, parkings */
  // ---------------------------------------------------------------- mobilier urbain
  function planter(x, z) { box(x, .14, z, 1.4, .6, 1.4, '#9a9fa8'); box(x, .74, z, 1.2, .05, 1.2, '#5a3a24'); tree(x, z, .55, R() < .5 ? 'flamboyant' : 'mango'); }
  function bin(x, z) { cyl(x, .14, z, .3, .9, '#2f7d4a', 1); cyl(x, 1.04, z, .33, .08, '#25603a', 1); solid(x, z, .6, .6); }
  for (const [i, j] of [[1, 1], [0, 1], [2, 1], [2, 0], [3, 1]]) { const cx = -60 + 40 * i, cz = -60 + 40 * j; for (const d of [-9, 0, 9]) { if ((i === 1 && d === 0) || (i === 0 && j === 1 && civN('marche_moderne'))) continue; planter(cx + d, cz + 12.2); } /* pas de jardinière sous la halle du marché (civique.glb) */
    bin(cx + 12.5, cz + 12.5); bin(cx - 12.5, cz + 12.5); }
  // abribus devant la mairie (point d'arrivée)
  box(-11, .16, -5.2, 4.6, .12, 1.6, '#8a8f99'); for (const dx of [-2.1, 2.1]) box(-11 + dx, .28, -5.8, .1, 2.5, .1, '#3a3f4a'); glowBox(-11, .6, -5.95, 4.2, 1.8, .05, '#bfe6ff'); box(-11, 2.78, -5.3, 4.8, .12, 1.8, '#2c4fa3'); box(-11, .28, -5.5, 3.6, .45, .5, '#a8743f'); sign('ARRÊT DE BUS · CENTRE-VILLE', -11, 2.6, -4.38, 4.6, .35, 0, '#2c4fa3', '#ffffff', 800); solid(-11, -5.6, 4.6, .8);
  // parking de l'hôpital et du garage
  LV = 6; for (let i = 0; i < 4; i++) { car(-29 + i * 3.2, 30.5, CAR_PARK[(i + 3) % 8], Math.PI / 2); box(-30.6 + i * 3.2, .17, 30.5, .1, .01, 4.6, '#ffffff'); } LV = 5; /* parking de l'hôpital : avec l'hôpital (niveau 6) */
  for (let i = 0; i < 3; i++) car(6 + i * 3.2, -48.5, CAR_PARK[(i + 5) % 8], Math.PI / 2);
  LV = 35; for (const g of GRID) for (let t = -70; t <= 70; t += 20) { oldLamp(t, g - 5.4); oldLamp(g + 5.4, t); } /* réverbères anciens (âge colonial) */
  for (const [x, z] of [[-28.5, -15.5], [-11.5, -14.5]]) if (gModel('eclairage', 'lanterne_double', x, z, 0, {}, .17)) { solid(x, z, .5, .5); litAt(x, z, 'c'); } /* candélabres à 2 lanternes devant le perron de la mairie (celui de l'ouest reculé d'1 m : socle de la statue du projet en (-28,5 ; -13), emprise 3 × 3) */
  for (const [x, z] of [[-49.5, -21], [-62.5, -21]]) if (gModel('eclairage', 'applique_murale', x, z)) litAt(x, z + 1.2, 'c'); /* lanternes murales : Ti Kafé, épicerie (le commissariat colonial a déjà ses lanternes sous les arcades) */
  LV = 7; for (const [x, z] of [[-24, -12], [-16, -12], [9, -14], [17, -14]]) if (gModel('eclairage', 'projecteur_monument', x, z, Math.PI, {}, .17)) solid(x, z, .6, .6); /* projecteurs de mise en valeur : mairie et banque */
  LV = 5; /* lampadaires modernes */
  // ---------------------------------------------------------------- lampadaires le long des rues
  for (const g of GRID) for (let t = -70; t <= 70; t += 20) { lamp(t, g - 5.4, g === 0 ? 0 : -Math.PI / 2, g === 0); lamp(g + 5.4, t, g === 0 ? Math.PI / 2 : Math.PI, g === 0); } /* avenues centrales (x = 0, z = 0) : lampadaires à double crosse */
  LV = 1;
  // ---------------------------------------------------------------- plage, palmiers du bord de mer, phare
  for (let t = -100; t <= 100; t += 9) { palm(t + R() * 3, 96 + R() * 5); { const px = -98 - R() * 4, pz = t + R() * 3; if (Math.abs(pz) > 8) palm(px, pz); } if (t < -45 || t > 5) palm(t + R() * 3, -98 - R() * 4); if (t > 10 || t < -45) palm(98 + R() * 4, t + R() * 3); }
  for (let i = 0; i < GRASSP.ile.length; i += 9) { const [x, z] = GRASSP.ile[i]; if (!HOUSES.some(h => Math.abs(x - h.cx) < 8 && Math.abs(z - h.cz) < 8) && !nearRoad(x, z, 3)) palm(x, z, 6 + R() * 2.5); }
  LV = 7; /* plage aménagée */
  if (gModel('modern', 'hotel_or', -60, 98, Math.PI)) { solid(-60, 98, 16, 12); mapR(-60, 98, 16, 12, '#ffffff'); LABELS.push([-60, 98, '🏨 Hôtel des Alizés']); sign('HÔTEL DES ALIZÉS', -60, 3.55, 98 - 8.22 - .04, 4, .6, Math.PI, '#ffffff', '#1b3b5a'); } /* âge d'or */
  for (let i = 0; i < 10; i++) { const x = -70 + i * 15, z = 100; if (RESERVE.some(r => x > r[0] && x < r[2])) continue; if (!gModel('loisirs', 'transat_bois', x, z, .3)) box(x, 0, z, 1, .35, 2.2, '#ffffff', .3); cyl(x + 1.4, 0, z - .4, .05, 2.4, '#888', 1); add('op', UNIT.cone4, x + 1.4, 2.5, z - .4, 3, .6, 3, ['#ff5c8a', '#ffd84a', '#4fc3ff', '#3bd16f'][i % 4]); }
  box(-30, 0, 101, 2.4, 3, 2.4, '#ffffff'); box(-30, 3, 101, 3, .3, 3, '#e53945'); solid(-30, 101, 2.4, 2.4);
  // ---------------------------------------------------------------- 🪑 vie de quartier (tools/blender/life.py → life.glb) : emplacements vérifiés libres (hors routes, maisons, stands, lieux d'événements)
  { const lg = (n, x, z, r, y, lv, s) => { LV = lv; if (gModel('life', n, x, z, r, {}, y)) solid(...s); }; /* s = emprise [x, z, largeur, profondeur] */
    const two = (n, x, z, r, s) => { lg(n, x, z, r, 0, -3, s); lg(n, x, z, r, .16, 3, s); }; /* dans un pâté : au sol au village, sur les pavés ensuite */
    lg('etal_cases', -69, -16, 0, 0, 13, [-69, -15.95, 2.8, 1.7]); lg('etal_colonial', -69, -16, 0, .16, 35, [-68.57, -15.9, 3.4, 1.8]); /* l'étal du marché change avec l'âge, au même endroit */
    lg('etal_moderne', -69, -16, 0, .16, 57, [-69.02, -15.58, 3.8, 2.9]); lg('etal_or', -69, -16, 0, .16, 7, [-69, -15.8, 3.5, 3.9]);
    lg('banc_bois', -27, -11, 0, .16, 13, [-27, -11, 1.9, .6]); lg('banc_bois', -15, -7.5, -Math.PI / 2, .16, 13, [-15, -7.5, .6, 1.9]); /* bancs en bois de la place du village */
    lg('crieur', -32, -20, Math.PI / 2, .16, 13, [-31.7, -20, 2.1, 1.8]); lg('gazette', -32, -20, -Math.PI / 2, .17, 35, [-32.03, -19.93, .75, 2]); lg('borne_info', -32, -20, -Math.PI / 2, .17, 5, [-32, -20, .6, .9]); /* nouvelles de la place : crieur tourné vers la place, puis kiosque à journaux et borne tournés vers le trottoir */
    two('table_domino', -60, 20, 0, [-60, 20, 1.8, 1.8]); two('hamac', -60, 30, 0, [-60, 30, 3.7, 1]); /* jardin entre les cases (0,2) */
    lg('table_domino', 20, 27, 0, 0, -3, [20, 27, 1.8, 1.8]); lg('hamac', 21, 11, 0, 0, -3, [21, 11, 3.7, 1]); lg('table_domino', 25.5, 9.5, 0, .16, 3, [25.5, 9.5, 1.8, 1.8]); /* cases du centre puis parc */
    lg('table_domino', -14, 97, 0, 0, 1, [-14, 97, 1.8, 1.8]); lg('barbecue_fut', -7.5, 95, 0, 0, 1, [-7.32, 95.15, 1.25, 1.05]); /* (à côté de la paillote du maire, pas dessous) */ lg('barbecue_fut', 53, 95, 0, 0, 1, [53.18, 95.15, 1.25, 1.05]); /* plage */
    lg('hamac', -88, 104, 0, 0, 1, [-88, 104, 3.7, 1]); lg('hamac', 86.5, 97, 0, 0, 1, [86.5, 97, 3.7, 1]);
    lg('ponton_peche', -35, -119.5, 0, 0, 1, [-35, -120.1, 1.5, 6.2]); } /* ponton de pêche de la côte nord (vers le large) */
  // ---------------------------------------------------------------- 🌦️ météo et bord de mer (tools/blender/meteo.py → meteo.glb) : emplacements vérifiés libres (hors routes, maisons, terrains, stands, PNJ, lieux d'événements)
  { const mg = (n, x, z, r, y, lv, s, t = {}) => { LV = lv; if (gModel('meteo', n, x, z, r, t, y) && s) solid(...s); };
    /* abris de pluie : un modèle par âge au même arrêt, ouverts côté rue ; collision seulement sur le fond pour pouvoir s'abriter dessous */
    const abri = (x, z, r, lv, n, D, L, y) => { const c = Math.cos(r), sn = Math.sin(r), bx = x - sn * (D / 2 - .3), bz = z - c * (D / 2 - .3); mg(n, x, z, r, y, lv, Math.abs(c) > .5 ? [bx, bz, L, .6] : [bx, bz, .6, L]); };
    abri(-11, -6.03, 0, 13, 'abri_bus_cases', 3.26, 4, 0); abri(-13, -6.4, 0, 35, 'abri_colonial', 4, 3.47, .16); /* arrêt de la mairie (l'abribus moderne y est dessiné à partir du niveau 5) */
    abri(30, 86.23, Math.PI, 13, 'abri_bus_cases', 3.26, 4, 0); abri(30, 86.6, Math.PI, 35, 'abri_colonial', 4, 3.47, 0); abri(30, 85.55, Math.PI, 5, 'abri_moderne', 1.9, 5.02, 0); /* arrêt de la plage */
    abri(-46.03, 52, Math.PI / 2, 13, 'abri_bus_cases', 3.26, 4, 0); abri(-46.4, 52, Math.PI / 2, 35, 'abri_colonial', 4, 3.47, .16); abri(-45.35, 52, Math.PI / 2, 5, 'abri_moderne', 1.9, 5.02, .16); /* arrêt de la rue x = -40 */
    mg('yole', 44, 113.5, .05, 0, 1, [44, 113.5, 7.2, 2.5], { hull: '#e53945' }); mg('yole', 45.5, 116.5, -.06, 0, 1, [45.5, 116.5, 7.2, 2.5]); /* yoles rondes tirées sur le sable */
    mg('gommier', -24, 115, .12, 0, 1, [-24, 115, 6.4, 2.4]); mg('gommier', -15, 114.5, -.08, 0, 1, [-15, 114.5, 6.4, 2.4], { hull2: '#3bd16f' }); mg('gommier', -28, -113.5, Math.PI + .1, 0, 1, [-28, -113.5, 6.4, 2.4], { hull2: '#e53945' }); /* gommiers des pêcheurs (plage et côte nord) */
    mg('panneau_surf', 90, 111, Math.PI, 0, 1, [90, 111, 1.83, .9]); /* pointe du phare, la plage la plus exposée à la houle */
    mg('manche_a_air', 101.5, -24.5, 0, 0, -2, [101.5, -24.5, .7, .7]); mg('manche_a_air', 101.5, -24.5, 0, .15, 2, [101.5, -24.5, .7, .7]); /* à l'entrée du ponton, gonflée vers l'est (sens des nuages) */
    mg('girouette', 66, -5.6, 0, 0, -3, [66, -5.6, .7, .7]); mg('girouette', 66, -5.6, 0, .16, 3, [66, -5.6, .7, .7]); /* devant la capitainerie */
    mg('seau_pluie', 14, 32, 0, 0, 13, [14, 32, 3.06, 1.91]); /* récupérateur d'eau de pluie près des cases du centre */
    mg('seau_pluie', -50, 20, -Math.PI / 2, 0, -3, [-50, 20, 1.91, 3.06]); mg('seau_pluie', -50, 20, -Math.PI / 2, .16, 3, [-50, 20, 1.91, 3.06]); /* et dans le jardin entre les cases */
    /* ⛱️ parasols de plage : ouverts et fermés construits à part (deux maillages), on montre l'un ou l'autre selon la météo */
    const sv = PARTS.op; LV = 1; [[-50, 110, '#e53945'], [-36, 111, '#ffd84a'], [-20, 111, '#3b7bff'], [-6, 110, '#ff8a3d'], [34, 111, '#2bb5b0'], [64, 110, '#ff5c8a'], [80, 109, '#3bd16f']].forEach(([x, z, col], i) => { const r = i * 1.3;
      PARTS.op = PARASOL.o; if (gModel('meteo', 'parasol_ouvert', x, z, r, { awning: col })) solid(x, z, .4, .4); PARTS.op = PARASOL.c; gModel('meteo', 'parasol_ferme', x, z, r, { awning: col }); }); PARTS.op = sv; }
  LV = 1; if (EOK('feu_de_camp')) { LV = -3; gModel('eclairage', 'feu_de_camp', 100, 100, 0); solid(100, 100, 2.4, 2.4); litAt(100, 100, 'F'); LV = 3; } /* âge des cases : un feu de veille sur la pointe ; le phare maçonné arrive avec l'âge colonial */
  if (!gModel('landmarks', 'phare', 100, 100)) { cyl(100, 0, 100, 2.4, 3, '#ffffff'); for (let k = 0; k < 5; k++) cyl(100, 3 + k * 2.4, 100, 2 - k * .2, 2.4, k % 2 ? '#e53945' : '#ffffff'); glowBox(100, 15, 100, 1.6, 1.4, 1.6, '#ffe9a8'); cyl(100, 16.4, 100, 1.2, .6, '#e53945'); solid(100, 100, 4.8, 4.8); LABELS.push([100, 100, '🗼 Phare']); } solid(100, 100, 4.6, 4.6); LV = 1;
  LABELS.push([10, 100, '🏖️ Plage']); LABELS.push([112, -26, '🎣 Ponton']); { const l0 = LV; LV = 2; LABELS.push([95, -36, '⚓ Port']); LV = 1; LABELS.push([60, 20, '⚽ Stade']); LV = 3; LABELS.push([20, 26, '🌳 Parc']); LV = l0; }

  // ---------------------------------------------------------------- 🏁 circuit automobile sur l'île du nord (relié par une digue)
  const [CX, CZ] = CIRCUIT_OFF; /* le circuit est dessiné autour de son origine historique puis décalé sur la pointe est */
  const CIRC = (() => { const P = [[0, -142], [40, -142], [58, -150], [62, -168], [50, -181], [32, -178], [19, -189], [27, -204], [10, -213], [-28, -214], [-54, -206], [-62, -188], [-51, -171], [-31, -167], [-40, -151], [-24, -142]];
    const curve = new THREE.CatmullRomCurve3(P.map(([x, z]) => new THREE.Vector3(x + CX, 0, z + CZ)), true, 'centripetal'); const N = 480, pts = curve.getSpacedPoints(N).slice(0, N).map(v => [v.x, v.z]);
    let L = 0; for (let i = 0; i < N; i++) { const a = pts[i], b = pts[(i + 1) % N]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); } return { pts, N, L, W: 11 }; })();
  LV = 8; /* circuit des Alizés */
  { const C = CIRC, pos = [], col = [], idx = [], cA = new THREE.Color('#3c4048'), cR = new THREE.Color('#e53945'), cW = new THREE.Color('#f4f4f4'), cL = new THREE.Color('#e9e9e9');
    const push = (x, y, z, c) => { pos.push(x, y, z); col.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
    // bandes : [décalage intérieur, décalage extérieur, couleur] (vers l'extérieur de chaque côté)
    const bands = [[-C.W / 2 - .9, -C.W / 2, 'curb'], [-C.W / 2, -C.W / 2 + .25, cL], [-C.W / 2 + .25, C.W / 2 - .25, cA], [C.W / 2 - .25, C.W / 2, cL], [C.W / 2, C.W / 2 + .9, 'curb']];
    for (const [o0, o1, c] of bands) { const base = pos.length / 3;
      for (let i = 0; i <= C.N; i++) { const a = C.pts[i % C.N], b = C.pts[(i + 1) % C.N], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l; const cc = c === 'curb' ? ((i >> 1) % 2 ? cR : cW) : c, y = c === 'curb' ? .07 : .05;
        push(a[0] + nx * o0, y, a[1] + nz * o0, cc); push(a[0] + nx * o1, y, a[1] + nz * o1, cc); }
      for (let i = 0; i < C.N; i++) { const q = base + i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G.setIndex(idx); G.computeVertexNormals();
    const tm = new THREE.Mesh(G, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); tm.receiveShadow = true; scene.add(tm);
    // ligne de départ en damier + portique
    for (let k = 0; k < 11; k++) for (let r = 0; r < 2; r++) box(CX - .4 + r * .4, .062, CZ - 147 + k + .5, .4, .01, 1, (k + r) % 2 ? '#111111' : '#ffffff');
    if (gModel('loisirs', 'portique_depart', CX - .2, CZ - 142, Math.PI / 2, { paint: '#e53945' })) { for (const s of [1, -1]) sign('🏁 CIRCUIT DES ALIZÉS', CX - .2 + s * .37, 6.85, CZ - 142, 13.4, 1.1, s * Math.PI / 2, '#1b1b2e', '#ffd84a', 900); } /* portique de loisirs.glb (feux de départ intégrés) ; les deux panneaux au-dessus des feux */
    else { for (const dz of [-148.6, -135.4]) { box(CX - .2, 0, CZ + dz, .5, 6.2, .5, '#e53945'); } box(CX - .2, 6.2, CZ - 142, .6, 1.2, 14, '#1b1b2e'); sign('🏁 CIRCUIT DES ALIZÉS', CX + .15, 6.2, CZ - 142, 13.4, 1.1, Math.PI / 2, '#1b1b2e', '#ffd84a', 900); sign('🏁 CIRCUIT DES ALIZÉS', CX - .55, 6.2, CZ - 142, 13.4, 1.1, -Math.PI / 2, '#1b1b2e', '#ffd84a', 900); }
    // tribunes + stands
    if (!gModel('loisirs', 'tribune_circuit', CX + 17, CZ - 131.6, Math.PI)) { for (let k = 0; k < 4; k++) box(CX + 17, 0, CZ - 133.4 + k * 1.2, 26, .5 + k * .55, 1.2, ['#3b7bff', '#ffffff', '#3b7bff', '#ffffff'][k]);
      box(CX + 17, 3.3, CZ - 131.6, 27, .2, 5.4, '#e53945'); for (const dx of [-12.5, 12.5]) box(CX + 17 + dx, 0, CZ - 129.2, .25, 3.3, .25, '#9aa0aa'); } solid(CX + 17, CZ - 131.6, 26, 5);
    if (!gModel('loisirs', 'stand_circuit', CX - 24, CZ - 129, Math.PI)) { box(CX - 24, 0, CZ - 129, 14, 3, 5, '#e8e2d4'); box(CX - 24, 3, CZ - 129, 14.6, .25, 5.6, '#1b1b2e'); for (let k = 0; k < 4; k++) box(CX - 29.5 + k * 3.6, 0, CZ - 131.55, 2.8, 2.4, .1, '#2b2f3a'); sign('STANDS', CX - 24, 2.4, CZ - 126.4, 6, .7, 0, '#e53945', '#ffffff', 900); } solid(CX - 24, CZ - 129, 14.4, 5.4);
    // pneus de protection dans les virages
    for (let i = 0; i < C.N; i += 6) { const a = C.pts[i], b = C.pts[(i + 4) % C.N], c2 = C.pts[(i + 8) % C.N]; const cr = (b[0] - a[0]) * (c2[1] - b[1]) - (b[1] - a[1]) * (c2[0] - b[0]); if (Math.abs(cr) < 1.2) continue;
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, sd = cr > 0 ? -1 : 1, ox = -dz / l * sd * (C.W / 2 + 3.2), oz = dx / l * sd * (C.W / 2 + 3.2); const x = a[0] + ox, z = a[1] + oz;
      if (Math.abs(x - CX) > 72 || z < CZ - 218 || z > CZ - 122) continue; for (let r = 0; r < 2; r++) cyl(x, r * .32, z, .42, .32, r % 2 ? '#e53945' : '#1b1b1b'); }
    for (let t = -70; t <= 70; t += 14) palm(CX + t + R() * 3, CZ - 217 - R() * 2, 5 + R() * 2);
    LABELS.push([CX, CZ - 178, '🏁 Circuit']); }
  LV = 4; /* maisons des voisins */
  // 🏘️ quartiers vivants (PC) : cases créoles et villas des voisins le long des rues qui tournent — pas de quadrillage,
  //    retraits et orientations un peu irréguliers comme dans un vrai quartier antillais
  if (MODELS.houses && PC) { let parkedN = 0; const G = GRASSP.ile, V = VOLCAN, placed = [], TY = ['case3', 'case3', 'case4', 'case4', 'maison5', 'villa6', 'villa7'];
    const SIGN_SPOTS = [[-94, 13], [-105, -11], [-116, 8], [-280, -11], [-106, 57], [112, 41], [224, 72], [243, 60], [-122, 10], [-118, 91], [121, 44], [-124, 14], [-112, -6], [-104, 76], [-288, -14], [94, 50], [-258, -14], [-128, .5], [-152, 79.5]]; /* les maisons laissent la place aux panneaux et aux arrêts de bus */
    const okH = (x, z) => !SIGN_SPOTS.some(([a, b]) => Math.hypot(a - x, b - z) < 9) && [[6, 6], [6, -6], [-6, 6], [-6, -6]].every(([u, v]) => inPoly(G, x + u, z + v)) && !LOTS.some(l => Math.hypot(l.cx - x, l.cz - z) < 16) && !placed.some(q => Math.hypot(q[0] - x, q[1] - z) < 15.5) && !nearRoad(x, z, 7.4) && Math.hypot(x - V.x, z - V.z) > V.r * 1.18 + 8 && !COLL.some(c => x + 6 > c[0] && x - 6 < c[2] && z + 6 > c[1] && z - 6 < c[3]) && (Math.abs(x) > 96 || Math.abs(z) > 96);
    for (const ci of [1, 4, 5, 0, 3]) { const C = CURV[ci], P = C.pts, n = P.length, m = C.closed ? n : n - 1;
      for (let i = 0; i < m; i++) { const a = P[i], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
        for (let t = 0; t < l; t += 2) for (const sd of [1, -1]) { if (R() < .45) continue; const off = 11.5 + R() * 2.5, nx = -tz * sd, nz = tx * sd, x = a[0] + tx * t + nx * off, z = a[1] + tz * t + nz * off;
          if (ci === 5 && nz > .3) continue; /* côté lagon : réservé aux terrains à vendre */ if (!okH(x, z)) continue;
          const ty = TY[Math.floor(R() * TY.length)], rot = Math.atan2(-nx, -nz) + (R() - .5) * .16;
          { /* vie de tous les jours : clôture et portail, boîte aux lettres, poubelle, citerne d'eau, parfois une voiture garée devant */ const fx = Math.sin(rot), fz = Math.cos(rot), px = Math.cos(rot), pz = -Math.sin(rot), cx0 = x + fx * 6.1, cz0 = z + fz * 6.1, fc = R() < .5 ? '#f4f4f4' : '#7a5534';
            for (let q = -5.6; q <= 5.6; q += .55) if (Math.abs(q) > 1.1) box(cx0 + px * q, 0, cz0 + pz * q, .07, .85, .07, fc); for (const sdq of [-1, 1]) box(cx0 + px * sdq * 3.35, .55, cz0 + pz * sdq * 3.35, .04, .05, 4.5, fc, rot + Math.PI / 2);
            for (const sdq of [-1, 1]) box(cx0 + px * sdq * 1.15, 0, cz0 + pz * sdq * 1.15, .18, 1.1, .18, '#d9d4c8');
            const mx = cx0 + px * 1.7 + fx * .25, mz = cz0 + pz * 1.7 + fz * .25; box(mx, 0, mz, .07, 1, .07, '#5a5f66'); box(mx, 1, mz, .34, .3, .44, ['#2f6fa8', '#3f8f4a', '#f2c230', '#b8443a'][Math.floor(R() * 4)], rot);
            const bx2 = cx0 - px * 2 + fx * .45, bz2 = cz0 - pz * 2 + fz * .45; box(bx2, 0, bz2, .55, .95, .6, R() < .5 ? '#2f7d3a' : '#4a4e57', rot); box(bx2, .95, bz2, .6, .06, .66, '#22252a', rot);
            if (R() < .55) { const tx2 = x - fx * 3.8 + px * 4.6, tz2 = z - fz * 3.8 + pz * 4.6; cyl(tx2, 0, tz2, .7, .25, '#9aa0aa'); cyl(tx2, .25, tz2, .6, 1.5, R() < .6 ? '#1d1f22' : '#eef0f2'); }
            if (R() < .45) TREES.push([x - fx * 4.5 - px * 4.2, z - fz * 4.5 - pz * 4.2, .75 + R() * .3, 'banana', R() * 6.28]); /* bananier au fond du jardin, comme dans les cours antillaises */
            if (R() < .3 && parkedN < 16) { parkedN++; car(x + fx * 3.6 - px * 3.6, z + fz * 3.6 - pz * 3.6, CAR_PARK[Math.floor(R() * CAR_PARK.length)], rot + Math.PI / 2); } }
          placed.push([x, z, ty, rot, { wall: WALLS[Math.floor(R() * WALLS.length)], roof: ROOFS[Math.floor(R() * ROOFS.length)], shut: SHUT[Math.floor(R() * SHUT.length)] }]); solid(x, z, 10, 10); mapR(x, z, 9, 8, '#f6c9a0');
          if (R() < .6) palm(x + nx * -1 + tz * 6.5, z + nz * -1 - tx * 6.5, 5 + R() * 2); } } }
    /* un maillage par zone de 80 m : seules les zones à l'écran sont dessinées */ const cells = {}, saved = PARTS.op, HMAT = new THREE.MeshLambertMaterial({ vertexColors: true });
    for (const q of placed) { const key = Math.floor(q[0] / 80) + ',' + Math.floor(q[1] / 80); (cells[key] = cells[key] || []).push(q); }
    const isV = ty => /^villa/.test(ty); /* villas contemporaines seulement à l'âge moderne : avant, une maison à étage à la même place */
    for (const list of Object.values(cells)) for (const [lvq, pick, alt] of [[4, q => !isV(q[2])], [45, q => isV(q[2]), 'maison5'], [5, q => isV(q[2])]]) { const L = list.filter(pick); if (!L.length) continue; PARTS.op = []; for (const [x, z, ty, rot, tint] of L) houseModel(alt || ty, x, z, tint, rot); if (!PARTS.op.length) continue; LV = lvq; const m = new THREE.Mesh(merge(PARTS.op), HMAT); m.castShadow = m.receiveShadow = true; scene.add(m); LV = 4; } PARTS.op = saved; }
  LV = 1;
  // 🍌 bananeraie (champ de bananiers en rangs) dans le grand terrain libre au cœur du quartier, comme dans les mornes de Basse-Terre
  if (PC) { let n = 0; for (let gx = -232; gx <= -168; gx += 4.2) for (let gz = -48; gz <= -14; gz += 4.2) { const x = gx + (R() - .5) * 1.2, z = gz + (R() - .5) * 1.2; if (nearRoad(x, z, 4) || COLL.some(c => x + 1.5 > c[0] && x - 1.5 < c[2] && z + 1.5 > c[1] && z - 1.5 < c[3]) || n > 90) continue; n++;
      TREES.push([x, z, .85 + R() * .35, MODELS.trees ? 'banana' : 'bush', R() * 6.28]); solid(x, z, .5, .5); }
    if (n) LABELS.push([-200, -32, '🍌 Bananeraie']); }
  LV = 5; /* panneaux, abribus, plaques de rue */
  // 🪧 signalisation à la française (code de la route) : panneaux de direction en flèche (blanc = local, marron = touristique),
  //    panneaux de confirmation après les carrefours, entrée/sortie d'agglomération « LES ALIZÉS » (EB10/EB20)
  dirSign(-94, 13, 0, [['Flamboyants · Tour du Volcan', -1, 'w'], ['La Soufrière', -1, 'b']]);
  dirSign(-105, -11, Math.PI, [['Flamboyants · Tour du Volcan', 1, 'w'], ['La Soufrière', 1, 'b']]);
  dirSign(-116, 8, -Math.PI / 2, [['Tour du Volcan', 0, 'w'], ['Bains Jaunes · La Soufrière', 0, 'b']]);
  dirSign(-280, -11, Math.PI / 2, [['Bains Jaunes · La Soufrière', -1, 'b'], ['Plage des Raisins-Clairs', -1, 'b'], ['Tour du Volcan', 1, 'w']]);
  dirSign(-106, 57, Math.PI, [['Boulevard du Lagon', 1, 'w'], ['Plage des Raisins-Clairs', 1, 'b']]);
  dirSign(112, 41, -Math.PI / 2, [['Circuit des Alizés', 0, 'b'], ['Pointe des Châteaux', 0, 'b']]);
  dirSign(224, 72, -Math.PI / 2, [['Circuit des Alizés', -1, 'b'], ['Pointe des Châteaux', 0, 'b']]);
  dirSign(243, 60, Math.PI / 2, [['Circuit des Alizés', 1, 'b'], ['Les Alizés · centre', 0, 'w']]);
  /* mobilier urbain du centre (comme dans les bourgs de Guadeloupe) : potelets aux passages piétons, corbeilles à chaque coin de rue */
  for (const gx of GRID) for (const gz of GRID) { if (Math.abs(gx) === 80 && Math.abs(gz) === 80) continue;
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { for (const q of [3.4, 7.2]) { for (const [px, pz] of [[gx + sx * 4.55, gz + sz * q], [gx + sx * q, gz + sz * 4.55]]) { if (Math.abs(px) > 84 || Math.abs(pz) > 84) continue; cyl(px, .16, pz, .055, .85, '#4a4e55'); cyl(px, .82, pz, .057, .06, '#e9e9e9'); } }
      const bx = gx + sx * 5.6, bz = gz + sz * 5.6; if (Math.abs(bx) < 84 && Math.abs(bz) < 84 && (gx + gz + sx) % 80 === 0) { cyl(bx, .16, bz, .2, .75, '#2f6b3a'); cyl(bx, .9, bz, .22, .05, '#25552f'); } } }
  /* abribus avec banc, plan du réseau et poteau d'arrêt */
  for (const [x, z, ry] of [[-128, -1.6, 0], [-152, 78.2, 0]]) { const c = Math.cos(ry), sn = Math.sin(ry), P = (a, b) => [x + a * c + b * sn, z - a * sn + b * c];
    box(x, 0, z, 3.6, .08, 1.6, '#b9b6ae', ry); for (const a of [-1.7, 1.7]) { const [px, pz] = P(a, -.65); box(px, 0, pz, .08, 2.4, .08, '#5a5f66'); } box(...P(0, .1).slice(0, 1), 2.4, P(0, .1)[1], 3.8, .08, 1.7, '#5a5f66', ry);
    box(...P(0, -.72).slice(0, 1), .1, P(0, -.72)[1], 3.4, 2.1, .04, '#bfe0ea', ry); box(...P(0, -.45).slice(0, 1), .45, P(0, -.45)[1], 2.4, .08, .4, '#8a5a32', ry); for (const a of [-1, 1]) { const [px, pz] = P(a, -.45); box(px, 0, pz, .08, .45, .3, '#5a5f66', ry); }
    const [sx2, sz2] = P(2.3, .6); cyl(sx2, 0, sz2, .04, 2.6, '#a9adb3'); plate((g, W, H) => { g.fillStyle = '#1f4e9c'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${H * .5}px system-ui`; g.fillText('BUS', W / 2, H * .55); }, sx2, 2.4, sz2, .5, .5, ry, 128); LABELS.push([x, z - 3, '🚌 Arrêt de bus']); solid(x, z, 3.8, 1.8); }
  /* plaques de rue (émail bleu, liseré blanc) aux carrefours */
  for (const [x, z, ry, t] of [[-124, 14, -Math.PI / 2, 'Rue des Flamboyants'], [-112, -6, Math.PI / 2, 'Route des Flamboyants'], [-104, 76, Math.PI, 'Boulevard du Lagon'], [-288, -14, Math.PI / 2, 'Route du Tour du Volcan'], [94, 50, -Math.PI / 2, 'Route de la Pointe'], [-258, -14, Math.PI / 2, 'Rue des Flamboyants']]) {
    cyl(x, 0, z, .04, 2.45, '#a9adb3'); box(x - Math.sin(ry) * .01, 2.09, z - Math.cos(ry) * .01, 1.32, .34, .02, '#8f949b', ry); plate((g, W, H) => { g.fillStyle = '#1f4e9c'; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = H * .07; g.strokeRect(H * .08, H * .08, W - H * .16, H - H * .16); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, t, W * .86, H * .46, 800); g.fillText(t, W / 2, H / 2 + 1); }, x + Math.sin(ry) * .05, 2.25, z + Math.cos(ry) * .05, 1.3, .32, ry, 256); }
  townSign('LES ALIZÉS', -122, 10, -Math.PI / 2); townSign('LES ALIZÉS', -118, 91, -Math.PI / 2); townSign('LES ALIZÉS', 121, 44, Math.PI / 2);
  LV = 1;
  // 🌳 végétation : forêt autour du volcan, bosquets et buissons dans les grands espaces vides des Flamboyants
  { const V = VOLCAN, okSpot = (x, z, m) => onLand(x, z) && inPoly(GRASSP.ile, x, z) && !nearRoad(x, z, m) && !HOUSES.some(h => Math.hypot(h.cx - x, h.cz - z) < 10) && !COLL.some(c => x > c[0] - 1 && x < c[2] + 1 && z > c[1] - 1 && z < c[3] + 1);
    for (let k = 0; k < (PC ? 2600 : 900) && TREES.length < (PC ? 1000 : 340); k++) { const x = -480 + R() * 370, z = -118 + R() * 236; const dv = Math.hypot(x - V.x, z - V.z); if (dv < V.r * 1.2) continue; /* le volcan a sa propre forêt */ const dense = dv < V.r * 1.2 + 14 ? .55 : .28; if (R() > dense || !okSpot(x, z, 3)) continue;
      const r = R(); TREES.push([x, z, .8 + R() * .5, r < .45 ? 'mango' : r < .6 ? 'breadfruit' : r < .7 ? 'flamboyant' : r < .88 ? 'bush' : 'bushF', R() * 6.28]); if (r < .7) solid(x, z, .7, .7); } }
  { const P = ISLANDS.ile; for (let i = 0; i < P.length; i++) { const [x, z] = P[i]; if (!(x > -300 && x < -110 && z < -95)) continue; for (let q = 0; q < (PC ? 3 : 1); q++) { const a = R() * 6.28, r = 2 + R() * 7, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (onLand(px, pz) && !nearRoad(px, pz, 2)) TREES.push([px, pz, .55 + R() * .3, R() < .6 ? 'mango' : 'bush', R() * 6.28, -.1]); } } }
  if (PC) { const okC = (x, z) => onLand(x, z) && inPoly(GRASSP.ile, x, z) && (Math.abs(x) > 92 || Math.abs(z) > 92) && !nearRoad(x, z, 3) && !COLL.some(c => x > c[0] - 1.5 && x < c[2] + 1.5 && z > c[1] - 1.5 && z < c[3] + 1.5);
    for (let k = 0; k < 1600; k++) { const x = -120 + R() * 480, z = -125 + R() * 215; if (z > 84 && Math.abs(x) < 116 || !okC(x, z) || (x > CX - 76 && x < CX + 76 && z > CZ - 224 && z < CZ - 118)) continue; const r = R(); TREES.push([x, z, .7 + R() * .5, r < .35 ? 'mango' : r < .5 ? 'flamboyant' : r < .6 ? 'breadfruit' : r < .85 ? 'bush' : 'bushF', R() * 6.28]); if (r < .6) solid(x, z, .7, .7); } }
  // pas d'arbre ni de palmier dont la couronne déborde sur une route (vérifié sur tout le réseau routier)
  { const H = {}; for (const R of ROADNET) for (const [x, z] of R.pts) { const k = Math.floor(x / 10) + ',' + Math.floor(z / 10); (H[k] = H[k] || []).push([x, z, R.w / 2]); }
    const clear = (x, z, m) => { const cx = Math.floor(x / 10), cz = Math.floor(z / 10); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [px, pz, hw] of H[(cx + a) + ',' + (cz + b)] || []) if ((px - x) ** 2 + (pz - z) ** 2 < (hw + m) ** 2) return false; return true; };
    for (let i = TREES.length - 1; i >= 0; i--) { const t = TREES[i], m = t[3] === 'bush' || t[3] === 'bushF' ? 1.6 : t[3] === 'banana' || t[3] === 'fern' ? 2.6 : 3.6 * (t[2] || 1); if (!clear(t[0], t[1], m)) TREES.splice(i, 1); }
    for (let i = PALMS.length - 1; i >= 0; i--) if (!clear(PALMS[i][0], PALMS[i][1], 2.4)) PALMS.splice(i, 1); }
  // ---------------------------------------------------------------- assemblage
  if (!MODELS.trees) { const l0 = LV; for (const t of TREES) { LV = t.lv || 1; treeOld(t[0], t[1], t[2]); } LV = l0; }
  function merge(list) { let n = 0; for (const g of list) n += g.attributes.position.count; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
    for (const g of list) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); C.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; g.dispose(); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3)); G.computeBoundingSphere(); return G; }
  LV = 1; scene.add = _sceneAdd;
  const byLv = list => { const o = {}; for (const g of list) { const t = g.userData.lv || 1; (o[t] = o[t] || []).push(g); } return o; };
  const CITYMAT = new THREE.MeshLambertMaterial({ vertexColors: true }), CITYP = byLv(PARTS.op);
  const city = new THREE.Mesh(merge(CITYP[1] || []), CITYMAT); city.castShadow = city.receiveShadow = true; scene.add(city);
  for (const [t, list] of Object.entries(CITYP)) if (+t !== 1) { const m = new THREE.Mesh(merge(list), CITYMAT); m.castShadow = m.receiveShadow = true; m.userData.lv = +t; LVM.push(m); scene.add(m); }
  PARASOL.m = [PARASOL.o, PARASOL.c].map(l => { if (!l.length) return null; const m = new THREE.Mesh(merge(l), CITYMAT); m.castShadow = m.receiveShadow = true; scene.add(m); return m; }); if (PARASOL.m[1]) PARASOL.m[1].visible = false;
  /* 🌬️ vent dans la végétation (d'après GPU Gems 3, ch. 16 « Crysis ») : flexion principale qui croît avec la hauteur (pied fixe),
     phase différente par arbre, frémissement des feuilles en haut. Calculé dans le shader : aucun coût processeur. */
  const WIND = { value: 0 };
  function windify(m, bend = .12, amp = .045, leaf = .022) { m.onBeforeCompile = sh => { sh.uniforms.uWind = WIND;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      #else
        vec3 ip = vec3(0.0);
      #endif
      float hh = max(transformed.y, 0.0), bf = hh * ${bend.toFixed(3)} + 1.0; bf = bf * bf - 1.0;
      float ph = dot(ip, vec3(0.13, 0.0, 0.17));
      float sw = sin(uWind * 1.1 + ph) * 0.65 + sin(uWind * 2.27 + ph * 1.7) * 0.25 + sin(uWind * 0.37 + ph * 0.3) * 0.35;
      transformed.x += sw * bf * ${amp.toFixed(3)}; transformed.z += sw * bf * ${(amp * .6).toFixed(3)};
      transformed += objectNormal * sin(uWind * 7.9 + dot(transformed, vec3(3.1, 2.3, 1.7)) + ph) * ${leaf.toFixed(3)} * smoothstep(1.2, 3.5, hh);`); }; m.customProgramCacheKey = () => 'wind' + bend + amp + leaf; return m; }
  const MATLC = {}, MATL = (c, ds) => MATLC[c.getHexString() + (ds ? 'd' : '')] || (MATLC[c.getHexString() + (ds ? 'd' : '')] = windify(new THREE.MeshLambertMaterial({ color: c, side: ds ? THREE.DoubleSide : THREE.FrontSide })));
  if (MODELS.trees && TREES.length) { const byK = {}; for (const t of TREES) { const kk = t[3] + '|' + (t.lv || 1); (byK[kk] = byK[kk] || []).push(t); }
    for (const [kk, list] of Object.entries(byK)) { const [k, tl] = kk.split('|'), tlv = +tl || 1; const node = MODELS.trees.scene.getObjectByName(k); if (!node) continue; const meshes = []; node.traverse(o => { if (o.isMesh) meshes.push(o); });
      const cells = {}; for (const t of list) { const key = Math.floor(t[0] / 60) + ',' + Math.floor(t[1] / 60); (cells[key] = cells[key] || []).push(t); } // par zones de 60 m : seules les zones à l'écran sont dessinées
      for (const cl of Object.values(cells)) for (const o of meshes) { const im = new THREE.InstancedMesh(o.geometry, MATL(o.material.color, k === 'banana' || k === 'fern'), cl.length); cl.forEach(([x, z, sc, , ry], i) => { _q.setFromEuler(_e.set(0, ry, 0)); _m.compose(new THREE.Vector3(x, cl[i][5] ?? groundY(x, z), z), _q, new THREE.Vector3(sc, sc, sc)); im.setMatrixAt(i, _m); }); im.computeBoundingSphere(); im.castShadow = true; im.receiveShadow = true; if (tlv !== 1) { im.userData.lv = tlv; LVM.push(im); } scene.add(im); } } }
  if (MODELS.palm) { const parts = []; MODELS.palm.scene.updateMatrixWorld(true); MODELS.palm.scene.traverse(o => { if (o.isMesh) { const g = o.geometry.clone().applyMatrix4(o.matrixWorld); parts.push([g, windify(new THREE.MeshLambertMaterial({ color: o.material.color, side: THREE.DoubleSide }), .09, .05, .03)]); } });
    const PL = PALMS.map(([x, z, h]) => [x, z, h / 7.5 * (.9 + R() * .2), R() * 6.28]), cells = {}; for (const t of PL) { const k = Math.floor(t[0] / 60) + ',' + Math.floor(t[1] / 60); (cells[k] = cells[k] || []).push(t); } // par zones : seules celles à l'écran sont dessinées
    for (const cl of Object.values(cells)) for (const [g, m] of parts) { const im = new THREE.InstancedMesh(g, m, cl.length); cl.forEach(([x, z, sc, ry], i) => { _q.setFromEuler(_e.set(0, ry, 0)); _m.compose(new THREE.Vector3(x, groundY(x, z), z), _q, new THREE.Vector3(sc, sc, sc)); im.setMatrixAt(i, _m); }); im.computeBoundingSphere(); im.castShadow = true; im.receiveShadow = true; scene.add(im); } }
  else { const saved = PARTS.op; const variants = [[7.5, .14], [7.5, .3], [7.5, .45], [7.5, .22]].map(([h, l]) => { PARTS.op = []; palmGeo(h, l); return merge(PARTS.op); }); PARTS.op = saved;
    const pm = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    variants.forEach((g, v) => { const list = PALMS.filter((_, i) => i % variants.length === v); const im = new THREE.InstancedMesh(g, pm, list.length);
      list.forEach(([x, z, h], i) => { const sc = h / 7.5; _q.setFromEuler(_e.set(0, R() * 6.28, 0)); _m.compose(new THREE.Vector3(x, groundY(x, z), z), _q, new THREE.Vector3(sc, sc, sc)); im.setMatrixAt(i, _m); });
      im.castShadow = true; im.receiveShadow = true; scene.add(im); }); }
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: '#ffffff' }), GLOWP = byLv(PARTS.glow); const glow = new THREE.Mesh(merge(GLOWP[1] || []), glowMat); scene.add(glow);
  for (const [t, list] of Object.entries(GLOWP)) if (+t !== 1) { const m = new THREE.Mesh(merge(list), glowMat); m.userData.lv = +t; LVM.push(m); scene.add(m); }
  // halos des lampadaires (visibles la nuit)
  const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.75)'); r.addColorStop(.5, 'rgba(255,255,255,.25)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  /* un InstancedMesh par niveau LV de lampe (visible seulement à l'âge où la lampe existe, via LVM / applyCity) ; taille et teinte par famille : flammes petites et orangées, fonte chaude, LED blanches, or doré */
  const HALO_K = { f: [4.5, '#ff8a2a'], F: [7, '#ff7a1a'], c: [8, '#ffc46e'], m: [9, '#eef3ff'], o: [10, '#ffd24a'] }, haloGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const halos = new THREE.Group(); halos.material = new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }); /* opacité de nuit commune (réglée dans la boucle) */
  { const byL = {}; for (const e of LAMPS) (byL[e[2] ?? 1] ||= []).push(e);
    for (const [t, list] of Object.entries(byL)) { const im = new THREE.InstancedMesh(haloGeo, halos.material, list.length); list.forEach(([x, z, , k], i) => { const [s, col] = HALO_K[k] || HALO_K.m; _m.makeScale(s, 1, s).setPosition(x, .25, z); im.setMatrixAt(i, _m); im.setColorAt(i, _c.set(col)); });
      im.frustumCulled = false; if (+t !== 1) { im.userData.lv = +t; LVM.push(im); } halos.add(im); } }
  scene.add(halos);
  // 🏗️ la ville affichée selon son niveau : bâtiments et objets par niveau, chemins de terre au village, bitume ensuite
  const dirtTex = rep => { const t = TEX.sand.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.needsUpdate = true; return t; };
  const RISE = []; let riseNext = false, ageFw = 0; /* 🏗️ animation de construction quand la ville monte de niveau (les nouveaux bâtiments sortent du sol) */
  function applyCity(n, force) { n = Math.max(1, Math.min(8, n | 0 || 1)); if (n === CL && !force) return; const old = CL, live = riseNext && n > old; riseNext = false; CL = n;
    for (const o of [...Object.values(LVG), ...LVM]) { const was = o.visible, now = lvOk(o.userData.lv, n); o.visible = now; if (live && now && !was) { o.scale.y = .02; RISE.push({ o, t0: performance.now() + RISE.length * 120 }); } }
    if (live && [3, 5, 7].includes(n)) ageFw = Date.now() + 30000; /* nouvel âge : feu d'artifice dans toute la ville */
    /* routes par âge : terre (1-2), pavés (3-4), bitume et marquages (5+) */ const paved = n >= 5, cob = n >= 3 && n < 5;
    if (!RDM.asph) { RDM.asph = ROADM.map; RDM.dirt = dirtTex(1); RDM.rn = ROADM.normalMap; const cb = r => { const t = TEX.pave.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(r, r); t.needsUpdate = true; return t; }; RDM.cob = cb(1.5); if (RDM.plate) { RDM.pasph = RDM.plate.map; RDM.pdirt = dirtTex(1 / 6); RDM.pcob = cb(1 / 4); RDM.pn = RDM.plate.normalMap; } }
    ROADM.map = paved ? RDM.asph : cob ? RDM.cob : RDM.dirt; ROADM.normalMap = paved ? RDM.rn : cob ? NTEX.pave : null; ROADM.color.set(paved ? '#ffffff' : cob ? '#bdb6aa' : '#b08458'); ROADM.needsUpdate = true;
    if (RDM.plate) { RDM.plate.map = paved ? RDM.pasph : cob ? RDM.pcob : RDM.pdirt; RDM.plate.normalMap = paved ? RDM.pn : cob ? NTEX.pave : null; RDM.plate.color.set(paved ? '#ffffff' : cob ? '#bdb6aa' : '#b08458'); RDM.plate.needsUpdate = true; }
    if (RDM.line) RDM.line.visible = paved; PAVEM.visible = CURBM.visible = n >= 3; trafficVis(); try { pedRefresh(); } catch { /* habitants pas encore créés */ } try { drawMapC(); } catch { /* carte pas encore créée (premier appel) */ } }
  function trafficVis() { try { CARS.forEach((c, i) => { c.g.visible = CL >= 4 && i < (CL >= 6 ? 11 : CL >= 5 ? 8 : 5); }); } catch { /* voitures pas encore créées */ } } /* pas de circulation au village : elle arrive avec la concession */
  applyCity(1, true);
  // mer animée
  const seaG = new THREE.PlaneGeometry(1400, 900, 140, 90).rotateX(-Math.PI / 2).translate(-60, 0, 0); const seaBase = seaG.attributes.position.array.slice();
  /* 🌊 houle près du rivage : seaF = part de la houle forte (0 au bord, 1 au large), seaCap = sommet de vague plafonné sous le sable sec (sommet du sable : y = -0,03) */
  const SEA_NX = 141, SEA_NZ = 91, seaF = new Float32Array(SEA_NX * SEA_NZ), seaCap = new Float32Array(SEA_NX * SEA_NZ).fill(1e9), seaCX = new Float32Array(SEA_NX), seaSX = new Float32Array(SEA_NX), seaSZ = new Float32Array(SEA_NZ), seaCZ = new Float32Array(SEA_NZ);
  { const pa = seaG.attributes.position.array, col = new Float32Array(pa.length), cA = new THREE.Color('#25bfc0'), cB = new THREE.Color('#1798bd'), cC = new THREE.Color('#0f6fa3'), tmp = new THREE.Color();
    const CP = Object.values(ISLANDS).flat().filter((_, q) => q % 2 === 0); for (let i = 0; i < pa.length; i += 3) { const x = pa[i], z = pa[i + 2]; let d = 1e9; for (const [cx, cz] of CP) { const e = (cx - x) ** 2 + (cz - z) ** 2; if (e < d) d = e; } d = onLand(x, z) ? -1 : Math.sqrt(d); const lag = x > -345 && x < -95 && z > 60; /* lagon du sud fermé par un récif */ if (lag && d < 44) tmp.copy(cA).lerp(cB, clamp(d / 70, 0, .5)); else if (lag && d < 50) tmp.set('#bff3ea'); else if (d < 18) tmp.copy(cA).lerp(cB, clamp(d / 18, 0, 1)); else tmp.copy(cB).lerp(cC, clamp((d - 18) / 70, 0, 1)); col[i] = tmp.r; col[i + 1] = tmp.g; col[i + 2] = tmp.b; seaF[i / 3] = clamp((d - 20) / 50, 0, 1); if (d < 20) seaCap[i / 3] = .4; /* d : distance au sommet de côte le plus proche (un sur deux, ≈ 9 m d'erreur max) */
      if (x > 375 && z > 395) { seaF[i / 3] = 0; seaCap[i / 3] = .2; } /* pièces des intérieurs (x ≥ 400, z = 420) posées sur la mer : pelouse à -0,12 jamais inondée */ }
    seaG.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
  const waterN = (() => { const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), H = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * 6.283, v = y / N * 6.283; H[y * N + x] = Math.sin(u * 3 + Math.sin(v * 2) * 1.3) * .5 + Math.sin(v * 5 + u * 2) * .3 + Math.sin(u * 9 - v * 7) * .15 + Math.sin(u * 17 + v * 13) * .08; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = H[y * N + (x + 1) % N] - H[y * N + (x - 1 + N) % N], dy = H[((y + 1) % N) * N + x] - H[((y - 1 + N) % N) * N + x], i = (y * N + x) * 4, l = Math.hypot(dx * 4, dy * 4, 1); im.data[i] = 128 + (-dx * 4 / l) * 127; im.data[i + 1] = 128 + (-dy * 4 / l) * 127; im.data[i + 2] = 128 + (1 / l) * 127; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(140, 90); return t; })();
  const sea = new THREE.Mesh(seaG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .16, metalness: 0, normalMap: waterN, normalScale: new THREE.Vector2(.45, .45), transparent: true, opacity: .86, envMapIntensity: .9 })); sea.position.y = -.45; scene.add(sea);
  // fond sableux sous le lagon (visible par transparence)
  { const f = new THREE.Mesh(new THREE.PlaneGeometry(1400, 900).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#e6d39a' })); f.position.set(-60, -2.2, 0); scene.add(f); }
  const foamMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .5, depthWrite: false });
  const SWASH = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, op: { value: 1 } },
    vertexShader: 'attribute float along; attribute float across; varying float vA; varying float vC; void main(){ vA = along; vC = across; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform float t; uniform float op; varying float vA; varying float vC; void main(){ float wob = sin(vA*.11 + t*.7)*.06 + sin(vA*.37 - t*.4)*.03; float ph = fract(t*.11 + wob); float front = 1. - abs(vC - ph) * 9.; float line = smoothstep(0., 1., front); float tail = smoothstep(ph, ph - .35, vC) * step(vC, ph) * .35; float edge = smoothstep(.0, .25, vC) * smoothstep(1., .85, vC); float a = (line * .8 + tail) * edge * (1. - ph * .6); gl_FragColor = vec4(1., 1., 1., a * op * .9); }' });
  for (const P of Object.values(ISLANDS)) { const O = inset(P, -7), I = inset(P, .6), pos = [], al = [], ac = [], idx = []; let L = 0; for (let i = 0; i < P.length; i++) { if (i) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); pos.push(O[i][0], 0, O[i][1], I[i][0], 0, I[i][1]); al.push(L, L); ac.push(0, 1); const q = i * 2, r2 = ((i + 1) % P.length) * 2; idx.push(q, r2, q + 1, q + 1, r2, r2 + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('along', new THREE.Float32BufferAttribute(al, 1)); g.setAttribute('across', new THREE.Float32BufferAttribute(ac, 1)); g.setIndex(idx); const m = new THREE.Mesh(g, SWASH); m.position.y = -.22; m.renderOrder = 2; scene.add(m); }
  const FOAM = []; for (const P of Object.values(ISLANDS)) { const O = inset(P, -1.2), I = inset(P, .4), pos = [], idx = []; for (let i = 0; i < P.length; i++) { pos.push(O[i][0], 0, O[i][1], I[i][0], 0, I[i][1]); const q = i * 2, r2 = ((i + 1) % P.length) * 2; idx.push(q, r2, q + 1, q + 1, r2, r2 + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, foamMat); foamMat.side = THREE.DoubleSide; m.position.y = -.28; scene.add(m); FOAM.push(m); }
  // bateaux qui flottent
  const lvG = lv => { let G = LVG[lv]; if (!G) { G = LVG[lv] = new THREE.Group(); G.userData.lv = lv; G.visible = lvOk(lv, CL); scene.add(G); } return G; }, BMAT = {};
  /* bateau de loisirs.glb copié (il tangue avec BOATS) : vedette à moteur (âge moderne), yacht doré (âge d'or) ; coque teintée hc ; emprise w × l tournée de ry */
  function lBoat(n, x, z, ry, lv, hc, w, l) { const node = MODELS.loisirs && MODELS.loisirs.scene.getObjectByName(n); if (!node) return false; const c = node.clone(true); c.position.set(0, 0, 0);
    c.traverse(o => { if (!o.isMesh) return; const nm = (o.material.name || '').replace(/\.\d+$/, ''), gl = ['flame', 'lamp', 'light'].includes(nm); o.material = nm === 'hull' && hc ? new THREE.MeshLambertMaterial({ color: hc }) : BMAT[nm] || (BMAT[nm] = gl ? new THREE.MeshBasicMaterial({ color: o.material.color }) : new THREE.MeshLambertMaterial({ color: o.material.color })); o.castShadow = !gl; });
    const g = new THREE.Group(); g.add(c); g.position.set(x, -.3, z); g.rotation.y = ry; lvG(lv).add(g); BOATS.push(g); const hx = w ? (Math.abs(Math.cos(ry)) * w + Math.abs(Math.sin(ry)) * l) / 2 : 3, hz = w ? (Math.abs(Math.sin(ry)) * w + Math.abs(Math.cos(ry)) * l) / 2 : 3, cb = [x - hx, z - hz, x + hx, z + hz]; COLL.push(cb); cb.lv = lv; return true; }
  const YOK = LOI('yacht_or'), VROT = [];
  for (const [x, z, col] of [[108, -28, '#ffffff'], [116, -12, '#e53945'], [126, -26, '#3b7bff'], [-120, 40, '#ffd84a'], [40, 130, '#ffffff']]) { const r0 = R() * 6, ry = x > 100 ? Math.PI / 2 : r0; VROT.push(ry); /* au port : amarrées dans l'axe du ponton (pas de chevauchement avec les saintoises) */ if (lBoat('vedette', x, z, ry, YOK ? 57 : 5, col, 2.6, 7.4)) continue; /* repli sans modèle : vedette en boîtes */
    const g = new THREE.Group(); const hull = new THREE.Mesh(new THREE.BoxGeometry(6, 1.2, 2.4), new THREE.MeshLambertMaterial({ color: col })); hull.position.y = .3; g.add(hull);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 1.8), new THREE.MeshLambertMaterial({ color: '#f0f0f0' })); cab.position.set(-.6, 1.5, 0); g.add(cab);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 4), new THREE.MeshLambertMaterial({ color: '#888' })); mast.position.set(1.2, 2.6, 0); g.add(mast);
    g.position.set(x, -.3, z); g.rotation.y = ry - Math.PI / 2; lvG(5).add(g); BOATS.push(g); const cb = [x - 3, z - 3, x + 3, z + 3]; COLL.push(cb); cb.lv = 5; } /* vedettes à moteur : à partir de l'âge moderne (niv. 5) ; avant, des saintoises et goélettes (port) */
  if (YOK && LOI('vedette')) { for (const i of [0, 1, 3]) { const [x, z] = [[108, -28], [116, -12], [126, -26], [-120, 40], [40, 130]][i]; lBoat('vedette', x, z, VROT[i], 7, ['#ffffff', '#e53945', '#3b7bff', '#ffd84a', '#ffffff'][i], 2.6, 7.4); }
    lBoat('yacht_or', 130.5, -27.5, Math.PI / 2, 7, null, 3.6, 11); lBoat('yacht_or', 40, 130, 2.2, 7, null, 3.6, 11); } /* âge d'or : deux yachts dorés au mouillage, trois vedettes */

  const GRASS = [];
  // touffes d'herbe et fleurs sur les pelouses (instanciées)
  { const blade = new THREE.BufferGeometry(); const V = []; for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, bx = Math.cos(a) * .12, bz = Math.sin(a) * .12, c = Math.cos(a + 1.6) * .07, s2 = Math.sin(a + 1.6) * .07; V.push(bx - c, 0, bz - s2, bx + c, 0, bz + s2, bx * 2.6, .26 + (k % 3) * .07, bz * 2.6); }
    blade.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); blade.computeVertexNormals();
    const spots = []; const lawns = [[0, 0, 186, 186, 2600]]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) lawns.push([-60 + 40 * i, -60 + 40 * j, 26, 26, 320]);
    for (const [cx, cz, w, d, n] of lawns) for (let k = 0; k < n; k++) { const x = cx + (R() - .5) * w, z = cz + (R() - .5) * d; const onRoad = GRID.some(g => Math.abs(x - g) < 6.6 && Math.abs(z) < 86) || GRID.some(g => Math.abs(z - g) < 6.6 && Math.abs(x) < 86);
      if (w > 100 ? onRoad : false) continue; if (!free(x, z, .3)) continue; if (Math.abs(x - 60) < 13.6 && Math.abs(z - 20) < 13.8) continue; /* pas de touffes sur le stade (terrain à tous les âges) */ if (Math.abs(x) > 92 || Math.abs(z) > 92) continue; if (w < 100 && (BLOCKTYPE[`${Math.round((cx + 60) / 40)},${Math.round((cz + 60) / 40)}`] === 'pave')) continue; spots.push([x, z]); }
    const im = new THREE.InstancedMesh(blade, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), spots.length); GRASS.push(im); const col = new THREE.Color();
    const inFont = (x, z) => Math.abs(x - 20) < 4.2 && Math.abs(z - 20) < 4.2; /* bassin de la fontaine du parc (6,7 × 6,7) : son emprise (LV 35/57/7) n'est pas active au semis (CL = 1), touffes et fleurs y sont écrasées (échelle 0) sans changer le tirage aléatoire */
    spots.forEach(([x, z], i) => { const sc = (.8 + R() * .7) * (inFont(x, z) ? 0 : 1); _q.setFromEuler(_e.set(0, R() * 6.28, 0)); _m.compose(new THREE.Vector3(x, groundY(x, z) + .16 * (groundY(x, z) > 0 ? 1 : 0), z), _q, new THREE.Vector3(sc, sc, sc)); im.setMatrixAt(i, _m);
      col.set(['#5aa84b', '#6dbd55', '#86cf66', '#4c9a42', '#9ad97a'][i % 5]); im.setColorAt(i, col); }); im.receiveShadow = true; scene.add(im);
    const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.09, 0), new THREE.MeshLambertMaterial(), 420); GRASS.push(fl); for (let i = 0; i < 420; i++) { const [x, z] = spots[Math.floor(R() * spots.length)] || [0, 0]; _m.makeTranslation(x + .1, groundY(x, z) + .5, z); if (inFont(x, z)) _m.makeScale(0, 0, 0); fl.setMatrixAt(i, _m); col.set(['#ff5c8a', '#ffd84a', '#ffffff', '#c06bff', '#ff8a3d'][i % 5]); fl.setColorAt(i, col); } scene.add(fl); }
  // ================================================================ personnages (low-poly)
  const GEO = { leg: new THREE.BoxGeometry(.26, .8, .28).translate(0, -.4, 0), arm: new THREE.BoxGeometry(.2, .72, .22).translate(0, -.36, 0), torso: new THREE.BoxGeometry(.62, .78, .36), head: new THREE.BoxGeometry(.46, .5, .44),
    hair: new THREE.BoxGeometry(.5, .16, .48), cap: new THREE.CylinderGeometry(.3, .3, .16, 10), visor: new THREE.BoxGeometry(.32, .05, .22), eye: new THREE.BoxGeometry(.07, .07, .02) };
  const SKINS = ['#6b3e23', '#8a5a3a', '#a86a40', '#5a3420', '#c58c5c', '#f1c27d', '#3d2314'], SHIRTS = ['#ff8a3d', '#3b7bff', '#ffd84a', '#3bd16f', '#ff5c8a', '#b07cff', '#ffffff', '#e53945', '#4fc3ff'], PANTS = ['#2b3a67', '#3b3b3b', '#6b4a2b', '#1f4f3f', '#c9b8a0'];
  const OUTFIT = { policier: ['#2c4fa3', '#1b2a55', '#1b2a55'], medecin: ['#ffffff', '#cfd6e0', null], infirmier: ['#9ad7c8', '#9ad7c8', null], maire: ['#2b2b3b', '#2b2b3b', null], mecanicien: ['#ff8a3d', '#2b3a67', '#ff8a3d'],
    docker: ['#ffd84a', '#2b3a67', '#ffb52e'], pecheur: ['#3bd16f', '#6b4a2b', '#e9d49b'], serveur: ['#ffffff', '#1b1b1b', null], banquier: ['#3a3f55', '#3a3f55', null], casseur: ['#2a2a2a', '#1b1b1b', '#111111'], epicier: ['#3bd16f', '#2b3a67', null], vendeur: ['#e53945', '#2b2b3b', null] };
  /* matières des personnages : peau (grain fin), t-shirt en jersey de coton, pantalon en toile de jean ; teintes du joueur ;
     occlusion ambiante cuite dans le modèle (couleurs de sommets) pour le volume (cou, aisselles, plis) */
  const BODYT = {}, BMC = {}; function bodyMat(kind, col) { const key = kind + col; if (BMC[key]) return BMC[key]; const tn = { skin: 'skin', shirt: 'knit', pants: 'denim' }[kind];
    if (!BODYT[tn]) BODYT[tn] = [ptex(tn), ptex(tn + '_n', false)]; const [mp, nm] = BODYT[tn];
    return BMC[key] = new THREE.MeshStandardMaterial({ color: col, map: mp, normalMap: nm, normalScale: new THREE.Vector2(kind === 'skin' ? .25 : .6, kind === 'skin' ? .25 : .6), roughness: kind === 'skin' ? .58 : kind === 'pants' ? .92 : .96, metalness: 0, envMapIntensity: .35, vertexColors: true }); }
  function human(o) { // o: {skin, shirt, pants, cap}
    const g = new THREE.Group(); const body = new THREE.Group(); g.add(body); let L, Rr, AL, AR, hair;
    if (MODELS.human) { const m = MODELS.human.scene.clone(true); const sm = o.pattern ? patternMat(o.pattern) : mat(o.shirt); const hairs = [];
      const MAP = { skin: bodyMat('skin', o.skin), shirt: o.pattern ? sm : bodyMat('shirt', o.shirt), pants: bodyMat('pants', o.pants), hair: hmat(o.hair || '#1b1410'), brow: mat(o.hair || '#1b1410'), shoe: mat(o.shoes || '#f2f2f2') }; const hs = o.hairStyle || 'court';
      m.traverse(n => { if (/^Hair_/.test(n.name)) n.visible = n.name === 'Hair_' + hs; if (/^Beard_/.test(n.name)) n.visible = n.name === 'Beard_' + o.beard; });
      m.traverse(n => { if (n.isMesh) { const k = n.material.name; if (MAP[k]) n.material = MAP[k]; if (k === 'hair' && n.parent && /^Hair_/.test(n.parent.name || n.name)) hairs.push(n); if (k === 'hair' && /^Hair_/.test(n.name)) hairs.push(n); n.castShadow = true; } });
      L = m.getObjectByName('LegL'); Rr = m.getObjectByName('LegR'); AL = m.getObjectByName('ArmL'); AR = m.getObjectByName('ArmR'); hair = { set visible(v) { if (!v) m.traverse(n => { if (/^Hair_/.test(n.name) && hs !== 'rase') n.visible = /afro/.test(n.name) ? false : false; }); } }; body.add(m); }
    else {
    L = new THREE.Mesh(GEO.leg, mat(o.pants)); Rr = new THREE.Mesh(GEO.leg, mat(o.pants)); L.position.set(-.16, .82, 0); Rr.position.set(.16, .82, 0);
    const sm = o.pattern ? patternMat(o.pattern) : mat(o.shirt); const T = new THREE.Mesh(GEO.torso, sm); T.position.y = 1.22; AL = new THREE.Mesh(GEO.arm, sm); AR = new THREE.Mesh(GEO.arm, sm); AL.position.set(-.42, 1.56, 0); AR.position.set(.42, 1.56, 0);
    const H = new THREE.Mesh(GEO.head, mat(o.skin)); H.position.y = 1.88; hair = new THREE.Mesh(GEO.hair, mat(o.hair || '#1b1410')); hair.position.y = 2.17;
    const e1 = new THREE.Mesh(GEO.eye, mat('#111')), e2 = e1.clone(); e1.position.set(-.1, 1.92, .225); e2.position.set(.1, 1.92, .225);
    body.add(L, Rr, T, AL, AR, H, hair, e1, e2); for (const q of [L, Rr, T, AL, AR, H]) q.castShadow = true; }
    if (o.cap) { const c = new THREE.Mesh(GEO.cap, mat(o.cap)); c.position.y = 2.2; const v = new THREE.Mesh(GEO.visor, mat(o.cap)); v.position.set(0, 2.14, .28); body.add(c, v); hair.visible = false; }
    if (o.hat === 'straw') { const b = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, .04, 14), mat('#e9cf7a')); b.position.y = 2.16; const t = new THREE.Mesh(new THREE.CylinderGeometry(.24, .28, .26, 12), mat('#e2c46a')); t.position.y = 2.3; const r = new THREE.Mesh(new THREE.CylinderGeometry(.285, .285, .07, 12), mat('#c0392b')); r.position.y = 2.22; body.add(b, t, r); hair.visible = false; }
    if (o.hat === 'bob') { const b = new THREE.Mesh(new THREE.CylinderGeometry(.27, .4, .26, 12), mat('#3b7bff')); b.position.y = 2.24; body.add(b); hair.visible = false; }
    if (o.hat === 'crown') { const gold = new THREE.MeshStandardMaterial({ color: '#ffcf3a', metalness: .85, roughness: .25, emissive: '#5a3a00' }); const c = new THREE.Mesh(new THREE.CylinderGeometry(.26, .24, .18, 10, 1, true), gold); c.position.y = 2.25; body.add(c);
      for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; const sp = new THREE.Mesh(new THREE.ConeGeometry(.06, .16, 4), gold); sp.position.set(Math.cos(a) * .24, 2.41, Math.sin(a) * .24); body.add(sp); } }
    if (o.glasses) { const gm = mat(o.glasses === 'star' ? '#ffcf3a' : '#111'); const gl = new THREE.Mesh(new THREE.BoxGeometry(.42, .1, .03), gm); gl.position.set(0, 1.93, .235); body.add(gl); if (o.glasses === 'star') { const l = new THREE.Mesh(new THREE.BoxGeometry(.36, .08, .02), mat('#ff5c8a')); l.position.set(0, 1.93, .25); body.add(l); } }
    if (o.chain) { const ch = new THREE.Mesh(new THREE.TorusGeometry(.2, .03, 6, 16, Math.PI), new THREE.MeshStandardMaterial({ color: '#ffcf3a', metalness: .9, roughness: .2 })); ch.rotation.set(Math.PI * .55, 0, Math.PI); ch.position.set(0, 1.5, .19); body.add(ch); }
    if (MODELS.human) { for (const c of [...body.children]) { if (c.isGroup && c.children.length && c.getObjectByName && c.getObjectByName('Torso')) continue; /* accessoires remis à l'échelle de la vraie tête (modèle réaliste, tête centrée à 1,655 m) */
        if (c.position.y >= 1.8) { c.position.set(c.position.x * .36, 1.62 + (c.position.y - 1.9) * .45, c.position.z * .4); c.scale.set(c.scale.x * .36, c.scale.y * .45, c.scale.z * .38); }
        else if (c.position.y > 1.4 && c.position.y < 1.6) { c.position.set(c.position.x, 1.36, c.position.z * .55); c.scale.multiplyScalar(.6); } } }
    else { const k = .8; for (const c of [...body.children]) { if (c.position.y >= 1.66) { c.position.set(c.position.x * k, 1.9 + (c.position.y - 1.9) * k, c.position.z * k); c.scale.multiplyScalar(k); } else if (c.position.y > 1.5 && Math.abs(c.position.x) > .25) c.position.x *= .9; else if (c.position.y > 1 && c.position.y < 1.5) c.scale.x *= .9; } } // proportions plus réalistes : tête plus petite, buste et épaules plus fins
    const fnd = n => { let r = null; body.traverse(q => { if (!r && q.name === n) r = q; }); return r; };
    g.userData = { L, R: Rr, AL, AR, body, SL: fnd('ShinL'), SR: fnd('ShinR'), FL: fnd('ForeL'), FR: fnd('ForeR'), HD: fnd('Head'), HH: (() => { const l = []; body.traverse(q => { if (/^(Hair|Beard)_/.test(q.name) && q.parent && !/^(Hair|Beard)_/.test(q.parent.name)) l.push(q); }); return l; })(), TO: fnd('Torso'), ph: Math.random() * 6, look: 0, lookT: 2 + Math.random() * 4 }; return g;
  }
  const EMOTES = [['wave', '👋', 'Saluer'], ['dance', '💃', 'Danser'], ['sit', '🪑', 'S\'asseoir'], ['clap', '👏', 'Applaudir'], ['cheer', '🙌', 'Célébrer']];
  function emotePose(g, e, t) { const u = g.userData; joints(u, 0, 0, -.08, -.08); u.L.rotation.set(0, 0, 0); u.R.rotation.set(0, 0, 0); u.AL.rotation.set(0, 0, 0); u.AR.rotation.set(0, 0, 0); u.body.position.y = 0; u.body.rotation.y = 0;
    if (e === 'wave') { u.AR.rotation.z = 2.6 + Math.sin(t * 9) * .35; }
    else if (e === 'dance') { const s2 = Math.sin(t * 6); u.body.rotation.y = s2 * .35; u.body.position.y = Math.abs(Math.sin(t * 6)) * .12; u.AL.rotation.z = -1.9 - s2 * .5; u.AR.rotation.z = 1.9 - s2 * .5; u.L.rotation.x = s2 * .35; u.R.rotation.x = -s2 * .35; }
    else if (e === 'sit') { u.L.rotation.x = -1.45; u.R.rotation.x = -1.45; joints(u, 1.45, 1.45, -.4, -.4); u.body.position.y = -.58; u.AL.rotation.x = -.5; u.AR.rotation.x = -.5; }
    else if (e === 'clap') { const c = Math.abs(Math.sin(t * 10)); u.AL.rotation.x = -1.3; u.AR.rotation.x = -1.3; u.AL.rotation.z = .1 + c * .35; u.AR.rotation.z = -.1 - c * .35; }
    else if (e === 'cheer') { const j = Math.abs(Math.sin(t * 5)); u.body.position.y = j * .35; u.AL.rotation.z = -2.8 + j * .3; u.AR.rotation.z = 2.8 - j * .3; } }
  function joints(u, kL, kR, eL, eR) { if (u.SL) u.SL.rotation.x = kL; if (u.SR) u.SR.rotation.x = kR; if (u.FL) u.FL.rotation.x = eL; if (u.FR) u.FR.rotation.x = eR; } /* genoux et coudes (modèle réaliste) */
  function animHuman(g, speed, dt) { const u = g.userData; u.AL.rotation.z = u.AR.rotation.z = 0; u.body.rotation.y = 0; u.ph += dt * (speed > 4 ? 13 : 8.5) * (speed > .1 ? 1 : 0); const a = speed > .1 ? Math.sin(u.ph) * (speed > 4 ? .9 : .55) : 0;
    u.L.rotation.x = a; u.R.rotation.x = -a; u.AL.rotation.x = -a * .8; u.AR.rotation.x = a * .8; u.body.position.y = speed > .1 ? Math.abs(Math.cos(u.ph)) * .06 : Math.sin(performance.now() / 600 + u.ph) * .012;
    { /* vie : respiration, léger balancement du poids au repos, la tête qui regarde autour ; en marchant, les épaules tournent à l'opposé des hanches */
      const tn = performance.now() / 1000; if (u.TO) { u.TO.rotation.y = speed > .1 ? Math.sin(u.ph) * (speed > 4 ? .16 : .09) : 0; u.TO.scale.set(1, 1 + (speed > .1 ? 0 : Math.sin(tn * 1.7 + u.ph) * .008), 1 + (speed > .1 ? 0 : Math.sin(tn * 1.7 + u.ph) * .015)); }
      u.body.rotation.z = speed > .1 ? Math.sin(u.ph) * .025 : Math.sin(tn * .45 + u.ph) * .012;
      if (u.HD) { u.lookT -= dt; if (u.lookT < 0) { u.look = speed > .1 ? 0 : (Math.random() - .5) * 1.1; u.lookT = 2 + Math.random() * 5; } u.HD.rotation.y += (u.look - u.HD.rotation.y) * Math.min(1, dt * 3); u.HD.rotation.x = speed > .1 ? Math.abs(Math.cos(u.ph)) * .03 : 0; for (const h of u.HH) h.rotation.copy(u.HD.rotation); } }
    { const run = speed > 4, K = speed > .1 ? (run ? 1.25 : .75) : 0, c = Math.cos(u.ph); /* le genou se plie quand la jambe passe devant (phase de balancement), le coude reste un peu fléchi */ joints(u, (speed > .1 ? .08 : 0) + Math.max(0, -c) * K, (speed > .1 ? .08 : 0) + Math.max(0, c) * K, -(speed > .1 ? (run ? .9 : .25) + Math.max(0, -a) * .3 : .08), -(speed > .1 ? (run ? .9 : .25) + Math.max(0, a) * .3 : .08)); } }
  const PATTERN = {}; function patternMat(kind) { if (PATTERN[kind]) return PATTERN[kind]; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    if (kind === 'madras') { g.fillStyle = '#ffd84a'; g.fillRect(0, 0, 64, 64); g.globalAlpha = .7; for (const [col, o, w] of [['#e53945', 0, 14], ['#e53945', 32, 8], ['#3bd16f', 18, 6], ['#3b7bff', 46, 5]]) { g.fillStyle = col; g.fillRect(o, 0, w, 64); g.fillRect(0, o, 64, w); } }
    else { g.fillStyle = '#3bd16f'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ffd84a'; g.fillRect(0, 22, 64, 20); g.fillStyle = '#e53945'; g.fillRect(0, 0, 64, 8); g.fillStyle = '#fff'; g.font = '900 20px system-ui'; g.fillText('10', 20, 38); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; return PATTERN[kind] = new THREE.MeshLambertMaterial({ map: t }); }
  function outfitFor(id, job, lookOv) { const h = hashStr(id); const o = OUTFIT[job] || []; const P = api.prof(id) || {}; const w = P.vw || {}; const lk = lookOv || P.vl || null;
    const pick = sl => w[sl] !== undefined && w[sl] !== null && WEAR[sl][w[sl]] ? WEAR[sl][w[sl]][1] : null; const sh = pick('shirt'), ht = pick('hat');
    return { skin: lk ? LOOKP.skin[lk.skin] || SKINS[0] : SKINS[h % SKINS.length], hairStyle: lk ? lk.hair : ['court', 'afro', 'locks', 'nattes', 'tresses', 'chignon', 'rase'][(h >> 5) % 7], beard: lk ? lk.beard : ['', '', 'barbe', 'bouc'][(h >> 9) % 4], shoes: lk ? LOOKP.shoes[lk.shoes] : '#f2f2f2',
      shirt: sh && sh[0] === '#' ? sh : o[0] || SHIRTS[(h >> 3) % SHIRTS.length], pattern: sh && sh[0] !== '#' ? sh : null, pants: o[1] || (lk ? LOOKP.pants[lk.pants] : PANTS[(h >> 7) % PANTS.length]),
      cap: ht === 'cap' ? (o[2] || '#ff5c8a') : ht ? null : o[2] || null, hat: ht && ht !== 'cap' ? ht : null, glasses: pick('glasses'), chain: pick('chain'), hair: lk ? LOOKP.hc[lk.hc] : ['#1b1410', '#3a2414', '#111', '#5a3a1a'][(h >> 11) % 4] }; }
  const wearKey = id => { const P = api.prof(id) || {}; return JSON.stringify([P.vw || {}, P.vl || {}, P.vc || {}]); };
  // étiquette au-dessus de la tête (pseudo + avatar Discord + métier)
  function tagSprite(name, job, avatar, me) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const draw = img => { const g = c.getContext('2d'); g.clearRect(0, 0, 512, 128); g.font = '800 46px system-ui,sans-serif'; const txt = (job ? JOBE[job] + ' ' : '') + name; const w = Math.min(470, g.measureText(txt).width + (img ? 96 : 40));
      const x0 = 256 - w / 2; g.fillStyle = me ? 'rgba(88,101,242,.92)' : 'rgba(16,18,40,.82)'; g.beginPath(); g.roundRect(x0, 20, w, 84, 42); g.fill();
      if (img) { g.save(); g.beginPath(); g.arc(x0 + 44, 62, 32, 0, 7); g.clip(); g.drawImage(img, x0 + 12, 30, 64, 64); g.restore(); }
      g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(txt, x0 + (img ? 86 : 20), 64, w - (img ? 100 : 40)); t.needsUpdate = true; };
    draw(null); if (avatar) { const im = new Image(); im.onload = () => draw(im); im.src = avatar; }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false })); s.scale.set(4.4, 1.1, 1); s.position.y = 3.1; s.renderOrder = 5; return s;
  }
  function bubbleSprite(text) { const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d'); g.font = '700 34px system-ui,sans-serif';
    const words = text.split(' '); const lines = ['']; for (const w of words) { const l = lines[lines.length - 1]; if (g.measureText(l + ' ' + w).width > 440 && l) lines.push(w); else lines[lines.length - 1] = (l ? l + ' ' : '') + w; } lines.splice(3);
    const h = 30 + lines.length * 40; g.fillStyle = 'rgba(255,255,255,.96)'; g.beginPath(); g.roundRect(16, 160 - h - 10, 480, h, 22); g.fill(); g.fillStyle = '#1b1b2e'; lines.forEach((l, i) => g.fillText(l, 36, 160 - h + 24 + i * 40));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false })); s.scale.set(4, 1.25, 1); s.position.y = 4; s.renderOrder = 6; return s; }

  // ---------------------------------------------------------------- PNJ importants (dialogues gérés par le serveur)
  const KEY_NPC = [
    { n: 'jorel', name: 'Jorel', look: { skin: '#5a3420', shirt: '#ff8a3d', pants: '#3b4a8a' }, path: [[-60, -15.2], [-46, -15.2]], sp: 1.1 },
    { n: 'colette', name: 'Mamie Colette', look: { skin: '#8a5a3a', shirt: '#f0f0f0', pants: '#c9b8a0', hair: '#d9d9d9' }, path: [[14, 25.2]], sp: 0 },
    { n: 'max', name: 'Tonton Max', look: { skin: '#5a3420', shirt: '#ffe14f', pants: '#2b2b2b', cap: '#ff9a2e' }, path: [[93, -12], [93, -2]], sp: .8 },
    { n: 'odette', name: 'Odette', look: { skin: '#a86a40', shirt: '#b07cff', pants: '#3a2a5a' }, path: [[-74, 32.5], [-46, 32.5]], sp: .9 }];
  const PED_NAMES = ['Jérôme', 'Nadia', 'Ti-Paul', 'Sonia', 'Marcel', 'Ginette', 'Kévin', 'Laetitia', 'Ruddy', 'Maëva', 'Dédé', 'Josiane', 'Yannick', 'Fanny', 'Willy', 'Rosette', 'Steeve', 'Lucette'];
  const PED_LINES = ['Belle journée hein ! ☀️', 'Tu as vu le nouveau maire ? Il paraît qu\'il veut refaire la plage.', 'Fais attention, il paraît que des casseurs rôdent la nuit…', 'Le Ti Kafé fait les meilleurs accras de l\'île !', 'Si tu cherches du travail, va voir le tableau des métiers à la mairie.',
    'Les pêcheurs rentrent au ponton avec du beau poisson.', 'Il va pleuvoir ce soir, je le sens dans mes genoux.', 'Tu connais Tonton Max ? Ses devinettes me rendent fou 😂', 'Mamie Colette connaît tous les proverbes de l\'île.', 'Le dimanche, tout le monde va à la plage !',
    'J\'ai perdu mon chemin… c\'est par où le Ti Kafé ?', 'Odette cherche encore son chat, le pauvre.', 'Moi je suis pêcheur depuis 30 ans. La mer, c\'est la vie.', 'Il paraît que la police fait des rondes la nuit.', 'Wesh ! Bien ou bien ?'];
  const NPCS = [];
  function loopPath(cx, cz, h) { return [[cx - h, cz - h], [cx + h, cz - h], [cx + h, cz + h], [cx - h, cz + h]]; }
  function pathPos(path, d) { if (path.length === 1) return { x: path[0][0], z: path[0][1], r: 0 };
    let C = path._c; if (!C || C.n !== path.length) { /* points et longueurs mis en cache sur le chemin (recalculés seulement si le chemin change de taille) */ const lp = path.length > 2, P = lp ? path.concat([path[0]]) : path; let L0 = 0; const S0 = []; for (let i = 0; i < P.length - 1; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); S0.push(l); L0 += l; } C = path._c = { n: path.length, loop: lp, pts: P, seg: S0, L: L0 }; }
    const loop = C.loop, pts = C.pts, seg = C.seg, L = C.L;
    let u = loop ? ((d % L) + L) % L : ((d % (2 * L)) + 2 * L) % (2 * L); let back = false; if (!loop && u > L) { u = 2 * L - u; back = true; }
    for (let i = 0; i < seg.length; i++) { if (u <= seg[i]) { const k = u / seg[i], a = pts[i], b = pts[i + 1]; const dx = (b[0] - a[0]) * (back ? -1 : 1), dz = (b[1] - a[1]) * (back ? -1 : 1); return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, r: Math.atan2(dx, dz) }; } u -= seg[i]; }
    return { x: pts[0][0], z: pts[0][1], r: 0 }; }
  for (const k of KEY_NPC) { const g = human(k.look); g.add(tagSprite(k.name + ' 💬', '', null, false)); scene.add(g); NPCS.push({ ...k, g, d: Math.random() * 30, key: true, x: k.path[0][0], z: k.path[0][1] }); }
  /* 👕 les habitants s'habillent selon l'âge : madras et chapeaux de paille au village, mélange à l'âge colonial, tenues modernes ensuite */
  function pedLook(i) { const base = { skin: SKINS[i % SKINS.length] };
    if (CL < 3) return { ...base, pattern: i % 3 !== 2 ? 'madras' : null, shirt: ['#f4efe2', '#e9d8b4', '#ffffff'][i % 3], pants: ['#f4efe2', '#c9b48a', '#6b4a2c', '#ffffff'][i % 4], hat: i % 2 === 0 ? 'straw' : null, cap: null };
    if (CL < 5) return { ...base, pattern: i % 4 === 0 ? 'madras' : null, shirt: ['#f4efe2', '#cfe7f5', '#ffe1a8', '#ffffff', '#c9f2c2'][i % 5], pants: ['#f4efe2', '#3a3f4a', '#c9b48a', '#2b2b3b'][i % 4], hat: i % 3 === 0 ? 'straw' : null, cap: null };
    return { ...base, shirt: SHIRTS[(i * 5) % SHIRTS.length], pants: PANTS[i % PANTS.length], cap: i % 5 === 0 ? SHIRTS[(i + 2) % SHIRTS.length] : null }; }
  let pedAge = 0; function pedRefresh() { const a = CL < 3 ? 1 : CL < 5 ? 2 : 3; if (a === pedAge) return; const first = !pedAge; pedAge = a; if (first && a === 1) return; /* au démarrage, les habitants sont créés pour le village */
    NPCS.forEach((n, i) => { if (!String(n.n).startsWith('ped')) return; const k = +String(n.n).slice(3), g = human(pedLook(k)); g.add(tagSprite(n.name, '', null, false)); g.children[g.children.length - 1].visible = false; g.position.copy(n.g.position); g.rotation.copy(n.g.rotation); scene.remove(n.g); n.g.traverse(o => { if (o.material && o.material.map && o.material.map.isCanvasTexture && !Object.values(PATTERN).some(P => P.map === o.material.map)) o.material.map.dispose(); if (o.isSprite && o.material) o.material.dispose(); }); scene.add(g); n.g = g; }); }
  PED_NAMES.forEach((name, i) => { const bi = i % 4, bj = Math.floor(i / 4) % 4; const cx = -60 + 40 * ((bi + i) % 4), cz = -60 + 40 * bj; const look = pedLook(i);
    const g = human(look); g.add(tagSprite(name, '', null, false)); g.children[g.children.length - 1].visible = false; scene.add(g);
    NPCS.push({ n: 'ped' + i, name, g, path: loopPath(cx, cz, 14.2), sp: 1 + (i % 3) * .25, d: R() * 100, line: PED_LINES[i % PED_LINES.length], x: cx, z: cz, rev: i % 2 }); });
  // ---------------------------------------------------------------- circulation
  const CARS = []; const CAR_COLS = ['#e53945', '#3b7bff', '#ffd84a', '#ffffff', '#1b1b2e', '#3bd16f', '#ff8a3d', '#b07cff', '#c0c0c0'];
  function carMesh(col) { if (MODELS.car) { const c = MODELS.car.scene.clone(true); const pm = new THREE.MeshStandardMaterial({ color: col, roughness: .35, metalness: .25 }); c.traverse(n => { if (n.isMesh) { if (n.material.name === 'paint') n.material = pm; n.castShadow = true; } }); const g = new THREE.Group(); g.add(c); return g; }
    const g = new THREE.Group(); g.userData.ownGeo = true; const b = new THREE.Mesh(new THREE.BoxGeometry(1.9, .75, 4.2), mat(col)); b.position.y = .72; const c = new THREE.Mesh(new THREE.BoxGeometry(1.7, .65, 2.2), mat('#bfe6ff')); c.position.set(0, 1.4, -.2);
    g.add(b, c); for (const [x, z] of [[-.95, 1.35], [.95, 1.35], [-.95, -1.35], [.95, -1.35]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, .3, 10), mat('#151515')); w.rotation.z = Math.PI / 2; w.position.set(x, .4, z); g.add(w); }
    const hl = new THREE.Mesh(new THREE.BoxGeometry(1.5, .2, .05), new THREE.MeshBasicMaterial({ color: '#fff6c8' })); hl.position.set(0, .8, 2.12); g.add(hl); b.castShadow = true; return g; }
  const ROUTES = [[...CURVES[2].pts.filter((_, i) => i % 2 === 0), [80, 80]], [[-38, -38], [38, -38], [38, 38], [-38, 38]], [[-42, 42], [42, 42], [42, -42], [-42, -42]], [[-78, -78], [78, -78], [78, 78], [-78, 78]], [[-82, 82], [82, 82], [82, -82], [-82, -82]], [[-2, -78], [-2, 78], [2, 78], [2, -78]]];
  for (let i = 0; i < 11; i++) { const g = carMesh(CAR_COLS[i % CAR_COLS.length]); scene.add(g); CARS.push({ g, route: ROUTES[i % ROUTES.length], d: i * 37, v: 9 + (i % 3) * 2, cur: 0 }); } trafficVis();
  /* circulation : seulement les modèles débloqués au niveau de la ville (UNLOCK.veh du serveur), rhabillée quand le niveau change */
  let carDress = null, carsTM = [], carsLv = 0;
  function carsDress() { if (!carDress) return; let U = null; try { U = VS && VS.city && VS.city.unlock && VS.city.unlock.veh; } catch { U = null; } if (U) VEH_LV = U; carsLv = CL;
    const L = vehAt(Math.max(CL, 4), carsTM).filter(k => MODELS['veh_' + k]); if (!L.length) return;
    CARS.forEach((c, i) => { const k = L[i % L.length]; if (c.kind === k) return; c.pm = c.pm || new THREE.MeshStandardMaterial({ color: CAR_COLS[i % CAR_COLS.length], roughness: .35, metalness: .25 }); const n = carDress(k, c.pm), old = c.g.children[0];
      if (old) { n.position.copy(old.position); n.rotation.copy(old.rotation); n.scale.copy(old.scale); c.g.remove(old); } c.g.add(n); c.kind = k; }); }
  // dès que les voitures Blender sont chargées : on remplace l'ancien modèle (circulation + voitures garées)
  if (MODELS.vehReady) MODELS.vehReady.then(() => { const TM = ['citadine', 'berline', 'suv', 'pickup', 'van', 'citadine', 'berline', 'sportive'];
    const dress = (name, pm) => { const n = MODELS['veh_' + name].scene.clone(true); n.traverse(o => { if (o.isMesh) { if (o.material.name === 'paint') o.material = pm; o.castShadow = true; } }); return n; };
    carDress = dress; carsTM = TM.concat('supercar'); carsDress();
    PARKED.forEach(P => { if (!MODELS['veh_' + P.mname]) return; const n = dress(P.mname, P.pm); n.position.copy(P.c.position); n.rotation.copy(P.c.rotation); const par = P.c.parent || scene; par.remove(P.c); par.add(n); }); PARKED.length = 0; }).catch(() => { });

  // ================================================================ objets qui changent avec l'état du serveur (maisons, stands, projets)
  const DYN = { house: [], stand: {}, proj: {}, projSign: {} };
  function textPlane(w, h) { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true })); m.userData.draw = (lines, bg, fg) => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, c.width - 8, c.height - 8, 18); g.fill();
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const lh = (c.height - 16) / lines.length; lines.forEach((l, i) => { let fs = lh * .7; g.font = `900 ${fs}px system-ui`; while (g.measureText(l).width > c.width - 30 && fs > 8) { fs -= 2; g.font = `900 ${fs}px system-ui`; } g.fillText(l, c.width / 2, 8 + lh * (i + .5)); }); t.needsUpdate = true; }; return m; }
  const HFOOTB = [null, [4.2, 4.2, -1], [7.2, 6.2, -1], [6.8, 5.8, -1.2], [8.4, 7, -1.4], [9.4, 7.6, -1.6], [9.4, 7, -1.8], [9.4, 6, -2.4], [11.4, 6.6, -2.4], [11.4, 6.6, -2.4]];
  const HFOOT = [null, [7.4, 4.2, -1], [7.4, 5.8, -1.2], [6.8, 5.8, -1], [8.6, 7.6, -1.4], [9.6, 8.4, -1.4], [9.4, 6.4, -2.4], [9.4, 6.4, -3], [11.4, 7, -3], [11.4, 7, -3]];
  /* modèles Blender (tools/blender/village.py, port.py, landmarks.py) fusionnés dans le décor : origine au sol, façade vers +z ; les flammes et lampes brillent la nuit */
  function gModel(file, name, px, pz, rot = 0, tint = {}, py = 0) { const node = MODELS[file] && MODELS[file].scene.getObjectByName(name); if (!node) return false; node.updateMatrixWorld(true);
    const T = new THREE.Matrix4().makeTranslation(px, py, pz).multiply(new THREE.Matrix4().makeRotationY(rot)).multiply(new THREE.Matrix4().makeTranslation(-node.position.x, -node.position.y, -node.position.z));
    node.traverse(o => { if (!o.isMesh) return; const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(T, o.matrixWorld)); const nm = (o.material.name || '').replace(/\.\d+$/, ''), c = tint[nm] ? new THREE.Color(tint[nm]) : o.material.color, n = g.attributes.position.count, C = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) { C[k * 3] = c.r; C[k * 3 + 1] = c.g; C[k * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals(); g.userData = { lv: LV }; (['flame', 'lamp', 'light'].includes(nm) ? PARTS.glow : PARTS.op).push(g); }); return true; }
  function houseModel(name, px, pz, tint, rot = 0) { const node = MODELS.houses && MODELS.houses.scene.getObjectByName(name); if (!node) return false; node.updateMatrixWorld(true); const T = new THREE.Matrix4().makeTranslation(px, .16, pz).multiply(new THREE.Matrix4().makeRotationY(rot)).multiply(new THREE.Matrix4().makeTranslation(-node.position.x, 0, -node.position.z));
    node.traverse(o => { if (!o.isMesh) return; const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(T, o.matrixWorld)); const nm = (o.material.name || '').replace(/\.\d+$/, ''), c = tint[nm] ? new THREE.Color(tint[nm]) : o.material.color, n = g.attributes.position.count, C = new Float32Array(n * 3); for (let i = 0; i < n; i++) { C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); g.userData = { lv: LV }; PARTS.op.push(g); }); return true; }
  function buildBeach(lv, P, wall) { // construit en repère local (0,0), puis tourné : avant (+z) vers la route, arrière (-z) vers la mer
    const sO = PARTS.op, sG = PARTS.glow; PARTS.op = []; PARTS.glow = []; NOSOLID = true; const x = 0, z = 0, W = wall || P.wc;
    const WOOD = '#c9a06a', DARK = '#8a5a2b', TEAL = '#3fb6c9';
    const win = (wx, wy, wz, w, h) => glowBox(wx, wy, wz, w, h, .06, '#9ccbe8');
    const hm = (name, dx, dz, rot = 0) => houseModel(name, dx, dz, { wall: W, roof: '#3fb6c9', shut: TEAL, conc: W === P.wc ? null : W }, rot);
    const stilts = (w, d, h) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(sx * (w / 2 - .2), 0, sz * (d / 2 - .2), .14, h, DARK, 1); box(0, h, 0, w, .15, d, WOOD); for (let q = -w / 2; q < w / 2; q += .35) box(q + .17, h + .151, 0, .02, .005, d, '#a9824e'); };
    const rail = (w, d, h, open = 1.4) => { for (let q = -w / 2; q <= w / 2; q += .5) { box(q, h, -d / 2, .06, .8, .06, '#ffffff'); if (Math.abs(q) > open / 2) box(q, h, d / 2, .06, .8, .06, '#ffffff'); } box(0, h + .8, -d / 2, w, .06, .06, '#ffffff'); for (let q = -d / 2; q <= d / 2; q += .5) { box(-w / 2, h, q, .06, .8, .06, '#ffffff'); box(w / 2, h, q, .06, .8, .06, '#ffffff'); } };
    const ptree = (tx, tz, s2 = 1) => { cyl(tx, 0, tz, .18 * s2, 2 * s2, '#8a6538'); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; add('op', UNIT.box, tx + Math.cos(a) * 1.1 * s2, 2 * s2, tz + Math.sin(a) * 1.1 * s2, 2.2 * s2, .05, .5 * s2, '#3f9c44', -a, 0, -.35); } };
    const pool = (px, pz, w, d, y = .36) => { box(px, y, pz, w + 1, .12, d + 1, '#e8dcc3'); box(px, y + .02, pz, w, .12, d, '#3ac4f0'); box(px, y + .15, pz, w - .3, .01, d - .3, '#6fdcff'); };
    const lounger = (lx, lz, y = .4) => { box(lx, y + .15, lz, .7, .15, 1.8, '#ffffff'); add('op', UNIT.box, lx, y + .45, lz - .75, .7, .08, .7, '#ffffff', 0, .6); for (const q of [-.8, .8]) box(lx, y, lz + q, .6, .15, .06, '#9aa0aa'); };
    const torch = (tx, tz) => { cyl(tx, 0, tz, .05, 1.6, DARK, 1); glowBox(tx, 1.6, tz, .2, .3, .2, '#ffb347'); };
    if (lv < 0) { box(0, .01, 0, 12, .03, 12, '#e6cf92'); for (const [dx, dz] of [[-5.8, -5.8], [5.8, -5.8], [-5.8, 5.8], [5.8, 5.8]]) box(dx, 0, dz, .15, 1, .15, '#ff8a3d'); box(0, .7, 5.8, 11.6, .05, .05, '#ff8a3d'); }
    if (lv === 0) { box(0, .01, 0, 11.5, .04, 11.5, '#d8bd80'); for (const [dx, dz] of [[-5.6, -5.6], [5.6, -5.6], [-5.6, 5.6], [5.6, 5.6]]) box(dx, 0, dz, .15, 1.1, .15, '#3fb6c9'); for (let q = 0; q < 4; q++) box(-2.5 + q * .5, 0, -1.5, .4, .3, 2, WOOD); }
    if (lv === 1 && hm('cabane_b1', 0, -1)) { ptree(3.6, 2.6, .8); }
    else if (lv === 1) { stilts(4, 4, .9); box(0, 1.05, -.5, 3.4, 2.1, 2.6, WOOD); for (let q = -1.6; q < 1.7; q += .4) box(q, 1.05, .81, .04, 2.1, .03, '#a9824e'); roof4(0, 3.15, -.5, 4.4, 3.6, 1.5, '#d9b86a'); win(1, 2, .83, .7, .6); box(-.6, 1.05, .82, .8, 1.6, .06, DARK);
      for (let q = 0; q < 4; q++) box(-.6, q * .22, 2 + q * .1, .9, .06, .3, DARK); }
    if (lv === 2 && hm('bungalow_b2', 0, -1.2)) { }
    else if (lv === 2) { stilts(7.2, 6.2, .8); box(0, .95, -1, 6, 2.6, 4, '#e8d2a6'); for (let q = -2.9; q < 3; q += .35) box(q, .95, 1.01, .03, 2.6, .03, '#c9a06a'); gable(0, 3.55, -1, 6.8, 4.8, 1.6, DARK); rail(7.2, 6.2, .95); win(-1.8, 1.9, 1.03, 1.1, .9); win(1.8, 1.9, 1.03, 1.1, .9); box(0, .95, 1.03, 1, 2, .06, DARK);
      box(-2.4, 1.2, 2.3, 1.6, .05, .5, '#ff8a3d'); }
    if (lv === 3 && hm('case3', 0, -1.2)) { ptree(4.5, 3.5, .9); }
    else if (lv === 3) { box(0, 0, -1.2, 6.8, .4, 5.8, WOOD); box(0, .4, -1.2, 6.2, 2.8, 5, W); gable(0, 3.2, -1.2, 7, 5.8, 1.6, '#9aa0aa'); for (const dx of [-2, 2]) { win(dx, 1.6, 1.33, 1, 1); box(dx - .7, 1.5, 1.34, .3, 1.2, .05, TEAL); box(dx + .7, 1.5, 1.34, .3, 1.2, .05, TEAL); } box(0, .4, 1.34, 1, 2.1, .06, TEAL); ptree(4.5, 3.5, .9); }
    if (lv === 4 && hm('case4', 0, -.9)) { for (const dx of [-2.5, 2.5]) lounger(dx, -5.4); cyl(0, .4, -5.4, .05, 2.2, '#888', 1); add('op', UNIT.cone4, 0, 2.6, -5.4, 2.6, .6, 2.6, '#ff5c8a'); }
    else if (lv === 4) { box(0, 0, -1.4, 8.4, .4, 7, WOOD); box(0, .4, -.4, 7.6, 3, 5, W); roof4(0, 3.4, -.4, 8.6, 6, 1.8, TEAL); win(-2.5, 1.7, 2.13, 1.2, 1.1); win(2.5, 1.7, 2.13, 1.2, 1.1); box(0, .4, 2.13, 1.1, 2.2, .06, DARK);
      for (const dx of [-2.6, 0, 2.6]) glowBox(dx, 1, -2.93, 1.6, 1.8, .06, '#9ccbe8'); for (const dx of [-2.5, 2.5]) lounger(dx, -4.4); cyl(0, .4, -4.4, .05, 2.2, '#888', 1); add('op', UNIT.cone4, 0, 2.6, -4.4, 2.6, .6, 2.6, '#ff5c8a'); }
    if (lv === 5 && hm('maison5', 0, -1.2)) { for (const dx of [-2.5, 2.5]) lounger(dx, -5.6); }
    else if (lv === 5) { box(0, 0, -1.6, 9.4, .4, 7.6, WOOD); box(0, .4, -.6, 8.6, 5.8, 5.4, W); box(0, 3.3, -3.6, 8.6, .15, 1.6, '#ffffff'); rail(8.6, 1.6, 3.45, 0); roof4(0, 6.2, -.6, 9.6, 6.4, 2, '#e26d5a');
      for (const dx of [-3, 0, 3]) { win(dx, 1.5, 2.13, 1.1, 1.1); glowBox(dx, 3.8, -3.33, 1.2, 1.6, .06, '#9ccbe8'); glowBox(dx, 1.2, -3.33, 1.3, 1.6, .06, '#9ccbe8'); box(dx - .75, 1.4, 2.14, .3, 1.2, .05, TEAL); box(dx + .75, 1.4, 2.14, .3, 1.2, .05, TEAL); } box(1.6, .4, 2.13, 1.1, 2.3, .06, DARK); }
    if (lv >= 6) { const big = lv >= 8, vw = big ? 11 : 9, vz = lv === 6 ? -1.6 : -.6, vd = lv === 6 ? 6.6 : 5.6;
      const HCB = CL < 5 && CNODE('habitation_col_' + Math.min(lv, 8)) ? 'habitation_col_' + Math.min(lv, 8) : ''; /* avant l'âge moderne : habitation coloniale (commerces.glb), galerie et bassin côté mer */
      const MODB = HCB ? gModel('commerces', HCB, 0, vz + .4, Math.PI, { wall: W, roof: '#3fb6c9', shut: TEAL, conc: W === P.wc ? null : W }, .16) : hm(lv === 6 ? 'villa6' : lv === 7 ? 'villa7' : 'villa8', 0, vz + .4, Math.PI); /* baie vitrée et terrasse côté mer */
      if (!MODB) { box(0, 0, -1.8, vw + .6, .35, 9.5, WOOD); box(0, .35, vz, vw, 3.3, vd, '#f7f5f0'); box(0, 3.65, vz, vw + .8, .25, vd + .8, '#e6e2d8'); for (let q = -vw / 2; q <= vw / 2; q += .9) box(q, 3.9, vz - vd / 2 - .6, .12, .12, 1.4, WOOD);
      glowBox(0, .6, vz - vd / 2 - .03, vw * .8, 2.6, .06, '#9ccbe8'); box(vw * .3, .35, vz + vd / 2 + .03, 1.2, 2.3, .06, '#3a3a3a'); win(-vw * .25, 1.5, vz + vd / 2 + .04, 2, 1.2);
      if (big) { box(-1, 3.9, vz - .3, vw * .6, 2.8, vd * .75, W === P.wc ? '#ffffff' : W); box(-1, 6.7, vz - .3, vw * .6 + .8, .25, vd * .75 + .8, '#e6e2d8'); glowBox(-1, 4.2, vz - .3 - vd * .375 - .03, vw * .5, 2, .06, '#9ccbe8'); } }
      if (HCB) { /* habitation coloniale : bassin et galerie intégrés, pas de piscine ni de transats */ } else if (lv >= 7) { pool(big ? -1 : 0, -4.6, big ? 8 : 5.5, 2.6); for (const dx of [3.6, 4.8]) lounger(dx, -4.6); }
      else { for (const dx of [-2, 2]) lounger(dx, -5.2); }
      // 🅿️ parking des invités : 2 places en long devant la villa (côté route)
      box(0, 0, 4.65, 11.8, .05, 2.9, '#8f8a80'); for (const dx of [-5.85, 0, 5.85]) box(dx, .051, 4.65, .1, .01, 2.6, '#ffffff'); box(0, .051, 3.3, 11.6, .01, .08, '#ffffff');
      box(6.1, 0, 3.4, .1, 2.2, .1, '#3a3f4a'); glowBox(6.1, 2, 3.4, .6, .6, .08, '#2c6bd9'); glowBox(6.1, 2.17, 3.45, .12, .3, .02, '#ffffff'); glowBox(6.1, 2.03, 3.45, .3, .1, .02, '#ffffff'); glowBox(6.18, 2.17, 3.45, .12, .12, .02, '#ffffff');
      if (lv === 9) { box(0, -.1, -11.5, 2.4, .25, 10, WOOD); for (let q = -6.5; q >= -16; q -= 2) for (const sx of [-1.1, 1.1]) cyl(sx, -2, q, .12, 2.2, DARK); for (let q = -7; q >= -16; q -= 3) torch(1.2, q);
        box(3, -.35, -14.5, 2, .8, 5, '#ffffff'); box(3, .45, -15, 1.4, .7, 1.6, '#e8eef5'); torch(-6.3, 6.2); torch(6.3, 6.2); for (const dx of [-5.8, 5.8]) box(dx, 0, 0, .9, 1.2, 11, '#2f8f3a'); } }
    if (lv >= 2 && lv <= 5) { ptree(-5.4, 4.6, .7); }
    const g = new THREE.Group(); const om = new THREE.Mesh(merge(PARTS.op), city.material); om.castShadow = om.receiveShadow = true; g.add(om); if (PARTS.glow.length) g.add(new THREE.Mesh(merge(PARTS.glow), glowMat));
    PARTS.op = sO; PARTS.glow = sG; NOSOLID = false; g.position.set(P.cx, 0, P.cz); g.rotation.y = P.rot ?? Math.PI / 2; return g; }
  const isBH = h => !!(h && (h.beach || h.lagoon)); /* plage et bord du lagon : même maison (buildBeach) */
  const rotP = (h, lx, lz) => { const t = h.rot ?? (h.beach ? Math.PI / 2 : 0), c = Math.cos(t), sn = Math.sin(t); return [h.cx + lx * c + lz * sn, h.cz - lx * sn + lz * c]; }; // local (x, z) -> monde
  const rectW = (h, x0, z0, x1, z1) => { const P = [rotP(h, x0, z0), rotP(h, x1, z0), rotP(h, x0, z1), rotP(h, x1, z1)]; return [Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[1]))]; };
  function footRect(h, lv) { const F = (isBH(h) ? HFOOTB : HFOOT)[lv]; if (!F) return null; const [w, d, oz] = F; return rectW(h, -w / 2, oz - d / 2, w / 2, oz + d / 2); }
  function footRectOld(h, lv) { const F = (isBH(h) ? HFOOTB : HFOOT)[lv]; if (!F) return null; const [w, d, oz] = F; if (!h.beach) return [h.cx - w / 2, h.cz + oz - d / 2, h.cx + w / 2, h.cz + oz + d / 2];
    // repère local tourné de 90° : local (x, z) -> monde (z, -x)
    return [h.cx + oz - d / 2, h.cz - w / 2, h.cx + oz + d / 2, h.cz + w / 2]; }
  function buildLevel(lv, P, wall, roof) { if (P.beach || P.lagoon) return buildBeach(lv, P, wall); /* plage et bord du lagon : maisons pieds dans l'eau */
    if ((lv === 1 || lv === 2) && CL < 3 && MODELS.village) { /* âge des cases : les premières maisons sont des cases en paille et en bois, pas des mobil-homes */ const sO = PARTS.op, sG = PARTS.glow, L0 = LV; PARTS.op = []; PARTS.glow = []; LV = 1;
      const ok = gModel('village', lv === 1 ? 'case' : 'case2', 0, 0); const g = new THREE.Group(); if (ok) { const m = new THREE.Mesh(merge(PARTS.op), city.material); m.castShadow = m.receiveShadow = true; g.add(m); if (PARTS.glow.length) g.add(new THREE.Mesh(merge(PARTS.glow), glowMat)); }
      PARTS.op = sO; PARTS.glow = sG; LV = L0; if (ok) { g.position.set(P.cx, 0, P.cz); g.rotation.y = P.rot || 0; return g; } } // construit autour de (0, 0) puis posé et tourné face à sa rue
    const g = buildLevel0(lv, { ...P, cx: 0, cz: 0 }, wall, roof); if (lv === 9) { const c = glbVeh('sportive', '#ffcf3a') || carMesh('#ffcf3a'); c.position.set(1.92, .16, 3.6); g.add(c); }
    g.position.set(P.cx, 0, P.cz); g.rotation.y = P.rot || 0; return g; }
  function buildLevel0(lv, P, wall, roof) { const sO = PARTS.op, sG = PARTS.glow; PARTS.op = []; PARTS.glow = []; NOSOLID = true; const x = P.cx, z = P.cz, W = wall || P.wc, RF = roof || P.rc;
    const SH = SHUT[(P.addr || '').length % SHUT.length]; const win = (wx, wy, wz, w, h, side) => { if (side === 'x') return glowBox(wx, wy, wz, .06, h, w, '#5d7f99'); glowBox(wx, wy, wz, w, h, .06, '#5d7f99'); box(wx, wy + h, wz + .04, w + .25, .1, .08, '#ffffff'); box(wx, wy - .1, wz + .08, w + .3, .1, .16, '#ffffff'); if (wy < 3 || h < 1.6) for (const q of [-1, 1]) box(wx + q * (w / 2 + .27), wy, wz + .05, .48, h, .05, SH); };
    const door = (dx, dz, c = '#6b3e23') => box(x + dx, .16, z + dz, 1.2, 2.2, .1, c);
    const hm = (name, dx, dz) => houseModel(name, x + dx, z + dz, { wall: W, roof: RF, shut: SH, conc: W === P.wc ? null : W });
    const ptree = (tx, tz, s2 = 1) => { cyl(tx, .16, tz, .18 * s2, 1.8 * s2, '#6b4420'); ball(tx, 2.4 * s2, tz, 1.2 * s2, '#4fb04f', .85); };
    const pool = (px, pz, w, d) => { box(px, .16, pz, w + .8, .25, d + .8, '#f4f1ea'); box(px, .2, pz, w, .23, d, '#3ac4f0'); box(px, .44, pz, w - .3, .01, d - .3, '#6fdcff'); };
    if (lv < 0) { box(x, .14, z, 12, .05, 12, '#a7d98a'); for (const [dx, dz] of [[-5.8, -5.8], [5.8, -5.8], [-5.8, 5.8], [5.8, 5.8]]) box(x + dx, .16, z + dz, .15, 1, .15, '#ff8a3d'); box(x, .7, z + 5.8, 11.6, .05, .05, '#ff8a3d'); }
    if (lv === 0) { box(x, .14, z, 11.5, .06, 11.5, '#8a6a45'); for (const [dx, dz] of [[-5.6, -5.6], [5.6, -5.6], [-5.6, 5.6], [5.6, 5.6]]) box(x + dx, .16, z + dz, .15, 1.1, .15, '#ffd84a');
      for (let q = 0; q < 6; q++) box(x - 3 + (q % 3) * .5, .2 + Math.floor(q / 3) * .3, z - 2, .45, .28, .9, '#c0573b'); box(x + 2.5, .2, z - 1.5, 1.6, .6, 1, '#7d8597'); cyl(x + 1.6, .2, z - 1.5, .25, .25, '#151515'); }
    if (lv === 1 && hm('ticase1', -.6, -1)) { ptree(x + 4.2, z + 3, .7); }
    else if (lv === 1) { box(x, .55, z - 1, 7, 2.4, 3, '#f1f1ec'); box(x, 1.3, z + .51, 7, .3, .02, '#3b8bd9'); box(x, 2.95, z - 1, 7.2, .12, 3.2, '#d9d9d2'); for (const dx of [-2.4, 2.2]) win(x + dx, 1.4, z + .52, 1.3, .8); door(.2, .52, '#c9ccd4');
      for (const dx of [-1.8, 1.8]) { cyl(x + dx, .16, z - 1, .32, .2, '#151515'); } box(x, .16, z + 1, 1.4, .25, .8, '#9aa0aa'); box(x + 2.5, .16, z + 2.4, .5, .5, .5, '#ffffff'); box(x - 2.5, .16, z + 2.2, 1.2, .06, 2, '#3bd16f'); }
    if (lv === 2 && hm('bungalow2', 0, -1.2)) { ptree(x - 4.6, z + 3.6, .8); }
    else if (lv === 2) { box(x, .16, z - 1, 7, 3, 5.5, '#b9c7d6'); box(x, 3.16, z - 1, 7.4, .2, 5.9, '#8e9aa8'); for (let q = -3; q <= 3; q += .7) box(x + q, .2, z + 1.77, .05, 2.9, .04, '#a3b1c0'); for (const dx of [-2.3, 2.3]) win(x + dx, 1.5, z + 1.78, 1.4, 1); door(0, 1.78, '#5a6b7d'); box(x, .16, z + 2.5, 1.6, .2, 1.2, '#9aa0aa'); box(x + 3.9, .16, z - 2, .6, .9, .6, '#3b3b3b'); }
    if (lv === 3 && hm('case3', 0, -1)) { ptree(x + 4.5, z + 3.5, .8); }
    else if (lv === 3) { box(x, .16, z - 1, 6.5, 3, 5.5, W); roof4(x, 3.16, z - 1, 7.3, 6.3, 1.8, RF); win(x - 2, 1.4, z + 1.78, 1, 1); win(x + 2, 1.4, z + 1.78, 1, 1); door(0, 1.78); box(x, .16, z + 2.4, 2.2, .2, 1.2, '#c79a6a'); ptree(x + 4.5, z + 3.5, .8); box(x, .16, z - 1, 6.7, .45, 5.7, '#9a8f80'); lamb(x - 3.6, x + 3.6, 3.05, z + 2.12); }
    if (lv === 4 && hm('case4', 0, -1.4)) { ptree(x - 4.8, z + 4, .9); }
    else if (lv === 4) { box(x, .16, z - 1.4, 8, 3.4, 7, W); roof4(x, 3.56, z - 1.4, 8.9, 7.9, 1.9, RF); box(x, .16, z + 3, 8, .25, 1.6, '#c79a6a'); for (const px of [-3.6, -1.2, 1.2, 3.6]) cyl(x + px, .4, z + 3.6, .09, 2.8, '#ffffff', 1);
      add('op', UNIT.box, x, 3.2, z + 3.1, 8.3, .1, 2, RF, 0, -.18); for (const dx of [-2.6, 2.6]) win(x + dx, 1.5, z + 2.12, 1.1, 1.1); door(0, 2.12); ptree(x - 4.8, z + 4, .9); lamb(x - 4.1, x + 4.1, 2.92, z + 4.08); for (let q = -3.9; q <= 3.9; q += .3) if (Math.abs(q) > .8) box(x + q, .41, z + 3.7, .05, .7, .05, '#ffffff'); for (const sx of [-1, 1]) box(x + sx * 2.35, 1.08, z + 3.7, 3.1, .06, .07, '#ffffff'); }
    if (lv === 5 && hm('maison5', 0, -1.4)) { ptree(x - 5.2, z + 4.2, 1); ptree(x + 5.1, z - 5, .9); }
    else if (lv === 5) { box(x, .16, z - 1.4, 9, 6.2, 8, W); box(x, 3.2, z - 1.4, 9.3, .2, 8.3, '#ffffff'); roof4(x, 6.36, z - 1.4, 10, 9, 2.2, RF); box(x, 3.3, z + 3.2, 6, .15, 1.6, '#ffffff'); for (let q = -2.8; q <= 2.8; q += .4) box(x + q, 3.45, z + 3.95, .05, .8, .05, '#ffffff');
      for (const dx of [-3, 0, 3]) { win(x + dx, 1.4, z + 2.62, 1.2, 1.2); win(x + dx, 4.4, z + 2.62, 1.2, 1.2); } door(1.6, 2.62); ptree(x - 5, z + 4, 1); ptree(x + 5, z - 5, .9); lamb(x - 5, x + 5, 6.12, z + 3.12); lamb(x - 3, x + 3, 3.08, z + 4.02); }
    if (lv >= 6) { const vz = lv === 6 ? -2.4 : -3, vw = lv >= 8 ? 11 : 9, vd = 6.4;
      const HC = CL < 5 && CNODE('habitation_col_' + Math.min(lv, 8)) ? 'habitation_col_' + Math.min(lv, 8) : ''; /* avant l'âge moderne : habitation coloniale (commerces.glb), bassin de pierre intégré aux étapes 7 et 8 */
      const MOD = HC ? gModel('commerces', HC, x, z + vz, 0, { wall: W, roof: RF, shut: SH, conc: W === P.wc ? null : W }, .16) : hm(lv === 6 ? 'villa6' : lv === 7 ? 'villa7' : 'villa8', 0, vz);
      if (!MOD) { box(x, .16, z + vz, vw, 3.4, vd, W === P.wc ? '#f7f5f0' : W); box(x, 3.56, z + vz, vw + .8, .3, vd + .8, '#e6e2d8'); glowBox(x - vw * .15, .4, z + vz + vd / 2 + .03, vw * .5, 2.6, .06, '#9ccbe8'); door(vw * .3, vd / 2 + vz + .03, '#3a3a3a');
      box(x - vw * .15, .16, z + vz + vd / 2 + .7, vw * .6, .2, 1.4, '#c79a6a'); }
      if (lv >= 8 && !MOD) { box(x - 1.5, 3.86, z + vz - .6, vw * .6, 3, vd * .8, W === P.wc ? '#ffffff' : W); box(x - 1.5, 6.86, z + vz - .6, vw * .6 + .8, .3, vd * .8 + .8, '#e6e2d8'); glowBox(x - 1.5, 4.2, z + vz - .6 + vd * .4 + .03, vw * .5, 2.2, .06, '#9ccbe8'); for (let q = -3.6; q <= .6; q += .45) box(x + q, 3.86, z + vz + vd / 2 - .1, .05, .9, .05, '#9aa0aa'); }
      if (lv >= 7) { if (!HC) pool(x - 3.1, z + 3.7, lv >= 8 ? 5.2 : 4.6, 2.6); if (!HC) for (const dz of [2.3, 3.4]) box(x - 5.7, .16, z + dz + .6, .5, .25, 1, '#ffffff'); } else ptree(x - 5.2, z + 4.6, .8);
      // 🅿️ parking des invités (à partir de la petite villa) : 2 places devant la maison
      box(x + 3.2, .15, z + 3.55, 5.2, .04, 4.6, '#4a4e57'); for (const dx of [.65, 3.2, 5.75]) box(x + dx, .19, z + 3.8, .1, .01, 4, '#ffffff');
      box(x + 5.75, .16, z + 1.5, .1, 2.2, .1, '#3a3f4a'); glowBox(x + 5.75, 2.1, z + 1.5, .08, .6, .6, '#2c6bd9'); glowBox(x + 5.8, 2.1, z + 1.5, .02, .38, .12, '#ffffff'); glowBox(x + 5.8, 2.27, z + 1.62, .02, .12, .3, '#ffffff'); glowBox(x + 5.8, 2.13, z + 1.62, .02, .1, .3, '#ffffff');
      if (lv === 9) { for (const dx of [-5.6, 5.6]) { box(x + dx, .16, z + 5.8, .6, 2.2, .6, '#ffcf3a'); ball(x + dx, 2.6, z + 5.8, .35, '#ffcf3a'); } box(x, 2.3, z + 5.8, 10.6, .12, .12, '#ffcf3a');
        for (let q = -5; q <= 5; q += .5) box(x + q, .16, z + 5.8, .06, 2.1, .06, '#2b2b2b'); if (!MOD) { for (const dx of [-3, 3]) glowBox(x + dx, 7.3, z + vz + 2, .4, .3, .4, '#fff1c2'); box(x - 1.5, 7.16, z + vz - .6, 3, .1, 2, '#3ac4f0'); }
        for (const dx of [-6, 6]) box(x + dx, .16, z - .5, .9, 1.3, 10.5, '#2f8f3a'); box(x, .16, z - 6, 12.6, 1.3, .9, '#2f8f3a'); for (const dx of [-4.6, 4.6]) { cyl(x + dx, .16, z + 5, .08, 2.6, '#2b2b2b', 1); glowBox(x + dx, 2.7, z + 5, .35, .35, .35, '#fff1c2'); }
        }
      if (lv >= 8 && !MOD) { glowBox(x - 1.5, 7.16, z + vz - .6 + vd * .4 + .2, vw * .6 + .6, .9, .05, '#cfeeff'); glowBox(x - 1.5 - vw * .3 - .3, 7.16, z + vz - .6, .05, .9, vd * .8 + .6, '#cfeeff'); for (let q = 0; q < 4; q++) box(x + 3.2, 3.86, z + vz - 2 + q * .9, 1.2, .08, .6, '#a8743f'); }
    }
    if (lv >= 3) { const gap = lv >= 6 ? 3.9 : 99; for (let q = -6; q <= 6; q += 1.2) { if (lv >= 6 && q > .5) continue; box(x + q, .16, z + 6.2, .1, .6, .1, '#ffffff'); } box(x - 3.9, .62, z + 6.2, 4.4, .06, .06, '#ffffff'); if (gap > 50) box(x + 3.9, .62, z + 6.2, 4.4, .06, .06, '#ffffff'); }
    const g = new THREE.Group(); const om = new THREE.Mesh(merge(PARTS.op), city.material); om.castShadow = om.receiveShadow = true; g.add(om); if (PARTS.glow.length) g.add(new THREE.Mesh(merge(PARTS.glow), glowMat));
    PARTS.op = sO; PARTS.glow = sG; NOSOLID = false; return g; }
  HOUSES.forEach((h, i) => { const post = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.6, .12), mat('#7a4a1c')); const [px, pz] = isBH(h) ? rotP(h, 2.6, 6.4) : rotP(h, -2.6, 5.9), [qx, qz] = isBH(h) ? rotP(h, 2.6, 6.47) : rotP(h, -2.6, 5.97); post.position.set(px, .9, pz); const pl = textPlane(1.8, .8); pl.position.set(qx, 1.85, qz); pl.rotation.y = h.rot ?? (h.beach ? Math.PI / 2 : 0);
    const g = new THREE.Group(); g.add(post, pl); scene.add(g); const lvG = buildLevel(-1, h); scene.add(lvG); DYN.house.push({ g, pl, lvG, key: '' }); });
  STANDS.forEach(([k, e, n, x, z]) => { const pl = textPlane(3.4, .9); pl.position.set(x, 3.4, z - (z < 0 ? 1.2 : -2.5)); pl.rotation.y = 0; scene.add(pl); const crowd = new THREE.Group(); scene.add(crowd); crowd.visible = false;
    for (let q = 0; q < 2; q++) { const hm = human({ skin: SKINS[(q + k.length) % SKINS.length], shirt: SHIRTS[(q * 3 + k.length) % SHIRTS.length], pants: PANTS[q % PANTS.length] }); hm.position.set(x - .8 + q * 1.6, z < 0 ? .16 : 0, z + (z < 0 ? 1.4 : -1.4)); hm.rotation.y = z < 0 ? Math.PI : 0; crowd.add(hm); }
    DYN.stand[k] = { pl, crowd, key: '' }; });
  function projModel(k) { const g = new THREE.Group(); const M = c => mat(c);
    { const LN = ['kiosque', 'roue', 'piscine', 'statue'].includes(k) && MODELS.landmarks && MODELS.landmarks.scene.getObjectByName(k === 'roue' ? 'roue_base' : k); /* modèles Blender (tools/blender/landmarks.py) */
      if (LN) { const c = LN.clone(true); c.position.set(0, 0, 0); c.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g.add(c);
        if (k === 'roue') { const sp = MODELS.landmarks.scene.getObjectByName('roue_spin'), w = new THREE.Group(); w.position.y = 14.5; if (sp) { const s2 = sp.clone(true); s2.position.set(0, 0, 0); w.add(s2); } g.add(w); g.userData.spin = w; g.userData.solid = [12, 8]; }
        if (k === 'kiosque') g.userData.solid = [8.5, 8.5]; if (k === 'statue') g.userData.solid = [3, 3]; return g; } }
    if (k === 'statue') { const gold = new THREE.MeshStandardMaterial({ color: '#ffcf3a', metalness: .9, roughness: .25 }); const b = new THREE.Mesh(new THREE.CylinderGeometry(.9, 1.1, 1.2, 8), M('#e8e2d4')); b.position.y = 3.4; const fig = human({ skin: '#ffcf3a', shirt: '#ffcf3a', pants: '#ffcf3a', hair: '#ffcf3a' }); fig.traverse(o => { if (o.isMesh) o.material = gold; }); fig.scale.setScalar(1.6); fig.position.y = 4; fig.userData.AR.rotation.x = -2.6; g.add(b, fig); }
    if (k === 'kiosque') { const fl = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.2, .6, 8), M('#f4f1ea')); fl.position.y = .3; g.add(fl); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; const c = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 3.4), M('#ffffff')); c.position.set(Math.cos(a) * 3.7, 2.3, Math.sin(a) * 3.7); g.add(c); }
      const rf = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.2, 8), M('#e53945')); rf.position.y = 5.1; g.add(rf); for (let i = 0; i < 3; i++) { const mu = human({ skin: SKINS[i], shirt: ['#ffffff', '#ffd84a', '#3b7bff'][i], pants: '#2b2b3b' }); mu.position.set(-1.5 + i * 1.5, .6, 0); g.add(mu); } g.userData.solid = [4, 4]; }
    if (k === 'roue') { const wheel = new THREE.Group(); const rim = new THREE.Mesh(new THREE.TorusGeometry(9, .25, 6, 48), M('#ffffff')); wheel.add(rim); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; const sp = new THREE.Mesh(new THREE.BoxGeometry(.15, 9, .15), M('#dfe6f2')); sp.rotation.z = a; sp.position.set(Math.sin(-a) * 4.5, Math.cos(a) * 4.5, 0); wheel.add(sp);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 1.4), M(['#e53945', '#ffd84a', '#3b7bff', '#3bd16f'][i % 4])); cab.position.set(Math.cos(a) * 9, Math.sin(a) * 9 - .8, 0); cab.userData.cab = 1; wheel.add(cab); }
      wheel.position.y = 10.5; g.add(wheel); g.userData.spin = wheel; for (const dz of [-1.2, 1.2]) for (const dx of [-3, 3]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.4, 11.5, .4), M('#dfe6f2')); l.position.set(dx / 2, 5.2, dz); l.rotation.z = -dx / 22; g.add(l); } g.userData.solid = [4, 3]; }
    if (k === 'piscine') { const bord = new THREE.Mesh(new THREE.BoxGeometry(15, .5, 8), M('#f4f1ea')); bord.position.y = .25; const eau = new THREE.Mesh(new THREE.BoxGeometry(13.6, .1, 6.6), new THREE.MeshPhongMaterial({ color: '#36c6ff', shininess: 120 })); eau.position.y = .48; g.add(bord, eau);
      for (const dx of [-5, 0, 5]) { const t = new THREE.Mesh(new THREE.BoxGeometry(1, .3, 2.2), M('#ffffff')); t.position.set(dx, .3, 5.5); g.add(t); } const pl = new THREE.Mesh(new THREE.BoxGeometry(.2, 3, .2), M('#dfe6f2')); pl.position.set(7.2, 1.5, -3.5); g.add(pl); g.userData.solid = [15, 8]; }
    if (k === 'feu') { const pts = new THREE.BufferGeometry(); const N = 600; pts.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); pts.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      const fw = new THREE.Points(pts, new THREE.PointsMaterial({ size: .55, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); fw.frustumCulled = false; g.add(fw); g.userData.fw = { pts, N, bursts: [] }; }
    return g; }
  for (const [k, [x, z]] of Object.entries(PROJ_AT)) { const g = projModel(k); g.position.set(x, groundY(x, z) + (k === 'statue' ? 0 : 0), z); g.visible = false; scene.add(g); DYN.proj[k] = g;
    const sg = textPlane(4.4, 1.6); sg.position.set(x + (k === 'statue' ? 4.5 : 0), 2.2, z + (k === 'statue' ? 3.5 : k === 'feu' ? -12 : k === 'kiosque' ? 0 : 0)); const post = new THREE.Mesh(new THREE.BoxGeometry(.15, 1.6, .15), mat('#7a4a1c')); post.position.set(sg.position.x, .8, sg.position.z - .05);
    const sgg = new THREE.Group(); sgg.add(sg, post); scene.add(sgg); DYN.projSign[k] = { g: sgg, pl: sg, key: '' }; }
  // ================================================================ 🏛️ ce que le maire change dans la ville (plage, décors, événements)
  const MAIRIE = {}, MSOL = { paillote: [[-2, 96, 6.5, 4.5]], scene: [[-86, 103, 6.5, 10.5]] };
  function mBox(g, w, h, d, c, x, y, z, ry = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'string' ? mat(c) : c); m.position.set(x, y + h / 2, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; g.add(m); return m; }
  function mCyl(g, r, h, c, x, y, z, r2 = r, seg = 10) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, seg), typeof c === 'string' ? mat(c) : c); m.position.set(x, y + h / 2, z); m.castShadow = true; g.add(m); return m; }
  const glowM = c => new THREE.MeshBasicMaterial({ color: c });
  /* 🎉 la fête selon l'âge (models/fetes.glb, tools/blender/fetes.py) : cases niv. 1–2, colonial 3–4, moderne 5–6, or 7–8.
     fModel = copie indépendante d'un nœud (objet qui bouge, à la différence de gModel qui fusionne dans la ville) ; flame / lamp / light restent lumineux. */
  const FAGE = () => CL < 3 ? 'cases' : CL < 5 ? 'colonial' : CL < 7 ? 'moderne' : 'or', FGLOW = ['flame', 'lamp', 'light'], FMAT = {};
  const fMat = (nm, col, k = nm) => FMAT[k] || (FMAT[k] = FGLOW.includes(nm) ? new THREE.MeshBasicMaterial({ color: col }) : new THREE.MeshLambertMaterial({ color: col }));
  function fModel(name, ry = 0, file = 'fetes') { const node = MODELS[file] && MODELS[file].scene.getObjectByName(name); if (!node) return null; const c = node.clone(true); c.position.set(0, 0, 0); c.rotation.set(0, ry, 0);
    c.traverse(o => { if (!o.isMesh) return; const nm = (o.material.name || '').replace(/\.\d+$/, ''); o.material = fMat(nm, o.material.color, file + ':' + nm); o.castShadow = !FGLOW.includes(nm); o.receiveShadow = true; }); const g = new THREE.Group(); g.add(c); return g; }
  function lounger(g, x, z, c) { mBox(g, .75, .12, 1.9, '#f4f1ea', x, .28, z); mBox(g, .75, .5, .1, c, x, .38, z - .9, 0).rotation.x = -.5; mBox(g, .7, .02, 1.6, c, x, .41, z + .1); for (const dx of [-.3, .3]) for (const dz of [-.8, .8]) mBox(g, .05, .28, .05, '#cfcfcf', x + dx, 0, z + dz); }
  function parasol(g, x, z, c) { mCyl(g, .05, 2.4, '#e8e2d4', x, 0, z); const r = new THREE.Mesh(new THREE.ConeGeometry(1.5, .6, 8), mat(c)); r.position.set(x, 2.55, z); r.castShadow = true; g.add(r); }
  function buildMairie() {
    // 🍹 paillote-bar
    { const g = new THREE.Group(), x = -2, z = 96; for (const dx of [-2.8, 2.8]) for (const dz of [-1.8, 1.8]) mCyl(g, .12, 3, '#8a5a2b', x + dx, 0, z + dz);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 1.9, 4, 1), mat('#d8b56a')); roof.rotation.y = Math.PI / 4; roof.position.set(x, 3.8, z); roof.castShadow = true; g.add(roof);
      const fr = new THREE.Mesh(new THREE.ConeGeometry(4.75, .25, 4, 1, true), mat('#b8913f')); fr.rotation.y = Math.PI / 4; fr.position.set(x, 2.95, z); g.add(fr);
      mBox(g, 5, 1.1, .7, '#a8743f', x, 0, z - 1.3); mBox(g, 5.3, .1, .9, '#6b4420', x, 1.1, z - 1.3); mBox(g, 4.2, 1.4, .3, '#f2d79a', x, 0, z + 1.6);
      for (let i = 0; i < 5; i++) mCyl(g, .09, .4, ['#ff5c8a', '#ffd84a', '#3bd16f', '#4fc3ff', '#ff8a3d'][i], x - 1.8 + i * .9, 1.2, z - 1.25, .07, 6);
      for (const dx of [-1.6, 0, 1.6]) { mCyl(g, .06, .8, '#3a3f4a', x + dx, 0, z - 2.3); mCyl(g, .28, .1, '#e53945', x + dx, .8, z - 2.3); }
      const sg = mBox(g, 3, .55, .08, glowM('#ffe7a0'), x, 2.35, z - 1.95); sg.castShadow = false; g.userData.code = [...g.children]; g.userData.age = ''; MAIRIE.paillote = g; }
    // ⛱️ transats et parasols en plus
    { const g = new THREE.Group(), lg = new THREE.Group(); g.add(lg); const C = ['#ff5c8a', '#ffd84a', '#4fc3ff', '#3bd16f', '#ff8a3d', '#c06bff']; let k = 0;
      for (const x of [-47.5, -32.5, 27.5, 42.5, 57.5, 72.5]) { /* (-62,5 laissé libre pour l'hôtel de l'âge d'or) */ lounger(lg, x - .9, 104.5, C[k % 6]); lounger(lg, x + .9, 104.5, C[(k + 2) % 6]); parasol(g, x, 103.6, C[(k + 3) % 6]); k++; } g.userData.lg = lg; g.userData.age = ''; MAIRIE.transats = g; }
    // 🛶 jet-skis, bouées et cabane de location
    { const g = new THREE.Group(); const JS = [];
      for (let i = 0; i < 4; i++) { const j = new THREE.Group(); mBox(j, .9, .45, 2.4, ['#ffd84a', '#ff3b5c', '#3bd16f', '#ffffff'][i], 0, -.1, 0); mBox(j, .6, .25, .9, '#1b1b2e', 0, .35, .2); mBox(j, .7, .08, .08, '#2b2b2b', 0, .7, -.35); j.position.set(-52 + i * 4.5, -.25, 125.5); j.rotation.y = .3 * i; g.add(j); JS.push(j); }
      for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.35, 10, 8), mat(i % 2 ? '#ffffff' : '#ff8a3d')); b.position.set(-64 + i * 4, -.3, 133); g.add(b); JS.push(b); }
      mBox(g, 3, 2.4, 2.2, '#4fc3ff', -47.5, 0, 96.5); mBox(g, 3.4, .25, 2.6, '#ffffff', -47.5, 2.4, 96.5); mBox(g, 2.2, .6, .05, glowM('#fff6c8'), -47.5, 1.5, 95.38);
      g.userData.bob = JS; MAIRIE.jetski = g; }
    // 🎤 scène de concert
    { const g = new THREE.Group(), x = 0, z = 0; g.position.set(-86, 0, 103); g.rotation.y = -Math.PI / 2; mBox(g, 10, 1, 6, '#2b2f3a', x, 0, z); mBox(g, 10, 5, .3, '#1b1b2e', x, 1, z + 2.85); for (const dx of [-5, 5]) mBox(g, .25, 6.5, .25, '#9aa0aa', x + dx, 0, z + 2.6);
      mBox(g, 10.3, .25, .25, '#9aa0aa', x, 6.4, z + 2.6); mBox(g, 10.3, .25, .25, '#9aa0aa', x, 6.4, z - 2); for (const dx of [-5, 5]) mBox(g, .25, 5.4, .25, '#9aa0aa', x + dx, 1, z - 2);
      for (const dx of [-4.2, 4.2]) { mBox(g, 1.2, 2, 1, '#151515', x + dx, 1, z - 2.2); for (const yy of [1.5, 2.4]) mCyl(g, .35, .05, '#3a3f4a', x + dx, yy, z - 2.72).rotation.x = Math.PI / 2; }
      mBox(g, 6, 1.2, .1, glowM('#ff4fd8'), x, 4.2, z + 2.68); const SP = []; for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.4, 7, 14, 1, true).translate(0, -3.5, 0), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); c.position.set(x - 3.6 + i * 2.4, 6.3, z - 2); c.visible = false; g.add(c); SP.push(c); }
      g.userData.spots = SP; g.userData.code = g.children.filter(c => !SP.includes(c)); g.userData.age = ''; MAIRIE.scene = g; }
    // 🌴 palmiers sur la grande avenue
    { const g = new THREE.Group(); if (MODELS.palm) for (const xx of [-5.8, 5.8]) for (const zz of [-60, -20, 20, 60]) { const p = MODELS.palm.scene.clone(true); p.position.set(xx, 0, zz); p.rotation.y = zz * .7; p.scale.setScalar(.85); g.add(p); mCyl(g, .9, .35, '#9a9fa8', xx, 0, zz); } MAIRIE.palmiers = g; }
    // 🌺 massifs fleuris
    { const g = new THREE.Group(), FL = ['#ff3b5c', '#ff8a3d', '#ffd84a', '#ff5cc8', '#ffffff', '#c06bff']; const fl = new THREE.InstancedMesh(new THREE.SphereGeometry(.16, 6, 5), new THREE.MeshLambertMaterial(), 6 * 26); let n = 0; const col = new THREE.Color();
      for (const zz of [-50, -30, -10, 10, 30, 50]) { mBox(g, 1.2, .35, 3.2, '#a8743f', -5.8, 0, zz); mBox(g, 1.05, .05, 3.05, '#5a3a24', -5.8, .35, zz); for (let i = 0; i < 26; i++) { _m.makeTranslation(-5.8 + (Math.random() - .5) * .9, .5 + Math.random() * .25, zz + (Math.random() - .5) * 2.8); fl.setMatrixAt(n, _m); fl.setColorAt(n++, col.set(FL[(i + zz) % 6 < 0 ? 0 : (i + Math.abs(zz)) % 6])); } }
      g.add(fl); MAIRIE.fleurs = g; }
    // 💡 lampadaires du front de mer
    { const g = new THREE.Group(); for (let x = -90; x <= 90; x += 15) { if (Math.abs(x - 10) < 4) continue; mCyl(g, .07, 3.6, '#2b2f3a', x, 0, 92); const b = new THREE.Mesh(new THREE.SphereGeometry(.3, 10, 8), glowM('#fff1c2')); b.position.set(x, 3.75, 92); g.add(b); mCyl(g, .35, .12, '#2b2f3a', x, 3.95, 92, .1); } g.userData = { code: [...g.children], age: '', v: {} }; MAIRIE.lampes = g; }
    // 🎏 guirlandes et fanions sur l'avenue
    { const g = new THREE.Group(); const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.18, 0, 0, .18, 0, 0, 0, -.4, 0]), 3)); fg.computeVertexNormals();
      const FC = ['#ff3b5c', '#ffd84a', '#3bd16f', '#4fc3ff', '#ff8a3d', '#c06bff'], fl = new THREE.InstancedMesh(fg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 14 * 12); let n = 0; const col = new THREE.Color();
      for (const zz of [-70, -60, -50, -30, -20, -10, 10, 20, 30, 50, 60, 70]) { const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14, x = -5.8 + 11.6 * t, y = 5.6 - Math.sin(Math.PI * t) * .9; pts.push(new THREE.Vector3(x, y, zz)); if (i < 14) { _m.makeTranslation(x + .41, y - Math.sin(Math.PI * (t + .035)) * .0, zz); fl.setMatrixAt(n, _m); fl.setColorAt(n++, col.set(FC[i % 6])); } }
        g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#555' }))); for (const xx of [-5.8, 5.8]) mCyl(g, .06, 5.7, '#3a3f4a', xx, 0, zz); }
      g.add(fl); g.userData = { code: [...g.children], age: '', v: {} }; MAIRIE.guirlandes = g; }
    for (const g of Object.values(MAIRIE)) { g.visible = false; scene.add(g); }
    // feu d'artifice d'événement (indépendant du projet « feu »)
    { const pts = new THREE.BufferGeometry(), N = 1000; pts.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3).fill(-99), 3)); pts.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      const fw = new THREE.Points(pts, new THREE.PointsMaterial({ size: .6, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); fw.frustumCulled = false; scene.add(fw); MAIRIE.fw = { pts, N, bursts: [], o: fw }; }
    // confettis du carnaval (autour du joueur)
    { const N = 500, pts = new THREE.BufferGeometry(), P = new Float32Array(N * 3), C = new Float32Array(N * 3), col = new THREE.Color(); for (let i = 0; i < N; i++) { P[i * 3] = (Math.random() - .5) * 40; P[i * 3 + 1] = Math.random() * 14; P[i * 3 + 2] = (Math.random() - .5) * 40; col.setHSL(Math.random(), 1, .6); C[i * 3] = col.r; C[i * 3 + 1] = col.g; C[i * 3 + 2] = col.b; }
      pts.setAttribute('position', new THREE.BufferAttribute(P, 3)); pts.setAttribute('color', new THREE.BufferAttribute(C, 3)); const cf = new THREE.Points(pts, new THREE.PointsMaterial({ size: .22, vertexColors: true })); cf.frustumCulled = false; cf.visible = false; scene.add(cf); MAIRIE.confetti = cf; }
  }
  buildMairie();
  // 🎭 défilé du carnaval : chars et danseurs costumés qui font le tour du centre-ville (même trajet et même vitesse que le serveur)
  const PARADE = [[-80, -80], [80, -80], [80, 80], [-80, 80]], PARADE_V = 4.5; /* le tour de toute la ville par les boulevards */
  const PSEG = PARADE.map((a, i) => { const b = PARADE[(i + 1) % PARADE.length]; return [a, b, Math.hypot(b[0] - a[0], b[1] - a[1])]; }), PTOT = PSEG.reduce((q, x) => q + x[2], 0);
  const paradeAt = d => { d = ((d % PTOT) + PTOT) % PTOT; for (const [a, b, l] of PSEG) { if (d <= l) return [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l, Math.atan2(b[0] - a[0], b[1] - a[1])]; d -= l; } return [PARADE[0][0], PARADE[0][1], 0]; };
  const PARADE_G = (() => { const G = new THREE.Group(), units = [], FC = ['#e53945', '#ffd84a', '#3bd16f', '#3b7bff', '#ff5c8a', '#b07cff', '#ff8a3d'];
    for (let k = 0; k < 3; k++) { const f = new THREE.Group(), c = FC[k * 2]; mBox(f, 3.2, .9, 6, c, 0, .4, 0); mBox(f, 3.4, .2, 6.2, '#ffffff', 0, 1.3, 0); /* char */
      const mask = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 12), mat(FC[(k * 2 + 1) % 7])); mask.scale.set(1, 1.2, .6); mask.position.set(0, 3.2, 1.2); f.add(mask);
      for (let q = 0; q < 7; q++) { const pl = new THREE.Mesh(new THREE.ConeGeometry(.25, 3.2, 6), mat(FC[(q + k) % 7])); pl.position.set(Math.cos(q / 6 * Math.PI) * 1.6, 4.6, 1.2 + Math.sin(q / 6 * Math.PI) * .2); pl.rotation.z = (q / 6 - .5) * 1.6; f.add(pl); } /* plumes */
      for (const x of [-1.4, 1.4]) for (const z of [-2.2, 2.2]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.45, .45, .3, 10), mat('#151515')); w.rotation.z = Math.PI / 2; w.position.set(x, .45, z); f.add(w); }
      G.add(f); units.push({ o: f, off: k * 16, float: true }); }
    for (let k = 0; k < 14; k++) { const d = new THREE.Group(), c = FC[k % 7]; const body = new THREE.Mesh(new THREE.CylinderGeometry(.28, .42, 1.3, 8), mat(c)); body.position.y = 1.05; d.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(.24, 10, 8), mat(['#6b4423', '#8d5a3b', '#c68e63'][k % 3])); head.position.y = 1.95; d.add(head);
      const hat = new THREE.Mesh(new THREE.ConeGeometry(.42, 1.1, 8), mat(FC[(k + 3) % 7])); hat.position.y = 2.6; d.add(hat);
      const arms = []; for (const sx of [-1, 1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(.12, .7, .12), mat(c)); arm.position.set(sx * .4, 1.6, 0); arm.rotation.z = sx * 2.4; d.add(arm); arms.push(arm); }
      G.add(d); units.push({ o: d, off: 6 + k * 3.2, side: (k % 2 ? 1 : -1) * 1.6, ph: k, body, hat, arms }); }
    G.visible = false; scene.add(G); G.userData.units = units; G.userData.age = ''; return G; })();
  /* chars et costumes selon l'âge : charrette du roi Vaval et chapeaux bakoua (cases), char à timon et robes-foulards madras (colonial),
     camion-sono et costumes vifs (moderne), grand char doré et plumes (or) ; le char codé reste si fetes.glb manque */
  const DANCE = { cases: [['#c8262b', '#f2b821', '#f4f1ea', '#3a8a3a'], ['#d8b56a'], [1.3, .3, 1.3, 2.3]], colonial: [['#f2b821', '#c8262b', '#ffffff', '#c8262b'], ['#f2b821', '#c8262b', '#3a8a3a'], [.8, .45, .8, 2.2]],
    moderne: [null, null, [1, 1, 1, 2.6]], or: [['#e0b13a', '#ffffff', '#e0b13a', '#e53945'], ['#ff5c8a', '#ffd84a', '#3bd16f', '#3b7bff', '#b07cff'], [.8, 1.5, .8, 2.9]] };
  function paradeAge() { const a = FAGE(); if (PARADE_G.userData.age === a) return; PARADE_G.userData.age = a; const FC = ['#e53945', '#ffd84a', '#3bd16f', '#3b7bff', '#ff5c8a', '#b07cff', '#ff8a3d'];
    PARADE_G.userData.units.forEach((u, k) => { if (u.float) { if (!u.code) u.code = u.o.children.slice(); if (u.m) u.o.remove(u.m); u.m = fModel('char_' + a); if (u.m) u.o.add(u.m); u.code.forEach(c => c.visible = !u.m); return; }
      const [B, H, S] = DANCE[a], bc = B ? B[k % B.length] : FC[k % 7]; u.body.material = mat(bc); u.arms.forEach(m => m.material = mat(bc)); u.hat.material = mat(H ? H[k % H.length] : FC[(k + 3) % 7]); u.hat.scale.set(S[0], S[1], S[2]); u.hat.position.y = S[3]; }); }
  function paradeTick(t) { const on = evOn('carnaval'); PARADE_G.visible = !!(on && !inside); if (!PARADE_G.visible) { PARADE_G.userData.head = null; return; } const ev = VS.mairie.ev, d0 = (Date.now() - (ev.end - 15 * 60e3)) / 1000 * PARADE_V; PARADE_G.userData.head = paradeAt(d0); paradeAge();
    for (const u of PARADE_G.userData.units) { const [x, z, r] = paradeAt(d0 - u.off), sd = u.side || 0; u.o.position.set(x + Math.cos(r) * sd, u.float ? 0 : Math.abs(Math.sin(t * 6 + u.ph)) * .35, z - Math.sin(r) * sd); u.o.rotation.y = r + (u.float ? 0 : Math.sin(t * 3 + u.ph) * .6); } }
  // 🎨 thèmes du maire : fanions au-dessus des rues du centre (couleurs selon le thème, lumineux pour la « nuit des lumières »)
  const THEME_COL = { carnaval: ['#e53945', '#ffd84a', '#3bd16f', '#3b7bff', '#ff5c8a', '#b07cff'], fleurs: ['#ff5c8a', '#ffd84a', '#ff9ec4', '#fff3b0', '#ff8a3d'], nuit: ['#ffe9a8', '#9ccbe8', '#ffb3ff', '#b8ffcf'], noel: ['#e53945', '#2f9e5f', '#ffd84a', '#ffffff'] };
  const BUNT = (() => { const spots = []; for (const g of [-40, 0, 40]) for (let t = -72; t <= 72; t += 9) { if (GRID.some(q => Math.abs(q - t) < 6)) continue; for (let q = 0; q < 12; q++) { const u = -4.6 + q * .84; spots.push([t, 5.4 - Math.sin(Math.PI * (q / 11)) * .7, g + u, 0], [g + u, 5.4 - Math.sin(Math.PI * (q / 11)) * .7, t, Math.PI / 2]); } }
    const geo = new THREE.ConeGeometry(.28, .6, 3); geo.rotateX(Math.PI); const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff' }), spots.length);
    spots.forEach(([x, y, z, ry], i) => { _q.setFromEuler(_e.set(0, ry, 0)); _m.compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(1, 1, .15)); im.setMatrixAt(i, _m); im.setColorAt(i, new THREE.Color('#ffffff')); });
    im.visible = false; scene.add(im); im.userData.key = '';
    const poles = []; for (const g of [-40, 0, 40]) for (let t = -72; t <= 72; t += 9) { if (GRID.some(q => Math.abs(q - t) < 6)) continue; for (const sd of [-1, 1]) poles.push([t, g + sd * 5], [g + sd * 5, t]); } /* un poteau à chaque bout de guirlande */
    const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .09, 5.9, 6).translate(0, 2.95, 0), new THREE.MeshLambertMaterial({ color: '#7a5534' }), poles.length); poles.forEach(([x, z], i) => { _m.makeTranslation(x, 0, z); pm.setMatrixAt(i, _m); }); pm.visible = false; scene.add(pm); im.userData.poles = pm;
    const lines = []; for (const g of [-40, 0, 40]) for (let t = -72; t <= 72; t += 9) { if (GRID.some(q => Math.abs(q - t) < 6)) continue; for (let q = 0; q < 12; q++) { const u0 = -5 + q * 10 / 12, u1 = u0 + 10 / 12, y0 = 5.75 - Math.sin(Math.PI * (q / 12)) * .75, y1 = 5.75 - Math.sin(Math.PI * ((q + 1) / 12)) * .75; lines.push(t, y0, g + u0, t, y1, g + u1, g + u0, y0, t, g + u1, y1, t); } }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)); const ln = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#3a2a1a' })); ln.visible = false; scene.add(ln); im.userData.line = ln; return im; })();
  /* décor des thèmes selon l'âge : une travée-modèle (2 poteaux à x = ±5) instanciée au-dessus de chaque rue, à la place des fanions codés ;
     fete1…fete4 prennent les couleurs du thème (la guirlande de madras coloniale garde ses madras) */
  const BUNTA = { cases: 'fanions_palmes', colonial: 'guirlande_madras', moderne: 'guirlande_lumineuse', or: 'arche_or' }, BUNTM = {};
  function buntModel(a) { if (a in BUNTM) return BUNTM[a]; const node = MODELS.fetes && MODELS.fetes.scene.getObjectByName(BUNTA[a]); if (!node) return BUNTM[a] = null;
    const spans = []; for (const g of [-40, 0, 40]) for (let t = -72; t <= 72; t += 9) { if (GRID.some(q => Math.abs(q - t) < 6)) continue; spans.push([t, g, -Math.PI / 2], [g, t, 0]); }
    const G = new THREE.Group(), fete = [], inv = new THREE.Matrix4().makeTranslation(-node.position.x, -node.position.y, -node.position.z), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(); node.updateMatrixWorld(true);
    node.traverse(o => { if (!o.isMesh) return; const nm = (o.material.name || '').replace(/\.\d+$/, ''), fi = /^fete[1-4]$/.test(nm) ? +nm[4] - 1 : -1; const geo = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      const m = fi >= 0 ? new THREE.MeshLambertMaterial({ color: o.material.color, side: THREE.DoubleSide }) : fMat(nm, o.material.color), im = new THREE.InstancedMesh(geo, m, spans.length);
      spans.forEach(([x, z, ry], i) => { _q.setFromEuler(_e.set(0, ry, 0)); _m.compose(p.set(x, 0, z), _q, one); im.setMatrixAt(i, _m); }); im.castShadow = !FGLOW.includes(nm); G.add(im); if (fi >= 0) fete.push([fi, m]); });
    G.visible = false; G.userData = { fete, key: '' }; scene.add(G); return BUNTM[a] = G; }
  const XMAS = (() => { const g = new THREE.Group(), x = -10, z = -14; for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(2.6 - k * .55, 2.4, 10), mat('#1f7a3a')); c.position.set(x, 1.6 + k * 1.5, z); g.add(c); }
    const st = new THREE.Mesh(new THREE.OctahedronGeometry(.45), new THREE.MeshBasicMaterial({ color: '#ffd84a' })); st.position.set(x, 8.2, z); g.add(st); mCyl(g, .3, 1, '#6b4420', x, 0, z);
    for (let k = 0; k < 18; k++) { const a = k * 2.4, h = 1 + (k % 6) * .95, r = 2.4 - (k % 6) * .36, b = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6), new THREE.MeshBasicMaterial({ color: ['#e53945', '#ffd84a', '#ffffff'][k % 3] })); b.position.set(x + Math.cos(a) * r, h, z + Math.sin(a) * r); g.add(b); }
    g.visible = false; g.userData = { code: g.children.slice(), age: '', m: null }; scene.add(g); return g; })(); /* sapin décoré sur la place (thème Noël créole) */
  /* sapin selon l'âge : cocotier aux calebasses (cases), sapin de bois sculpté à bougies (colonial), sapin codé (moderne), sapin doré (or) */
  function xmasAge() { const a = FAGE(), U = XMAS.userData; if (U.age === a) return; U.age = a; if (U.m) XMAS.remove(U.m); U.m = a === 'moderne' ? null : fModel('sapin_' + a, a === 'cases' ? .6 : 0); if (U.m) { U.m.position.set(-10, 0, -14); XMAS.add(U.m); } U.code.forEach(c => c.visible = !U.m); }
  /* scène de concert selon l'âge : estrade en bambou à torches (cases), kiosque à musique (colonial), scène à ponts lumière (moderne), grande scène dorée (or) ;
     le groupe MAIRIE.scene est tourné de -π/2 (public côté -z local) et les modèles ont le public côté +z → demi-tour dans le groupe */
  function sceneAge() { const g = MAIRIE.scene, U = g.userData, a = FAGE(); if (U.age === a) return; U.age = a; if (U.m) g.remove(U.m); U.m = fModel('scene_' + a, Math.PI); if (U.m) g.add(U.m); U.code.forEach(c => c.visible = !U.m);
    U.spots.forEach(c => { c.position.y = U.m ? 5.9 : 6.3; c.position.z = U.m ? -2.4 : -2; }); }
  /* plage du maire selon l'âge (models/loisirs.glb) : paillote en paille (cases), de bois (colonial), codée (moderne), dorée (or) ; transats en bois sauf à l'âge moderne (transats codés) */
  function beachAge() { const a = FAGE(), P = MAIRIE.paillote, U = P.userData, T = MAIRIE.transats, V = T.userData;
    if (P.visible && U.age !== a) { U.age = a; if (U.m) P.remove(U.m); U.m = a === 'moderne' ? null : fModel('paillote_' + (a === 'colonial' ? 'col' : a), Math.PI, 'loisirs'); if (U.m) { U.m.position.set(-2, 0, 96); P.add(U.m); } U.code.forEach(c => c.visible = !U.m); }
    if (T.visible && V.age !== a) { V.age = a; if (!V.wg && a !== 'moderne') { const wg = new THREE.Group(); for (const x of [-47.5, -32.5, 27.5, 42.5, 57.5, 72.5]) for (const dx of [-.9, .9]) { const m = fModel('transat_bois', 0, 'loisirs'); if (!m) break; m.position.set(x + dx, 0, 104.5); wg.add(m); } if (wg.children.length) { V.wg = wg; T.add(wg); } }
      if (V.wg) { V.wg.visible = a !== 'moderne'; V.lg.visible = !V.wg.visible; } } }
  /* décor de l'avenue et du front de mer du maire selon l'âge (models/eclairage.glb, fetes.glb) : lampadaires (torche de bambou, réverbère en fonte, lampadaire LED, lampadaire doré)
     et travées de guirlandes (fanions de palmes, madras, ampoules, or) ; un sous-groupe cloné par âge dans le groupe du décor (sa visibilité suit VS.mairie), formes codées en repli ;
     halos au sol des lampadaires avec le matériau commun des halos (opacité de nuit) ; pas de lampadaire devant l'hôtel des Alizés (âge d'or) ; travées décalées de 3 m là où sont les palmiers */
  const MDEC = { lampes: { cases: ['torche_bambou', 'eclairage', 'f'], colonial: ['reverbere_fonte', 'eclairage', 'c'], moderne: ['lampadaire_rue', 'eclairage', 'm'], or: ['lampadaire_or', 'eclairage', 'o'] },
    guirlandes: { cases: ['fanions_palmes', 'fetes'], colonial: ['guirlande_madras', 'fetes'], moderne: ['guirlande_lumineuse', 'fetes'], or: ['guirlande_or', 'eclairage'] } };
  function mDecorVar(k, a) { const [nm, file, hk] = MDEC[k][a], g = new THREE.Group(), P = [];
    if (k === 'lampes') { for (let x = -90; x <= 90; x += 15) { if (Math.abs(x - 10) < 4 || (a === 'or' && Math.abs(x + 60) < 9)) continue; P.push([x, 92, -Math.PI / 2]); } }
    else for (const zz of [-70, -60, -50, -30, -20, -10, 10, 20, 30, 50, 60, 70]) P.push([0, zz + ([20, 60].includes(Math.abs(zz)) ? Math.sign(zz) * 3 : 0), 0]);
    for (const [x, z, r] of P) { const m = fModel(nm, r, file); if (!m) return null; m.position.set(x, 0, z); g.add(m); }
    if (hk) { const [s, col] = HALO_K[hk], im = new THREE.InstancedMesh(haloGeo, halos.material, P.length); P.forEach(([x, z, r], i) => { const o = hk === 'm' ? .38 : 0; _m.makeScale(s, 1, s).setPosition(x + o * Math.cos(r), .25, z - o * Math.sin(r)); im.setMatrixAt(i, _m); im.setColorAt(i, _c.set(col)); }); im.frustumCulled = false; g.add(im); }
    return g; }
  function mDecorAge() { const a = FAGE(); for (const k of ['lampes', 'guirlandes']) { const G = MAIRIE[k], U = G.userData; if (!G.visible || U.age === a) continue; U.age = a;
    if (!(a in U.v)) { U.v[a] = mDecorVar(k, a); if (U.v[a]) G.add(U.v[a]); } for (const b in U.v) if (U.v[b]) U.v[b].visible = b === a; U.code.forEach(c => c.visible = !U.v[a]); } }
  const CONF_COL = { carnaval: null, fleurs: ['#ff5c8a', '#ff9ec4', '#ffd84a', '#ffffff'], noel: ['#ffffff', '#ffd84a', '#fff3b0'], nuit: ['#ffe9a8', '#9ccbe8', '#ffb3ff'] };
  function confColor(th) { const cf = MAIRIE.confetti, C = cf.geometry.attributes.color.array, P = CONF_COL[th], c = new THREE.Color(); for (let i = 0; i < C.length; i += 3) { if (P) c.set(P[(i / 3) % P.length]); else c.setHSL(Math.random(), 1, .6); C[i] = c.r; C[i + 1] = c.g; C[i + 2] = c.b; } cf.geometry.attributes.color.needsUpdate = true; cf.userData.th = th; }
  function themeTick() { const th = VS && VS.mairie && VS.mairie.theme && VS.mairie.theme.end > Date.now() ? VS.mairie.theme.k : ''; const BM = th ? buntModel(FAGE()) : null; for (const k in BUNTM) if (BUNTM[k]) BUNTM[k].visible = !!(BUNTM[k] === BM && !inside);
    if (BM && BM.userData.key !== th) { BM.userData.key = th; const P = THEME_COL[th] || THEME_COL.carnaval; BM.userData.fete.forEach(([i, m]) => m.color.set(P[i % P.length])); }
    BUNT.visible = !!th && !inside && !BM; BUNT.userData.poles.visible = BUNT.userData.line.visible = BUNT.visible; BUNT.userData.poles.material.color.set(CL >= 5 ? '#8a8f99' : CL >= 3 ? '#1f3b2c' : '#7a5534'); XMAS.visible = th === 'noel'; if (XMAS.visible) xmasAge(); if (!th || BUNT.userData.key === th) return; BUNT.userData.key = th;
    const P = THEME_COL[th] || THEME_COL.carnaval, c = new THREE.Color(); for (let i = 0; i < BUNT.count; i++) BUNT.setColorAt(i, c.set(P[i % P.length])); BUNT.instanceColor.needsUpdate = true; }
  /* 🎆 le feu d'artifice du maire part de partout : place, port, plage, quartier des Flamboyants, cratère du volcan (souvent depuis le point le plus proche du joueur) */
  const FW_SPOTS = [[-20, -20, 24], [62, -20, 22], [0, 100, 24], [-190, 30, 24], [-370, -4, 74], [100, 100, 28], [-100, 60, 22]];
  /* 🔥 au village (niv. 1–2) pas de fusées : le « feu d'artifice » du maire devient des feux de joie (plage, bord de la place) et des lampions qui s'envolent */
  const FIRE = (() => { const G = new THREE.Group(), FL = [], SP = [[12, 100], [-32, -6]], NL = 36;
    for (const [x, z] of SP) { for (let k = 0; k < 7; k++) { const ry = k * .9, l = new THREE.Mesh(new THREE.CylinderGeometry(.1, .14, 2.3, 6), mat(k % 2 ? '#5a3a24' : '#6b4420')); l.rotation.order = 'YXZ'; l.rotation.set(.42, ry, 0); l.position.set(x - Math.sin(ry) * .48, 1.05, z - Math.cos(ry) * .48); l.castShadow = true; G.add(l); }
      for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28, s = new THREE.Mesh(new THREE.DodecahedronGeometry(.32, 0), mat('#7d7468')); s.position.set(x + Math.cos(a) * 1.35, .12, z + Math.sin(a) * 1.35); G.add(s); }
      for (let q = 0; q < 8; q++) { const a = q * 2.4, rr = q ? .42 : 0, h = q ? 1.4 + (q % 3) * .45 : 2.9, r = q ? .28 : .45; const f = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5).translate(0, h / 2, 0), new THREE.MeshBasicMaterial({ color: ['#ffd25a', '#ff7a1a', '#ff9a2b', '#ff5a10'][q % 4], transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false })); f.position.set(x + Math.cos(a) * rr, .3, z + Math.sin(a) * rr); G.add(f); FL.push({ f, q }); } }
    const lm = new THREE.InstancedMesh(new THREE.CylinderGeometry(.22, .17, .4, 6), glowM('#ffb347'), NL); lm.frustumCulled = false; G.add(lm);
    G.visible = false; scene.add(G); G.userData = { FL, lm, SP, NL }; return G; })();
  function fireTick(t) { const U = FIRE.userData; U.FL.forEach(({ f, q }, i) => { const k = 1 + Math.sin(t * (9 + q * 3) + i) * .12 + Math.sin(t * 23 + i * 2) * .06; f.scale.set(1 - (k - 1) * .5, k, 1 - (k - 1) * .5); f.rotation.y = t * (q % 2 ? 1.3 : -1.1); });
    for (let i = 0; i < U.NL; i++) { const [x, z] = U.SP[i % 2], ph = i * 7.31, h = (t * .9 + ph * 3.7) % 34; _m.makeTranslation(x + Math.sin(ph) * 3 + Math.sin(t * .3 + ph) * h * .25 + h * .35, 2.5 + h, z + Math.cos(ph) * 3 + Math.cos(t * .27 + ph) * h * .2); U.lm.setMatrixAt(i, _m); } U.lm.instanceMatrix.needsUpdate = true; }
  function fwTick(F, dt) { const P = F.pts.attributes.position.array, C = F.pts.attributes.color.array; if (Math.random() < dt * 2.6 && F.bursts.length < 9) { const near = FW_SPOTS.slice().sort((a, b) => Math.hypot(a[0] - me.x, a[1] - me.z) - Math.hypot(b[0] - me.x, b[1] - me.z))[0], sp = Math.random() < .55 ? near : FW_SPOTS[Math.floor(Math.random() * FW_SPOTS.length)]; F.bursts.push({ x: sp[0] + (Math.random() - .5) * 40, y: sp[2] + Math.random() * 14, z: sp[1] + (Math.random() - .5) * 30, t: 0, c: new THREE.Color().setHSL(Math.random(), 1, .6), s: Math.random() * 1000 }); }
    let n = 0; F.bursts = F.bursts.filter(b => (b.t += dt) < 2.2); for (const b of F.bursts) for (let i = 0; i < 100 && n < F.N; i++, n++) { const a = (i * 2.399 + b.s), el = Math.acos(1 - 2 * ((i + .5) / 100)), r = b.t * 9 * (1 - b.t * .2); P[n * 3] = b.x + Math.sin(el) * Math.cos(a) * r; P[n * 3 + 1] = b.y + Math.cos(el) * r - b.t * b.t * 2; P[n * 3 + 2] = b.z + Math.sin(el) * Math.sin(a) * r; const f = Math.max(0, 1 - b.t / 2.2); C[n * 3] = b.c.r * f; C[n * 3 + 1] = b.c.g * f; C[n * 3 + 2] = b.c.b * f; }
    for (; n < F.N; n++) P[n * 3 + 1] = -99; F.pts.attributes.position.needsUpdate = F.pts.attributes.color.needsUpdate = true; }
  const evOn = k => !!(VS && VS.mairie && VS.mairie.ev && VS.mairie.ev.k === k && VS.mairie.ev.end > Date.now()); /* toujours un vrai booléen : three.js n'accepte que visible === false pour cacher */
  function riseTick() { if (!RISE.length) return; const now = performance.now(); for (let i = RISE.length - 1; i >= 0; i--) { const r = RISE[i], k = clamp((now - r.t0) / 2600, 0, 1); r.o.scale.y = Math.max(.02, 1 - Math.pow(1 - k, 3)); if (k >= 1) { r.o.scale.y = 1; RISE.splice(i, 1); } } }
  function mairieTick(t, dt) { riseTick(); if (!VS || !VS.mairie) return; paradeTick(t); themeTick();
    if (MAIRIE.jetski.visible) MAIRIE.jetski.userData.bob.forEach((o, i) => { o.position.y = -.28 + Math.sin(t * 1.6 + i) * .08; });
    const conc = evOn('concert'); { const a = conc && VS.mairie.ev.at ? VS.mairie.ev.at : [-74, 103]; MAIRIE.scene.position.set(a[0] - 12, 0, a[1]); MSOL.scene[0][0] = a[0] - 12; MSOL.scene[0][1] = a[1]; if (conc) MAIRIE.scene.visible = true; else if (VS.mairie.beach) MAIRIE.scene.visible = VS.mairie.beach.includes('scene'); } /* la scène est montée là où le maire a lancé le concert */ if (MAIRIE.scene.visible) sceneAge(); MAIRIE.scene.userData.spots.forEach((c, i) => { c.visible = !!(conc && MAIRIE.scene.visible && CL >= 5); /* projecteurs : seulement les scènes moderne et or */ if (conc) { c.rotation.z = Math.sin(t * 1.4 + i * 1.3) * .5; c.rotation.x = -.35 + Math.cos(t * 1.1 + i) * .3; c.material.color.setHSL((t * .2 + i / 4) % 1, 1, .6); } });
    { const fwOn = evOn('feu') || Date.now() < ageFw, vil = fwOn && CL < 3; FIRE.visible = vil && !inside; if (vil) fireTick(t); if (fwOn && !vil) fwTick(MAIRIE.fw, dt); else if (MAIRIE.fw.bursts.length) { MAIRIE.fw.bursts = []; fwTick(MAIRIE.fw, 0); } } /* village : feux de joie et lampions au lieu des fusées */
    const thC = VS.mairie.theme && VS.mairie.theme.end > Date.now() ? VS.mairie.theme.k : '', cfK = evOn('carnaval') ? 'carnaval' : thC; const cf = MAIRIE.confetti; if (cf.userData.th !== cfK) confColor(cfK); cf.visible = !!cfK && !inside; if (cf.visible) { cf.position.set(me.x, 0, me.z); const P = cf.geometry.attributes.position.array; for (let i = 0; i < P.length; i += 3) { P[i + 1] -= dt * (1.2 + (i % 7) * .15); P[i] += Math.sin(t * 2 + i) * dt * .4; if (P[i + 1] < 0) P[i + 1] = 14; } cf.geometry.attributes.position.needsUpdate = true; } }
  const CBOARD = textPlane(6, 4.2); CBOARD.position.set(-12 + CX, 3.2, -133.6 + CZ); { const CBG = new THREE.Group(); CBG.add(CBOARD); const post = new THREE.Mesh(new THREE.BoxGeometry(.2, 1.2, .2), mat('#3a3f4a')); post.position.set(-12 + CX, .6, -133.7 + CZ); CBG.add(post); let G8 = LVG[8]; if (!G8) { G8 = LVG[8] = new THREE.Group(); G8.userData.lv = 8; G8.visible = lvOk(8, CL); scene.add(G8); } G8.add(CBG); } let cboardKey = ''; /* tableau des records : posé près de la ligne de départ du circuit (décalé sur la pointe est), visible seulement quand le circuit existe */
  let projSolids = []; const COLL0 = COLL.length;
  function refreshDyn() { if (!VS) return; { const E = VS.mairie && VS.mairie.ev, a = E && E.k === 'concert' && E.end > Date.now() && E.at ? E.at : [-74, 103]; MSOL.scene[0][0] = a[0] - 12; MSOL.scene[0][1] = a[1]; } /* collision de la scène là où elle est montée */
    const hs = []; PIERS.length = 0; HOUSES.forEach((h, i) => { const d = DYN.house[i], o = VS.houses && VS.houses[i]; const lv = o ? o[2] || 0 : -1; const fr = lv >= 0 ? footRect(h, lv) : null; if (fr) hs.push(fr); if (isBH(h) && lv === 9) PIERS.push(rectW(h, -1.25, -16.8, 1.25, -6)); if (lv >= 7) hs.push(isBH(h) ? rectW(h, -5, -6.5, 5, -2.8) : rectW(h, -5.7, 2.2, -.5, 5.2));
      const key = o ? 'o' + o.join('|') + '|a' + (CL < 3 ? 1 : CL < 5 ? 2 : 3) : 's' + (VS.city ? VS.city.beachN + '/' + VS.city.beachMax + '/' + VS.city.premN + '/' + VS.city.premMax : ''); if (d.key === key) return; d.key = key;
      if (o) d.pl.userData.draw([`${(h.beach ? VS.prices.hlb : h.lagoon ? (VS.prices.hll || VS.prices.hlb) : VS.prices.hl)[lv][1]} Chez`, o[0]], 'rgba(255,255,255,.95)', '#3a2a1a'); else if ((h.beach && VS.city && VS.city.beachN >= VS.city.beachMax) || (h.prem && !h.beach && VS.city && VS.city.premN >= VS.city.premMax)) d.pl.userData.draw(['ZONE COMPLÈTE', 'plus au prochain niveau'], 'rgba(90,90,100,.95)', '#ffffff'); else d.pl.userData.draw(['TERRAIN À VENDRE', housePrice(h) + ' 🪙'], 'rgba(229,57,69,.95)', '#ffffff');
      scene.remove(d.lvG); d.lvG = buildLevel(lv, h, o && o[1] !== null && o[1] !== undefined ? HCOL[o[1]] : null); scene.add(d.lvG); });
    STANDS.forEach(([k], si) => { const d = DYN.stand[k]; d.pl.visible = CL >= (si >= 3 ? 4 : 2); }); /* panneaux des stands : marché au niveau 2, food trucks au niveau 4 */
    if (MODELS.civique) STANDS.slice(0, 3).forEach(([k, , , x, z]) => { DYN.stand[k].pl.position.set(x, CL < 3 ? 3 : CL >= 5 && CL < 7 ? 2.4 : 3.4, CL < 3 ? z + .65 : z); }); /* marché de civique.glb : panneaux sous l'arcade (colonial, or), plus bas sous la halle moderne, au bord du toit de palmes (cases) */
    for (const [k, e, n] of STANDS) { const d = DYN.stand[k], o = VS.stands && VS.stands[k]; const key = o ? o.o + o.lvl : 'free'; if (d.key === key) continue; d.key = key; d.crowd.visible = !!o;
      if (o) d.pl.userData.draw([`${e} ${n}`, `chez ${o.o} · niv. ${o.lvl}`], 'rgba(255,248,230,.95)', '#3a2a1a'); else d.pl.userData.draw([`${e} ${n}`, 'À VENDRE · 3000 🪙'], 'rgba(229,57,69,.95)', '#ffffff'); }
    projSolids = []; for (const P of VS.proj || []) { DYN.proj[P.k].visible = P.done; const sg = DYN.projSign[P.k]; sg.g.visible = false; /* les projets se construisent avec les niveaux de ville : plus de panneau de chantier */ const key = P.got + '/' + P.goal; if (sg.key !== key) { sg.key = key; sg.pl.userData.draw(['🚧 Projet de la ville', `${P.e} ${P.n}`, `${P.got} / ${P.goal} 🪙 · dons à la mairie`], 'rgba(255,216,74,.96)', '#1b1b2e'); }
      const so = DYN.proj[P.k].userData.solid; if (P.done && so) { const [x, z] = PROJ_AT[P.k]; projSolids.push([x - so[0] / 2, z - so[1] / 2, x + so[0] / 2, z + so[1] / 2]); } }
    const MS = []; if (VS.mairie) { for (const k of ['paillote', 'transats', 'jetski', 'scene']) { MAIRIE[k].visible = VS.mairie.beach.includes(k) && (k !== 'jetski' || CL >= 5); /* jet-skis : âge moderne (MAYOR_LV) */ if (MAIRIE[k].visible && MSOL[k]) for (const [x, z, w, d] of MSOL[k]) MS.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]); }
      for (const k of ['palmiers', 'fleurs', 'lampes', 'guirlandes']) MAIRIE[k].visible = VS.mairie.decor.includes(k); if (MAIRIE.palmiers.visible) for (const xx of [-5.8, 5.8]) for (const zz of [-60, -20, 20, 60]) MS.push([xx - .5, zz - .5, xx + .5, zz + .5]); beachAge(); mDecorAge(); }
    { const C = VS.circuit, key = C ? JSON.stringify(C.top) : ''; if (key !== cboardKey) { cboardKey = key; CBOARD.userData.draw(['🏁 RECORDS DU CIRCUIT', ...((C && C.top.length) ? C.top.slice(0, 5).map((r, q) => `${q + 1}. ${r[0]} · ${fmtLap(r[1])} ${(VSPEC[r[2]] || {}).e || ''}`) : ['Aucun tour pour l\'instant', 'Sois le premier !'])], 'rgba(27,27,46,.95)', '#ffffff'); } }
    COLL.length = COLL0; COLL.push(...projSolids, ...hs, ...MS); }
  // ================================================================ intérieur des maisons (une pièce qui grandit avec le niveau)
  function interiorSize(lv) { return lv <= 2 ? [7, 5] : lv <= 4 ? [10, 7.5] : lv === 5 ? [12, 9] : [15, 11]; }
  /* 🏠 intérieur : une seule lampe créée une fois (éteinte dehors, sinon chaque visite change le nombre de lumières et recompile tous les shaders), matériaux et panneau réutilisés */
  const intLamp = new THREE.PointLight('#ffd9a0', 0, 10); scene.add(intLamp);
  const INTM = { grass: new THREE.MeshLambertMaterial({ color: '#6fbf5e' }), winL: new THREE.MeshBasicMaterial({ color: '#5fd6ff' }), win: new THREE.MeshBasicMaterial({ color: '#bfe6ff' }), tv: new THREE.MeshBasicMaterial({ color: '#3a6ea5' }), aq: new THREE.MeshBasicMaterial({ color: '#36c6ff', transparent: true, opacity: .7 }), sg: null };
  function intFree() { if (!INT.g) return; scene.remove(INT.g); const free = o => { if (o.userData.keep) return; if (o.isMesh && o.geometry) o.geometry.dispose(); o.children.forEach(free); }; free(INT.g); INT.g = null; intLamp.intensity = 0; } /* géométries propres à l'intérieur seulement : la statue (GLB partagé) et le panneau réutilisé sont marqués keep */
  function buildInterior(i, lv, owner) { intFree(); const ax = 400 + i * 35, az = 420; const [W, D] = interiorSize(lv); const g = new THREE.Group(); g.position.set(ax, 0, az); INT.coll = [];
    const B = (w, h, d, c, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y + h / 2, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const solidI = (x, z, w, d) => INT.coll.push([ax + x - w / 2, az + z - d / 2, ax + x + w / 2, az + z + d / 2]);
    /* 🪑 meubles de models/interieurs.glb (tools/blender/interieurs.py) selon l'âge de la ville ; clones fModel = géométries du GLB partagées → keep (intFree ne les libère pas) ; null si le modèle manque → meubles codés */
    const AGE = FAGE(), IM = (n, x, z, ry = 0, y = 0) => { const m = n && fModel(n, ry, 'interieurs'); if (!m) return null; m.position.set(x, y, z); m.userData.keep = true; g.add(m); return m; };
    const luxe = lv >= 6, floorC = luxe ? '#e8e2d4' : lv >= 3 ? '#b07a46' : '#c9b8a0', wallC = luxe ? '#f7f5f0' : lv >= 3 ? '#fff3d6' : '#dfe6ee';
    { const gr = new THREE.Mesh(new THREE.PlaneGeometry(W + 30, D + 30).rotateX(-Math.PI / 2), INTM.grass); gr.position.y = -.12; gr.receiveShadow = true; g.add(gr); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.28, r2 = Math.max(W, D) / 2 + 3 + (k % 3); const t = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 1), mat(k % 2 ? '#3f9e45' : '#4fb04f')); t.position.set(Math.cos(a) * r2, 1, Math.sin(a) * r2); g.add(t); } }
    B(W, .1, D, floorC, 0, -.1, 0); for (let q = -W / 2 + .5; q < W / 2; q += 1) if (!luxe) B(.02, .005, D, shadeHex(floorC, .85), q, 0, 0);
    B(W, 3, .2, wallC, 0, 0, -D / 2); B(.2, 3, D, wallC, -W / 2, 0, 0); B(.2, 3, D, wallC, W / 2, 0, 0); B(W, .15, .25, '#ffffff', 0, 0, -D / 2 + .15);
    const wn = new THREE.Mesh(new THREE.PlaneGeometry(luxe ? W * .7 : 2, 1.5), luxe ? INTM.winL : INTM.win); wn.position.set(0, 1.7, -D / 2 + .11); g.add(wn);
    B(W * .4, .02, D * .35, ['#c0392b', '#2f7d8c', '#e2a32b'][i % 3], 0, 0, 0);
    if (!IM({ cases: 'lit_natte', colonial: 'lit_colonial', moderne: 'lit_moderne', or: 'lit_or' }[AGE], -W / 2 + 1.3, -D / 2 + 1.6)) { B(2, .5, 2.6, '#7a4a1c', -W / 2 + 1.3, 0, -D / 2 + 1.6); B(1.9, .25, 2.4, '#ffffff', -W / 2 + 1.3, .5, -D / 2 + 1.6); B(1.9, .26, .9, '#3b7bff', -W / 2 + 1.3, .5, -D / 2 + 2.3); B(.7, .15, .4, '#f4f4f4', -W / 2 + 1.3, .75, -D / 2 + .7); } solidI(-W / 2 + 1.3, -D / 2 + 1.6, 2.1, 2.7);
    if (lv >= 3) { if (!IM({ cases: 'hamac_int', colonial: 'berceuse', moderne: 'canape', or: 'canape_or' }[AGE], W / 2 - 2, -D / 2 + 1)) { B(2.6, .45, .9, '#5b4a9e', W / 2 - 2, 0, -D / 2 + 1); B(2.6, .7, .25, '#5b4a9e', W / 2 - 2, .45, -D / 2 + .6); } solidI(W / 2 - 2, -D / 2 + 1, 2.7, 1.1);
      /* télé contre le mur de la porte : modèles tournés de π pour regarder la pièce */
      if (!IM({ cases: 'coffre_bois', colonial: 'phonographe', moderne: 'tele', or: 'ecran_geant' }[AGE], W / 2 - 2, D / 2 - .3, Math.PI)) { const tv = B(1.8, 1, .08, '#111', W / 2 - 2, 1.2, D / 2 - .1); tv.material = INTM.tv; B(2, .5, .4, '#2b2b2b', W / 2 - 2, 0, D / 2 - .3); } solidI(W / 2 - 2, D / 2 - .3, AGE === 'or' ? 2.7 : 2, .6); }
    { const tz = lv <= 2 ? -.3 : D * .2, tx = lv <= 2 ? .8 : 0;
      if (IM({ cases: 'table_basse_cases', colonial: 'table_acajou', moderne: 'table_moderne', or: 'table_or' }[AGE], tx, tz)) {
        /* colonial : 2 chaises paillées face à la table ; lampe posée sur le plateau (table basse 0,42, acajou 0,76) */
        if (AGE === 'colonial') { for (const dx of [-.8, .8]) IM('chaise_paillee', tx + dx, tz, dx < 0 ? Math.PI / 2 : -Math.PI / 2); IM('lampe_petrole', tx - .4, tz + .15, 0, .76); }
        if (AGE === 'cases') IM('lampe_huile', tx + .38, tz + .1, 0, .42);
      } else { B(1.2, .75, .8, '#a8743f', tx, 0, tz); for (const dx of [-.8, .8]) B(.4, .45, .4, '#7a4a1c', tx + dx, 0, tz); }
      solidI(tx, tz, 1.3, .9); }
    /* lampadaire dans le coin libre près de la porte (moderne), lustre au centre sous le plafond (or) : décor, la lumière reste intLamp */
    if (AGE === 'moderne' && IM('lampe_design', W / 2 - .45, D / 2 - .5)) solidI(W / 2 - .45, D / 2 - .5, .6, .6);
    if (AGE === 'or') IM('lustre_or', 0, 0);
    if (lv >= 4) { if (IM({ cases: 'canari', colonial: 'armoire_creole', moderne: 'cuisine_moderne', or: 'cuisine_moderne' }[AGE], -W / 2 + 1.8, D / 2 - .4, Math.PI)) solidI(-W / 2 + 1.8, D / 2 - .45, AGE === 'cases' ? 1.2 : AGE === 'colonial' ? 1.6 : 3.1, .8);
      else { B(3, .9, .6, '#f4f1ea', -W / 2 + 1.8, 0, D / 2 - .4); B(3, .05, .65, '#3a3a3a', -W / 2 + 1.8, .9, D / 2 - .4); B(.8, 1.8, .7, '#dfe6f2', -W / 2 + .55, 0, D / 2 - 1.5); solidI(-W / 2 + 1.8, D / 2 - .5, 3.1, .8); solidI(-W / 2 + .55, D / 2 - 1.5, .9, .8); } }
    for (const [px, pz] of [[W / 2 - .5, -D / 2 + .5], [-W / 2 + .5, D / 2 - .5 - (lv >= 4 ? 2.4 : 0)]]) { B(.4, .4, .4, '#c77a4a', px, 0, pz); const pl = new THREE.Mesh(new THREE.IcosahedronGeometry(.45, 1), mat('#3f9e45')); pl.position.set(px, .85, pz); g.add(pl); }
    if (luxe) { /* meuble noir des villas : coffre (cases), armoire créole (colonial), codé (moderne), piano demi-queue (or) ; pas d'aquarium avant l'âge moderne */
      if (IM({ cases: 'coffre_bois', colonial: 'armoire_creole', or: 'piano' }[AGE], W / 2 - 1.2, 0)) solidI(W / 2 - 1.2, 0, AGE === 'or' ? 1.45 : 1.7, AGE === 'or' ? 2.38 : .8); else { B(1.6, 1, .7, '#111111', W / 2 - 1.2, 0, 0); solidI(W / 2 - 1.2, 0, 1.7, .8); }
      if (AGE === 'moderne' || AGE === 'or') { const aq = B(2.2, 1, .5, '#36c6ff', -W / 2 + .4, .6, 0, Math.PI / 2); aq.material = INTM.aq; solidI(-W / 2 + .4, 0, .6, 2.3); }
      if (lv >= 9) { const st = human({ skin: '#ffcf3a', shirt: '#ffcf3a', pants: '#ffcf3a', hair: '#ffcf3a' }); st.position.set(W / 2 - 1, .3, -D / 2 + 1); st.scale.setScalar(.8); st.userData.keep = true; g.add(st); B(.8, .3, .8, '#e8e2d4', W / 2 - 1, 0, -D / 2 + 1); solidI(W / 2 - 1, -D / 2 + 1, .9, .9); } }
    intLamp.position.set(ax, 2.6, az); intLamp.distance = W * 1.6; intLamp.intensity = 1.2;
    B(1.4, 2.4, .1, '#6b3e23', 0, 0, D / 2 + .05); const sg = INTM.sg || (INTM.sg = textPlane(2.6, .6)); sg.userData.keep = true; sg.position.set(0, 2.75, -D / 2 + .12); sg.userData.draw([`🏠 Chez ${owner}`], 'rgba(255,255,255,.9)', '#3a2a1a'); g.add(sg);
    scene.add(g); INT.g = g; return { ax, az, W, D }; }
  let partyJoined = 0;
  function enterHouse(i) { const o = VS.houses[i]; if (!o) return; const lv = o[2] || 0; if (lv < 1) return showDlg({ who: '🟫 Terrain', text: 'Il n\'y a encore rien à visiter ici : construis au moins ton premier logement !' });
    if (ride) toggleRide(); const R2 = buildInterior(i, lv, o[0]); inside = { i, ret: [me.x, me.z], ...R2 }; me.x = R2.ax; me.z = R2.az + R2.D / 2 - .8; for (const dx of [0, 1, -1, 1.8, -1.8, 2.6, -2.6]) if (free(R2.ax + dx, me.z)) { me.x = R2.ax + dx; break; } /* place libre près de la porte */ camTarget.set(me.x, 1, me.z); toast(VS.me.house === i ? '🛏️ Chez toi : tu reprends des forces (⚡ énergie, 🎉 moral)' : `🏠 Bienvenue chez ${o[0]} !`); lastSend = 0; }
  function leaveHouse() { if (!inside) return; [me.x, me.z] = inside.ret; me.z += .6; camTarget.set(me.x, 1, me.z); inside = null; intFree(); lastSend = 0; }
  // ================================================================ fête : lumières colorées, boule disco, musique
  const PARTY = new THREE.Group(); scene.add(PARTY); PARTY.visible = false; const PLIGHTS = [];
  const PBEAMS = []; for (let k = 0; k < 4; k++) { const g = new THREE.ConeGeometry(.9, 12, 14, 1, true).translate(0, -6, 0).rotateX(Math.PI); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(k / 4, 1, .55), transparent: true, opacity: .13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); PARTY.add(m); PBEAMS.push(m); }
  for (let k = 0; k < 8; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.4, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(k / 8, 1, .6) })); PARTY.add(m); PLIGHTS.push(m); }
  const disco = new THREE.Mesh(new THREE.IcosahedronGeometry(.4, 1), new THREE.MeshStandardMaterial({ color: '#dfe6f2', metalness: .6, roughness: .2, flatShading: true, emissive: '#8a8fa8' })); scene.add(disco); disco.visible = false;
  const dlights = [new THREE.PointLight('#ff3bd6', 0, 14), new THREE.PointLight('#3bd8ff', 0, 14)]; dlights.forEach(l => scene.add(l));
  const GUESTC = { key: '', g: null };
  function guestCars(P, on) { const h = on && HOUSES[P.i], o = on && VS.houses && VS.houses[P.i], lv = o ? o[2] || 0 : 0, key = on && h && lv >= 6 && CL >= 4 ? P.i + ':' + P.end + ':' + CL : '';
    if (GUESTC.key === key) return; GUESTC.key = key; if (GUESTC.g) { scene.remove(GUESTC.g); GUESTC.g = null; } if (!key) return;
    /* voitures des invités : aucune avant le niveau 4 (premières voitures), puis seulement des modèles débloqués au niveau courant (vehAt), le plus récent en second */
    const VA = vehAt(CL, ['citadine', 'berline', 'van', 'suv', 'pickup', 'sportive']); if (!VA.length) return; const k1 = VA.includes('berline') ? 'berline' : VA[0], k2 = VA[VA.length - 1] === k1 ? VA[0] : VA[VA.length - 1];
    const g = new THREE.Group(); [[k1, '#3b7bff', .65 + 1.27], [k2, '#ffffff', 3.2 + 1.27]].forEach(([k, c, dx], q) => { if (lv === 9 && q === 0 && !isBH(h)) return; const m = glbVeh(k, c) || carMesh(c); const t = h.rot ?? (h.beach ? Math.PI / 2 : 0); if (isBH(h)) { const [wx, wz] = rotP(h, q ? 2.93 : -2.93, 4.65); m.position.set(wx, .05, wz); m.rotation.y = t - Math.PI / 2; } else { const [wx, wz] = rotP(h, dx, 3.6); m.position.set(wx, .16, wz); m.rotation.y = t; } g.add(m); }); scene.add(g); GUESTC.g = g; }
  /* devant la maison pendant la fête : tambour ka + buffet (cases), buffet (colonial), sono + buffet (moderne, or) */
  const PPROPS = { key: '', g: null };
  function partyProps(P, on) { const h = on && HOUSES[P.i], o = on && VS.houses && VS.houses[P.i], lv = o ? o[2] || 0 : 0, a = FAGE(), key = on && h ? P.i + ':' + a + ':' + lv : '';
    if (PPROPS.key !== key) { PPROPS.key = key; if (PPROPS.g) { scene.remove(PPROPS.g); PPROPS.g = null; } if (key) { const g = new THREE.Group(), t = h.rot ?? (h.beach ? Math.PI / 2 : 0), bh = isBH(h);
      /* places libres du jardin (repère de la maison, façade vers +z) : [x, z, rotation] du buffet puis de la musique ; évite le panneau, la piscine (niv. ≥ 7) et les voitures d'invités (niv. ≥ 6) */
      const S = bh ? (lv >= 6 ? [[0, 5.9, Math.PI], [0, 2.6, 0]] : [[-.6, 5.6, Math.PI], [-3.9, 4.6, Math.PI]]) : lv >= 6 ? [[.2, 4.0, Math.PI / 2], [-3.1, 1.5, 0]] : [[2.9, 4.7, Math.PI], [-.2, 4.9, Math.PI]];
      const L = a === 'cases' ? [['table_buffet', S[0]], ['tambour_ka', S[1]]] : a === 'colonial' ? [['table_buffet', S[0]]] : [['table_buffet', S[0]], ['sono_moderne', S[1]]];
      L.forEach(([n, [lx, lz, r]]) => { const m = fModel(n); if (!m) return; const [wx, wz] = rotP(h, lx, lz); m.position.set(wx, .16, wz); m.rotation.y = t + r; g.add(m); }); scene.add(g); PPROPS.g = g; } }
    if (PPROPS.g) PPROPS.g.visible = !inside; }
  function partyTick(t, dt) { const P = VS && VS.party; const on = !!P && P.end > Date.now(); guestCars(P, on); partyProps(P, on); PARTY.visible = on && !inside; const inP = !!(on && inside && inside.i === P.i), mod = CL >= 5; disco.visible = inP && mod; /* boule disco et faisceaux : à partir de l'âge moderne */ dlights.forEach(l => l.intensity = inP ? 26 : PARTY.visible ? 40 : 0);
    if (PARTY.userData.mod !== mod) { PARTY.userData.mod = mod; PBEAMS.forEach(m => m.visible = mod); PLIGHTS.forEach((m, k) => m.material.color.set(mod ? new THREE.Color().setHSL(k / 8, 1, .6) : ['#ffb347', '#ff7a2b', '#ffd27a', '#ff5a3c'][k % 4])); dlights[1].color.set(mod ? '#3bd8ff' : '#ffc070'); } /* avant : lampions et lumière chaude */
    if (!on) return; const h = HOUSES[P.i]; if (!h) return;
    if (PARTY.visible) { PARTY.position.set(h.cx, 0, h.cz); PLIGHTS.forEach((m, k) => { const a = t * 1.5 + k / 8 * 6.28; m.position.set(Math.cos(a) * 5, 6 + Math.sin(t * 3 + k) * .6, Math.sin(a) * 5); });
      PBEAMS.forEach((m, k) => { m.position.set((k % 2 ? 1 : -1) * 2.5, 4.5, (k < 2 ? 1 : -1) * 2.5); m.rotation.set(Math.sin(t * 1.3 + k * 1.7) * .55, 0, Math.cos(t * 1.1 + k) * .55); m.material.color.setHSL((t * .15 + k / 4) % 1, 1, .55); });
      dlights[0].position.set(h.cx + Math.cos(t * 2) * 4, 3, h.cz + Math.sin(t * 2) * 4); dlights[1].position.set(h.x, 2.5, h.z + 1); if (mod) dlights[0].color.setHSL((t * .2) % 1, 1, .5); else dlights[0].color.setHSL(.07 + Math.sin(t * 7) * .015, 1, .55); }
    if (inP) { disco.position.set(inside.ax, 2.6, inside.az); disco.rotation.y += dt * 1.5; dlights[0].position.set(inside.ax + Math.cos(t * 2) * 3, 2.2, inside.az + Math.sin(t * 2) * 3); dlights[1].position.set(inside.ax - Math.cos(t * 2.4) * 3, 2.2, inside.az - Math.sin(t * 1.7) * 3); }
    // invité : bonus en arrivant près de la maison ou dedans
    if (!P.mine && partyJoined !== P.end && ((inside && inside.i === P.i) || Math.hypot(me.x - h.x, me.z - h.z) < 8)) { partyJoined = P.end; api.send({ t: 'mg', g: 'ville', a: 'partyJoin', i: P.i }); } }
  // ================================================================ 🛠️ koudmen : échafaudage selon l'âge (bambou au village, bois colonial, métal moderne), tas de planches, barre de progression
  const KOUDG = { key: '', g: null, bar: null, bk: '' };
  function koudOn() { const K = VS && VS.koud; return K && K.end > Date.now() && HOUSES[K.i] ? K : null; }
  function koudBuild(K) { const h = HOUSES[K.i], g = new THREE.Group(), age = CL >= 5 ? 'm' : CL >= 3 ? 'c' : 'b';
    const F = (isBH(h) ? HFOOTB : HFOOT)[Math.max(1, Math.min(9, K.lv))] || [7, 5, -1], w = F[0] + 1.4, d = F[1] + 1.4, oz = F[2], H = K.lv >= 7 ? 7.5 : K.lv >= 4 ? 6 : 4.5;
    const POLE = age === 'b' ? '#c8b46a' : age === 'c' ? '#8a5a2b' : '#9aa3ad', PLK = age === 'b' ? '#a8914a' : age === 'c' ? '#b07a45' : '#d9a62e';
    const pole = (x, z) => { const m = age === 'c' ? new THREE.Mesh(new THREE.BoxGeometry(.16, H, .16), mat(POLE)) : new THREE.Mesh(new THREE.CylinderGeometry(age === 'b' ? .07 : .05, age === 'b' ? .08 : .05, H, 6), mat(POLE)); m.position.set(x, H / 2, z); g.add(m); };
    const plank = (x, y, z, L, rot) => { const m = new THREE.Mesh(new THREE.BoxGeometry(L, age === 'm' ? .06 : .08, age === 'b' ? .12 : .32), mat(PLK)); m.position.set(x, y, z); m.rotation.y = rot ? Math.PI / 2 : 0; g.add(m); };
    const xs = [-w / 2, 0, w / 2], zf = oz + d / 2, zb = oz - d / 2;
    for (const x of xs) { pole(x, zf); pole(x, zb); } pole(-w / 2, oz); pole(w / 2, oz);
    for (let y = 1.6; y < H; y += 1.6) { plank(0, y, zf, w + .3); plank(-w / 2, y, oz, d + .3, 1); plank(w / 2, y, oz, d + .3, 1); if (age !== 'c') plank(0, y, zb, w + .3); }
    if (age === 'b') for (const x of [-w / 2, w / 2]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, Math.hypot(d, H) * .9, 5), mat(POLE)); m.position.set(x, H / 2, oz); m.rotation.x = Math.atan2(d, H); g.add(m); } /* bambous croisés */
    if (age === 'm') { for (const x of [-w / 2 - .6, w / 2 + .6]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.12, .9, .12), mat('#e33b2e')); b.position.set(x, .45, zf + 1.4); g.add(b); } const bar = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, .14, .06), mat('#ffffff')); bar.position.set(0, .8, zf + 1.4); g.add(bar); }
    for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(2.4, .12, .3), mat(age === 'm' ? (k % 2 ? '#8e98a3' : '#b9c0c8') : k % 2 ? '#a0703e' : '#c08a52')); m.position.set(w / 2 + 1.6, .08 + Math.floor(k / 2) * .13, zf + .6 + (k % 2) * .34); g.add(m); } /* tas de planches */
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.15), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); bar.userData.c = c; bar.userData.t = t; bar.renderOrder = 5;
    const [bx, bz] = rotP(h, 0, oz); bar.position.set(bx, H + 1.3, bz); scene.add(bar); KOUDG.bar = bar;
    g.position.set(h.cx, 0, h.cz); g.rotation.y = h.rot ?? (h.beach ? Math.PI / 2 : 0); scene.add(g); return g; }
  function koudBar(K) { const B = KOUDG.bar; if (!B) return; const left = Math.max(0, Math.ceil((K.end - Date.now()) / 1000)), key = `${K.n}|${K.pct}|${Math.ceil(left / 10)}`; if (KOUDG.bk === key) return; KOUDG.bk = key;
    const c = B.userData.c, g2 = c.getContext('2d'); g2.clearRect(0, 0, 512, 128); g2.fillStyle = 'rgba(20,20,28,.82)'; g2.beginPath(); g2.roundRect(4, 4, 504, 120, 22); g2.fill();
    g2.fillStyle = '#ffd84a'; g2.font = '900 34px system-ui'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText(`🛠️ Koudmen · −${K.pct} % · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, 256, 40);
    g2.fillStyle = '#ffffff30'; g2.beginPath(); g2.roundRect(24, 76, 464, 30, 12); g2.fill(); const k = Math.min(1, K.pct / (K.maxp || 25)); if (k > 0) { g2.fillStyle = '#ffd84a'; g2.beginPath(); g2.roundRect(24, 76, Math.max(24, 464 * k), 30, 12); g2.fill(); }
    g2.fillStyle = '#111'; g2.font = '800 22px system-ui'; g2.fillText(`${K.n} coup${K.n > 1 ? 's' : ''} de main`, 256, 92); B.userData.t.needsUpdate = true; }
  function koudTick() { const K = koudOn(), key = K ? `${K.i}:${K.lv}:${K.end}:${CL >= 5 ? 'm' : CL >= 3 ? 'c' : 'b'}` : '';
    if (KOUDG.key !== key) { KOUDG.key = key; KOUDG.bk = ''; if (KOUDG.g) { scene.remove(KOUDG.g); KOUDG.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); KOUDG.g = null; } if (KOUDG.bar) { scene.remove(KOUDG.bar); KOUDG.bar.geometry.dispose(); KOUDG.bar.material.map.dispose(); KOUDG.bar.material.dispose(); KOUDG.bar = null; } if (K) KOUDG.g = koudBuild(K); }
    if (!K) return; KOUDG.g.visible = KOUDG.bar.visible = !inside; KOUDG.bar.quaternion.copy(camera.quaternion); koudBar(K); }
  function koudHelp() { const K = koudOn(); if (!K) return; const M = K.me || { n: 0, t: 0 }, w = M.n > 0 ? Math.ceil(((K.gap || 12000) - (Date.now() - M.t)) / 1000) : 0; if (w > 0) return toast(`🛠️ Encore ${w} s avant le prochain geste (${M.n}/${K.need || 3})`); api.send({ t: 'mg', g: 'ville', a: 'koud' }); }
  function koudLaunch(nx) { const K = koudOn(), KM = VS.me.koud || {}; if (K) return showDlg({ who: '🛠️ Koudmen', text: K.mine ? 'Ton koudmen est déjà en cours !' : `Il y a déjà un koudmen chez ${K.owner} (${K.addr}) : un seul chantier à la fois. Va l'aider !` });
    if (KM.next > Date.now()) return showDlg({ who: '🛠️ Koudmen', text: `Prochain koudmen possible dans ${Math.ceil((KM.next - Date.now()) / 60e3)} min (un toutes les 6 h). Tu peux construire normalement en attendant.` });
    showDlg({ who: `🛠️ Koudmen : ${nx[2]}`, text: `Tu paies l'étape maintenant (**${nx[3]} 🪙**, construite tout de suite) et tu appelles tes voisins : pendant **${KM.min || 10} min**, chaque voisin qui vient t'aider sur ton terrain te fait gagner **${KM.pct || 5} %** (jusqu'à ${KM.maxp || 25} %, soit ${Math.floor(nx[3] * (KM.maxp || 25) / 100)} 🪙), rendus à la fin du koudmen.\nChaque aidant gagne +${KM.pay || 15} 🪙 et +${KM.pts || 10} points pour la ville. Si tu revends ta maison avant la fin, il n'y a pas de remboursement.`, opts: [`🛠️ Lancer le koudmen (${nx[3]} 🪙)`, 'Non merci'], cb: k => { if (k === 0) api.send({ t: 'mg', g: 'ville', a: 'build', koud: 1 }); } }); }
  // ================================================================ missions de départ
  const TUTO = [['look', '🧍', 'Crée ton personnage (bouton 🧍)'], ['talk', '💬', 'Parle à un habitant'], ['job', '📋', 'Prends un métier à la mairie'], ['work', '💼', 'Fais ton premier service'], ['shell', '🐚', 'Ramasse un coquillage sur la plage'], ['buy', '🛍️', 'Achète un vêtement, un véhicule ou un terrain'], ['donate', '🏛️', 'Fais un don à la mairie pour la ville']];
  function tutoNext() { if (!VS || VS.me.tutoDone) return null; return TUTO.find(t => !VS.me.tuto.includes(t[0])) || null; }
  function tutoTarget(k) { const d2 = (x, z) => Math.hypot(x - me.x, z - me.z);
    if (k === 'talk') { let b = null; for (const n of NPCS) if (n.key && (!b || d2(n.x, n.z) < d2(b.x, b.z))) b = n; return b && [b.x, b.z]; }
    if (k === 'job' || k === 'donate') return [SPOTS.mairie[0], SPOTS.mairie[1]];
    if (k === 'work') { const J = me.job; if (J === 'casseur') return [HEIST.epicerie[0], HEIST.epicerie[1]]; return J && JOBSPOT[J] ? [SPOTS[JOBSPOT[J]][0], SPOTS[JOBSPOT[J]][1]] : ANNONCES; }
    if (k === 'shell') { let b = null; SHELLS.forEach(sh => { if (!b || d2(sh[0], sh[1]) < d2(b[0], b[1])) b = sh; }); return b; }
    if (k === 'buy') { if (CL < 3) { const i = HOUSES.findIndex((x, q) => !x.beach && !x.prem && !(VS && VS.houses && VS.houses[q])); if (i >= 0) return [HOUSES[i].x, HOUSES[i].z]; } return [SHOPS.mode[0], SHOPS.mode[1]]; } return null; }
  // ================================================================ 🎯 envies du jour (tirées et validées par le serveur ; ici on affiche seulement)
  let goalsC = TOUCH; try { const g0 = localStorage.getItem('v3dGoalsC'); if (g0 !== null) goalsC = g0 === '1'; } catch { } let goalsKey = '', tutoHide = false;
  function setH(el, h) { if (el && el._h !== h) { el._h = h; el.innerHTML = h; } } /* HUD : innerHTML réécrit seulement si le contenu change */
  const goalsOn = () => VS && VS.me && VS.me.goals && VS.me.goals.l ? VS.me.goals : null;
  function goalPos(x) { if (x.npc) { const n = NPCS.find(q => q.key && q.n === x.npc); return n ? [n.x, n.z] : null; } return x.at; }
  function goalAsp() { const G = goalsOn(); if (!G) return; showDlg({ who: '🎯 Choisis ton aspiration', text: 'Toutes tes envies font avancer ton aspiration ; celles qui lui sont liées comptent **double**. 4 paliers, un badge à chaque palier. Tu peux en changer quand tu veux (tes points restent).', opts: G.asp.list.map(a => `${a[1]} ${a[2]} · palier ${a[5]}/4${G.asp.k === a[0] ? ' (actuelle)' : ''}`), cb: o => { const a = G.asp.list[o]; if (a) api.send({ t: 'mg', g: 'ville', a: 'gAsp', k: a[0] }); } }); }
  function goalSwap(i) { const G = goalsOn(), x = G && G.l[i]; if (!x) return; if (G.sw) return toast('🎯 Tu as déjà changé une envie aujourd\'hui'); showDlg({ who: '🔄 Changer cette envie ?', text: `${x.e} ${x.t}\nTu peux changer **une seule envie par jour**.`, opts: ['Oui, une autre envie', 'Non, je la garde'], cb: o => { if (o === 0) api.send({ t: 'mg', g: 'ville', a: 'gSwap', i, k: x.k }); } }); }
  // 🍽️ besoins : 3 pastilles (faim, énergie, moral) + humeur (effet sur la paie) ; valeurs calculées par le serveur (VS.me.nd, message « vnd »)
  const ND_I = [['f', '🍽️', 'Faim'], ['e', '⚡', 'Énergie'], ['m', '🎉', 'Moral']]; let ndKey = '', ndLow = {};
  function needsHud() { const el = $('#vNeeds'), N = VS && VS.me && VS.me.nd; if (!N || board || mapOpen) { if (el.innerHTML) { el.innerHTML = ''; ndKey = ''; } return; }
    const key = [N.f, N.e, N.m, N.pct, N.rest].join('|'); if (key === ndKey) return; ndKey = key; const col = v => v >= 60 ? '#3bd16f' : v >= 30 ? '#ffd84a' : '#ff5c5c';
    el.innerHTML = ND_I.map(([k, e, n]) => `<span class="nd" data-nd="${k}" title="${n} : ${N[k]}/100" style="background:conic-gradient(${col(N[k])} ${N[k]}%,#ffffff26 0)"><b>${e}</b></span>`).join('') + `<span class="vc ndm" data-nd="h" title="Humeur ${N.mood}/100 : paie ${N.pct > 0 ? '+' : ''}${N.pct} %">${N.rest ? '💤 ' : ''}${N.face} ${N.pct > 0 ? '+' : ''}${N.pct ? N.pct + ' %' : '±0'}</span>`; }
  function ndAlert(N) { for (const [k, e, n] of ND_I) { if (N[k] < 25 && !ndLow[k]) { ndLow[k] = 1; toast(k === 'f' ? '🍽️ J\'ai faim… un plat à l\'étal du marché ou chez un voisin ?' : k === 'e' ? '⚡ Je suis fatigué… un banc, un hamac ou ma maison ?' : '🎉 Le moral baisse… discute avec les habitants ou va à un événement !'); } else if (N[k] >= 35) ndLow[k] = 0; } }
  $('#vNeeds').onclick = e => { const t = e.target.closest('[data-nd]'); if (!t || !VS || !VS.me.nd) return; e.stopPropagation(); const N = VS.me.nd;
    showDlg({ who: `${N.face} Humeur ${N.mood}/100 · ${N.name}`, text: `🍽️ Faim **${N.f}** · ⚡ Énergie **${N.e}** · 🎉 Moral **${N.m}** (sur 100)\nEffet sur la paie des services : **${N.pct > 0 ? '+' : ''}${N.pct} %** (😄 60 et plus : +10 % · 🙂 30 à 59 : normal · 😩 moins de 30 : −10 %). Jamais bloquant.\nLes jauges baissent doucement quand tu es en ville (jamais hors ligne).\n🍽️ Manger : étal du marché (${VS.prices.nd ? VS.prices.nd.mkt[2] : 6} 🪙) ou stands des voisins (${VS.prices.nd ? VS.prices.nd.stand : 10} 🪙) · ${N.meals}/${N.max} repas aujourd'hui\n⚡ Se reposer : émote 🪑 sur un banc ou dans un hamac, ou chez toi\n🎉 Moral : discuter avec les habitants, fêtes, événements, concerts` }); };
  function sitRest(kind) { if (ride) return toast('Descends d\'abord de ton véhicule (F)'); if (emote !== 'sit') setEmote('sit'); toast(kind === 'hamac' ? '🌴 Tu t\'allonges dans le hamac : ⚡ l\'énergie remonte vite. Bouge pour te lever.' : '🪑 Tu t\'assois : ⚡ l\'énergie remonte. Bouge pour te lever.'); }
  function mealDlg() { const P = VS.prices.nd, N = VS.me.nd || {}, g = P.mg; showDlg({ who: CL >= 5 ? '🍽️ Snack du marché' : '🍽️ Étal du marché', text: `${CL >= 5 ? 'Bokit, colombo, smoothie goyave-coco…' : CL >= 3 ? 'Blaff de poisson, colombo de cabri, jus de goyave…' : 'Colombo de poulet, accras, jus de coco frais…'}\n**${P.mkt[2]} 🪙** (payés à la ville) : 🍽️ +${g[0]} · 🎉 +${g[2]} et tu cours plus vite pendant 2 minutes.\nRepas aujourd'hui : ${N.meals || 0}/${N.max || 8} (1 min entre deux).`, opts: [`Manger (${P.mkt[2]} 🪙)`, 'Non merci'], cb: i => { if (i === 0) api.send({ t: 'mg', g: 'ville', a: 'eat', k: 'marche' }); } }); }
  function goalsHud() { const el = $('#vGoals'), G = goalsOn(); let h = '';
    if (G && !inside) { const done = G.l.filter(x => x.n >= x.max).length, dist = (x, z) => Math.round(Math.hypot(x - me.x, z - me.z));
      if (goalsC) h = `<span class="vc gh" data-gt title="Envies du jour">🎯 ${done}/3 ${G.all ? '🌟' : '▸'}</span>`;
      else { const rows = G.l.map((x, i) => { const ok = x.n >= x.max, p = !ok && goalPos(x), u = x.k === 'ride' || x.k === 'drive' ? ' m' : x.k === 'swim' ? ' s' : '';
          return `<div class="gr${ok ? ' ok' : ''}"><span>${ok ? '✅' : x.e}</span><span class="gt">${esc(x.t)}${!ok && x.max > 1 ? ` (${Math.floor(x.n)}/${x.max}${u})` : ''}${p ? ` · ${dist(p[0], p[1])} m` : ''}</span>${!ok && !G.sw ? `<button class="gs" data-gs="${i}" title="Changer cette envie (1 fois par jour)">🔄</button>` : ''}</div>`; }).join('');
        const A = G.asp, a = A.k && A.list.find(z => z[0] === A.k), nx = a && A.tiers[a[5]];
        const asp = a ? `<div class="ga" data-ga>${a[1]} ${esc(a[2])} · palier ${a[5]}/4${nx ? ` · ${a[4]}/${nx}` : ' 👑'}<div class="gb"><i style="width:${nx ? Math.min(100, Math.round((a[4] - (A.tiers[a[5] - 1] || 0)) / (nx - (A.tiers[a[5] - 1] || 0)) * 100)) : 100}%"></i></div></div>` : '<div class="ga" data-ga>🎯 <u>Choisis ton aspiration</u></div>';
        h = `<div class="vc"><div class="gh" data-gt><span>🎯 Envies du jour ${done}/3${G.all ? ' 🌟' : ''}</span><span>▾</span></div>${rows}${asp}</div>`; } }
    if (h !== goalsKey) { goalsKey = h; el.innerHTML = h; el.classList.toggle('c', goalsC); }
    if (innerWidth >= 700 && innerHeight > 500) { const t = $('#vTuto'), th = t.innerHTML ? t.offsetHeight : 0; el.style.top = (60 + (th ? th + 8 : 0)) + 'px'; } else el.style.top = '';
    tutoHide = !!(TOUCH && !goalsC && G); if (tutoHide) setH($('#vTuto'), ''); /* téléphone : envies ouvertes = on cache la mission de départ (pas de chevauchement) */ }
  $('#vGoals').onclick = e => { const t = e.target.closest('[data-gt],[data-gs],[data-ga]'); if (!t) return; e.stopPropagation();
    if (t.dataset.gs !== undefined) return goalSwap(+t.dataset.gs); if (t.dataset.ga !== undefined) return goalAsp();
    goalsC = !goalsC; try { localStorage.setItem('v3dGoalsC', goalsC ? '1' : '0'); } catch { } goalsKey = ''; };
  // ================================================================ mouettes et coquillages
  const GULLS = []; for (let i = 0; i < 7; i++) { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(.18, .16, .6), mat('#ffffff')); g.add(b);
    for (const sd of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(.9, .03, .28), mat('#e8eef5')); w.geometry.translate(sd * .45, 0, 0); w.userData.sd = sd; g.add(w); const tip = new THREE.Mesh(new THREE.BoxGeometry(.25, .031, .2), mat('#3a3a3a')); tip.position.set(sd * .82, 0, 0); w.add(tip); }
    scene.add(g); GULLS.push({ g, cx: [-60, -10, 40, 90, -100, 100, 10][i], cz: [102, 108, 100, 95, 40, -20, -105][i], r: 8 + i * 1.5, h: 9 + i % 3 * 2.5, sp: .25 + i * .04, ph: i }); }
  const shellIM = new THREE.InstancedMesh(new THREE.ConeGeometry(.42, .55, 8).rotateX(-1.2), new THREE.MeshLambertMaterial({ emissive: '#553344' }), SHELLS.length); const shellHide = {};
  function placeShells() { SHELLS.forEach(([x, z], i) => { _q.setFromEuler(_e.set(0, i * 1.7, 0)); const hid = (shellHide[i] || 0) > Date.now(); _m.compose(new THREE.Vector3(x, hid ? -50 : (Math.max(Math.abs(x), Math.abs(z)) > 107 ? -.55 : .08), z), _q, new THREE.Vector3(1, 1, 1)); shellIM.setMatrixAt(i, _m); shellIM.setColorAt(i, new THREE.Color(i % 3 ? '#ffd1dc' : '#fff4e0')); }); shellIM.instanceMatrix.needsUpdate = true; if (shellIM.instanceColor) shellIM.instanceColor.needsUpdate = true; }
  placeShells(); scene.add(shellIM);
  const SPL = []; for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(.3, .45, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); m.position.y = -.3; scene.add(m); SPL.push({ m, t: 9 }); }
  let splI = 0, splT = 0; function splash(x, z) { const s2 = SPL[splI++ % SPL.length]; s2.m.position.set(x, -.3, z); s2.t = 0; }
  // ================================================================ sons d'ambiance (vagues, oiseaux, grillons, musique du Ti Kafé, moteur)
  const AUD = { ctx: null, mute: false }; try { AUD.mute = localStorage.getItem('v3dMute') === '1'; } catch { }
  function audioInit() { if (AUD.ctx || AUD.mute) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const C = new AC(); AUD.ctx = C; const out = C.createGain(); out.gain.value = .6; out.connect(C.destination); AUD.out = out;
    const noise = (sec, brown) => { const b = C.createBuffer(1, C.sampleRate * sec, C.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = brown ? (l + .02 * w) / 1.02 : w; d[i] = brown ? l * 3.5 : w; } const s3 = C.createBufferSource(); s3.buffer = b; s3.loop = true; return s3; };
    const wv = noise(6, true), wf = C.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 700; AUD.waves = C.createGain(); AUD.waves.gain.value = 0; wv.connect(wf).connect(AUD.waves).connect(out); wv.start();
    const wd = noise(4, false), wdf = C.createBiquadFilter(); wdf.type = 'bandpass'; wdf.frequency.value = 900; wdf.Q.value = .4; AUD.wind = C.createGain(); AUD.wind.gain.value = .015; wd.connect(wdf).connect(AUD.wind).connect(out); wd.start();
    const eng = C.createOscillator(); eng.type = 'sawtooth'; const ef = C.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 380; AUD.eng = C.createGain(); AUD.eng.gain.value = 0; eng.connect(ef).connect(AUD.eng).connect(out); eng.start(); { const sk = noise(2, false), sf = C.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 2600; sf.Q.value = 3; AUD.skid = C.createGain(); AUD.skid.gain.value = 0; sk.connect(sf).connect(AUD.skid).connect(out); sk.start(); } AUD.engO = eng; AUD.music = C.createGain(); AUD.music.gain.value = 0; AUD.music.connect(out); AUD.mStep = 0; AUD.mNext = C.currentTime; }
  function radioInit() { const C = AUD.ctx; if (!C || AUD.radio) return; AUD.radio = C.createGain(); AUD.radio.gain.value = 0; const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; AUD.radio.connect(lp).connect(AUD.out); AUD.rNext = C.currentTime; AUD.rStep = 0; }
  // 📻 radio de la voiture (musique générée, libre de droits) : zouk lent ou biguine, accords et steel-pan
  const RADIO = [null, { n: '📻 Radio Zouk Love', bpm: 92, prog: [[65, 69, 72], [62, 65, 69], [70, 74, 77], [72, 76, 79]] }, { n: '📻 Biguine FM', bpm: 124, prog: [[67, 71, 74], [64, 67, 71], [60, 64, 67], [62, 66, 69]] }]; let radioK = 0;
  function pan(f, w, v) { blip(f, .5, 'sine', v, w, AUD.radio); blip(f * 2.01, .25, 'sine', v * .35, w, AUD.radio); blip(f * 3.98, .12, 'sine', v * .12, w, AUD.radio); }
  function radioTick(t) { const st = RADIO[radioK]; if (!AUD.radio) radioInit(); if (!AUD.radio) return; const on = st && ride && VSPEC[ride.k].fuel; AUD.radio.gain.setTargetAtTime(on ? .55 : 0, t, .25); if (!on) { AUD.rNext = t; return; }
    const sx = 60 / st.bpm / 4; while (AUD.rNext < t + .35) { const i = AUD.rStep++, w = AUD.rNext, bar = Math.floor(i / 16), ch = st.prog[bar % 4], b = i % 16;
      if (radioK === 1) { if (b === 0 || b === 10) blip(55, .3, 'sine', .5, w, AUD.radio, 38); if (b === 4 || b === 12) blip(1800, .05, 'square', .05, w, AUD.radio); if ([0, 6, 8, 14].includes(b)) blip(mf(ch[0] - 24), .32, 'triangle', .3, w, AUD.radio); if (b % 2 === 1) blip(6000, .02, 'square', .015, w, AUD.radio); if (b % 4 === 0) for (const n of ch) blip(mf(n), .5, 'sine', .035, w, AUD.radio); }
      else { if (b % 4 === 0) blip(60, .2, 'sine', .45, w, AUD.radio, 40); if ([3, 6, 11, 14].includes(b)) blip(2400, .04, 'square', .04, w, AUD.radio); if (b % 4 === 0 || b === 6 || b === 14) blip(mf(ch[(b >> 2) % 3] - 12), .25, 'triangle', .25, w, AUD.radio); if (b % 2 === 0) blip(mf(ch[(b >> 1) % 3] + 12), .12, 'square', .02, w, AUD.radio); }
      if ((radioK === 1 ? [2, 5, 7, 10, 13] : [0, 3, 5, 8, 11, 13]).includes(b) && Math.random() < .8) { const sc = [0, 2, 4, 7, 9], n = ch[0] + 12 + sc[Math.floor(Math.random() * 5)] + (Math.random() < .3 ? 12 : 0); pan(mf(n), w, .06); }
      AUD.rNext += sx; } }
  // 🎭 musique du défilé (générée, libre de droits) : gros tambour, ti-bwa, chacha, sifflet et steel-pan ; plus fort près du défilé
  function carnTick() { const C = AUD.ctx; if (!C) return; if (!AUD.carn) { AUD.carn = C.createGain(); AUD.carn.gain.value = 0; AUD.carn.connect(AUD.out); AUD.cNext = C.currentTime; AUD.cStep = 0; }
    const t = C.currentTime; let vol = 0; if (PARADE_G.visible && PARADE_G.userData.head) { const [hx, hz] = PARADE_G.userData.head; vol = clamp(1 - Math.hypot(me.x - hx, me.z - hz) / 70, 0, 1) * .7; }
    AUD.carn.gain.setTargetAtTime(vol, t, .3); if (vol <= 0) { AUD.cNext = t; return; }
    const sx = 60 / 132 / 4, PR = [[67, 71, 74], [72, 76, 79], [65, 69, 72], [67, 71, 74]]; while (AUD.cNext < t + .35) { const i = AUD.cStep++, w = AUD.cNext, b = i % 16, bar = Math.floor(i / 16), ch = PR[bar % 4];
      if ([0, 3, 6, 8, 11, 14].includes(b)) blip(70, .22, 'sine', .55, w, AUD.carn, 45); if (b % 2 === 1) blip(320 + (b % 4) * 40, .06, 'triangle', .18, w, AUD.carn); if (b % 4 === 2) blip(5200, .03, 'square', .03, w, AUD.carn);
      if (b === 0 && bar % 2 === 0) blip(2800, .25, 'sine', .08, w, AUD.carn);
      if ([0, 2, 4, 7, 10, 12].includes(b) && Math.random() < .85) { const sc = [0, 2, 4, 7, 9], n = ch[0] + 12 + sc[Math.floor(Math.random() * 5)]; blip(mf(n), .4, 'sine', .07, w, AUD.carn); blip(mf(n) * 2.01, .2, 'sine', .025, w, AUD.carn); }
      AUD.cNext += sx; } }
  function toggleRadio() { if (!ride || !VSPEC[ride.k].fuel) { toast('📻 La radio marche dans les véhicules à moteur'); return; } audioInit(); radioK = (radioK + 1) % RADIO.length; toast(RADIO[radioK] ? RADIO[radioK].n + ' (R pour changer)' : '📻 Radio éteinte'); }
  function blip(freq, dur, type, vol, when, dest, f2) { const C = AUD.ctx; const o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(freq, when); if (f2) o.frequency.exponentialRampToValueAtTime(f2, when + dur); g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(vol, when + .01); g.gain.exponentialRampToValueAtTime(.0001, when + dur); o.connect(g).connect(dest || AUD.out); o.start(when); o.stop(when + dur + .05); }
  const CHORDS = [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67]]; const mf = n => 440 * Math.pow(2, (n - 69) / 12);
  function audioTick(dt, night) { const C = AUD.ctx; if (!C) return; const t = C.currentTime; if (frameN % 30 === 0) { let w = 0; for (let k = 0; k < 8; k++) { const a = k * .785; if (!onLand(me.x + Math.cos(a) * 30, me.z + Math.sin(a) * 30)) w++; } AUD.shoreV = swimming ? 1 : clamp(w / 4, .04, 1); } const shore = AUD.shoreV ?? .3; /* près de la mer = vagues plus fortes */
    AUD.waves.gain.setTargetAtTime((swimming ? .5 : .32) * shore * (.65 + .35 * Math.sin(t * .45)), t, .3);
    AUD.eng.gain.setTargetAtTime(ride && VSPEC[ride.k].fuel ? .035 + Math.abs(ride.v) * .003 : 0, t, .1); if (AUD.skid) AUD.skid.gain.setTargetAtTime(drifting ? .09 : 0, t, .05); if (ride) AUD.engO.frequency.setTargetAtTime(38 + Math.abs(ride.v) * 7, t, .1);
    if (!night && Math.random() < dt * .5) { const n = 2 + Math.floor(Math.random() * 3), f = 2200 + Math.random() * 1500; for (let i = 0; i < n; i++) blip(f, .09, 'sine', .02, t + i * .13, null, f * 1.35); }
    if (night && Math.random() < dt * 3) blip(4400 + Math.random() * 300, .04, 'square', .004, t);
    if (Math.random() < dt * .08 && shore > .6) blip(1400, .35, 'triangle', .02, t, null, 900); // mouette
    let dk = Math.hypot(me.x + 53, me.z + 20), mv = .5; const PP = VS && VS.party; if (evOn('concert') || evOn('carnaval')) { const dc = evOn('concert') ? Math.hypot(me.x + 76, me.z - 103) : 8; if (dc < dk) { dk = dc; mv = 1; } }
    if (PP && PP.end > Date.now() && HOUSES[PP.i]) { const dp = inside && inside.i === PP.i ? 0 : Math.hypot(me.x - HOUSES[PP.i].x, me.z - HOUSES[PP.i].z); if (dp < dk) { dk = dp; mv = .9; } }
    AUD.music.gain.setTargetAtTime(clamp(1 - dk / 35, 0, 1) * mv, t, .3);
    if (dk < 40) while (AUD.mNext < t + .3) { const st = AUD.mStep++, ch = CHORDS[Math.floor(st / 8) % 4], w = AUD.mNext; if ([0, 3, 6].includes(st % 8)) blip(mf(ch[0] - 24), .25, 'sine', .25, w, AUD.music); if (st % 2 === 0) blip(mf(ch[(st / 2) % 3] + 12), .18, 'triangle', .08, w, AUD.music); if (st % 4 === 2) blip(3000, .03, 'square', .02, w, AUD.music); AUD.mNext += .19; } else AUD.mNext = t; radioTick(t); carnTick(); }
  // ================================================================ drift : traces de gomme, fumée, crissement
  const SKID_N = 240; const skidIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(.26, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#141414', transparent: true, opacity: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), SKID_N);
  skidIM.frustumCulled = false; for (let i = 0; i < SKID_N; i++) { _m.makeTranslation(0, -99, 0); skidIM.setMatrixAt(i, _m); } scene.add(skidIM); let skidI = 0, skidT = 0, skidLast = 0; const skidPrev = [null, null];
  const smokeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.5, 'rgba(240,240,245,.55)'); r.addColorStop(1, 'rgba(240,240,245,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const SMOKE = []; for (let i = 0; i < 30; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: '#f2f2f5', transparent: true, opacity: 0, depthWrite: false })); m.visible = false; scene.add(m); SMOKE.push({ m, t: 9 }); } let smokeI = 0, smokeAlt = 0;
  function driftFx(dt, fx, fz, lx, lz) { skidT += dt; if (skidT < .05) return; skidT = 0; const fresh = performance.now() - skidLast > 250; skidLast = performance.now();
    for (const sd of [-1, 1]) { const k = sd < 0 ? 0 : 1, x = me.x - fx * 1.35 + lx * sd * .82, z = me.z - fz * 1.35 + lz * sd * .82, pv = skidPrev[k]; skidPrev[k] = [x, z];
      if (pv && !fresh) { const ddx = x - pv[0], ddz = z - pv[1], L = Math.hypot(ddx, ddz); if (L > .05 && L < 3) { const mx = (x + pv[0]) / 2, mz = (z + pv[1]) / 2; _q.setFromEuler(_e.set(0, Math.atan2(ddx, ddz), 0)); _m.compose(new THREE.Vector3(mx, groundY(mx, mz) + .07, mz), _q, new THREE.Vector3(1, 1, L + .06)); skidIM.setMatrixAt(skidI++ % SKID_N, _m); } }
      if ((smokeAlt++ & 1) === 0) continue; const S2 = SMOKE[smokeI++ % SMOKE.length]; S2.m.visible = true; S2.m.position.set(x, .35, z); S2.t = 0; S2.vx = (Math.random() - .5) * .8; S2.vz = (Math.random() - .5) * .8; }
    skidIM.instanceMatrix.needsUpdate = true; }
  function smokeTick(dt) { for (const S2 of SMOKE) if (S2.t < 1.1) { S2.t += dt; const k = S2.t / 1.1; S2.m.position.x += S2.vx * dt; S2.m.position.z += S2.vz * dt; S2.m.position.y += dt * .9; S2.m.scale.setScalar(1 + k * 3); S2.m.material.opacity = .5 * (1 - k) * (1 - k); if (k >= 1) S2.m.visible = false; } }
  // ================================================================ véhicules (trottinette, scooter, moto, voiture du garage)
  function vehFree(g) { if (g && g.userData.ownGeo) g.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); } /* véhicule retiré : libère seulement les géométries construites ici (les GLB clonés partagent les leurs) */
  function glbVeh(name, col) { const M = MODELS['veh_' + name]; if (!M) return null; const c = M.scene.clone(true); const pm = PAINTM[col] || (PAINTM[col] = new THREE.MeshStandardMaterial({ color: col, roughness: .35, metalness: .25 })); c.traverse(n => { if (n.isMesh) { if (n.material.name === 'paint') n.material = pm; n.castShadow = true; } }); const g = new THREE.Group(); g.add(c); return g; }
  function vehColor(id, k) { const P = api.prof(id) || {}; if (k === 'car') return (P.car && P.car.col) || '#3b7bff'; const c = (P.vc || {})[k]; return VCOL[c ?? (k === 'scoot' ? 7 : 0)]; }
  function vehMesh(k, col, id) { const P = api.prof(id || api.me()) || {}; const g0 = glbVeh(k === 'car' ? DISCO2GLB(P.car && P.car.model) : k, col); if (g0) return g0; const g = new THREE.Group(); g.userData.ownGeo = true; /* géométries propres (pas GLB) : libérées par vehFree */ const W = (x, y, z, r = .3) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .14, 12), mat('#151515')); w.rotation.z = Math.PI / 2; w.position.set(x, y, z); g.add(w); };
    const B = (w, h, d, c, x, y, z, rx = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; g.add(m); return m; };
    if (k === 'trott') { B(.32, .08, 1.1, '#2b2b2b', 0, .16, 0); B(.06, 1.05, .06, '#9aa0aa', 0, .7, .5, -.12); B(.55, .05, .05, '#2b2b2b', 0, 1.2, .56); B(.08, .08, .08, '#3bd16f', 0, .95, .58); W(0, .13, .5, .13); W(0, .13, -.5, .13); }
    if (k === 'scoot') { B(.5, .35, 1.3, col || '#ff5c8a', 0, .5, -.05); B(.42, .18, .7, '#1b1b1b', 0, .78, -.25); B(.5, .9, .22, col || '#ff5c8a', 0, .85, .6, -.25); B(.6, .06, .06, '#2b2b2b', 0, 1.32, .66); B(.2, .14, .06, '#fff6c8', 0, 1.0, .74); W(0, .28, .62, .26); W(0, .28, -.62, .26); }
    if (k === 'moto') { B(.36, .4, 1.1, col || '#e53945', 0, .72, .1); B(.32, .14, .7, '#1b1b1b', 0, .92, -.38); B(.4, .45, .4, col || '#e53945', 0, .95, .62, -.5); B(.62, .05, .05, '#2b2b2b', 0, 1.15, .55); B(.3, .3, .5, '#555', 0, .45, 0); W(0, .34, .8, .34); W(0, .34, -.75, .34); }
    if (k === 'car' || VSPEC[k].r > 1) { const c = carMesh(col || '#3b7bff'); return c; }
    return g; }
  let ride = null; // { k, mesh, v, h }
  function rideKinds() { if (!VS) return []; const l = VS.me.veh.slice(); if (VS.me.hasCar) l.push('car'); const U = (VS.city && VS.city.unlock.veh) || {}; return l.filter(k => (U[k] || 1) <= CL); }
  const lotLv = h => h.beach ? 7 : h.prem ? 5 : 3;
  /* pourquoi un terrain libre ne peut pas être acheté (null = achetable) : déjà un terrain, ou quota de la zone atteint (plage / boulevard du Lagon) */
  function lotBlock(h) { if (!VS) return null; const M = VS.me; if (M.house !== null && M.house !== undefined) return 'Tu as déjà un terrain (un seul par personne)'; const C = VS.city || {};
    if (h.beach && C.beachN >= C.beachMax) return `Complet : ${C.beachMax} maisons de plage pour l'instant (plus au prochain niveau de la ville)`;
    if (h.prem && !h.beach && C.premN >= C.premMax) return `Complet : ${C.premMax} maisons du boulevard du Lagon pour l'instant (plus au prochain niveau de la ville)`; return null; }
  function toggleRide() { if (swimming && !ride) return toast('🏊 Sors de l\'eau pour monter sur un véhicule'); if (ride) { lastSend = 0; lastSent = null; scene.remove(ride.mesh); vehFree(ride.mesh); const off = VSPEC[ride.k].r > 1 ? 1.8 : .8; me.x += Math.cos(ride.h) * off; me.z -= Math.sin(ride.h) * off; if (!free(me.x, me.z)) { me.x -= Math.cos(ride.h) * 1.6; me.z += Math.sin(ride.h) * 1.6; } ride = null; me.g.visible = true; resetPose(); return; }
    const L = rideKinds(); if (!L.length) return showDlg({ who: '🛵 Pas de véhicule', text: 'Choisis ton véhicule à la concession **Auto Caraïbes** (au nord, à côté du garage) : trottinette, scooter, moto, citadine, SUV, pick-up, van, sportive… Ta voiture du garage Discolife marche aussi.' });
    if (L.length === 1) return mount(L[0]); showDlg({ who: '🛵 Quel véhicule ?', text: 'Choisis ta monture :', opts: L.slice(0, 9).map(k => `${VSPEC[k].e} ${VSPEC[k].n}`), cb: i => mount(L[i]) }); }
  function mount(k) { if (!VSPEC[k]) return; const col = vehColor(api.me(), k); ride = { k, mesh: vehMesh(k, col), v: 0, h: me.r }; scene.add(ride.mesh); lastSend = 0; lastSent = null; me.g.visible = VSPEC[k].r < 1;
    if (VSPEC[k].fuel && VS.me.fuel <= 0) toast('⛽ Réservoir vide : va faire le plein à la station (au nord)'); }
  function resetPose() { const u = me.g.userData; u.L.rotation.x = u.R.rotation.x = 0; u.body.position.y = 0; }
  let emote = '', emoteT = 0; function setEmote(e) { if (ride || swimming) return; emote = emote === e ? '' : e; emoteT = 0; lastSend = 0; lastSent = null; }
  let drifting = false; let offTrack = false;
  const LAP = { on: false, t0: 0, cp: 0, last: -1, msg: '', best: 0 };
  // 🏁 course à plusieurs : l'état vient du serveur ; les horaires sont recalés sur l'horloge locale
  let RACE = null, raceEnd = 0, raceGo = 0, raceTickT = 0, raceGrid = false;
  const raceMine = () => RACE && RACE.ids.find(r => r[0] === api.me());
  const raceHold = () => !!(RACE && RACE.st === 'count' && raceMine());
  function raceSet(r) { const was = RACE; RACE = r; if (!r) { raceGrid = false; return; } raceEnd = Date.now() + r.left; if (r.st === 'run') raceGo = Date.now() - r.go;
    if (r.st === 'lobby' && (!was || was.st !== 'lobby')) toast('🏁 Une course part bientôt au circuit des Alizés ! Viens t\'inscrire à la ligne de départ');
    const mine = raceMine(); if (r.st === 'count' && mine && ride && !raceGrid) { raceGrid = true; const sl = mine[6]; me.x = CX - 8 - Math.floor(sl / 2) * 7; me.z = CZ - 142 + (sl % 2 ? 2.6 : -2.6); ride.h = Math.PI / 2; ride.v = 0; ride.vx = ride.vz = 0; lastSend = 0; lastSent = null; }
    if (r.st !== 'count') raceGrid = false;
    if (r.st === 'done' && mine && (!was || was.st !== 'done')) showDlg({ who: '🏁 Résultats de la course', text: r.fin.length ? r.fin.map((f, i) => `${['🥇', '🥈', '🥉'][i] || (i + 1) + '.'} **${f[0]}** · ${fmtLap(f[1])}`).join('\n') : 'Personne n\'a fini les 3 tours.' }); }
  function raceRank() { const L = RACE.ids.slice().sort((a, b) => (b[4] - a[4]) || (b[2] - a[2]) || (b[3] - a[3])); const fin = RACE.fin.map(f => f[0]); L.sort((a, b) => { const ia = fin.indexOf(a[1]), ib = fin.indexOf(b[1]); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); }); return L.findIndex(r => r[0] === api.me()) + 1; }
  function raceHud() { const el = $('#vLights'); if (!RACE) { el.style.display = 'none'; return ''; } const mine = raceMine(), now = Date.now();
    if (mine && now - raceTickT > 1000 && RACE.st !== 'run') { raceTickT = now; api.send({ t: 'mg', g: 'ville', a: 'race', k: 'tick' }); }
    if (RACE.st === 'count' && mine) { const lit = clamp(Math.floor((6000 - (raceEnd - now)) / 1000), 0, 5); el.style.display = 'flex'; el.innerHTML = Array.from({ length: 5 }, (_, i) => `<i class="${i < lit ? 'on' : ''}"></i>`).join(''); }
    else if (RACE.st === 'run' && mine && now - raceGo < 1500) { el.style.display = 'flex'; el.textContent = 'GO !'; } else el.style.display = 'none';
    const n = RACE.ids.length, left = Math.max(0, Math.ceil((raceEnd - now) / 1000));
    if (RACE.st === 'lobby') return mine ? `🏁 Inscrit ! Départ dans ${left} s · ${n} pilote${n > 1 ? 's' : ''}` : `🏁 Course en préparation (${n}/8) : départ dans ${left} s · appuie sur E à la ligne de départ`;
    if (!mine) return RACE.st === 'run' ? `🏁 Course en cours (${n} pilotes) : attends la prochaine` : '';
    if (RACE.st === 'count') return '🏁 Attends que les 5 feux s\'éteignent…';
    if (RACE.st === 'run') return mine[5] ? '🏁 Course abandonnée' : mine[4] ? '🏁 Arrivé ! On attend les autres pilotes' : `🏁 Tour ${Math.min(mine[2] + 1, RACE.laps)}/${RACE.laps} · ${raceRank()}${raceRank() === 1 ? 'er' : 'e'} sur ${n} · ${fmtLap(now - raceGo)}`;
    return '🏁 Course terminée'; }
  function circNear(x, z) { let bi = 0, bd = 1e9; const P = CIRC.pts; for (let i = 0; i < CIRC.N; i += 2) { const d = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (d < bd) { bd = d; bi = i; } } return [bi, Math.sqrt(bd)]; }
  function lapTick() { offTrack = false; const inC = me.x > CX - 80 && me.x < CX + 80 && me.z > CZ - 228 && me.z < CZ - 112; /* zone du circuit (déplacé sur la pointe est) */ if (!ride || inside || !inC) { if (LAP.on && !inC) { LAP.on = false; } LAP.last = -1; return; }
    const [i, d] = circNear(me.x, me.z); offTrack = d > CIRC.W / 2 + 1.2; const now = performance.now();
    if (d < CIRC.W / 2 + 4) { const q = Math.floor(i / CIRC.N * 4); if (LAP.on && q > 0) LAP.cp |= 1 << q;
      if (LAP.last > CIRC.N * .9 && i < CIRC.N * .1) { // ligne d'arrivée franchie
        if (LAP.on && (LAP.cp & 14) === 14) { const ms = Math.round(now - LAP.t0); api.send({ t: 'mg', g: 'ville', a: 'pos', x: me.x, z: me.z, r: me.r, m: 3, v: ride.k, f: 1 }); if (!LAP.best || ms < LAP.best) LAP.best = ms; } // le serveur valide le tour et envoie le temps officiel
        LAP.on = true; LAP.t0 = now; LAP.cp = 0; }
      if (LAP.last >= 0 && i > CIRC.N * .9 && LAP.last < CIRC.N * .1) LAP.on = false; // demi-tour sur la ligne : tour annulé
      LAP.last = i; } }
  const fmtLap = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${Math.floor(ms % 1000 / 100)}`;
  let fuelUsed = 0, fuelLocal = 100, boostUntil = 0, swimming = false, swimToast = false;
  // ================================================================ joueur, autres joueurs, état
  const me = { x: -13, z: -9.5, r: Math.PI, vx: 0, vz: 0, run: false, g: null, tag: null, job: null };
  const others = {}; let VS = null, mission = null, alarm = null, heistEnd = 0, dlg = null, talkN = null, board = false, mapOpen = false, chatOpen = false, open = false, raf = 0, lastSend = 0, lastSent = null, toastT = 0;
  let camOverride = null, yaw = Math.PI / 4, camD = 44, hourOverride = null, camTarget = new THREE.Vector3(me.x, 0, me.z), camGoal = new THREE.Vector3();
  const keys = {}; const joy = { on: false, x: 0, y: 0, id: null };
  function makeMe(lookOv) { const P = api.prof(api.me()) || { name: '?' }; if (me.g) { scene.remove(me.g); freeTags(me.g); } me.g = human(outfitFor(api.me(), me.job, lookOv)); me.tag = tagSprite(P.name, me.job, api.avatar(api.me()), true); me.g.add(me.tag); scene.add(me.g); }
  function makeOther(id, job) { const o = others[id]; const P = api.prof(id) || { name: 'Joueur' }; if (o && o.g) { scene.remove(o.g); freeTags(o.g); } const g = human(outfitFor(id, job)); g.add(tagSprite(P.name, job, api.avatar(id), false)); scene.add(g); return g; }
  function upsertOther(id, x, z, r, m, job, vk) { if (id === api.me()) return; let o = others[id]; if (!o) { o = others[id] = { x, z, r, tx: x, tz: z, tr: r, m: 0, job, last: 0, g: null }; o.g = makeOther(id, job); }
    if (job !== undefined && job !== o.job) { o.job = job; o.g = makeOther(id, job); } o.tx = x; o.tz = z; o.tr = r; o.m = m || 0; o.last = performance.now();
    if ((vk || '') !== (o.vk || '')) { if (o.veh) { scene.remove(o.veh); vehFree(o.veh); } o.veh = null; o.vk = vk || ''; if (vk) { o.veh = vehMesh(vk, vehColor(id, vk), id); scene.add(o.veh); } o.g.visible = !vk || VSPEC[vk].r < 1; } }
  function dropOther(id) { const o = others[id]; if (!o) return; scene.remove(o.g); freeTags(o.g); if (o.veh) { scene.remove(o.veh); vehFree(o.veh); } delete others[id]; }

  // ================================================================ collisions
  function free(x, z, rad = .45) {
    if (inside) { if (x - rad < inside.ax - inside.W / 2 + .1 || x + rad > inside.ax + inside.W / 2 - .1 || z - rad < inside.az - inside.D / 2 + .1 || z + rad > inside.az + inside.D / 2 + .3) return false; for (const c of INT.coll) if (x + rad > c[0] && x - rad < c[2] && z + rad > c[1] && z - rad < c[3]) return false; return true; }
    const onPier = x > 99 && x < 124.5 && Math.abs(z + 20) < 2.4, land = onLand(x, z);
    if (!land && !onPier && !onPrivPier(x, z)) { if (ride || x < -300 || x > 160 || z > 160 || z < -245) return false; }
    for (const c of COLL) if (x + rad > c[0] && x - rad < c[2] && z + rad > c[1] && z - rad < c[3] && lvOk(c.lv, CL)) return false; return true;
  }
  // ================================================================ interactions (touche E)
  function nearest() {
    if (inside) { const dx = inside.ax, dz = inside.az + inside.D / 2 - .6; return Math.hypot(me.x - dx, me.z - dz) < 1.8 ? { label: '🚪 Sortir', act: leaveHouse } : null; }
    const list = []; const J = me.job;
    list.push({ x: SPOTS.mairie[0], z: SPOTS.mairie[1], r: 3.5, label: J === 'maire' ? 'Mairie : service du maire / métiers' : 'Tableau des métiers', act: () => openBoard() });
    if (J && J !== 'casseur' && J !== 'maire') { const s = SPOTS[JOBSPOT[J]]; list.push({ x: s[0], z: s[1], r: 3.5, label: `Commencer ton service (${JOBN[J].toLowerCase()})`, act: () => work() }); }
    if (!J) list.push({ x: ANNONCES[0], z: ANNONCES[1], r: 3.2, label: 'Petit boulot (petites annonces)', act: () => work() });
    if (J === 'casseur') for (const [k, h] of Object.entries(HEIST)) list.push({ x: h[0], z: h[1], r: 3, lv: k === 'banque' ? 5 : 2, label: `Braquer ${h[2]} 🦹`, act: () => work() });
    if (ride && (!RACE || (RACE.st === 'lobby' && !raceMine()))) list.push({ x: CX - 12, z: CZ - 142, r: 12, lv: 8, label: RACE ? '🏁 Rejoindre la course (3 tours)' : '🏁 Lancer une course (3 tours, 30 s pour s\'inscrire)', act: () => api.send({ t: 'mg', g: 'ville', a: 'race' }) });
    if (mission) list.push({ x: mission.x, z: mission.z, r: 3.5, label: 'Livrer le colis 📦', act: () => api.send({ t: 'mg', g: 'ville', a: 'deliver' }) });
    for (const n of NPCS) list.push({ x: n.x, z: n.z, r: 2.6, label: `Parler à ${n.name}`, act: () => talk(n) });
    SHELLS.forEach(([x, z], i) => { if (!((shellHide[i] || 0) > Date.now())) list.push({ x, z, r: 2.2, label: '🐚 Ramasser un coquillage', act: () => api.send({ t: 'mg', g: 'ville', a: 'shell', i }) }); });
    list.push({ x: SHOPS.mode[0], z: SHOPS.mode[1], r: 3.5, lv: 3, label: 'Boutique Mode Caraïbes 👕', act: () => openPanel('mode') });
    list.push({ x: SHOPS.agence[0], z: SHOPS.agence[1], r: 3.5, lv: 3, label: 'Agence immobilière 🏠', act: () => openPanel('agence') });
    list.push({ x: 31.5, z: -56.5, r: 3, lv: 4, label: 'Concession Auto Caraïbes : choisir un véhicule 🚗', act: () => openPanel('veh') });
    if (VS && VS.me.fuel < 100) list.push({ x: SHOPS.station[0], z: SHOPS.station[1], r: 5, lv: 4, label: `Faire le plein (${Math.ceil((100 - VS.me.fuel) * .2)} 🪙) ⛽`, act: () => api.send({ t: 'mg', g: 'ville', a: 'refuel' }) });
    if (VS) STANDS.forEach(([k, e, n, x, z], si) => { const o = VS.stands[k]; list.push({ x, z, r: 2.6, lv: si >= 3 ? 4 : 2, label: !o ? `${e} Acheter le stand « ${n} » (3000 🪙)` : o.mine ? `${e} Ma caisse : ${o.bank} 🪙` : `${e} Manger chez ${o.o} (${(VS.prices.nd || {}).stand || 10} 🪙)`, act: () => standDlg(k) }); });
    if (VS && VS.prices.nd) { const P = VS.prices.nd; list.push({ x: P.mkt[0], z: P.mkt[1], r: 3.2, label: `🍽️ Manger à l'étal (${P.mkt[2]} 🪙)`, act: mealDlg });
      if (emote !== 'sit') for (const [x, z, a, b, k] of P.rest) if (CL >= a && CL < b) list.push({ x, z, r: 2.8, label: k === 'hamac' ? '🌴 Se reposer dans le hamac' : '🪑 S\'asseoir sur le banc (se reposer)', act: () => sitRest(k) }); }
    { const K = koudOn(); if (K && !K.mine && (K.me || {}).n < (K.need || 3)) { const h = HOUSES[K.i]; list.push({ x: h.x, z: h.z, r: 7, label: `🛠️ Donner un coup de main à ${K.owner} (${(K.me || {}).n || 0}/${K.need || 3}${(() => { const w = (K.me || {}).n > 0 ? Math.ceil(((K.gap || 12000) - (Date.now() - K.me.t)) / 1000) : 0; return w > 0 ? ` · encore ${w} s` : ''; })()})`, act: koudHelp }); } } /* avant les maisons : à égalité de distance, le chantier passe d'abord */
    if (VS) HOUSES.forEach((h, i) => { const o = VS.houses[i]; list.push({ x: h.x, z: h.z, r: 2.4, label: !o ? (lotBlock(h) ? '🔒 Terrain indisponible' : `🟫 Terrain à vendre (${housePrice(h)} 🪙)`) : VS.me.house === i ? '🏗️ Chez toi : construire / agrandir' : `🏠 Chez ${o[0]}`, act: () => houseDlg(i) }); });
    let best = null, bd = 1e9; for (const it of list) { if (it.lv && CL < it.lv) continue; const d = Math.hypot(it.x - me.x, it.z - me.z); if (d < it.r && d < bd) { bd = d; best = it; } } return best;
  }
  function standDlg(k) { const [, e, n] = STANDS.find(q => q[0] === k), o = VS.stands[k], go = op => api.send({ t: 'mg', g: 'ville', a: 'stand', k, op });
    if (!o) return showDlg({ who: `${e} ${n}`, text: `Ce stand est à vendre : **${VS.prices.stand} 🪙**.\nQuand tu es en ville, il rapporte tout seul (4 🪙/min au niveau 1, jusqu'à 200 🪙 par jour), et les autres joueurs peuvent y acheter à manger : leurs pièces vont dans ta caisse. Un stand par personne.`, opts: ['Acheter le stand', 'Non merci'], cb: i => { if (i === 0) go('buy'); } });
    if (o.mine) { const up = o.lvl < 3 ? VS.prices.up[o.lvl] : 0; return showDlg({ who: `${e} Ton stand (niveau ${o.lvl})`, text: `Caisse : **${o.bank} 🪙**.${up ? `\nAméliorer au niveau ${o.lvl + 1} : ${up} 🪙 (plus de clients, plafond plus haut).` : '\nNiveau maximum !'}`, opts: ['Encaisser', ...(up ? [`Améliorer (${up} 🪙)`] : []), 'Fermer'], cb: i => { if (i === 0) go('collect'); else if (i === 1 && up) go('up'); } }); }
    const P = VS.prices.nd || { stand: 10, st: {} }, G = P.st[k] || [30, 0, 5], N = VS.me.nd || {}, sh = Math.round(P.stand * .7);
    showDlg({ who: `${e} ${n} · chez ${o.o}`, text: `Un petit creux ? **${P.stand} 🪙** (${sh} pour la caisse de ${o.o}, le reste pour la ville) : 🍽️ +${G[0]}${G[1] ? ` · ⚡ +${G[1]}` : ''} · 🎉 +${G[2]} et tu cours plus vite pendant 2 minutes.\nRepas aujourd'hui : ${N.meals || 0}/${N.max || 8} (1 min entre deux).`, opts: [`Manger (${P.stand} 🪙)`, 'Non merci'], cb: i => { if (i === 0) go('eat'); } }); }
  const hSteps = HL => (HL || []).slice(1).filter(Boolean).map(L => `${L[1]} ${String(L[2]).toLowerCase()}`).join(' → ');
  function houseDlg(i) { const h = HOUSES[i], o = VS.houses[i];
    if (!o && lotBlock(h)) return showDlg({ who: `🔒 Terrain · ${h.addr}`, text: lotBlock(h) + '.' });
    if (!o && (h.beach || h.lagoon)) return showDlg({ who: h.lagoon ? `🌊 Terrain au bord du lagon · ${h.addr}` : `🏖️ Terrain en bord de plage · ${h.addr}`, text: h.lagoon ? `Terrain les pieds dans le lagon : **${housePrice(h)} 🪙** (maison de bord de mer, travaux au prix normal).` : `Terrain les pieds dans le sable : **${housePrice(h)} 🪙** (travaux un peu plus chers qu'en ville).\nTu y construis étape par étape : ${hSteps(VS.prices.hlb)}. Un terrain par personne.`, opts: ['Acheter le terrain', 'Non merci'], cb: k => { if (k === 0) api.send({ t: 'mg', g: 'ville', a: 'buyHouse', i }); } });
    if (!o) return showDlg({ who: `🟫 Terrain · ${h.addr}`, text: `Terrain à bâtir : **${housePrice(h)} 🪙**.\nTu y construis ta maison étape par étape : ${hSteps(VS.prices.hl)}. Un terrain par personne.`, opts: ['Acheter le terrain', 'Non merci'], cb: k => { if (k === 0) api.send({ t: 'mg', g: 'ville', a: 'buyHouse', i }); } });
    const HLi = h.beach ? VS.prices.hlb : h.lagoon ? (VS.prices.hll || VS.prices.hlb) : VS.prices.hl;
    if (VS.me.house === i) { const nx = HLi[VS.me.hl + 1]; const ops = [...(VS.me.hl >= 1 ? [['🚪 Entrer chez moi', () => enterHouse(i)], ['🎉 Faire la fête (15 min)', () => api.send({ t: 'mg', g: 'ville', a: 'party' })]] : []), ...(nx ? [[`🏗️ Construire : ${nx[2]} (${nx[3]} 🪙)`, () => api.send({ t: 'mg', g: 'ville', a: 'build' })], ['🛠️ Construire avec un koudmen (coup de main des voisins)', () => koudLaunch(nx)]] : []), ['🎨 Couleurs et revente', () => openPanel('agence')], ['Fermer', () => { }]];
      return showDlg({ who: `${HLi[VS.me.hl][1]} Chez toi · ${HLi[VS.me.hl][2]}`, text: nx ? `Prochaine étape : **${nx[1]} ${nx[2]}** pour **${nx[3]} 🪙**.${(() => { const h = HOUSES[VS.me.house], C = VS.city; if (!h || !C || !C.caps) return ''; const cap = h.beach ? C.caps.beach : h.prem ? C.caps.prem : (C.caps.flamb || 9); return VS.me.hl + 1 > cap ? `\n🔒 Pour l'instant, ${h.beach ? 'les maisons de plage' : h.prem ? 'les maisons du boulevard du Lagon' : 'les maisons de la rue des Flamboyants'} s'arrêtent à l'étape ${cap} : la suite arrive quand la ville monte de niveau.` : ''; })()}` : 'Tu as le plus beau logement de la ville 👑', opts: ops.map(o => o[0]), cb: k => ops[k][1]() }); }
    if ((o[2] || 0) < 1) return showDlg({ who: `🟫 Terrain de ${o[0]}`, text: 'Les travaux n\'ont pas encore commencé.' }); { const fr = o[3] && relFriend(o[3]); if (fr) { enterHouse(i); return toast(`${fr.st >= 4 ? '💛' : '🤝'} Porte ouverte : ${o[0]} fait partie de tes amis, tu entres sans frapper !`); } } /* 🤝 porte ouverte aux amis (étape Ami et plus) */ showDlg({ who: `🏠 Chez ${o[0]}`, text: `Toc toc… La porte est ouverte : tu peux visiter la ${HLi[o[2]][2].toLowerCase()} de ${o[0]}.`, opts: ['🚪 Entrer', 'Non merci'], cb: k => { if (k === 0) enterHouse(i); } }); }
  function work() { if (VS && VS.me.next > Date.now() && !(me.job === 'casseur' && false)) { const m = Math.ceil((VS.me.next - Date.now()) / 60e3); return showDlg({ who: '⏳ Pause', text: `Ton prochain service est dans ${m} min. Profite de la ville en attendant !` }); } talkN = null; api.send({ t: 'mg', g: 'ville', a: 'work' }); }
  function talk(n) { if (n.key) { talkN = n.n; api.send({ t: 'mg', g: 'ville', a: 'talk', n: n.n }); } else showDlg({ who: n.name, text: n.line }); n.pause = performance.now() + 6000; }
  // ================================================================ dialogues, tableau des métiers, carte
  function showDlg(d) { dlg = d; const el = $('#vDlg'); const tN = talkN; talkN = null;
    el.innerHTML = `<h4>${esc(d.who)}</h4><div class="t">${md(d.text)}</div>${d.opts ? `<div class="o">${d.opts.map((o, i) => `<button data-o="${i}"><b>${i + 1}</b>${esc(o)}</button>`).join('')}</div>` : `<div class="x">${TOUCH ? 'Touche pour fermer' : 'E ou Échap pour fermer'}</div>`}`;
    el.style.display = 'block'; el.querySelectorAll('[data-o]').forEach(b => b.onclick = e => { e.stopPropagation(); answer(+b.dataset.o, tN); });
    el.onclick = () => { if (!d.opts) hideDlg(); }; dlg.tN = tN; }
  function answer(o, tN) { if (!dlg || !dlg.opts || !(o >= 0 && o < dlg.opts.length)) return; if (dlg.cb) { const cb = dlg.cb; dlg = null; $('#vDlg').style.display = 'none'; return cb(o); } const t = tN !== undefined ? tN : dlg.tN; if (t) api.send({ t: 'mg', g: 'ville', a: 'talk', n: t, o }); else api.send({ t: 'mg', g: 'ville', a: 'ans', o }); dlg = null; $('#vDlg').style.display = 'none'; }
  let pendingLook = false; function hideDlg() { dlg = null; $('#vDlg').style.display = 'none'; if (pendingLook && !board) { pendingLook = false; openPanel('look'); } }
  let panelKind = 'jobs';
  function openPanel(k) { panelKind = k; board = true; confirmSell = false; renderBoard(); $('#vBoard').style.display = 'block'; }
  function openBoard() { openPanel('jobs'); }
  function renderShop(el) { const M = VS.me, b = (sel, f) => el.querySelectorAll(sel).forEach(e => e.onclick = () => f(e.dataset)); const close = '<div style="margin-top:12px"><button class="vb" id="vbClose">Fermer</button></div>';
    if (panelKind === 'mode') { el.innerHTML = `<h3>👕 Mode Caraïbes</h3><div class="vm">Ta tenue se voit par tous les joueurs en ville. Une fois acheté, un vêtement est à toi pour toujours : tu peux le remettre gratuitement.</div>` +
        Object.entries(WEAR).map(([sl, L]) => `<h4 style="margin:12px 0 4px">${WSLOT[sl]}</h4><div class="vjbs">${L.map((it, i) => { const own = M.own.includes(sl + ':' + i), on = M.wear[sl] === i; return `<button class="vjb ${on ? 'mine' : ''}" data-sl="${sl}" data-i="${i}"><b>${esc(it[0])}</b>${on ? '✅ porté' : own ? 'à toi · porter' : it[2] + ' 🪙'}</button>`; }).join('')}${M.wear[sl] !== undefined ? `<button class="vjb" data-sl="${sl}" data-off="1"><b>Retirer</b>gratuit</button>` : ''}</div>`).join('') + close;
      b('[data-sl]', d => { if (d.off) return api.send({ t: 'mg', g: 'ville', a: 'wear', slot: d.sl, i: null }); const own = M.own.includes(d.sl + ':' + d.i); api.send({ t: 'mg', g: 'ville', a: own ? 'wear' : 'buyWear', slot: d.sl, i: +d.i }); }); }
    if (panelKind === 'agence') { const mineH = M.house !== null && M.house !== undefined ? HOUSES[M.house] : null; const free = HOUSES.map((h, i) => [h, i]).filter(([h, i]) => !VS.houses[i] && !lotBlock(h));
      const HL = mineH && mineH.beach ? VS.prices.hlb : mineH && mineH.lagoon ? (VS.prices.hll || VS.prices.hlb) : VS.prices.hl, lv = M.hl, nx = HL[lv + 1];
      el.innerHTML = `<h3>🏠 Agence immobilière</h3>${mineH ? `<div>Chez toi : <b>${HL[lv][1]} ${esc(HL[lv][2])}</b> · ${esc(mineH.addr)}</div><div style="display:flex;gap:3px;margin:8px 0;flex-wrap:wrap">${HL.map((L, q) => `<span title="${esc(L[2])}" style="font-size:20px;opacity:${q <= lv ? 1 : .3}">${L[1]}</span>`).join('')}</div>${nx ? `<button class="vb pri" id="vbBuild">🏗️ Construire : ${nx[1]} ${esc(nx[2])} (${nx[3]} 🪙)</button>` : '<div>👑 Niveau maximum !</div>'}<div class="vm" style="margin:10px 0 6px">Repeindre les murs (150 🪙) :</div><div style="display:flex;gap:6px;flex-wrap:wrap">${HCOL.map((c, i) => `<button class="vb" data-c="${i}" style="background:${c};width:38px;height:34px"></button>`).join('')}</div><div style="margin-top:8px"><button class="vb" id="vbSell">${confirmSell ? 'Sûr ? Clique encore pour revendre' : 'Revendre (moitié prix)'}</button></div>` : '<div class="vm">Tu n\'as pas encore de terrain. Les terrains à bâtir ont un panneau rouge « TERRAIN À VENDRE » : va devant et appuie sur E. Ensuite tu construis : ' + esc(HL.slice(1).map(L => L[1] + ' ' + L[2]).join(' → ')) + '</div>'}
        <h4 style="margin:12px 0 4px">Terrains à vendre (${free.length})</h4><div class="vjbs">${free.map(([h, i]) => `<button class="vjb" data-h="${i}"><b>${esc(h.addr)}</b>${housePrice(h)} 🪙<div class="vm">📍 voir sur la carte</div></button>`).join('')}</div>${VS.city ? `<div class="vm" style="margin-top:8px">🏖️ Plage : ${VS.city.beachN}/${VS.city.beachMax} · 🏠 Boulevard du Lagon : ${VS.city.premN}/${VS.city.premMax} · 🟫 Rue des Flamboyants : libre${VS.me.house == null ? '' : ' · tu as déjà ton terrain'}</div>` : ''}` + close;
      b('[data-c]', d => api.send({ t: 'mg', g: 'ville', a: 'paint', c: +d.c })); { const bb = el.querySelector('#vbBuild'); if (bb) bb.onclick = () => api.send({ t: 'mg', g: 'ville', a: 'build' }); } b('[data-h]', d => { target = HOUSES[+d.h]; closeBoard(); toast('📍 La maison est marquée en jaune sur ta carte'); });
      const sb = el.querySelector('#vbSell'); if (sb) sb.onclick = () => { if (confirmSell) { api.send({ t: 'mg', g: 'ville', a: 'sellHouse' }); confirmSell = false; } else { confirmSell = true; sb.textContent = 'Sûr ? Clique encore pour revendre'; } }; }
    if (panelKind === 'veh') { return renderShowroom(el); }
    if (panelKind === 'veh_old') { el.innerHTML = `<h3>🛵 Auto Caraïbes</h3><div class="vm">Une fois acheté, monte dessus n'importe où en ville avec <b>F</b> (ou 🛵 sur téléphone). Ta voiture du garage Discolife est aussi disponible ici${M.hasCar ? '' : ' (gare d\'abord une voiture dans le garage Discolife)'}. Le scooter, la moto et la voiture roulent à l'essence (station au nord).</div>
        <div class="vjbs">${VS.prices.veh.map(([k, e, n, pr]) => `<button class="vjb ${M.veh.includes(k) ? 'mine' : ''}" data-v="${k}"><div class="e">${e}</div><b>${esc(n)}</b>${M.veh.includes(k) ? '✅ à toi' : pr + ' 🪙'}</button>`).join('')}<button class="vjb ${M.hasCar ? 'mine' : 'full'}"><div class="e">🚗</div><b>Ta voiture Discolife</b>${M.hasCar ? '✅ dispo' : 'au garage'}</button></div>` + close;
      b('[data-v]', d => { if (!M.veh.includes(d.v)) api.send({ t: 'mg', g: 'ville', a: 'buyVeh', k: d.v }); }); }
    if (panelKind === 'maire') { const Mr = VS.mairie || {}, D = Mr.defs; if (!D) { el.innerHTML = '<h3>🏛️ Bureau du maire</h3><div class="vm">Seul le maire a accès au bureau.</div>' + close; }
      else { const rk = Mr.rank, nx = D.ranks[rk + 1], now2 = Date.now(), lock = r => r > rk ? ` · 🔒 ${D.ranks[r][1]}` : '';
        const row = (cat, k, e, n, cost, r, done, extra = '') => `<button class="vjb ${done ? 'mine' : ''} ${r > rk ? 'full' : ''}" data-cat="${cat}" data-k="${k}"><div class="e">${e}</div><b>${esc(n)}</b>${done ? '✅ fait' : cost + ' ⭐'}${lock(r)}${D.lv && D.lv[k] > CL ? ` · 🔒 niveau ${D.lv[k]} de la ville` : ''}${extra}</button>`;
        el.innerHTML = `<h3>🏛️ Bureau du maire</h3><div class="vm">Plus tu joues (services de maire, temps en ville), plus tu gagnes d'influence ⭐ et plus ton rang monte. Si tu ne joues plus, ton influence baisse chaque jour. La plage et les décors restent après ton mandat.</div>
          <div style="margin:10px 0;padding:10px;border-radius:12px;background:#ffffff10"><b>${D.ranks[rk][1]}</b> · <b>${Mr.inf} ⭐</b> à dépenser<div style="height:8px;background:#ffffff1a;border-radius:6px;margin:6px 0;overflow:hidden"><i style="display:block;height:100%;width:${nx ? Math.min(100, Mr.earned / nx[0] * 100) : 100}%;background:linear-gradient(90deg,#ffd84a,#ff8a3d)"></i></div><div class="vm">${nx ? `${Mr.earned} / ${nx[0]} ⭐ gagnées pour devenir ${nx[1]}` : 'Rang maximum atteint !'}</div></div>
          <h4 style="margin:10px 0 4px">🏖️ La plage</h4><div class="vjbs">${D.beach.map(([k, e, n, c, r]) => row('beach', k, e, n, c, r, Mr.beach.includes(k))).join('')}</div>
          <h4 style="margin:10px 0 4px">🎉 Événements (toute la ville)</h4><div class="vjbs">${D.events.map(([k, e, n, c, r, du]) => row('event', k, e, n, c, r, false, (du ? `<div class="vm">⏱️ ${du} min</div>` : '') + ((Mr.cd || {})[k] > now2 ? `<div class="vm">⏳ ${Math.ceil((Mr.cd[k] - now2) / 60e3)} min</div>` : Mr.ev && Mr.ev.k === k ? '<div class="vm">▶️ en cours</div>' : ''))).join('')}</div>
          <h4 style="margin:10px 0 4px">⚖️ Budget de la ville</h4><div class="vm">Impôt chantier : une part des salaires devient des points de niveau de la ville (elle grandit plus vite). Salaires en plus : coûte de l'influence, dure 24 h.</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">Impôt : ${[0, 5, 10].map(t => `<button class="vb ${Mr.tax === t ? 'pri' : ''}" data-tax="${t}">${t} %</button>`).join('')}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">Salaires : ${[0, 5, 10].map(t => `<button class="vb ${Mr.sal === t ? 'pri' : ''}" data-sal="${t}">+${t} %${D.sal[t] ? ` (${D.sal[t]} ⭐)` : ''}</button>`).join('')}${rk < 1 ? ' <span class="vm">🔒 ' + D.ranks[1][1] + '</span>' : ''}</div>
          <h4 style="margin:10px 0 4px">📢 Gouverner la ville</h4><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><input id="vDecTxt" maxlength="140" placeholder="Ton annonce aux habitants…" style="flex:1 1 220px;padding:8px 10px;border-radius:10px;border:1px solid #ffffff33;background:#0e1224;color:#fff"><button class="vb pri" id="vDec">📢 Annoncer (5 ⭐)${(Mr.decT || 0) > now2 ? ` · ⏳ ${Math.ceil((Mr.decT - now2) / 60e3)} min` : ''}</button></div>
          <div class="vjbs" style="margin-top:6px"><button class="vjb ${rk < 1 ? 'full' : ''}" data-cat="prime" data-k="prime"><div class="e">💰</div><b>Prime de la ville</b>+15 🪙 à chaque habitant en ville, payé par la ville · 50 ⭐${lock(1)}${(Mr.primeT || 0) > now2 ? `<div class="vm">⏳ ${Math.ceil((Mr.primeT - now2) / 60e3)} min</div>` : ''}</button><button class="vjb ${rk < 1 ? 'full' : ''}" data-cat="boost" data-k="boost"><div class="e">🏗️</div><b>Grand chantier</b>30 min : les activités font grandir la ville ×2 · 60 ⭐${lock(1)}${Mr.boost > now2 ? '<div class="vm">▶️ en cours</div>' : (Mr.boostCd || 0) > now2 ? `<div class="vm">⏳ ${Math.ceil((Mr.boostCd - now2) / 60e3)} min</div>` : ''}</button></div>
          ${D.themes ? `<h4 style="margin:10px 0 4px">🎨 Thème de la ville (24 h, payé en influence)</h4><div class="vjbs">${D.themes.map(([k, e, n, c, r]) => row('theme', k, e, n, c, r, !!(Mr.theme && Mr.theme.k === k))).join('')}</div>` : ''}
          <h4 style="margin:10px 0 4px">🌺 Décors de la ville</h4><div class="vjbs">${D.decor.map(([k, e, n, c, r]) => row('decor', k, e, n, c, r, Mr.decor.includes(k))).join('')}</div>` + close;
        b('[data-cat]', d => api.send({ t: 'mg', g: 'ville', a: 'mPower', cat: d.cat, k: d.k }));
        { const db = el.querySelector('#vDec'); if (db) db.onclick = () => { const v = el.querySelector('#vDecTxt').value.trim(); if (v.length < 3) return toast('Écris ton annonce'); api.send({ t: 'mg', g: 'ville', a: 'mPower', cat: 'decree', text: v }); }; }
        b('[data-tax]', d => api.send({ t: 'mg', g: 'ville', a: 'mPower', cat: 'policy', tax: +d.tax, sal: Mr.sal }));
        b('[data-sal]', d => api.send({ t: 'mg', g: 'ville', a: 'mPower', cat: 'policy', tax: Mr.tax, sal: +d.sal })); } }
    if (panelKind === 'proj') { const C = VS.city, L = C.list, cur = L[C.n - 1], nx = L[C.n];
      el.innerHTML = `<h3>🏗️ La ville grandit</h3>${cityBar(true)}
        <div class="vm" style="margin-top:8px">Tout le monde fait grandir l'île : <b>1 🪙 donnée = 1 point</b> jusqu'à 1000 🪙 par jour (puis 1 point pour 4 🪙, 3000 🪙 max par jour). La ville gagne au plus un niveau toutes les 20 h. Les services, livraisons, tours de circuit, la montée au volcan et les fêtes rapportent aussi des points (jusqu'à ${C.cap} par jour et par joueur : ${C.today}/${C.cap} aujourd'hui). Ce que le maire dépense en influence compte aussi.</div>
        ${nx ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">${[10, 50, 100, 500, 1000].map(n => `<button class="vb pri" data-d="${n}">🎁 ${n} 🪙</button>`).join('')}</div>` : ''}
        <div class="vm" style="margin-top:8px">${C.top.length ? '❤️ Ceux qui ont le plus aidé : ' + C.top.map(t => esc(t[0]) + ' (' + t[1] + ')').join(', ') : 'Sois le premier à aider la ville !'}${C.mine ? ` · toi : ${C.mine}` : ''}</div>
        <h4 style="margin:12px 0 4px">Les niveaux</h4>${L.map(([need, e, n, d], i) => `<div style="margin:4px 0;padding:8px 10px;border-radius:10px;background:${i + 1 === C.n ? '#3bd16f22' : '#ffffff0d'};opacity:${i + 1 > C.n + 1 ? .6 : 1}"><b>${i + 1 <= C.n ? '✅' : '🔒'} ${e} Niveau ${i + 1} : ${esc(n)}</b>${i ? ` <span class="vm">(${need} points)</span>` : ''}<div class="vm">${esc(d)}</div></div>`).join('')}
        <div style="margin-top:12px"><button class="vb" id="vbBack">← Métiers</button> <button class="vb" id="vbClose">Fermer</button></div>`;
      b('[data-d]', d => api.send({ t: 'mg', g: 'ville', a: 'donate', n: +d.d })); const bk = el.querySelector('#vbBack'); if (bk) bk.onclick = () => openPanel('jobs'); }
    const c = el.querySelector('#vbClose'); if (c) c.onclick = closeBoard; }
  let target = null, confirmSell = false;
  // ---- salle d'exposition : aperçu 3D qui tourne, couleurs, achat
  let SR = null, srSel = 'citadine', srCol = 0;
  function srEnsure() { if (SR) return SR; const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.setSize(360, 210); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight('#ffffff', '#667788', 1.3)); const dl = new THREE.DirectionalLight('#fff3dc', 2.2); dl.position.set(4, 6, 5); sc.add(dl);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, .12, 40), new THREE.MeshLambertMaterial({ color: '#2a2f45' })); floor.position.y = -.06; sc.add(floor);
    const cam = new THREE.PerspectiveCamera(32, 360 / 210, .1, 50); cam.position.set(5.2, 3, 6.4); cam.lookAt(0, .7, 0); SR = { r, sc, cam, obj: null, key: '', loop: false }; return SR; }
  function srShow(k, col) { const S = srEnsure(); const key = k + col; if (S.key === key) return; S.key = key; if (S.obj) S.sc.remove(S.obj); S.obj = vehMesh(k, col); if (VSPEC[k].r < 1) S.obj.scale.setScalar(2); S.sc.add(S.obj); }
  function srLoop() { if (!SR || !open || !board || panelKind !== 'veh') { if (SR) SR.loop = false; return; } if (SR.obj) SR.obj.rotation.y += .012; SR.r.render(SR.sc, SR.cam); requestAnimationFrame(srLoop); }
  function srStart() { if (SR && !SR.loop) { SR.loop = true; srLoop(); } }
  function renderShowroom(el) { const M = VS.me, L = VS.prices.veh, it = L.find(v => v[0] === srSel) || L[0], own = M.veh.includes(it[0]); if (own && M.vc[it[0]] !== undefined && srCol === -1) srCol = M.vc[it[0]]; const col = VCOL[Math.max(0, srCol)]; const S = VSPEC[it[0]]; const vLk = k => ((VS.city && VS.city.unlock.veh) || {})[k] || 1, lkIt = vLk(it[0]);
    el.innerHTML = `<h3>🚗 Auto Caraïbes · salle d'exposition</h3><div style="display:flex;gap:12px;flex-wrap:wrap"><div style="flex:1 1 300px"><div id="srCv" style="border-radius:14px;overflow:hidden;background:radial-gradient(#3a4060,#141826)"></div>
      <div style="margin:8px 0 4px"><b>${it[1]} ${esc(it[2])}</b> · ${own ? '✅ à toi' : `<b>${it[3]} 🪙</b>`}</div><div class="vm">Vitesse max ${Math.round(S.max * 3.6)} km/h · ${S.fuel ? 'essence' : 'électrique (gratuit)'} · ${['sportive', 'supercar'].includes(it[0]) ? '2 places' : S.r > 1 ? '4 places' : '1 place'}${S.r > 1 ? ' · drift au frein à main (Espace)' : ''}</div>
      <div style="display:flex;gap:5px;flex-wrap:wrap;margin:8px 0">${VCOL.map((c, i) => `<button class="vb" data-col="${i}" style="background:${c};width:30px;height:30px;padding:0;${i === Math.max(0, srCol) ? 'outline:3px solid #ffd84a' : ''}"></button>`).join('')}</div>
      <div style="display:flex;gap:6px">${own ? `<button class="vb pri" id="srCol">🎨 Garder cette couleur</button><button class="vb" id="srRide">Monter dedans</button>` : (lkIt > CL ? `<button class="vb" disabled>🔒 Niveau ${lkIt} de la ville (${esc(cityName(lkIt))})</button>` : `<button class="vb pri" id="srBuy">Acheter (${it[3]} 🪙)</button>`)}</div></div>
      <div style="flex:1 1 220px"><div class="vjbs" style="grid-template-columns:repeat(auto-fill,minmax(100px,1fr))">${L.map(v => `<button class="vjb ${v[0] === it[0] ? 'mine' : ''}" data-sr="${v[0]}"><div class="e">${v[1]}</div><b>${esc(v[2])}</b>${M.veh.includes(v[0]) ? '✅ à toi' : vLk(v[0]) > CL ? '🔒 niv. ' + vLk(v[0]) : v[3] + ' 🪙'}</button>`).join('')}</div>
      <div class="vm" style="margin-top:6px">${M.hasCar ? '⭐ VIP : ta voiture du garage Discolife est aussi dispo (touche F).' : M.garageCar ? '⭐ Ta voiture du garage Discolife ne roule en ville que pour les VIP.' : ''}</div></div></div><div style="margin-top:12px"><button class="vb" id="vbClose">Fermer</button></div>`;
    el.querySelector('#srCv').appendChild(srEnsure().r.domElement); srShow(it[0], col); srStart();
    el.querySelectorAll('[data-sr]').forEach(e => e.onclick = () => { srSel = e.dataset.sr; srCol = VS.me.vc[srSel] ?? 0; renderBoard(); });
    el.querySelectorAll('[data-col]').forEach(e => e.onclick = () => { srCol = +e.dataset.col; renderBoard(); });
    const b = (id, f) => { const x = el.querySelector('#' + id); if (x) x.onclick = f; };
    b('srBuy', () => api.send({ t: 'mg', g: 'ville', a: 'buyVeh', k: it[0], c: Math.max(0, srCol) }));
    b('srCol', () => { api.send({ t: 'mg', g: 'ville', a: 'vcolor', k: it[0], c: Math.max(0, srCol) }); toast('🎨 Couleur enregistrée'); }); b('srRide', () => { closeBoard(); if (ride) toggleRide(); mount(it[0]); });
    b('vbClose', closeBoard); }
  // ---- réglages : graphismes et son
  let fpsAvg = 60, fpsT = 0, lowSince = 0;
  function applyQuality() { renderer.setPixelRatio(LOW ? 1 : Math.min(window.devicePixelRatio || 1, PC ? 2 : 1.6)); renderer.shadowMap.enabled = !LOW; sun.castShadow = !LOW; GRASS.forEach(g => g.visible = !LOW); scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.needsUpdate = true); }); resize(); }
  function renderSettings(el) { el.innerHTML = `<h3>⚙️ Réglages</h3><div class="vm">Images par seconde en ce moment : <b>${Math.round(fpsAvg)}</b> ${fpsAvg < 25 ? '(ça rame : essaie « Bas »)' : '(fluide)'}</div>
      <h4 style="margin:12px 0 4px">Graphismes</h4><div style="display:flex;gap:6px">${[['auto', '🤖 Auto'], ['haut', '✨ Haut'], ['bas', '⚡ Bas']].map(([k, n]) => `<button class="vb ${QUAL === k ? 'pri' : ''}" data-q="${k}">${n}</button>`).join('')}</div>
      <div class="vm" style="margin-top:6px">« Bas » coupe les ombres et l'herbe et baisse la résolution : beaucoup plus fluide sur téléphone.</div>
      <h4 style="margin:12px 0 4px">Son</h4><button class="vb" id="setSnd">${AUD.mute ? '🔇 Son coupé' : '🔊 Son activé'}</button><div style="margin-top:12px"><button class="vb" id="vbClose">Fermer</button></div>`;
    el.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { QUAL = b.dataset.q; try { localStorage.setItem('v3dQ', QUAL); } catch { } LOW = QUAL === 'bas' || (QUAL === 'auto' && LOWDEV); applyQuality(); renderBoard(); });
    el.querySelector('#setSnd').onclick = () => { $('#vSndB').click(); renderBoard(); }; el.querySelector('#vbClose').onclick = closeBoard; }
  // ---- créateur de personnage
  let lookDraft = null;
  function renderLook(el) { const L = lookDraft || (lookDraft = { ...(VS.me.look || { skin: (hashStr(api.me()) % 8), hair: 'court', hc: 0, beard: '', pants: 0, shoes: 0 }) });
    const sw = (k, list) => `<div style="display:flex;gap:5px;flex-wrap:wrap;margin:4px 0 10px">${list.map((c, i) => `<button class="vb" data-lk="${k}" data-v="${i}" style="background:${c};width:32px;height:32px;padding:0;${L[k] === i ? 'outline:3px solid #ffd84a' : ''}"></button>`).join('')}</div>`;
    const ch = (k, list) => `<div style="display:flex;gap:5px;flex-wrap:wrap;margin:4px 0 10px">${list.map(([v, n]) => `<button class="vb ${L[k] === v ? 'pri' : ''}" data-lk="${k}" data-s="${v}">${n}</button>`).join('')}</div>`;
    el.innerHTML = `<h3>🧍 Mon personnage</h3><div class="vm">Gratuit, modifiable quand tu veux (bouton 🧍 en haut). Tes vêtements s'achètent chez Mode Caraïbes.</div>
      <h4 style="margin:10px 0 0">Peau</h4>${sw('skin', LOOKP.skin)}<h4 style="margin:0">Coiffure</h4>${ch('hair', LOOKP.hair)}<h4 style="margin:0">Couleur des cheveux</h4>${sw('hc', LOOKP.hc)}
      <h4 style="margin:0">Barbe</h4>${ch('beard', LOOKP.beard)}<h4 style="margin:0">Pantalon</h4>${sw('pants', LOOKP.pants)}<h4 style="margin:0">Chaussures</h4>${sw('shoes', LOOKP.shoes)}
      <div style="display:flex;gap:6px"><button class="vb pri" id="lkOk">✅ Valider</button><button class="vb" id="vbClose">Annuler</button></div>`;
    el.querySelectorAll('[data-lk]').forEach(e => e.onclick = () => { L[e.dataset.lk] = e.dataset.s !== undefined ? e.dataset.s : +e.dataset.v; previewLook(); renderBoard(); });
    el.querySelector('#lkOk').onclick = () => { api.send({ t: 'mg', g: 'ville', a: 'look', look: L }); lookDraft = null; closeBoard(); toast('🧍 Nouveau look enregistré !'); };
    el.querySelector('#vbClose').onclick = () => { lookDraft = null; closeBoard(); const vis = me.g ? me.g.visible : true; makeMe(); if (me.g) me.g.visible = vis; }; }
  function previewLook() { const vis = me.g ? me.g.visible : true; makeMe(lookDraft); me.g.visible = vis; }
  function closeBoard() { board = false; confirmSell = false; $('#vBoard').style.display = 'none'; if (SR) SR.loop = false; }
  const jobLv = k => ((VS && VS.city && VS.city.unlock.job) || {})[k] || 1;
  const cityName = n => { const L = VS && VS.city && VS.city.list[n - 1]; return L ? `${L[1]} ${L[2]}` : ''; };
  function cityBar(big) { const C = VS && VS.city; if (!C) return ''; const cur = C.list[C.n - 1], nx = C.list[C.n], pc = nx ? Math.max(0, Math.min(100, (C.pts - cur[0]) / (nx[0] - cur[0]) * 100)) : 100;
    const AG = (C.ages || []).filter(a => C.n >= a[0]).pop(); return `<div style="margin-top:10px;padding:10px;border-radius:12px;background:#ffffff10">${AG ? `<div class="vm">${AG[1]} <b>${esc(AG[2])}</b> · ${esc(AG[3])}</div>` : ''}<b>${cur[1]} Ville niveau ${C.n} : ${esc(cur[2])}</b><div style="height:${big ? 12 : 8}px;background:#ffffff1a;border-radius:6px;margin:6px 0;overflow:hidden"><i style="display:block;height:100%;width:${pc}%;background:linear-gradient(90deg,#3bd16f,#ffd84a)"></i></div><div class="vm">${nx ? `${C.pts} / ${nx[0]} points → niveau ${C.n + 1} : ${nx[1]} ${esc(nx[2])}${C.pts >= nx[0] && C.nextAt > Date.now() ? `<br>⏳ Points atteints ! Le niveau ${C.n + 1} arrive dans ${Math.ceil((C.nextAt - Date.now()) / 3600e3)} h (un niveau au plus toutes les 20 h)` : ''}${big ? `<br>${esc(nx[3])}` : ''}` : '👑 Niveau maximum !'}</div></div>`; }
  /* 📣 le fil de l'île : même données à tous les âges, seul l'habillage change (crieur 1-2, Gazette 3-4, téléphone 5+) */
  let feedSeen = 0, feedPub = false;
  function feedSkin() { const n = (VS && VS.city && VS.city.n) || 1; return n >= 5 ? { k: 'tel', ic: '📱', n: '📱 Le fil', sub: 'Le réseau de l\'île, sur ton téléphone', css: 'background:linear-gradient(180deg,#0f1428,#1b2142);border:3px solid #4fe3ff;border-radius:28px', post: 'background:#ffffff12;border-radius:14px', fg: '#eef3ff', btn: '' }
    : n >= 3 ? { k: 'gaz', ic: '📰', n: '📰 La Gazette de l\'île', sub: 'Le journal de la ville, affiché au kiosque et à la mairie', css: 'background:linear-gradient(180deg,#f1e8d4,#e0d2b3);border:2px solid #5c4a2c;border-radius:6px;font-family:Georgia,serif', post: 'background:#ffffff66;border-bottom:1px solid #5c4a2c55;border-radius:2px', fg: '#2a2115', btn: 'background:#fffaf0;color:#2a2115;border-color:#5c4a2c88' }
    : { k: 'cri', ic: '📢', n: '📢 Le crieur du marché', sub: 'Les nouvelles criées sur la place du village', css: 'background:linear-gradient(180deg,#ead5a4,#d6b679);border:3px dashed #7d5126;border-radius:14px', post: 'background:#fff6dd88;border-radius:10px', fg: '#3a2410', btn: 'background:#fff3d6;color:#3a2410;border-color:#7d512688' }; }
  function feedAgo(t) { const m = Math.floor((Date.now() - t) / 60e3); return m < 1 ? 'à l\'instant' : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.floor(m / 60)} h` : `il y a ${Math.floor(m / 1440)} j`; }
  function renderFeed(el) { const S = feedSkin(), F = VS.feed || [], M = VS.me.feed || { fame: 0, posts: 0, reacts: 0, lines: [], emo: [] }; if (F[0]) feedSeen = Math.max(feedSeen, F[0].id); const dot = $('#vFeedDot'); if (dot) dot.style.display = 'none';
    const bs = S.btn ? ` style="${S.btn}"` : '';
    el.innerHTML = `<div id="vFeedP" data-skin="${S.k}" style="${S.css};color:${S.fg};padding:14px;margin:-16px;min-height:100%"><h3 style="color:${S.fg}">${S.n}</h3><div style="font-size:12px;opacity:.8">${S.sub} · 📣 ta notoriété : <b>${M.fame}</b> · réactions restantes : ${M.reacts}/30</div>
      <div style="margin:8px 0"><button class="vb pri" id="vfPub" ${M.posts > 0 ? '' : 'disabled'}>✍️ Publier (${M.posts}/3 aujourd'hui)</button></div>
      ${feedPub && M.posts > 0 ? `<div style="display:flex;flex-direction:column;gap:4px;margin-bottom:8px">${M.lines.map(l => `<button class="vb" style="text-align:left;${S.btn}" data-fl="${l[0]}">${l[1]} ${esc(l[2])}</button>`).join('')}</div>` : ''}
      ${F.length ? F.map(x => `<div style="${S.post};padding:8px 10px;margin:6px 0"><div><span style="font-size:18px">${esc(x.e)}</span> ${x.by ? `<b>${esc(x.by)}</b> : ` : ''}${esc(x.txt)}</div><div style="display:flex;gap:5px;margin-top:5px;align-items:center;flex-wrap:wrap;font-size:12px"><span style="margin-right:auto;opacity:.75">${feedAgo(x.t)}${x.own ? ' · ton post' : ''}${x.mine ? ' · ✓ réagi' : ''}</span>${M.emo.map(e => `<button class="vb" style="padding:3px 8px;font-size:13px;${S.btn}" ${x.own || x.mine ? 'disabled' : ''} data-fr="${x.id}" data-e="${e}">${e} ${(x.r || {})[e] || ''}</button>`).join('')}</div></div>`).join('') : '<div style="opacity:.7">Rien de neuf pour l\'instant…</div>'}
      <div style="font-size:11px;opacity:.7;margin-top:6px">Une réaction par post, pas sur tes propres posts, 30 par jour. Chaque réaction reçue = +1 notoriété (visible dans ton /profil).</div>
      <div style="margin-top:10px"><button class="vb"${bs} id="vbClose">Fermer</button></div></div>`;
    el.querySelector('#vbClose').onclick = closeBoard; el.querySelector('#vfPub').onclick = () => { feedPub = !feedPub; renderFeed(el); };
    el.querySelectorAll('[data-fl]').forEach(b => b.onclick = () => { feedPub = false; api.send({ t: 'mg', g: 'ville', a: 'post', i: +b.dataset.fl }); });
    el.querySelectorAll('[data-fr]').forEach(b => b.onclick = () => api.send({ t: 'mg', g: 'ville', a: 'react', id: +b.dataset.fr, e: b.dataset.e })); }
  function renderBoard() { const el = $('#vBoard'); if (!VS) { el.innerHTML = '<h3>📋 Tableau des métiers</h3><div class="vm">Chargement…</div>'; return; } if (panelKind === 'look') return renderLook(el); if (panelKind === 'set') return renderSettings(el); if (panelKind === 'feed') return renderFeed(el); if (panelKind !== 'jobs') return renderShop(el);
    const M = VS.me, J = Object.fromEntries(VS.jobs.map(j => [j.k, j])), hon = VS.bonus && J[VS.bonus];
    el.innerHTML = `<h3>📋 Tableau des métiers · Mairie</h3><div class="vm">${M.job ? `Tu es <b>${J[M.job].e} ${esc(J[M.job].n)}</b>.` : 'Tu es sans emploi : choisis un métier (ou fais des petits boulots au panneau du marché).'} Places limitées ; une place se libère après 3 jours sans travailler. ${VS.mairie && VS.mairie.mayor ? `🏛️ Maire : <b>${esc(VS.mairie.mayor)}</b>${VS.mairie.sal ? ` · salaires +${VS.mairie.sal} %` : ''}${VS.mairie.tax ? ` · impôt chantier ${VS.mairie.tax} %` : ''}.` : ''} ${hon ? `⭐ Aujourd'hui, <b>${hon.e} ${esc(hon.n)}</b> est à l'honneur (paie ×1,5).` : ''}</div>
      ${M.job === 'maire' ? `<div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap"><button class="vb pri" id="vbWork">💼 Service du maire</button><button class="vb pri" id="vbMairie">🏛️ Bureau du maire</button>${M.canBonus ? `<select id="vbSel" class="vb">${VS.jobs.filter(j => j.k !== 'maire' && j.k !== 'casseur').map(j => `<option value="${j.k}">${j.e} ${esc(j.n)}</option>`).join('')}</select><button class="vb" id="vbBonus">⭐ Mettre à l'honneur</button>` : ''}</div>` : ''}
      ${cityBar()}<div class="vjbs">${VS.jobs.map(j => { const lk = jobLv(j.k); return lk > CL ? `<button class="vjb full" data-lk="${lk}"><div class="e">🔒</div><b>${esc(j.n)}</b>Niveau ${lk} de la ville<div class="vm">${esc(cityName(lk))}</div></button>` : `<button class="vjb ${M.job === j.k ? 'mine' : ''} ${j.names.length >= j.places && M.job !== j.k ? 'full' : ''} ${VS.bonus === j.k ? 'hon' : ''}" data-j="${j.k}"><div class="e">${j.e}</div><b>${esc(j.n)}</b>${j.names.length}/${j.places} · ${j.pay ? j.pay + ' 🪙' : 'butin ?'}<div class="vm">${esc(j.names.join(', ') || 'libre')}</div><div class="vm">📍 ${j.k === 'casseur' ? 'portes arrière' : esc(spotLbl(JOBSPOT[j.k]))}</div></button>`; }).join('')}</div>
      <div style="display:flex;gap:6px;margin-top:12px">${M.job ? '<button class="vb" id="vbQuit">Démissionner</button>' : ''}<button class="vb pri" id="vbProj">🏗️ Faire grandir la ville</button><button class="vb" id="vbClose">Fermer</button></div>`;
    const b = (id, f) => { const e = el.querySelector('#' + id); if (e) e.onclick = f; };
    b('vbClose', closeBoard); b('vbProj', () => openPanel('proj')); b('vbMairie', () => openPanel('maire')); b('vbQuit', () => { api.send({ t: 'mg', g: 'ville', a: 'quit' }); }); b('vbWork', () => { closeBoard(); work(); }); b('vbBonus', () => api.send({ t: 'mg', g: 'ville', a: 'bonus', job: el.querySelector('#vbSel').value }));
    el.querySelectorAll('[data-lk]').forEach(e => e.onclick = () => toast(`🔒 Ce métier arrive au niveau ${e.dataset.lk} de la ville`));
    el.querySelectorAll('[data-j]').forEach(e => e.onclick = () => { const k = e.dataset.j; if (M.job === k) return; const j = J[k]; if (j.names.length >= j.places) return toast('Plus de place pour ce métier'); api.send({ t: 'mg', g: 'ville', a: 'take', job: k }); toast(`${j.e} Tu deviens ${j.n.toLowerCase()} !`); });
  }
  // carte (image pré-dessinée)
  const OX = 500, OZ = 440, MSZ = 880; // la carte couvre x -500..380 et z -440..440 (l'île longue au milieu)
  const MAPC = document.createElement('canvas'); MAPC.width = MAPC.height = 1024; function drawMapC() { const g = MAPC.getContext('2d'); const s = 1024 / MSZ; g.fillStyle = '#2aa7cc'; g.fillRect(0, 0, 1024, 1024); const poly = (P, c) => { g.fillStyle = c; g.beginPath(); P.forEach(([x, z], i) => i ? g.lineTo((x + OX) * s, (z + OZ) * s) : g.moveTo((x + OX) * s, (z + OZ) * s)); g.closePath(); g.fill(); };
    for (const P of Object.values(ISLANDS)) poly(P, '#e9d49b'); for (const P of Object.values(GRASSP)) poly(P, '#86cf7e'); g.lineJoin = 'round'; g.strokeStyle = CL >= 5 ? '#e9edf4' : CL >= 3 ? '#c9c3b8' : '#d8bf94'; for (const C of CURVES) { g.lineWidth = C.w * s; g.beginPath(); C.pts.forEach(([x, z], i) => i ? g.lineTo((x + OX) * s, (z + OZ) * s) : g.moveTo((x + OX) * s, (z + OZ) * s)); if (C.closed) g.closePath(); g.stroke(); } for (const [a, b, c, d] of BRIDGES) { g.fillStyle = '#c9ccd4'; g.fillRect((a + OX) * s, (b + OZ) * s, (c - a) * s, (d - b) * s); }
    for (const R0 of MAPR) { if (!lvOk(R0.lv, CL)) continue; const [x, z, w, d, c, round] = R0; g.fillStyle = c; if (round) { g.beginPath(); g.ellipse((x + w / 2 + OX) * s, (z + d / 2 + OZ) * s, w / 2 * s, d / 2 * s, 0, 0, 7); g.fill(); } else g.fillRect((x + OX) * s, (z + OZ) * s, w * s, d * s); }
    if (CL >= 8) { g.strokeStyle = '#4a4e57'; g.lineWidth = CIRC.W * s; g.lineJoin = 'round'; g.beginPath(); CIRC.pts.forEach(([x, z], i) => i ? g.lineTo((x + OX) * s, (z + OZ) * s) : g.moveTo((x + OX) * s, (z + OZ) * s)); g.closePath(); g.stroke(); } } drawMapC();
  function mapLabels(g, s, o, big) { g.textAlign = 'center'; g.font = `800 ${big ? 12 : 11}px system-ui`; for (const LB of LABELS) { if (!lvOk(LB.lv, CL)) continue; const [x, z, t] = LB; const tw = g.measureText(t).width, X = Math.max(tw / 2 + 4, Math.min(g.canvas.width - tw / 2 - 4, (x + OX) * s)), Y = (z + OZ - o) * s; g.fillStyle = 'rgba(15,20,40,.75)'; g.fillRect(X - tw / 2 - 4, Y - 10, tw + 8, 18); g.fillStyle = '#fff'; g.fillText(t, X, Y + 4); } }
  const spontOn = () => VS && VS.spont && VS.spont.end > Date.now() ? VS.spont : null;
  function evPos() { if (!VS || !VS.mairie || !VS.mairie.ev || VS.mairie.ev.end < Date.now()) return null; const E = VS.mairie.ev; /* où se passe l'événement du maire */
    if (E.k === 'concert') { const a = E.at || [-74, 103, 'sur la plage']; return [a[0], a[1], '🎤', `Concert ${a[2]}`]; }
    if (E.k === 'carnaval') { const h = PARADE_G.userData.head || paradeAt((Date.now() - (E.end - 15 * 60e3)) / 1000 * PARADE_V); return [h[0], h[1], '🎭', 'Défilé du carnaval']; }
    if (E.k === 'feu') { const sp = FW_SPOTS.slice().sort((a, b) => Math.hypot(a[0] - me.x, a[1] - me.z) - Math.hypot(b[0] - me.x, b[1] - me.z))[0]; return [sp[0], sp[1], '🎆', 'Feu d\'artifice']; }
    if (E.k === 'happy') return [-53, -19.5, '💸', 'Happy hour (Ti Kafé)']; return null; }
  function markers() { const l = []; { const E = evPos(); if (E) l.push([E[0], E[1], '#ff9a2e', E[2]]); const S = spontOn(); if (S) l.push([S.x, S.z, '#3bd16f', S.e]); } if (me.job && JOBSPOT[me.job]) { const s = SPOTS[JOBSPOT[me.job]]; l.push([s[0], s[1], '#ffd84a', '💼']); } if (me.job === 'casseur') for (const [hk, h] of Object.entries(HEIST)) if (hk !== 'banque' || CL >= 5) l.push([h[0], h[1], '#ff3b3b', '🦹']);
    if (!me.job) l.push([ANNONCES[0], ANNONCES[1], '#ffd84a', '📌']); l.push([SPOTS.mairie[0], SPOTS.mairie[1], '#ffffff', '📋']); if (mission) l.push([mission.x, mission.z, '#ffd84a', '📦']); if (alarm) l.push([alarm.x, alarm.z, '#ff3b3b', '🚨']); if (target) l.push([target.x, target.z, '#ffd84a', '🏠']); if (VS && VS.party && VS.party.end > Date.now() && HOUSES[VS.party.i]) l.push([HOUSES[VS.party.i].x, HOUSES[VS.party.i].z, '#ff4fd8', '🎉']); { const K = koudOn(); if (K) l.push([HOUSES[K.i].x, HOUSES[K.i].z, '#ffd84a', '🛠️']); } { const G = goalsOn(); if (G) for (const x of G.l) { const p = x.n < x.max && goalPos(x); if (p) l.push([p[0], p[1], '#c6ff3d', '🎯']); } } return l; }
  function renderMap() { const el = $('#vMap'); el.innerHTML = `<h3>🗺️ Carte de la ville</h3><canvas width="900" height="310" style="cursor:crosshair"></canvas><div class="vm" style="margin-top:6px">📍 <b>Clique sur la carte pour poser une destination GPS</b> · 💼 ton lieu de travail · 📋 tableau des métiers · 📦 livraison · 🚨 alarme · 🎉 événements (orange : maire, verte : surprise) · 🛠️ koudmen (jaune) · 🎯 envie du jour · ⬆️ toi</div><div style="margin-top:8px"><button class="vb" id="vmClose">Fermer</button></div>`;
    const c = el.querySelector('canvas'), g = c.getContext('2d'), s = 900 / MSZ, Z0 = 150, k = 1024 / MSZ; g.drawImage(MAPC, 0, (OZ - Z0) * k, 1024, 2 * Z0 * k, 0, 0, 900, 2 * Z0 * s); mapLabels(g, s, OZ - Z0, true);
    if (GPS && GPS.path) { g.strokeStyle = '#b05cff'; g.lineWidth = 4; g.lineJoin = g.lineCap = 'round'; g.beginPath(); GPS.path.forEach(([x, z], i) => i ? g.lineTo((x + OX) * s, (z + Z0) * s) : g.moveTo((x + OX) * s, (z + Z0) * s)); g.stroke(); g.font = '24px system-ui'; g.textAlign = 'center'; g.fillText('📍', (GPS.x + OX) * s, (GPS.z + Z0) * s); }
    c.onclick = e => { const r = c.getBoundingClientRect(), px = (e.clientX - r.left) * c.width / r.width, py = (e.clientY - r.top) * c.height / r.height; setGps(px / s - OX, py / s - Z0); renderMap(); };
    for (const [oid, ot] of Object.entries(others)) { const fr = relFriend(oid); g.fillStyle = fr ? (fr.st >= 4 ? '#ffd84a' : '#5dffb0') : '#ff5c8a'; g.beginPath(); g.arc((ot.x + OX) * s, (ot.z + Z0) * s, fr ? 8 : 6, 0, 7); g.fill(); if (fr) { g.strokeStyle = '#111'; g.lineWidth = 2; g.stroke(); g.font = '800 12px system-ui'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(`${fr.st >= 4 ? '💛' : '🤝'} ${fr.n}`, (ot.x + OX) * s, (ot.z + Z0) * s - 12); } } /* 🤝 amis (étape Ami et plus) : en vert, meilleurs amis en or, avec leur nom */
    for (const [x, z, col, e] of markers()) { g.font = '24px system-ui'; g.fillText(e, (x + OX) * s, (z + Z0) * s + 8); }
    g.save(); g.translate((me.x + OX) * s, (me.z + Z0) * s); g.rotate(-me.r + Math.PI); g.fillStyle = '#5865f2'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 10); g.lineTo(0, 5); g.lineTo(-10, 10); g.closePath(); g.fill(); g.stroke(); g.restore();
    el.querySelector('#vmClose').onclick = closeMap; }
  function openMap() { mapOpen = true; renderMap(); $('#vMap').style.display = 'block'; } function closeMap() { mapOpen = false; $('#vMap').style.display = 'none'; }
  const mini = $('#vMini'), mg = mini.getContext('2d');
  function drawMini() { const W = 300, s = 3.2; mg.save(); mg.clearRect(0, 0, W, W); mg.beginPath(); mg.arc(150, 150, 150, 0, 7); mg.clip(); mg.fillStyle = '#2aa7cc'; mg.fillRect(0, 0, W, W);
    mg.translate(150, 150); const fx = -Math.sin(yaw), fz = -Math.cos(yaw); mg.rotate(-Math.PI / 2 - Math.atan2(fz, fx)); mg.scale(s, s); mg.translate(-me.x, -me.z);
    mg.drawImage(MAPC, -OX, -OZ, MSZ, MSZ); for (const [oid, ot] of Object.entries(others)) { const fr = relFriend(oid); mg.fillStyle = fr ? (fr.st >= 4 ? '#ffd84a' : '#5dffb0') : '#ff5c8a'; mg.beginPath(); mg.arc(ot.x, ot.z, fr ? 2.4 : 1.6, 0, 7); mg.fill(); if (fr) { mg.strokeStyle = '#111'; mg.lineWidth = .6; mg.stroke(); } }
    if (GPS && GPS.path) { mg.strokeStyle = '#b05cff'; mg.lineWidth = 2.6; mg.lineJoin = mg.lineCap = 'round'; mg.beginPath(); GPS.path.forEach(([x, z], i) => i ? mg.lineTo(x, z) : mg.moveTo(x, z)); mg.stroke(); mg.fillStyle = '#b05cff'; mg.beginPath(); mg.arc(GPS.x, GPS.z, 3.4, 0, 7); mg.fill(); }
    for (const n of NPCS) if (n.key) { mg.fillStyle = '#ffffff'; mg.beginPath(); mg.arc(n.x, n.z, 1.1, 0, 7); mg.fill(); }
    for (const [x, z, col] of markers()) { mg.fillStyle = col; mg.strokeStyle = '#111'; mg.lineWidth = .6; mg.beginPath(); mg.arc(x, z, 2.4, 0, 7); mg.fill(); mg.stroke(); }
    mg.restore(); mg.save(); mg.translate(150, 150); const rr = -Math.PI / 2 - Math.atan2(fz, fx); mg.rotate(rr + (-me.r + Math.PI)); mg.fillStyle = '#5865f2'; mg.strokeStyle = '#fff'; mg.lineWidth = 3; mg.beginPath(); mg.moveTo(0, -13); mg.lineTo(9, 9); mg.lineTo(0, 4); mg.lineTo(-9, 9); mg.closePath(); mg.fill(); mg.stroke(); mg.restore();
    mg.save(); mg.translate(150, 150); mg.rotate(rr); mg.fillStyle = '#fff'; mg.font = '900 26px system-ui'; mg.textAlign = 'center'; mg.fillText('N', 0, -118); mg.restore(); }
  function toast(t) { const el = $('#vToast'); el.querySelector('.vc').textContent = t; el.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => el.style.display = 'none', 3200); }
  // 🤝 relations entre joueurs : l'état vient du serveur (VS.me.rel, message « vrel ») ; fiche joueur au clic / toucher sur un personnage
  let relFor = null;
  const relOf = id => { const R = VS && VS.me && VS.me.rel; return R && R.l.find(x => x.id === id) || null; };
  const relFriend = id => { const x = relOf(id), R = VS && VS.me && VS.me.rel; return x && R && x.st >= (R.friend || 3) ? x : null; };
  function relCard(id) { const R = VS && VS.me && VS.me.rel; if (!R || !others[id]) { relFor = null; return; } relFor = id; const P = api.prof(id) || { name: 'Joueur' }, x = relOf(id), S = R.steps, st = x ? x.st : 0, pts = x ? x.pts : 0, nx = S[st], lo = st ? S[st - 1][0] : 0;
    const hearts = Math.min(5, Math.ceil(pts / 50)), pc = nx ? Math.min(10, Math.floor((pts - lo) / (nx[0] - lo) * 10)) : 10, J0 = others[id].job && VS.jobs ? VS.jobs.find(j => j.k === others[id].job) : null;
    showDlg({ rel: 1, who: `${st ? S[st - 1][1] : '🫥'} ${P.name}${J0 ? ` · ${J0.e} ${J0.n}` : ''}`, text: `**${st ? S[st - 1][2] : 'Pas encore de lien'}** · ${'💗'.repeat(hearts)}${'🤍'.repeat(5 - hearts)}\n${'🟩'.repeat(pc)}${'⬛'.repeat(10 - pc)} ${pts} pts${nx ? ` → ${nx[1]} ${nx[2]} à ${nx[0]}` : ' 👑'}\nAujourd'hui : ${x ? x.today : 0}/${R.cap} points ensemble.\n${st >= R.friend ? `🤝 Ami : vous vous voyez sur la carte, vous entrez l'un chez l'autre sans frapper, +${R.pay} % de paie en travaillant à moins de ${R.r} m.` : 'Faites des choses ensemble : dansez côte à côte (touches 1 à 5), fêtes, courses, koudmen, événements, réactions sur le fil.'}` }); }
  function pickOther(cx, cy) { const r = renderer.domElement.getBoundingClientRect(), v = new THREE.Vector3(); let best = null, bd = TOUCH ? 56 : 42;
    for (const [id, o] of Object.entries(others)) { if (!o.g || !o.g.visible) continue; v.set(o.g.position.x, o.g.position.y + 1.1, o.g.position.z).project(camera); if (v.z > 1) continue; const sx = r.left + (v.x + 1) / 2 * r.width, sy = r.top + (1 - v.y) / 2 * r.height, d = Math.hypot(sx - cx, sy - cy); if (d < bd) { bd = d; best = id; } }
    return best; }

  // ================================================================ entrées clavier / souris / tactile
  const onKey = (e, down) => { if (!open) return; { const tg = e.target, tn = tg && tg.tagName; if ((tn === 'INPUT' || tn === 'TEXTAREA' || tn === 'SELECT' || (tg && tg.isContentEditable)) && tg.id !== 'vChatIn') { if (!down) keys[e.code] = false; return; } } if (chatOpen) { if (down && e.key === 'Escape') closeChat(); return; }
    keys[e.code] = down; if (!down) return;
    if (dlg && dlg.opts && /^Digit[1-9]$/.test(e.code)) { answer(+e.code.slice(5) - 1); e.preventDefault(); return; }
    if (!dlg && !board && /^Digit[1-5]$/.test(e.code)) { setEmote(EMOTES[+e.code.slice(5) - 1][0]); return; }
    if (e.code === 'Space' && ride) { e.preventDefault(); return; }
    if (e.code === 'Space') { e.preventDefault(); if (dlg && !dlg.opts) hideDlg(); return; }
    if (e.code === 'KeyE') { e.preventDefault(); if (dlg && !dlg.opts) return hideDlg(); if (board) return closeBoard(); const n = nearest(); if (n) n.act(); }
    else if (e.key === 'm' || e.key === 'M' || e.code === 'Tab') { e.preventDefault(); mapOpen ? closeMap() : openMap(); }
    else if (e.key === 'Escape') { if (dlg) hideDlg(); else if (board) closeBoard(); else if (mapOpen) closeMap(); }
    else if (e.code === 'KeyF') { toggleRide(); }
    else if (e.code === 'KeyR') { toggleRadio(); }
    else if (e.key === 'Enter') { e.preventDefault(); openChat(); } };
  const kd = e => onKey(e, true), ku = e => onKey(e, false);
  function openChat() { chatOpen = true; $('#vChat').style.display = 'block'; const i = $('#vChatIn'); i.value = ''; i.focus(); for (const k in keys) keys[k] = false; }
  function closeChat() { chatOpen = false; $('#vChat').style.display = 'none'; $('#vChatIn').blur(); }
  $('#vChatIn').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { const t = e.target.value.trim(); if (t) { api.send({ t: 'mg', g: 'ville', a: 'say', text: t }); say(api.me(), t); } closeChat(); } else if (e.key === 'Escape') closeChat(); };
  let drag = null; const cvs = renderer.domElement;
  cvs.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && joy.id === e.pointerId) return; drag = { x: e.clientX, id: e.pointerId, moved: 0 }; });
  window.addEventListener('pointermove', e => { if (drag && e.pointerId === drag.id) { const dx = e.clientX - drag.x; drag.x = e.clientX; drag.moved += Math.abs(dx); yaw -= dx * .006; } });
  window.addEventListener('pointerup', e => { if (drag && e.pointerId === drag.id) { const tap = drag.moved < 6 && e.target === cvs; drag = null; if (tap && open && !board && !mapOpen && !chatOpen && !(dlg && dlg.opts)) { const id = pickOther(e.clientX, e.clientY); if (id) relCard(id); } } }); /* 🤝 clic / toucher sur un personnage = sa fiche */
  cvs.addEventListener('wheel', e => { camD = clamp(camD + e.deltaY * .02, 14, 60); e.preventDefault(); }, { passive: false });
  // joystick
  const jEl = $('#vJoy'), jK = jEl.querySelector('i');
  jEl.addEventListener('pointerdown', e => { joy.on = true; joy.id = e.pointerId; try { jEl.setPointerCapture(e.pointerId); } catch { } moveJoy(e); e.stopPropagation(); });
  jEl.addEventListener('pointermove', e => { if (joy.on && e.pointerId === joy.id) moveJoy(e); });
  const endJoy = () => { joy.on = false; joy.x = joy.y = 0; jK.style.transform = ''; }; jEl.addEventListener('pointerup', endJoy); jEl.addEventListener('pointercancel', endJoy);
  function moveJoy(e) { const r = jEl.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; jK.style.transform = `translate(${x * 40}px,${y * 40}px)`; }
  $('#vRunB').onclick = () => { me.run = !me.run; $('#vRunB').classList.toggle('pri', me.run); };
  $('#vActB').onclick = () => { if (dlg && !dlg.opts) return hideDlg(); const n = nearest(); if (n) n.act(); else toast('Approche-toi de quelqu\'un ou d\'une porte'); };
  $('#vSayB').onclick = () => openChat(); $('#vRideB').onclick = () => toggleRide(); { const hbB = $('#vHbB'); const on = v => e => { e.preventDefault(); keys.Hb = v; }; hbB.addEventListener('pointerdown', on(true)); hbB.addEventListener('pointerup', on(false)); hbB.addEventListener('pointercancel', on(false)); hbB.addEventListener('pointerleave', on(false)); }
  $('#vQuit').onclick = () => close(); $('#vMapB').onclick = () => mapOpen ? closeMap() : openMap(); $('#vBoardB').onclick = () => board ? closeBoard() : openBoard(); mini.onclick = () => openMap(); $('#vLookB').onclick = () => openPanel('look'); $('#vSetB').onclick = () => openPanel('set'); $('#vFeedB').onclick = () => board && panelKind === 'feed' ? closeBoard() : openPanel('feed');
  $('#vEmo').innerHTML = EMOTES.map(([k, e, n]) => `<button class="vb" data-em="${k}" title="${n}">${e}</button>`).join(''); $('#vEmo').querySelectorAll('[data-em]').forEach(b => b.onclick = () => { setEmote(b.dataset.em); $('#vEmo').style.display = 'none'; });
  $('#vEmoB').onclick = () => { const e = $('#vEmo'); e.style.display = e.style.display === 'flex' ? 'none' : 'flex'; }; $('#vSndB').textContent = AUD.mute ? '🔇' : '🔊';
  $('#vSndB').onclick = () => { AUD.mute = !AUD.mute; try { localStorage.setItem('v3dMute', AUD.mute ? '1' : '0'); } catch { } $('#vSndB').textContent = AUD.mute ? '🔇' : '🔊'; if (AUD.ctx) AUD.out.gain.value = AUD.mute ? 0 : .6; else audioInit(); };
  root.addEventListener('pointerdown', () => { audioInit(); if (AUD.ctx && AUD.ctx.state === 'suspended') AUD.ctx.resume(); }); addEventListener('keydown', () => { if (open) { audioInit(); if (AUD.ctx && AUD.ctx.state === 'suspended') AUD.ctx.resume(); } });
  if (TOUCH) { jEl.style.display = 'block'; $('#vTouchB').style.display = 'flex'; $('#vKeys').style.display = 'none'; }
  if (innerWidth < 700) { $('#vBoardB').textContent = '📋'; $('#vQuit').textContent = '✕'; }

  // ================================================================ bulles de discussion
  function freeSpr(sp) { if (!sp) return; if (sp.parent) sp.parent.remove(sp); if (sp.material) { if (sp.material.map) sp.material.map.dispose(); sp.material.dispose(); } }
  function freeTags(g) { if (g) g.traverse(n => { if (n.isSprite && n.material) { if (n.material.map) n.material.map.dispose(); n.material.dispose(); } }); }
  function say(id, text) { const g = id === api.me() ? me.g : others[id] && others[id].g; if (!g) return; if (g.userData.bub) freeSpr(g.userData.bub); const b = bubbleSprite(text); g.add(b); g.userData.bub = b; g.userData.bubT = performance.now() + 6000; }

  // ================================================================ boucle
  let last = performance.now(), frameN = 0, wasNight = null, curHour = 12, windT = 0, cloudX = 0;
  function step() { raf = requestAnimationFrame(step); const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now; frameN++;
    // déplacement
    let ix = 0, iz = 0; if (!chatOpen && !board && !mapOpen) { if (keys.KeyW || keys.ArrowUp) iz -= 1; if (keys.KeyS || keys.ArrowDown) iz += 1; if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1; if (joy.on) { ix += joy.x; iz += joy.y; } }
    const run = me.run || keys.ShiftLeft || keys.ShiftRight || (joy.on && Math.hypot(joy.x, joy.y) > .95 && false);
    const il = Math.hypot(ix, iz); let speed = 0;
    if (ride) { const S = VSPEC[ride.k], noFuel = S.fuel && fuelLocal <= 0; const thr = raceHold() ? 0 : clamp(-iz, -1, 1), st = raceHold() ? 0 : clamp(ix, -1, 1); if (raceHold()) { ride.v = 0; ride.vx = ride.vz = 0; }
      const hb = !!(keys.Space || keys.Hb) && S.r > 1; const car = S.r > 1;
      // vitesse « monde » (vx, vz) : la voiture tourne, mais la vitesse ne suit qu'autant que les pneus accrochent → glisse / drift
      if (ride.vx === undefined || !car) { ride.vx = Math.sin(ride.h) * ride.v; ride.vz = Math.cos(ride.h) * ride.v; }
      let fx = Math.sin(ride.h), fz = Math.cos(ride.h), lx = Math.cos(ride.h), lz = -Math.sin(ride.h);
      let vf = ride.vx * fx + ride.vz * fz, vl = car ? ride.vx * lx + ride.vz * lz : 0;
      if (thr > .1 && !noFuel) vf = Math.min(S.max, vf + S.acc * thr * dt * (hb ? .4 : 1)); else if (thr < -.1) vf = Math.max(-S.max * .3, vf - S.acc * 1.6 * -thr * dt); else vf *= Math.pow(.35, dt);
      if (hb) vf *= Math.pow(.6, dt);
      if (offTrack && Math.abs(vf) > 6) vf *= Math.pow(.5, dt); // dans l'herbe du circuit, on perd de la vitesse
      if (Math.abs(vf) < .05 && Math.abs(vl) < .05) { vf = 0; vl = 0; }
      const turn = st * dt * (1.2 + 1.4 * Math.min(1, Math.abs(vf) / 6)) * Math.sign(vf || 1) * (Math.abs(vf) > .3 ? 1 : 0) * (hb ? 1.6 : 1);
      ride.vx = fx * vf + lx * vl; ride.vz = fz * vf + lz * vl; ride.h -= turn;
      fx = Math.sin(ride.h); fz = Math.cos(ride.h); lx = Math.cos(ride.h); lz = -Math.sin(ride.h);
      vf = ride.vx * fx + ride.vz * fz; vl = car ? ride.vx * lx + ride.vz * lz : 0; if (hb) ride.dr = 1; else if (Math.abs(vl) < 1.5) ride.dr = 0; vl *= Math.exp(-(hb ? 1.4 : ride.dr ? (thr > .1 ? 2.2 : 4) : 12) * dt); // après le frein à main, on garde la glisse tant qu'on accélère
      if (car && Math.abs(vl) > .5) vf -= Math.sign(vf) * Math.min(Math.abs(vf), Math.abs(vl) * .25 * dt); // le dérapage coûte un peu de vitesse
      ride.vx = fx * vf + lx * vl; ride.vz = fz * vf + lz * vl; ride.v = vf; ride.vl = vl;
      const dx = ride.vx * dt, dz = ride.vz * dt;
      if (free(me.x + dx, me.z + dz, S.r)) { me.x += dx; me.z += dz; } else { ride.vx *= -.25; ride.vz *= -.25; ride.v = -vf * .25; }
      drifting = car && Math.abs(vl) > (ride.dr ? 2 : 4.5) && Math.abs(vf) > 3; if (drifting) driftFx(dt, fx, fz, lx, lz);
      me.r = ride.h; speed = Math.abs(ride.v);
      if (S.fuel) { fuelUsed += Math.hypot(dx, dz) / S.fuel; if (fuelUsed >= 2) { fuelLocal = Math.max(0, fuelLocal - fuelUsed); api.send({ t: 'mg', g: 'ville', a: 'fuel', u: Math.round(fuelUsed * 10) / 10 }); fuelUsed = 0; if (fuelLocal <= 0) toast('⛽ Panne sèche ! Pousse jusqu\'à la station (au nord) pour faire le plein'); } }
      ride.mesh.position.set(me.x, groundY(me.x, me.z), me.z); ride.mesh.rotation.y = ride.h; ride.mesh.rotation.z = VSPEC[ride.k].r < 1 ? clamp(st * Math.min(1, speed / 8), -1, 1) * -.3 : 0;
      if (dlg && !dlg.opts && speed > 1) hideDlg(); }
    else if (il > .05 && !(dlg && dlg.opts)) { if (swimming) { ix *= .62; iz *= .62; } ix /= Math.max(1, il); iz /= Math.max(1, il); const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const wx = rx * ix + fx * -iz, wz = rz * ix + fz * -iz; speed = (run ? 8.5 : 4.2) * (boostUntil > Date.now() ? 1.25 : 1) * Math.min(1, il); const nx = me.x + wx * speed * dt, nz = me.z + wz * speed * dt;
      if (free(nx, nz) || !free(me.x, me.z)) { me.x = nx; me.z = nz; } else if (free(nx, me.z)) me.x = nx; else if (free(me.x, nz)) me.z = nz; else speed = 0; // si on est déjà coincé dans un meuble, on peut toujours s'en dégager
      const tr = Math.atan2(wx, wz); let d = tr - me.r; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; me.r += d * Math.min(1, dt * 12);
      if (dlg && !dlg.opts) hideDlg(); }
    { const onPier = me.x > 99 && me.x < 124.5 && Math.abs(me.z + 20) < 2.4; const was = swimming; swimming = !ride && !inside && !onPier && !onPrivPier(me.x, me.z) && !onLand(me.x, me.z);
      if (swimming && !was && !swimToast) { swimToast = true; toast('🏊 Tu nages dans le lagon ! Cherche les coquillages au bord de l\'eau'); } if (swimming && speed > .3 && (splT += dt) > .35) { splT = 0; splash(me.x, me.z); } }
    if (me.g) { me.g.position.set(me.x, (swimming ? (MODELS.human ? -1.4 : -1.62) : groundY(me.x, me.z)) + (ride ? (ride.k === 'trott' ? .22 : VSPEC[ride.k].r > 1 ? 0 : .35) : 0), me.z); me.g.rotation.y = me.r; if (ride) { const u = me.g.userData; u.L.rotation.x = u.R.rotation.x = ride.k === 'trott' ? 0 : -1.3; u.AL.rotation.x = u.AR.rotation.x = -1.1; joints(u, ride.k === 'trott' ? .1 : 1.25, ride.k === 'trott' ? .1 : 1.25, -.5, -.5); u.body.position.y = ride.k === 'trott' ? 0 : -.45; } else if (emote && speed < .1) { emoteT += dt; emotePose(me.g, emote, emoteT); } else if (swimming) { const u = me.g.userData; u.ph += dt * 6; u.AL.rotation.x = u.ph % 6.283 - Math.PI; u.AR.rotation.x = (u.ph + Math.PI) % 6.283 - Math.PI; u.L.rotation.x = Math.sin(u.ph * 2) * .3; u.R.rotation.x = -Math.sin(u.ph * 2) * .3; u.body.position.y = Math.sin(u.ph) * .05; } else animHuman(me.g, speed, dt); }
    // envoi de la position
    const moved = !lastSent || Math.hypot(me.x - lastSent[0], me.z - lastSent[1]) > .08 || Math.abs(me.r - lastSent[2]) > .1;
    if ((moved && now - lastSend > 140) || now - lastSend > 3000) { lastSend = now; lastSent = [me.x, me.z, me.r]; api.send({ t: 'mg', g: 'ville', a: 'pos', x: me.x, z: me.z, r: me.r, m: ride ? 3 : speed > 5 ? 2 : speed > .1 ? 1 : 0, v: ride ? ride.k : '', e: emote, f: moved ? 0 : 1 }); }
    if (emote && speed > .1) emote = '';
    // autres joueurs
    for (const [id, o] of Object.entries(others)) { if (now - o.last > 13000) { dropOther(id); continue; } const k = Math.min(1, dt * 10); const px = o.x, pz = o.z; o.x = lerp(o.x, o.tx, k); o.z = lerp(o.z, o.tz, k);
      let d = o.tr - o.r; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; o.r += d * k; const sp = Math.hypot(o.x - px, o.z - pz) / dt;
      const oSwim = !o.veh && o.x < 380 && !onPrivPier(o.x, o.z) && !onLand(o.x, o.z) && !(o.x > 99 && Math.abs(o.z + 20) < 2.4); /* nage seulement dans l'eau (avant : tout ce qui sortait du centre) */ o.g.position.set(o.x, (oSwim ? (MODELS.human ? -1.4 : -1.62) : groundY(o.x, o.z)) + (o.veh && o.vk !== 'car' ? (o.vk === 'trott' ? .22 : .35) : 0), o.z); o.g.rotation.y = o.r; if (o.veh) { o.veh.position.set(o.x, groundY(o.x, o.z), o.z); o.veh.rotation.y = o.r; const u = o.g.userData; u.L.rotation.x = u.R.rotation.x = o.vk === 'trott' ? 0 : -1.3; joints(u, o.vk === 'trott' ? .1 : 1.25, o.vk === 'trott' ? .1 : 1.25, -.5, -.5); u.body.position.y = o.vk === 'trott' ? 0 : -.45; } else if (o.e && sp < .3) { o.et = (o.et || 0) + dt; emotePose(o.g, o.e, o.et); } else animHuman(o.g, o.m === 0 && sp < .3 ? 0 : Math.max(sp, o.m === 2 ? 8 : 4), dt);
      if (frameN % 60 === 0) { const wk = wearKey(id); if (o.wk === undefined) o.wk = wk; else if (o.wk !== wk) { o.wk = wk; o.g = makeOther(id, o.job); } } }
    // bulles
    for (const g of [me.g, ...Object.values(others).map(o => o.g)]) if (g && g.userData.bub && now > g.userData.bubT) { freeSpr(g.userData.bub); g.userData.bub = null; }
    // PNJ
    for (const n of NPCS) { const near = Math.hypot(n.x - me.x, n.z - me.z) < 3.2; if (n.sp && !(n.pause > now) && !near) n.d += dt * n.sp * (n.rev ? -1 : 1);
      const q = pathPos(n.path, n.d); n.x = q.x; n.z = q.z; n.g.position.set(q.x, groundY(q.x, q.z), q.z);
      if (near) { const t = Math.atan2(me.x - n.x, me.z - n.z); n.g.rotation.y = t; } else n.g.rotation.y = q.r + (n.rev ? Math.PI : 0);
      animHuman(n.g, n.sp && !(n.pause > now) && !near ? n.sp : 0, dt); if (!n.key) n.g.children[n.g.children.length - 1].visible = near; }
    // voitures (s'arrêtent devant le joueur)
    if (carsLv !== CL && carDress) carsDress(); /* nouveau niveau : modèles de la circulation débloqués */
    for (const c of CARS) c.q = pathPos(c.route, c.d); /* position de chaque voiture calculée une fois par image */
    for (const c of CARS) { if (!c.g.visible) continue; const q = c.q; const fx = Math.sin(q.r), fz = Math.cos(q.r); const dx = me.x - q.x, dz = me.z - q.z; const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
      let block = ahead > 0 && ahead < 7 && side < 1.8; for (const o of Object.values(others)) { const ox = o.x - q.x, oz = o.z - q.z; const a2 = ox * fx + oz * fz; if (a2 > 0 && a2 < 7 && Math.abs(ox * fz - oz * fx) < 1.8) block = true; }
      for (const c2 of CARS) if (c2 !== c && c2.route === c.route) { const q2 = c2.q; const ox = q2.x - q.x, oz = q2.z - q.z; const a2 = ox * fx + oz * fz; if (a2 > 0 && a2 < 7 && Math.abs(ox * fz - oz * fx) < 1.5) block = true; }
      c.cur = lerp(c.cur, block ? 0 : c.v, Math.min(1, dt * (block ? 6 : 1.5))); c.d += c.cur * dt; c.g.position.set(q.x, 0, q.z); let dr = q.r - c.g.rotation.y; while (dr > Math.PI) dr -= 2 * Math.PI; while (dr < -Math.PI) dr += 2 * Math.PI; c.g.rotation.y += dr * Math.min(1, dt * 8); }
    // mer et bateaux
    if (frameN % (LOW ? 4 : 2) === 0) { /* 🌊 hauteur et normales analytiques (dérivées de la même formule) : plus de computeVertexNormals à chaque image */
      const p = seaG.attributes.position.array, nr = seaG.attributes.normal.array, t = now / 1000, w = wxS.wave, w1 = Math.min(w, 1), w2 = Math.max(0, w - 1);
      for (let ix = 0; ix < SEA_NX; ix++) { const a = seaBase[ix * 3] * .08 + t * 1.3; seaSX[ix] = Math.sin(a); seaCX[ix] = Math.cos(a); }
      for (let iz = 0; iz < SEA_NZ; iz++) { const b = seaBase[iz * SEA_NX * 3 + 2] * .1 + t * .9; seaSZ[iz] = Math.sin(b); seaCZ[iz] = Math.cos(b); }
      for (let iz = 0, v = 0; iz < SEA_NZ; iz++) for (let ix = 0; ix < SEA_NX; ix++, v++) { const i = v * 3, A = w1 + w2 * seaF[v]; let h = (seaSX[ix] * .25 + seaCZ[iz] * .2) * A, nx = -A * .02 * seaCX[ix], nz = A * .02 * seaSZ[iz];
        if (h > seaCap[v]) { h = seaCap[v]; nx = nz = 0; } /* près du rivage la vague ne monte jamais au-dessus du sable sec */
        p[i + 1] = seaBase[i + 1] + h; const l = 1 / Math.sqrt(nx * nx + 1 + nz * nz); nr[i] = nx * l; nr[i + 1] = l; nr[i + 2] = nz * l; }
      seaG.attributes.position.needsUpdate = true; seaG.attributes.normal.needsUpdate = true; } waterN.offset.set((now / 1000 * .004) % 1, (now / 1000 * .0027) % 1); stepSteam(now / 1000); windT += dt * (1 + wxS.wind * 1.6); WIND.value = windT; /* 💨 vent fort : les arbres bougent plus vite */
    { const rw = DYN.proj.roue; if (rw.visible) { rw.userData.spin.rotation.z += dt * .12; rw.userData.spin.children.forEach(c => { if (c.userData.cab) c.rotation.z = -rw.userData.spin.rotation.z; }); } }
    { const fg = DYN.proj.feu; if (fg.visible && (curHour > 20 || curHour < 1)) { const F = fg.userData.fw, P = F.pts.attributes.position.array, C = F.pts.attributes.color.array; if (Math.random() < dt * 1.2 && F.bursts.length < 5) F.bursts.push({ x: (Math.random() - .5) * 60, y: 22 + Math.random() * 14, z: (Math.random() - .5) * 10, t: 0, c: new THREE.Color().setHSL(Math.random(), 1, .6), s: Math.random() * 1000 });
        let n = 0; F.bursts = F.bursts.filter(b => (b.t += dt) < 2.2); for (const b of F.bursts) for (let i = 0; i < 120 && n < F.N; i++, n++) { const a = (i * 2.399 + b.s), el = Math.acos(1 - 2 * ((i + .5) / 120)), r = b.t * 9 * (1 - b.t * .2); P[n * 3] = b.x + Math.sin(el) * Math.cos(a) * r; P[n * 3 + 1] = b.y + Math.cos(el) * r - b.t * b.t * 2; P[n * 3 + 2] = b.z + Math.sin(el) * Math.sin(a) * r; const f = Math.max(0, 1 - b.t / 2.2); C[n * 3] = b.c.r * f; C[n * 3 + 1] = b.c.g * f; C[n * 3 + 2] = b.c.b * f; }
        for (; n < F.N; n++) P[n * 3 + 1] = -99; F.pts.attributes.position.needsUpdate = F.pts.attributes.color.needsUpdate = true; } }
    smokeTick(dt); SWASH.uniforms.t.value = now / 1000; SWASH.uniforms.op.value = .35 + .65 * clamp(curHour > 6 && curHour < 19 ? 1 : .4, 0, 1); foamMat.opacity = .3 + .22 * Math.sin(now / 900); FOAM.forEach((f, i) => { f.position.y = -.3 + Math.sin(now / 1100 + i) * .05; });
    for (const G of GULLS) { G.ph += dt * G.sp; const a = G.ph; G.g.position.set(G.cx + Math.cos(a) * G.r, G.h + Math.sin(a * 2) * .6, G.cz + Math.sin(a) * G.r); G.g.rotation.y = -a; G.g.children.forEach(w => { if (w.userData.sd) w.rotation.z = w.userData.sd * Math.sin(now / 140 + G.cx) * .5; }); }
    for (const S2 of SPL) { if (S2.t < 1.2) { S2.t += dt; const k = S2.t / 1.2; S2.m.scale.setScalar(1 + k * 3); S2.m.material.opacity = .6 * (1 - k); } }
    if (frameN % 4 === 0) audioTick(dt * 4, wasNight);
    partyTick(now / 1000, dt); koudTick(); mairieTick(now / 1000, dt); lapTick();
    BOATS.forEach((b, i) => { b.position.y = -.35 + Math.sin(now / 900 + i) * .15 * wxS.wave; b.rotation.z = Math.sin(now / 1100 + i) * .05 * wxS.wave; });
    // jour / nuit (horloge commune à tous)
    const T = Date.now() / 1000 / DAY_LEN, hour = hourOverride !== null ? hourOverride : ((T % 1) * 24 + 8) % 24, day = DAYS[Math.floor(T + 8 / 24) % 7];
    curHour = hour; const sunA = (hour - 6) / 13.5 * Math.PI, dayK = clamp((Math.sin(sunA) + .18) * 2.2, 0, 1), dusk = clamp(1 - Math.abs(hour - 18) / 1.8, 0, 1) + clamp(1 - Math.abs(hour - 6.6) / 1.2, 0, 1) * .7;
    wxStep(dt); const A = { rain: wxS.rain > .05 }; const wet = wxS.dark * .35; /* 🌦️ météo du serveur (VS.wx) ; plus de neige sur l'île tropicale */
    { const [po, pf] = PARASOL.m, shut = !!pf && (wxS.rain > .5 || wxS.wind > .7); if (po) po.visible = !shut; if (pf) pf.visible = shut || !po; } /* ⛱️ parasols fermés sous la pluie et par vent fort */
    const sky = SKC.sky.copy(SKC.night).lerp(SKC.t1.copy(SKC.day).lerp(SKC.grey, wxS.dark), dayK).lerp(SKC.dusk, dusk * .6 * (1 - wxS.dark * .7)); /* couleurs précalculées (SKC) : aucune allocation par image */
    { const top = SKC.top.copy(SKC.topN).lerp(SKC.t1.copy(SKC.topD).lerp(SKC.topG, wxS.dark), dayK).lerp(SKC.topK, dusk * .35), hor = SKC.hor.copy(sky).lerp(SKC.white, dayK * .18 * (1 - dusk));
      SKYU.top.value.copy(top); SKYU.hor.value.copy(hor); SKYU.sunDir.value.set(Math.cos(sunA), Math.max(-.2, Math.sin(sunA)), .45).normalize(); SKYU.sunCol.value.copy(dusk > .25 ? SKC.sunK : SKC.sunD); SKYU.sunK.value = clamp(dayK * 1.3, 0, 1) * (1 - wxS.dark * .85);
      skyDome.position.copy(camera.position); cloudX += dt * (.8 + wxS.wind * 5); CLOUDS.position.set(camera.position.x * .9 + cloudX % 200, 0, camera.position.z * .9); CLOUDS.userData.m.color.copy(SKC.white).lerp(sky, .35 + (1 - dayK) * .5); /* matériau partagé par toutes les boules de nuage : une seule mise à jour */
      if (frameN % 120 === 0) updateEnv(); scene.fog.color.copy(hor); scene.fog.near = 140 - 80 * wxS.dark; scene.fog.far = 420 - 170 * wxS.dark; /* brouillard plus proche sous l'averse */ }
    scene.background.copy(sky); hemi.intensity = (.45 + dayK * .7) * (1 - wxS.dark * .3); renderer.toneMappingExposure = 1 - wxS.dark * .22; /* 🌧️ lumière plus grise sous l'averse */ hemi.color.copy(dayK > .4 ? SKC.hemD : SKC.hemN); sun.intensity = .15 + dayK * (2.1 - wet * 2); sun.color.copy(dusk > .25 ? SKC.sunK : SKC.sunL); hemi.groundColor.copy(dusk > .25 ? SKC.gndK : SKC.gndD);
    sun.position.set(me.x + Math.cos(sunA) * 60, 20 + Math.sin(Math.max(.2, sunA)) * 70, me.z + 30); sun.target.position.set(me.x, 0, me.z);
    const night = dayK < .35; if (night !== wasNight) { wasNight = night; halos.material.opacity = night ? .6 : 0; }
    glowMat.color.copy(night ? SKC.glowN : SKC.white);
    // pluie / neige
    updatePrecip(A, dt, now);
    // repères (livraison, alarme, lieu de travail)
    updateBeacons(now);
    // caméra
    camTarget.lerp(camGoal.set(me.x, 1 + (swimming ? 0 : groundY(me.x, me.z)), me.z), Math.min(1, dt * 6)); const cD = camD + (ride ? Math.min(14, Math.abs(ride.v) * .6) : 0), ch = cD * .78, cr = cD * .62; if (ride && Math.abs(ride.v) > 2) { let dy = (ride.h + Math.PI) - yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; if (!drag) yaw += dy * Math.min(1, dt * .8); }
    camera.position.set(camTarget.x + Math.sin(yaw) * cr, ch + camTarget.y - 1, camTarget.z + Math.cos(yaw) * cr); camera.lookAt(camTarget); if (camOverride) { camera.position.set(camOverride[0], camOverride[1], camOverride[2]); camera.lookAt(camOverride[3], camOverride[4], camOverride[5]); }
    rainbowTick(dayK); /* 🌈 après la caméra (pas de décalage d'une image) */
    if (PP && !LOW) { PP.bloom.strength = curHour > 18.5 || curHour < 6 ? .55 : .2; PP.composer.render(); } else renderer.render(scene, camera);
    fpsAvg = fpsAvg * .97 + (1 / Math.max(dt, .001)) * .03; fpsT += dt; if (QUAL === 'auto' && !LOW && fpsT > 8) { if (fpsAvg < 24) { lowSince += dt; if (lowSince > 5) { LOW = true; applyQuality(); toast('⚡ Graphismes passés en « Bas » pour que ça reste fluide (⚙️ pour changer)'); } } else lowSince = 0; }
    // HUD (pas à chaque image)
    if (frameN % 6 === 0) hud(hour, day);
    if (frameN % 3 === 0) drawMini();
  }
  // ---- pluie
  const DROPS = TOUCH ? 300 : LOW ? 600 : 1200; /* 🌧️ particules de pluie : 300 max sur téléphone, 1200 max sur PC */ const rainG = new THREE.BufferGeometry(); const rainP = new Float32Array(DROPS * 6); rainG.setAttribute('position', new THREE.BufferAttribute(rainP, 3));
  const rain = new THREE.LineSegments(rainG, new THREE.LineBasicMaterial({ color: '#cfe3ff', transparent: true, opacity: .55 })); rain.frustumCulled = false; scene.add(rain); rain.visible = false;
  for (let i = 0; i < DROPS; i++) { rainP[i * 6] = (Math.random() - .5) * 70; rainP[i * 6 + 1] = Math.random() * 30; rainP[i * 6 + 2] = (Math.random() - .5) * 70; }
  /* 🌦️ météo : valeurs lissées (pas de saut à l'écran) ; rain = pluie, dark = ciel sombre, wave = hauteur des vagues, wind = vent, bow = arc-en-ciel */
  const wxS = { rain: 0, dark: 0, wave: 1, wind: 0, bow: 0 }, WXT = { beau: [0, 0, 1, 0, 0], pluie: [1, 1, 1.3, .3, 0], arc: [0, .1, 1, 0, 1], houle: [0, .25, 2.6, .5, 0], vent: [0, .45, 1.8, 1, 0] };
  let wxLast = 0; function wxStep() { const t = performance.now(), dt = wxLast ? Math.min(1, (t - wxLast) / 1000) : 0; wxLast = t; /* temps réel : la transition dure ≈ 2 à 4 s même si les images sont lentes */ const T = WXT[(VS && VS.wx && VS.wx.k) || 'beau'] || WXT.beau, k = Math.min(1, dt * .5); wxS.rain += (T[0] - wxS.rain) * k; wxS.dark += (T[1] - wxS.dark) * k; wxS.wave += (T[2] - wxS.wave) * k * .5; wxS.wind += (T[3] - wxS.wind) * k; wxS.bow += (T[4] - wxS.bow) * k * .5; }
  function wxLine(W) { const L = { beau: 'Grand beau sur l\'île', pluie: 'Averse tropicale ! Les pêcheurs gagnent ×1,2, les surprises se tiennent à l\'abri', arc: 'Arc-en-ciel ! Les coquillages rapportent +1 🪙 sur la plage', houle: 'La houle se lève : belles vagues, pas de course de yoles', vent: 'Alerte vent fort : l\'énergie baisse un peu plus vite dehors' };
    return `${L[W.k] || W.n}${W.clear ? ` · éclaircie dans ${Math.max(1, Math.ceil((W.clear - Date.now()) / 60e3))} min` : ''}`; }
  $('#vClock').onclick = () => { const W = VS && VS.wx; if (W) toast(`${W.e} ${wxLine(W)}`); };
  const RAINBOW = new THREE.Mesh(new THREE.RingGeometry(.92, 1, 96, 1, 0, Math.PI), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { op: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float op; varying vec2 vP; vec3 hue(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); } void main(){ float r = (length(vP) - 0.92) / 0.08; float a = smoothstep(0.0, 0.15, r) * smoothstep(1.0, 0.85, r); gl_FragColor = vec4(hue(0.8 * (1.0 - r)), a * op); }' }));
  RAINBOW.visible = false; RAINBOW.renderOrder = -1; scene.add(RAINBOW);
  function rainbowTick(dayK) { const o = wxS.bow * dayK * .3; RAINBOW.visible = o > .01 && !inside; if (!RAINBOW.visible) return; RAINBOW.material.uniforms.op.value = o; /* posé devant la caméra, plus près que le sol (sinon le sol le cache), en haut de l'écran : les bâtiments et arbres proches passent devant */
    const D = Math.max(12, (camera.position.y - camTarget.y) * .75), H = D * Math.tan(camera.fov * Math.PI / 360), Rr = Math.max(H, H * camera.aspect) * 1.3; RAINBOW.scale.setScalar(Rr); RAINBOW.quaternion.copy(camera.quaternion); RAINBOW.position.set(.2 * Rr, H * .8 - Rr, -D).applyQuaternion(camera.quaternion).add(camera.position); }
  function updatePrecip(A, dt, now) { const on = !!(A.rain || A.snow) && !inside && wxS.rain > .05; rain.material.opacity = .7 * Math.min(1, wxS.rain); rain.visible = on; if (!on) return; rain.material.color.copy(A.snow ? SKC.white : SKC.rain); const sp = A.snow ? 3 : 32, len = A.snow ? .15 : 1.6;
    for (let i = 0; i < DROPS; i++) { const o = i * 6; rainP[o + 1] -= sp * dt; if (A.snow) rainP[o] += Math.sin(now / 700 + i) * dt * .6; if (rainP[o + 1] < 0) { rainP[o] = (Math.random() - .5) * 70; rainP[o + 1] = 25 + Math.random() * 8; rainP[o + 2] = (Math.random() - .5) * 70; }
      rainP[o + 3] = rainP[o] + (A.snow ? .1 : .25); rainP[o + 4] = rainP[o + 1] - len; rainP[o + 5] = rainP[o + 2]; }
    rain.position.set(me.x, 0, me.z); rainG.attributes.position.needsUpdate = true; }
  // ---- colonnes lumineuses
  const beamG = new THREE.CylinderGeometry(1.1, 1.1, 40, 16, 1, true); const ringG = new THREE.RingGeometry(1.4, 1.9, 32).rotateX(-Math.PI / 2);
  function beacon(col) { const g = new THREE.Group(); const b = new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .25, depthWrite: false, side: THREE.DoubleSide })); b.position.y = 20; const r = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .85, depthWrite: false })); r.position.y = .3; g.add(b, r); g.visible = false; scene.add(g); return g; }
  // 📍 GPS façon jeu en monde ouvert : on pose une destination sur la carte (M), l'itinéraire par les routes s'affiche sur la mini-carte
  let GPS = null, GRAPH = null;
  function buildGraph() { const N = [], adj = []; const idx = (x, z) => { N.push([x, z]); adj.push([]); return N.length - 1; }, link = (a, b) => { const d = Math.hypot(N[a][0] - N[b][0], N[a][1] - N[b][1]); adj[a].push([b, d]); adj[b].push([a, d]); };
    for (const R of ROADNET) { const st = N.length; R.pts.forEach(([x, z]) => idx(x, z)); for (let i = st + 1; i < N.length; i++) link(i - 1, i); if (R.closed) link(N.length - 1, st); }
    const H = {}, key = (x, z) => Math.floor(x / 6) + ',' + Math.floor(z / 6); N.forEach(([x, z], i) => { (H[key(x, z)] = H[key(x, z)] || []).push(i); });
    N.forEach(([x, z], i) => { const cx = Math.floor(x / 6), cz = Math.floor(z / 6); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of H[(cx + a) + ',' + (cz + b)] || []) if (j > i && Math.hypot(N[j][0] - x, N[j][1] - z) < 5 && !adj[i].some(e => e[0] === j)) link(i, j); });
    return { N, adj }; }
  function nearestNode(x, z) { let bi = 0, bd = 1e9; GRAPH.N.forEach(([a, b], i) => { const d = (a - x) ** 2 + (b - z) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi; }
  function route(x0, z0, x1, z1) { if (!GRAPH) GRAPH = buildGraph(); const { N, adj } = GRAPH, s = nearestNode(x0, z0), t = nearestNode(x1, z1), D = new Float64Array(N.length).fill(Infinity), P = new Int32Array(N.length).fill(-1), Q = [[0, s]]; D[s] = 0;
    const push = e => { Q.push(e); let i = Q.length - 1; while (i) { const p = (i - 1) >> 1; if (Q[p][0] <= Q[i][0]) break; [Q[p], Q[i]] = [Q[i], Q[p]]; i = p; } }, pop = () => { const top = Q[0], last = Q.pop(); if (Q.length) { Q[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < Q.length && Q[l][0] < Q[m][0]) m = l; if (r < Q.length && Q[r][0] < Q[m][0]) m = r; if (m === i) break; [Q[m], Q[i]] = [Q[i], Q[m]]; i = m; } } return top; };
    while (Q.length) { const [d, u] = pop(); if (d > D[u]) continue; if (u === t) break; /* Dijkstra (tas binaire) */
      for (const [v, w] of adj[u]) { const nd = d + w; if (nd < D[v]) { D[v] = nd; P[v] = u; push([nd, v]); } } }
    const out = [[x1, z1]]; for (let u = t; u !== -1; u = P[u]) out.push(N[u]); out.push([x0, z0]); return out.reverse(); }
  function setGps(x, z) { if (GPS && Math.hypot(GPS.x - x, GPS.z - z) < 12) { GPS = null; toast('📍 GPS retiré'); return; } GPS = { x, z, path: route(me.x, me.z, x, z), t: performance.now() }; toast('📍 Destination posée : suis la ligne violette sur la mini-carte (reclique dessus pour l\'enlever)'); }
  function stepGps(now) { if (!GPS) return; const d = Math.hypot(me.x - GPS.x, me.z - GPS.z); if (d < 9 && !inside) { GPS = null; toast('📍 Tu es arrivé à destination !'); return; } if (now - GPS.t > 1500) { GPS.t = now; GPS.path = route(me.x, me.z, GPS.x, GPS.z); } }
  const BEAM = { ev: beacon('#ff9a2e'), spont: beacon('#3bd16f'), gps: beacon('#b05cff'), party: beacon('#ff4fd8'), koud: beacon('#ffe14a'), tuto: beacon('#4fe3ff'), work: beacon('#ffd84a'), mis: beacon('#ffd84a'), alarm: beacon('#ff3b3b'), h1: beacon('#ff3b3b'), h2: beacon('#ff3b3b') };
  function updateBeacons(now) { const pulse = .6 + .4 * Math.sin(now / 250); const set = (b, on, x, z) => { b.visible = on; if (on) { b.position.set(x, groundY(x, z), z); b.children[1].scale.setScalar(.85 + .25 * pulse); } };
    set(BEAM.gps, !!GPS && !inside, GPS ? GPS.x : 0, GPS ? GPS.z : 0); stepGps(now);
    { const E = evPos(); set(BEAM.ev, !!E && !inside && Math.hypot(me.x - E[0], me.z - E[1]) > 16, E ? E[0] : 0, E ? E[1] : 0); const S = spontOn(); set(BEAM.spont, !!S && !inside && Math.hypot(me.x - S.x, me.z - S.z) > 9, S ? S.x : 0, S ? S.z : 0); } /* 🎉 événements : colonne orange (maire) et verte (surprise) */
    const J = me.job; const ready = VS && !VS.me.jail && VS.me.n < VS.me.max && VS.me.next <= Date.now();
    const ws = J && JOBSPOT[J] ? SPOTS[JOBSPOT[J]] : !J ? ANNONCES : null; set(BEAM.work, !!ws && ready && !mission, ws ? ws[0] : 0, ws ? ws[1] : 0);
    { const P = VS && VS.party, on = P && P.end > Date.now() && !P.mine && !inside && HOUSES[P.i] && Math.hypot(me.x - HOUSES[P.i].x, me.z - HOUSES[P.i].z) > 14; set(BEAM.party, !!on, on ? HOUSES[P.i].x : 0, on ? HOUSES[P.i].z : 0); }
    { const K = koudOn(), on = !!K && !K.mine && !inside && Math.hypot(me.x - HOUSES[K.i].x, me.z - HOUSES[K.i].z) > 14; set(BEAM.koud, on, on ? HOUSES[K.i].x : 0, on ? HOUSES[K.i].z : 0); } /* 🛠️ koudmen : colonne jaune */
    { const T = tutoNext(), tg = T && !inside && tutoTarget(T[0]); set(BEAM.tuto, !!tg && T[0] !== 'look', tg ? tg[0] : 0, tg ? tg[1] : 0); }
    set(BEAM.mis, !!mission || !!target, mission ? mission.x : target ? target.x : 0, mission ? mission.z : target ? target.z : 0); if (target && Math.hypot(target.x - me.x, target.z - me.z) < 3) target = null;
    if (alarm && Date.now() > alarm.end + 1500) alarm = null; set(BEAM.alarm, !!alarm, alarm ? alarm.x : 0, alarm ? alarm.z : 0);
    set(BEAM.h1, J === 'casseur' && ready && CL >= 5, HEIST.banque[0], HEIST.banque[1]); /* la banque n'existe qu'à l'âge moderne */ set(BEAM.h2, J === 'casseur' && ready, HEIST.epicerie[0], HEIST.epicerie[1]); }
  // ---- HUD
  function hud(hour, day) {
    if (TOUCH) $('#vHbB').style.display = ride && VSPEC[ride.k].r > 1 ? 'block' : 'none';
    const P = api.prof(api.me()) || {}; $('#vCoins').textContent = `🪙 ${P.coins || 0}`;
    const J = me.job; $('#vJob').textContent = J ? `${JOBE[J]} ${JOBN[J]}` : '🧹 Sans emploi';
    if (VS && VS.city) { const C = VS.city, cur = C.list[C.n - 1], nx = C.list[C.n], t = `${cur[1]} Niv. ${C.n}${nx ? ` · ${Math.floor((C.pts - cur[0]) / (nx[0] - cur[0]) * 100)} %` : ''}`; const el = $('#vCity'); if (el.textContent !== t) { el.textContent = t; el.title = `Ville niveau ${C.n} : ${cur[2]}`; el.onclick = () => openPanel('proj'); } }
    const h = Math.floor(hour), mi = Math.floor((hour - h) * 60); { const W = VS && VS.wx; $('#vClockT').textContent = `${W ? W.e + ' ' : ''}${day} ${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`; if (W) $('#vClockT').title = W.n; } /* 🌦️ icône météo dans l'horloge (aucun nouvel élément du HUD) */
    let m = ''; const dist = (x, z) => Math.round(Math.hypot(x - me.x, z - me.z));
    if (heistEnd > Date.now()) m = `🦹 Braquage en cours… reste près de la porte : ${Math.ceil((heistEnd - Date.now()) / 1000)} s`;
    else if (alarm) m = `🚨 Alarme à ${alarm.where} ! Attrape le casseur : ${Math.max(0, Math.ceil((alarm.end - Date.now()) / 1000))} s · ${dist(alarm.x, alarm.z)} m`;
    else if (mission) m = `📦 Livraison → ${mission.addr} · ${dist(mission.x, mission.z)} m`;
    else if (VS) { const M = VS.me; if (M.jail) m = `🚔 En cellule encore ${Math.ceil((M.jail - Date.now()) / 60e3)} min`; else if (M.n >= M.max) m = '😴 Journée de travail terminée, profite de la ville !';
      else if (M.next > Date.now()) m = `⏳ Prochain service dans ${Math.ceil((M.next - Date.now()) / 60e3)} min`;
      else if (J === 'casseur') m = CL >= 5 ? '🦹 Va derrière la banque ou l\'épicerie (colonnes rouges)' : '🦹 Va derrière l\'épicerie (colonne rouge)'; else if (J && JOBSPOT[J]) { const s = SPOTS[JOBSPOT[J]]; m = `💼 Service prêt : va à ${spotLbl(JOBSPOT[J])} · ${dist(s[0], s[1])} m`; } else m = '📋 Trouve un métier au tableau de la mairie, ou un petit boulot au marché'; }
    { const S = spontOn(); if (S && !inside) m = `${S.e} ${S.n} (${S.w}) · ${dist(S.x, S.z)} m · +15 🪙 · encore ${Math.ceil((S.end - Date.now()) / 60e3)} min` + (m ? ' · ' + m : ''); }
    { const E = evPos(); if (E && !inside && VS.mairie.ev.k !== 'feu') m = `${E[2]} ${E[3]} · ${dist(E[0], E[1])} m` + (m ? ' · ' + m : ''); }
    { const K = koudOn(); if (K && !inside) { const left = Math.ceil((K.end - Date.now()) / 60e3); if (K.mine) m = `🛠️ Ton koudmen : ${K.n} coup${K.n > 1 ? 's' : ''} de main (−${K.pct} %) · encore ${left} min` + (m ? ' · ' + m : ''); else if ((K.me || {}).n < (K.need || 3)) m = `🛠️ Koudmen chez ${K.owner} (${K.addr}) · ${dist(HOUSES[K.i].x, HOUSES[K.i].z)} m · aide ${(K.me || {}).n || 0}/${K.need || 3} · encore ${left} min` + (m ? ' · ' + m : ''); } }
    if (VS && VS.mairie && VS.mairie.boost > Date.now()) m = `🏗️ Grand chantier : activités ×2 pour la ville · encore ${Math.ceil((VS.mairie.boost - Date.now()) / 60e3)} min` + (m ? ' · ' + m : '');
    if (VS && VS.mairie && VS.mairie.ev && VS.mairie.ev.end > Date.now()) { const N = { feu: '🎆 Feu d\'artifice partout en ville', carnaval: '🎭 Carnaval : suis le défilé (+10 🪙)', happy: '💸 Happy hour : salaires ×2', concert: '🎤 Concert du maire (+20 🪙)' }; m = `${N[VS.mairie.ev.k] || '🎉'} · encore ${Math.ceil((VS.mairie.ev.end - Date.now()) / 60e3)} min` + (m ? ' · ' + m : ''); }
    if (me.x > CX - 80 && me.x < CX + 80 && me.z > CZ - 225 && me.z < CZ - 115 && !inside) { const C = VS && VS.circuit, rec = C && C.top[0]; m = (ride ? (LAP.on ? `🏁 Tour en cours : ${fmtLap(performance.now() - LAP.t0)}` : '🏁 Passe la ligne de départ pour lancer le chrono') : '🏁 Monte sur un véhicule (F) pour faire des tours') + (C && C.me ? ` · ton record ${fmtLap(C.me)}` : '') + (rec ? ` · record du circuit ${fmtLap(rec[1])} (${rec[0]})` : ''); }
    { const rh = raceHud(); if (rh) m = rh; }
    setH($('#vMis'), inside ? '<span class="vc">🏠 À l\'intérieur · approche-toi de la porte et appuie sur E pour sortir</span>' : m ? `<span class="vc">${esc(m)}</span>` : '');
    { const T = tutoNext(); setH($('#vTuto'), T && !inside && !tutoHide ? `<span class="vc">🎯 Mission ${VS.me.tuto.length + 1}/7<br>${T[1]} ${esc(T[2])}${(() => { const tg = tutoTarget(T[0]); return tg ? ` · ${Math.round(Math.hypot(tg[0] - me.x, tg[1] - me.z))} m` : ''; })()}</span>` : ''); }
    goalsHud(); needsHud();
    if (VS) { const fb = $('#vFeedB'), S = feedSkin(), F = VS.feed || []; if (fb && fb.firstChild && fb.firstChild.nodeValue !== S.ic) { fb.firstChild.nodeValue = S.ic; fb.title = S.n.slice(3); } const dt = $('#vFeedDot'); if (dt) { if (!feedSeen && F[0]) feedSeen = F[0].id; const nw = F[0] && F[0].id > feedSeen && !(board && panelKind === 'feed'); dt.style.display = nw ? 'block' : 'none'; } } /* pastille rouge : du neuf sur le fil */
    const n = !dlg && !board && !mapOpen ? nearest() : null; const pr = $('#vPrompt'); if (n) { pr.style.display = 'block'; setH(pr.querySelector('.vc'), `${TOUCH ? '✋' : '<kbd>E</kbd>'} ${esc(n.label)}`); } else pr.style.display = 'none';
  }
  function resize() { const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight; renderer.setSize(w, h, false); if (PP) PP.composer.setSize(w, h); camera.aspect = w / h; camera.fov = w < h ? 55 : 42; camera.updateProjectionMatrix(); }

  // ================================================================ réseau
  function onMsg(m) {
    if (m.t === 'vall') { for (const [id, x, z, r, j] of m.l) upsertOther(id, x, z, r, 0, j); return; }
    if (m.t === 'vp') { upsertOther(m.id, m.x, m.z, m.r, m.m, m.j, m.v); if (others[m.id]) others[m.id].e = m.e || ''; return; }
    if (m.t === 'vev') { const E = { concert: m.at ? `🎤 Concert du maire ${m.at[2]} : viens, +20 🪙 !` : '🎤 Concert du maire : viens, +20 🪙 !', boost: '🏗️ Grand chantier : pendant 30 min, chaque activité fait grandir la ville deux fois plus !', feu: '🎆 Feu d\'artifice dans toute la ville !', carnaval: '🎭 Carnaval : le défilé fait le tour du centre-ville, rejoins-le ! (salaires +20 %)', happy: '💸 Happy hour : salaires ×2 !' }; toast((m.k === 'concert' ? E.concert : E[m.k]) || '🎉 Événement en ville !'); api.send({ t: 'mg', g: 'ville', a: 'sync' }); return; }
    if (m.t === 'vrel') { if (VS && VS.me) VS.me.rel = m.rel; if (m.text) toast(m.text); if (relFor && dlg && dlg.rel) relCard(relFor); return; } /* 🤝 relations : liste mise à jour (et toast quand on passe une étape) */
    if (m.t === 'vkoud') { if (m.on) toast(`🛠️ Koudmen chez ${m.owner} ! Suis la colonne jaune et donne un coup de main (+15 🪙)`); return; } /* l'état complet arrive par le message « ville » envoyé à tous */
    if (m.t === 'vparty') { toast(`🎉 Fête chez ${m.owner} ! Suis la colonne rose 💃`); api.send({ t: 'mg', g: 'ville', a: 'sync' }); return; }
    if (m.t === 'vgoal') { if (m.text) toast(m.text); if (!m.prog && AUD.ctx && !AUD.mute) try { const o = AUD.ctx.createOscillator(), g = AUD.ctx.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.12, AUD.ctx.currentTime); g.gain.exponentialRampToValueAtTime(.001, AUD.ctx.currentTime + .35); o.connect(g); g.connect(AUD.out); o.start(); o.stop(AUD.ctx.currentTime + .36); } catch { } setTimeout(() => api.send({ t: 'mg', g: 'ville', a: 'sync' }), 300); return; }
    if (m.t === 'vtuto') { showDlg({ who: '🎯 Mission réussie !', text: m.text }); setTimeout(() => api.send({ t: 'mg', g: 'ville', a: 'sync' }), 300); return; }
    if (m.t === 'vrace') { raceSet(m.r); return; }
    if (m.t === 'vnd') { if (VS && VS.me) VS.me.nd = m.nd; ndAlert(m.nd); return; }
    if (m.t === 'vwx') { const o = VS && VS.wx; if (VS) VS.wx = m.wx; if (!o || o.k !== m.wx.k) toast(`${m.wx.e} ${wxLine(m.wx)}`); return; }
    if (m.t === 'vspont') { if (VS) VS.spont = m.s; if (m.s) toast(`${m.s.e} ${m.s.n} : ${m.s.w} ! Suis la colonne verte (+15 🪙)`); return; }
    if (m.t === 'vdecree') { showDlg({ who: `📢 Annonce du maire ${m.name}`, text: m.text }); return; }
    if (m.t === 'vlvl') { riseNext = true; showDlg({ who: m.age ? `🎺 Nouvel âge : ${m.age} ! (niveau ${m.n})` : `🏗️ La ville passe au niveau ${m.n} !`, text: `${m.e} **${m.name}**\n${m.text}` }); api.send({ t: 'mg', g: 'ville', a: 'sync' }); return; }
    if (m.t === 'vfeed' || m.t === 'vfr') { if (!VS) return; const F = VS.feed = VS.feed || []; if (m.t === 'vfeed') { if (!F.some(x => x.id === m.p.id)) { F.unshift(m.p); if (F.length > 15) F.length = 15; } } else { const P = F.find(x => x.id === m.id); if (P) P.r = m.r; } /* le tableau de bord a déjà rangé le post dans VILLE.feed (même objet que VS) */
      if (board && panelKind === 'feed') renderFeed($('#vBoard')); return; }
    if (m.t === 'vleave') { dropOther(m.id); return; }
    if (m.t === 'vsay') { say(m.id, m.text); return; }
    if (m.t === 'valarm') { if (m.off) { alarm = null; return; } alarm = { x: m.x, z: m.z, where: m.where, end: m.end }; toast(`🚨 Alarme à ${m.where} ! Fonce attraper le casseur !`); return; }
    if (m.t === 'ville') { VS = m.s; if (VS.city) applyCity(VS.city.n); if ('race' in VS && !RACE !== !VS.race) raceSet(VS.race);
      if (VS.me.refund1 && !me.refundShown) { me.refundShown = true; api.send({ t: 'mg', g: 'ville', a: 'refundSeen' }); setTimeout(() => showDlg({ who: '🛖 Nouveau départ pour la ville', text: VS.me.refundTxt ? VS.me.refundTxt : `L'île redevient un petit village et va grandir niveau après niveau grâce à tout le monde.\nTout ce que tu avais dépensé en ville (terrain, maison, véhicules, stand, dons) t'a été **remboursé : +${VS.me.refund1} 🪙**.\nVa à la mairie pour voir la ville grandir 🏗️` }), 1500); } fuelLocal = VS.me.fuel; const nj = VS.me.job || null, wk = wearKey(api.me()); if (nj !== me.job || wk !== me.wk) { me.job = nj; me.wk = wk; const vis = me.g ? me.g.visible : true; makeMe(); me.g.visible = vis; } refreshDyn();
      if (!me.spawned && !VS.me.look) setTimeout(() => { if (VS.me.look || board) return; if (dlg) pendingLook = true; else openPanel('look'); }, 1800);
      if (!me.spawned) { me.spawned = true; const hi = VS.me.house; if (hi !== null && hi !== undefined && HOUSES[hi]) { me.x = HOUSES[hi].x; me.z = HOUSES[hi].z + 2; camTarget.set(me.x, 1, me.z); } } if (m.dlg && m.dlg.boost) boostUntil = m.dlg.boost; if (m.dlg && m.dlg.shellT !== undefined) { shellHide[m.dlg.shellT] = Date.now() + 15 * 60e3; placeShells(); }
      if (VS.me.mis !== undefined && !(m.dlg && 'mis' in m.dlg)) mission = VS.me.mis; if (m.dlg) { if ('mis' in m.dlg) mission = m.dlg.mis; if (m.dlg.heist) heistEnd = m.dlg.heist; else if (/Coup réussi|Attrapé|fui/.test(m.dlg.who)) heistEnd = 0; showDlg(m.dlg); }
      if (board) { const fe = document.activeElement, bd = $('#vBoard'); if (!(fe && bd && bd.contains(fe) && /^(INPUT|TEXTAREA|SELECT)$/.test(fe.tagName))) renderBoard(); } }
  }
  // ================================================================ ouverture / fermeture
  function openV() { if (open) return; open = true; document.body.appendChild(root); resize(); addEventListener('resize', resize); addEventListener('keydown', kd); addEventListener('keyup', ku);
    if (!me.g) makeMe(); last = performance.now(); step(); api.send({ t: 'mg', g: 'ville', a: 'pos', x: me.x, z: me.z, r: me.r, m: 0, f: 1 }); api.send({ t: 'mg', g: 'ville', a: 'sync' });
    setTimeout(() => { const l = $('#vLoad'); if (l) l.remove(); }, 300); if (!api.seen()) setTimeout(() => showDlg({ who: '🌴 Bienvenue en ville !', text: `Déplace-toi avec ${TOUCH ? 'le joystick' : '**ZQSD** (ou les flèches), **Maj** pour courir'}. 🛴 **Une trottinette t'est offerte** : appuie sur ${TOUCH ? '🛵' : '**F**'} pour monter dessus. Va au **tableau des métiers** devant la mairie pour choisir un travail, parle aux habitants avec ${TOUCH ? '✋' : '**E**'}, et suis les colonnes jaunes. Les autres joueurs se baladent avec toi !` }), 600); }
  function close() { if (!open) return; open = false; cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('keydown', kd); removeEventListener('keyup', ku); for (const k in keys) keys[k] = false;
    api.send({ t: 'mg', g: 'ville', a: 'leave' }); for (const id of Object.keys(others)) dropOther(id); if (AUD.ctx) AUD.ctx.suspend(); root.remove(); api.onClose && api.onClose(); }
  return { open: openV, close, onMsg, isOpen: () => open, _dbg: () => ({ wx: () => ({ ...wxS, drops: DROPS, rain: rain.visible, bow: RAINBOW.visible, fog: [scene.fog.near, scene.fog.far], k: VS && VS.wx && VS.wx.k }), clearAt: (x, z, w, d) => COLL.filter(c => lvOk(c.lv, CL) && x + w / 2 > c[0] && x - w / 2 < c[2] && z + d / 2 > c[1] && z - d / 2 < c[3]).length + TREES.filter(t => lvOk(t.lv, CL) && Math.abs(t[0] - x) < w / 2 + 1.5 && Math.abs(t[1] - z) < d / 2 + 1.5).length + PALMS.filter(t => Math.abs(t[0] - x) < w / 2 + 1 && Math.abs(t[1] - z) < d / 2 + 1).length, camera, parade: () => [PARADE_G.visible, PARADE_G.parent === scene, PARADE_G.userData.units[0].o.position.toArray(), VS && VS.mairie && VS.mairie.ev], lvInfo: () => ({ CL, groups: Object.values(LVG).map(g => [g.userData.lv, g.visible, g.children.length]), meshes: LVM.map(m => [m.userData.lv, m.visible, m.geometry.attributes.position.count]), city: [city.visible, city.geometry.attributes.position.count, city.parent === scene, (() => { city.geometry.computeBoundingBox(); return city.geometry.boundingBox; })(), LVM.map(m => (m.geometry.computeBoundingBox(), m.geometry.boundingBox))] }), info: () => ({ ...renderer.info.render }), scene, FOAM, sea, CIRC, LAP, showLv: (i, lv) => { const d = DYN.house[i]; scene.remove(d.lvG); d.lvG = buildLevel(lv, HOUSES[i]); scene.add(d.lvG); d.key = 'dbg'; }, me, others, HOUSES, party: () => VS && VS.party, PARTYV: () => PARTY.visible, disco: () => disco.visible, inside: () => inside, mission, alarm, VS, yaw, nearest: nearest() && nearest().label, npcs: NPCS.map(n => [n.n, n.x, n.z]), coll: COLL.length, cars: CARS.length, setPos: (x, z) => { me.x = x; me.z = z; camTarget.set(x, 1, z); }, swim: () => swimming, ride: () => ride && { k: ride.k, v: ride.v, vl: ride.vl, h: ride.h, drift: drifting }, toggleRide, mount, openPanel, VS: () => VS, setHour: h => { hourOverride = h; }, setYaw: y => { yaw = y; }, setD: d => { camD = d; }, setCam: c => { camOverride = c; }, audit: () => { const near = (x, z, m) => { for (const R of ROADNET) for (const [px, pz] of R.pts) if ((px - x) ** 2 + (pz - z) ** 2 < (R.w / 2 + m) ** 2) return true; return false; };
      return { trees: TREES.filter(t => near(t[0], t[1], .3)).map(t => [t[0] | 0, t[1] | 0, t[3]]), coll: COLL.filter(c => { const w = c[2] - c[0], d = c[3] - c[1]; if (w > 30 || d > 30) return false; for (let u = 0; u <= 1; u += .25) for (let v = 0; v <= 1; v += .25) if (near(c[0] + w * u, c[1] + d * v, 1.1)) return true; return false; }).map(c => c.map(q => q | 0)), lamps: LAMPS.filter(([x, z]) => near(x, z, -.3)).map(l => [l[0] | 0, l[1] | 0]) }; } }) };
}
