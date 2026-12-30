// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'ville-coherence-1',
  news: [
    '🏛️ Nouveaux bâtiments 3D pour l\'âge colonial : banque à colonnes, commissariat, hôpital, épicerie, Ti Kafé, Mode Caraïbes, agence, garage et concession.',
    '🏠 Maisons : l\'agence et les panneaux n\'affichent plus que les terrains vraiment achetables (2 à la plage et 3 sur le boulevard du Lagon au début, un seul terrain par personne). Les zones complètes sont marquées.',
    '🧭 Tout suit l\'âge de la ville : lieux de travail (poste de garde, tente médicale), braquages, livraisons, dialogues et habitants ne parlent plus de ce qui n\'existe pas encore.',
    '🛵 Le scooter arrive avec la concession (niveau 4). Le don « ville » du tableau de bord fait maintenant grandir la vraie ville.',
  ],
};
