// Discolife — 🌴 la Ville (décembre 2026, idée tirée de VXB City) :
// un nouveau salon « ville » où chaque membre choisit un métier (places limitées), fait des services de 30 min
// avec un petit choix à faire, croise des PNJ qui parlent (Jorel, Mamie Colette, Tonton Max, Odette)
// et joue un rôle face aux autres : le maire met un métier à l'honneur, les policiers de garde arrêtent les casseurs.
// Pièces Discolife uniquement (aucun vrai argent). Messages : { t: 'mg', g: 'ville', a, ... } → réponse { t: 'ville', s, dlg }.

import { card, txt, sep, row, btn } from './plus.js';
import { LOTS, lotPrice, onLand, CIRCUIT_OFF, VOLCAN } from '../public/ville_map.js';

const SHIFT = 30 * 60e3, DUTY = 60 * 60e3, JAIL = 60 * 60e3, MAX_DAY = 6, IDLE = 3 * 864e5, MANDAT = 3 * 864e5, TALK_CD = 30 * 60e3;
const parisDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
const rnd = n => Math.floor(Math.random() * n);
const pickA = a => a[rnd(a.length)];

// [clé, emoji, nom, places, paie d'un service]
export const JOBS = [
  ['maire', '🏛️', 'Maire', 1, 60], ['policier', '👮', 'Policier', 4, 40], ['medecin', '🩺', 'Médecin', 1, 60], ['infirmier', '💉', 'Infirmier', 2, 45],
  ['banquier', '🏦', 'Banquier', 2, 50], ['epicier', '🛒', 'Épicier', 2, 35], ['mecanicien', '🔧', 'Mécanicien', 2, 40], ['pecheur', '🎣', 'Pêcheur', 2, 35],
  ['docker', '📦', 'Docker-livreur', 3, 35], ['serveur', '🍹', 'Serveur', 2, 30], ['vendeur', '🚗', 'Vendeur de voitures', 1, 45], ['casseur', '🦹', 'Casseur', 2, 0],
];
const J = Object.fromEntries(JOBS.map(j => [j[0], { e: j[1], n: j[2], places: j[3], pay: j[4] }]));
const ODD_PAY = 15; // petits boulots quand on n'a pas de métier

// services : [situation, [choix A, choix B], index du bon choix (-1 = au hasard), réaction si bien, réaction si moyen]
const SC = {
  maire: [
    ['Les habitants se plaignent des nids-de-poule rue Schœlcher.', ['Lancer les travaux', 'Promettre pour l\'an prochain'], 0, 'La rue est refaite, on t\'applaudit au marché.', 'Les gens ronchonnent un peu…'],
    ['Le comité des fêtes veut organiser un carnaval.', ['Dire oui, avec la fanfare', 'Refuser, trop de bruit'], 0, 'Le carnaval est un succès, toute la ville danse !', 'La ville est calme… un peu trop.'],
    ['Un journaliste t\'interroge en direct.', ['Répondre franchement', 'Esquiver les questions'], -1, 'L\'interview passe super bien.', 'Tu bafouilles un peu à l\'antenne.'],
  ],
  policier: [
    ['Une charrette dévale la rue bien trop vite près des enfants.', ['L\'arrêter', 'Noter le nom du cocher'], 0, 'Le cocher est arrêté, les parents te remercient.', 'Il file… tu enverras l\'amende.'],
    ['Un touriste a perdu son portefeuille sur la plage.', ['Fouiller le sable avec lui', 'Prendre sa déclaration'], -1, 'Retrouvé sous un transat !', 'Déclaration prise, on verra.'],
    ['Deux voisins se disputent pour un manguier.', ['Calmer tout le monde', 'Laisser faire'], 0, 'Ils finissent par partager les mangues.', 'Ça crie encore au loin…'],
  ],
  medecin: [
    ['Un patient tousse depuis trois jours.', ['L\'ausculter', 'Donner un sirop direct'], 0, 'Bon diagnostic, il ira mieux demain.', 'Le sirop aide… un peu.'],
    ['Une urgence arrive : un pêcheur piqué par une méduse.', ['Soigner tout de suite', 'Appeler l\'infirmier'], -1, 'Le pêcheur repart en souriant.', 'Ça prend un peu plus de temps.'],
    ['La salle d\'attente déborde.', ['Rester plus tard', 'Fermer à l\'heure'], 0, 'Tout le monde a été soigné, bravo.', 'Certains reviendront demain.'],
  ],
  infirmier: [
    ['Mamie Colette vient pour sa prise de sang.', ['La rassurer en douceur', 'Piquer vite fait'], 0, 'Elle n\'a rien senti et te donne un sucre d\'orge.', 'Aïe ! Elle grimace mais pardonne.'],
    ['Un enfant s\'est écorché le genou au foot.', ['Pansement + bonbon', 'Juste un pansement'], 0, 'Il repart en courant, tout fier.', 'Il boude un peu.'],
    ['Le médecin a besoin d\'aide pour une urgence.', ['Courir l\'aider', 'Finir ton rangement'], 0, 'Équipe de choc !', 'Le médecin a dû se débrouiller.'],
  ],
  banquier: [
    ['Un jeune veut ouvrir son premier compte épargne.', ['Tout lui expliquer', 'Lui tendre les papiers'], 0, 'Il repart motivé à mettre de côté.', 'Il a signé sans trop comprendre.'],
    ['Le coffre-fort fait un drôle de bruit.', ['Appeler le technicien', 'Taper dessus'], 0, 'Fausse alerte, mais c\'est vérifié.', 'Bonk. Ça a l\'air d\'aller… ?'],
    ['Un client conteste des frais.', ['Les rembourser', 'Lui montrer le contrat'], -1, 'Client satisfait, il reste fidèle.', 'Il repart en soupirant.'],
  ],
  epicier: [
    ['Livraison de fruits : les mangues sont trop mûres.', ['Faire des jus', 'Les vendre moins cher'], -1, 'Tout est parti en une heure !', 'Il en reste un peu en fin de journée.'],
    ['Une file s\'allonge à la caisse.', ['Ouvrir une 2e caisse', 'Accélérer tout seul'], 0, 'Plus personne n\'attend.', 'Tu te fais un peu stresser.'],
    ['Un petit rend 1 🪙 de trop sur sa monnaie.', ['Lui rendre', 'Le garder'], 0, 'Sa maman revient t\'acheter un gâteau.', 'Bof… pas très classe.'],
  ],
  mecanicien: [
    ['Une berline fait un bruit de casserole.', ['Vérifier l\'échappement', 'Monter le son de la radio'], 0, 'Pot d\'échappement réparé, client ravi.', 'Le client revient demain…'],
    ['Un scooter ne démarre plus.', ['Changer la bougie', 'Pousser pour démarrer'], -1, 'Vroum ! Reparti.', 'Il toussote mais avance.'],
    ['Pneu crevé sous la pluie.', ['Réparer dehors', 'Faire attendre au sec'], 1, 'Le client t\'offre un café pour la peine.', 'Tu es trempé mais c\'est réparé.'],
  ],
  pecheur: [
    ['La mer est agitée ce matin.', ['Sortir quand même', 'Pêcher depuis le quai'], 1, 'Belle prise au quai, sans risque !', 'Ça tangue… tu rentres vite.'],
    ['Un banc de thazards passe au large.', ['Foncer', 'Finir de démêler le filet'], 0, 'Filet plein !', 'Ils sont partis…'],
    ['Le marché ouvre dans 10 minutes.', ['Vendre tout de suite', 'Nettoyer le poisson d\'abord'], -1, 'Tout est vendu au meilleur prix.', 'Vendu, mais moins cher.'],
  ],
  docker: [
    ['Une cargaison arrive en avance au port.', ['Décharger direct', 'Attendre l\'équipe'], 1, 'À plusieurs, c\'est fait sans casse.', 'Ouf, ton dos s\'en souviendra.'],
    ['Colis urgent à livrer au Morne.', ['Prendre le raccourci', 'Prendre la grande route'], -1, 'Livré en avance !', 'Bouchons… livré quand même.'],
    ['Un carton est marqué « FRAGILE ».', ['Le porter à deux mains', 'Le jeter dans le camion'], 0, 'Rien de cassé, bravo.', 'On a entendu un « crac »…'],
  ],
  serveur: [
    ['Une table commande 6 ti-punchs et 2 jus.', ['Tout noter', 'Retenir de tête'], 0, 'Commande parfaite, gros pourboire !', 'Tu as oublié un jus…'],
    ['Un client trouve son plat froid.', ['Le réchauffer avec le sourire', 'Dire que c\'est la mode'], 0, 'Il te laisse un pourboire.', 'Il ne reviendra peut-être pas.'],
    ['Soirée zouk : la piste est pleine.', ['Passer avec un plateau', 'Attendre la fin du morceau'], 1, 'Pas une goutte renversée !', 'Oups, un verre est tombé.'],
  ],
  vendeur: [
    ['Un client hésite entre une citadine et une berline.', ['Lui demander ses besoins', 'Pousser le plus cher'], 0, 'Il repart avec la voiture parfaite pour lui.', 'Il hésite encore…'],
    ['Essai routier demandé.', ['L\'accompagner', 'Lui donner les clés seul'], 0, 'Il signe en rentrant !', 'Il revient… avec un rétro en moins.'],
    ['La vitrine est poussiéreuse.', ['Tout faire briller', 'Ça ira comme ça'], 0, 'Les passants s\'arrêtent pour regarder.', 'Personne ne s\'arrête.'],
  ],
  odd: [
    ['Un voisin cherche quelqu\'un pour repeindre sa clôture.', ['Accepter', 'Proposer de tondre plutôt'], -1, 'Il te paie et t\'offre un jus.', 'Il te paie quand même.'],
    ['On distribue des prospectus au marché.', ['En donner à tout le monde', 'Les poser sur un banc'], 0, 'Tout est distribué.', 'Le vent en a emporté la moitié…'],
    ['Mamie Colette a besoin d\'aide pour ses courses.', ['Porter ses sacs', 'Lui trouver une charrette'], 0, 'Elle te glisse une pièce et un sourire.', 'Elle te remercie quand même.'],
  ],
};

// PNJ
const PROVERBES = [
  ['Piti a piti, zwazo ka fè nich.', 'Petit à petit, l\'oiseau fait son nid.'],
  ['Sé grenn diri ki ka fè sak diri.', 'Ce sont les grains de riz qui font le sac de riz.'],
  ['Bèf dèyè ka bwè dlo sal.', 'Le bœuf de derrière boit l\'eau sale : ne traîne pas !'],
  ['Chak jou pa dimanch.', 'Tous les jours ne sont pas dimanche.'],
  ['Sa ki ta\'w, larivyè pa ka chayé\'y.', 'Ce qui est à toi, la rivière ne l\'emporte pas.'],
];
const DEVINETTES = [
  ['J\'ai des dents mais je ne mords jamais.', ['Un peigne', 'Un requin', 'Une scie'], 0],
  ['Je suis plein de trous mais je retiens l\'eau.', ['Un filet', 'Une éponge', 'Un panier'], 1],
  ['Je monte et je ne redescends jamais.', ['L\'âge', 'Un ballon', 'Le soleil'], 0],
  ['Plus on m\'enlève de terre, plus je deviens grand.', ['Un arbre', 'Un trou', 'Une montagne'], 1],
  ['Je cours sans jambes et j\'ai un lit sans dormir.', ['Le vent', 'Une rivière', 'Un train'], 1],
  ['Plus j\'ai de gardiens, moins je suis gardé.', ['Un trésor', 'Un secret', 'Un château'], 1],
  ['J\'ai des touches mais aucune serrure.', ['Un piano', 'Une porte', 'Un coffre'], 0],
];
export const PNJ = { jorel: 'Jorel', colette: 'Mamie Colette', max: 'Tonton Max', odette: 'Odette' };

// ------------------------------------------------------------------ plan de la ville 3D (le même que dans public/ville3d.js, en mètres)
export const SPOTS = { mairie: [-20, -16.5, '🏛️ la mairie'], commissariat: [28, -18.5, '👮 le commissariat'], hopital: [-20, 23.5, '🏥 l\'hôpital'], banque: [13, -18.5, '🏦 la banque'],
  epicerie: [-66, -19.5, '🛒 l\'épicerie'], garage: [13, -57.5, '🔧 le garage'], concession: [28, -57.5, '🚗 la concession'], ponton: [121, -20, '🎣 le bout du ponton'],
  port: [54, -17.5, '📦 l\'entrepôt du port'], kafe: [-53, -19.5, '🍹 le Ti Kafé'] };
const JOBSPOT = { maire: 'mairie', policier: 'commissariat', medecin: 'hopital', infirmier: 'hopital', banquier: 'banque', epicier: 'epicerie', mecanicien: 'garage',
  pecheur: 'ponton', docker: 'port', serveur: 'kafe', vendeur: 'concession' };
const HEIST = { banque: [13, -31.5, 'la banque', 1], epicerie: [-66, -30.5, 'l\'épicerie', 0] };
// 🏝️ terrains à bâtir : sur l'île des Flamboyants (plan partagé avec le client, public/ville_map.js). Le numéro d'un terrain ne change jamais.
export const HOUSES = LOTS.map(l => ({ ...l }));
const NEAR = 7, HEIST_T = 20000;
// 🏗️ construire sa maison : du terrain nu jusqu'au domaine de luxe
export const HLEVELS = [['terrain', '🟫', 'Terrain', 1500], ['mobil', '🚐', 'Mobil-home', 800], ['prefa', '🏗️', 'Préfabriqué', 1500], ['petite', '🏡', 'Petite maison', 2500], ['maison', '🏠', 'Maison', 4000],
  ['grande', '🏘️', 'Grande maison', 6000], ['pvilla', '🏖️', 'Petite villa', 9000], ['pvillap', '🏊', 'Petite villa avec piscine', 12000], ['gvilla', '🏰', 'Grande villa', 18000], ['domaine', '👑', 'Domaine de luxe', 30000]];
export const HLEVELS_B = ['Terrain de sable', 'Cabane de plage', 'Bungalow en bois', 'Petite case de plage', 'Maison de plage', 'Grande maison de plage', 'Petite villa de plage', 'Villa pieds dans l\'eau', 'Grande villa de plage', 'Domaine de plage'];
export const BEACH_MULT = 1.3;
export const housePrice = i => lotPrice(HOUSES[i]);
let CITYLV = () => 1; // niveau de la ville, branché au démarrage (noms des maisons selon l'âge)
const levelOf = (i, lv) => { let L = HLEVELS[lv]; if (!L) return null; const CLv = CITYLV(); if (CLv < 3 && (lv === 1 || lv === 2)) L = lv === 1 ? [L[0], '🛖', 'Case en paille', L[3]] : [L[0], '🏡', 'Case en bois', L[3]]; else if (CLv >= 3 && CLv < 5 && lv >= 6) L = [L[0], ...({ 6: ['🏛️', 'Maison de maître'], 7: ['🏛️', 'Maison de maître avec bassin'], 8: ['🏰', 'Habitation créole'], 9: ['👑', 'Grande habitation'] })[lv], L[3]]; if (!HOUSES[i] || !(HOUSES[i].beach || HOUSES[i].lagoon)) return L; return [L[0], L[1], HLEVELS_B[lv], HOUSES[i].beach ? Math.round(L[3] * BEACH_MULT / 50) * 50 : L[3]]; /* lagon : maisons de bord de mer, travaux au prix normal */ };

// ------------------------------------------------------------------ 5 façons de dépenser ses pièces en ville
// 1) 👕 boutique Mode Caraïbes : [nom, valeur, prix]
export const WEAR = {
  shirt: [['T-shirt rouge', '#e53945', 60], ['T-shirt bleu', '#3b7bff', 60], ['T-shirt jaune', '#ffd84a', 60], ['T-shirt vert', '#3bd16f', 60], ['T-shirt rose', '#ff5c8a', 60], ['T-shirt blanc', '#f4f4f4', 60], ['T-shirt noir', '#2a2a2a', 80], ['Chemise madras', 'madras', 250], ['Maillot de foot', 'foot', 150]],
  hat: [['Casquette', 'cap', 80], ['Chapeau de paille', 'straw', 120], ['Bob', 'bob', 100], ['Couronne dorée', 'crown', 1500]],
  glasses: [['Lunettes de soleil', 'sun', 90], ['Lunettes star', 'star', 300]],
  chain: [['Chaîne en or', 'gold', 600]],
};
const WSLOT = { shirt: '👕', hat: '🧢', glasses: '🕶️', chain: '📿' };
export const SHOPS = { mode: [-28, -46.5, '👕 Mode Caraïbes'], agence: [-13, -46.5, '🏠 Agence immobilière'], station: [-20, -71, '⛽ Station-service'] };
// 3) 🥟 stands : 3 au marché, 3 food trucks sur la plage
export const STANDS = [['accras', '🥟', 'Stand d\'accras', -68, -7.6], ['canne', '🥤', 'Jus de canne', -61, -7.6], ['bokit', '🥪', 'Bokits', -54, -7.6],
  ['coco', '🍨', 'Glaces coco', -62, 90], ['sorbet', '🍧', 'Sorbets', -42, 90], ['poisson', '🐟', 'Poisson grillé', -22, 90]];
const STAND_PRICE = 3000, STAND_UP = [0, 1500, 2500], STAND_RATE = [0, 4, 6, 8], STAND_CAP = [0, 200, 300, 400];
// 🍽️ besoins légers (idée « Sims ») : faim (f), énergie (e), moral (m) de 0 à 100, calculés par le serveur à partir du temps passé en ville (jamais hors ligne, jamais envoyés par le client).
// Baisse douce : ≈ 1 point par minute (100 → ≈ 40 après 1 h sans rien faire). Rien n'est bloquant : seule la paie (villePay) bouge, de −10 % à +10 %.
export const ND_LOSS = { f: 1, e: .9, m: .9 }; /* points perdus par minute en ville ; +0,5 d'énergie en courant, −0,3 en véhicule */
export const ND_MIN = 5, ND_STEP = 5000, EAT_DAY = 8, EAT_CD = 60e3, MEAL_STAND = 10, MEAL_SHARE = .7, MEAL_MKT = 6;
export const ND_MOOD = [[60, 10, '😄', 'En forme'], [30, 0, '🙂', 'Ça va'], [0, -10, '😩', 'Épuisé']]; /* [humeur mini, % de paie, visage, nom] */
/* repas aux stands des joueurs : [faim, énergie, moral] rendus (10 🪙, 70 % pour le propriétaire dans son plafond du jour, 30 % retirés du jeu) */
export const ND_STANDS = { accras: [40, 0, 6], canne: [25, 10, 6], bokit: [45, 0, 5], coco: [25, 0, 12], sorbet: [25, 0, 12], poisson: [45, 0, 6] };
/* étal du marché (-69, -16), tenu par la ville, à tous les âges : plats antillais selon l'âge (6 🪙 retirés du jeu), rend [30, 0, 4] */
export const ND_MKT = [-69, -16], ND_MKT_GAIN = [30, 0, 4];
export const ND_MEALS = { 1: ['🥥 un jus de coco frais et des accras', '🍛 un colombo de poulet', '🥪 un bokit au poulet', '🍌 des bananes plantain et un jus de canne'],
  3: ['🐟 un blaff de poisson', '🍛 un colombo de cabri', '🥘 un court-bouillon et son riz', '🥤 un jus de goyave et des accras'],
  5: ['🥪 un bokit poulet-crudités', '🍲 un bol de colombo', '🥤 un smoothie goyave-coco', '🐟 un wrap au thon grillé'] };
const ndMeal = n => pickA(ND_MEALS[n >= 5 ? 5 : n >= 3 ? 3 : 1]);
/* endroits où se reposer (émote 🪑 s'asseoir) : mêmes positions que les bancs et hamacs de public/ville3d.js ; [x, z, niveau mini, niveau max exclu, 'banc' | 'hamac'] */
export const ND_REST = [[-27, -11, 1, 99, 'banc'], [-15, -7.5, 1, 3, 'banc'], [-13, -11, 3, 99, 'banc'], [14, 24, 3, 99, 'banc'], [26, 16, 3, 99, 'banc'], [16, 13.5, 3, 99, 'banc'],
  [-60, 30, 1, 99, 'hamac'], [21, 11, 1, 3, 'hamac'], [-88, 104, 1, 99, 'hamac'], [86.5, 97, 1, 99, 'hamac']];
/* remontée par minute [énergie, moral] : hamac, banc, assis ailleurs, chez soi (+0,4 d'énergie par étape de la maison) */
const ND_UP = { hamac: [6, 1.5], banc: [4, 1], sol: [1.5, 0], home: [3, 1] };
/* pontons privés des maisons de plage d'étape 9 : même rectangle que PIERS dans public/ville3d.js (local (−1,25 ; −16,8) → (1,25 ; −6), tourné comme la maison) */
const hRot = (h, lx, lz) => { const t = h.rot ?? (h.beach ? Math.PI / 2 : 0), c = Math.cos(t), sn = Math.sin(t); return [h.cx + lx * c + lz * sn, h.cz - lx * sn + lz * c]; };
const hRect = (h, x0, z0, x1, z1) => { const P = [hRot(h, x0, z0), hRot(h, x1, z0), hRot(h, x0, z1), hRot(h, x1, z1)]; return [Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[1]))]; };
// 5) 🏛️ projets de la ville, financés par les dons de tous
// 🏛️ Pouvoirs du maire : l'influence se gagne en jouant (services de maire, présence en ville) et se perd si le maire ne joue plus.
// Plus le maire a gagné d'influence pendant son mandat, plus son rang est haut et plus ses pouvoirs sont grands.
export const M_RANKS = [[0, '🪑 Maire débutant'], [100, '🎖️ Maire apprécié'], [250, '👑 Maire légendaire']];
export const M_BEACH = [['paillote', '🍹', 'Paillote-bar sur le sable', 40, 0], ['transats', '⛱️', 'Transats et parasols en plus', 60, 0], ['jetski', '🛶', 'Jet-skis et bouées', 100, 1], ['scene', '🎤', 'Scène de concert (montée là où le maire lance le concert)', 150, 2]]; // [clé, emoji, nom, coût, rang min]
export const M_EVENTS = [['feu', '🎆', 'Feu d\'artifice', 30, 0, 5], ['carnaval', '🎭', 'Carnaval : salaires +20 %', 60, 1, 15], ['happy', '💸', 'Happy hour : salaires ×2', 90, 1, 15], ['concert', '🎤', 'Concert du maire (+20 🪙 par spectateur)', 70, 2, 15]]; // [.., coût, rang, durée min]
const MAYOR_LV = { jetski: 5, scene: 3, lampes: 3 }; // équipements du maire cohérents avec les âges (jet-skis à l'âge moderne, scène et lampadaires à l'âge colonial)
export const M_DECOR = [['palmiers', '🌴', 'Palmiers sur la grande avenue', 40, 0], ['fleurs', '🌺', 'Massifs fleuris dans les rues', 40, 0], ['lampes', '💡', 'Lampadaires sur le front de mer', 50, 1], ['guirlandes', '🎏', 'Guirlandes et fanions sur l\'avenue', 80, 2]];
// 🎨 thèmes de ville lancés par le maire (24 h, payés en influence ⭐, jamais avec ses pièces) : [clé, emoji, nom, coût, rang]
export const M_THEMES = [['carnaval', '🎭', 'Carnaval : fanions de toutes les couleurs', 30, 0], ['fleurs', '🌺', 'Fête des fleurs : guirlandes roses et jaunes', 30, 0], ['nuit', '✨', 'Nuit des lumières : guirlandes lumineuses', 40, 1], ['noel', '🎄', 'Noël créole : rouge, vert et or', 40, 1]];
// 🎭 défilé du carnaval : il fait le tour du centre-ville (même calcul côté client), départ au lancement de l'événement
// 🎤 le concert du maire change de lieu à chaque fois (la scène est montée sur place) ; [x, z, nom, niveau mini]
export const CONCERT_SPOTS = [[-74, 103, 'sur la plage', 1], [18, 105, 'sur la grande plage', 1], [-160, -21, 'au quartier des Flamboyants', 1], [-130, 35, 'à l\'entrée des Flamboyants', 2], [-120, 98, 'sur la plage du Lagon', 3]]; // lieux vérifiés : dégagés, hors des routes
// 🎉 événements surprises éparpillés sur l'île : [clé, emoji, nom, lieux [x, z, où], niveau mini] ; on y va pour +15 🪙 et +5 points pour la ville
export const SPONT = [['tortues', '🐢', 'Ponte des tortues', [[-80, 101, 'plage'], [30, 103, 'plage'], [-430, 96, 'plage des Raisins-Clairs']], 1],
  ['poissons', '🐟', 'Banc de poissons', [[118, -20, 'ponton des pêcheurs'], [96, -2, 'quai']], 1], ['gwoka', '🥁', 'Soirée gwoka', [[-60, -10, 'marché'], [-20, -10, 'place de la mairie']], 1],
  ['fruits', '🍍', 'Marché aux fruits', [[-66, -12, 'marché'], [-150, 40, 'route des Flamboyants']], 1], ['conte', '📖', 'Veillée de contes créoles', [[-53, -16, 'Ti Kafé'], [-118, 20, 'entrée des Flamboyants']], 1],
  ['brocante', '🧺', 'Vide-grenier', [[-190, 30, 'quartier des Flamboyants'], [-200, 70, 'boulevard du Lagon']], 2], ['yoles', '🛶', 'Course de yoles rondes', [[60, 100, 'plage'], [-200, 100, 'plage du Lagon']], 3],
  ['cinema', '🎬', 'Cinéma en plein air', [[20, 20, 'parc'], [60, 20, 'stade']], 5], ['surf', '🏄', 'Compétition de surf', [[-120, 104, 'plage'], [90, 104, 'plage du phare']], 5]];
