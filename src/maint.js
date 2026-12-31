// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'ville-moderne-1',
  news: [
    '🏙️ L\'âge moderne a son propre look : à partir du niveau 5, la mairie, la banque, le commissariat, l\'hôpital, les boutiques et le garage deviennent des bâtiments modernes (vitres, panneaux solaires…).',
    '🏨 À l\'âge d\'or (niveau 7), l\'hôtel des Alizés s\'élève sur la plage.',
    '🛖 Au village, les premières maisons sont des cases en paille et en bois (plus de mobil-homes).',
    '⚖️ Économie plus juste : les dons comptent 1 point par 🪙 jusqu\'à 1000 🪙 par jour (puis 1 pour 4, 3000 🪙 max) et la ville gagne au plus un niveau toutes les 20 h. Courses, fêtes et concerts : fin des abus avec les doubles comptes.',
  ],
};
