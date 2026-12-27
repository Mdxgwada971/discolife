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

export const ISLANDS = {
  // côtes volontairement irrégulières : caps, criques, presqu'île du phare
  centre: smooth([[0, -113], [26, -116], [52, -110], [80, -112], [101, -100], [112, -80], [109, -56], [114, -40], [103, -24], [101, -16], [107, -4], [111, 18], [118, 40], [113, 64], [122, 84], [118, 104], [104, 114], [80, 117], [52, 122], [24, 119], [0, 124], [-30, 120], [-58, 116], [-84, 118], [-104, 106], [-112, 82], [-108, 58], [-116, 34], [-109, 14], [-106, 0], [-112, -16], [-109, -38], [-118, -58], [-110, -84], [-98, -104], [-74, -112], [-44, -109], [-20, -115]]),
  flamboyants: smooth([[-133, -2], [-128, -24], [-136, -46], [-150, -66], [-176, -70], [-200, -64], [-226, -74], [-256, -70], [-276, -58], [-281, -34], [-279, -8], [-283, 18], [-280, 46], [-282, 72], [-270, 90], [-246, 96], [-222, 88], [-198, 96], [-170, 92], [-148, 80], [-134, 60], [-138, 38], [-129, 18]]),
  circuit: smooth([[0, -121], [30, -127], [58, -130], [74, -146], [84, -170], [76, -194], [60, -214], [30, -226], [0, -230], [-34, -224], [-62, -216], [-80, -196], [-86, -170], [-76, -146], [-52, -128], [-26, -124]]),
};
// ponts / digues (rectangles x0, z0, x1, z1)
export const BRIDGES = [[-5.6, -124, 5.6, -106], [-136, -4.8, -100, 4.8]];

export function inPoly(P, x, z) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; }
export function onLand(x, z) { return BRIDGES.some(([a, b, c, d]) => x >= a && x <= c && z >= b && z <= d) || Object.values(ISLANDS).some(P => inPoly(P, x, z)); }
export function islandOf(x, z) { for (const [k, P] of Object.entries(ISLANDS)) if (inPoly(P, x, z)) return k; return null; }

// 🏠 terrains à bâtir, tous sur l'île des Flamboyants. L'ordre (= numéro du terrain) ne doit jamais changer :
// les maisons déjà achetées sont enregistrées par numéro. 0-5 : rue des Flamboyants (1500 🪙), 6-13 : boulevard du Lagon (3000 🪙), 14-19 : plage.
export const LOTS = [];
[-152, -166, -180, -194, -208, -222].forEach((x, k) => LOTS.push({ x, z: -33, cx: x, cz: -38, addr: `${2 + k * 2} rue des Flamboyants` }));
[-150, -163, -176, -189, -202, -215, -228, -241].forEach((x, k) => LOTS.push({ x, z: 23, cx: x, cz: 18, prem: true, addr: `${1 + k * 2} boulevard du Lagon` }));
[-50, -26, -2, 22, 46, 70].forEach((cz, k) => LOTS.push({ x: -268 + 5.5, z: cz, cx: -268, cz, beach: true, addr: `${1 + k * 2} plage des Raisins-Clairs` }));
// rues de l'île des Flamboyants : [x0, z0, x1, z1] (bandes de bitume)
export const HAB_ROADS = [[-258, -30, -136, -22], [-258, 26, -136, 34], [-144, -30, -136, 34], [-260, -62, -252, 82], [-136, -4.5, -86, 4.5]];
export const lotPrice = h => h.beach ? 4500 : h.prem ? 3000 : 1500;