export const PARADE = [[-80, -80], [80, -80], [80, 80], [-80, 80]], PARADE_V = 4.5; // le tour de toute la ville par les boulevards
export const paradeAt = ms => { const P = PARADE, segs = P.map((a, i) => { const b = P[(i + 1) % P.length]; return [a, b, Math.hypot(b[0] - a[0], b[1] - a[1])]; }), tot = segs.reduce((s, x) => s + x[2], 0); let d = ((ms / 1000 * PARADE_V) % tot + tot) % tot; for (const [a, b, l] of segs) { if (d <= l) return [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]; d -= l; } return P[0]; };
const CIRCUIT_CP = [[56, -177.1], [0.8, -214.5], [-56.3, -176]].map(([x, z]) => [x + CIRCUIT_OFF[0], z + CIRCUIT_OFF[1]]); // points de passage obligatoires, dans l'ordre (circuit décalé sur la pointe est)
const CIRCUIT_MIN = 10000; // tour impossible en moins de 10 s (piste de 360 m : plus vite que la supercar à fond)
const M_EV_CD = 2 * 3600e3, M_POLICY_CD = 6 * 3600e3, M_SAL_COST = { 0: 0, 5: 20, 10: 40 };
export const PROJ = [['statue', '🗽', 'Statue dorée sur la place', 5000], ['feu', '🎆', 'Feu d\'artifice chaque soir', 6000], ['kiosque', '🎶', 'Kiosque à musique au parc', 7000],
  ['roue', '🎡', 'Grande roue sur la plage', 8000], ['piscine', '🏊', 'Piscine municipale', 10000]];
// 🏗️ niveaux de ville (30/12/2026, demandé par Warren) : l'île démarre en petit village et grandit avec les dons, les activités et les fêtes
export const AGES = [[1, '🛖', 'Âge des cases', 'cases en bois au toit de chaume, chemins de terre et torches'], [3, '🏛️', 'Âge colonial', 'bâtiments en pierre, rues pavées et réverbères'], [5, '🏙️', 'Âge moderne', 'bitume, signalisation, lampadaires et voitures partout'], [7, '🌆', 'Âge d\'or', 'la grande ville : station balnéaire et circuit']];
export const ageOf = n => AGES.filter(a => n >= a[0]).pop();
export const CITY = [[0, '🛖', 'Village', 'Âge des cases : mairie (case commune), ponton des pêcheurs, ajoupa du Ti Kafé, tente médicale, poste de garde, chemins de terre et torches.'],
  [3000, '🏘️', 'Bourg', 'Épicerie, port et entrepôts, stands du marché.'],
  [8000, '🏛️', 'Petite ville', 'ÂGE COLONIAL : mairie en pierre, place pavée, rues pavées et réverbères, commissariat, parc, Mode Caraïbes, agence immobilière, statue dorée. Plus de maisons de plage.'],
  [16000, '🚗', 'Ville motorisée', 'Premières voitures : garage, station-service à l\'ancienne (pompes à globe), concession (scooter, moto, citadine, berline), étals en bois sur la plage. Les voisins s\'installent.'],
  [28000, '🏦', 'Ville commerçante', 'ÂGE MODERNE : bitume et marquages, lampadaires, panneaux et abribus, conteneurs et grue au port, banque, stade, van, kiosque à musique, station-service moderne, food trucks, voitures de police, villas des voisins.'],
  [45000, '🏥', 'Ville moderne', 'Hôpital (la tente médicale disparaît), sentier balisé de la Soufrière, SUV et pick-up.'],
  [70000, '🏖️', 'Station balnéaire', 'ÂGE D\'OR : plage aménagée, grande roue, piscine municipale, les 6 maisons de plage.'],
  [100000, '🏁', 'Grande ville', 'Circuit des Alizés et ses courses, sportive et supercar, feu d\'artifice chaque soir.']];
export const UNLOCK = { job: { maire: 1, pecheur: 1, serveur: 1, medecin: 1, infirmier: 1, policier: 1, epicier: 2, docker: 2, casseur: 3, mecanicien: 4, vendeur: 4, banquier: 5 }, // médecins et infirmiers : tente médicale ; policiers : poste de garde (âge des cases)
  veh: { trott: 1, scoot: 4, moto: 4, citadine: 4, berline: 4, car: 4, van: 5, suv: 6, pickup: 6, sportive: 8, supercar: 8 },
  stand: 2, mode: 3, agence: 3, station: 4, circuit: 8, heist: { epicerie: 2, banque: 5 } };
export const lotLevel = () => 1; // tous les terrains sont achetables dès le village (Warren, 30/12/2026)
// maisons de plage en nombre limité (la limite monte avec le niveau) ; les maisons chères ne s'améliorent pas à fond tout de suite
export const BEACH_MAX = [2, 2, 3, 3, 4, 5, 6, 6];
export const PREM_MAX = [3, 4, 5, 6, 7, 8, 8, 8]; // boulevard du Lagon (8 terrains) : limité aussi, mais moins ; rue des Flamboyants : libre
export const houseCap = (h, lv) => h.beach ? Math.min(9, lv + 2) : h.prem ? Math.min(9, lv + 4) : Math.min(9, lv + 5); // pas de villa à piscine au village
const PROJ_LV = { statue: 3, kiosque: 5, roue: 7, piscine: 7, feu: 8 };
const LEVEL_GAP = 20 * 3600e3; // au plus un niveau de ville toutes les 20 h (le surplus de points est gardé)
const DON_FULL = 1000, DON_MAX = 3000; // dons : 1 point par 🪙 jusqu'à 1000 🪙 par jour et par joueur, puis 1 pour 4 jusqu'à 3000 🪙, ensuite refusé
const CITY_DAY_CAP = 150; // points d'activité max par joueur et par jour (les dons et les dépenses du maire ne sont pas plafonnés)
/* 🛠️ koudmen (coup de main) : chantier de 10 min sur le terrain de l'hôte ; un seul à la fois dans la ville ; 1 lancé par hôte toutes les 6 h.
   L'hôte paie l'étape d'avance (prix normal, étape construite tout de suite) et la ville lui rend 5 % par voisin venu aider (25 % max) à la fin, seulement s'il a encore cette étape. */
const KOUD_T = 10 * 60e3, KOUD_CD = 6 * 3600e3, KOUD_PCT = 5, KOUD_MAXP = 25, KOUD_DAY = 2, KOUD_PAY = 15, KOUD_PTS = 10, KOUD_GAP = 12000, KOUD_N = 3, KOUD_R = 10, KOUD_MAXH = 12;
/* 🌦️ météo de l'île : tirée par le serveur (la même pour tous), world.ville.wx = { k, t, until, next } ; [emoji, nom, durée min, durée max (en minutes)]
   Effets légers, toujours dans les plafonds existants : pêcheur ×1,2 sous la pluie (villePay), coquillage +1 🪙 après la pluie (20 par jour, inchangé),
   énergie qui baisse un peu plus vite dehors par vent fort, surprises (SPONT) à l'abri sous la pluie, pas de course de yoles par houle. */
export const WX = { beau: ['☀️', 'Grand beau', 30, 60], pluie: ['🌧️', 'Averse tropicale', 5, 10], arc: ['🌈', 'Arc-en-ciel', 10, 10], houle: ['🌊', 'Houle', 30, 45], vent: ['💨', 'Alerte vent fort', 20, 30] };
const WX_NEXT = [['beau', 40], ['pluie', 32], ['houle', 20], ['vent', 8]]; /* tirage après un beau temps (poids) ; pluie → arc-en-ciel → beau ; houle / vent → beau */
const WX_FISH = 1.2, WX_SHELL = 1, WX_WIND_E = .3, WX_DRY = /marché|Ti Kafé|mairie/; /* lieux abrités des surprises (galeries, halle, ajoupa) */
const WX_NEWS = { pluie: '🌧️ Météo : grosse averse tropicale ! Abritez-vous sous les galeries… les pêcheurs, eux, se frottent les mains (paie ×1,2).',
  arc: '🌈 Météo : la pluie s\'arrête, un arc-en-ciel sur l\'île ! La mer a ramené des coquillages sur les plages (+1 🪙).',
  houle: '🌊 Météo : la houle se lève, belles vagues au large. Les yoles restent au port !', vent: '💨 Météo : alerte vent fort ! Tenez vos chapeaux, on se fatigue plus vite dehors.' };
const WX_SAY = { beau: '« Quel soleil ! Pense à boire un jus de coco, mon enfant. »', pluie: '« Lapli ka tonbé ! Mets-toi vite à l\'abri sous la galerie. »',
  arc: '« Après la pluie, le beau temps… et les coquillages ! Va voir sur la plage. »', houle: '« La mer est grosse aujourd\'hui, ne va pas nager trop loin. »', vent: '« Quel vent ! Tiens bien ton chapeau, et repose-toi un peu. »' };
/* 🤝 relations entre joueurs (idée « Sims ») : score par paire (ids triés) dans world.ville.rel = { 'idA|idB': [points, vus ensemble (ms), jour de Paris, points du jour, étape max déjà fêtée] }.
   Points gagnés SEULEMENT par des actions faites ensemble et vérifiées par le serveur (fête, même émote à < 8 m, course, koudmen, réaction sur le fil, même événement) :
   10 points par paire et par jour ; deux comptes immobiles côte à côte ne gagnent rien. Aucune pièce : avantages = amis sur la carte, +5 % de paie près d'un ami (villePay), aspiration Cœur de l'île. */
export const REL_STEPS = [[10, '👋', 'Connaissance'], [40, '🙂', 'Copain'], [100, '🤝', 'Ami'], [250, '💛', 'Meilleur ami']];
export const REL_DAY = 10, REL_FRIEND = 3; /* étape « Ami » (index 1 à 4) */
const REL_MAX = 4000, REL_DECAY = 14 * 864e5, REL_GONE = 30 * 864e5, REL_EMO_R = 8, REL_EMO_CD = 60e3, REL_EMO_FRESH = 15000, REL_SEE_R = 20, REL_WORK_R = 20, REL_PAY = .05, REL_EV_R = 30;
const REL_PTS = { party: 3, guests: 2, emote: 1, race: 3, koud: 3, react: 1, event: 2 }, REL_ASP = [5, 10, 15, 25]; /* points d'aspiration Cœur de l'île à chaque nouvelle étape */
const relKey = (a, b) => a < b ? a + '|' + b : b + '|' + a;
const relStep = n => REL_STEPS.filter(s => n >= s[0]).length; /* 0 = pas encore de lien, 1 Connaissance … 4 Meilleur ami */
const cityLock = (lv, what) => ({ who: '🔒 Pas encore', text: `${what} arrive au **niveau ${lv} de la ville** (${CITY[lv - 1][1]} ${CITY[lv - 1][2]}). Fais grandir l'île : dons à la mairie, services, livraisons, fêtes…` });
// 4) 🛵 véhicules (vitesse en m/s ; la voiture vient du garage Discolife)
export const VEH = [['trott', '🛴', 'Trottinette électrique', 300], ['scoot', '🛵', 'Scooter', 900], ['moto', '🏍️', 'Moto sportive', 2000],
  ['citadine', '🚗', 'Citadine', 1500], ['berline', '🚘', 'Berline', 2500], ['van', '🚐', 'Van', 3500], ['suv', '🚙', 'SUV', 4000], ['pickup', '🛻', 'Pick-up', 4500], ['sportive', '🏎️', 'Sportive', 9000], ['supercar', '🚀', 'Supercar', 16000]];
export const VCOL = ['#e53945', '#3b7bff', '#ffffff', '#1b1b2e', '#3bd16f', '#ffd84a', '#ff8a3d', '#ff5c8a', '#b07cff', '#9aa0aa', '#2bb5b0', '#7a4a1c'];
// 🧍 personnalisation du personnage (gratuite)
export const LOOK = { skin: 8, hair: ['court', 'afro', 'locks', 'nattes', 'tresses', 'chignon', 'rase'], hc: 8, beard: ['', 'barbe', 'bouc'], pants: 8, shoes: 6 };
// 🎯 missions de départ (une seule fois par joueur)
export const TUTO = [['look', '🧍', 'Crée ton personnage (bouton 🧍)', 30], ['talk', '💬', 'Parle à un habitant (Jorel, Mamie Colette, Tonton Max ou Odette)', 20], ['job', '📋', 'Prends un métier au tableau de la mairie', 30],
  ['work', '💼', 'Fais ton premier service (ou un petit boulot au marché)', 50], ['shell', '🐚', 'Ramasse un coquillage sur la plage', 20], ['buy', '🛍️', 'Achète un vêtement, un véhicule ou un terrain (ou fais construire)', 50], ['donate', '🏛️', 'Fais un don à la mairie pour faire grandir la ville', 30]];
const TUTO_BONUS = 150;
// 🎯 envies du jour (façon Sims) : 3 par jour (heure de Paris), tirées par le serveur selon le niveau de la ville, le métier et ce qu'on possède.
// [clé, emoji, texte, niveau mini, cible, aspiration liée, options { job, at: [x, z], npc, ok: (maison, profil, p.vil, jour) => bool }]
// L'avancement vient seulement des actions déjà validées par le serveur (services, livraisons, coquillages, PNJ, volcan, circuit, positions non « sautées »…).
const hasMotor = (h, p, s) => (s.veh || []).some(k => k !== 'trott' && (UNLOCK.veh[k] || 1) <= h.cityLv()) || (!!p.car && h.vVip(p));
const jobOk = (h, p, s) => (s.n || 0) < MAX_DAY && !(s.jail > Date.now()); /* envie de métier encore faisable aujourd'hui */
export const GOALS = [
  ['serve2', '💼', 'Faire 2 services (ou petits boulots au marché)', 1, 2, 'bat', { ok: (h, p, s) => (s.n || 0) <= MAX_DAY - 2 }],
  ['donate', '🏛️', 'Faire un don pour la ville', 1, 1, 'bat', { ok: (h, p, s, d) => !(s.donDay === d && s.donN >= DON_MAX) }],
  ['city20', '🏗️', 'Rapporter 20 points à la ville', 1, 20, 'bat', { ok: (h, p, s, d) => !(s.cpDay === d && s.cpN > CITY_DAY_CAP - 20) }],
  ['collect', '💰', 'Encaisser la caisse de ton stand', 2, 1, 'bat', { ok: (h, p) => Object.values(h.villeEco().stands).some(x => x.o === p.id) }],
  ['ride', '🛴', 'Rouler 300 m en trottinette', 1, 300, 'pilote', { ok: (h, p, s) => (s.veh || []).includes('trott') }],
  ['drive', '🚗', 'Rouler 1 km en voiture ou à moto', 4, 1000, 'pilote', { ok: hasMotor }],
  ['fast', '📦', 'Livrer un colis en moins de 90 s', 2, 1, 'pilote', { job: 'docker', ok: jobOk }],
  ['lap', '🏁', 'Faire un tour du circuit des Alizés', 8, 1, 'pilote', { at: [CIRCUIT_OFF[0], CIRCUIT_OFF[1] - 142] }],
  ['race', '🏎️', 'Terminer une course au circuit (même seul)', 8, 1, 'pilote', { at: [CIRCUIT_OFF[0] - 14, CIRCUIT_OFF[1] - 142] }],
  ['shell3', '🐚', 'Ramasser 3 coquillages sur la plage', 1, 3, 'peche', { ok: (h, p, s, d) => !(s.shellDay === d && s.shellN > 17) }],
  ['ponton', '🎣', 'Aller au bout du ponton des pêcheurs', 1, 1, 'peche', { at: [121, -20] }],
  ['swim', '🏊', 'Nager 10 secondes dans la mer', 1, 10, 'peche'],
  ['fish', '🐟', 'Faire un service de pêcheur', 1, 1, 'peche', { job: 'pecheur', ok: jobOk }],
  ['mairie', '🏛️', 'Passer à la mairie', 1, 1, 'notable', { at: [SPOTS.mairie[0], SPOTS.mairie[1]] }],
  ['good2', '✅', 'Réussir 2 services avec le bon choix', 1, 2, 'notable', { ok: (h, p, s) => { const j = (h.V().jobs[p.id] || {}).k; return j !== 'docker' && j !== 'casseur' && (s.n || 0) <= MAX_DAY - 2; } }],
  ['event', '🎉', 'Aller à un événement (surprise ou du maire)', 1, 1, 'notable'],
  ['mayor', '🏛️', 'Faire un service de maire', 1, 1, 'notable', { job: 'maire', ok: jobOk }],
  ['colette', '👵', 'Écouter un proverbe de Mamie Colette', 1, 1, 'coeur', { npc: 'colette' }],
  ['max', '🧩', 'Jouer aux devinettes avec Tonton Max', 1, 1, 'coeur', { npc: 'max' }],
  ['odette', '🐈', 'Aider Odette à chercher Ti-Mine, son chat', 1, 1, 'coeur', { npc: 'odette' }],
  ['talk3', '💬', 'Discuter avec 3 habitants', 1, 3, 'coeur', { ok: (h, p, s, d) => s.talkD !== d || (s.talkN || 0) <= 9 }],
  ['feed2', '📣', 'Réagir à 2 posts du fil de l\'île', 1, 2, 'coeur', { ok: (h, p, s, d) => !(s.reactDay === d && s.reactN > FEED_REACT_DAY - 2) && (h.V().feed || []).filter(x => x.by !== p.id && !(x.who || []).includes(p.id)).length >= 4 }],
  ['climb', '🌋', 'Grimper au sommet de la Soufrière', 1, 1, 'coeur', { at: [VOLCAN.x, VOLCAN.z], ok: (h, p, s, d) => s.climbD !== d }],
  ['ami', '🤝', 'Passer un moment avec un ami (danser ensemble, fête, course, koudmen…)', 1, 1, 'coeur', { ok: (h, p) => h.relView(p.id).l.some(x => x.st >= 1) }], /* seulement si on a déjà au moins une connaissance */
  ['koud', '🛠️', 'Donner un coup de main à un koudmen', 1, 1, 'coeur', { ok: (h, p, s, d) => { const K = h.koudOn(), L = h.V().koudLast; return !(s.koudDay === d && (s.koudN || 0) >= KOUD_DAY) && (K && K.owner !== p.id && K.end - Date.now() > 4 * 60e3); } }], /* proposée seulement si un voisin a lancé un koudmen ces dernières 24 h */
  ['party', '🎶', 'Faire la fête (chez toi ou chez un voisin)', 1, 1, 'coeur', { ok: (h, p, s) => s.house !== undefined && s.house !== null && (s.hl || 0) >= 1 }],
  ['eat', '🥟', 'Manger un bon plat (stand d\'un voisin ou étal du marché)', 1, 1, 'coeur', { at: [ND_MKT[0], ND_MKT[1]], ok: (h, p, s, d) => s.eatDay !== d || (s.eatN || 0) < EAT_DAY - 1 }],
  ['jorel', '🪙', 'Donner 20 🪙 à Jorel (il s\'en souviendra…)', 1, 1, 'filou', { npc: 'jorel', ok: (h, p) => p.coins >= 40 }],
  ['scout', '👀', 'Repérer la porte arrière de l\'épicerie', 2, 1, 'filou', { at: [HEIST.epicerie[0], HEIST.epicerie[1]] }],
  ['scoutb', '🕶️', 'Repérer la porte arrière de la banque', 5, 1, 'filou', { at: [HEIST.banque[0], HEIST.banque[1]] }],
  ['heist', '🦹', 'Réussir un coup (casseur)', 3, 1, 'filou', { job: 'casseur', ok: jobOk }]];
const GOALK = Object.fromEntries(GOALS.map(g => [g[0], g]));
// aspirations : [clé, emoji, nom, paliers de points, titres des 4 paliers (badge dans p.lims)]
export const ASPI = [['bat', '🏗️', 'Bâtisseur', ['Apprenti maçon', 'Bâtisseur', 'Maître d\'œuvre', 'Architecte de l\'île']],
  ['pilote', '🏁', 'Pilote', ['Conducteur du dimanche', 'Pilote', 'As du volant', 'Légende des Alizés']],
  ['peche', '🎣', 'Pêcheur légendaire', ['Ramasseur de coquillages', 'Pêcheur du ponton', 'Loup de mer', 'Pêcheur légendaire']],
  ['notable', '🏛️', 'Notable', ['Voisin respecté', 'Figure du bourg', 'Notable', 'Grand notable']],
  ['coeur', '🤝', 'Cœur de l\'île', ['Visage connu', 'Ami de tous', 'Âme du quartier', 'Cœur de l\'île']],
  ['filou', '🦹', 'Filou', ['Petit malin', 'Filou', 'Roi de la combine', 'Insaisissable']]];
const ASPK = Object.fromEntries(ASPI.map(a => [a[0], a]));
const ASP_TIERS = [50, 150, 350, 700], ASP_PTS = 10, GOAL_PAY = 15, GOAL_XP = 10, GOAL_ALL = 15, GOAL_SEASON = 30;
const aspTier = n => ASP_TIERS.filter(t => n >= t).length;
// 📣 le fil de l'île (31/12/2026, idée « GTA VI ») : chaque nouvelle de la ville devient un post ; réactions et phrases toutes faites (pas de texte libre, rien à modérer)
// support selon l'âge : niveaux 1-2 crieur du marché, 3-4 Gazette de l'île, 5+ fil sur téléphone (seul l'habillage change)
export const FEED_MAX = 40, FEED_VIEW = 15, FEED_POST_DAY = 3, FEED_REACT_DAY = 30, FEED_REACT = ['❤️', '😂', '🔥', '👏'];
export const feedName = n => n >= 5 ? '📱 Le fil' : n >= 3 ? '📰 La Gazette de l\'île' : '📢 Le crieur du marché';
// [emoji, phrase, condition] ; {job} = son métier, {maison} = sa maison, {addr} = son adresse
const FEED_LINES = [['👋', 'Bonjour tout le monde, belle journée sur l\'île !'], ['🌅', 'Coucher de soleil sur le lagon, trop beau !'], ['🌋', 'Je suis monté(e) au sommet de la Soufrière, quelle vue !'],
  ['🏖️', 'Il fait chaud aujourd\'hui : direction la plage !'], ['🐚', 'J\'ai trouvé un joli coquillage sur la plage !'], ['🎣', 'Ça mord bien au bout du ponton aujourd\'hui !'],
  ['☕', 'Un petit café au Ti Kafé, quelqu\'un ?'], ['🎶', 'Ce soir on danse ! Qui est partant ?'], ['📦', 'Je cherche un binôme pour livrer des colis !'],
  ['🏛️', 'On fait grandir la ville ensemble ? Tous à la mairie !'], ['🙏', 'Merci à tous ceux qui aident la ville à grandir !'], ['🐈', 'Quelqu\'un a vu Ti-Mine, le chat d\'Odette ?'],
  ['🛴', 'Balade en trottinette au bord de la mer, le bonheur !'], ['👀', 'Gardez un œil sur l\'épicerie, il paraît qu\'un casseur rôde…', s => s.lv >= 2],
  ['🏁', 'Qui vient me battre au circuit des Alizés ?', s => s.lv >= UNLOCK.circuit], ['🚗', 'Belle balade en voiture, la route du bord de mer est magnifique !', s => s.motor],
  ['💼', 'Fier(e) d\'être {job} dans notre ville !', s => s.job], ['😅', 'Grosse journée comme {job}, je suis épuisé(e) !', s => s.job], ['🙋', 'Je cherche du travail : qui embauche en ville ?', s => !s.job],
  ['🔨', 'Les travaux avancent au {addr} !', s => s.addr], ['🏠', 'Venez voir ma {maison} au {addr} !', s => s.maison], ['🎉', 'Qui vient faire la fête chez moi, au {addr} ?', s => s.maison]];
// 🐚 coquillages à ramasser sur la plage (mêmes positions dans ville3d.js)
export const SHELLS = [[-80, 100], [-55, 103], [-30, 98], [-8, 104], [15, 101], [35, 105], [58, 99], [82, 103], [-101, 60], [-104, 20], [-100, -30], [102, 60], [104, 30], [-60, -101], [30, -103]];
const HCOL = ['#ffe1a8', '#b8e6ff', '#ffc2d1', '#c9f2c2', '#fff3b0', '#e3d0ff', '#ffd6a5', '#ffffff'];
const dist = (a, x, z) => Math.hypot(a.x - x, a.z - z);

