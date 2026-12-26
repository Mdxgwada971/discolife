// Discolife — 🌴 la Ville en 3D (monde ouvert multijoueur, low-poly, Three.js)
// Chargé à la demande depuis index.html : import('./ville3d.js').then(m => m.createVille(api))
// Plan de la ville en mètres : grille de rues tous les 40 m (x, z de -80 à 80), port à l'est, plage au sud.
// Les lieux (SPOTS, HEIST, HOUSES) doivent rester identiques à ceux de src/ville.js.
import * as THREE from './vendor/three.module.min.js';

const SPOTS = { mairie: [-20, -16.5, '🏛️ Mairie'], commissariat: [28, -18.5, '👮 Commissariat'], hopital: [-20, 23.5, '🏥 Hôpital'], banque: [13, -18.5, '🏦 Banque'],
  epicerie: [-66, -19.5, '🛒 Épicerie'], garage: [13, -57.5, '🔧 Garage'], concession: [28, -57.5, '🚗 Concession'], ponton: [121, -20, '🎣 Ponton'],
  port: [54, -17.5, '📦 Entrepôt du port'], kafe: [-53, -19.5, '🍹 Ti Kafé'] };
const JOBSPOT = { maire: 'mairie', policier: 'commissariat', medecin: 'hopital', infirmier: 'hopital', banquier: 'banque', epicier: 'epicerie', mecanicien: 'garage',
  pecheur: 'ponton', docker: 'port', serveur: 'kafe', vendeur: 'concession' };
const HEIST = { banque: [13, -31.5, 'la banque'], epicerie: [-66, -30.5, 'l\'épicerie'] };
const ANNONCES = [-60, -11];
const RES = [[0, 0, 'rue des Flamboyants'], [1, 0, 'rue des Hibiscus'], [3, 0, 'chemin du Morne'], [0, 2, 'rue des Cannes'], [0, 3, 'allée des Manguiers'], [1, 3, 'rue de l\'École'], [2, 3, 'rue du Lagon'], [3, 3, 'boulevard de la Plage']];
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

