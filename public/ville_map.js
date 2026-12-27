// 🏝️ Plan des îles de la ville : partagé par le serveur (src/ville.js) et le client 3D (public/ville3d.js).
// Trois îles aux formes arrondies et irrégulières, reliées par des ponts :
//   • l'île du Centre (travail : mairie, commerces, port, plage du sud),
//   • l'île des Flamboyants (habitation : tous les terrains à bâtir, à l'ouest),
//   • l'île du Circuit (au nord).
// Repère : x vers l'est, z vers le sud (comme dans le jeu), en mètres.

// courbe fermée lissée (Catmull-Rom) passant par des points de contrôle dessinés à la main
function smooth(ctrl, per = 8) {
  const out = [], n = ctrl.length;
  for (let i = 0; i < n; i++) {
    const p0 = ctrl[(i - 1 + n) % n], p1 = ctrl[i], p2 = ctrl[(i + 1) % n], p3 = ctrl[(i + 2) % n];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => .5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([+f(p0[0], p1[0], p2[0], p3[0]).toFixed(2), +f(p0[1], p1[1], p2[1], p3[1]).toFixed(2)]);
    }
  }
  return out;
}

function smoothOpen(ctrl, per = 8) { const ext = [ctrl[0], ...ctrl, ctrl[ctrl.length - 1]], out = [];
  for (let i = 1; i < ext.length - 2; i++) { const [p0, p1, p2, p3] = [ext[i - 1], ext[i], ext[i + 1], ext[i + 2]]; for (let k = 0; k < per; k++) { const t = k / per, t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => .5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); out.push([+f(p0[0], p1[0], p2[0], p3[0]).toFixed(2), +f(p0[1], p1[1], p2[1], p3[1]).toFixed(2)]); } }
  out.push(ctrl[ctrl.length - 1]); return out; }

export const ISLANDS = {
  // mélange inspiré de la Guadeloupe : l'île du Centre façon Grande-Terre (ville en damier près du port, plages au sud,
  // longue pointe à l'est comme la Pointe des Châteaux), l'île des Flamboyants façon Basse-Terre (plus haute, avec un volcan au milieu
  // et une route qui en fait le tour), séparées par un étroit bras de mer façon Rivière Salée qui s'ouvre au nord sur une baie (Grand Cul-de-Sac).
  centre: smooth([[0, -114], [30, -118], [60, -112], [88, -108], [104, -96], [110, -70], [106, -44], [102, -24], [104, -6], [110, 20], [118, 37], [142, 43], [166, 45], [186, 49], [190, 55], [184, 60], [160, 61], [134, 63], [117, 72], [121, 90], [114, 106], [100, 116], [70, 118], [40, 121], [10, 120], [-20, 122], [-50, 118], [-80, 116], [-102, 106], [-110, 84], [-108, 60], [-112, 36], [-108, 14], [-106, 0], [-110, -14], [-111, -32], [-104, -50], [-101, -70], [-99, -90], [-86, -106], [-56, -112], [-26, -116]]),
  flamboyants: smooth([[-134, -4], [-129, -24], [-140, -46], [-148, -70], [-166, -92], [-186, -104], [-206, -116], [-230, -110], [-252, -106], [-268, -88], [-284, -74], [-283, -50], [-292, -30], [-288, -4], [-293, 22], [-287, 46], [-291, 70], [-280, 92], [-268, 108], [-262, 128], [-244, 140], [-224, 132], [-204, 136], [-184, 126], [-166, 118], [-150, 100], [-142, 80], [-134, 62], [-138, 40], [-129, 16]]),
  circuit: smooth([[0, -121], [30, -127], [58, -130], [74, -146], [84, -170], [76, -194], [60, -214], [30, -226], [0, -230], [-34, -224], [-62, -216], [-80, -196], [-86, -170], [-76, -146], [-52, -128], [-26, -124]]),
};
// ponts / digues (rectangles x0, z0, x1, z1)
export const BRIDGES = [[-5.6, -124, 5.6, -106], [-136, -4.8, -100, 4.8]];

export function inPoly(P, x, z) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; }
export function onLand(x, z) { return BRIDGES.some(([a, b, c, d]) => x >= a && x <= c && z >= b && z <= d) || Object.values(ISLANDS).some(P => inPoly(P, x, z)); }
export function islandOf(x, z) { for (const [k, P] of Object.entries(ISLANDS)) if (inPoly(P, x, z)) return k; return null; }

