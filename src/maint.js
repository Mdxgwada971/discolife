// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'ville-evenements-1',
  news: [
    '🎉 Événements surprises un peu partout sur l\'île (ponte des tortues, banc de poissons, soirée gwoka, marché aux fruits, contes créoles…) : vas-y vite pour +15 🪙 !',
    '🗺️ Tous les événements sont notés sur la carte et la mini-carte, avec une colonne de lumière sur place (orange : événement du maire, verte : surprise).',
    '🎤 Le concert du maire change de lieu à chaque fois : plage, place de la mairie, port, Flamboyants, parc…',
    '🏪 Au village, l\'épicerie est d\'abord une case en bois. Les limites de construction des maisons sont expliquées partout.',
  ],
};
