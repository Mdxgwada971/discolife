// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'ville-blender-1',
  news: [
    '🎨 Nouveaux modèles 3D faits avec Blender dans toute la ville !',
    '🛖 Au village : la case commune (mairie) au toit de chaume, l\'ajoupa du Ti Kafé, les cases des habitants, le puits, les charrettes, la tente médicale et le poste de garde.',
    '⚓ Au port : entrepôts en tôle, grue portuaire, conteneurs, capitainerie, ponton en bois et saintoises des pêcheurs.',
    '🎡 Sur la plage (quand la ville grandit) : grande roue qui tourne, kiosque à musique, piscine municipale et phare.',
  ],
};
