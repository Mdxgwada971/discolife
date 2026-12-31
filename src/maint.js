// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'ages-1',
  news: [
    '🏛️ La ville suit maintenant son âge partout : le port, l\'éclairage, les fêtes et les véhicules changent avec le niveau de la ville.',
    '⚓ Le port passe du hangar en bambou au village, aux magasins en pierre de l\'âge colonial, aux hangars modernes, jusqu\'à l\'entrepôt doré.',
    '🔥 La nuit : torches et feu de camp au village, réverbères en fonte à l\'âge colonial, lampadaires LED à l\'âge moderne, candélabres dorés à l\'âge d\'or.',
    '🎭 Le carnaval, la scène de concert, les banderoles et le sapin changent selon l\'âge. Au village, on fête autour d\'un feu de joie avec des lampions.',
    '🚗 Plus de voitures modernes avant leur époque : station-service à l\'ancienne et étals en bois au niveau 4, police à partir du niveau 5.',
  ],
};
