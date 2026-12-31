// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'audit-3112',
  news: [
    '🛠️ Grande relecture du jeu : une trentaine de bugs et d\'incohérences corrigés (ville, mini-jeux, profil, boutique).',
    '📱 Téléphone en paysage : les boutons tactiles restent maintenant dans l\'écran.',
    '⌨️ Tu peux enfin écrire une annonce ou un texte dans un panneau sans déclencher les touches du jeu.',
    '🎤 Le maire peut monter la scène de concert dès le niveau 3 (plus besoin des jet-skis).',
    '🔗 Invitations : +200 🪙 quand ton invité est encore actif au bout de 7 jours (plus de prime immédiate).',
    '🏪 Les stands rapportent seulement quand leur propriétaire est en ville, comme prévu.',
    '🎄 Les guirlandes de Noël restent jusqu\'au 6 janvier. Bonne année à toute La Maison ! 🎆',
  ],
};