// 🛣️ routes courbes (lissées) : boucle de l'île des Flamboyants, bretelle du pont, corniche de l'île du Centre
export const HAB_LOOP = smooth([[-151, 0], [-152, -30], [-162, -58], [-184, -80], [-214, -88], [-242, -78], [-260, -50], [-264, -14], [-264, 22], [-260, 58], [-244, 90], [-216, 104], [-186, 98], [-164, 80], [-154, 52], [-151, 26]], 10);
export const VOLCAN = { x: -208, z: 8, r: 27, h: 40 }; // « La Soufrière » au milieu de l'île des Flamboyants
export const CURVES = [
  { pts: HAB_LOOP, closed: true, w: 8 },
  { pts: [[-86, 0], [-110, 0], [-136, 0], [-145, 1], [-151, 2]], closed: false, w: 8 },
  // corniche de l'île du Centre : suit la côte au nord, à l'ouest et à l'est, et rejoint la rue du sud (z = 80)
  { pts: smoothOpen([[-86, 80], [-97, 66], [-101, 40], [-99, 0], [-102, -38], [-95, -70], [-88, -94], [-60, -101], [-20, -100], [20, -101], [56, -100], [76, -95], [80, -88]], 8), closed: false, w: 8 }, // corniche ouest et nord (à l'est, c'est le port : on reprend la rue x = 80)
  // route de la Pointe : depuis la rue z = 40 jusqu'au bout de la longue pointe de l'est
  { pts: smoothOpen([[86, 40], [100, 44], [118, 50], [140, 52], [162, 53], [178, 54]], 6), closed: false, w: 7 },
];

// 🏠 terrains à bâtir, tous sur l'île des Flamboyants, posés le long de la boucle et tournés vers la route.
// L'ordre (= numéro du terrain) ne doit jamais changer : les maisons achetées sont enregistrées par numéro.
// 0-5 : rue des Flamboyants (intérieur de la boucle, 1500 🪙), 6-13 : boulevard du Lagon (côté mer, 3000 🪙), 14-19 : plage (4500 🪙).
function lotsAlong(L) {
  const n = L.length, seg = [], cum = [0]; for (let i = 0; i < n; i++) { const a = L[i], b = L[(i + 1) % n]; seg.push(Math.hypot(b[0] - a[0], b[1] - a[1])); cum.push(cum[i] + seg[i]); }
  const tot = cum[n], at = s => { s = ((s % tot) + tot) % tot; let i = 0; while (cum[i + 1] < s) i++; const k = (s - cum[i]) / (seg[i] || 1), a = L[i], b = L[(i + 1) % n]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (b[0] - a[0]) / (seg[i] || 1), (b[1] - a[1]) / (seg[i] || 1)]; };
  let A = 0; for (let i = 0, j = n - 1; i < n; j = i++) A += (L[j][0] + L[i][0]) * (L[j][1] - L[i][1]); const o = A > 0 ? 1 : -1; // côté extérieur
  const out = { outer: [], inner: [], beach: [] }, P = ISLANDS.flamboyants, ok = (cx, cz, r) => [[1, 1], [1, -1], [-1, 1], [-1, -1], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]].every(([u, v]) => inPoly(P, cx + u * r, cz + v * r));
  const free = (list, cx, cz, m) => list.every(l => Math.hypot(l.cx - cx, l.cz - cz) >= m);
  for (let s = 6; s < tot; s += 1) { const [x, z, tx, tz] = at(s), nx = -tz * o, nz = tx * o; if (Math.hypot(x + 151, z) < 16) continue; // pas devant la bretelle du pont
    const all = [...out.outer, ...out.inner, ...out.beach];
    const bcx = x + nx * 11.5, bcz = z + nz * 11.5; // terrain de plage (côté mer, à l'ouest)
    if (x < -238 && ok(bcx, bcz, 9) && free(all, bcx, bcz, 15)) { out.beach.push({ cx: bcx, cz: bcz, rot: Math.atan2(-nx, -nz) }); continue; }
    const ocx = x + nx * 11, ocz = z + nz * 11; if (x >= -238 && ok(ocx, ocz, 8.6) && free(all, ocx, ocz, 14)) out.outer.push({ cx: ocx, cz: ocz, rot: Math.atan2(-nx, -nz) });
    const icx = x - nx * 11, icz = z - nz * 11; if (Math.hypot(icx - VOLCAN.x, icz - VOLCAN.z) > VOLCAN.r + 10 && free([...out.outer, ...out.inner, ...out.beach], icx, icz, 14) && L.every(q => Math.hypot(q[0] - icx, q[1] - icz) > 10.5)) out.inner.push({ cx: icx, cz: icz, rot: Math.atan2(nx, nz) }); }
  return out;
}
const SLOTS = lotsAlong(HAB_LOOP);
const door = (l, d) => ({ ...l, x: +(l.cx + Math.sin(l.rot) * d).toFixed(2), z: +(l.cz + Math.cos(l.rot) * d).toFixed(2) });
const pick = (L, m) => Array.from({ length: m }, (_, k) => L[Math.round(k * (L.length - 1) / (m - 1))]); // répartis sur toute la boucle
export const LOTS = [];
pick(SLOTS.inner, 6).forEach((l, k) => LOTS.push({ ...door(l, 5), addr: `${2 + k * 2} rue des Flamboyants` }));
pick(SLOTS.outer, 8).forEach((l, k) => LOTS.push({ ...door(l, 5), prem: true, addr: `${1 + k * 2} boulevard du Lagon` }));
pick(SLOTS.beach, 6).forEach((l, k) => LOTS.push({ ...door(l, 5.5), beach: true, addr: `${1 + k * 2} plage des Raisins-Clairs` }));
export const SLOT_COUNT = { inner: SLOTS.inner.length, outer: SLOTS.outer.length, beach: SLOTS.beach.length };
export const lotPrice = h => h.beach ? 4500 : h.prem ? 3000 : 1500;
