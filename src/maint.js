// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'ville-ages-1',
  news: [
    '🎺 La ville évolue par âges, comme dans Age of Empires : 🛖 âge des cases (niveaux 1-2), 🏛️ âge colonial (3-4), 🏙️ âge moderne (5-6), 🌆 âge d\'or (7-8).',
    '🛖 Au village : mairie en case de bois, ajoupa du Ti Kafé, puits, torches, chemins de terre et cases des habitants.',
    '⛺ Tente médicale pour les médecins et infirmiers et poste de garde pour les policiers, dès le village.',
    '🏛️ L\'âge colonial apporte la mairie en pierre, les rues pavées et les réverbères ; le bitume et les lampadaires arrivent à l\'âge moderne.',
    '🎭 Le défilé du carnaval n\'apparaît que quand le maire le lance (15 min) et fait le tour de toute la ville.',
    '🎏 Les guirlandes des thèmes du maire ont maintenant leurs poteaux.',
  ],
};
