// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'ville-ages-habitants-1',
  news: [
    '👕 Les habitants s\'habillent selon l\'âge : madras et chapeaux de paille au village, tenues coloniales ensuite, puis modernes.',
    '🏛️ Les grandes maisons changent de nom selon l\'âge (maison de maître, habitation créole…).',
    '🎤 La scène du concert se monte maintenant au bon endroit, sur des lieux dégagés : plages, Flamboyants…',
    '📱 Sur téléphone, la ville charge des modèles 3D allégés : plus rapide et plus fluide.',
    '🗺️ Sur la carte, les rues sont en terre, pavées ou goudronnées selon l\'âge.',
  ],
};