export function installVille(House) {
  const origMsg = House.prototype.mgMsg, origSync = House.prototype.mgSync, origPub = House.prototype.pub;
  const origCard = House.prototype.profileCard;
  if (origCard) House.prototype.profileCard = function (t, T, roleOf) { const c = origCard.call(this, t, T, roleOf); try { const L = c.components[0].components; L.splice(Math.max(0, L.length - 2), 0, ...this.villeSection(t)); } catch (e) { console.log('profil ville', e); } return c; };
  House.prototype.pub = function (p) { const o = origPub.call(this, p); if (p.vil) { o.vw = p.vil.wear || null; o.vh = p.vil.house ?? null; o.vl = p.vil.look || null; o.vc = p.vil.vc || null; } return o; };
  House.prototype.mgMsg = async function (ws, a, p, m) {
    if (m && m.g === 'ville') return this.villeMsg(ws, a, p, m);
    return origMsg.call(this, ws, a, p, m);
  };
  House.prototype.mgSync = function (ws) {
    const r = origSync.call(this, ws); const a = this.att(ws);
    if (a && a.id && this.profiles[a.id]) this.send(ws, { t: 'ville', s: this.villeView(this.profiles[a.id]) });
    return r;
  };

  Object.assign(House.prototype, {
    V() {
      const v = this.world.ville = this.world.ville || { jobs: {}, bonus: null, duty: {}, news: [] }; CITYLV = () => (this.world.ville.city || { n: 1 }).n; // noms des maisons selon l'âge, dès le démarrage
      if (!v.city) this.cityReset1(v);
      if (!v.city.comp1) this.cityComp1(v);
      const now = Date.now(); let changed = false;
      for (const [id, j] of Object.entries(v.jobs)) {
        const gone = !this.profiles[id] || !J[j.k] || now - (j.w || j.t) > IDLE || (j.k === 'maire' && now - j.t > MANDAT);
        if (gone) { if (j.k === 'maire') v.lastMayor = { id, t: now }; /* l'ancien maire ne reprend pas le fauteuil pendant 24 h */ if (j.k === 'maire' && this.profiles[id]) this.villeNews(`🏛️ Fin du mandat de ${this.profiles[id].name} : le fauteuil de maire est libre !`); delete v.jobs[id]; changed = true; }
      }
      for (const [id, u] of Object.entries(v.duty)) if (u < now) { delete v.duty[id]; changed = true; }
      if (now - (this._relMT || 0) > 3600e3) { this._relMT = now; this.relMaint(); } /* 🤝 relations : perte douce et nettoyage, une fois par jour */
      if (changed) this.save();
      return v;
    },
    mairie() { const v = this.V(); const M = v.mairie = v.mairie || { beach: [], decor: [], tax: 0, sal: 0, salEnd: 0, ev: null, evCd: {}, mayor: null, inf: 0, earned: 0, lastPlay: 0, decayT: 0, pres: {} };
      const now = Date.now(), mid = Object.keys(v.jobs).find(id => v.jobs[id].k === 'maire') || null;
      if (M.mayor !== mid) { M.mayor = mid; M.inf = 0; M.earned = 0; M.lastPlay = now; M.decayT = now; M.tax = 0; M.sal = 0; } // nouveau maire : on repart de zéro (la plage et les décors restent)
      if (M.sal && now > M.salEnd) M.sal = 0;
      if (mid && now - M.lastPlay > 864e5 && now - M.decayT > 864e5) { M.inf = Math.floor(M.inf * .75); M.decayT = now; } // le maire ne joue plus : il perd de l'influence chaque jour
      if (M.ev && M.ev.end < now) M.ev = null;
      return M; },
    vLap(a, p, x, z, vk, now) { // 🏁 chrono du circuit, mesuré ici à partir des positions reçues
      if (this.cityLv() < UNLOCK.circuit) return; const LP = this._laps = this._laps || {}; let L = LP[a.id]; const [CX, CZ] = CIRCUIT_OFF; if (!vk || !(x > CX - 80 && x < CX + 80 && z > CZ - 228 && z < CZ - 112)) { delete LP[a.id]; return; } /* zone du circuit (décalé sur la pointe est) */
      const inStart = Math.abs(x - CIRCUIT_OFF[0]) < 4.5 && Math.abs(z - CIRCUIT_OFF[1] + 142) < 7;
      if (L) { const k = L.cp === 0 ? 0 : L.cp === 1 ? 1 : L.cp === 3 ? 2 : -1; if (k >= 0 && Math.hypot(x - CIRCUIT_CP[k][0], z - CIRCUIT_CP[k][1]) < 14) L.cp |= 1 << k; }
      if (inStart && !(L && L.inS)) { if (L && L.cp === 7 && now - L.t0 >= CIRCUIT_MIN) this.vLapDone(p, now - L.t0, vk); LP[a.id] = L = { t0: now, cp: 0, inS: true }; }
      else if (L) L.inS = inStart; },
    async announceVille() { // 📣 annonce générale de la mise à jour « la ville grandit » (une seule fois, demandée par Warren le 30/12/2026)
      const X = this.X(); if (X.annVille1 === 1) return; const ch = await this.chanId(/annonce/i, 0) || this.env.ANNOUNCE_CHANNEL_ID; if (!ch) return; X.annVille1 = 1; this.save();
      const base = 'https://discolife.warren-molongo.workers.dev';
      const r = await this.discord('POST', `/channels/${ch}/messages`, {
        content: '@everyone 🏗️ **Grosse mise à jour de la 🌴 Ville de Discolife !**', allowed_mentions: { parse: ['everyone'] },
        embeds: [{ color: 0x3bd16f, title: '🛖 Nouveau départ : à vous de faire grandir l\'île !', description: [
          '🛖 **Nouveau départ** : l\'île redevient un petit village (mairie, ponton des pêcheurs, Ti Kafé, chemins de terre). **Tout ce que vous aviez dépensé en ville vous a été remboursé** (terrains, maisons, véhicules, stands, dons).',
          '🏗️ **La ville grandit avec vous** : 8 niveaux, du village à la grande ville. Dons à la mairie, services, livraisons, courses, montée du volcan et fêtes font monter la barre. À chaque niveau, de nouveaux **bâtiments, routes, métiers et véhicules** apparaissent pour de vrai.',
          '🏠 **Des maisons dès le village** : les maisons de plage sont en nombre limité et s\'agrandissent avec le niveau de la ville.',
          '🏛️ **Le maire gouverne** : thèmes de ville (carnaval, fleurs, nuit des lumières, Noël créole), **défilé du carnaval en musique** dans les rues, feu d\'artifice partout, annonces aux habitants, prime de la ville et **grand chantier** (activités ×2). Tout est payé en influence, jamais avec ses pièces.',
          '🏁 **Vraies courses à plusieurs** sur le circuit des Alizés (au niveau 8) : grille, 5 feux rouges, 3 tours, podium.',
          '⛰️ **La Soufrière** est devenue un vrai volcan, avec son cratère et sa lave.',
          '', '👉 Entrez en ville (`/ville` ou dans l\'Activité Discolife) et faites grandir l\'île ensemble !'].join('\n'), footer: { text: 'Bonne partie à tous · La Maison' } }],
        components: [{ type: 1, components: [{ type: 2, style: 1, label: 'Ouvrir Discolife', emoji: { name: '🏠' }, custom_id: 'launch:annonce' }, { type: 2, style: 5, label: 'Version navigateur', url: base }] }] });
      if (!r) { X.annVille1 = 0; this.save(); console.log('annonce ville : échec'); } },
    // 🎉 événements surprises éparpillés sur l'île (un à la fois, 8 min, toutes les 10 à 20 min quand il y a du monde en ville)
    vSpont(a, p, x, z, now, prev) { const v = this.V(); let S = v.spont;
      if (S && S.end < now) { v.spont = S = null; v.spontNext = now + (10 + rnd(11)) * 60e3; this.vBcastTown({ t: 'vspont', s: null }); }
      if (!S && now > (v.spontNext || 0)) { const wk = this.wxK(), ok = (e, w) => wk !== 'pluie' || WX_DRY.test(w[2]); /* 🌧️ sous la pluie : seulement les lieux abrités ; 🌊 houle : pas de course de yoles */
        const L = SPONT.filter(e => e[4] <= this.cityLv() && e[0] !== v.spontLast && !(wk === 'houle' && e[0] === 'yoles') && e[3].some(w => ok(e, w))); const e = L[rnd(L.length)]; if (!e) return; const W3 = e[3].filter(w => ok(e, w)), w = W3[rnd(W3.length)];
        v.spont = S = { k: e[0], e: e[1], n: e[2], x: w[0], z: w[1], w: w[2], end: now + 8 * 60e3, seen: [] }; v.spontLast = e[0]; this.villeNews(`${e[1]} ${e[2]} (${w[2]}) : venez vite !`); this.vBcastTown({ t: 'vspont', s: this.spontView() }); this.save(); }
      if (S && !S.seen.includes(a.id) && Math.hypot(x - S.x, z - S.z) < 10 && S.seen.length < 40 && prev && Math.hypot(x - prev.x, z - prev.z) < 60) { /* pas de récompense après un « saut » de position */ S.seen.push(a.id); this.relEvent(a.id, S.seen, x, z); p.coins += 15; this.cityAdd(p, 5); this.vGoal(p, 'event'); this.vNdAdd(p, 0, 0, 20); this.pushProf(p); this.toast(a.id, `${S.e} ${S.n} : tu es venu ! +15 🪙 · +5 points pour la ville`); this.save(); } },
    // 🌦️ météo : avancée à chaque position reçue (vPosMsg) et à chaque vue ; un seul bulletin dans le fil par changement
    vWx(now = Date.now(), force) { const v = this.world.ville; if (!v) return { k: 'beau', until: 0, next: 'beau' }; let W = v.wx;
      if (W && WX[W.k] && W.until > now && !force) return W;
      const prevK = W && WX[W.k] ? W.k : null; let k = force && WX[force] ? force : W && WX[W.next] ? W.next : 'beau';
      if (!force && W && now - W.until > 15 * 60e3 && k === 'arc') k = 'beau'; /* personne en ville depuis longtemps : pas d'arc-en-ciel d'une pluie que personne n'a vue */
      const D = WX[k], pick = () => { const tot = WX_NEXT.reduce((a, b) => a + b[1], 0); let r = Math.random() * tot; for (const [q, w] of WX_NEXT) { if ((r -= w) < 0) return q; } return 'beau'; };
      v.wx = W = { k, t: now, until: now + (D[2] + Math.random() * (D[3] - D[2])) * 60e3, next: k === 'pluie' ? 'arc' : k === 'beau' ? pick() : 'beau' };
      if (k !== prevK || force) { const V = this.wxView(); for (const ws of this.sockets()) { const id = this.att(ws).id; if (id && this.profiles[id]) this.send(ws, { t: 'vwx', wx: V }); }
        if (prevK && k !== prevK && k !== 'beau') this.vFeed('news', WX_NEWS[k]); } /* un bulletin par changement ; le retour du beau temps n'en fait pas (≈ 1 post par heure au plus, le fil reste aux joueurs) */
      this.save(); return W; },
    wxK() { return this.vWx().k; },
    wxView() { const W = this.vWx(), D = WX[W.k], N = WX[W.next] || WX.beau; return { k: W.k, e: D[0], n: D[1], t: W.t, until: W.until, next: W.next, ne: N[0], nn: N[1], clear: W.k === 'beau' || W.k === 'arc' ? 0 : W.until, say: WX_SAY[W.k] }; },
    spontView() { const S = this.world.ville.spont; return S && S.end > Date.now() ? { k: S.k, e: S.e, n: S.n, x: S.x, z: S.z, w: S.w, end: S.end } : null; },
    // 🛠️ koudmen : coup de main des voisins sur un chantier de maison (v.koud, un seul à la fois, comme la fête)
    koudOn() { const k = (this.world.ville || {}).koud; return k && k.end > Date.now() ? k : null; },
    koudDone(k) { return Object.values(k.h || {}).filter(x => x.n >= KOUD_N).length; },
    koudPct(k) { return Math.min(KOUD_MAXP, KOUD_PCT * this.koudDone(k)); },
    koudView(p) { const k = this.koudOn(); if (!k || !HOUSES[k.i]) return null; const H = (k.h || {})[p.id] || null;
      return { i: k.i, addr: HOUSES[k.i].addr, owner: (this.profiles[k.owner] || {}).name || '?', mine: k.owner === p.id, lv: k.lv, end: k.end, n: this.koudDone(k), pct: this.koudPct(k), maxp: KOUD_MAXP, need: KOUD_N, gap: KOUD_GAP,
        me: H ? { n: H.n, t: H.t } : { n: 0, t: 0 }, paid: k.owner === p.id ? k.paid : undefined }; },
    koudMe(p) { const s = this.vilP(p), d = parisDay(), now = Date.now(); return { next: (s.koudT || 0) + KOUD_CD > now ? (s.koudT || 0) + KOUD_CD : 0, left: KOUD_DAY - (s.koudDay === d ? s.koudN || 0 : 0), day: KOUD_DAY, pct: KOUD_PCT, maxp: KOUD_MAXP, pay: KOUD_PAY, pts: KOUD_PTS, min: KOUD_T / 60e3 }; },
    vKoudTick(now) { const k = (this.world.ville || {}).koud; if (k && k.end <= now) this.vKoudEnd(); },
    vKoudEnd(cancel) { const v = this.world.ville, k = v.koud; if (!k) return; v.koud = null; const o = this.profiles[k.owner], h = HOUSES[k.i], n = this.koudDone(k);
      if (cancel || !o || !h) { if (o) delete this.vilP(o).koudSid; this.vBcastTown({ t: 'vkoud', off: 1 }); this.save(); this.villeBcast(); return; }
      const s = this.vilP(o), E = this.villeEco(), pct = this.koudPct(k);
      /* remboursement seulement si l'hôte a toujours ce terrain et cette étape (revendre annule le koudmen : jamais de remboursement d'une étape revendue) */
      const ok = s.house === k.i && E.houses[k.i] === k.owner && (s.hl || 0) >= k.lv && k.id === s.koudSid; delete s.koudSid;
      const back = ok ? Math.max(0, Math.min(Math.floor(k.paid * pct / 100), k.paid, s.spent || 0)) : 0;
      if (back) { o.coins += back; s.spent = (s.spent || 0) - back; this.pushProf(o); }
      this.vFeed('news', n ? `🛠️ Koudmen terminé chez ${o.name} (${h.addr}) : ${n} voisin${n > 1 ? 's' : ''} ${n > 1 ? 'sont venus' : 'est venu'} aider, −${pct} % sur les travaux !` : `🛠️ Koudmen terminé chez ${o.name} (${h.addr}) : personne n'est venu cette fois…`);
      this.toast(k.owner, back ? `🛠️ Ton koudmen est fini : ${n} coup${n > 1 ? 's' : ''} de main, la ville te rend ${back} 🪙 (−${pct} %) !` : n ? '🛠️ Ton koudmen est fini (pas de remboursement : l\'étape n\'est plus à toi).' : '🛠️ Ton koudmen est fini : personne n\'est venu, la prochaine fois préviens tes voisins !');
      this.vBcastTown({ t: 'vkoud', off: 1 }); this.save(); this.villeBcast(); },
    vKoudPos(a, p, x, z, trusted) { const k = this.koudOn(); if (!k) return; const H = (k.h || {})[a.id]; if (!H || H.n <= 0 || H.n >= KOUD_N) return; const h = HOUSES[k.i]; if (!h) return;
      if (!trusted || Math.hypot(x - h.x, z - h.z) > KOUD_R + 4 || Date.now() - H.t > 60000) { H.n = 0; H.t = 0; this.toast(a.id, '🛠️ Tu as quitté le chantier : ton coup de main est à recommencer (reste près du chantier).'); } },
    vKoudHelp(ws, a, p, now) { const k = this.koudOn(), who = '🛠️ Koudmen'; if (!k || !HOUSES[k.i]) return this.villeTo(ws, p, { who, text: 'Il n\'y a pas de koudmen en ce moment.' });
      if (k.owner === p.id) return this.villeTo(ws, p, { who, text: 'C\'est ton chantier : tu ne peux pas t\'aider toi-même ! Préviens tes voisins, chaque coup de main te fait gagner 5 %.' });
      const q = this.vIn(a.id), h = HOUSES[k.i]; if (!q || q.x >= 380) return this.villeTo(ws, p, { who, text: 'Viens sur le chantier, dans la ville.' });
      if (now - (q.jt || 0) < 10000) return this.villeTo(ws, p, { who, text: 'Reprends ton souffle une seconde, puis donne ton coup de main.' }); /* 🚫 pas juste après un « saut » de position */
      if (dist(q, h.x, h.z) > KOUD_R) return this.villeTo(ws, p, { who, text: `Approche-toi du chantier de ${(this.profiles[k.owner] || {}).name || '?'} (${h.addr}).` });
      k.h = k.h || {}; const H = k.h[p.id] = k.h[p.id] || { n: 0, t: 0 };
      if (H.n >= KOUD_N) return this.villeTo(ws, p, { who, text: 'Tu as déjà donné ton coup de main sur ce chantier. Merci !' });
      if (this.koudDone(k) >= KOUD_MAXH) return this.villeTo(ws, p, { who, text: 'Il y a déjà assez de monde sur ce chantier. Merci quand même !' });
      if (H.n > 0 && now - H.t > 60000) { H.n = 0; H.t = 0; }
      if (H.n > 0 && now - H.t < KOUD_GAP) { this.toast(a.id, `🛠️ Doucement ! Encore ${Math.ceil((KOUD_GAP - (now - H.t)) / 1000)} s avant le prochain geste (${H.n}/${KOUD_N}).`); return this.villeTo(ws, p); }
      H.n++; H.t = now; const o = this.profiles[k.owner];
      if (H.n < KOUD_N) { this.toast(a.id, `🛠️ Coup de main ${H.n}/${KOUD_N} : reste sur le chantier et recommence dans ${KOUD_GAP / 1000} s.`); this.save(); return this.villeTo(ws, p); }
      const s = this.vilP(p), d = parisDay(); if (s.koudDay !== d) { s.koudDay = d; s.koudN = 0; } const paid = s.koudN < KOUD_DAY;
      if (paid) { s.koudN++; p.coins += KOUD_PAY; this.cityAdd(p, KOUD_PTS); this.addXP(p, 3); this.vNdAdd(p, 10, 0, 10); } else this.vNdAdd(p, 0, 0, 5); /* l'hôte offre le repas : faim et moral remontent */
      this.vGoal(p, 'koud'); this.relAdd(p.id, k.owner, REL_PTS.koud); /* 🤝 coup de main : l'hôte et l'aidant */ const n = this.koudDone(k), pct = this.koudPct(k);
      if (o) this.toast(k.owner, `🛠️ ${p.name} t'a donné un coup de main ! ${n} aide${n > 1 ? 's' : ''} : −${pct} % sur ton étape (remboursé à la fin du koudmen).`);
      this.vBcastTown({ t: 'vkoud', n, pct, by: p.name }); this.pushProf(p); this.save(); this.villeTo(ws, p);
      return this.villeTo(ws, p, { who: '🛠️ Merci pour le coup de main !', text: `${paid ? `+${KOUD_PAY} 🪙 · +${KOUD_PTS} points pour la ville · 🍽️ +10 · 🎉 +10 (${(o || {}).name || 'l\'hôte'} t'offre le repas)` : `Tu as déjà été payé pour ${KOUD_DAY} koudmen aujourd'hui, mais ton aide compte quand même pour ${(o || {}).name || 'l\'hôte'} 🎉 +5`}.\nLe chantier en est à **${n} coup${n > 1 ? 's' : ''} de main** (−${pct} %).` }); },
    // 🏗️ niveaux de ville
    city() { const v = this.world.ville || this.V(); return v.city = v.city || { n: 1, pts: 0, top: {} }; },
    cityLv() { CITYLV = () => this.city().n; return this.city().n; },
    cityDonate(p, n) { // 🎁 don pour la ville (mairie, Discord, tableau de bord) : un joueur riche ne peut pas faire sauter les niveaux tout seul
      const s = this.vilP(p), d = parisDay(); if (s.donDay !== d) { s.donDay = d; s.donN = 0; s.donXp = 0; } const left = DON_MAX - s.donN; if (left <= 0) return { err: `Tu as déjà donné ${DON_MAX} 🪙 aujourd'hui : merci ! Reviens demain (la ville grandit avec tout le monde).` };
      n = Math.min(n, left); if (p.coins < n) return { err: `Il te faut ${n} 🪙.` }; const full = Math.max(0, Math.min(n, DON_FULL - s.donN)), pts = full + Math.floor((n - full) / 4);
      p.coins -= n; s.donN += n; const xp = Math.min(Math.ceil(n / 25), 20 - (s.donXp || 0)); if (xp > 0) { s.donXp = (s.donXp || 0) + xp; this.addXP(p, xp); } this.cityAdd(p, pts, true); this.vGoal(p, 'donate'); return { n, pts }; },
    spotName(k) { const lv = this.cityLv(); return k === 'commissariat' && lv < 3 ? '👮 le poste de garde' : k === 'hopital' && lv < 6 ? '⛺ la tente médicale' : SPOTS[k][2]; }, // lieux de travail selon l'âge
    cityLegacy() { const C = this.city(), cur = CITY[C.n - 1], nx = CITY[C.n], top = Object.entries(C.top).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, c]) => [(this.profiles[id] || {}).name || '?', c]); return { lvl: C.n, pts: C.pts - cur[0], need: nx ? nx[0] - cur[0] : 1, built: CITY.slice(0, C.n).map(c => [c[1], c[2]]), next: nx ? [nx[1], nx[2]] : null, top }; }, // tableau de bord (index.html)
    cityPublic() { const v = this.V(), C = this.city(), E = v.eco || { houses: {}, stands: {} }; return { niveau: C.n, points: C.pts, prochain: (CITY[C.n] || [null])[0], nouveauDepart: C.reset1 ? new Date(C.reset1).toISOString() : null, rembourses: C.refund || null, dedommages: (C.comp1Done || []).length, maisons: Object.keys(E.houses || {}).length, stands: Object.keys(E.stands || {}).length }; },
    cityAdd(p, n, free) { n = Math.max(0, Math.round(n)); if (!n) return; const C = this.city();
      if (p && !free) { const s = this.vilP(p), d = parisDay(); if (s.cpDay !== d) { s.cpDay = d; s.cpN = 0; } const MB = this.world.ville.mairie; if (MB && MB.boost > Date.now()) n *= 2; /* 🏗️ grand chantier du maire : activités ×2 (dans la limite du jour) */ n = Math.min(n, CITY_DAY_CAP - s.cpN); if (n <= 0) return; s.cpN += n; }
      if (p && !free) this.vGoal(p, 'city20', n); C.pts += n; if (p) C.top[p.id] = (C.top[p.id] || 0) + n; let up = false;
      while (C.n < CITY.length && C.pts >= CITY[C.n][0] && !(C.lvT && Date.now() - C.lvT < LEVEL_GAP)) { C.n++; C.lvT = Date.now(); up = true; const L = CITY[C.n - 1]; /* au plus un niveau toutes les 20 h : les points en trop sont gardés */
        this.villeNews(`${L[1]} La ville passe au niveau ${C.n} : ${L[2]} !`);
        const AG = AGES.find(a => a[0] === C.n); this.villeAnnounce(`${AG ? `🎺 **NOUVEL ÂGE : ${AG[1]} ${AG[2]} !** (${AG[3]})\n` : ''}🏗️ **La 🌴 Ville passe au niveau ${C.n} : ${L[1]} ${L[2]} !**\n${L[3]}\nMerci à tous ceux qui ont donné et travaillé pour l'île ! → \`/ville\``);
        if (this.log) this.log('info', 'La ville', `passe au niveau ${C.n} (${L[2]}) 🏗️`); this.vBcastTown({ t: 'vlvl', n: C.n, e: L[1], name: L[2], text: L[3], age: AG ? `${AG[1]} ${AG[2]}` : '' }); const MI = this.world.ville.mairie; if (MI && MI.mayor && this.profiles[MI.mayor]) { MI.inf += 30; MI.earned += 30; this.toast(MI.mayor, `✂️ Inauguration du niveau ${C.n} : +30 ⭐ d'influence pour toi, monsieur ou madame le maire !`); } }
      if (up) { this.save(); this.villeBcast(); if (this.mgB) this.mgB('city'); } },
    cityView(p) { const C = this.city(), s = p ? (p.vil || {}) : {}, top = Object.entries(C.top).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, c]) => [(this.profiles[id] || {}).name || '?', c]);
      return { n: C.n, pts: C.pts, list: CITY, ages: AGES, unlock: UNLOCK, beachMax: BEACH_MAX[C.n - 1], premMax: PREM_MAX[C.n - 1], beachN: HOUSES.filter((h, k) => h.beach && (this.world.ville.eco || { houses: {} }).houses[k]).length, premN: HOUSES.filter((h, k) => h.prem && !h.beach && (this.world.ville.eco || { houses: {} }).houses[k]).length, caps: { beach: Math.min(9, C.n + 2), prem: Math.min(9, C.n + 4), flamb: Math.min(9, C.n + 5) }, nextAt: C.lvT ? C.lvT + LEVEL_GAP : 0, top, mine: p ? C.top[p.id] || 0 : 0, today: s.cpDay === parisDay() ? s.cpN || 0 : 0, cap: CITY_DAY_CAP }; },
    cityComp1(v) { // 30/12/2026, demandé par Warren : MD et Kuma perdent leur maison et reçoivent 50 000 🪙 de dédommagement (une seule fois)
      v.city.comp1 = Date.now(); const E = v.eco = v.eco || { houses: {}, stands: {}, proj: {} }, done = [];
      for (const nm of ['md', 'kuma']) { const L = Object.values(this.profiles).filter(p => String(p.name || '').trim().toLowerCase() === nm); if (L.length !== 1) { console.log('dédommagement', nm, L.length, 'profil(s) trouvé(s)'); continue; }
        const p = L[0], s = this.vilP(p); if (s.house !== undefined && s.house !== null) delete E.houses[s.house]; for (const [i, id] of Object.entries(E.houses)) if (id === p.id) delete E.houses[i];
        s.house = null; s.hl = 0; s.spent = 0; p.coins += 50000; s.refund1 = 50000; s.refundTxt = 'Nouveau départ de la ville : ta maison a été retirée et tu reçois **50 000 🪙 de dédommagement**. Choisis ton nouveau terrain quand tu veux !'; done.push(p.name); }
      v.city.comp1Done = done; this.save(); },
    cityReset1(v) { // 🏗️ nouveau départ : sauvegarde complète, remboursement de tout ce qui a été dépensé en ville, l'île repart au niveau 1
      v.city = { n: 1, pts: 0, top: {}, reset1: Date.now() }; const E = v.eco || { houses: {}, stands: {}, proj: {} }, st = this.ctx.storage, refunds = {};
      const add = (id, n) => { if (id && n > 0) refunds[id] = (refunds[id] || 0) + Math.round(n); };
      try { st.put('bk1:ville', JSON.parse(JSON.stringify(v))).catch(e => console.log('sauvegarde ville', e)); } catch (e) { console.log('sauvegarde ville', e); }
      for (const [id, p] of Object.entries(this.profiles)) { const s = p.vil; if (!s) continue;
        try { st.put('bk1:p:' + id, JSON.parse(JSON.stringify({ vil: s, coins: p.coins }))).catch(() => { }); } catch { }
        if (s.house !== undefined && s.house !== null) { let c = s.spent || 0; if (!c && HOUSES[s.house]) { c = housePrice(s.house); for (let l = 1; l <= (s.hl || 0); l++) c += (levelOf(s.house, l) || [0, 0, 0, 0])[3]; } add(id, c); }
        for (const k of s.veh || []) { const vh = VEH.find(x => x[0] === k); if (vh && k !== 'trott') add(id, vh[3]); } }
      for (const S of Object.values(E.stands || {})) { let c = STAND_PRICE; for (let l = 1; l < (S.lvl || 1); l++) c += STAND_UP[l] || 0; add(S.o, c + Math.floor(S.bank || 0)); }
      for (const P of Object.values(E.proj || {})) for (const [id, c] of Object.entries(P.d || {})) add(id, c);
      let total = 0, n = 0; for (const [id, p] of Object.entries(this.profiles)) { const s = p.vil; if (!s) continue;
        s.house = null; s.hl = 0; s.spent = 0; s.veh = ['trott']; delete s.mis; delete s.sc;
        const r = refunds[id] || 0; if (r) { p.coins += r; s.refund1 = r; total += r; n++; } }
      v.eco = { houses: {}, stands: {}, proj: {} }; for (const [id, j] of Object.entries(v.jobs || {})) if ((UNLOCK.job[j.k] || 1) > 1) delete v.jobs[id]; v.duty = {}; v.party = null; v.koud = null;
      if (v.mairie) { v.mairie.beach = []; v.mairie.decor = []; v.mairie.tax = 0; }
      v.city.refund = { n, total }; v.news = v.news || []; v.news.unshift([Date.now(), '🛖 Nouveau départ : l\'île redevient un petit village. À vous de la faire grandir !']);
      this.villeAnnounce(`🛖 **Nouveau départ pour la 🌴 Ville !** L'île redevient un petit village (mairie, ponton, Ti Kafé) et va grandir niveau après niveau grâce à vous : dons à la mairie, services, livraisons, fêtes…\n💰 ${n} joueur${n > 1 ? 's ont' : ' a'} été remboursé${n > 1 ? 's' : ''} de tout ce qu'ils avaient dépensé en ville (terrains, maisons, véhicules, stands, dons) : **${total} 🪙** au total.`);
      this.save(); },
    // 🏁 vraie course à plusieurs sur le circuit : inscription 30 s, grille, 5 feux, 3 tours, podium (sans nitro)
    vRaceView() { const R = this._race; if (!R) return null; const nm = id => (this.profiles[id] || {}).name || '?';
      return { st: R.st, left: Math.max(0, R.at - Date.now()), laps: R.laps, go: R.go ? Date.now() - R.go : 0,
        ids: R.ids.map(id => { const P = (R.prog || {})[id] || {}; return [id, nm(id), P.lap || 0, [1, 2, 4].filter(b => (P.cp || 0) & b).length, P.done ? 1 : 0, P.out ? 1 : 0, P.slot || 0]; }),
        fin: R.fin.map(([id, ms]) => [nm(id), ms]) }; },
    vRaceSend() { this.vBcastTown({ t: 'vrace', r: this.vRaceView() }); },
    vRaceTick(now) { const R = this._race; if (!R) return;
      if (R.st === 'lobby' && now >= R.at) { const P = this.vPos(); R.ids = R.ids.filter(id => P[id] && P[id].v && now - P[id].t < 20000).slice(0, 8);
        if (!R.ids.length) { this._race = null; return this.vRaceSend(); }
        R.st = 'count'; R.at = now + 6000; R.prog = {}; R.ids.forEach((id, i) => R.prog[id] = { lap: 0, cp: 0, inS: false, t0: 0, slot: i }); return this.vRaceSend(); }
      if (R.st === 'count' && now >= R.at) { R.st = 'run'; R.go = R.at; R.at = now + 6 * 60e3; Object.values(R.prog).forEach(P => P.t0 = now); return this.vRaceSend(); }
      if (R.st === 'run' && (now >= R.at || R.ids.every(id => R.prog[id].done || R.prog[id].out))) return this.vRaceEnd(now);
      if (R.st === 'done' && now >= R.at) { this._race = null; this.vRaceSend(); } },
    vRacePos(a, x, z, vk, now) { const R = this._race; if (!R || R.st !== 'run') return; const P = R.prog[a.id]; if (!P || P.done || P.out) return;
      const [CX, CZ] = CIRCUIT_OFF; if (!vk || !(x > CX - 80 && x < CX + 80 && z > CZ - 228 && z < CZ - 112)) { P.out = true; this.toast(a.id, '🏁 Tu as quitté la piste : course abandonnée'); return this.vRaceSend(); }
      const k = P.cp === 0 ? 0 : P.cp === 1 ? 1 : P.cp === 3 ? 2 : -1; if (k >= 0 && Math.hypot(x - CIRCUIT_CP[k][0], z - CIRCUIT_CP[k][1]) < 14) { P.cp |= 1 << k; this.vRaceSend(); }
      const inS = Math.abs(x - CX) < 4.5 && Math.abs(z - CZ + 142) < 7;
      if (inS && !P.inS) { if (P.cp === 7 && now - P.t0 >= CIRCUIT_MIN) { P.lap++; P.cp = 0; P.t0 = now;
          if (P.lap >= R.laps) { P.done = true; R.fin.push([a.id, now - R.go]); if (R.fin.length === 1) R.at = Math.min(R.at, now + 90e3); }
          this.vRaceSend(); } else if (P.cp !== 7) { P.cp = 0; P.t0 = now; } }
      P.inS = inS; },
    vRaceEnd(now) { const R = this._race; R.st = 'done'; R.at = now + 15000; const multi = R.fin.length >= 2, PAY = [60, 40, 25], day = parisDay();
      R.fin.forEach(([id, ms], i) => { const p = this.profiles[id]; if (!p) return; const s = this.vilP(p); this.vGoal(p, 'race'); if (s.raceDay !== day) { s.raceDay = day; s.raceN = 0; }
        const g = multi && s.raceN < 5 ? (PAY[i] || 10) : 0; if (g) { s.raceN++; p.coins += g; this.pushProf(p); this.cityAdd(p, 5); }
        this.toast(id, `🏁 Arrivée : ${i + 1}${i ? 'e' : 'er'} sur ${R.ids.length}` + (g ? ` · +${g} 🪙` : multi ? ' (5 courses payées par jour, déjà atteint)' : R.ids.length >= 2 ? ' · il faut au moins 2 pilotes à l\'arrivée pour gagner des pièces' : ' · course solo : invite des amis pour gagner des pièces')); });
      if (multi) for (let i = 0; i < R.fin.length; i++) for (let j = i + 1; j < R.fin.length; j++) this.relAdd(R.fin[i][0], R.fin[j][0], REL_PTS.race); /* 🤝 finir une course ensemble */
      if (multi && R.fin.length) this.villeNews(`🏁 ${(this.profiles[R.fin[0][0]] || {}).name || '?'} gagne la course du circuit des Alizés (${R.ids.length} pilotes) !`);
      this.save(); this.vRaceSend(); },
    vLapDone(p, ms, k) { this.cityAdd(p, 2); this.vGoal(p, 'lap'); const v = this.V(), s = this.vilP(p), C = v.circuit = v.circuit || { top: [] }, day = parisDay(); let gain = 0; const txt = [];
      if (s.lapDay !== day) { s.lapDay = day; s.lapPb = 0; gain += 20; txt.push('+20 🪙 (premier tour du jour)'); }
      if (!s.lapBest || ms < s.lapBest) { if (s.lapBest && (s.lapPb || 0) < 3) { s.lapPb = (s.lapPb || 0) + 1; gain += 10; txt.push('+10 🪙 (record perso battu)'); } s.lapBest = ms; }
      const old = C.top[0]; C.top = C.top.filter(r => r[3] !== p.id || r[1] < ms); if (!C.top.some(r => r[3] === p.id)) C.top.push([p.name, ms, k, p.id]); C.top.sort((x, y) => x[1] - y[1]); C.top = C.top.slice(0, 10);
      const t = `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${Math.floor(ms % 1000 / 100)}`;
      if (C.top[0][3] === p.id && (!old || ms < old[1])) { if (!old || old[3] !== p.id) { gain += 100; txt.push('+100 🪙 : NOUVEAU RECORD DU CIRCUIT 🏆'); } // on ne gagne le bonus qu'en prenant le record à quelqu'un
        this.villeNews(`🏁 ${p.name} bat le record du circuit des Alizés : ${t} !`); if (!old || old[3] !== p.id) this.villeAnnounce(`🏁 **${p.name}** bat le record du circuit des Alizés dans la 🌴 Ville : **${t}** ! Qui fera mieux ?`); }
      if (gain) { p.coins += gain; this.pushProf(p); } this.save(); this.villeBcast(); this.toast(p.id, `🏁 Tour en ${t}` + (txt.length ? ' · ' + txt.join(' · ') : '')); },
    mRank(M) { let r = 0; M_RANKS.forEach(([n], i) => { if (M.earned >= n) r = i; }); return r; },
    mGain(n) { const M = this.mairie(); M.inf += n; M.earned += n; M.lastPlay = Date.now(); },
    villeEco() { const v = this.V(); return v.eco = v.eco || { houses: {}, stands: {}, proj: {} }; },
    standTick(id, fresh) { // les stands rapportent pendant que leur propriétaire est en ville (fresh : il vient d'arriver, l'absence ne compte pas)
      const E = this.villeEco(), now = Date.now(), day = parisDay(), here = !fresh && !!this.vIn(id);
      for (const st of Object.values(E.stands)) { if (st.o !== id) continue; if (st.day !== day) { st.day = day; st.today = 0; }
        const dt = here ? Math.min(1, (now - (st.t || now)) / 60e3) : 0; st.t = now; if (dt <= 0) continue; /* en ville, le compteur avance toutes les 30 s : 1 min max d'un coup */
        const add = Math.min(STAND_RATE[st.lvl] * dt, STAND_CAP[st.lvl] - st.today); if (add > 0) { st.bank += add; st.today += add; } }
    },
    vTuto(p, key, ws) { const s = this.vilP(p); s.tuto = s.tuto || []; if (s.tutoDone || s.tuto.includes(key)) return; const T = TUTO.find(x => x[0] === key); if (!T) return;
      s.tuto.push(key); p.coins += T[3]; let txt = `${T[1]} Mission réussie : ${T[2].replace(/ \(.*\)$/, '').toLowerCase()} ! +${T[3]} 🪙`;
      if (TUTO.every(x => s.tuto.includes(x[0]))) { s.tutoDone = true; p.coins += TUTO_BONUS; p.lims = p.lims || []; p.lims.push({ e: '🌴', n: 'Citoyen de la ville', no: 0, wk: 'tuto' }); txt += `\n🎉 Toutes les missions de départ sont faites : +${TUTO_BONUS} 🪙 et le badge 🌴 Citoyen de la ville !`; this.villeNews(`🌴 ${p.name} devient citoyen de la ville !`); }
      this.pushProf(p); this.save(); this.toUser(p.id, { t: 'vtuto', k: key, text: txt }); },
    // 🎯 envies du jour : tirage serveur (une fois par jour de Paris), jamais déclarées par le client
    vGoalPool(p, s, day, not) { const lv = this.cityLv(), job = (this.V().jobs[p.id] || {}).k || null;
      return GOALS.filter(g => g[3] <= lv && !not.includes(g[0]) && (!g[6] || ((!g[6].job || g[6].job === job) && (!g[6].ok || g[6].ok(this, p, s, day))))); },
    vGoalPick(pool, n, aspK, have) { const out = [], L = pool.slice(), asps = have.map(k => (GOALK[k] || [])[5]);
      const take = f => { const c = L.filter(f); if (!c.length) return false; const jobC = c.filter(g => g[6] && g[6].job); const g = jobC.length && Math.random() < .6 ? pickA(jobC) : pickA(c); L.splice(L.indexOf(g), 1); out.push(g); asps.push(g[5]); return true; };
      if (aspK && !asps.includes(aspK) && out.length < n) take(g => g[5] === aspK); /* au moins une envie liée à l'aspiration choisie */
      while (out.length < n) { if (!take(g => !asps.includes(g[5])) && !take(() => true)) break; } /* aspirations variées si possible */
      return out; },
    vGoals(p) { const s = this.vilP(p), day = parisDay(); s.asp = s.asp || { k: null, pts: {} };
      if (s.g && s.g.day === day) return s.g;
      const prev = s.g ? s.g.l.map(x => x[0]) : []; let pool = this.vGoalPool(p, s, day, prev); if (pool.length < 3) pool = this.vGoalPool(p, s, day, []); /* une envie n'est jamais celle de la veille (sauf s'il n'y a pas assez de choix) */
      s.g = { day, l: this.vGoalPick(pool, 3, s.asp.k, []).map(g => [g[0], 0]), sw: 0, done: 0 }; this.save(); return s.g; },
    vGoal(p, key, n = 1) { if (!p || !p.id || !(n > 0)) return; const G = this.vGoals(p), it = G.l.find(x => x[0] === key), g = GOALK[key]; if (!it || !g || it[1] >= g[4]) return;
      { const q = this.vPos()[p.id]; if (q && Date.now() - q.t < 12000 && Date.now() - (q.jt || 0) < 10000) return; } /* 🚫 rien ne compte dans les 10 s qui suivent un « saut » de position (anti-téléportation) */
      it[1] = Math.min(g[4], it[1] + Math.floor(n)); if (it[1] < g[4]) { if (g[4] > 1 && g[4] <= 5) this.toUser(p.id, { t: 'vgoal', prog: 1, text: `🎯 ${g[1]} ${g[2]} : ${it[1]}/${g[4]}` }); this.save(); return; }
      const s = this.vilP(p); p.coins += GOAL_PAY; this.addXP(p, GOAL_XP); let txt = `🎯 Envie réalisée : ${g[1]} ${g[2]} ! +${GOAL_PAY} 🪙`;
      const A = s.asp = s.asp || { k: null, pts: {} }, ak = A.k && ASPK[A.k] ? A.k : g[5], pts = ASP_PTS * (A.k && A.k === g[5] ? 2 : 1); /* sans aspiration choisie, les points vont à celle de l'envie */
      txt += ` · +${pts} ${ASPK[ak][1]}` + this.vAspAdd(p, ak, pts);
      if (!G.done && G.l.every(x => x[1] >= (GOALK[x[0]] || [0, 0, 0, 0, 1])[4])) { G.done = 1; p.coins += GOAL_ALL; try { this.seasonGain(p, GOAL_SEASON); } catch (e) { } txt += `\n🌟 Les 3 envies du jour sont faites : +${GOAL_ALL} 🪙 et +${GOAL_SEASON} points de saison !`; }
      this.pushProf(p); this.save(); this.toUser(p.id, { t: 'vgoal', k: key, text: txt }); },
    vAspAdd(p, ak, pts) { /* points d'aspiration (envies, relations) : paliers, badge dans p.lims, nouvelle en ville ; renvoie le texte des paliers franchis */
      if (!ASPK[ak] || !(pts > 0)) return ''; const s = this.vilP(p), A = s.asp = s.asp || { k: null, pts: {} }; A.pts = A.pts || {}; const before = aspTier(A.pts[ak] || 0); A.pts[ak] = (A.pts[ak] || 0) + pts; const after = aspTier(A.pts[ak]); let txt = '';
      for (let t = before + 1; t <= after; t++) { const asp = ASPK[ak], wk = `asp:${ak}:${t}`, title = asp[3][t - 1]; p.lims = p.lims || []; if (!p.lims.some(l => l.wk === wk)) p.lims.push({ e: asp[1], n: title, no: 0, wk });
        txt += `\n${asp[1]} Aspiration ${asp[2]} : palier ${t}/4, tu deviens « ${title} » (badge dans ton /profil) !`; this.villeNews(`${asp[1]} ${p.name} devient « ${title} » !`); }
      return txt; },
    // 🤝 relations entre joueurs : world.ville.rel (voir REL_*) ; jamais de pièces, seulement des actions faites ensemble et vérifiées ici
    rel() { const v = this.world.ville; return v.rel = v.rel || {}; },
    relGet(a, b) { return a && b && a !== b ? this.rel()[relKey(a, b)] || null : null; },
    relAdd(a, b, n) { if (!a || !b || a === b || !this.profiles[a] || !this.profiles[b] || !(n > 0)) return 0; const R = this.rel(), k = relKey(a, b), d = parisDay(), now = Date.now();
      let E = R[k]; if (!E) { if (Object.keys(R).length >= REL_MAX) this.relMaint(true); E = R[k] = [0, now, d, 0, 0]; }
      if (E[2] !== d) { E[2] = d; E[3] = 0; } E[1] = now; const before = E[0];
      if (relStep(before) >= 1) { this.vGoal(this.profiles[a], 'ami'); this.vGoal(this.profiles[b], 'ami'); } /* 🎯 envie « passer un moment avec un ami » (déjà Connaissance) */
      const g = Math.min(n, REL_DAY - E[3]); if (g <= 0) { this.save(); return 0; } E[3] += g; E[0] = before + g;
      const s0 = relStep(before), s1 = relStep(E[0]); if (s1 > s0) this.relUp(a, b, s1, E); else { this.relSend(a); this.relSend(b); }
      this.save(); return g; },
    relUp(a, b, st, E) { const S = REL_STEPS[st - 1], A = this.profiles[a], B = this.profiles[b], first = st > (E[4] || 0); /* récompenses (aspiration, fil) une seule fois par étape et par paire, même après une perte douce */
      if (first) E[4] = st;
      for (const [p, o] of [[A, B], [B, A]]) { let t = `${S[1]} ${o.name} et toi : vous êtes maintenant « ${S[2]} » !`; if (st >= REL_FRIEND) t += ` Vous vous voyez sur la carte, vous entrez l'un chez l'autre sans frapper, et vous gagnez +${REL_PAY * 100} % de paie en travaillant à moins de ${REL_WORK_R} m l'un de l'autre.`;
        if (first) t += ` · +${REL_ASP[st - 1]} 🤝 Cœur de l'île` + this.vAspAdd(p, 'coeur', REL_ASP[st - 1]); this.pushProf(p); this.relSend(p.id, t); }
      if (first && st >= 4) this.vFeed('news', `💛 ${A.name} et ${B.name} sont maintenant meilleurs amis !`); },
    relSend(id, text) { this.toUser(id, { t: 'vrel', rel: this.relView(id), ...(text ? { text } : {}) }); },
    relView(id) { const R = this.rel(), d = parisDay(), l = []; for (const [k, E] of Object.entries(R)) { const i = k.indexOf('|'), a = k.slice(0, i), b = k.slice(i + 1); if (a !== id && b !== id) continue; const o = a === id ? b : a, P = this.profiles[o]; if (!P) continue;
        l.push({ id: o, n: P.name, pts: Math.floor(E[0]), st: relStep(E[0]), today: E[2] === d ? E[3] : 0, seen: E[1] }); }
      l.sort((x, y) => y.pts - x.pts || y.seen - x.seen); return { l: l.slice(0, 40), n: l.filter(x => x.st >= REL_FRIEND).length, steps: REL_STEPS, cap: REL_DAY, friend: REL_FRIEND, pay: REL_PAY * 100, r: REL_WORK_R }; },
    relNearFriend(id, r) { const q = this.vIn(id); if (!q) return null; const now = Date.now(); for (const [o, q2] of Object.entries(this.vPos())) { if (o === id || now - q2.t > 12000 || Math.hypot(q2.x - q.x, q2.z - q.z) > r) continue; const E = this.relGet(id, o); if (E && relStep(E[0]) >= REL_FRIEND) return o; } return null; },
    relEvent(id, seen, x, z) { /* même événement (surprise ou du maire) : avec ceux qui y sont déjà venus et sont encore tout près */ for (const o of seen) { if (o === id) continue; const q = this.vIn(o); if (q && Date.now() - (q.jt || 0) > 10000 && Math.hypot(q.x - x, q.z - z) < REL_EV_R) this.relAdd(id, o, REL_PTS.event); } },
    vRelPos(a, x, z, em, es, now) { const P = this.vPos(), R = this.rel();
      /* même émote à < 8 m : l'un des deux doit venir de la lancer (deux comptes immobiles ne gagnent rien) ; une fois par minute et par paire ; 🪑 s'asseoir ne compte pas */
      if (em && em !== 'sit' && now - es < REL_EMO_FRESH) { const T = this._relEm = this._relEm || {};
        for (const [o, q] of Object.entries(P)) { if (o === a.id || q.e !== em || now - q.t > 12000 || now - (q.jt || 0) < 10000 || Math.hypot(q.x - x, q.z - z) > REL_EMO_R) continue; const k = relKey(a.id, o); if (now - (T[k] || 0) < REL_EMO_CD) continue; T[k] = now; this.relAdd(a.id, o, REL_PTS.emote); }
        if (Object.keys(T).length > 400) for (const k of Object.keys(T)) if (now - T[k] > REL_EMO_CD) delete T[k]; }
      /* se croiser (< 20 m) entretient un lien qui existe déjà (aucun point), au plus une fois par minute */
      const S = this._relSee = this._relSee || {}; if (now - (S[a.id] || 0) > 60e3) { S[a.id] = now; for (const [o, q] of Object.entries(P)) { if (o === a.id || now - q.t > 12000) continue; const E = R[relKey(a.id, o)]; if (E && Math.hypot(q.x - x, q.z - z) < REL_SEE_R) E[1] = now; } } },
    relMaint(full) { /* une fois par jour (et si la liste est pleine) : perte douce après 14 jours sans se voir, nettoyage des petits liens de plus de 30 jours, taille bornée */
      const v = this.world.ville, R = this.rel(), now = Date.now(), d = parisDay(); if (!full && v.relDay === d) return; v.relDay = d;
      for (const [k, E] of Object.entries(R)) { const i = k.indexOf('|'); if (!this.profiles[k.slice(0, i)] || !this.profiles[k.slice(i + 1)]) { delete R[k]; continue; }
        const idle = now - E[1]; if (idle > REL_DECAY && !full) E[0] = Math.max(0, E[0] - Math.max(1, Math.round(E[0] * .05))); /* −5 % par jour au-delà de 14 jours */
        if (E[0] <= 0 || (E[0] < REL_STEPS[0][0] && idle > REL_GONE)) delete R[k]; }
      const K = Object.keys(R); if (K.length >= REL_MAX) K.sort((x, y) => R[x][0] - R[y][0] || R[x][1] - R[y][1]).slice(0, K.length - REL_MAX + 200).forEach(k => delete R[k]); /* liste pleine : on retire les liens les plus faibles */
      this.save(); },
    vGoalPos(a, p, x, z, vk, now, prev) { /* envies liées à la position (appelé seulement pour une position de confiance, pas après un saut) */
      if (x >= 380 || !prev || prev.x >= 380) return; const G = this.vGoals(p), open = G.l.filter(it => it[1] < (GOALK[it[0]] || [0, 0, 0, 0, 1])[4]).map(it => it[0]); if (!open.length) return;
      const near = (q, r) => Math.hypot(x - q[0], z - q[1]) < r, AC = this._gacc = this._gacc || {}, acc = AC[a.id] = AC[a.id] || {};
      const add = (k, v, step) => { acc[k] = (acc[k] || 0) + v; if (acc[k] >= step) { const n = Math.floor(acc[k]); acc[k] -= n; this.vGoal(p, k, n); } };
      for (const k of open) {
        if (k === 'ponton' && near([121, -20], 6)) this.vGoal(p, k);
        else if (k === 'mairie' && near(SPOTS.mairie, 8)) this.vGoal(p, k);
        else if (k === 'scout' && near(HEIST.epicerie, 5)) this.vGoal(p, k);
        else if (k === 'scoutb' && near(HEIST.banque, 5)) this.vGoal(p, k);
        else if ((k === 'ride' && vk === 'trott') || (k === 'drive' && vk && vk !== 'trott')) { if (prev.v === vk) add(k, Math.min(Math.hypot(x - prev.x, z - prev.z), 40), 25); }
        else if (k === 'swim' && !vk && !onLand(x, z) && !onLand(prev.x, prev.z) && !(x > 95 && x < 127 && Math.abs(z + 20) < 5) && !this.vOnPier(x, z) && !this.vOnPier(prev.x, prev.z)) add(k, Math.min(3.5, (now - prev.t) / 1000), 1); /* hors du ponton ; 3,5 s max entre deux positions (le client en renvoie une toutes les 3 s à l'arrêt) */
      } },
    vOnPier(x, z) { /* debout sur le ponton privé d'une maison de plage / du lagon d'étape 9 (pas dans l'eau) */
      const E = this.villeEco(); for (const [i, id] of Object.entries(E.houses || {})) { const h = HOUSES[i], o = this.profiles[id]; if (!h || !o || !(h.beach || h.lagoon) || ((o.vil || {}).hl || 0) !== 9) continue;
        const r = hRect(h, -1.25, -16.8, 1.25, -6); if (x > r[0] && x < r[2] && z > r[1] && z < r[3]) return true; } return false; },
    // 🍽️ besoins (faim, énergie, moral) : valeurs et heure du dernier calcul dans p.vil.nd ; tout se calcule ici à partir du temps réel passé en ville
    vNd(p) { const s = this.vilP(p); return s.nd = s.nd || { f: 100, e: 100, m: 100, t: 0 }; },
    vMood(p) { const N = this.vNd(p), h = Math.round((N.f + N.e + N.m) / 3), T = ND_MOOD.find(t => h >= t[0]) || ND_MOOD[ND_MOOD.length - 1]; return { h, pct: T[1], e: T[2], n: T[3] }; },
    vNdView(p) { const N = this.vNd(p), M = this.vMood(p), s = this.vilP(p), d = parisDay(); return { f: Math.round(N.f), e: Math.round(N.e), m: Math.round(N.m), mood: M.h, pct: M.pct, face: M.e, name: M.n, rest: N.r || '', meals: s.eatDay === d ? s.eatN || 0 : 0, max: EAT_DAY }; },
    vNdAdd(p, f, e, m) { const N = this.vNd(p), c = v => Math.max(ND_MIN, Math.min(100, v)); N.f = c(N.f + f); N.e = c(N.e + e); N.m = c(N.m + m); this.vNdSend(p.id, p, true); },
    vNdSend(id, p, force) { const T = this._ndT = this._ndT || {}, now = Date.now(), V = this.vNdView(p), key = [V.f, V.e, V.m, V.rest].join('|'), o = T[id];
      if (!force && o && (o.k === key || now - o.t < 8000)) return; T[id] = { k: key, t: now }; this.toUser(id, { t: 'vnd', nd: V }); },
    vNeeds(a, p, q) { /* appelé à chaque position reçue : au plus ND_STEP (5 s) comptés par appel ; rien à l'arrivée (l'absence ne compte pas) */
      const N = this.vNd(p), now = q.now, dt = q.enter || !N.t ? 0 : Math.min(ND_STEP, Math.max(0, now - N.t)) / 60e3; if (q.enter && N.t && now - N.t > 15 * 60e3) N.e = Math.min(100, N.e + (now - N.t) / 3.6e6 * 10); /* hors ligne : on ne perd rien et on récupère un peu d'énergie (+10 par heure d'absence, une nuit ≈ +80) */ N.t = now; if (dt <= 0) return this.vNdSend(a.id, p);
      const s = this.vilP(p), CL = this.cityLv(), { x, z, prev } = q, hi = s.house, hl = s.hl || 0; let rest = '';
      if (q.trusted && prev) { /* repos compté seulement pour une position de confiance (pas juste après un saut) et immobile */
        const inH = (X, Z) => hi !== undefined && hi !== null && hl >= 1 && Math.abs(X - (400 + hi * 35)) < 17 && Math.abs(Z - 420) < 17;
        if (inH(x, z) && inH(prev.x, prev.z)) rest = 'home';
        else if (q.em === 'sit' && prev.e === 'sit' && x < 380 && Math.hypot(x - prev.x, z - prev.z) < 1.5) { const R = ND_REST.find(r => CL >= r[2] && CL < r[3] && Math.hypot(x - r[0], z - r[1]) < 3); rest = R ? R[4] : 'sol'; } }
      let f = -ND_LOSS.f, e = -ND_LOSS.e - (q.mv === 2 ? .5 : q.mv === 3 ? -.3 : 0), m = -ND_LOSS.m;
      if (!rest && x < 380 && this.wxK() === 'vent') e -= WX_WIND_E; /* 💨 vent fort : on se fatigue un peu plus vite dehors */
      if (rest) { const U = ND_UP[rest]; e = U[0] + (rest === 'home' ? Math.min(9, hl) * .4 : 0); if (U[1]) m = U[1]; }
      { const P0 = this.V().party; if (P0 && P0.end > now && HOUSES[P0.i]) { const h = HOUSES[P0.i], ix = 400 + P0.i * 35; if (Math.hypot(x - h.x, z - h.z) <= 12 || (Math.abs(x - ix) < 17 && Math.abs(z - 420) < 17)) m = Math.max(m, 3); } } /* une fête en cours remonte le moral */
      const c = v => Math.max(ND_MIN, Math.min(100, v)); N.f = c(N.f + f * dt); N.e = c(N.e + e * dt); N.m = c(N.m + m * dt); N.r = rest;
      const S = this._ndSv = this._ndSv || {}; if (now - (S[a.id] || 0) > 300000) { S[a.id] = now; this.save(); } this.vNdSend(a.id, p); },
    vEat(ws, a, p, k) { /* repas : à un stand d'un autre joueur (10 🪙, 70 % pour sa caisse dans son plafond du jour) ou à l'étal du marché tenu par la ville (6 🪙 retirés du jeu) */
      const s = this.vilP(p), now = Date.now(), d = parisDay(), CL = this.cityLv(); if (s.eatDay !== d) { s.eatDay = d; s.eatN = 0; }
      const mkt = k === 'marche', st0 = mkt ? null : STANDS.find(x => x[0] === k); if (!mkt && !st0) return;
      const E = this.villeEco(), st = st0 && E.stands[k], who = mkt ? (CL >= 5 ? '🍽️ Snack du marché' : '🍽️ Étal du marché') : `${st0[1]} ${st0[2]}`;
      if (!this.vNear(a.id, mkt ? ND_MKT : [st0[3], st0[4]], 5)) return this.villeTo(ws, p, { who, text: 'Approche-toi pour manger.' });
      if (!mkt && !st) return this.villeTo(ws, p);
      if (!mkt && st.o === p.id) return this.villeTo(ws, p, { who, text: 'Tu ne peux pas manger à ton propre stand (tu te paierais toi-même 😉). Va goûter chez les voisins ou à l\'étal du marché !' });
      if (s.eatN >= EAT_DAY) return this.villeTo(ws, p, { who, text: `Tu as déjà pris ${EAT_DAY} repas aujourd'hui : ton ventre dit stop ! 😄 Un banc, un hamac ou ta maison remontent ton énergie gratuitement.` });
      const price = mkt ? MEAL_MKT : MEAL_STAND; if (p.coins < price) return this.villeTo(ws, p, { who, text: `Il faut ${price} 🪙.` });
      if (this.limited(a.id, 'eat', EAT_CD)) return this.villeTo(ws, p, { who, text: 'Tu viens de manger, digère un peu (1 min entre deux repas) 😄' });
      p.coins -= price; s.eatN++; const G = mkt ? ND_MKT_GAIN : ND_STANDS[k]; this.addXP(p, 2); this.vGoal(p, 'eat'); let txt;
      if (mkt) txt = `Tu te régales : ${ndMeal(CL)} (−${price} 🪙, payés à la ville).`;
      else { if (st.day !== d) { st.day = d; st.today = 0; } const sh = Math.max(0, Math.min(Math.round(price * MEAL_SHARE), STAND_CAP[st.lvl] - st.today)); st.bank += sh; st.today += sh;
        if (sh) this.toast(st.o, `${st0[1]} ${p.name} a mangé à ton stand : +${sh} 🪙 dans la caisse !`);
        txt = `Tu te régales (−${price} 🪙 : ${sh ? `${sh} pour la caisse de ${(this.profiles[st.o] || {}).name || '?'}` : `la caisse de ${(this.profiles[st.o] || {}).name || '?'} a atteint son plafond du jour`}, le reste pour la ville).`; }
      txt += `\n🍽️ +${G[0]}${G[1] ? ` · ⚡ +${G[1]}` : ''} · 🎉 +${G[2]} · tu cours plus vite pendant 2 minutes (${s.eatN}/${EAT_DAY} repas aujourd'hui).`;
      this.vNdAdd(p, G[0], G[1], G[2]); this.pushProf(p); this.save(); return this.villeTo(ws, p, { who: mkt ? who : `${st0[1]} Miam !`, text: txt, boost: now + 120000 }); },
    villeNews(text) { return this.vFeed('news', text); }, /* ancien journal de 6 lignes : alias du fil (aucun appel à changer) */
    vFeed(type, text, o = {}) { const v = this.world.ville, now = Date.now(); text = String(text || ''); v.news = v.news || []; v.news.unshift([now, text]); v.news = v.news.slice(0, 6);
      let e = o.e || '📰', txt = text; if (!o.e) { const mm = /^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)\s*/u.exec(text); if (mm) { e = mm[1]; txt = text.slice(mm[0].length); } }
      const P = { id: v.feedId = (v.feedId || 0) + 1, t: now, k: type, e, txt: txt.slice(0, 200), by: o.by || null, r: {}, who: [] };
      v.feed = v.feed || []; v.feed.unshift(P); if (v.feed.length > FEED_MAX) v.feed.length = FEED_MAX;
      for (const ws of this.sockets()) { const id = this.att(ws).id; if (id && this.profiles[id]) this.send(ws, { t: 'vfeed', p: this.vFeedView(P, id) }); } return P; },
    vFeedView(P, id) { return { id: P.id, t: P.t, k: P.k, e: P.e, txt: P.txt, by: P.by ? (this.profiles[P.by] || {}).name || '?' : null, r: P.r, mine: P.who.includes(id), own: !!P.by && P.by === id }; },
    vFeedLines(p) { const s = this.vilP(p), mine = this.V().jobs[p.id], h = s.house !== undefined && s.house !== null ? HOUSES[s.house] : null, L = h && (s.hl || 0) >= 1 ? levelOf(s.house, s.hl) : null;
      const c = { lv: this.cityLv(), job: mine && J[mine.k] ? J[mine.k].n.toLowerCase() : '', addr: h ? h.addr : '', maison: L ? L[2].toLowerCase() : '', motor: hasMotor(this, p, s) };
      return FEED_LINES.map((l, i) => [i, l[0], l[1].replace('{job}', c.job).replace('{addr}', c.addr).replace('{maison}', c.maison), l[2]]).filter(l => !l[3] || l[3](c)).map(l => l.slice(0, 3)); },
    vFeedMe(p) { const s = this.vilP(p), d = parisDay(); return { fame: s.fame || 0, posts: FEED_POST_DAY - (s.postDay === d ? s.postN || 0 : 0), reacts: FEED_REACT_DAY - (s.reactDay === d ? s.reactN || 0 : 0), lines: this.vFeedLines(p), emo: FEED_REACT }; },
    vFeedTop() { const now = Date.now(), sum = P => Object.values(P.r || {}).reduce((a, b) => a + b, 0); return (this.V().feed || []).filter(P => now - P.t < 864e5 && sum(P) > 0).sort((a, b) => sum(b) - sum(a) || b.t - a.t)[0] || null; }, /* post à la une : le plus aimé des dernières 24 h */
    vVip(p) { return !!(this.world.teams && this.world.teams[p.id]) || this.isAdmin(p); }, // la voiture du garage Discolife en ville : réservée aux VIP (et aux admins)
    vilP(p) { const s = p.vil = p.vil || { next: 0, day: '', n: 0, jail: 0, talk: {}, jorel: 0 }; if (!s.freeTrott) { s.freeTrott = 1; s.veh = s.veh || []; if (!s.veh.includes('trott')) s.veh.push('trott'); } const d = parisDay(); if (s.day !== d) { s.day = d; s.n = 0; } s.talk = s.talk || {}; return s; },
    villeView(p) {
      const v = this.V(), s = this.vilP(p), now = Date.now(), mine = v.jobs[p.id], day = parisDay();
      const jobs = JOBS.map(([k, e, n, places, pay]) => {
        const ids = Object.keys(v.jobs).filter(id => v.jobs[id].k === k);
        return { k, e, n, places, pay, names: ids.map(id => this.profiles[id].name) };
      });
      const bonus = v.bonus && v.bonus.day === day ? v.bonus.k : null;
      const E = this.villeEco();
      const houses = {}; for (const [i, id] of Object.entries(E.houses)) if (this.profiles[id]) houses[i] = [this.profiles[id].name, (this.profiles[id].vil || {}).hc ?? null, (this.profiles[id].vil || {}).hl || 0, id]; /* 4e valeur : id du propriétaire (porte ouverte aux amis) */
      const stands = {}; for (const [k, st] of Object.entries(E.stands)) if (this.profiles[st.o]) stands[k] = { o: this.profiles[st.o].name, lvl: st.lvl, mine: st.o === p.id, bank: st.o === p.id ? Math.floor(st.bank) : undefined };
      const proj = PROJ.map(([k, e, n, goal]) => { const P = E.proj[k] || { got: 0, d: {} }; return { k, e, n, goal, got: this.cityLv() >= PROJ_LV[k] ? goal : 0, done: this.cityLv() >= PROJ_LV[k], lv: PROJ_LV[k], top: Object.entries(P.d).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, c]) => [(this.profiles[id] || {}).name || '?', c]) }; });
      const party = v.party && v.party.end > now ? { i: v.party.i, owner: (this.profiles[v.party.owner] || {}).name || '?', end: v.party.end, mine: v.party.owner === p.id } : null;
      const MM = this.mairie(), isMayor = !!mine && mine.k === 'maire';
      const mairie = { beach: MM.beach, decor: MM.decor, tax: MM.tax, sal: MM.sal, ev: MM.ev ? { k: MM.ev.k, end: MM.ev.end, at: MM.ev.at || null } : null, theme: MM.theme && MM.theme.end > now ? MM.theme : null, boost: MM.boost > now ? MM.boost : 0, mayor: MM.mayor && this.profiles[MM.mayor] ? this.profiles[MM.mayor].name : null, rank: this.mRank(MM),
        ...(isMayor ? { inf: MM.inf, earned: MM.earned, cd: MM.evCd, policyT: MM.policyT || 0, decT: MM.decT || 0, primeT: MM.primeT || 0, boostCd: MM.boostCd || 0, defs: { lv: MAYOR_LV, ranks: M_RANKS, beach: M_BEACH, events: M_EVENTS, decor: M_DECOR, sal: M_SAL_COST, themes: M_THEMES } } : {}) };
      const circuit = { top: ((v.circuit || {}).top || []).map(r => [r[0], r[1], r[2]]), me: s.lapBest || 0 };
      return { wx: this.wxView(), spont: this.spontView(), koud: this.koudView(p), city: this.cityView(p), race: this.vRaceView(), circuit, mairie, party, jobs, bonus, police: Object.keys(v.duty).length, news: v.news.slice(0, 5), feed: (v.feed || []).slice(0, FEED_VIEW).map(P => this.vFeedView(P, p.id)), houses, stands, proj, prices: { stand: STAND_PRICE, up: STAND_UP, veh: VEH, vcol: VCOL, hl: (this.cityLv(), HLEVELS.map((L, q) => { const N = levelOf(-1, q); return N ? [L[0], N[1], N[2], L[3]] : L; })), /* noms selon l'âge, mêmes que les messages du serveur */ hll: HLEVELS.map((L, q) => [L[0], L[1], HLEVELS_B[q], L[3]]), /* bord du lagon : noms de bord de mer, prix normaux */ hlb: HLEVELS.map((L, q) => levelOf(HOUSES.findIndex(h => h.beach), q)), nd: { rest: ND_REST, mkt: [ND_MKT[0], ND_MKT[1], MEAL_MKT], stand: MEAL_STAND, mood: ND_MOOD, st: ND_STANDS, mg: ND_MKT_GAIN } },
        me: { rel: this.relView(p.id), koud: this.koudMe(p), nd: this.vNdView(p), goals: this.vGoalView(p), feed: this.vFeedMe(p), refund1: s.refund1 || 0, refundTxt: s.refundTxt || '', tuto: s.tuto || [], tutoDone: !!s.tutoDone, look: s.look || null, vc: s.vc || {}, hl: s.hl || 0, veh: s.veh || [], hasCar: !!p.car && this.vVip(p), vip: this.vVip(p), garageCar: !!p.car, own: s.own || [], wear: s.wear || {}, house: s.house ?? null, fuel: Math.round(s.fuel ?? 100), job: mine ? mine.k : null, next: s.next, n: s.n, max: MAX_DAY, jail: s.jail > now ? s.jail : 0, sc: !!s.sc, mis: s.mis || null, canBonus: !!mine && mine.k === 'maire' && !bonus } };
    },
    vGoalView(p) { const G = this.vGoals(p), A = this.vilP(p).asp, cur = A.k && ASPK[A.k] ? A.k : null;
      return { l: G.l.map(([k, n]) => { const g = GOALK[k] || [k, '❔', k, 1, 1, '', null], o = g[6] || {}; return { k, e: g[1], t: g[2], n: Math.min(n, g[4]), max: g[4], asp: g[5], at: o.at || null, npc: o.npc || null }; }), sw: G.sw, all: G.done,
        asp: { k: cur, pts: A.pts, tiers: ASP_TIERS, list: ASPI.map(([k, e, n, T]) => [k, e, n, T, A.pts[k] || 0, aspTier(A.pts[k] || 0)]) } }; },
    villeBcast() { for (const ws of this.sockets()) { const id = this.att(ws).id; if (id && this.profiles[id]) this.send(ws, { t: 'ville', s: this.villeView(this.profiles[id]) }); } },
    villeTo(ws, p, dlg) { this.send(ws, { t: 'ville', s: this.villeView(p), ...(dlg ? { dlg } : {}) }); },
    villePay(p, base) { const v = this.V(), mine = v.jobs[p.id], day = parisDay(); const k = mine ? mine.k : null; const M = this.mairie();
      let g = base * (k && v.bonus && v.bonus.day === day && v.bonus.k === k ? 1.5 : 1) * (1 + (M.sal || 0) / 100);
      if (M.ev && M.ev.k === 'happy') g *= 2; else if (M.ev && M.ev.k === 'carnaval') g *= 1.2;
      if (k === 'pecheur' && this.wxK() === 'pluie') g *= WX_FISH; /* 🌧️ ça mord mieux sous l'averse (dans le plafond de services du jour) */
      if (this.relNearFriend(p.id, REL_WORK_R)) g *= 1 + REL_PAY; /* 🤝 « ambiance » : +5 % en travaillant à moins de 20 m d'un ami (étape Ami ou plus), dans les plafonds de services */
      g *= 1 + this.vMood(p).pct / 100; /* 🍽️ humeur (moyenne faim / énergie / moral) : de −10 % à +10 % */
      g = Math.round(g);
      if (M.tax) { const t = Math.round(g * M.tax / 100); g -= t; this.cityAdd(p, t, true); } // l'impôt du maire fait grandir la ville (pris sur les salaires)
      return g; },

    // ---------------------------------------------------------------- présence dans la ville 3D (positions en mémoire seulement)
    vPos() { return this._vpos = this._vpos || {}; },
    vIn(id) { const q = this.vPos()[id]; return q && Date.now() - q.t < 12000 ? q : null; },
    vTown() { const out = []; for (const ws of this.sockets()) { const id = this.att(ws).id; if (id && this.vIn(id)) out.push(ws); } return out; },
    vBcastTown(m, exceptId) { const s = JSON.stringify(m); for (const ws of this.vTown()) if (this.att(ws).id !== exceptId) { try { ws.send(s); } catch { } } },
    vNear(id, spot, r = NEAR) { const q = this.vIn(id); return q && dist(q, spot[0], spot[1]) <= r; },
    vPosMsg(a, p, m) {
      const P = this.vPos(), now = Date.now(), prev = P[a.id]; if (prev && now - prev.t < 90 && !m.f) return;
      const x = +m.x, z = +m.z; if (!isFinite(x) || !isFinite(z) || ((x < -500 || x > 375 || z > 150 || z < -150) && !(x > 380 && x < 1300 && z > 380 && z < 460))) return;
      const r = +m.r || 0, mv = [0, 1, 2, 3, 4].includes(m.m) ? m.m : 0, vk = ((m.v === 'car' ? !!p.car && this.vVip(p) : (this.vilP(p).veh || []).includes(m.v)) && (UNLOCK.veh[m.v] || 1) <= this.cityLv()) ? m.v : '', enter = !prev || now - prev.t > 12000;
      const em = ['wave', 'dance', 'sit', 'clap', 'cheer'].includes(m.e) ? m.e : '';
      /* 🚫 anti-téléportation : un déplacement plus rapide que 35 m/s (+5 m de marge) n'est pas bloqué (lag possible) mais la position ne compte pas pour les récompenses pendant 10 s,
         et le tour de circuit / la montée du volcan en cours sont annulés. Téléports légitimes : arrivée en ville et apparition devant sa maison (15 s), entrée/sortie d'une maison (x >= 380), placement sur la grille de départ d'une course. */
      const e0 = enter ? now : (prev.e0 || now), R0 = this._race;
      const legit = enter || now - e0 < 15000 || x >= 380 || prev.x >= 380 || (R0 && R0.st === 'count' && R0.ids.includes(a.id));
      const dd = legit || !prev ? 0 : Math.hypot(x - prev.x, z - prev.z), bud = legit || !prev ? 40 : Math.min(60, (prev.bud ?? 40) + 35 * (now - prev.t) / 1000); const jump = !legit && dd > bud + 5; /* seau de distance : tolère les rafales de lag (60 m) mais impose 35 m/s en moyenne */
      const jt = jump ? now : (prev ? prev.jt || 0 : 0), trusted = now - jt > 10000;
      const es = em ? (prev && !enter && prev.e === em ? prev.es || now : now) : 0; /* 🤝 début de l'émote en cours (même émote ensemble) */
      P[a.id] = { x, z, r, m: mv, v: vk, e: em, es, t: now, e0, jt, bud: jump || legit ? 40 : Math.max(0, bud - dd) }; this.vWx(now);
      this.vNeeds(a, p, { now, x, z, prev, mv, em, trusted, enter }); this.vKoudTick(now); this.vKoudPos(a, p, x, z, trusted);
      if (jump) { if (this._laps) delete this._laps[a.id]; if (this._vclimb) delete this._vclimb[a.id]; const RP = R0 && R0.st === 'run' && R0.prog && R0.prog[a.id]; if (RP) { RP.cp = 0; RP.t0 = now; } }
      if (trusted) { this.vLap(a, p, x, z, vk, now); this.vRacePos(a, x, z, vk, now); } this.vRaceTick(now); if (trusted) { this.vSpont(a, p, x, z, now, prev); this.vClimb(a, p, x, z, now); this.vGoalPos(a, p, x, z, vk, now, prev); this.vRelPos(a, x, z, em, es, now); }
      { const V0 = this.V(); if (V0.jobs[a.id] && V0.jobs[a.id].k === 'maire') { const M = this.mairie(), d = parisDay(); if (M.pres.day !== d) M.pres = { day: d, n: 0, t: now }; if (now - M.pres.t > 5 * 60e3 && M.pres.n < 24) { M.pres.t = now; M.pres.n++; this.mGain(1); this.save(); } } }
      if (trusted) { const M = this.mairie(); if (M.ev && M.ev.end > now && (M.ev.k === 'carnaval' || M.ev.k === 'feu') && !M.ev.seen.includes(a.id) && M.ev.seen.length < 60) { /* 🎉 participer à la fête fait grandir la ville */
          const ok = M.ev.k === 'feu' ? onLand(x, z) : (() => { const [hx, hz] = paradeAt(now - (M.ev.end - 15 * 60e3)); return Math.hypot(x - hx, z - hz) < 25; })();
          if (ok) { M.ev.seen.push(a.id); this.relEvent(a.id, M.ev.seen, x, z); this.cityAdd(p, 10); p.coins += 10; this.vGoal(p, 'event'); this.vNdAdd(p, 0, 0, 20); this.pushProf(p); this.save(); this.toast(a.id, M.ev.k === 'feu' ? '🎆 Tu admires le feu d\'artifice ! +10 🪙 · +10 points pour la ville' : '🎭 Tu danses avec le défilé du carnaval ! +10 🪙 · +10 points pour la ville'); } } }
      if (trusted) { const M = this.mairie(), at = (M.ev && M.ev.at) || [-74, 103, 'sur la plage']; if (M.ev && M.ev.k === 'concert' && Math.hypot(x - at[0], z - at[1]) < 18 && !M.ev.seen.includes(a.id) && M.ev.seen.length < 40) { M.ev.seen.push(a.id); this.relEvent(a.id, M.ev.seen, x, z); this.cityAdd(p, 10); p.coins += 20; this.vGoal(p, 'event'); this.vNdAdd(p, 0, 0, 20); this.pushProf(p); if (M.mayor && M.mayor !== a.id) this.mGain(1); this.save(); this.toast(a.id, `🎤 Tu assistes au concert ${at[2]} ! +20 🪙`); } }
      this.vBcastTown({ t: 'vp', id: a.id, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, r: Math.round(r * 100) / 100, m: mv, v: vk, e: em, j: (this.V().jobs[a.id] || {}).k || '' }, a.id);
      if (enter) { const all = []; for (const [id, q] of Object.entries(P)) if (id !== a.id && now - q.t < 12000) all.push([id, q.x, q.z, q.r, (this.V().jobs[id] || {}).k || '']); this.toUser(a.id, { t: 'vall', l: all }); }
      this.vHeistCheck(a.id); if (enter || now - (prev.st || 0) > 30000) { this.standTick(a.id, enter); P[a.id].st = now; } else P[a.id].st = prev.st;
    },
    // 🥾 ascension de la Soufrière : +20 🪙 une fois par jour en arrivant au sommet, si on est vraiment monté
    //    (vu au pied du volcan au moins 40 s avant, et pas plus de 30 min) : impossible en se téléportant
    vClimb(a, p, x, z, now) {
      const d = Math.hypot(x - VOLCAN.x, z - VOLCAN.z), C = this._vclimb = this._vclimb || {};
      if (d > VOLCAN.r * .95 && d < VOLCAN.r * 1.6) { C[a.id] = now; return; }
      if (d > 7 || !C[a.id] || now - C[a.id] < 40e3 || now - C[a.id] > 30 * 60e3) return;
      const s = this.vilP(p), day = parisDay(); if (s.climbD === day) return;
      s.climbD = day; delete C[a.id]; this.cityAdd(p, 10); p.coins += 20; this.vGoal(p, 'climb'); this.vNdAdd(p, 0, 0, 15); this.pushProf(p); this.save(); this.toast(a.id, '🥾 Tu es au sommet de la Soufrière ! +20 🪙 (une fois par jour)');
    },
    vHeistCheck(moverId) {
      const H = this._vheist; if (!H) return; const v = this.V();
      for (const [cid, h] of Object.entries(H)) {
        if (h.done) continue; const cq = this.vIn(cid); if (!cq) continue;
        for (const id of Object.keys(v.duty)) { if (id === cid || !this.profiles[id]) continue; const q = this.vIn(id); if (q && Date.now() - (q.jt || 0) > 10000 && dist(q, cq.x, cq.z) < 5) { /* un policier qui vient de se téléporter n'attrape personne */ this.vHeistEnd(cid, id); break; } }
      }
    },
    vHeistStart(ws, p, key) {
      const v = this.V(), s = this.vilP(p), now = Date.now(), hs = HEIST[key];
      const copsIn = Object.keys(v.duty).filter(id => id !== p.id && this.profiles[id] && this.vIn(id));
      if (!copsIn.length) return this.villeHeist(ws, p, hs[3]); // pas de policier dans la ville : on joue au hasard (policiers de garde absents)
      s.n++; s.next = now + SHIFT; const mine = v.jobs[p.id]; if (mine) mine.w = now; this.save();
      const H = this._vheist = this._vheist || {}; H[p.id] = { key, t0: now, done: false };
      for (const id of copsIn) this.toUser(id, { t: 'valarm', x: hs[0], z: hs[1], where: hs[2], id: p.id, end: now + HEIST_T });
      setTimeout(() => this.vHeistEnd(p.id, null), HEIST_T + 200);
      this.villeTo(ws, p, { who: '🦹 Le coup commence !', text: `Reste près de la porte de ${hs[2]} pendant **20 secondes**… 👮 ${copsIn.length} policier(s) en ville ont reçu l'alarme. Si l'un d'eux te touche, c'est la cellule !`, heist: now + HEIST_T });
    },
    vHeistEnd(cid, copId) {
      const H = this._vheist || {}, h = H[cid]; if (!h || h.done) return; h.done = true; delete H[cid];
      const p = this.profiles[cid]; if (!p) return; const hs = HEIST[h.key], s = this.vilP(p), now = Date.now(), bank = hs[3] === 1;
      const ws = this.sockets().find(w => this.att(w).id === cid); const say = d => { if (ws) this.villeTo(ws, p, d); };
      for (const w of this.vTown()) this.send(w, { t: 'valarm', off: 1, id: cid });
      if (copId) {
        const cop = this.profiles[copId]; const fine = Math.min(p.coins, bank ? 80 : 40); p.coins -= fine; s.jail = now + JAIL; const prime = fine + 30; cop.coins += prime; this.addXP(cop, 10);
        this.toast(copId, `👮 Tu as attrapé ${p.name} ! Prime : +${prime} 🪙`); this.villeNews(`👮 ${cop.name} attrape ${p.name} en plein braquage devant ${hs[2]} !`);
        this.log('info', 'La ville', `👮 ${cop.name} attrape ${p.name} en plein braquage devant ${hs[2]} !`); this.pushProf(cop); this.pushProf(p); this.save(); this.villeBcast();
        return say({ who: '🚔 Attrapé !', text: `${cop.name} t'a mis la main dessus ! Amende : ${fine} 🪙 et **1 h de cellule**.` });
      }
      if (!this.vNear(cid, hs, 9)) { this.villeNews(`🚨 Braquage raté devant ${hs[2]} : le casseur a pris la fuite.`); this.villeBcast(); return say({ who: '💨 Tu as fui', text: 'Tu t\'es trop éloigné de la porte : le coup est raté, mais personne ne t\'a attrapé.' }); }
      const gain = this.villePay(p, bank ? 120 + rnd(81) : 50 + rnd(31)); p.coins += gain; this.addXP(p, 6); this.vGoal(p, 'heist'); this.vGoal(p, 'serve2');
      this.villeNews(`🚨 Braquage réussi à ${hs[2]} ! Le casseur court toujours…`); this.pushProf(p); this.save(); this.villeBcast();
      return say({ who: '💰 Coup réussi', text: `Les policiers sont arrivés trop tard : tu repars avec **${gain} 🪙** !` });
    },

    vMark(a, moving) { // jouer à la ville compte comme une activité : le revenu « appli ouverte » continue (≈ 330 🪙/h)
      const T = this._vmark = this._vmark || {}, now = Date.now(); if (now - (T[a.id] || 0) < 20000) return; T[a.id] = now;
      for (const w of this.sockets()) if (this.att(w).id === a.id) { const b = this.att(w); b.active = true; b.lastAct = now; w.serializeAttachment(b); } },
    async villeMsg(ws, a, p, m) {
      if (m.a === 'pos') { if (!m.f) this.vMark(a); return this.vPosMsg(a, p, m); }
      if (!['sync', 'leave'].includes(m.a)) this.vMark(a);
      if (m.a === 'devinf' && this.env.DEV) { this.mGain(300); this.save(); return this.villeTo(ws, p); } // test local uniquement
      if (m.a === 'devpts' && this.env.DEV) { const C = this.city(); C.pts = +m.n || 0; delete C.lvT; this.save(); return; } // test local uniquement
      if (m.a === 'devlvl' && this.env.DEV) { const C = this.city(); C.n = Math.max(1, Math.min(8, +m.n || 1)); C.pts = CITY[C.n - 1][0]; delete C.lvT; this.save(); this.villeBcast(); return; } // test local uniquement
      if (m.a === 'devev' && this.env.DEV) { const M = this.mairie(); M.ev = { k: String(m.k), end: Date.now() + 15 * 60e3, seen: [] }; if (M.ev.k === 'concert') M.ev.at = CONCERT_SPOTS[+m.i || 0]; this.vBcastTown({ t: 'vev', k: M.ev.k, end: M.ev.end, at: M.ev.at || null }); this.villeBcast(); return; } // test local uniquement
      if (m.a === 'devcomp' && this.env.DEV) { delete this.world.ville.city.comp1; this.V(); this.villeBcast(); return; } // test local uniquement
      if (m.a === 'devreset' && this.env.DEV) { delete this.world.ville.city; this.V(); this.villeBcast(); return; } // test local uniquement
      if (m.a === 'devgoal' && this.env.DEV) { const G = this.vGoals(p); G.l = String(m.l || '').split(',').filter(k => GOALK[k]).slice(0, 3).map(k => [k, 0]); G.done = 0; G.sw = 0; this.save(); return this.villeTo(ws, p); } // test local uniquement : imposer des envies
      if (m.a === 'devcoins' && this.env.DEV) { p.coins += 100000; this.pushProf(p); return this.villeTo(ws, p); } // test local uniquement
      if (m.a === 'devnd' && this.env.DEV) { const N = this.vNd(p); for (const k of ['f', 'e', 'm']) if (m[k] !== undefined) N[k] = Math.max(0, Math.min(100, +m[k] || 0)); const mn = +m.min || 0; if (mn) { N.f -= ND_LOSS.f * mn; N.e -= ND_LOSS.e * mn; N.m -= ND_LOSS.m * mn; for (const k of ['f', 'e', 'm']) N[k] = Math.max(ND_MIN, N[k]); } if (m.cdr && this.rate) delete this.rate[a.id + 'eat']; if (m.next) { this.vilP(p).next = 0; this.vilP(p).n = 0; } if (m.reset) { this.vilP(p).eatN = 0; if (this.rate) delete this.rate[a.id + 'eat']; } this.vNdSend(a.id, p, true); this.save(); return this.villeTo(ws, p); } /* test local uniquement : jauges des besoins (valeurs ou n minutes de baisse) */
      if (m.a === 'devkoud' && this.env.DEV) { const sv = this.vilP(p); if (m.cd) sv.koudT = 0; if (m.day) sv.koudN = 0; if (m.end && this.world.ville.koud) { this.world.ville.koud.end = Date.now() - 1; this.vKoudTick(Date.now()); } this.save(); return this.villeTo(ws, p); } /* test local uniquement : koudmen (cd : délai de 6 h, day : aides du jour, end : finir le chantier) */
      if (m.a === 'devrel' && this.env.DEV) { const o = String(m.o || ''); if (o && this.profiles[o] && o !== p.id) { const k = relKey(p.id, o), R = this.rel(); if (m.n !== undefined) { R[k] = R[k] || [0, Date.now(), parisDay(), 0, 0]; R[k][0] = Math.max(0, +m.n || 0); } if (m.day) { if (R[k]) R[k][3] = 0; } if (m.today !== undefined && R[k]) R[k][3] = +m.today || 0; if (m.seen !== undefined && R[k]) R[k][1] = Date.now() - (+m.seen || 0) * 864e5; } if (m.maint) this.relMaint(); if (m.party) this.world.ville.party = null; /* finit la fête en cours (tests) */ if (m.maintNow) { this.world.ville.relDay = ''; this.relMaint(); } if (m.pay) this.toast(p.id, `🧪 villePay(100) = ${this.villePay(p, 100)} · ami proche : ${this.relNearFriend(p.id, REL_WORK_R) ? 'oui' : 'non'} · humeur ${this.vMood(p).pct} %`); this.save(); this.relSend(p.id); if (o && this.profiles[o]) this.relSend(o); return this.villeTo(ws, p); } /* test local uniquement : relations (n : points de la paire, day : remet les points du jour, seen : jours sans se voir, maintNow : passe quotidienne, pay : paie de test) */
      if (m.a === 'devwx' && this.env.DEV) { if (!WX[m.k]) return; this.vWx(Date.now(), String(m.k)); this.villeBcast(); return; } /* test local uniquement : forcer la météo (beau, pluie, arc, houle, vent) */
      if (m.a === 'devfeed' && this.env.DEV) { for (let i = 0; i < Math.min(40, +m.n || 1); i++) this.vFeed('news', `🧪 Nouvelle de test n° ${i + 1}`); this.save(); return this.villeTo(ws, p); } /* test local uniquement : remplir le fil */
      if (m.a === 'leave') { delete this.vPos()[a.id]; this.vBcastTown({ t: 'vleave', id: a.id }); return; }
      if (m.a === 'say') { const text = String(m.text || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 90); if (!text || this.limited(a.id, 'vsay', 1500) || !this.vIn(a.id)) return; this.vBcastTown({ t: 'vsay', id: a.id, text }); return; }
      if (['look', 'wear', 'vcolor', 'sync'].includes(m.a) ? this.limited(a.id, 'vlk', 150) : this.limited(a.id, 'vil', 400)) return;
      const v = this.V(), s = this.vilP(p), now = Date.now(), mine = v.jobs[p.id]; this.vKoudTick(now);
      switch (m.a) {
        case 'sync': return this.villeTo(ws, p);
        case 'refundSeen': delete s.refund1; delete s.refundTxt; this.save(); return;
        case 'take': {
          const k = String(m.job || ''); const d = J[k]; if (!d) return;
          { const lk = UNLOCK.job[k] || 1; if (lk > this.cityLv()) return this.villeTo(ws, p, cityLock(lk, `Le métier ${d.e} ${d.n.toLowerCase()}`)); }
          if (mine && mine.k === k) return this.villeTo(ws, p);
          if (s.jail > now) return this.villeTo(ws, p, { who: '👮 Police', text: 'Tu es en cellule pour l\'instant. Attends ta sortie avant de changer de métier.' });
          if (k === 'maire' && v.lastMayor && v.lastMayor.id === p.id && now - v.lastMayor.t < 864e5) return this.villeTo(ws, p, { who: '🏛️ Mairie', text: `Ton mandat vient de se terminer : laisse sa chance à quelqu'un d'autre ! Tu pourras te représenter dans ${Math.ceil((864e5 - (now - v.lastMayor.t)) / 3600e3)} h.` });
          const taken = Object.values(v.jobs).filter(j => j.k === k).length; if (taken >= d.places) return this.villeTo(ws, p, { who: '📋 Mairie', text: `Plus de place comme ${d.n} pour l'instant (${d.places}/${d.places}). Une place se libère si quelqu'un démissionne ou ne travaille pas pendant 3 jours.` });
          if (mine && mine.k === 'maire') v.lastMayor = { id: p.id, t: now }; /* quitter la mairie pour un autre métier compte comme une fin de mandat */
          v.jobs[p.id] = { k, t: now, w: now }; delete s.sc; delete s.mis; if (k !== 'policier') delete v.duty[p.id]; this.vTuto(p, 'job');
          this.villeNews(`${d.e} ${p.name} devient ${d.n.toLowerCase()}${k === 'maire' ? ' de la ville (mandat de 3 jours)' : ''} !`);
          this.log('info', p.name, `devient ${d.e} ${d.n} en ville`);
          this.save(); this.villeBcast(); return;
        }
        case 'quit': { if (!mine) return; const d = J[mine.k]; if (mine.k === 'maire') v.lastMayor = { id: p.id, t: now }; delete v.jobs[p.id]; delete v.duty[p.id]; delete s.sc; delete s.mis; this.villeNews(`${d.e} ${p.name} quitte son poste de ${d.n.toLowerCase()}.`); this.save(); this.villeBcast(); return; }
        case 'bonus': {
          if (!mine || mine.k !== 'maire') return; const k = String(m.job || ''); if (!J[k] || k === 'maire' || k === 'casseur') return;
          const day = parisDay(); if (v.bonus && v.bonus.day === day) return this.villeTo(ws, p);
          v.bonus = { day, k }; this.villeNews(`🏛️ Le maire ${p.name} met ${J[k].e} ${J[k].n.toLowerCase()} à l'honneur aujourd'hui : paie ×1,5 !`);
          this.log('info', p.name, `(maire) met ${J[k].e} ${J[k].n} à l'honneur : paie ×1,5 aujourd'hui`); this.save(); this.villeBcast(); return;
        }
        case 'work': {
          if (s.jail > now) return this.villeTo(ws, p, { who: '👮 Police', text: `Tu es en cellule encore ${Math.ceil((s.jail - now) / 60e3)} min. Réfléchis à tes choix de vie 😅` });
          if (s.n >= MAX_DAY) return this.villeTo(ws, p, { who: '😴 Fin de journée', text: `Tu as déjà fait ${MAX_DAY} services aujourd'hui. Repos ! Reviens demain.` });
          if (now < s.next) return this.villeTo(ws, p, { who: '⏳ Pause', text: `Prochain service dans ${Math.ceil((s.next - now) / 60e3)} min.` });
          const k = mine ? mine.k : 'odd';
          if (!this.vIn(a.id)) return this.villeTo(ws, p, { who: '🌴 La ville', text: 'Les services se font **dans la ville** : entre dans la ville, puis va à ton lieu de travail (il est marqué sur la carte).' });
          if (k === 'casseur') {
            const key = Object.keys(HEIST).find(h => (UNLOCK.heist[h] || 1) <= this.cityLv() && this.vNear(a.id, HEIST[h], 6));
            if (!key) return this.villeTo(ws, p, { who: '🦹 Ton plan', text: this.cityLv() >= 5 ? 'Va derrière **la banque** (gros butin) ou derrière **l\'épicerie** (petit butin) pour tenter un coup. Les portes arrière sont marquées sur ta carte.' : 'Va derrière **l\'épicerie** pour tenter un coup (la banque n\'existe pas encore). La porte arrière est marquée sur ta carte.' });
            this.vTuto(p, 'work'); return this.vHeistStart(ws, p, key);
          }
          if (k !== 'odd' && !this.vNear(a.id, SPOTS[JOBSPOT[k]])) return this.villeTo(ws, p, { who: `${J[k].e} ${J[k].n}`, text: `Ton service se passe à **${this.spotName(JOBSPOT[k])}**. Vas-y (c'est marqué sur ta carte) et appuie sur E devant la porte.` });
          if (k === 'docker' && s.mis) return this.villeTo(ws, p, { who: '📦 Livraison', text: `Tu as déjà un colis pour le **${s.mis.addr}** : livre-le d'abord (marqueur jaune sur ta carte).`, mis: s.mis }); /* pas de nouvelle adresse gratuite */
          if (k === 'docker') { const Eh = (this.villeEco().houses) || {}, built = HOUSES.filter((x, q) => Eh[q] && ((this.profiles[Eh[q]] || {}).vil || {}).hl >= 1), VIL = [{ x: 121, z: -20, addr: 'ponton des pêcheurs' }, { x: -53, z: -19.5, addr: 'Ti Kafé' }, { x: -20, z: -16.5, addr: 'mairie' }, { x: -66, z: -19.5, addr: 'épicerie' }]; const h = built.length && Math.random() < .7 ? pickA(built) : pickA(VIL); s.mis = { x: h.x, z: h.z, addr: h.addr, t0: now }; this.save(); // livraisons : vraies maisons construites, sinon lieux du village
            return this.villeTo(ws, p, { who: '📦 Livraison', text: `Un colis pour le **${h.addr}** ! Suis le marqueur jaune sur ta carte. Livré en moins de 90 secondes = prime.`, mis: s.mis }); }
          if (s.sc && s.sc.k === k && SC[k][s.sc.i]) { const d0 = J[k], i0 = s.sc.i; return this.villeTo(ws, p, { who: d0 ? `${d0.e} Service de ${d0.n.toLowerCase()}` : '🧹 Petit boulot', text: SC[k][i0][0], opts: SC[k][i0][1] }); } /* même situation tant qu'on n'a pas répondu : pas de relance gratuite */
          const i = rnd(SC[k].length); s.sc = { k, i }; this.save();
          const d = J[k]; return this.villeTo(ws, p, { who: d ? `${d.e} Service de ${d.n.toLowerCase()}` : '🧹 Petit boulot', text: SC[k][i][0], opts: SC[k][i][1] });
        }
        case 'ans': {
          const sc = s.sc; if (!sc) return this.villeTo(ws, p); const o = +m.o; if (!(o === 0 || o === 1)) return this.villeTo(ws, p); /* réponse invalide : la situation reste en cours (pas de relance gratuite) */ delete s.sc;
          if (now < s.next || s.n >= MAX_DAY) return this.villeTo(ws, p);
          const row = SC[sc.k] && SC[sc.k][sc.i]; if (!row || !(o === 0 || o === 1)) return this.villeTo(ws, p);
          const good = row[2] === -1 ? Math.random() < .5 : row[2] === o;
          const base = sc.k === 'odd' ? ODD_PAY : J[sc.k].pay; let gain = this.villePay(p, Math.round(base * (good ? 1.3 : .8)));
          let tip = ''; if (sc.k === 'serveur' && good) { const t = 5 + rnd(16); gain += t; tip = ` (dont ${t} 🪙 de pourboire)`; }
          p.coins += gain; this.cityAdd(p, 5); this.addXP(p, good ? 6 : 3); s.n++; s.next = now + SHIFT; if (mine) mine.w = now; this.vTuto(p, 'work'); this.vGoal(p, 'serve2'); if (good) this.vGoal(p, 'good2'); if (sc.k === 'pecheur') this.vGoal(p, 'fish'); if (sc.k === 'maire') this.vGoal(p, 'mayor');
          if (sc.k === 'policier') v.duty[p.id] = now + DUTY;
          if (sc.k === 'maire') this.mGain(12 + (good ? 6 : 0));
          this.played && this.played('ville'); this.pushProf(p); this.save();
          const extra = sc.k === 'policier' ? '\n👮 Tu es **de garde** pendant 1 h : si un casseur tente un coup, tu peux l\'arrêter.' : '';
          this.villeTo(ws, p, { who: good ? '✅ Bien joué' : '👌 Service fait', text: `${good ? row[3] : row[4]}\n+${gain} 🪙${tip} · service ${s.n}/${MAX_DAY}${extra}` });
          if (sc.k === 'policier') this.villeBcast(); return;
        }
        case 'deliver': {
          const M = s.mis; if (!M) return this.villeTo(ws, p);
          if (!this.vNear(a.id, [M.x, M.z], 5)) return this.villeTo(ws, p, { who: '📦 Livraison', text: `Ce n'est pas ici ! Le colis va au **${M.addr}**.`, mis: M });
          if (now < s.next || s.n >= MAX_DAY) { delete s.mis; return this.villeTo(ws, p); }
          delete s.mis; this.vTuto(p, 'work'); const fast = now - M.t0 < 90000; const gain = this.villePay(p, Math.round(J.docker.pay * (fast ? 1.4 : 1)));
          p.coins += gain; this.cityAdd(p, 5); this.addXP(p, fast ? 7 : 4); s.n++; s.next = now + SHIFT; if (mine) mine.w = now; this.vGoal(p, 'serve2'); if (fast) this.vGoal(p, 'fast'); this.played && this.played('ville'); this.pushProf(p); this.save();
          return this.villeTo(ws, p, { who: '📦 Colis livré', text: `${fast ? 'Super rapide ! ' : ''}Le client signe le bon. +${gain} 🪙 · service ${s.n}/${MAX_DAY}`, mis: null });
        }
        case 'gSwap': { const G = this.vGoals(p), i = +m.i, it = G.l[i]; if (!it || (m.k && it[0] !== m.k)) return this.villeTo(ws, p); /* 🎯 changer une envie : une fois par jour, seulement une envie pas encore faite */
          if (G.sw) { this.toUser(p.id, { t: 'vgoal', prog: 1, text: '🎯 Tu as déjà changé une envie aujourd\'hui. Reviens demain !' }); return this.villeTo(ws, p); }
          if (it[1] >= (GOALK[it[0]] || [0, 0, 0, 0, 1])[4]) { this.toUser(p.id, { t: 'vgoal', prog: 1, text: '🎯 Cette envie est déjà faite : garde-la !' }); return this.villeTo(ws, p); }
          const pool = this.vGoalPool(p, s, parisDay(), G.l.map(x => x[0])), g = this.vGoalPick(pool, 1, s.asp && s.asp.k, G.l.filter((x, q) => q !== i).map(x => x[0]))[0];
          if (!g) { this.toUser(p.id, { t: 'vgoal', prog: 1, text: '🎯 Pas d\'autre envie possible pour l\'instant.' }); return this.villeTo(ws, p); }
          G.l[i] = [g[0], 0]; G.sw = 1; this.save(); this.toUser(p.id, { t: 'vgoal', prog: 1, text: `🔄 Nouvelle envie : ${g[1]} ${g[2]}` }); return this.villeTo(ws, p); }
        case 'gAsp': { const k = String(m.k || ''); if (!ASPK[k]) return; this.vGoals(p); s.asp.k = k; this.save(); this.toUser(p.id, { t: 'vgoal', prog: 1, text: `${ASPK[k][1]} Aspiration choisie : ${ASPK[k][2]} (les envies liées comptent double)` }); return this.villeTo(ws, p); }
        case 'post': { const FN = feedName(this.cityLv()), it = this.vFeedLines(p).find(x => x[0] === +m.i); if (!it) return this.villeTo(ws, p); /* 📣 publier : phrase toute faite n° i (pas de texte libre) */
          const d = parisDay(); if (s.postDay !== d) { s.postDay = d; s.postN = 0; } if (s.postN >= FEED_POST_DAY) return this.villeTo(ws, p, { who: FN, text: `Tu as déjà publié **${FEED_POST_DAY} fois** aujourd'hui. Reviens demain !` });
          s.postN++; this.vFeed('post', it[2], { by: p.id, e: it[1] }); this.save(); return this.villeTo(ws, p); }
        case 'react': { const FN = feedName(this.cityLv()), P = (v.feed || []).find(x => x.id === +m.id), e = String(m.e || ''); if (!P || !FEED_REACT.includes(e)) return this.villeTo(ws, p); /* réactions : pas sur ses posts, une par post, 30 par jour ; aucune pièce (rien à farmer) */
          if (P.by === p.id) return this.villeTo(ws, p, { who: FN, text: 'Tu ne peux pas réagir à ton propre post 😉' });
          if (P.who.includes(p.id)) return this.villeTo(ws, p, { who: FN, text: 'Tu as déjà réagi à ce post.' });
          const d = parisDay(); if (s.reactDay !== d) { s.reactDay = d; s.reactN = 0; } if (s.reactN >= FEED_REACT_DAY) return this.villeTo(ws, p, { who: FN, text: `Tu as déjà réagi **${FEED_REACT_DAY} fois** aujourd'hui. Reviens demain !` });
          s.reactN++; P.r[e] = (P.r[e] || 0) + 1; P.who.push(p.id); this.vNdAdd(p, 0, 0, 2); const au = P.by && this.profiles[P.by];
          if (au) { const sa = this.vilP(au); sa.fame = (sa.fame || 0) + 1; this.relAdd(p.id, au.id, REL_PTS.react); /* 🤝 petit point d'amitié */ this.toast(au.id, `${e} ${p.name} a réagi à ton post : +1 📣 notoriété (${sa.fame})`); }
          for (const w of this.sockets()) if (this.att(w).id && this.att(w).id !== p.id) this.send(w, { t: 'vfr', id: P.id, r: P.r });
          this.vGoal(p, 'feed2'); this.save(); return this.villeTo(ws, p); }
        case 'talk': return this.villeTalk(ws, p, String(m.n || ''), m.o);
        // ---------------------------------------------------------------- 👕 tenues
        case 'buyWear': { const L = WEAR[m.slot], it = L && L[+m.i]; if (!it) return; if (UNLOCK.mode > this.cityLv()) return this.villeTo(ws, p, cityLock(UNLOCK.mode, 'La boutique Mode Caraïbes')); const key = m.slot + ':' + (+m.i); s.own = s.own || []; s.wear = s.wear || {};
          if (!this.vNear(a.id, SHOPS.mode, 8)) return this.villeTo(ws, p, { who: '👕 Mode Caraïbes', text: 'Viens à la boutique Mode Caraïbes (au nord de la mairie) pour acheter des vêtements.' });
          if (!s.own.includes(key)) { if (p.coins < it[2]) return this.villeTo(ws, p, { who: '👕 Mode Caraïbes', text: `Il te manque ${it[2] - p.coins} 🪙 pour ${it[0].toLowerCase()}. Un petit service en ville et c'est bon !` });
            p.coins -= it[2]; s.own.push(key); this.vTuto(p, 'buy'); if (it[2] >= 600) this.villeNews(`${WSLOT[m.slot]} ${p.name} s'offre ${it[0].toLowerCase()} !`); }
          s.wear[m.slot] = +m.i; this.pushProf(p); this.save(); return this.villeTo(ws, p); }
        case 'wear': { s.wear = s.wear || {}; if (!WEAR[m.slot]) return; if (m.i === null || m.i === undefined) delete s.wear[m.slot]; else if ((s.own || []).includes(m.slot + ':' + (+m.i))) s.wear[m.slot] = +m.i; this.pushProf(p); this.save(); return this.villeTo(ws, p); }
        // ---------------------------------------------------------------- 🏠 maisons
        case 'buyHouse': { const i = +m.i, h = HOUSES[i]; const E = this.villeEco(); if (!h) return; if (h.beach || h.prem) { const lvC = this.cityLv(), T = h.beach ? BEACH_MAX : PREM_MAX, mx = T[lvC - 1], n = HOUSES.filter((x, k) => (h.beach ? x.beach : (x.prem && !x.beach)) && E.houses[k]).length, nm = h.beach ? 'maisons de plage' : 'maisons du boulevard du Lagon'; if (n >= mx) { const nx = T.findIndex(v => v > n) + 1; return this.villeTo(ws, p, { who: h.beach ? '🏖️ Maisons de plage' : '🏠 Boulevard du Lagon', text: `Les ${nm} sont limitées : **${mx}** pour l'instant, et elles sont toutes prises.${nx ? ` Il y en aura plus au **niveau ${nx} de la ville** (${CITY[nx - 1][1]} ${CITY[nx - 1][2]}).` : ''} Les terrains de la rue des Flamboyants sont libres !` }); } }
          if (!this.vNear(a.id, [h.x, h.z], 5)) return this.villeTo(ws, p, { who: '🟫 Terrain à vendre', text: 'Va devant le terrain pour l\'acheter.' });
          if (E.houses[i]) return this.villeTo(ws, p, { who: '🏠 Maison', text: 'Cette maison a déjà un propriétaire.' });
          if (s.house !== undefined && s.house !== null) return this.villeTo(ws, p, { who: '🏠 Agence immobilière', text: 'Tu as déjà une maison. Revends-la d\'abord (à moitié prix) si tu veux déménager.' });
          const pr = housePrice(i); if (p.coins < pr) return this.villeTo(ws, p, { who: '🏠 À vendre', text: `Cette case coûte **${pr} 🪙** (tu en as ${p.coins}). Continue à travailler, elle t'attend !` });
          p.coins -= pr; E.houses[i] = p.id; s.house = i; s.hl = 0; s.spent = pr; this.vTuto(p, 'buy'); this.villeNews(`🟫 ${p.name} achète un terrain au ${h.addr} !`); this.villeAnnounce(`🟫 **${p.name}** vient d'acheter un terrain au ${h.addr} dans la 🌴 Ville. Place à la construction !`); this.log('info', p.name, `achète une maison en ville (${h.addr}) 🏠`);
          this.pushProf(p); this.save(); this.villeBcast(); return this.villeTo(ws, p, { who: '🟫 Terrain acheté !', text: `Le terrain du **${h.addr}** est à toi. Construis-y ton premier logement (${levelOf(i, 1)[2].toLowerCase()} : ${levelOf(i, 1)[3]} 🪙), puis agrandis jusqu'au 👑 domaine de luxe ! Tu réapparais chez toi en entrant en ville.` }); }
        case 'build': { const i = s.house; if (i === undefined || i === null) return; const lv = (s.hl || 0) + 1, L = levelOf(i, lv);
          { const H0 = HOUSES[i], cap = houseCap(H0, this.cityLv()); if (L && lv > cap) { const need = H0.beach ? lv - 2 : H0.prem ? lv - 4 : lv - 5; return this.villeTo(ws, p, cityLock(Math.min(8, need), `${L[1]} ${L[2]} (étape ${lv}) pour ${H0.beach ? 'une maison de plage' : H0.prem ? 'une maison du boulevard du Lagon' : 'une maison de la rue des Flamboyants'}`)); } } if (!L) return this.villeTo(ws, p, { who: '👑 Domaine de luxe', text: 'Tu as déjà le plus beau logement de la ville !' });
          const h = HOUSES[i], agOk = this.cityLv() >= UNLOCK.agence; /* l'agence immobilière n'existe qu'à partir de son niveau */ if (!this.vNear(a.id, [h.x, h.z], 9) && !(agOk && this.vNear(a.id, SHOPS.agence, 8))) return this.villeTo(ws, p, { who: '🏗️ Construction', text: agOk ? 'Va devant ton terrain ou à l\'agence immobilière pour lancer les travaux.' : 'Va devant ton terrain pour lancer les travaux.' });
          if (p.coins < L[3]) return this.villeTo(ws, p, { who: `${L[1]} ${L[2]}`, text: `Les travaux coûtent **${L[3]} 🪙** (tu en as ${p.coins}). Encore quelques services en ville !` });
          if (m.koud) { const K0 = this.koudOn(), who = '🛠️ Koudmen'; /* vérifié AVANT de payer : sinon rien n'est construit */
            if (K0) return this.villeTo(ws, p, { who, text: K0.owner === p.id ? 'Ton koudmen est déjà en cours !' : `Il y a déjà un koudmen chez ${(this.profiles[K0.owner] || {}).name || '?'} (${(HOUSES[K0.i] || {}).addr || '?'}) : un seul chantier à la fois dans la ville. Va l'aider, puis lance le tien !` });
            if (now - (s.koudT || 0) < KOUD_CD) return this.villeTo(ws, p, { who, text: `Tes voisins ont déjà donné un coup de main il y a peu. Prochain koudmen possible dans ${Math.ceil((KOUD_CD - (now - s.koudT)) / 60e3)} min (tu peux construire normalement).` });
            if (!this.vIn(a.id)) return this.villeTo(ws, p, { who, text: 'Entre dans la ville pour lancer ton koudmen.' }); }
          p.coins -= L[3]; s.hl = lv; s.spent = (s.spent || 0) + L[3]; this.vTuto(p, 'buy'); if (m.koud) { const id = v.koudId = (v.koudId || 0) + 1; v.koud = { id, i, owner: p.id, lv, paid: L[3], t: now, end: now + KOUD_T, h: {} }; s.koudT = now; s.koudSid = id; v.koudLast = { t: now, o: p.id }; setTimeout(() => { try { this.vKoudTick(Date.now()); } catch (e) { } }, KOUD_T + 500); /* 🛠️ étape payée d'avance au prix normal : la réduction est rendue à la fin */
            this.vFeed('news', `🛠️ Koudmen chez ${p.name} (${h.addr}) : venez donner un coup de main pendant 10 min ! (+${KOUD_PAY} 🪙)`); this.villeAnnounce(`🛠️ **${p.name}** lance un **koudmen** dans la 🌴 Ville (${h.addr}) : venez l'aider à construire pendant 10 min ! Chaque coup de main rapporte +${KOUD_PAY} 🪙 et fait baisser le prix de ses travaux.`);
            this.vBcastTown({ t: 'vkoud', on: 1, i, owner: p.name, end: v.koud.end }); } this.villeNews(`${L[1]} ${p.name} construit : ${L[2].toLowerCase()} au ${h.addr} !`); if (lv >= 6) this.villeAnnounce(`${L[1]} **${p.name}** vient de construire sa **${L[2].toLowerCase()}** dans la 🌴 Ville !`);
          this.log('info', p.name, `construit ${L[1]} ${L[2]} en ville`); this.pushProf(p); this.save(); this.villeBcast(); return this.villeTo(ws, p, { who: m.koud ? `🛠️ Koudmen lancé !` : `${L[1]} Travaux terminés !`, text: `${m.koud ? `Tes voisins sont prévenus : pendant **10 min**, chaque voisin qui vient t'aider sur ton terrain te fait gagner **${KOUD_PCT} %** du prix (${KOUD_MAXP} % max, soit jusqu'à ${Math.floor(L[3] * KOUD_MAXP / 100)} 🪙), rendus à la fin du koudmen. ` : ''}Ta ${L[2].toLowerCase()} est prête !${levelOf(i, lv + 1) ? ` Prochaine étape : ${levelOf(i, lv + 1)[1]} ${levelOf(i, lv + 1)[2]} (${levelOf(i, lv + 1)[3]} 🪙).` : ' C\'est le niveau maximum 👑'}` }); }
        case 'sellHouse': { const E = this.villeEco(), i = s.house; if (i === undefined || i === null) return; { const K0 = v.koud; if (K0 && K0.owner === p.id) { this.vFeed('news', `🛠️ Le koudmen chez ${p.name} est annulé (maison revendue).`); this.vKoudEnd(true); } } delete s.koudSid; /* revendre annule le koudmen : pas de remboursement d'une étape revendue */ const back = Math.floor((s.spent || housePrice(i)) / 2); delete E.houses[i]; s.house = null; s.hl = 0; s.spent = 0; p.coins += back;
          this.pushProf(p); this.save(); this.villeBcast(); return this.villeTo(ws, p, { who: '🏠 Agence immobilière', text: `Maison revendue : +${back} 🪙.` }); }
        case 'paint': { const c = +m.c; if (s.house === undefined || s.house === null || !(c >= 0 && c < HCOL.length)) return; if (p.coins < 150) return this.villeTo(ws, p, { who: '🎨 Peinture', text: 'Il faut 150 🪙 pour repeindre.' });
          p.coins -= 150; s.hc = c; this.pushProf(p); this.save(); this.villeBcast(); return this.villeTo(ws, p); }
        // ---------------------------------------------------------------- 🥟 stands
        case 'koud': return this.vKoudHelp(ws, a, p, now); /* 🛠️ coup de main sur le chantier d'un voisin (positions de confiance seulement) */
        case 'eat': return this.vEat(ws, a, p, String(m.k || 'marche'));
        case 'stand': { const st0 = STANDS.find(x => x[0] === m.k); if (!st0) return; const E = this.villeEco(), st = E.stands[m.k];
          if (!this.vNear(a.id, [st0[3], st0[4]], 5)) return this.villeTo(ws, p, { who: `${st0[1]} ${st0[2]}`, text: 'Approche-toi du stand.' });
          if (m.op === 'buy') { if (STANDS.indexOf(st0) >= 3 && this.cityLv() < 4) return this.villeTo(ws, p, cityLock(4, 'Les food trucks de la plage')); if (UNLOCK.stand > this.cityLv()) return this.villeTo(ws, p, cityLock(UNLOCK.stand, 'Les stands')); if (st) return this.villeTo(ws, p); if (Object.values(E.stands).some(x => x.o === p.id)) return this.villeTo(ws, p, { who: `${st0[1]} ${st0[2]}`, text: 'Tu as déjà un stand : un par personne, pour laisser sa chance à tout le monde !' });
            if (p.coins < STAND_PRICE) return this.villeTo(ws, p, { who: `${st0[1]} ${st0[2]}`, text: `Ce stand coûte **${STAND_PRICE} 🪙** (tu en as ${p.coins}).` });
            p.coins -= STAND_PRICE; E.stands[m.k] = { o: p.id, lvl: 1, bank: 0, today: 0, day: parisDay(), t: now }; this.villeNews(`${st0[1]} ${p.name} ouvre son stand « ${st0[2]} » !`); this.log('info', p.name, `ouvre le stand ${st0[1]} ${st0[2]} en ville`);
            this.pushProf(p); this.save(); this.villeBcast(); return this.villeTo(ws, p, { who: `${st0[1]} Ton stand est ouvert !`, text: `Tant que tu es en ville, les clients achètent : **${STAND_RATE[1]} 🪙 par minute** (jusqu'à ${STAND_CAP[1]} 🪙 par jour). Reviens encaisser la caisse ici avec E.` }); }
          if (m.op === 'eat') return this.vEat(ws, a, p, m.k); /* repas : voir vEat (besoins) */
          if (!st || st.o !== p.id) return this.villeTo(ws, p);
          this.standTick(p.id);
          if (m.op === 'collect') { const g = Math.floor(st.bank); st.bank -= g; p.coins += g; if (g > 0) this.vGoal(p, 'collect'); this.pushProf(p); this.save(); return this.villeTo(ws, p, { who: `${st0[1]} Caisse`, text: g ? `Tu encaisses **${g} 🪙** !` : 'La caisse est vide pour l\'instant.' }); }
          if (m.op === 'up') { if (st.lvl >= 3) return; const c = STAND_UP[st.lvl]; if (p.coins < c) return this.villeTo(ws, p, { who: `${st0[1]} Amélioration`, text: `Il faut ${c} 🪙.` });
            p.coins -= c; st.lvl++; this.pushProf(p); this.save(); this.villeBcast(); return this.villeTo(ws, p, { who: `${st0[1]} Stand amélioré !`, text: `Niveau ${st.lvl} : ${STAND_RATE[st.lvl]} 🪙/min, jusqu'à ${STAND_CAP[st.lvl]} 🪙 par jour.` }); }
          return; }
        // ---------------------------------------------------------------- 🏛️ dons pour les projets de la ville
        case 'donate': { const n0 = [10, 50, 100, 500, 1000].includes(+m.n) ? +m.n : 0; if (!n0) return; // 🏗️ tous les dons vont à la ville
          if (!this.vNear(a.id, SPOTS.mairie, 8)) return this.villeTo(ws, p, { who: '🏛️ Mairie', text: 'Les dons se font à la mairie.' });
          const r = this.cityDonate(p, n0); if (r.err) return this.villeTo(ws, p, { who: '🏛️ Mairie', text: r.err }); this.vTuto(p, 'donate'); if (r.n >= 500) this.villeNews(`🎁 ${p.name} donne ${r.n} 🪙 pour faire grandir la ville !`);
          this.pushProf(p); this.save(); this.villeBcast(); return this.villeTo(ws, p, { who: '🎁 Merci !', text: `Don de **${r.n} 🪙** : **+${r.pts} points** pour la ville.${r.pts < r.n ? '\n(Au-delà de 1000 🪙 par jour, un don compte pour 1 point tous les 4 🪙 : la ville grandit avec tout le monde.)' : ''}` }); }
        // ---------------------------------------------------------------- 🛵 véhicules
        case 'buyVeh': { const vh = VEH.find(x => x[0] === m.k); if (!vh) return; { const lk = UNLOCK.veh[vh[0]] || 1; if (lk > this.cityLv()) return this.villeTo(ws, p, cityLock(lk, `${vh[1]} ${vh[2]}`)); } s.veh = s.veh || []; if (s.veh.includes(vh[0])) return this.villeTo(ws, p);
          if (!this.vNear(a.id, SPOTS.concession, 8)) return this.villeTo(ws, p, { who: '🚗 Auto Caraïbes', text: 'Les véhicules s\'achètent à la concession Auto Caraïbes (au nord, à côté du garage).' });
          if (p.coins < vh[3]) return this.villeTo(ws, p, { who: '🚗 Auto Caraïbes', text: `${vh[1]} ${vh[2]} : **${vh[3]} 🪙** (tu en as ${p.coins}).` });
          p.coins -= vh[3]; s.veh.push(vh[0]); this.vTuto(p, 'buy'); if (+m.c >= 0 && +m.c < VCOL.length) { s.vc = s.vc || {}; s.vc[vh[0]] = +m.c; } this.villeNews(`${vh[1]} ${p.name} roule maintenant en ${vh[2].toLowerCase()} !`); this.pushProf(p); this.save(); this.villeBcast();
          return this.villeTo(ws, p, { who: `${vh[1]} Félicitations !`, text: `Ta ${vh[2].toLowerCase()} t'attend. Appuie sur **F** (ou 🛵 sur téléphone) n'importe où en ville pour monter dessus.` }); }
        case 'vcolor': { const vh = VEH.find(x => x[0] === m.k), c = +m.c; if (!vh || !(s.veh || []).includes(vh[0]) || !(c >= 0 && c < VCOL.length)) return; s.vc = s.vc || {}; s.vc[vh[0]] = c; this.pushProf(p); this.save(); return this.villeTo(ws, p); }
        // ---------------------------------------------------------------- 🧍 look
        case 'look': { const L = m.look || {}, o = {}; const num = (k, n) => { const v = +L[k]; o[k] = v >= 0 && v < n ? Math.floor(v) : 0; };
          num('skin', LOOK.skin); num('hc', LOOK.hc); num('pants', LOOK.pants); num('shoes', LOOK.shoes); o.hair = LOOK.hair.includes(L.hair) ? L.hair : 'court'; o.beard = LOOK.beard.includes(L.beard) ? L.beard : '';
          s.look = o; this.pushProf(p); this.save(); this.vTuto(p, 'look'); return this.villeTo(ws, p); }
        // ---------------------------------------------------------------- 🐚 coquillages
        case 'shell': { const i = +m.i, sh = SHELLS[i]; if (!sh) return; if (!this.vNear(a.id, sh, 4)) return; s.shell = s.shell || {}; const day = parisDay(); if (s.shellDay !== day) { s.shellDay = day; s.shellN = 0; }
          if (now - (s.shell[i] || 0) < 15 * 60e3) return this.villeTo(ws, p, { who: '🐚 Coquillage', text: 'Tu as déjà ramassé celui-là, la mer en ramènera un autre plus tard.' });
          if (s.shellN >= 20) return this.villeTo(ws, p, { who: '🐚 Coquillage', text: 'Ta poche est pleine pour aujourd\'hui (20 coquillages). Reviens demain !' });
          s.shell[i] = now; s.shellN++; this.vTuto(p, 'shell'); this.vGoal(p, 'shell3'); const rare = Math.random() < .08, arc = this.wxK() === 'arc', g = rare ? 25 : 3 + (arc ? WX_SHELL : 0); p.coins += g; /* 🌈 après la pluie : +1 🪙 par coquillage (toujours 20 par jour) */ this.addXP(p, 1); this.pushProf(p); this.save();
          return this.villeTo(ws, p, { who: rare ? '🐚✨ Lambi rare !' : '🐚 Coquillage', text: rare ? `Un magnifique lambi rose ! +${g} 🪙` : `Joli coquillage${arc ? ' ramené par la pluie 🌈' : ''}, +${g} 🪙 (${s.shellN}/20 aujourd'hui)`, shellT: i }); }
        // ---------------------------------------------------------------- 🎉 fête chez soi (15 min, annoncée en ville)
        case 'party': { const i = s.house; if (i === undefined || i === null || (s.hl || 0) < 1) return this.villeTo(ws, p, { who: '🎉 Fête', text: 'Il te faut au moins un logement construit pour faire la fête chez toi !' });
          const P0 = v.party; if (P0 && P0.end > now) return this.villeTo(ws, p, { who: '🎉 Fête', text: P0.owner === p.id ? 'Ta fête bat déjà son plein !' : `Il y a déjà une fête chez ${(this.profiles[P0.owner] || {}).name || '?'} : vas-y !` });
          if (!this.vIn(a.id)) return this.villeTo(ws, p, { who: '🎉 Fête', text: 'Entre dans la ville pour lancer ta fête : il faut être là pour accueillir tes invités !' });
          if (now - (s.partyT || 0) < 3600e3) return this.villeTo(ws, p, { who: '🎉 Fête', text: `Tes voisins se reposent… Prochaine fête possible dans ${Math.ceil((3600e3 - (now - s.partyT)) / 60e3)} min.` });
          s.partyT = now; v.party = { i, owner: p.id, end: now + 15 * 60e3, guests: [] }; const h = HOUSES[i]; this.vGoal(p, 'party');
          this.villeNews(`🎉 Fête chez ${p.name} (${h.addr}) ! Venez danser 💃`); this.villeAnnounce(`🎉 **${p.name}** fait la fête à la maison dans la 🌴 Ville (${h.addr}) pendant 15 min ! Venez danser 💃`);
          this.vBcastTown({ t: 'vparty', i, owner: p.name, end: v.party.end }); this.save(); this.villeBcast();
          { const villa = (s.hl || 0) >= 6; return this.villeTo(ws, p, { who: '🎉 C\'est la fête !', text: `Lumières et musique allumées ! Tous les joueurs en ville sont prévenus. Chaque invité payé te rapporte **+${villa ? 15 : 10} 🪙** (et lui +${villa ? 25 : 15} 🪙)${villa ? ', jusqu\'à 30 invités grâce au parking de ta villa 🅿️' : ', jusqu\'à 20 invités'}. Au plus **100 🪙** pour toi par fête, et chaque invité n'est payé que pour 4 fêtes par jour. Danse avec les touches 1 à 5 !` }); } }
        case 'mPower': { // 🏛️ bureau du maire
          if (!mine || mine.k !== 'maire') return this.villeTo(ws, p, { who: '🏛️ Bureau du maire', text: 'Seul le maire peut utiliser le bureau du maire.' });
          const M = this.mairie(), rank = this.mRank(M), k = String(m.k || ''), cat = String(m.cat || '');
          const pay = (cost, minRank) => { if (rank < minRank) { this.villeTo(ws, p, { who: '🏛️ Pas encore', text: `Il faut être **${M_RANKS[minRank][1]}** (${M_RANKS[minRank][0]} ⭐ d'influence gagnée pendant le mandat). Continue à jouer : services de maire, présence en ville…` }); return false; }
            if (M.inf < cost) { this.villeTo(ws, p, { who: '🏛️ Pas assez d\'influence', text: `Il faut **${cost} ⭐** (tu en as ${M.inf}). Fais des services de maire et passe du temps en ville pour en gagner.` }); return false; } M.inf -= cost; this.cityAdd(p, cost * 4, true); return true; }; /* ce que le maire dépense (en influence, jamais ses pièces) fait aussi grandir la ville */
          if ((cat === 'beach' || cat === 'decor') && (MAYOR_LV[k] || 1) > this.cityLv()) { const it = [...M_BEACH, ...M_DECOR].find(x => x[0] === k); return this.villeTo(ws, p, cityLock(MAYOR_LV[k], it ? `${it[1]} ${it[2]}` : 'Cet équipement')); }
          if (cat === 'beach') { const it = M_BEACH.find(x => x[0] === k); if (!it || M.beach.includes(k)) return this.villeTo(ws, p); const idx = M_BEACH.indexOf(it), lvC = this.cityLv(), pre = M_BEACH.slice(0, idx).filter(x => (MAYOR_LV[x[0]] || 1) <= lvC && !M.beach.includes(x[0])).pop(); /* prérequis : seulement les équipements déjà débloqués par le niveau de la ville (la scène, niveau 3, n'attend pas les jet-skis, niveau 5) */ if (pre) return this.villeTo(ws, p, { who: '🏖️ La plage', text: `Il faut d'abord : ${pre[1]} ${pre[2]}.` });
            if (!pay(it[3], it[4])) return; M.beach.push(k); this.villeNews(`${it[1]} Le maire ${p.name} équipe la plage : ${it[2].toLowerCase()} !`); this.villeAnnounce(`${it[1]} Le maire **${p.name}** a équipé la plage de la 🌴 Ville : **${it[2].toLowerCase()}** !`); }
          else if (cat === 'decor') { const it = M_DECOR.find(x => x[0] === k); if (!it || M.decor.includes(k)) return this.villeTo(ws, p); if (!pay(it[3], it[4])) return; M.decor.push(k); this.villeNews(`${it[1]} Le maire ${p.name} embellit la ville : ${it[2].toLowerCase()} !`); }
          else if (cat === 'decree') { const text = String(m.text || '').replace(/[\u0000-\u001f]/g, ' ').replace(/[@<>]/g, '').trim().slice(0, 140); if (text.length < 3) return this.villeTo(ws, p, { who: '📢 Annonce', text: 'Écris ton annonce (3 caractères minimum).' });
            if (now < (M.decT || 0)) return this.villeTo(ws, p, { who: '📢 Annonce', text: `Prochaine annonce dans ${Math.ceil((M.decT - now) / 60e3)} min.` }); if (!pay(5, 0)) return; M.decT = now + 30 * 60e3;
            this.villeNews(`📢 Le maire ${p.name} : « ${text} »`); this.vBcastTown({ t: 'vdecree', name: p.name, text }); }
          else if (cat === 'prime') { if (now < (M.primeT || 0)) return this.villeTo(ws, p, { who: '💰 Prime de la ville', text: `Prochaine prime dans ${Math.ceil((M.primeT - now) / 60e3)} min.` });
            const ids = [...new Set(this.vTown().map(w => this.att(w).id))].filter(id => this.profiles[id]); if (ids.length < 2) return this.villeTo(ws, p, { who: '💰 Prime de la ville', text: 'Il faut au moins 2 joueurs en ville pour distribuer une prime.' });
            if (!pay(50, 1)) return; M.primeT = now + 6 * 3600e3; for (const id of ids) { const q = this.profiles[id]; q.coins += 15; this.pushProf(q); this.toast(id, `💰 Prime de la ville offerte par le maire ${p.name} : +15 🪙 !`); }
            this.villeNews(`💰 Le maire ${p.name} offre une prime de 15 🪙 à ${ids.length} habitants !`); }
          else if (cat === 'boost') { if (now < (M.boostCd || 0)) return this.villeTo(ws, p, { who: '🏗️ Grand chantier', text: `Prochain grand chantier dans ${Math.ceil((M.boostCd - now) / 60e3)} min.` });
            if (!pay(60, 1)) return; M.boost = now + 30 * 60e3; M.boostCd = now + 6 * 3600e3;
            this.villeNews(`🏗️ Grand chantier lancé par le maire ${p.name} : 30 min où chaque activité compte double pour la ville !`); this.villeAnnounce(`🏗️ Le maire **${p.name}** lance un **grand chantier** dans la 🌴 Ville : pendant **30 min**, services, livraisons, courses et fêtes font grandir la ville **deux fois plus vite** ! → \`/ville\``); this.vBcastTown({ t: 'vev', k: 'boost', end: M.boost }); }
          else if (cat === 'theme') { const it = M_THEMES.find(x => x[0] === k); if (!it) return; if (M.theme && M.theme.k === k && M.theme.end > now) return this.villeTo(ws, p, { who: '🎨 Thème', text: 'Ce thème est déjà en place.' });
            if (!pay(it[3], it[4])) return; M.theme = { k, end: now + 864e5 }; this.villeNews(`${it[1]} Le maire ${p.name} décore la ville : ${it[2].split(' :')[0].toLowerCase()} pendant 24 h !`); this.villeAnnounce(`${it[1]} Le maire **${p.name}** décore la 🌴 Ville : **${it[2]}** pendant 24 h !`); }
          else if (cat === 'event') { const it = M_EVENTS.find(x => x[0] === k); if (!it) return; if (M.ev) return this.villeTo(ws, p, { who: '🎉 Événement', text: 'Un événement est déjà en cours !' });
            if (k === 'concert' && !M.beach.includes('scene')) return this.villeTo(ws, p, { who: '🎤 Concert', text: 'Il faut d\'abord acheter la scène de concert (plage).' });
            if (now < (M.evCd[k] || 0)) return this.villeTo(ws, p, { who: '🎉 Événement', text: `Encore ${Math.ceil((M.evCd[k] - now) / 60e3)} min avant de relancer cet événement.` });
            if (!pay(it[3], it[4])) return; M.ev = { k, end: now + it[5] * 60e3, seen: [] }; if (k === 'concert') { const CS = CONCERT_SPOTS.filter(c => c[3] <= this.cityLv() && !(M.lastConc && c[2] === M.lastConc)); const c = CS[rnd(CS.length)] || CONCERT_SPOTS[0]; M.ev.at = c; M.lastConc = c[2]; } M.evCd[k] = now + M_EV_CD;
            this.villeNews(`${it[1]} ${it[2]} lancé par le maire ${p.name} !`); this.villeAnnounce(`${it[1]} Le maire **${p.name}** lance **${it[2]}**${M.ev.at ? ' ' + M.ev.at[2] : ''} dans la 🌴 Ville pendant ${it[5]} min ! Viens jouer 🎉`); this.vBcastTown({ t: 'vev', k, end: M.ev.end, at: M.ev.at || null }); }
          else if (cat === 'policy') { const tax = +m.tax, sal = +m.sal; if (![0, 5, 10].includes(tax) || ![0, 5, 10].includes(sal)) return; if (now < (M.policyT || 0)) return this.villeTo(ws, p, { who: '⚖️ Budget', text: `Le conseil municipal se réunit dans ${Math.ceil((M.policyT - now) / 60e3)} min.` });
            if (sal > 0 && sal !== M.sal && !pay(M_SAL_COST[sal], 1)) return; M.tax = tax; if (sal !== M.sal) { M.sal = sal; M.salEnd = now + 864e5; } M.policyT = now + M_POLICY_CD;
            this.villeNews(`⚖️ Budget du maire ${p.name} : salaires ${M.sal ? '+' + M.sal + ' %' : 'normaux'}${M.tax ? ` · impôt chantier ${M.tax} %` : ''}.`); }
          else return;
          this.log('info', p.name, `(maire) ${cat} ${k || ''}`); this.save(); this.villeBcast(); return; }
        case 'race': { if (m.k === 'tick') return this.vRaceTick(now); if (this.cityLv() < UNLOCK.circuit) return this.villeTo(ws, p, cityLock(UNLOCK.circuit, 'Le circuit des Alizés')); const q = this.vPos()[a.id], [CX, CZ] = CIRCUIT_OFF;
          if (!q || !q.v || !(Math.abs(q.x - CX + 14) < 22 && Math.abs(q.z - CZ + 142) < 14)) return this.toast(a.id, '🏁 Viens sur la ligne de départ avec un véhicule pour t\'inscrire');
          let R = this._race; if (R && R.st !== 'lobby') return this.toast(a.id, '🏁 Une course est déjà en cours : attends la prochaine');
          if (!R) { R = this._race = { st: 'lobby', at: now + 30000, laps: 3, ids: [], fin: [] }; this.villeNews(`🏁 ${p.name} lance une course au circuit des Alizés : venez !`); }
          if (R.ids.includes(a.id)) return; if (R.ids.length >= 8) return this.toast(a.id, '🏁 La grille est pleine (8 pilotes)');
          R.ids.push(a.id); return this.vRaceSend(); }
        case 'lap': return; // le chrono est mesuré par le serveur (positions), plus par le client
        case 'partyJoin': { const P0 = v.party; const ow = this.profiles[P0 && P0.owner]; const park = !!P0 && !!ow && !!HOUSES[P0.i] && ((ow.vil || {}).hl || 0) >= 6; // villa avec parking des invités : fête plus grande et mieux payée
          if (!P0 || P0.end < now || P0.owner === p.id || P0.guests.includes(p.id) || P0.guests.length >= (park ? 30 : 20)) return; if (+m.i !== P0.i) return;
          { const q = this.vIn(a.id), h = HOUSES[P0.i], ix = 400 + P0.i * 35; if (!q || !(dist(q, h.x, h.z) <= 12 || (Math.abs(q.x - ix) < 17 && Math.abs(q.z - 420) < 17))) return; } /* il faut venir sur place : devant la maison, ou dans l'intérieur de CETTE maison (côté client : x = 400 + i*35, z = 420) */
          const sP = this.vilP(p), dP = parisDay(); if (sP.ptyDay !== dP) { sP.ptyDay = dP; sP.ptyN = 0; } const paid = sP.ptyN < 4; P0.paid = P0.paid || 0; const gg = paid ? (park ? 25 : 15) : 0, go = paid && P0.paid < 100 ? Math.min(park ? 15 : 10, 100 - P0.paid) : 0; /* l'hôte ne touche que si l'invité est payé */ for (const gid of P0.guests) { const gq = this.vIn(gid), hh = HOUSES[P0.i], ix2 = 400 + P0.i * 35; if (gq && (dist(gq, hh.x, hh.z) <= 12 || (Math.abs(gq.x - ix2) < 17 && Math.abs(gq.z - 420) < 17))) this.relAdd(p.id, gid, REL_PTS.guests); } /* 🤝 invités encore à la fête entre eux */ if (this.vIn(P0.owner)) this.relAdd(p.id, P0.owner, REL_PTS.party); /* l'hôte doit être en ville */ P0.guests.push(p.id); if (paid) sP.ptyN++; this.vGoal(p, 'party'); p.coins += gg; this.addXP(p, 3); const o = this.profiles[P0.owner]; if (o) { P0.paid += go; o.coins += go; this.pushProf(o); this.toast(P0.owner, `🎉 ${p.name} arrive à ta fête !${go ? ` +${go} 🪙` : ''}`); } /* fêtes : 4 payées par jour pour un invité, 100 🪙 max pour l'hôte */ this.pushProf(p); this.save();
          return this.villeTo(ws, p, { who: '🎉 Bienvenue à la fête !', text: `${gg ? `+${gg} 🪙 pour être venu${park ? ' (villa avec parking des invités 🅿️)' : ''} !` : 'Tu as déjà été payé pour 4 fêtes aujourd\'hui, mais profite !'} Danse avec les touches 1 à 5 💃` }); }
        // ---------------------------------------------------------------- ⛽ essence
        case 'fuel': { const u = +m.u; if (!(u > 0 && u <= 30) || this.limited(a.id, 'fuel', 1500)) return; s.fuel = Math.max(0, (s.fuel ?? 100) - u); return; }
        case 'refuel': { if (UNLOCK.station > this.cityLv()) return this.villeTo(ws, p, cityLock(UNLOCK.station, 'La station-service')); if (!this.vNear(a.id, SHOPS.station, 9)) return this.villeTo(ws, p, { who: '⛽ Station-service', text: 'Va à la station-service (au nord, derrière la boutique de vêtements).' });
          const miss = 100 - (s.fuel ?? 100), cost = Math.ceil(miss * .2); if (cost <= 0) return this.villeTo(ws, p, { who: '⛽ Station-service', text: 'Ton réservoir est déjà plein !' });
          if (p.coins < cost) return this.villeTo(ws, p, { who: '⛽ Station-service', text: `Le plein coûte ${cost} 🪙.` });
          p.coins -= cost; s.fuel = 100; this.pushProf(p); this.save(); return this.villeTo(ws, p, { who: '⛽ Plein fait', text: `Réservoir plein ! -${cost} 🪙. Bonne route 🚗` }); }
      }
    },

    villeAnnounce(text) { this.chanId(/mini-jeux/i, 0).then(ch => ch && this.discord('POST', `/channels/${ch}/messages`, { content: text, allowed_mentions: { parse: [] } })).catch(() => {}); },
    villeCard(p) {
      const v = this.V(), s = this.vilP(p), E = this.villeEco(), mine = v.jobs[p.id], now = Date.now(); this.standTick(p.id);
      const st = Object.entries(E.stands).find(([, x]) => x.o === p.id), sd = st && STANDS.find(x => x[0] === st[0]);
      const h = s.house !== undefined && s.house !== null ? HOUSES[s.house] : null;
      const job = mine ? `${J[mine.k].e} **${J[mine.k].n}**` : '🧹 Sans emploi (petits boulots au marché)';
      const next = s.jail > now ? `🚔 en cellule encore ${Math.ceil((s.jail - now) / 60e3)} min` : s.n >= MAX_DAY ? '😴 journée terminée' : s.next > now ? `⏳ prochain service dans ${Math.ceil((s.next - now) / 60e3)} min` : '✅ service prêt';
      const C = this.city(), Ln = CITY[C.n - 1], Nx = CITY[C.n], pc = Nx ? Math.min(10, Math.floor((C.pts - Ln[0]) / (Nx[0] - Ln[0]) * 10)) : 10;
      const proj = [`${Ln[1]} **Niveau ${C.n} : ${Ln[2]}**`, Nx ? `${'🟩'.repeat(pc)}${'⬛'.repeat(10 - pc)} ${C.pts}/${Nx[0]} points → niveau ${C.n + 1} : ${Nx[1]} ${Nx[2]}` : '👑 Niveau maximum atteint !'];
      const open = Nx ? ['city', '🏗️', 'la ville'] : null;
      return card(0x3fb6c9, [txt(`## 🌴 ${p.name} en ville`), txt(`${job} · ${next} · ${s.n}/${MAX_DAY} services aujourd'hui\n🪙 **${p.coins}** pièces Discolife (les mêmes partout sur le serveur)`), sep(),
        txt(`🏠 ${h ? `Ta case : **${h.addr}**` : `Pas encore de maison (à partir de ${Math.min(...HOUSES.map(x => housePrice(HOUSES.indexOf(x))))} 🪙)`}\n${sd ? `${sd[1]} Ton stand **${sd[2]}** (niv. ${st[1].lvl}) : **${Math.floor(st[1].bank)} 🪙** dans la caisse` : '🥟 Pas de stand (3000 🪙, rapporte quand tu es en ville)'}\n🛵 ${(s.veh || []).map(k => VEH.find(x => x[0] === k)[1]).join(' ') || 'pas de véhicule'}${p.car ? ' 🚗' : ''}`),
        ...(sd ? [row(btn(`Encaisser ${Math.floor(st[1].bank)} 🪙`, 'vil:collect', 3, '💰', st[1].bank < 1))] : []), sep(),
        txt(`### 🏗️ La ville grandit\n${proj.join('\n')}`), ...(open ? [txt('Donner pour faire grandir la ville :'), row(...[10, 50, 100, 500].map(n => btn(`${n} 🪙`, `vil:d-city-${n}`, 1, '🎁')))] : []),
        txt('-# Joue en ville depuis l\'Activité Discolife → onglet 🌴 ville (monde 3D)')]);
    },
    villeSection(p) { // section « 🌴 En ville » ajoutée au /profil (pas de commande en plus)
      const v = this.V(), s = this.vilP(p), E = this.villeEco(), mine = v.jobs[p.id]; this.standTick(p.id);
      const st = Object.entries(E.stands).find(([, x]) => x.o === p.id), sd = st && STANDS.find(x => x[0] === st[0]);
      const h = s.house !== undefined && s.house !== null ? HOUSES[s.house] : null; const w = s.wear || {}; const HL = h ? levelOf(s.house, s.hl || 0) : HLEVELS[0];
      const tenue = Object.entries(w).map(([sl, i]) => (WEAR[sl] || [])[i]).filter(Boolean).map(x => x[0].toLowerCase()).join(', ');
      const C = this.city(), Nx = CITY[C.n], open = Nx ? ['city', CITY[C.n - 1][1], `Niveau ${C.n} : ${CITY[C.n - 1][2]}`, Nx[0]] : null, P = { got: C.pts };
      const A = s.asp || { pts: {} }, ak = A.k && ASPK[A.k] ? A.k : null, ap = ak ? (A.pts || {})[ak] || 0 : 0, at = aspTier(ap), G = s.g && s.g.day === parisDay() ? s.g : null, gd = G ? G.l.filter(x => x[1] >= (GOALK[x[0]] || [0, 0, 0, 0, 1])[4]).length : 0; /* 🎯 aspiration et envies du jour (lecture seule : pas de tirage ici) */
      const aspL = (ak ? `\n${ASPK[ak][1]} Aspiration **${ASPK[ak][2]}** : palier ${at}/4${at ? ` (« ${ASPK[ak][3][at - 1]} »)` : ''} · ${ap}${at < 4 ? `/${ASP_TIERS[at]}` : ''} points` : '\n🎯 Pas encore d\'aspiration (à choisir en ville ou dans le tableau de bord)') + (G ? ` · envies du jour ${gd}/3` : '') + `\n📣 Notoriété sur le fil de l'île : **${s.fame || 0}**` + (() => { const RV = this.relView(p.id), bf = RV.l[0]; return `\n🤝 Amis : **${RV.n}**${bf && bf.st >= 1 ? ` · ${REL_STEPS[bf.st - 1][1]} ${bf.st >= 4 ? 'meilleur ami' : 'lien le plus fort'} : **${bf.n}** (${REL_STEPS[bf.st - 1][2]}, ${bf.pts} pts)` : ''}`; })();
      const parts = [sep(), txt(`### 🌴 En ville
${mine ? `${J[mine.k].e} ${J[mine.k].n}` : '🧹 Sans emploi'}${h ? ` · ${HL[1]} ${HL[2].toLowerCase()} au ${h.addr}` : ''}${sd ? ` · ${sd[1]} stand ${sd[2]} (niv. ${st[1].lvl}, caisse ${Math.floor(st[1].bank)} 🪙)` : ''}${(s.veh || []).length ? ' · ' + s.veh.map(k => VEH.find(x => x[0] === k)[1]).join('') : ''}${tenue ? `
👕 ${tenue}` : ''}${open ? `
🏗️ Ville ${open[1]} ${open[2]} (${P.got}/${open[3]} points pour le niveau suivant)` : '\n👑 La ville est au niveau maximum !'}${aspL}`)];
      const btns = []; if (sd) btns.push(btn('Encaisser ma caisse de stand', 'vil:collect', 3, '💰')); if (open) btns.push(...[50, 100, 500].map(n => btn(`Donner ${n} 🪙`, `vil:d-${open[0]}-${n}`, 1, open[1])));
      if (btns.length) parts.push(row(...btns.slice(0, 5))); return parts;
    },
    async villeButton(k, to, me, follow) {
      if (k !== 'vil') return false; const s = this.vilP(me), E = this.villeEco();
      if (to === 'collect') { this.standTick(me.id); const st = Object.values(E.stands).find(x => x.o === me.id); const g = st ? Math.floor(st.bank) : 0; if (g) { st.bank -= g; me.coins += g; this.vGoal(me, 'collect'); this.pushProf(me); this.save(); } await follow({ content: g ? `💰 Caisse encaissée : **+${g} 🪙** !` : 'La caisse est vide.', flags: 64 }); return true; }
      const mm = /^d-(\w+)-(\d+)$/.exec(to || ''); if (mm) { const n = +mm[2]; if (![10, 50, 100, 500].includes(n)) return true; // 🏗️ don pour faire grandir la ville
        if (me.coins < n) { await follow({ content: `Il te faut ${n} 🪙.`, flags: 64 }); return true; }
        const r = this.cityDonate(me, n); if (r.err) { await follow({ content: r.err, flags: 64 }); return true; } this.pushProf(me); this.save(); this.villeBcast(); const C = this.city(), Nx = CITY[C.n];
        await follow({ content: `🎁 Merci ! **${r.n} 🪙** = **+${r.pts} points** pour la ville (niveau ${C.n}${Nx ? ` · ${C.pts}/${Nx[0]} points pour le niveau ${C.n + 1}` : ''}).`, flags: 64 }); return true; }
      return true;
    },
    villeHeist(ws, p, o) {
      const v = this.V(), s = this.vilP(p), now = Date.now();
      if (o !== 0 && o !== 1) return this.villeTo(ws, p, { who: '🦹 Ton plan', text: 'Tu rentres chez toi. Une autre fois peut-être.' });
      if (now < s.next || s.n >= MAX_DAY) return this.villeTo(ws, p);
      const bank = o === 1, cops = Object.keys(v.duty).filter(id => id !== p.id && this.profiles[id] && this.vIn(id)); /* seuls les policiers de garde présents en ville comptent */
      const chance = Math.max(.1, (bank ? .5 : .75) - .12 * cops.length);
      s.n++; s.next = now + SHIFT; const mine = v.jobs[p.id]; if (mine) mine.w = now;
      const where = bank ? 'la banque' : 'l\'épicerie';
      for (const id of cops) this.toast(id, `🚨 Alarme à ${where} ! Un casseur est en action…`);
      if (Math.random() < chance) {
        const gain = this.villePay(p, bank ? 100 + rnd(81) : 40 + rnd(31)); p.coins += gain; this.addXP(p, 4); this.vGoal(p, 'heist'); this.vGoal(p, 'serve2');
        this.villeNews(`🚨 Coup réussi à ${where} ! Le casseur court toujours…`);
        this.pushProf(p); this.save(); this.villeBcast();
        return this.villeTo(ws, p, { who: '💰 Coup réussi', text: `Tu files par la ruelle avec **${gain} 🪙**. Personne ne t'a vu… cette fois.` });
      }
      const fine = Math.min(p.coins, bank ? 80 : 40); p.coins -= fine;
      if (cops.length) {
        s.jail = now + JAIL; const cop = this.profiles[pickA(cops)]; const prime = fine + 20; cop.coins += prime; this.addXP(cop, 8); this.pushProf(cop);
        this.toast(cop.id, `👮 Tu as arrêté ${p.name} devant ${where} ! Prime : +${prime} 🪙`);
        this.villeNews(`👮 ${cop.name} arrête ${p.name} devant ${where} !`); this.log('info', 'La ville', `👮 ${cop.name} arrête ${p.name} devant ${where} !`);
        this.pushProf(p); this.save(); this.villeBcast();
        return this.villeTo(ws, p, { who: '🚔 Arrêté !', text: `${cop.name} t'attendait au coin de la rue. Amende : ${fine} 🪙 et **1 h de cellule** (pas de service pendant ce temps).` });
      }
      this.villeNews(`🚨 Alarme à ${where} : le casseur s'enfuit les mains vides !`);
      this.pushProf(p); this.save(); this.villeBcast();
      return this.villeTo(ws, p, { who: '🚨 Alarme !', text: `L'alarme hurle, tu t'enfuis les mains vides${fine ? ` en perdant ${fine} 🪙 dans ta course` : ''}.` });
    },

    villeTalk(ws, p, n, o) {
      if (!PNJ[n]) return; const s = this.vilP(p), now = Date.now(), who = PNJ[n];
      const answering = o !== undefined && o !== null && s.talkQ && s.talkQ.n === n;
      if (!answering) {
        { const d = parisDay(); if (s.talkD !== d) { s.talkD = d; s.talkN = 0; } if (s.talkN >= 12 && now - (s.talk[n] || 0) >= TALK_CD) return this.villeTo(ws, p, { who, text: 'On a déjà bien discuté aujourd\'hui ! Reviens me voir demain 😊' }); }
        if (now - (s.talk[n] || 0) < TALK_CD) return this.villeTo(ws, p, { who, text: pickA(['On s\'est déjà parlé tout à l\'heure, repasse plus tard !', 'Ah, re ! Je n\'ai rien de neuf pour l\'instant.', 'Toujours là ? Va travailler un peu 😄']) });
        if (n === 'jorel') { s.talkQ = { n }; return this.villeTo(ws, p, { who, text: 'Eh, toi. 20 🪙. Maintenant.', opts: ['Donner 20 🪙', 'Refuser'] }); }
        if (n === 'colette') { const i = rnd(PROVERBES.length); s.talkQ = { n, i }; return this.villeTo(ws, p, { who, text: `Viens là, mon enfant. Tu connais celui-là ?\n« ${PROVERBES[i][0]} »`, opts: ['Non, ça veut dire quoi ?', 'Oui Mamie !'] }); }
        if (n === 'max') { const i = rnd(DEVINETTES.length); s.talkQ = { n, i }; return this.villeTo(ws, p, { who, text: `Devinette ! ${DEVINETTES[i][0]} Qui suis-je ?`, opts: DEVINETTES[i][1] }); }
        if (n === 'odette') { s.talkQ = { n, good: rnd(2) }; return this.villeTo(ws, p, { who, text: 'Tu n\'aurais pas vu Ti-Mine, mon chat ? Il a encore disparu…', opts: this.cityLv() >= 3 ? ['Chercher dans le parc', 'Chercher près du port'] : ['Chercher près du marché', 'Chercher près du ponton'] }); }
        return;
      }
      const q = s.talkQ; delete s.talkQ; s.talk[n] = now; s.talkN = (s.talkN || 0) + 1; o = +o; let text = ''; this.vTuto(p, 'talk'); this.vNdAdd(p, 0, 0, 8); /* 🎉 discuter remonte le moral */ this.vGoal(p, 'talk3'); if (n !== 'jorel') this.vGoal(p, n);
      if (n === 'jorel') {
        if (o !== 0) text = '« Pas deux fois, lui. » Jorel hausse les épaules et s\'en va.';
        else if (p.coins < 20) text = 'T\'as même pas 20 🪙 ? Laisse tomber…';
        else { p.coins -= 20; s.jorel = (s.jorel || 0) + 1; this.vGoal(p, 'jorel');
          if (s.jorel >= 3 || Math.random() < .35) { const g = s.jorel >= 3 ? 100 : 50; s.jorel = 0; p.coins += g; text = `Jorel revient un peu plus tard : « T'es réglo, toi. » Il te glisse **${g} 🪙**.`; }
          else text = 'Jorel prend la pièce et part sans un mot… Il s\'en souviendra peut-être.'; }
      } else if (n === 'colette') {
        const pr = PROVERBES[q.i]; p.coins += 5; this.addXP(p, 5);
        text = `${o === 0 ? 'Ça veut dire' : 'C\'est bien ! Ça veut dire'} : « ${pr[1]} »\nMamie te glisse un sucre d'orge. +5 🪙\n${WX[this.wxK()][0]} Mamie regarde le ciel : ${WX_SAY[this.wxK()]}`; const TP = this.vFeedTop(); if (TP) text += `\n📢 Et tu sais la dernière ? ${TP.by ? `${(this.profiles[TP.by] || {}).name || '?'} raconte` : 'On raconte'} : « ${TP.e} ${TP.txt} » (c'est le post à la une)`; /* Mamie Colette lit le post à la une */
      } else if (n === 'max') {
        const d = DEVINETTES[q.i]; if (o === d[2]) { p.coins += 25; this.addXP(p, 5); text = `Bravo ! C'était **${d[1][d[2]]}**. Tonton Max te tape dans la main. +25 🪙`; }
        else text = `Raté ! C'était **${d[1][d[2]]}**. « Reviens tout à l'heure, j'en ai d'autres ! »`;
      } else if (n === 'odette') {
        if (o === q.good) { p.coins += 30; this.addXP(p, 5); text = `Ti-Mine était là, roulé en boule ! Odette te serre dans ses bras. +30 🪙`; }
        else { p.coins += 5; text = `Pas de chat ici… (il était ${q.good ? 'près du port' : 'dans le parc'}). Odette sourit : « Merci d'avoir cherché. » +5 🪙`; }
      }
      this.pushProf(p); this.save(); return this.villeTo(ws, p, { who, text });
    },
  });
}
