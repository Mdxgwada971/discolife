// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'lagon-4500',
  news: [
    '🌊 Nouveau : 4 terrains « pieds dans le lagon » sur le boulevard du Lagon (n° 5, 7, 9 et 11) passent à 4500 🪙, avec des maisons de bord de mer comme à la plage. Les autres terrains du boulevard restent à 3000 🪙.',
    '🏠 Si tu as déjà une maison sur un de ces terrains, rien ne change pour toi côté prix : tes travaux restent au prix normal, et ta maison prend le style bord de mer.',
  ],
};
