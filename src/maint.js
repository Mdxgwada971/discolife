// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'meteo-1',
  news: [
    '🌦️ Nouveau : la météo de l\'île ! Beau temps, averses tropicales, arc-en-ciel, houle ou vent fort : le ciel change toutes les 30 à 60 minutes, pour tout le monde en même temps.',
    '🎣 Sous la pluie, les pêcheurs gagnent +20 %. Après la pluie, les coquillages rapportent un peu plus. Par vent fort, on se fatigue plus vite dehors.',
    '👵 Mamie Colette a toujours un mot sur le temps qu\'il fait. L\'icône météo est dans l\'horloge : touche-la pour savoir quand reviendra le beau temps.',
    '🔧 Corrections : le chantier koudmen et l\'envie « coup de main » sont plus fiables, et la ville se charge mieux au démarrage.',
  ],
};
