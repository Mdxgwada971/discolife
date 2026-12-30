// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'ville-ages-2',
  news: [
    '🏠 Maisons : au début de la ville, seulement 2 maisons de plage et 3 sur le boulevard du Lagon. Il y en aura plus à chaque niveau ; la rue des Flamboyants reste libre.',
    '🎺 Rappel : la ville évolue par âges (cases, colonial, moderne, âge d\'or). Faites-la grandir à la mairie !',
  ],
};
