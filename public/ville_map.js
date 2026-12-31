// 🏝️ Plan des îles de la ville : partagé par le serveur (src/ville.js) et le client 3D (public/ville3d.js).
// Une grande île longue : volcan et tour du volcan à l'ouest, quartier des Flamboyants, centre-ville et port, circuit à l'est.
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
  // une grande île longue (ouest-est), façon Basse-Terre : à l'ouest le gros volcan (La Soufrière) avec la route du tour du volcan,
  // puis le quartier des Flamboyants (rues qui tournent, pas de quadrillage) et le boulevard du Lagon au sud,
  // le centre-ville historique (petit quadrillage façon Pointe-à-Pitre) et sa darse du port, et le circuit sur la pointe est
  ile: smooth([[-485, -10], [-478, -55], [-455, -92], [-415, -112], [-365, -120], [-315, -112], [-275, -106], [-240, -113], [-200, -119], [-160, -115], [-130, -110], [-108, -118], [-80, -122], [-40, -118], [0, -120], [40, -118], [78, -118], [100, -120],
    [105, -82], [105, -45], [106, -12], [114, 5], [130, 9], [146, 3], [151, -22], [150, -62], [154, -100], [170, -112], [205, -100], [250, -92], [300, -86], [334, -70], [352, -40], [362, -5], [358, 30], [346, 60], [322, 80],
    [290, 86], [240, 84], [190, 82], [150, 82], [126, 94], [116, 110], [90, 118], [50, 121], [10, 120], [-30, 122], [-70, 118], [-104, 114], [-130, 113], [-170, 112], [-210, 115], [-250, 113], [-290, 110], [-330, 113], [-370, 110], [-415, 98], [-455, 72], [-478, 36]], 6),
};
export const BRIDGES = []; // pas de pont : tout est sur la même île

export function inPoly(P, x, z) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j], xi = a[0], zi = a[1], xj = b[0], zj = b[1]; /* sans déstructuration : appelé à chaque image */ if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; }
const ISL = Object.values(ISLANDS);
export function onLand(x, z) { if (BRIDGES.length && BRIDGES.some(([a, b, c, d]) => x >= a && x <= c && z >= b && z <= d)) return true; for (let i = 0; i < ISL.length; i++) if (inPoly(ISL[i], x, z)) return true; return false; }
export function islandOf(x, z) { for (const [k, P] of Object.entries(ISLANDS)) if (inPoly(P, x, z)) return k; return null; }