export function createVille(api) {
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
#v3d #vMis{left:50%;top:12px;transform:translateX(-50%);text-align:center;max-width:56vw}
#v3d #vMis .vc{display:inline-block;font-size:15px}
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
@media (max-width:700px){#v3d #vKeys{display:none}#v3d #vMini{width:110px;height:110px;bottom:10px}#v3d #vTL{max-width:48vw}#v3d #vTR{gap:5px}#v3d #vTR .vb,#v3d #vTR .vc{padding:6px 9px;font-size:13px}#v3d #vMis{top:104px;width:92vw;max-width:92vw}#v3d #vMis .vc{font-size:13px}#v3d #vClock{bottom:auto;top:58px;left:auto;right:12px;transform:none}#v3d #vClock .vc{font-size:13px}#v3d #vJob{font-size:12px;padding:6px 8px}}
</style>
<div id="vLoad">🌴 Chargement de la ville…<div class="vm" id="vLoadT"></div></div>
<div class="vh" id="vTL"><button class="vb" id="vQuit">✕ Quitter</button><span class="vc" id="vJob"></span></div>
<div class="vh" id="vTR"><span class="vc" id="vCoins">🪙 0</span><button class="vb" id="vBoardB">📋 Métiers</button><button class="vb" id="vMapB">🗺️</button></div>
<div class="vh" id="vMis"></div>
<div class="vh" id="vToast"><span class="vc"></span></div>
<canvas class="vh" id="vMini" width="300" height="300"></canvas>
<div class="vh" id="vClock"><span class="vc" id="vClockT"></span></div>
<div class="vh" id="vKeys"><div><kbd>ZQSD</kbd>Marcher</div><div><kbd>Maj</kbd>Courir</div><div><kbd>E</kbd>Agir / parler</div><div><kbd>M</kbd>Carte</div><div><kbd>Entrée</kbd>Parler aux joueurs</div><div><kbd>Clic + glisser</kbd>Tourner la vue</div></div>
<div class="vh" id="vPrompt"><span class="vc"></span></div>
<div class="vh" id="vDlg"></div>
<div class="vh" id="vChat"><input id="vChatIn" maxlength="90" placeholder="Dis quelque chose aux joueurs autour…" autocomplete="off"></div>
<div class="vh" id="vJoy"><i></i></div>
<div class="vh" id="vTouchB"><button class="vb" id="vRunB">🏃</button><button class="vb pri" id="vActB">✋</button><button class="vb" id="vSayB">💬</button></div>
<div class="vpn vh" id="vBoard"></div>
<div class="vpn vh" id="vMap"></div>`;
  const $ = s => root.querySelector(s);
  const TOUCH = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

  // ================================================================ rendu
  const renderer = new THREE.WebGLRenderer({ antialias: !TOUCH, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, TOUCH ? 1.25 : 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = !TOUCH; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  root.insertBefore(renderer.domElement, root.firstChild);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#8fd3f2'); scene.fog = new THREE.Fog('#8fd3f2', 90, 230);
  const camera = new THREE.PerspectiveCamera(42, 1, .5, 600);
  const hemi = new THREE.HemisphereLight('#dff3ff', '#5a7a4a', 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3dc', 2.2); sun.castShadow = !TOUCH; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 }); sun.shadow.bias = -0.0008; scene.add(sun, sun.target);

  // ================================================================ décor fusionné (un seul gros maillage = rapide, même sur téléphone)
  const PARTS = { op: [], glow: [] }; const COLL = []; const MAPR = []; const LABELS = [];
  const UNIT = { box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), cyl: new THREE.CylinderGeometry(.5, .5, 1, 10).toNonIndexed(), cyl6: new THREE.CylinderGeometry(.5, .5, 1, 6).toNonIndexed(),
    cone4: new THREE.ConeGeometry(.7071, 1, 4).toNonIndexed().rotateY(Math.PI / 4), sph: new THREE.IcosahedronGeometry(.5, 0).toNonIndexed(), sph1: new THREE.IcosahedronGeometry(.5, 1).toNonIndexed() };
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();
  function add(kind, geo, x, y, z, sx, sy, sz, col, ry = 0, rx = 0, rz = 0) {
    _q.setFromEuler(_e.set(rx, ry, rz, 'YZX')); _m.compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(sx, sy, sz));
    const g = geo.clone().applyMatrix4(_m); g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3); _c.set(col);
    const v = R() * .06 - .03; for (let i = 0; i < n; i++) { a[i * 3] = clamp(_c.r + v, 0, 1); a[i * 3 + 1] = clamp(_c.g + v, 0, 1); a[i * 3 + 2] = clamp(_c.b + v, 0, 1); }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); PARTS[kind].push(g);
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
  const solid = (x, z, w, d) => COLL.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
  const mapR = (x, z, w, d, col) => MAPR.push([x - w / 2, z - d / 2, w, d, col]);
  function sign(text, x, y, z, w, h, ry, bg = '#ffffff', fg = '#1b1b2e', font = 900) {
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = c.height * .62; g.font = `${font} ${fs}px system-ui,sans-serif`; while (g.measureText(text).width > c.width * .9 && fs > 10) { fs -= 2; g.font = `${font} ${fs}px system-ui,sans-serif`; }
    g.fillText(text, c.width / 2, c.height / 2 + 2); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t })); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m;
  }
  // fenêtres sur une façade (z = face avant si dir = 1)
  function windows(cx, cz, w, d, h, floors, side = 'all') {
    const fh = h / floors;
    for (let f = 0; f < floors; f++) {
      const y = f * fh + fh * .42; const n = Math.max(1, Math.floor(w / 2.6));
      if (side === 'all' || side.includes('s')) for (let i = 0; i < n; i++) { const x = cx - w / 2 + (i + .5) * w / n; if (f === 0 && Math.abs(x - cx) < 1.4) continue; glowBox(x, y, cz + d / 2 + .03, 1.1, fh * .42, .08, '#9ccbe8'); box(x, y - .12, cz + d / 2 + .1, 1.35, .12, .22, '#f4f1ea'); box(x, y + fh * .42, cz + d / 2 + .06, 1.3, .1, .14, '#f4f1ea'); }
      if (side === 'all' || side.includes('n')) for (let i = 0; i < n; i++) { const x = cx - w / 2 + (i + .5) * w / n; glowBox(x, y, cz - d / 2 - .03, 1.1, fh * .42, .08, '#9ccbe8'); }
      const m = Math.max(1, Math.floor(d / 2.8));
      if (side === 'all' || side.includes('e')) for (let i = 0; i < m; i++) { glowBox(cx + w / 2 + .03, y, cz - d / 2 + (i + .5) * d / m, .08, fh * .42, 1.1, '#9ccbe8'); box(cx + w / 2 + .1, y - .12, cz - d / 2 + (i + .5) * d / m, .22, .12, 1.35, '#f4f1ea'); }
      if (side === 'all' || side.includes('w')) for (let i = 0; i < m; i++) glowBox(cx - w / 2 - .03, y, cz - d / 2 + (i + .5) * d / m, .08, fh * .42, 1.1, '#9ccbe8');
    }
  }
  function building(o) { // {x,z,w,d,h,col,floors,roof:'flat'|'gable'|'hip',roofCol,label,mapCol}
    const { x, z, w, d, h, col } = o; box(x, 0, z, w, h, d, col); solid(x, z, w, d); mapR(x, z, w, d, o.mapCol || '#cfd6e6');
    if (o.roof === 'gable') gable(x, h, z, w + .6, d + .6, o.rh || 2.2, o.roofCol || '#c0453f'); else if (o.roof === 'hip') roof4(x, h, z, w + .8, d + .8, o.rh || 2.4, o.roofCol || '#c0453f');
    else { box(x, h, z, w + .3, .35, d + .3, o.roofCol || '#e9e4d8'); box(x, h + .35, z, w - .6, .25, d - .6, '#b8b2a6'); }
    windows(x, z, w, d, h, o.floors || Math.max(1, Math.round(h / 3.2)), o.win || 'all');
    box(x, 0, z + d / 2, 1.8, 2.4, .12, '#4a3020'); // porte
    if (o.label) LABELS.push([x, z, o.label]);
  }
  const PALMS = [];
  function palm(x, z, h = 6.5 + R() * 3) { PALMS.push([x, z, h]); solid(x, z, .7, .7); }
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
  function tree(x, z, s = 1) { cyl(x, 0, z, .25 * s, 2.2 * s, '#6b4420'); ball(x, 3 * s, z, 1.6 * s, R() < .5 ? '#3f9e45' : '#4fb04f', .85); ball(x + .7 * s, 2.6 * s, z + .3 * s, 1 * s, '#3a8f40'); solid(x, z, .6, .6); }
  function lamp(x, z) { cyl(x, 0, z, .09, 4.2, '#2b2f3a', 1); box(x, 4.1, z, .9, .12, .2, '#2b2f3a'); glowBox(x + .35, 3.9, z, .4, .2, .3, '#fff1c2'); LAMPS.push([x + .35, z]); solid(x, z, .3, .3); }
  const shadeHex = (h, f) => '#' + new THREE.Color(h).multiplyScalar(f).getHexString();
  const LAMPS = []; const CAR_PARK = ['#e53945', '#3b7bff', '#ffffff', '#3bd16f', '#ffd84a', '#1b1b2e', '#c0c0c0', '#ff8a3d'];
  function car(x, z, col, ry = 0, y = 0) { // voiture garée (décor)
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
  const TEX = { grass: noiseTex('#6fbf5e', ['#5aa84b', '#86d06a', '#4e9a43', '#9ad97a', '#78c45f'], ['#4f9e45', '#8fd46f', '#3f8a3a']), sand: noiseTex('#ecd8a2', ['#dcc58a', '#f6e7bd', '#d2b878', '#fff3d0'], null),
    road: noiseTex('#454952', ['#3c4048', '#4e525c', '#383b43', '#565b65'], null), pave: noiseTex('#c2c4ca', ['#b5b8bf', '#cfd1d6', '#aeb1b9', '#c9b99c'], null) };
  function texPlane(tex, x, y, z, w, d, tile) { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(w / tile, d / tile); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: t })); m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m; }
  box(0, -1.2, 0, 216, 1.17, 216, '#d9c48c'); texPlane(TEX.sand, 0, -.03, 0, 216, 216, 10); mapR(0, 0, 216, 216, '#e9d49b');
  texPlane(TEX.grass, 0, -.005, 0, 186, 186, 9); mapR(0, 0, 186, 186, '#86cf7e');
  { const G = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); } 
  for (const g of GRID) { texPlane(TEX.road, 0, .045, g, 172, 8.2, 6); texPlane(TEX.road, g, .046, 0, 8.2, 172, 6); mapR(0, g, 172, 8, '#e9edf4'); mapR(g, 0, 8, 172, '#e9edf4'); }
  for (const g of GRID) for (let t = -84; t < 84; t += 4.5) { if (GRID.some(q => Math.abs(t + 1 - q) < 5)) continue; box(t + 1, .055, g, 2, .01, .18, '#ffd84a'); box(g, .056, t + 1, .18, .01, 2, '#ffd84a'); }
  for (const gx of GRID) for (const gz of GRID) for (let k = -3; k <= 3; k++) { if (Math.abs(gx) === 80 && Math.abs(gz) === 80) continue;
    box(gx + k * 1.05, .055, gz - 5.2, .55, .01, 2.2, '#f4f4f4'); box(gx + k * 1.05, .055, gz + 5.2, .55, .01, 2.2, '#f4f4f4'); box(gx - 5.2, .056, gz + k * 1.05, 2.2, .01, .55, '#f4f4f4'); box(gx + 5.2, .056, gz + k * 1.05, 2.2, .01, .55, '#f4f4f4'); }
  const BLOCKTYPE = { '1,1': 'pave', '0,1': 'pave', '2,1': 'pave', '2,0': 'pave', '3,1': 'pave' };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const cx = -60 + 40 * i, cz = -60 + 40 * j; box(cx, 0, cz, 31.8, .14, 31.8, '#c9ccd4'); texPlane(TEX.pave, cx, .142, cz, 31.8, 31.8, 4); box(cx, 0, cz, 27.2, .155, 27.2, '#8a8f99'); texPlane(BLOCKTYPE[`${i},${j}`] ? TEX.pave : TEX.grass, cx, .162, cz, 27, 27, BLOCKTYPE[`${i},${j}`] ? 3 : 9); }
  // trottoirs extérieurs (tour de ville)
  const groundY = (x, z) => { const inX = Math.abs(x) < 84 && Math.abs(((x + 100) % 40 + 40) % 40 - 20) < 15.9, inZ = Math.abs(z) < 84 && Math.abs(((z + 100) % 40 + 40) % 40 - 20) < 15.9; return inX && inZ ? .16 : 0; };

  // ---------------------------------------------------------------- centre : place de la mairie (1,1)
  texPlane(TEX.pave, -20, .175, -20, 27, 27, 3); mapR(-20, -20, 27, 27, '#efe3c8');
  building({ x: -20, z: -24, w: 20, d: 12, h: 9, col: '#f5efe1', floors: 2, roofCol: '#e2d6bd', label: '🏛️ Mairie', mapCol: '#fff6e0', win: 'sew' });
  gable(-20, 9.6, -17.6, 12, 1.6, 2.6, '#efe6d2'); box(-20, 0, -16.6, 13, .5, 2.2, '#ddd3bd'); box(-20, .5, -16.2, 11, .4, 1.4, '#e6dcc6');
  for (let i = 0; i < 6; i++) cyl(-25.5 + i * 2.2, .9, -17.2, .38, 8.1, '#ffffff');
  sign('MAIRIE', -20, 10.6, -16.75, 7, 1.2, 0, '#efe6d2', '#3a2a1a'); sign('Liberté · Égalité · Fraternité', -20, 8.2, -17.9, 9, .7, 0, '#f5efe1', '#5a4a3a', 700);
  cyl(-20, 12, -24, .08, 5, '#666', 1); glowBox(-19.2, 15.6, -24, 1.6, 1, .05, '#3b7bff');
  // horloge
  cyl(-20, 6.6, -17.95, .9, .1, '#ffffff');
  // fontaine de la place
  cyl(-20, 0, -8, 3.4, .7, '#d9d4c8'); cyl(-20, .7, -8, 3.0, .05, '#4fc3ff'); cyl(-20, 0, -8, .5, 2.6, '#e8e2d4'); cyl(-20, 2.6, -8, 1.3, .3, '#e8e2d4'); solid(-20, -8, 6.6, 6.6);
  for (const [x, z] of [[-31, -10], [-9, -10], [-31, -30], [-9, -30]]) palm(x, z);
  for (const [x, z] of [[-27, -11], [-13, -11]]) { box(x, 0, z, 2.6, .5, .7, '#a8743f'); box(x, .5, z - .3, 2.6, .6, .12, '#a8743f'); solid(x, z, 2.6, .8); }

  // ---------------------------------------------------------------- banque + commissariat (2,1)
  building({ x: 13, z: -25, w: 12, d: 10, h: 7.5, col: '#e3cf9f', floors: 2, label: '🏦 Banque', mapCol: '#f2d98a', win: 'sew' });
  for (let i = 0; i < 4; i++) cyl(8.5 + i * 3, 0, -19.6, .32, 7.4, '#fffaf0'); sign('BANQUE', 13, 6.4, -19.9, 6, 1, 0, '#e3cf9f', '#5a3e12'); glowBox(13, 8, -20.2, 12.2, .25, .2, '#ffd84a');
  box(13, 0, -30.05, 1.6, 2.3, .12, '#3a3a3a'); // porte arrière
  building({ x: 28, z: -25, w: 10, d: 10, h: 6.5, col: '#f2f5fa', floors: 2, label: '👮 Commissariat', mapCol: '#bcd3ff', win: 'sew' });
  box(28, 4.6, -19.95, 10, .9, .1, '#2c4fa3'); sign('POLICE', 28, 5.05, -19.85, 5, .8, 0, '#2c4fa3', '#ffffff'); glowBox(26.6, 6.9, -21, .8, .3, .5, '#ff3b3b'); glowBox(29.4, 6.9, -21, .8, .3, .5, '#3b7bff');
  car(24, -12.5, '#f4f7ff', 0); car(31.5, -12.5, '#f4f7ff', 0); box(24, 1.55, -12.5, .9, .18, 1.2, '#2c4fa3'); box(31.5, 1.55, -12.5, .9, .18, 1.2, '#2c4fa3');
  tree(8, -10); palm(17, -9);

  // ---------------------------------------------------------------- épicerie, marché et Ti Kafé (0,1)
  building({ x: -66, z: -25, w: 10, d: 8, h: 4.5, col: '#9fe0cb', floors: 1, label: '🛒 Épicerie', mapCol: '#9fe0cb', win: 'sew' });
  for (let i = 0; i < 8; i++) add('op', UNIT.box, -70.4 + i * 1.26, 3.6, -20.2, 1.26, .08, 2, i % 2 ? '#ffffff' : '#ff5c6c', 0, .35);
  sign('ÉPICERIE', -66, 4.15, -20.95, 6, .8, 0, '#2f8f73', '#ffffff'); box(-66, 0, -29.05, 1.5, 2.3, .12, '#3a3a3a');
  for (let i = 0; i < 4; i++) { box(-70 + i * 2.6, 0, -18.6, 1.8, .8, 1, '#a8743f'); ball(-70 + i * 2.6, 1, -18.6, .55, ['#ff9a2e', '#ffd84a', '#7ac943', '#e53945'][i], .55); } solid(-66, -18.6, 10, 1.2);
  building({ x: -53, z: -25, w: 10, d: 8, h: 4.2, col: '#ffcf8a', floors: 1, label: '🍹 Ti Kafé', mapCol: '#ffcf8a', win: 'sew', roof: 'gable', roofCol: '#a0522d', rh: 1.8 });
  sign('TI KAFÉ', -53, 3.6, -20.95, 5, .9, 0, '#7a3e12', '#ffe9b0');
  for (const [x, z] of [[-56.5, -16.5], [-52, -16.5], [-47.5, -16.5]]) { cyl(x, 0, z, .7, .75, '#ffffff'); cyl(x, 0, z, .05, 2.6, '#888', 1); add('op', UNIT.cone4, x, 2.8, z, 2.8, .7, 2.8, '#ff5c8a'); solid(x, z, 1.4, 1.4); }
  // marché couvert + panneau des petites annonces
  for (let i = 0; i < 3; i++) { const x = -68 + i * 7; box(x, 0, -10, 5, .9, 2, '#b07a46'); for (const dx of [-2.3, 2.3]) for (const dz of [-.9, .9]) cyl(x + dx, 0, -10 + dz, .08, 2.6, '#6b4420', 1); add('op', UNIT.box, x, 2.8, -10, 5.6, .1, 3, ['#3bd16f', '#ffd84a', '#4fa3ff'][i], 0, .15); solid(x, -10, 5, 2); ball(x - 1, 1.1, -10, .5, '#ff9a2e', .5); ball(x + 1, 1.1, -10, .5, '#7ac943', .5); }
  box(ANNONCES[0], 0, ANNONCES[1] - 2.2, 2.6, 2.6, .25, '#8a5a2b'); sign('PETITES ANNONCES', ANNONCES[0], 2.25, ANNONCES[1] - 2.06, 2.4, .45, 0, '#fff4d6', '#3a2a1a', 800);
  for (let i = 0; i < 5; i++) glowBox(ANNONCES[0] - .9 + i * .45, 1.2 + (i % 2) * .4, ANNONCES[1] - 2.06, .35, .45, .02, ['#ffffff', '#ffe9a8', '#cfe8ff'][i % 3]); solid(ANNONCES[0], ANNONCES[1] - 2.2, 2.6, .4);
  palm(-73, -8); palm(-47, -8); palm(-73, -32);

  // ---------------------------------------------------------------- hôpital (1,2)
  building({ x: -20, z: 16, w: 22, d: 12, h: 10.5, col: '#f6f8fb', floors: 3, label: '🏥 Hôpital', mapCol: '#ffd1d6', win: 'sewn' });
  box(-20, 0, 23, 8, .2, 3, '#e3e7ee'); box(-20, 3, 23.6, 8, .25, 3.4, '#ffffff'); for (const dx of [-3.7, 3.7]) cyl(-20 + dx, 0, 25, .12, 3, '#cfd6e0');
  box(-20, 8.2, 22.04, 1, 3, .1, '#e53945'); box(-20, 9.2, 22.05, 3, 1, .1, '#e53945'); sign('HÔPITAL', -20, 6.7, 22.08, 6, .9, 0, '#ffffff', '#c0283a');
  car(-30, 27, '#ffffff', 0); box(-30, 1.6, 27, 1, .2, 1.4, '#e53945'); tree(-9, 28); tree(-31, 9); tree(-9, 9);

  // ---------------------------------------------------------------- garage + concession (2,0)
  building({ x: 13, z: -64, w: 12, d: 10, h: 5.5, col: '#8b93a6', floors: 1, label: '🔧 Garage', mapCol: '#b5bccb', win: 'ew' });
  box(13, 0, -58.95, 9, 4.2, .1, '#2a2e38'); box(13, 4.4, -58.9, 12, .9, .12, '#ff8a3d'); sign('GARAGE · MÉCANO', 13, 4.85, -58.8, 7, .75, 0, '#ff8a3d', '#1b1b2e');
  for (let i = 0; i < 4; i++) add('op', UNIT.cyl, 6 + i * .3, .3 + i * .55, -57.5, .9, .32, .9, '#151515', 0, 0, 0); solid(6.5, -57.5, 1.4, 1.4); car(15, -54.5, '#ffd84a', 0.2);
  building({ x: 28, z: -64, w: 10, d: 10, h: 5, col: '#dfe9f2', floors: 1, label: '🚗 Concession', mapCol: '#cfe2f2', win: 'ew' });
  glowBox(28, .2, -58.97, 9.4, 4.2, .1, '#9ccbe8'); sign('AUTO CARAÏBES', 28, 5.4, -58.8, 7, .8, 0, '#1b1b2e', '#ffd84a');
  car(24.5, -54, '#e53945', 0.5); car(31.5, -54, '#3b7bff', -0.5); car(28, -50, '#1b1b2e', 1.57); palm(7, -48); palm(33, -72);

  // ---------------------------------------------------------------- port (3,1) + docks + ponton
  building({ x: 54, z: -25, w: 11, d: 12, h: 7, col: '#c96a3b', floors: 1, label: '📦 Entrepôt', mapCol: '#e0a07c', win: 'ew', roof: 'gable', roofCol: '#7d8597', rh: 1.6 });
  box(54, 0, -18.95, 6, 5, .1, '#5a3a24'); sign('ENTREPÔT 1', 54, 5.8, -18.9, 5, .8, 0, '#c96a3b', '#ffffff');
  building({ x: 67, z: -25, w: 11, d: 12, h: 7, col: '#3b8bd9', floors: 1, label: '📦 Entrepôt 2', mapCol: '#9cc5ee', win: 'ew', roof: 'gable', roofCol: '#7d8597', rh: 1.6 });
  for (let i = 0; i < 9; i++) { const x = 50 + (i % 3) * 6.5, z = -12 + Math.floor(i / 3) * .0; }
  box(95, -.6, -20, 18, .75, 34, '#a7adb8'); mapR(95, -20, 18, 34, '#c4c9d2'); // quai
  function container(x, y, z, col, ry = 0) { box(x, y, z, 2.4, 2.5, 6, col, ry); for (let q = -2.6; q <= 2.6; q += .52) box(x + (ry ? q : 1.22), y + .1, z + (ry ? 1.22 : q), ry ? .12 : .06, 2.3, ry ? .06 : .12, shadeHex(col, .78), 0); box(x, y + 2.5, z, 2.45, .06, 6.05, shadeHex(col, 1.12), ry); }
  const CC = ['#c0392b', '#2e6fb7', '#e2a32b', '#2f9e5f', '#d96b2b', '#7d8597'];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const x = 89 + r * 2.7, z = -33 + c * 6.6, st = 1 + ((r * 3 + c) % 3 === 0 ? 1 : 0) + ((r + c) % 5 === 0 ? 1 : 0); for (let k = 0; k < st; k++) container(x, .15 + k * 2.55, z, CC[(r * 4 + c + k) % CC.length]); solid(x, z, 2.5, 6.2); }
  // grue
  for (const dx of [-1.6, 1.6]) for (const dz of [-1.6, 1.6]) { box(99 + dx, .15, -9 + dz, .3, 13, .3, '#f0a020'); } for (let y = 2; y < 13; y += 2.2) { box(99, .15 + y, -10.6, 3.5, .15, .15, '#f0a020'); box(99, .15 + y, -7.4, 3.5, .15, .15, '#f0a020'); box(97.4, .15 + y, -9, .15, .15, 3.5, '#f0a020'); box(100.6, .15 + y, -9, .15, .15, 3.5, '#f0a020'); }
  box(99, 13.1, -9, 3.8, .6, 3.8, '#f0a020'); box(105, 13.7, -9, 15, .5, .8, '#f0a020'); box(95, 13.7, -9, 5, .5, .8, '#f0a020'); box(93.5, 12.4, -9, 2, 1.4, 1.6, '#7d8597'); box(99.6, 13.7, -9, 2.2, 1.8, 2, '#f4f4f4'); glowBox(100.75, 14.4, -9, .05, .7, 1.4, '#9ccbe8'); box(108, 9, -9, .06, 4.7, .06, '#333'); box(108, 8.6, -9, .8, .4, .8, '#333'); solid(99, -9, 3.6, 3.6);
  for (let z = -36; z <= -4; z += 4) cyl(103.6, .15, z, .25, .5, '#3a3a3a'); for (let i = 0; i < 6; i++) { box(96 + (i % 3) * 1.4, .15, -2.5 - Math.floor(i / 3) * 1.4, 1.1, .2, 1.1, '#a8743f'); box(96 + (i % 3) * 1.4, .35, -2.5 - Math.floor(i / 3) * 1.4, 1, .8, 1, ['#d9b48a', '#c89c6a'][i % 2]); } solid(97.4, -3.2, 4.4, 3);
  // camion de livraison
  { const x = 60, z = -11; box(x, .5, z, 2.4, 2.6, 5.5, '#ffffff'); box(x, .5, z + 3.6, 2.3, 1.8, 1.8, '#e53945'); glowBox(x, 1.6, z + 4.51, 2, .7, .04, '#9ccbe8'); for (const [dx, dz] of [[-1.2, -1.8], [1.2, -1.8], [-1.2, 3.4], [1.2, 3.4]]) add('op', UNIT.cyl, x + dx, .45, z + dz, .9, .32, .9, '#151515', 0, 0, Math.PI / 2); sign('LIVRAISONS DE L\'ÎLE', x - 1.22, 2.3, z - .6, 4.6, .8, -Math.PI / 2, '#ffffff', '#c0392b'); solid(x, z + 1, 2.6, 8); }
  building({ x: 73, z: -10, w: 8, d: 6, h: 3.4, col: '#e8e2d4', floors: 1, label: '⚓ Capitainerie', mapCol: '#e8e2d4', win: 'sew' }); sign('CAPITAINERIE', 73, 3, -6.94, 5, .6, 0, '#e8e2d4', '#2c4fa3');
  for (let i = 0; i < 4; i++) car(47 + i * 3.2, -9.5, CAR_PARK[i], Math.PI / 2);
  box(112, -.5, -20, 24, .55, 5, '#a8743f'); mapR(112, -20, 24, 5, '#c9a06a'); for (let x = 101; x <= 123; x += 3) for (const dz of [-2.3, 2.3]) cyl(x, -2.5, -20 + dz, .18, 3, '#6b4420');
  const BOATS = [];
  // ---------------------------------------------------------------- parc (2,2)
   mapR(20, 20, 27, 27, '#98e08e');
  box(20, .2, 20, 27, .01, 2.4, '#e8d6a8'); box(20, .201, 20, 2.4, .01, 27, '#e8d6a8');
  cyl(20, 0, 20, 3, .6, '#c7ccd6'); cyl(20, .6, 20, 2.6, .05, '#4fc3ff'); cyl(20, 0, 20, .4, 2.2, '#e8e2d4'); solid(20, 20, 6, 6);
  for (const [x, z] of [[10, 10], [30, 11], [11, 30], [29, 30], [8, 20], [32, 22]]) tree(x, z, 1 + R() * .3);
  for (const [x, z, ry] of [[14, 24, 0], [26, 16, 0], [16, 13.5, Math.PI / 2]]) { box(x, 0, z, 2.6, .5, .7, '#a8743f', ry); solid(x, z, 2.6, 2.6); }
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; ball(20 + Math.cos(a) * 5, .35, 20 + Math.sin(a) * 5, .4, ['#ff5c8a', '#ffd84a', '#ff8a3d', '#c06bff'][i % 4], .7); }
  // ---------------------------------------------------------------- stade (3,2)
  texPlane(TEX.grass, 60, .17, 20, 27, 27, 5); mapR(60, 20, 27, 27, '#5fbf5f'); box(60, .2, 20, 24, .01, 16, '#57b957');
  for (const [x, z, w, d] of [[60, 12, 24, .2], [60, 28, 24, .2], [48, 20, .2, 16], [72, 20, .2, 16], [60, 20, .2, 16]]) box(x, .21, z, w, .01, d, '#ffffff');
  for (const gx of [48.3, 71.7]) { box(gx, 0, 18.2, .15, 2.4, .15, '#fff'); box(gx, 0, 21.8, .15, 2.4, .15, '#fff'); box(gx, 2.3, 20, .15, .15, 3.7, '#fff'); }
  for (let k = 0; k < 3; k++) box(60, 0, 31.2 + k * .9, 24, .6 + k * .6, .9, ['#3b7bff', '#ffffff', '#3b7bff'][k]); solid(60, 32.5, 24, 3);
  ball(62, .4, 21, .35, '#ffffff');
  // ---------------------------------------------------------------- quartiers résidentiels : cases créoles
  const HOUSES = [];
  const WALLS = ['#ffe1a8', '#b8e6ff', '#ffc2d1', '#c9f2c2', '#fff3b0', '#e3d0ff', '#ffd6a5'], ROOFS = ['#c2453f', '#2f7d8c', '#3f8f4a', '#b5552b', '#5b4a9e'];
  RES.forEach(([i, j, rue]) => { const cx = -60 + 40 * i, cz = -60 + 40 * j;
    [[-7, -6], [7, -6], [-7, 6], [7, 6]].forEach(([dx, dz], k) => { const x = cx + dx, z = cz + dz, w = 8, d = 7, wc = WALLS[(i * 7 + j * 3 + k) % WALLS.length];
      box(x, 0, z, w, 3.6, d, wc); box(x, 0, z, w + .2, .45, d + .2, shadeHex(wc, .8)); solid(x, z, w + .6, d + .6); mapR(x, z, w, d, '#f6c9a0'); box(x, 3.6, z, w + .5, .18, d + .5, '#ffffff'); roof4(x, 3.78, z, w + .9, d + .9, 1.9, ROOFS[(i + j * 2 + k) % ROOFS.length]);
      box(x, 0, z + d / 2 + .9, w, .25, 1.8, '#c79a6a'); for (const px of [-3.6, -1.2, 1.2, 3.6]) cyl(x + px, .25, z + d / 2 + 1.6, .09, 3.1, '#ffffff', 1); add('op', UNIT.box, x, 3.25, z + d / 2 + 1, w + .3, .1, 2.1, ROOFS[(i + j * 2 + k) % ROOFS.length], 0, -.18); for (let q = -3.6; q <= 3.6; q += .45) box(x + q, .25, z + d / 2 + 1.75, .06, .75, .06, '#ffffff'); box(x, .95, z + d / 2 + 1.75, w, .07, .07, '#ffffff');
      box(x, 0, z + d / 2 + .02, 1.3, 2.3, .1, ['#3f8f4a', '#2f6fa8', '#a33', '#7a4a1c'][k]); for (const wx of [-2.5, 2.5]) { glowBox(x + wx, 1, z + d / 2 + .04, 1.1, 1.1, .06, '#9ccbe8'); box(x + wx - .75, 1, z + d / 2 + .05, .35, 1.2, .06, '#2f7d8c'); box(x + wx + .75, 1, z + d / 2 + .05, .35, 1.2, .06, '#2f7d8c'); }
      glowBox(x + w / 2 + .03, 1, z, .06, 1.1, 1.3, '#9ccbe8'); glowBox(x - w / 2 - .03, 1, z, .06, 1.1, 1.3, '#9ccbe8');
      HOUSES.push({ x, z: z + 5, addr: `${2 + k * 2 + i * 10} ${rue}` });
      if (R() < .6) palm(x + (dx > 0 ? 4.6 : -4.6), z - 2.5, 5 + R() * 2); });
    LABELS.push([cx, cz, '🏠 ' + rue]); });
  // ---------------------------------------------------------------- mobilier urbain
  function planter(x, z) { box(x, .14, z, 1.4, .6, 1.4, '#9a9fa8'); box(x, .74, z, 1.2, .05, 1.2, '#5a3a24'); tree(x, z, .8); }
  function bin(x, z) { cyl(x, .14, z, .3, .9, '#2f7d4a', 1); cyl(x, 1.04, z, .33, .08, '#25603a', 1); solid(x, z, .6, .6); }
  for (const [i, j] of [[1, 1], [0, 1], [2, 1], [2, 0], [3, 1]]) { const cx = -60 + 40 * i, cz = -60 + 40 * j; for (const d of [-9, 0, 9]) { if (i === 1 && d === 0) continue; planter(cx + d, cz + 12.2); }
    bin(cx + 12.5, cz + 12.5); bin(cx - 12.5, cz + 12.5); }
  // abribus devant la mairie (point d'arrivée)
  box(-11, .16, -5.2, 4.6, .12, 1.6, '#8a8f99'); for (const dx of [-2.1, 2.1]) box(-11 + dx, .28, -5.8, .1, 2.5, .1, '#3a3f4a'); glowBox(-11, .6, -5.95, 4.2, 1.8, .05, '#bfe6ff'); box(-11, 2.78, -5.3, 4.8, .12, 1.8, '#2c4fa3'); box(-11, .28, -5.5, 3.6, .45, .5, '#a8743f'); sign('ARRÊT DE BUS · CENTRE-VILLE', -11, 2.6, -4.38, 4.6, .35, 0, '#2c4fa3', '#ffffff', 800); solid(-11, -5.6, 4.6, .8);
  // parking de l'hôpital et du garage
  for (let i = 0; i < 4; i++) { car(-29 + i * 3.2, 30.5, CAR_PARK[(i + 3) % 8], Math.PI / 2); box(-30.6 + i * 3.2, .17, 30.5, .1, .01, 4.6, '#ffffff'); }
  for (let i = 0; i < 3; i++) car(6 + i * 3.2, -48.5, CAR_PARK[(i + 5) % 8], Math.PI / 2);
  // ---------------------------------------------------------------- lampadaires le long des rues
  for (const g of GRID) for (let t = -70; t <= 70; t += 20) { lamp(t, g - 5.4); lamp(g + 5.4, t); }
  // ---------------------------------------------------------------- plage, palmiers du bord de mer, phare
  for (let t = -100; t <= 100; t += 9) { palm(t + R() * 3, 96 + R() * 5); palm(-98 - R() * 4, t + R() * 3); if (t < -45 || t > 5) palm(t + R() * 3, -98 - R() * 4); if (t > 10 || t < -45) palm(98 + R() * 4, t + R() * 3); }
  for (let i = 0; i < 10; i++) { const x = -70 + i * 15, z = 100; box(x, 0, z, 1, .35, 2.2, '#ffffff', .3); cyl(x + 1.4, 0, z - .4, .05, 2.4, '#888', 1); add('op', UNIT.cone4, x + 1.4, 2.5, z - .4, 3, .6, 3, ['#ff5c8a', '#ffd84a', '#4fc3ff', '#3bd16f'][i % 4]); }
  box(-30, 0, 101, 2.4, 3, 2.4, '#ffffff'); box(-30, 3, 101, 3, .3, 3, '#e53945'); solid(-30, 101, 2.4, 2.4);
  cyl(100, 0, 100, 2.4, 3, '#ffffff'); for (let k = 0; k < 5; k++) cyl(100, 3 + k * 2.4, 100, 2 - k * .2, 2.4, k % 2 ? '#e53945' : '#ffffff'); glowBox(100, 15, 100, 1.6, 1.4, 1.6, '#ffe9a8'); cyl(100, 16.4, 100, 1.2, .6, '#e53945'); solid(100, 100, 4.8, 4.8); LABELS.push([100, 100, '🗼 Phare']);
  LABELS.push([10, 100, '🏖️ Plage']); LABELS.push([112, -26, '🎣 Ponton']); LABELS.push([95, -36, '⚓ Port']); LABELS.push([60, 20, '⚽ Stade']); LABELS.push([20, 26, '🌳 Parc']);

  // ---------------------------------------------------------------- assemblage
  function merge(list) { let n = 0; for (const g of list) n += g.attributes.position.count; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
    for (const g of list) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); C.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; g.dispose(); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3)); G.computeBoundingSphere(); return G; }
  const city = new THREE.Mesh(merge(PARTS.op), new THREE.MeshLambertMaterial({ vertexColors: true })); city.castShadow = city.receiveShadow = true; scene.add(city);
  { const saved = PARTS.op; const variants = [[7.5, .14], [7.5, .3], [7.5, .45], [7.5, .22]].map(([h, l]) => { PARTS.op = []; palmGeo(h, l); return merge(PARTS.op); }); PARTS.op = saved;
    const pm = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    variants.forEach((g, v) => { const list = PALMS.filter((_, i) => i % variants.length === v); const im = new THREE.InstancedMesh(g, pm, list.length);
      list.forEach(([x, z, h], i) => { const sc = h / 7.5; _q.setFromEuler(_e.set(0, R() * 6.28, 0)); _m.compose(new THREE.Vector3(x, groundY(x, z), z), _q, new THREE.Vector3(sc, sc, sc)); im.setMatrixAt(i, _m); });
      im.castShadow = true; im.receiveShadow = true; scene.add(im); }); }
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: '#ffffff' }); const glow = new THREE.Mesh(merge(PARTS.glow), glowMat); scene.add(glow);
  // halos des lampadaires (visibles la nuit)
  const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(255,190,90,.75)'); r.addColorStop(.5, 'rgba(255,170,70,.25)'); r.addColorStop(1, 'rgba(255,160,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }), LAMPS.length);
  LAMPS.forEach(([x, z], i) => { _m.makeTranslation(x, .25, z); halos.setMatrixAt(i, _m); }); scene.add(halos);
  // mer animée
  const seaG = new THREE.PlaneGeometry(700, 700, 70, 70).rotateX(-Math.PI / 2); const seaBase = seaG.attributes.position.array.slice();
  const sea = new THREE.Mesh(seaG, new THREE.MeshPhongMaterial({ color: '#1ea7c9', shininess: 80, specular: '#bfefff', transparent: true, opacity: .93, flatShading: true })); sea.position.y = -.45; scene.add(sea);
  // bateaux qui flottent
  for (const [x, z, col] of [[108, -28, '#ffffff'], [116, -12, '#e53945'], [126, -26, '#3b7bff'], [-112, 30, '#ffd84a'], [40, 116, '#ffffff']]) {
    const g = new THREE.Group(); const hull = new THREE.Mesh(new THREE.BoxGeometry(6, 1.2, 2.4), new THREE.MeshLambertMaterial({ color: col })); hull.position.y = .3; g.add(hull);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 1.8), new THREE.MeshLambertMaterial({ color: '#f0f0f0' })); cab.position.set(-.6, 1.5, 0); g.add(cab);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 4), new THREE.MeshLambertMaterial({ color: '#888' })); mast.position.set(1.2, 2.6, 0); g.add(mast);
    g.position.set(x, -.3, z); g.rotation.y = R() * 6; scene.add(g); BOATS.push(g); COLL.push([x - 3, z - 3, x + 3, z + 3]); }

  // touffes d'herbe et fleurs sur les pelouses (instanciées)
  { const blade = new THREE.BufferGeometry(); const V = []; for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, bx = Math.cos(a) * .12, bz = Math.sin(a) * .12, c = Math.cos(a + 1.6) * .07, s2 = Math.sin(a + 1.6) * .07; V.push(bx - c, 0, bz - s2, bx + c, 0, bz + s2, bx * 2.6, .26 + (k % 3) * .07, bz * 2.6); }
    blade.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); blade.computeVertexNormals();
    const spots = []; const lawns = [[0, 0, 186, 186, 2600]]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) lawns.push([-60 + 40 * i, -60 + 40 * j, 26, 26, 320]);
    for (const [cx, cz, w, d, n] of lawns) for (let k = 0; k < n; k++) { const x = cx + (R() - .5) * w, z = cz + (R() - .5) * d; const onRoad = GRID.some(g => Math.abs(x - g) < 6.6 && Math.abs(z) < 86) || GRID.some(g => Math.abs(z - g) < 6.6 && Math.abs(x) < 86);
      if (w > 100 ? onRoad : false) continue; if (!free(x, z, .3)) continue; if (Math.abs(x) > 92 || Math.abs(z) > 92) continue; if (w < 100 && (BLOCKTYPE[`${Math.round((cx + 60) / 40)},${Math.round((cz + 60) / 40)}`] === 'pave')) continue; spots.push([x, z]); }
    const im = new THREE.InstancedMesh(blade, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), spots.length); const col = new THREE.Color();
    spots.forEach(([x, z], i) => { const sc = .8 + R() * .7; _q.setFromEuler(_e.set(0, R() * 6.28, 0)); _m.compose(new THREE.Vector3(x, groundY(x, z) + .16 * (groundY(x, z) > 0 ? 1 : 0), z), _q, new THREE.Vector3(sc, sc, sc)); im.setMatrixAt(i, _m);
      col.set(['#5aa84b', '#6dbd55', '#86cf66', '#4c9a42', '#9ad97a'][i % 5]); im.setColorAt(i, col); }); im.receiveShadow = true; scene.add(im);
    const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.09, 0), new THREE.MeshLambertMaterial(), 420); for (let i = 0; i < 420; i++) { const [x, z] = spots[Math.floor(R() * spots.length)] || [0, 0]; _m.makeTranslation(x + .1, groundY(x, z) + .5, z); fl.setMatrixAt(i, _m); col.set(['#ff5c8a', '#ffd84a', '#ffffff', '#c06bff', '#ff8a3d'][i % 5]); fl.setColorAt(i, col); } scene.add(fl); }
  // ================================================================ personnages (low-poly)
  const matCache = {}; const mat = c => matCache[c] || (matCache[c] = new THREE.MeshLambertMaterial({ color: c }));
  const GEO = { leg: new THREE.BoxGeometry(.26, .8, .28).translate(0, -.4, 0), arm: new THREE.BoxGeometry(.2, .72, .22).translate(0, -.36, 0), torso: new THREE.BoxGeometry(.62, .78, .36), head: new THREE.BoxGeometry(.46, .5, .44),
    hair: new THREE.BoxGeometry(.5, .16, .48), cap: new THREE.CylinderGeometry(.3, .3, .16, 10), visor: new THREE.BoxGeometry(.32, .05, .22), eye: new THREE.BoxGeometry(.07, .07, .02) };
  const SKINS = ['#6b3e23', '#8a5a3a', '#a86a40', '#5a3420', '#c58c5c', '#f1c27d', '#3d2314'], SHIRTS = ['#ff8a3d', '#3b7bff', '#ffd84a', '#3bd16f', '#ff5c8a', '#b07cff', '#ffffff', '#e53945', '#4fc3ff'], PANTS = ['#2b3a67', '#3b3b3b', '#6b4a2b', '#1f4f3f', '#c9b8a0'];
  const OUTFIT = { policier: ['#2c4fa3', '#1b2a55', '#1b2a55'], medecin: ['#ffffff', '#cfd6e0', null], infirmier: ['#9ad7c8', '#9ad7c8', null], maire: ['#2b2b3b', '#2b2b3b', null], mecanicien: ['#ff8a3d', '#2b3a67', '#ff8a3d'],
    docker: ['#ffd84a', '#2b3a67', '#ffb52e'], pecheur: ['#3bd16f', '#6b4a2b', '#e9d49b'], serveur: ['#ffffff', '#1b1b1b', null], banquier: ['#3a3f55', '#3a3f55', null], casseur: ['#2a2a2a', '#1b1b1b', '#111111'], epicier: ['#3bd16f', '#2b3a67', null], vendeur: ['#e53945', '#2b2b3b', null] };
  function human(o) { // o: {skin, shirt, pants, cap}
    const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
    const L = new THREE.Mesh(GEO.leg, mat(o.pants)), Rr = new THREE.Mesh(GEO.leg, mat(o.pants)); L.position.set(-.16, .82, 0); Rr.position.set(.16, .82, 0);
    const T = new THREE.Mesh(GEO.torso, mat(o.shirt)); T.position.y = 1.22; const AL = new THREE.Mesh(GEO.arm, mat(o.shirt)), AR = new THREE.Mesh(GEO.arm, mat(o.shirt)); AL.position.set(-.42, 1.56, 0); AR.position.set(.42, 1.56, 0);
    const H = new THREE.Mesh(GEO.head, mat(o.skin)); H.position.y = 1.88; const hair = new THREE.Mesh(GEO.hair, mat(o.hair || '#1b1410')); hair.position.y = 2.17;
    const e1 = new THREE.Mesh(GEO.eye, mat('#111')), e2 = e1.clone(); e1.position.set(-.1, 1.92, .225); e2.position.set(.1, 1.92, .225);
    body.add(L, Rr, T, AL, AR, H, hair, e1, e2);
    if (o.cap) { const c = new THREE.Mesh(GEO.cap, mat(o.cap)); c.position.y = 2.2; const v = new THREE.Mesh(GEO.visor, mat(o.cap)); v.position.set(0, 2.14, .28); body.add(c, v); hair.visible = false; }
    for (const m of [L, Rr, T, AL, AR, H]) m.castShadow = true;
    g.userData = { L, R: Rr, AL, AR, body, ph: Math.random() * 6 }; return g;
  }
  function animHuman(g, speed, dt) { const u = g.userData; u.ph += dt * (speed > 4 ? 13 : 8.5) * (speed > .1 ? 1 : 0); const a = speed > .1 ? Math.sin(u.ph) * (speed > 4 ? .9 : .55) : 0;
    u.L.rotation.x = a; u.R.rotation.x = -a; u.AL.rotation.x = -a * .8; u.AR.rotation.x = a * .8; u.body.position.y = speed > .1 ? Math.abs(Math.cos(u.ph)) * .06 : Math.sin(performance.now() / 600 + u.ph) * .012; }
  function outfitFor(id, job) { const h = hashStr(id); const o = OUTFIT[job] || []; return { skin: SKINS[h % SKINS.length], shirt: o[0] || SHIRTS[(h >> 3) % SHIRTS.length], pants: o[1] || PANTS[(h >> 7) % PANTS.length], cap: o[2] || null, hair: ['#1b1410', '#3a2414', '#111', '#5a3a1a'][(h >> 11) % 4] }; }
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
    { n: 'odette', name: 'Odette', look: { skin: '#a86a40', shirt: '#b07cff', pants: '#3a2a5a' }, path: [[-74, 28], [-46, 28]], sp: .9 }];
  const PED_NAMES = ['Jérôme', 'Nadia', 'Ti-Paul', 'Sonia', 'Marcel', 'Ginette', 'Kévin', 'Laetitia', 'Ruddy', 'Maëva', 'Dédé', 'Josiane', 'Yannick', 'Fanny', 'Willy', 'Rosette', 'Steeve', 'Lucette'];
  const PED_LINES = ['Belle journée hein ! ☀️', 'Tu as vu le nouveau maire ? Il paraît qu\'il veut refaire la plage.', 'Fais attention, il y a des casseurs qui traînent derrière la banque…', 'Le Ti Kafé fait les meilleurs accras de l\'île !', 'Si tu cherches du travail, va voir le tableau des métiers à la mairie.',
    'Le port cherche toujours des dockers pour livrer les colis.', 'Il va pleuvoir ce soir, je le sens dans mes genoux.', 'Tu connais Tonton Max ? Ses devinettes me rendent fou 😂', 'Mamie Colette est dans le parc, elle connaît tous les proverbes.', 'Le dimanche, tout le monde va à la plage !',
    'J\'ai perdu mon chemin… c\'est par où le stade ?', 'Odette cherche encore son chat, le pauvre.', 'Moi je suis pêcheur depuis 30 ans. La mer, c\'est la vie.', 'Il paraît que la police surveille la banque la nuit.', 'Wesh ! Bien ou bien ?'];
  const NPCS = [];
  function loopPath(cx, cz, h) { return [[cx - h, cz - h], [cx + h, cz - h], [cx + h, cz + h], [cx - h, cz + h]]; }
  function pathPos(path, d) { if (path.length === 1) return { x: path[0][0], z: path[0][1], r: 0 };
    const loop = path.length > 2; const pts = loop ? path.concat([path[0]]) : path; let L = 0; const seg = []; for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(l); L += l; }
    let u = loop ? ((d % L) + L) % L : ((d % (2 * L)) + 2 * L) % (2 * L); let back = false; if (!loop && u > L) { u = 2 * L - u; back = true; }
    for (let i = 0; i < seg.length; i++) { if (u <= seg[i]) { const k = u / seg[i], a = pts[i], b = pts[i + 1]; const dx = (b[0] - a[0]) * (back ? -1 : 1), dz = (b[1] - a[1]) * (back ? -1 : 1); return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, r: Math.atan2(dx, dz) }; } u -= seg[i]; }
    return { x: pts[0][0], z: pts[0][1], r: 0 }; }
  for (const k of KEY_NPC) { const g = human(k.look); g.add(tagSprite(k.name + ' 💬', '', null, false)); scene.add(g); NPCS.push({ ...k, g, d: Math.random() * 30, key: true, x: k.path[0][0], z: k.path[0][1] }); }
  PED_NAMES.forEach((name, i) => { const bi = i % 4, bj = Math.floor(i / 4) % 4; const cx = -60 + 40 * ((bi + i) % 4), cz = -60 + 40 * bj; const look = { skin: SKINS[i % SKINS.length], shirt: SHIRTS[(i * 5) % SHIRTS.length], pants: PANTS[i % PANTS.length], cap: i % 5 === 0 ? SHIRTS[(i + 2) % SHIRTS.length] : null };
    const g = human(look); g.add(tagSprite(name, '', null, false)); g.children[g.children.length - 1].visible = false; scene.add(g);
    NPCS.push({ n: 'ped' + i, name, g, path: loopPath(cx, cz, 14.2), sp: 1 + (i % 3) * .25, d: R() * 100, line: PED_LINES[i % PED_LINES.length], x: cx, z: cz, rev: i % 2 }); });
  // ---------------------------------------------------------------- circulation
  const CARS = []; const CAR_COLS = ['#e53945', '#3b7bff', '#ffd84a', '#ffffff', '#1b1b2e', '#3bd16f', '#ff8a3d', '#b07cff', '#c0c0c0'];
  function carMesh(col) { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(1.9, .75, 4.2), mat(col)); b.position.y = .72; const c = new THREE.Mesh(new THREE.BoxGeometry(1.7, .65, 2.2), mat('#bfe6ff')); c.position.set(0, 1.4, -.2);
    g.add(b, c); for (const [x, z] of [[-.95, 1.35], [.95, 1.35], [-.95, -1.35], [.95, -1.35]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, .3, 10), mat('#151515')); w.rotation.z = Math.PI / 2; w.position.set(x, .4, z); g.add(w); }
    const hl = new THREE.Mesh(new THREE.BoxGeometry(1.5, .2, .05), new THREE.MeshBasicMaterial({ color: '#fff6c8' })); hl.position.set(0, .8, 2.12); g.add(hl); b.castShadow = true; return g; }
  const ROUTES = [[[-38, -38], [38, -38], [38, 38], [-38, 38]], [[-42, 42], [42, 42], [42, -42], [-42, -42]], [[-78, -78], [78, -78], [78, 78], [-78, 78]], [[-82, 82], [82, 82], [82, -82], [-82, -82]], [[-2, -78], [-2, 78], [2, 78], [2, -78]]];
  for (let i = 0; i < 11; i++) { const g = carMesh(CAR_COLS[i % CAR_COLS.length]); scene.add(g); CARS.push({ g, route: ROUTES[i % ROUTES.length], d: i * 37, v: 9 + (i % 3) * 2, cur: 0 }); }

  // ================================================================ joueur, autres joueurs, état
  const me = { x: -13, z: -9.5, r: Math.PI, vx: 0, vz: 0, run: false, g: null, tag: null, job: null };
  const others = {}; let VS = null, mission = null, alarm = null, heistEnd = 0, dlg = null, talkN = null, board = false, mapOpen = false, chatOpen = false, open = false, raf = 0, lastSend = 0, lastSent = null, toastT = 0;
  let yaw = Math.PI / 4, camD = 44, hourOverride = null, camTarget = new THREE.Vector3(me.x, 0, me.z);
  const keys = {}; const joy = { on: false, x: 0, y: 0, id: null };
  function makeMe() { const P = api.prof(api.me()) || { name: '?' }; if (me.g) scene.remove(me.g); me.g = human(outfitFor(api.me(), me.job)); me.tag = tagSprite(P.name, me.job, api.avatar(api.me()), true); me.g.add(me.tag); scene.add(me.g); }
  function makeOther(id, job) { const o = others[id]; const P = api.prof(id) || { name: 'Joueur' }; if (o && o.g) scene.remove(o.g); const g = human(outfitFor(id, job)); g.add(tagSprite(P.name, job, api.avatar(id), false)); scene.add(g); return g; }
  function upsertOther(id, x, z, r, m, job) { if (id === api.me()) return; let o = others[id]; if (!o) { o = others[id] = { x, z, r, tx: x, tz: z, tr: r, m: 0, job, last: 0, g: null }; o.g = makeOther(id, job); }
    if (job !== undefined && job !== o.job) { o.job = job; o.g = makeOther(id, job); } o.tx = x; o.tz = z; o.tr = r; o.m = m || 0; o.last = performance.now(); }
  function dropOther(id) { const o = others[id]; if (!o) return; scene.remove(o.g); delete others[id]; }

  // ================================================================ collisions
  function free(x, z, rad = .45) {
    const onPier = x > 99 && x < 124.5 && Math.abs(z + 20) < 2.4, onDock = x > 85 && x < 104 && z > -37 && z < -3;
    if (!(Math.abs(x) < 106 && Math.abs(z) < 106) && !onPier) return false; if (x > 104 && !onPier) return false;
    for (const c of COLL) if (x + rad > c[0] && x - rad < c[2] && z + rad > c[1] && z - rad < c[3]) return false; return true;
  }
  // ================================================================ interactions (touche E)
  function nearest() {
    const list = []; const J = me.job;
    list.push({ x: SPOTS.mairie[0], z: SPOTS.mairie[1], r: 3.5, label: J === 'maire' ? 'Mairie : service du maire / métiers' : 'Tableau des métiers', act: () => openBoard() });
    if (J && J !== 'casseur' && J !== 'maire') { const s = SPOTS[JOBSPOT[J]]; list.push({ x: s[0], z: s[1], r: 3.5, label: `Commencer ton service (${JOBN[J].toLowerCase()})`, act: () => work() }); }
    if (!J) list.push({ x: ANNONCES[0], z: ANNONCES[1], r: 3.2, label: 'Petit boulot (petites annonces)', act: () => work() });
    if (J === 'casseur') for (const [k, h] of Object.entries(HEIST)) list.push({ x: h[0], z: h[1], r: 3, label: `Braquer ${h[2]} 🦹`, act: () => work() });
    if (mission) list.push({ x: mission.x, z: mission.z, r: 3.5, label: 'Livrer le colis 📦', act: () => api.send({ t: 'mg', g: 'ville', a: 'deliver' }) });
    for (const n of NPCS) list.push({ x: n.x, z: n.z, r: 2.6, label: `Parler à ${n.name}`, act: () => talk(n) });
    let best = null, bd = 1e9; for (const it of list) { const d = Math.hypot(it.x - me.x, it.z - me.z); if (d < it.r && d < bd) { bd = d; best = it; } } return best;
  }
  function work() { if (VS && VS.me.next > Date.now() && !(me.job === 'casseur' && false)) { const m = Math.ceil((VS.me.next - Date.now()) / 60e3); return showDlg({ who: '⏳ Pause', text: `Ton prochain service est dans ${m} min. Profite de la ville en attendant !` }); } talkN = null; api.send({ t: 'mg', g: 'ville', a: 'work' }); }
  function talk(n) { if (n.key) { talkN = n.n; api.send({ t: 'mg', g: 'ville', a: 'talk', n: n.n }); } else showDlg({ who: n.name, text: n.line }); n.pause = performance.now() + 6000; }
  // ================================================================ dialogues, tableau des métiers, carte
  function showDlg(d) { dlg = d; const el = $('#vDlg'); const tN = talkN; talkN = null;
    el.innerHTML = `<h4>${esc(d.who)}</h4><div class="t">${md(d.text)}</div>${d.opts ? `<div class="o">${d.opts.map((o, i) => `<button data-o="${i}"><b>${i + 1}</b>${esc(o)}</button>`).join('')}</div>` : `<div class="x">${TOUCH ? 'Touche pour fermer' : 'E ou Échap pour fermer'}</div>`}`;
    el.style.display = 'block'; el.querySelectorAll('[data-o]').forEach(b => b.onclick = e => { e.stopPropagation(); answer(+b.dataset.o, tN); });
    el.onclick = () => { if (!d.opts) hideDlg(); }; dlg.tN = tN; }
  function answer(o, tN) { if (!dlg || !dlg.opts) return; const t = tN !== undefined ? tN : dlg.tN; if (t) api.send({ t: 'mg', g: 'ville', a: 'talk', n: t, o }); else api.send({ t: 'mg', g: 'ville', a: 'ans', o }); dlg = null; $('#vDlg').style.display = 'none'; }
  function hideDlg() { dlg = null; $('#vDlg').style.display = 'none'; }
  function openBoard() { board = true; renderBoard(); $('#vBoard').style.display = 'block'; }
  function closeBoard() { board = false; $('#vBoard').style.display = 'none'; }
  function renderBoard() { const el = $('#vBoard'); if (!VS) { el.innerHTML = '<h3>📋 Tableau des métiers</h3><div class="vm">Chargement…</div>'; return; }
    const M = VS.me, J = Object.fromEntries(VS.jobs.map(j => [j.k, j])), hon = VS.bonus && J[VS.bonus];
    el.innerHTML = `<h3>📋 Tableau des métiers · Mairie</h3><div class="vm">${M.job ? `Tu es <b>${J[M.job].e} ${esc(J[M.job].n)}</b>.` : 'Tu es sans emploi : choisis un métier (ou fais des petits boulots au panneau du marché).'} Places limitées ; une place se libère après 3 jours sans travailler. ${hon ? `⭐ Aujourd'hui, <b>${hon.e} ${esc(hon.n)}</b> est à l'honneur (paie ×1,5).` : ''}</div>
      ${M.job === 'maire' ? `<div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap"><button class="vb pri" id="vbWork">💼 Service du maire</button>${M.canBonus ? `<select id="vbSel" class="vb">${VS.jobs.filter(j => j.k !== 'maire' && j.k !== 'casseur').map(j => `<option value="${j.k}">${j.e} ${esc(j.n)}</option>`).join('')}</select><button class="vb" id="vbBonus">⭐ Mettre à l'honneur</button>` : ''}</div>` : ''}
      <div class="vjbs">${VS.jobs.map(j => `<button class="vjb ${M.job === j.k ? 'mine' : ''} ${j.names.length >= j.places && M.job !== j.k ? 'full' : ''} ${VS.bonus === j.k ? 'hon' : ''}" data-j="${j.k}"><div class="e">${j.e}</div><b>${esc(j.n)}</b>${j.names.length}/${j.places} · ${j.pay ? j.pay + ' 🪙' : 'butin ?'}<div class="vm">${esc(j.names.join(', ') || 'libre')}</div><div class="vm">📍 ${j.k === 'casseur' ? 'portes arrière' : esc((SPOTS[JOBSPOT[j.k]] || [0, 0, ''])[2])}</div></button>`).join('')}</div>
      <div style="display:flex;gap:6px;margin-top:12px">${M.job ? '<button class="vb" id="vbQuit">Démissionner</button>' : ''}<button class="vb" id="vbClose">Fermer</button></div>`;
    const b = (id, f) => { const e = el.querySelector('#' + id); if (e) e.onclick = f; };
    b('vbClose', closeBoard); b('vbQuit', () => { api.send({ t: 'mg', g: 'ville', a: 'quit' }); }); b('vbWork', () => { closeBoard(); work(); }); b('vbBonus', () => api.send({ t: 'mg', g: 'ville', a: 'bonus', job: el.querySelector('#vbSel').value }));
    el.querySelectorAll('[data-j]').forEach(e => e.onclick = () => { const k = e.dataset.j; if (M.job === k) return; const j = J[k]; if (j.names.length >= j.places) return toast('Plus de place pour ce métier'); api.send({ t: 'mg', g: 'ville', a: 'take', job: k }); toast(`${j.e} Tu deviens ${j.n.toLowerCase()} !`); });
  }
  // carte (image pré-dessinée)
  const MAPC = document.createElement('canvas'); MAPC.width = MAPC.height = 1024; { const g = MAPC.getContext('2d'); const s = 1024 / 260, o = 130; g.fillStyle = '#2aa7cc'; g.fillRect(0, 0, 1024, 1024);
    for (const [x, z, w, d, c] of MAPR) { g.fillStyle = c; g.fillRect((x + o) * s, (z + o) * s, w * s, d * s); } }
  function mapLabels(g, s, o, big) { g.textAlign = 'center'; g.font = `800 ${big ? 15 : 11}px system-ui`; for (const [x, z, t] of LABELS) { const tw = g.measureText(t).width; g.fillStyle = 'rgba(15,20,40,.75)'; g.fillRect((x + o) * s - tw / 2 - 4, (z + o) * s - 10, tw + 8, 18); g.fillStyle = '#fff'; g.fillText(t, (x + o) * s, (z + o) * s + 4); } }
  function markers() { const l = []; if (me.job && JOBSPOT[me.job]) { const s = SPOTS[JOBSPOT[me.job]]; l.push([s[0], s[1], '#ffd84a', '💼']); } if (me.job === 'casseur') for (const h of Object.values(HEIST)) l.push([h[0], h[1], '#ff3b3b', '🦹']);
    if (!me.job) l.push([ANNONCES[0], ANNONCES[1], '#ffd84a', '📌']); l.push([SPOTS.mairie[0], SPOTS.mairie[1], '#ffffff', '📋']); if (mission) l.push([mission.x, mission.z, '#ffd84a', '📦']); if (alarm) l.push([alarm.x, alarm.z, '#ff3b3b', '🚨']); return l; }
  function renderMap() { const el = $('#vMap'); el.innerHTML = `<h3>🗺️ Carte de la ville</h3><canvas width="900" height="900"></canvas><div class="vm" style="margin-top:6px">💼 ton lieu de travail · 📋 tableau des métiers · 📦 livraison · 🚨 alarme · ⬆️ toi · points de couleur : les autres joueurs</div><div style="margin-top:8px"><button class="vb" id="vmClose">Fermer</button></div>`;
    const c = el.querySelector('canvas'), g = c.getContext('2d'), s = 900 / 260, o = 130; g.drawImage(MAPC, 0, 0, 900, 900); mapLabels(g, s, o, true);
    for (const ot of Object.values(others)) { g.fillStyle = '#ff5c8a'; g.beginPath(); g.arc((ot.x + o) * s, (ot.z + o) * s, 6, 0, 7); g.fill(); }
    for (const [x, z, col, e] of markers()) { g.font = '24px system-ui'; g.fillText(e, (x + o) * s, (z + o) * s + 8); }
    g.save(); g.translate((me.x + o) * s, (me.z + o) * s); g.rotate(-me.r + Math.PI); g.fillStyle = '#5865f2'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 10); g.lineTo(0, 5); g.lineTo(-10, 10); g.closePath(); g.fill(); g.stroke(); g.restore();
    el.querySelector('#vmClose').onclick = closeMap; }
  function openMap() { mapOpen = true; renderMap(); $('#vMap').style.display = 'block'; } function closeMap() { mapOpen = false; $('#vMap').style.display = 'none'; }
  const mini = $('#vMini'), mg = mini.getContext('2d');
  function drawMini() { const W = 300, s = 3.2; mg.save(); mg.clearRect(0, 0, W, W); mg.beginPath(); mg.arc(150, 150, 150, 0, 7); mg.clip(); mg.fillStyle = '#2aa7cc'; mg.fillRect(0, 0, W, W);
    mg.translate(150, 150); const fx = -Math.sin(yaw), fz = -Math.cos(yaw); mg.rotate(-Math.PI / 2 - Math.atan2(fz, fx)); mg.scale(s, s); mg.translate(-me.x, -me.z);
    mg.drawImage(MAPC, -130, -130, 260, 260); for (const ot of Object.values(others)) { mg.fillStyle = '#ff5c8a'; mg.beginPath(); mg.arc(ot.x, ot.z, 1.6, 0, 7); mg.fill(); }
    for (const n of NPCS) if (n.key) { mg.fillStyle = '#ffffff'; mg.beginPath(); mg.arc(n.x, n.z, 1.1, 0, 7); mg.fill(); }
    for (const [x, z, col] of markers()) { mg.fillStyle = col; mg.strokeStyle = '#111'; mg.lineWidth = .6; mg.beginPath(); mg.arc(x, z, 2.4, 0, 7); mg.fill(); mg.stroke(); }
    mg.restore(); mg.save(); mg.translate(150, 150); const rr = -Math.PI / 2 - Math.atan2(fz, fx); mg.rotate(rr + (-me.r + Math.PI)); mg.fillStyle = '#5865f2'; mg.strokeStyle = '#fff'; mg.lineWidth = 3; mg.beginPath(); mg.moveTo(0, -13); mg.lineTo(9, 9); mg.lineTo(0, 4); mg.lineTo(-9, 9); mg.closePath(); mg.fill(); mg.stroke(); mg.restore();
    mg.save(); mg.translate(150, 150); mg.rotate(rr); mg.fillStyle = '#fff'; mg.font = '900 26px system-ui'; mg.textAlign = 'center'; mg.fillText('N', 0, -118); mg.restore(); }
  function toast(t) { const el = $('#vToast'); el.querySelector('.vc').textContent = t; el.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => el.style.display = 'none', 3200); }

  // ================================================================ entrées clavier / souris / tactile
  const onKey = (e, down) => { if (!open) return; if (chatOpen) { if (down && e.key === 'Escape') closeChat(); return; }
    keys[e.code] = down; if (!down) return;
    if (dlg && dlg.opts && /^Digit[1-4]$/.test(e.code)) { answer(+e.code.slice(5) - 1); e.preventDefault(); return; }
    if (e.code === 'KeyE' || e.code === 'Space') { e.preventDefault(); if (dlg && !dlg.opts) return hideDlg(); if (board) return closeBoard(); const n = nearest(); if (n) n.act(); }
    else if (e.key === 'm' || e.key === 'M' || e.code === 'Tab') { e.preventDefault(); mapOpen ? closeMap() : openMap(); }
    else if (e.key === 'Escape') { if (dlg) hideDlg(); else if (board) closeBoard(); else if (mapOpen) closeMap(); }
    else if (e.key === 'Enter') { e.preventDefault(); openChat(); } };
  const kd = e => onKey(e, true), ku = e => onKey(e, false);
  function openChat() { chatOpen = true; $('#vChat').style.display = 'block'; const i = $('#vChatIn'); i.value = ''; i.focus(); for (const k in keys) keys[k] = false; }
  function closeChat() { chatOpen = false; $('#vChat').style.display = 'none'; $('#vChatIn').blur(); }
  $('#vChatIn').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { const t = e.target.value.trim(); if (t) { api.send({ t: 'mg', g: 'ville', a: 'say', text: t }); say(api.me(), t); } closeChat(); } else if (e.key === 'Escape') closeChat(); };
  let drag = null; const cvs = renderer.domElement;
  cvs.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && joy.id === e.pointerId) return; drag = { x: e.clientX, id: e.pointerId, moved: 0 }; });
  window.addEventListener('pointermove', e => { if (drag && e.pointerId === drag.id) { const dx = e.clientX - drag.x; drag.x = e.clientX; drag.moved += Math.abs(dx); yaw -= dx * .006; } });
  window.addEventListener('pointerup', e => { if (drag && e.pointerId === drag.id) drag = null; });
  cvs.addEventListener('wheel', e => { camD = clamp(camD + e.deltaY * .02, 14, 60); e.preventDefault(); }, { passive: false });
  // joystick
  const jEl = $('#vJoy'), jK = jEl.querySelector('i');
  jEl.addEventListener('pointerdown', e => { joy.on = true; joy.id = e.pointerId; try { jEl.setPointerCapture(e.pointerId); } catch { } moveJoy(e); e.stopPropagation(); });
  jEl.addEventListener('pointermove', e => { if (joy.on && e.pointerId === joy.id) moveJoy(e); });
  const endJoy = () => { joy.on = false; joy.x = joy.y = 0; jK.style.transform = ''; }; jEl.addEventListener('pointerup', endJoy); jEl.addEventListener('pointercancel', endJoy);
  function moveJoy(e) { const r = jEl.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; jK.style.transform = `translate(${x * 40}px,${y * 40}px)`; }
  $('#vRunB').onclick = () => { me.run = !me.run; $('#vRunB').classList.toggle('pri', me.run); };
  $('#vActB').onclick = () => { if (dlg && !dlg.opts) return hideDlg(); const n = nearest(); if (n) n.act(); else toast('Approche-toi de quelqu\'un ou d\'une porte'); };
  $('#vSayB').onclick = () => openChat();
  $('#vQuit').onclick = () => close(); $('#vMapB').onclick = () => mapOpen ? closeMap() : openMap(); $('#vBoardB').onclick = () => board ? closeBoard() : openBoard(); mini.onclick = () => openMap();
  if (TOUCH) { jEl.style.display = 'block'; $('#vTouchB').style.display = 'flex'; }
  if (innerWidth < 700) { $('#vBoardB').textContent = '📋'; $('#vQuit').textContent = '✕'; }

  // ================================================================ bulles de discussion
  function say(id, text) { const g = id === api.me() ? me.g : others[id] && others[id].g; if (!g) return; if (g.userData.bub) g.remove(g.userData.bub); const b = bubbleSprite(text); g.add(b); g.userData.bub = b; g.userData.bubT = performance.now() + 6000; }

  // ================================================================ boucle
  let last = performance.now(), frameN = 0, wasNight = null;
  function step() { raf = requestAnimationFrame(step); const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now; frameN++;
    // déplacement
    let ix = 0, iz = 0; if (!chatOpen && !board && !mapOpen) { if (keys.KeyW || keys.ArrowUp) iz -= 1; if (keys.KeyS || keys.ArrowDown) iz += 1; if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1; if (joy.on) { ix += joy.x; iz += joy.y; } }
    const run = me.run || keys.ShiftLeft || keys.ShiftRight || (joy.on && Math.hypot(joy.x, joy.y) > .95 && false);
    const il = Math.hypot(ix, iz); let speed = 0;
    if (il > .05 && !(dlg && dlg.opts)) { ix /= Math.max(1, il); iz /= Math.max(1, il); const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const wx = rx * ix + fx * -iz, wz = rz * ix + fz * -iz; speed = (run ? 8.5 : 4.2) * Math.min(1, il); const nx = me.x + wx * speed * dt, nz = me.z + wz * speed * dt;
      if (free(nx, nz)) { me.x = nx; me.z = nz; } else if (free(nx, me.z)) me.x = nx; else if (free(me.x, nz)) me.z = nz; else speed = 0;
      const tr = Math.atan2(wx, wz); let d = tr - me.r; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; me.r += d * Math.min(1, dt * 12);
      if (dlg && !dlg.opts) hideDlg(); }
    if (me.g) { me.g.position.set(me.x, groundY(me.x, me.z) + (me.x > 99 && Math.abs(me.z + 20) < 2.6 ? -.22 : 0) * 0, me.z); me.g.rotation.y = me.r; animHuman(me.g, speed, dt); }
    // envoi de la position
    const moved = !lastSent || Math.hypot(me.x - lastSent[0], me.z - lastSent[1]) > .08 || Math.abs(me.r - lastSent[2]) > .1;
    if ((moved && now - lastSend > 140) || now - lastSend > 3000) { lastSend = now; lastSent = [me.x, me.z, me.r]; api.send({ t: 'mg', g: 'ville', a: 'pos', x: me.x, z: me.z, r: me.r, m: speed > 5 ? 2 : speed > .1 ? 1 : 0, f: moved ? 0 : 1 }); }
    // autres joueurs
    for (const [id, o] of Object.entries(others)) { if (now - o.last > 13000) { dropOther(id); continue; } const k = Math.min(1, dt * 10); const px = o.x, pz = o.z; o.x = lerp(o.x, o.tx, k); o.z = lerp(o.z, o.tz, k);
      let d = o.tr - o.r; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; o.r += d * k; const sp = Math.hypot(o.x - px, o.z - pz) / dt;
      o.g.position.set(o.x, groundY(o.x, o.z), o.z); o.g.rotation.y = o.r; animHuman(o.g, o.m === 0 && sp < .3 ? 0 : Math.max(sp, o.m === 2 ? 8 : 4), dt); }
    // bulles
    for (const g of [me.g, ...Object.values(others).map(o => o.g)]) if (g && g.userData.bub && now > g.userData.bubT) { g.remove(g.userData.bub); g.userData.bub = null; }
    // PNJ
    for (const n of NPCS) { const near = Math.hypot(n.x - me.x, n.z - me.z) < 3.2; if (n.sp && !(n.pause > now) && !near) n.d += dt * n.sp * (n.rev ? -1 : 1);
      const q = pathPos(n.path, n.d); n.x = q.x; n.z = q.z; n.g.position.set(q.x, groundY(q.x, q.z), q.z);
      if (near) { const t = Math.atan2(me.x - n.x, me.z - n.z); n.g.rotation.y = t; } else n.g.rotation.y = q.r + (n.rev ? Math.PI : 0);
      animHuman(n.g, n.sp && !(n.pause > now) && !near ? n.sp : 0, dt); if (!n.key) n.g.children[n.g.children.length - 1].visible = near; }
    // voitures (s'arrêtent devant le joueur)
    for (const c of CARS) { const q = pathPos(c.route, c.d); const fx = Math.sin(q.r), fz = Math.cos(q.r); const dx = me.x - q.x, dz = me.z - q.z; const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
      let block = ahead > 0 && ahead < 7 && side < 1.8; for (const o of Object.values(others)) { const ox = o.x - q.x, oz = o.z - q.z; const a2 = ox * fx + oz * fz; if (a2 > 0 && a2 < 7 && Math.abs(ox * fz - oz * fx) < 1.8) block = true; }
      for (const c2 of CARS) if (c2 !== c && c2.route === c.route) { const q2 = pathPos(c2.route, c2.d); const ox = q2.x - q.x, oz = q2.z - q.z; const a2 = ox * fx + oz * fz; if (a2 > 0 && a2 < 7 && Math.abs(ox * fz - oz * fx) < 1.5) block = true; }
      c.cur = lerp(c.cur, block ? 0 : c.v, Math.min(1, dt * (block ? 6 : 1.5))); c.d += c.cur * dt; c.g.position.set(q.x, 0, q.z); let dr = q.r - c.g.rotation.y; while (dr > Math.PI) dr -= 2 * Math.PI; while (dr < -Math.PI) dr += 2 * Math.PI; c.g.rotation.y += dr * Math.min(1, dt * 8); }
    // mer et bateaux
    if (frameN % 2 === 0) { const p = seaG.attributes.position.array, t = now / 1000; for (let i = 0; i < p.length; i += 3) p[i + 1] = seaBase[i + 1] + Math.sin(seaBase[i] * .08 + t * 1.3) * .25 + Math.cos(seaBase[i + 2] * .1 + t * .9) * .2; seaG.attributes.position.needsUpdate = true; seaG.computeVertexNormals(); }
    BOATS.forEach((b, i) => { b.position.y = -.35 + Math.sin(now / 900 + i) * .15; b.rotation.z = Math.sin(now / 1100 + i) * .05; });
    // jour / nuit (horloge commune à tous)
    const T = Date.now() / 1000 / DAY_LEN, hour = hourOverride !== null ? hourOverride : ((T % 1) * 24 + 8) % 24, day = DAYS[Math.floor(T + 8 / 24) % 7];
    const sunA = (hour - 6) / 12 * Math.PI, dayK = clamp(Math.sin(sunA) * 1.6, 0, 1), dusk = clamp(1 - Math.abs(hour - 18.5) / 1.6, 0, 1) + clamp(1 - Math.abs(hour - 6.5) / 1.4, 0, 1);
    const A = api.amb ? api.amb() : {}; const wet = A.rain ? .35 : 0;
    const sky = new THREE.Color('#0c1430').lerp(new THREE.Color(wet ? '#a9b9c6' : '#8fd3f2'), dayK).lerp(new THREE.Color('#ff9a6a'), dusk * .45);
    scene.background.copy(sky); scene.fog.color.copy(sky); hemi.intensity = .45 + dayK * .7; hemi.color.set(dayK > .4 ? '#dff3ff' : '#8fa8ff'); sun.intensity = .15 + dayK * (2.1 - wet * 2); sun.color.set(dusk > .3 ? '#ffc48a' : '#fff3dc');
    sun.position.set(me.x + Math.cos(sunA) * 60, 20 + Math.sin(Math.max(.2, sunA)) * 70, me.z + 30); sun.target.position.set(me.x, 0, me.z);
    const night = dayK < .35; if (night !== wasNight) { wasNight = night; glowMat.color.set(night ? '#ffd27a' : '#ffffff'); halos.material.opacity = night ? .6 : 0; }
    glowMat.color.set(night ? '#ffd27a' : '#ffffff');
    // pluie / neige
    updatePrecip(A, dt, now);
    // repères (livraison, alarme, lieu de travail)
    updateBeacons(now);
    // caméra
    camTarget.lerp(new THREE.Vector3(me.x, 1, me.z), Math.min(1, dt * 6)); const ch = camD * .78, cr = camD * .62;
    camera.position.set(camTarget.x + Math.sin(yaw) * cr, ch, camTarget.z + Math.cos(yaw) * cr); camera.lookAt(camTarget);
    renderer.render(scene, camera);
    // HUD (pas à chaque image)
    if (frameN % 6 === 0) hud(hour, day);
    if (frameN % 3 === 0) drawMini();
  }
  // ---- pluie
  const DROPS = 900; const rainG = new THREE.BufferGeometry(); const rainP = new Float32Array(DROPS * 6); rainG.setAttribute('position', new THREE.BufferAttribute(rainP, 3));
  const rain = new THREE.LineSegments(rainG, new THREE.LineBasicMaterial({ color: '#cfe3ff', transparent: true, opacity: .55 })); rain.frustumCulled = false; scene.add(rain); rain.visible = false;
  for (let i = 0; i < DROPS; i++) { rainP[i * 6] = (Math.random() - .5) * 70; rainP[i * 6 + 1] = Math.random() * 30; rainP[i * 6 + 2] = (Math.random() - .5) * 70; }
  function updatePrecip(A, dt, now) { const on = !!(A.rain || A.snow); rain.visible = on; if (!on) return; rain.material.color.set(A.snow ? '#ffffff' : '#cfe3ff'); const sp = A.snow ? 3 : 32, len = A.snow ? .15 : .9;
    for (let i = 0; i < DROPS; i++) { const o = i * 6; rainP[o + 1] -= sp * dt; if (A.snow) rainP[o] += Math.sin(now / 700 + i) * dt * .6; if (rainP[o + 1] < 0) { rainP[o] = (Math.random() - .5) * 70; rainP[o + 1] = 25 + Math.random() * 8; rainP[o + 2] = (Math.random() - .5) * 70; }
      rainP[o + 3] = rainP[o] + (A.snow ? .1 : .25); rainP[o + 4] = rainP[o + 1] - len; rainP[o + 5] = rainP[o + 2]; }
    rain.position.set(me.x, 0, me.z); rainG.attributes.position.needsUpdate = true; }
  // ---- colonnes lumineuses
  const beamG = new THREE.CylinderGeometry(1.1, 1.1, 40, 16, 1, true); const ringG = new THREE.RingGeometry(1.4, 1.9, 32).rotateX(-Math.PI / 2);
  function beacon(col) { const g = new THREE.Group(); const b = new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .25, depthWrite: false, side: THREE.DoubleSide })); b.position.y = 20; const r = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .85, depthWrite: false })); r.position.y = .3; g.add(b, r); g.visible = false; scene.add(g); return g; }
  const BEAM = { work: beacon('#ffd84a'), mis: beacon('#ffd84a'), alarm: beacon('#ff3b3b'), h1: beacon('#ff3b3b'), h2: beacon('#ff3b3b') };
  function updateBeacons(now) { const pulse = .6 + .4 * Math.sin(now / 250); const set = (b, on, x, z) => { b.visible = on; if (on) { b.position.set(x, groundY(x, z), z); b.children[1].scale.setScalar(.85 + .25 * pulse); } };
    const J = me.job; const ready = VS && !VS.me.jail && VS.me.n < VS.me.max && VS.me.next <= Date.now();
    const ws = J && JOBSPOT[J] ? SPOTS[JOBSPOT[J]] : !J ? ANNONCES : null; set(BEAM.work, !!ws && ready && !mission, ws ? ws[0] : 0, ws ? ws[1] : 0);
    set(BEAM.mis, !!mission, mission ? mission.x : 0, mission ? mission.z : 0);
    if (alarm && Date.now() > alarm.end + 1500) alarm = null; set(BEAM.alarm, !!alarm, alarm ? alarm.x : 0, alarm ? alarm.z : 0);
    set(BEAM.h1, J === 'casseur' && ready, HEIST.banque[0], HEIST.banque[1]); set(BEAM.h2, J === 'casseur' && ready, HEIST.epicerie[0], HEIST.epicerie[1]); }
  // ---- HUD
  function hud(hour, day) {
    const P = api.prof(api.me()) || {}; $('#vCoins').textContent = `🪙 ${P.coins || 0}`;
    const J = me.job; $('#vJob').textContent = J ? `${JOBE[J]} ${JOBN[J]}` : '🧹 Sans emploi';
    const h = Math.floor(hour), mi = Math.floor((hour - h) * 60); $('#vClockT').textContent = `${day} ${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
    let m = ''; const dist = (x, z) => Math.round(Math.hypot(x - me.x, z - me.z));
    if (heistEnd > Date.now()) m = `🦹 Braquage en cours… reste près de la porte : ${Math.ceil((heistEnd - Date.now()) / 1000)} s`;
    else if (alarm) m = `🚨 Alarme à ${alarm.where} ! Attrape le casseur : ${Math.max(0, Math.ceil((alarm.end - Date.now()) / 1000))} s · ${dist(alarm.x, alarm.z)} m`;
    else if (mission) m = `📦 Livraison → ${mission.addr} · ${dist(mission.x, mission.z)} m`;
    else if (VS) { const M = VS.me; if (M.jail) m = `🚔 En cellule encore ${Math.ceil((M.jail - Date.now()) / 60e3)} min`; else if (M.n >= M.max) m = '😴 Journée de travail terminée, profite de la ville !';
      else if (M.next > Date.now()) m = `⏳ Prochain service dans ${Math.ceil((M.next - Date.now()) / 60e3)} min`;
      else if (J === 'casseur') m = '🦹 Va derrière la banque ou l\'épicerie (colonnes rouges)'; else if (J && JOBSPOT[J]) { const s = SPOTS[JOBSPOT[J]]; m = `💼 Service prêt : va à ${s[2]} · ${dist(s[0], s[1])} m`; } else m = '📋 Trouve un métier au tableau de la mairie, ou un petit boulot au marché'; }
    $('#vMis').innerHTML = m ? `<span class="vc">${esc(m)}</span>` : '';
    const n = !dlg && !board && !mapOpen ? nearest() : null; const pr = $('#vPrompt'); if (n) { pr.style.display = 'block'; pr.querySelector('.vc').innerHTML = `${TOUCH ? '✋' : '<kbd>E</kbd>'} ${esc(n.label)}`; } else pr.style.display = 'none';
  }
  function resize() { const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 55 : 42; camera.updateProjectionMatrix(); }

  // ================================================================ réseau
  function onMsg(m) {
    if (m.t === 'vall') { for (const [id, x, z, r, j] of m.l) upsertOther(id, x, z, r, 0, j); return; }
    if (m.t === 'vp') { upsertOther(m.id, m.x, m.z, m.r, m.m, m.j); return; }
    if (m.t === 'vleave') { dropOther(m.id); return; }
    if (m.t === 'vsay') { say(m.id, m.text); return; }
    if (m.t === 'valarm') { if (m.off) { alarm = null; return; } alarm = { x: m.x, z: m.z, where: m.where, end: m.end }; toast(`🚨 Alarme à ${m.where} ! Fonce attraper le casseur !`); return; }
    if (m.t === 'ville') { VS = m.s; const nj = VS.me.job || null; if (nj !== me.job) { me.job = nj; makeMe(); }
      if (VS.me.mis !== undefined && !(m.dlg && 'mis' in m.dlg)) mission = VS.me.mis; if (m.dlg) { if ('mis' in m.dlg) mission = m.dlg.mis; if (m.dlg.heist) heistEnd = m.dlg.heist; else if (/Coup réussi|Attrapé|fui/.test(m.dlg.who)) heistEnd = 0; showDlg(m.dlg); }
      if (board) renderBoard(); }
  }
  // ================================================================ ouverture / fermeture
  function openV() { if (open) return; open = true; document.body.appendChild(root); resize(); addEventListener('resize', resize); addEventListener('keydown', kd); addEventListener('keyup', ku);
    if (!me.g) makeMe(); last = performance.now(); step(); api.send({ t: 'mg', g: 'ville', a: 'pos', x: me.x, z: me.z, r: me.r, m: 0, f: 1 }); api.send({ t: 'mg', g: 'ville', a: 'sync' });
    setTimeout(() => { const l = $('#vLoad'); if (l) l.remove(); }, 300); if (!api.seen()) setTimeout(() => showDlg({ who: '🌴 Bienvenue en ville !', text: `Déplace-toi avec ${TOUCH ? 'le joystick' : '**ZQSD** (ou les flèches), **Maj** pour courir'}. Va au **tableau des métiers** devant la mairie pour choisir un travail, parle aux habitants avec ${TOUCH ? '✋' : '**E**'}, et suis les colonnes jaunes. Les autres joueurs se baladent avec toi !` }), 600); }
  function close() { if (!open) return; open = false; cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('keydown', kd); removeEventListener('keyup', ku); for (const k in keys) keys[k] = false;
    api.send({ t: 'mg', g: 'ville', a: 'leave' }); for (const id of Object.keys(others)) dropOther(id); root.remove(); api.onClose && api.onClose(); }
  return { open: openV, close, onMsg, isOpen: () => open, _dbg: () => ({ me, others, mission, alarm, VS, yaw, nearest: nearest() && nearest().label, npcs: NPCS.map(n => [n.n, n.x, n.z]), coll: COLL.length, cars: CARS.length, setPos: (x, z) => { me.x = x; me.z = z; camTarget.set(x, 1, z); }, setHour: h => { hourOverride = h; }, setYaw: y => { yaw = y; }, setD: d => { camD = d; } }) };
}
