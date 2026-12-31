// 🔧 mode maintenance (demandé par Warren le 30/12/2026) : pendant une mise à jour, on passe on: true (le jeu se ferme
// avec un écran « maintenance » pour tous), puis on publie les nouveautés avec on: false et une nouvelle version v :
// à la reconnexion, chaque joueur voit la liste des nouveautés une fois.
export const MAINT = {
  on: false,
  msg: '🔧 Discolife est en maintenance : la ville se met à jour. Reviens dans quelques minutes, il y a des nouveautés !',
  v: 'ages-2',
  news: [
    '🏛️ La mairie, les fontaines et le marché suivent l\'âge de la ville : hôtel de ville colonial à colonnes et horloge, halle en fonte à arcades, puis version moderne et version dorée.',
    '⚽ Le stade est là dès le village (terrain en terre battue et cages en bambou), et grandit avec la ville jusqu\'à la tribune dorée.',
    '⛵ Goélettes à l\'âge colonial, vedettes à l\'âge moderne, yachts à l\'âge d\'or, et un ponton qui change avec chaque âge. Le circuit a ses vraies tribunes et son portique de départ.',
    '🌊 La houle n\'inonde plus la plage, et la ville est plus fluide (mer, lumières, intérieurs des maisons).',
  ],
};
