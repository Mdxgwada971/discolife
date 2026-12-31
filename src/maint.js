// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'amis-1',
  news: [
    '🤝 Nouveau : les relations entre joueurs ! Faites des choses ensemble (fêtes, danses côte à côte, koudmen, courses, événements) pour passer de Connaissance à Copain, Ami puis Meilleur ami.',
    '💛 Tes amis apparaissent en couleur sur la carte, leur maison t\'est ouverte sans frapper, et travailler près d\'un ami donne +5 % de paie. Touche un joueur pour voir votre lien.',
    '⛱️ Le bord de mer s\'anime : abris de pluie selon l\'âge de la ville, parasols qui se ferment sous la pluie et le vent, yoles et gommiers sur le sable, girouette et manche à air au port.',
    '⚡ La ville est plus fluide, surtout sur téléphone.',
  ],
};
