// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'envies-1',
  news: [
    '🎯 Nouveau : les Envies du jour ! Chaque jour, 3 petites envies t\'attendent en ville (parler à Mamie Colette, ramasser des coquillages, monter à la Soufrière…) : +15 🪙 chacune, et un bonus quand tu fais les 3.',
    '⭐ Choisis ton aspiration : Bâtisseur, Pilote, Pêcheur légendaire, Notable, Cœur de l\'île ou Filou. 4 paliers à atteindre, avec un badge à chaque palier.',
    '🔄 Une envie ne te plaît pas ? Tu peux en changer une par jour.',
    '🗺️ Les envies liées à un lieu sont marquées en vert sur la carte.',
  ],
};