// ⛰️ « La Soufrière » : gros volcan à l'ouest, avec la route qui en fait le tour
export const VOLCAN = { x: -370, z: -4, r: 60, h: 62 };
export const TOUR_VOLCAN = smooth(Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2, w = 1 + .05 * Math.sin(a * 3 + 1); return [+(VOLCAN.x + Math.cos(a) * 86 * w).toFixed(1), +(VOLCAN.z + Math.sin(a) * 80 * w).toFixed(1)]; }), 8);
const ringAt = deg => { let best = TOUR_VOLCAN[0], bd = 1e9; const a = deg * Math.PI / 180, tx = VOLCAN.x + Math.cos(a) * 200, tz = VOLCAN.z + Math.sin(a) * 200; for (const p of TOUR_VOLCAN) { const ang = Math.atan2(p[1] - VOLCAN.z, p[0] - VOLCAN.x), d = Math.abs(((ang - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (d < bd) { bd = d; best = p; } } return best; };
// 🏁 le circuit (dessiné autour de l'origine historique, décalé sur la pointe est)
export const CIRCUIT_OFF = [240, 160];

// 🛣️ routes courbes
export const CURVES = [
  { pts: TOUR_VOLCAN, closed: true, w: 8, name: 'route du Tour du Volcan' },
  // route des Flamboyants : du centre-ville au tour du volcan
  { pts: smoothOpen([[-80, 0], [-112, 3], [-142, 9], [-176, 5], [-212, -5], [-248, -8], ringAt(0)], 8), closed: false, w: 8, name: 'route des Flamboyants' },
  // corniche du centre : suit la côte au nord et à l'ouest, et rejoint la rue du sud (z = 80)
  { pts: smoothOpen([[-80, 80], [-92, 76], [-97, 66], [-101, 40], [-99, 0], [-102, -38], [-95, -70], [-88, -94], [-60, -101], [-20, -100], [20, -101], [56, -100], [74, -96], [80, -88], [80, -80]], 8), closed: false, w: 8, name: 'corniche' },
  // route de la Pointe : longe la côte sud jusqu'à la pointe des Châteaux, passe devant le circuit
  { pts: smoothOpen([[86, 40], [104, 46], [126, 56], [160, 62], [200, 64], [240, 66], [285, 66], [318, 62]], 6), closed: false, w: 7, name: 'route de la Pointe' },
  // rue des Flamboyants : rue de quartier qui serpente au nord de la route principale et y revient
  { pts: smoothOpen([[-128, 7], [-134, -24], [-150, -52], [-178, -70], [-212, -74], [-240, -58], [-256, -32], [-254, -8]], 8), closed: false, w: 7, name: 'rue des Flamboyants' },
  // boulevard du Lagon : longe le lagon au sud, jusqu'au tour du volcan
  { pts: smoothOpen([[-97, 68], [-122, 82], [-160, 86], [-200, 88], [-240, 85], [-272, 74], ringAt(32)], 8), closed: false, w: 8, name: 'boulevard du Lagon' },
  // accès au circuit depuis la route de la Pointe
  { pts: [[233, 66], [233, 46], [233, 26]], closed: false, w: 8, name: 'accès circuit' },
];

// 🏠 terrains à bâtir posés le long des rues, tournés vers la route.
// L'ordre (= numéro du terrain) ne doit jamais changer : les maisons achetées sont enregistrées par numéro.
// 0-5 : rue des Flamboyants (1500 🪙), 6-13 : boulevard du Lagon, côté lagon (3000 🪙), 14-19 : plage des Raisins-Clairs, au pied du volcan (4500 🪙).
const RP = CURVES.flatMap(C => C.pts);
const roadDist = (x, z) => { let d = 1e9; for (const [px, pz] of RP) d = Math.min(d, (px - x) ** 2 + (pz - z) ** 2); return Math.sqrt(d); };
function slotsAlong(C, off, want, rad, gap) {
  const L = C.pts, n = L.length, m = C.closed ? n : n - 1, out = [], P = ISLANDS.ile;
  const ok = (cx, cz) => [[1, 1], [1, -1], [-1, 1], [-1, -1], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]].every(([u, v]) => inPoly(P, cx + u * rad, cz + v * rad));
  for (let i = 0; i < m; i++) { const a = L[i], b = L[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
    for (let s = 0; s < l; s += 1.5) { const x = a[0] + tx * s, z = a[1] + tz * s;
      for (const sd of [1, -1]) { const nx = -tz * sd, nz = tx * sd, cx = x + nx * off, cz = z + nz * off;
        if (!want(cx, cz, nx, nz) || !ok(cx, cz) || roadDist(cx, cz) < off - .6 || Math.hypot(cx - VOLCAN.x, cz - VOLCAN.z) < VOLCAN.r * 1.18 + 7 || out.some(q => Math.hypot(q.cx - cx, q.cz - cz) < gap)) continue;
        out.push({ cx: +cx.toFixed(2), cz: +cz.toFixed(2), rot: +Math.atan2(-nx, -nz).toFixed(4) }); } } }
  return out;
}
const used = [], notUsed = (cx, cz, g) => used.every(q => Math.hypot(q.cx - cx, q.cz - cz) >= g);
const S_IN = slotsAlong(CURVES[4], 11, (x, z) => notUsed(x, z, 14), 7.5, 14);
const S_PR = slotsAlong(CURVES[5], 11, (x, z, nx, nz) => nz > .3, 7.5, 15);
const S_BE = slotsAlong(CURVES[0], 11.5, (x, z, nx, nz) => (nx * (x - VOLCAN.x) + nz * (z - VOLCAN.z)) > 0 && (x < -405 || (z > 50 && x < -335)), 8.5, 16);
const door = (l, d) => ({ ...l, x: +(l.cx + Math.sin(l.rot) * d).toFixed(2), z: +(l.cz + Math.cos(l.rot) * d).toFixed(2) });
const pick = (L, m) => Array.from({ length: m }, (_, k) => L[Math.round(k * (L.length - 1) / (m - 1))]); // répartis sur toute la rue
export const LOTS = [];
pick(S_IN, 6).forEach((l, k) => LOTS.push({ ...door(l, 5), addr: `${2 + k * 2} rue des Flamboyants` }));
pick(S_PR, 8).forEach((l, k) => LOTS.push({ ...door(l, 5), prem: true, lagoon: [2, 3, 4, 5].includes(k), addr: `${1 + k * 2} boulevard du Lagon` })); // lagoon : les 4 terrains au bord de l'eau, villas « pieds dans le lagon » à 4500 (Warren, 31/12/2026)
pick(S_BE, 6).forEach((l, k) => LOTS.push({ ...door(l, 5.5), beach: true, addr: `${1 + k * 2} plage des Raisins-Clairs` }));
export const SLOT_COUNT = { inner: S_IN.length, outer: S_PR.length, beach: S_BE.length };
export const lotPrice = h => h.beach || h.lagoon ? 4500 : h.prem ? 3000 : 1500;
