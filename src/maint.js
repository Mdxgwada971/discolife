// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'ages-3',
  news: [
    '🛋️ L\'intérieur des maisons suit l\'âge de la ville : natte, hamac et lampe à huile au village ; lit à baldaquin, berceuse et phonographe à l\'âge colonial ; télé et cuisine moderne ; piano et lustre doré à l\'âge d\'or.',
    '🏪 Les commerces ont leur version pour chaque âge : boutique créole et case-buvette au village, jusqu\'aux façades blanc et or à l\'âge d\'or.',
    '🏡 Avant l\'âge moderne, les grandes maisons deviennent des habitations coloniales (maison de maître, grande habitation avec bassin) au lieu de villas modernes.',
    '🔥 Les routes des quartiers sont éclairées dès le village (torches, puis réverbères), et les décors du maire suivent l\'âge.',
  ],
};
