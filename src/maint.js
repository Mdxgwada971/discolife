// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'fil-1',
  news: [
    '📣 Nouveau : le fil de l\'île ! Toutes les nouvelles de la ville s\'y affichent, et tu peux réagir (❤️ 😂 🔥 👏) et publier 3 fois par jour. Il évolue avec l\'âge de la ville : crieur du marché, puis Gazette de l\'île, puis fil sur téléphone.',
    '⭐ Chaque réaction reçue sur tes posts te donne de la notoriété (visible dans /profil).',
    '🛖 La ville prend vie : étals de marché qui changent avec les âges, bancs, crieur, gazette puis borne, tables de dominos, hamacs, barbecues sur la plage et un ponton de pêche.',
    '📱 Sur téléphone, le haut de l\'écran ne se chevauche plus.',
    '🔧 Petites corrections : les envies impossibles ne sont plus proposées, les touches 5 et 6 marchent pour choisir l\'aspiration, et un petit lag en voiture ne fait plus perdre ton tour de circuit.',
  ],
};
