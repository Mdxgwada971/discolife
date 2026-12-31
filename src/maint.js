// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'koudmen-1',
  news: [
    '🛠️ Nouveau : le koudmen ! Quand tu construis une étape de ta maison, tu peux appeler les voisins à l\'aide pendant 10 min. Chaque voisin qui donne un coup de main te fait économiser 5 % (jusqu\'à -25 %), et il gagne +15 🪙, des points pour la ville et un bon repas.',
    '🏗️ Les échafaudages suivent l\'âge de la ville : bambou au village, bois à l\'âge colonial, métal à l\'âge moderne. Le chantier est marqué en jaune sur la carte.',
    '🔧 Corrections : les cadeaux non ouverts ne peuvent plus être effacés, le duel affiche le vrai gain, la voyante voit quand sa vision est utilisée, et la salle ne peut plus se figer sur une erreur.',
    '🎆 Bonne année 2027 à toute La Maison !',
  ],
};
