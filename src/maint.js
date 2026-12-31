// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'jeux-equite-1',
  news: [
    '⚖️ Jeux plus justes pour tout le monde : fin des combines avec un deuxième compte.',
    '🎟️ Grand Prix : si personne d\'autre ne court, les paris sont remboursés.',
    '😈 Défis « bats mon temps » : le gagnant remporte la mise ; si personne ne gagne, elle est rendue.',
    '🎙️ Coffres vocaux : 4 par jour au maximum. 🎣 Pêche : 15 lancers par jour. ⭐ Starboard : 3 messages récompensés par jour, et ta propre réaction ne compte pas.',
    '🌴 Ville : la scène du concert bloque bien le passage là où elle est montée, et les noms des maisons suivent l\'âge partout.',
  ],
};
