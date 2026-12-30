// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'ville-tours-1',
  news: [
    '🏗️ Quand la ville monte de niveau, les nouveaux bâtiments sortent du sol sous vos yeux, et un feu d\'artifice éclate à chaque nouvel âge !',
    '🪧 Panneaux « MAIRIE », « POLICE » et « TI KAFÉ » sur les bâtiments du village.',
    '🏖️ Les équipements du maire suivent les âges : scène de concert et lampadaires du front de mer à l\'âge colonial, jet-skis à l\'âge moderne.',
  ],
};
