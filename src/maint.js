// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'humeur-1',
  news: [
    '🍽️ Nouveau : l\'humeur du jour ! Trois jauges (faim, énergie, moral) baissent doucement pendant que tu es en ville. Rien n\'est bloquant, mais de bonne humeur tu gagnes +10 % sur tes services (et -10 % si tu es à plat).',
    '🥟 Mange à l\'étal du marché (bokit, accras, colombo, jus de canne…) ou au stand d\'un voisin : 70 % du prix va dans sa caisse.',
    '🌴 Repose-toi dans un hamac, sur un banc ou chez toi pour reprendre de l\'énergie. Les fêtes, les événements et les discussions remontent le moral.',
    '🔧 Corrections : la chambre ne se fige plus après un changement de thème, les fenêtres Grand Prix et Test de clic ne réapparaissent plus toutes seules, un combat de pets ne ferme plus ta fenêtre, et les messages longs ne sont plus coupés sur téléphone.',
  ],
};
