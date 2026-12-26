// Discolife — 🌴 la Ville (décembre 2026, idée tirée de VXB City) :
// un nouveau salon « ville » où chaque membre choisit un métier (places limitées), fait des services de 30 min
// avec un petit choix à faire, croise des PNJ qui parlent (Jorel, Mamie Colette, Tonton Max, Odette)
// et joue un rôle face aux autres : le maire met un métier à l'honneur, les policiers de garde arrêtent les casseurs.
// Pièces Discolife uniquement (aucun vrai argent). Messages : { t: 'mg', g: 'ville', a, ... } → réponse { t: 'ville', s, dlg }.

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
    ['Une voiture roule bien trop vite devant l\'école.', ['L\'arrêter', 'Noter la plaque'], 0, 'Le chauffard est arrêté, les parents te remercient.', 'Il file… tu enverras l\'amende.'],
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
    ['Un conteneur arrive en avance au port.', ['Décharger direct', 'Attendre l\'équipe'], 1, 'À plusieurs, c\'est fait sans casse.', 'Ouf, ton dos s\'en souviendra.'],
    ['Colis urgent à livrer au Morne.', ['Prendre le raccourci', 'Prendre la grande route'], -1, 'Livré en avance !', 'Bouchons… livré quand même.'],
    ['Un carton est marqué « FRAGILE ».', ['Le porter à deux mains', 'Le jeter dans le camion'], 0, 'Rien de cassé, bravo.', 'On a entendu un « crac »…'],
  ],
  serveur: [
    ['Une table commande 6 ti-punchs et 2 jus.', ['Tout noter', 'Retenir de tête'], 0, 'Commande parfaite, gros pourboire !', 'Tu as oublié un jus…'],
    ['Un client trouve son plat froid.', ['Le réchauffer avec le sourire', 'Dire que c\'est la mode'], 0, 'Il te laisse un pourboire.', 'Il ne reviendra peut-être pas.'],
    ['Soirée zouk : la piste est pleine.', ['Passer avec un plateau', 'Attendre la fin du morceau'], 1, 'Pas une goutte renversée !', 'Oups, un verre est tombé.'],
  ],
  vendeur: [
    ['Un client hésite entre une citadine et un SUV.', ['Lui demander ses besoins', 'Pousser le plus cher'], 0, 'Il repart avec la voiture parfaite pour lui.', 'Il hésite encore…'],
    ['Essai routier demandé.', ['L\'accompagner', 'Lui donner les clés seul'], 0, 'Il signe en rentrant !', 'Il revient… avec un rétro en moins.'],
    ['La vitrine est poussiéreuse.', ['Tout faire briller', 'Ça ira comme ça'], 0, 'Les passants s\'arrêtent pour regarder.', 'Personne ne s\'arrête.'],
  ],
  odd: [
    ['Un voisin cherche quelqu\'un pour laver sa voiture.', ['Accepter', 'Proposer de tondre plutôt'], -1, 'Il te paie et t\'offre un jus.', 'Il te paie quand même.'],
    ['On distribue des prospectus au marché.', ['En donner à tout le monde', 'Les poser sur un banc'], 0, 'Tout est distribué.', 'Le vent en a emporté la moitié…'],
    ['Mamie Colette a besoin d\'aide pour ses courses.', ['Porter ses sacs', 'Lui appeler un taxi'], 0, 'Elle te glisse une pièce et un sourire.', 'Elle te remercie quand même.'],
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

export function installVille(House) {
  const origMsg = House.prototype.mgMsg, origSync = House.prototype.mgSync;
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
      const v = this.world.ville = this.world.ville || { jobs: {}, bonus: null, duty: {}, news: [] };
      const now = Date.now(); let changed = false;
      for (const [id, j] of Object.entries(v.jobs)) {
        const gone = !this.profiles[id] || !J[j.k] || now - (j.w || j.t) > IDLE || (j.k === 'maire' && now - j.t > MANDAT);
        if (gone) { if (j.k === 'maire' && this.profiles[id]) this.villeNews(`🏛️ Fin du mandat de ${this.profiles[id].name} : le fauteuil de maire est libre !`); delete v.jobs[id]; changed = true; }
      }
      for (const [id, u] of Object.entries(v.duty)) if (u < now) { delete v.duty[id]; changed = true; }
      if (changed) this.save();
      return v;
    },
    villeNews(text) { const v = this.world.ville; v.news.unshift([Date.now(), text]); v.news = v.news.slice(0, 6); },
    vilP(p) { const s = p.vil = p.vil || { next: 0, day: '', n: 0, jail: 0, talk: {}, jorel: 0 }; const d = parisDay(); if (s.day !== d) { s.day = d; s.n = 0; } s.talk = s.talk || {}; return s; },
    villeView(p) {
      const v = this.V(), s = this.vilP(p), now = Date.now(), mine = v.jobs[p.id], day = parisDay();
      const jobs = JOBS.map(([k, e, n, places, pay]) => {
        const ids = Object.keys(v.jobs).filter(id => v.jobs[id].k === k);
        return { k, e, n, places, pay, names: ids.map(id => this.profiles[id].name) };
      });
      const bonus = v.bonus && v.bonus.day === day ? v.bonus.k : null;
      return { jobs, bonus, police: Object.keys(v.duty).length, news: v.news.slice(0, 5),
        me: { job: mine ? mine.k : null, next: s.next, n: s.n, max: MAX_DAY, jail: s.jail > now ? s.jail : 0, sc: !!s.sc, canBonus: !!mine && mine.k === 'maire' && !bonus } };
    },
    villeBcast() { for (const ws of this.sockets()) { const id = this.att(ws).id; if (id && this.profiles[id]) this.send(ws, { t: 'ville', s: this.villeView(this.profiles[id]) }); } },
    villeTo(ws, p, dlg) { this.send(ws, { t: 'ville', s: this.villeView(p), ...(dlg ? { dlg } : {}) }); },
    villePay(p, base) { const v = this.V(), mine = v.jobs[p.id], day = parisDay(); const k = mine ? mine.k : null;
      return Math.round(base * (k && v.bonus && v.bonus.day === day && v.bonus.k === k ? 1.5 : 1)); },

    async villeMsg(ws, a, p, m) {
      if (this.limited(a.id, 'vil', 400)) return;
      const v = this.V(), s = this.vilP(p), now = Date.now(), mine = v.jobs[p.id];
      switch (m.a) {
        case 'sync': return this.villeTo(ws, p);
        case 'take': {
          const k = String(m.job || ''); const d = J[k]; if (!d) return;
          if (mine && mine.k === k) return this.villeTo(ws, p);
          if (s.jail > now) return this.villeTo(ws, p, { who: '👮 Police', text: 'Tu es en cellule pour l\'instant. Attends ta sortie avant de changer de métier.' });
          const taken = Object.values(v.jobs).filter(j => j.k === k).length; if (taken >= d.places) return this.villeTo(ws, p, { who: '📋 Mairie', text: `Plus de place comme ${d.n} pour l'instant (${d.places}/${d.places}). Une place se libère si quelqu'un démissionne ou ne travaille pas pendant 3 jours.` });
          v.jobs[p.id] = { k, t: now, w: now }; delete s.sc;
          this.villeNews(`${d.e} ${p.name} devient ${d.n.toLowerCase()}${k === 'maire' ? ' de la ville (mandat de 3 jours)' : ''} !`);
          this.log('info', p.name, `devient ${d.e} ${d.n} en ville`);
          this.save(); this.villeBcast(); return;
        }
        case 'quit': { if (!mine) return; const d = J[mine.k]; delete v.jobs[p.id]; delete v.duty[p.id]; delete s.sc; this.villeNews(`${d.e} ${p.name} quitte son poste de ${d.n.toLowerCase()}.`); this.save(); this.villeBcast(); return; }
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
          if (k === 'casseur') { s.sc = { k: 'casseur' }; this.save(); return this.villeTo(ws, p, { who: '🦹 Ton plan', text: `Ce soir, tu tentes un coup ? ${Object.keys(v.duty).length ? `👮 ${Object.keys(v.duty).length} policier(s) de garde en ville…` : 'Aucun policier de garde pour l\'instant.'}`, opts: ['🛒 L\'épicerie (facile, petit butin)', '🏦 La banque (risqué, gros butin)', '🙅 Laisser tomber'] }); }
          const i = rnd(SC[k].length); s.sc = { k, i }; this.save();
          const d = J[k]; return this.villeTo(ws, p, { who: d ? `${d.e} Service de ${d.n.toLowerCase()}` : '🧹 Petit boulot', text: SC[k][i][0], opts: SC[k][i][1] });
        }
        case 'ans': {
          const sc = s.sc; if (!sc) return this.villeTo(ws, p); const o = +m.o; delete s.sc;
          if (sc.k === 'casseur') return this.villeHeist(ws, p, o);
          if (now < s.next || s.n >= MAX_DAY) return this.villeTo(ws, p);
          const row = SC[sc.k] && SC[sc.k][sc.i]; if (!row || !(o === 0 || o === 1)) return this.villeTo(ws, p);
          const good = row[2] === -1 ? Math.random() < .5 : row[2] === o;
          const base = sc.k === 'odd' ? ODD_PAY : J[sc.k].pay; let gain = this.villePay(p, Math.round(base * (good ? 1.3 : .8)));
          let tip = ''; if (sc.k === 'serveur' && good) { const t = 5 + rnd(16); gain += t; tip = ` (dont ${t} 🪙 de pourboire)`; }
          p.coins += gain; this.addXP(p, good ? 6 : 3); s.n++; s.next = now + SHIFT; if (mine) mine.w = now;
          if (sc.k === 'policier') v.duty[p.id] = now + DUTY;
          this.played && this.played('ville'); this.pushProf(p); this.save();
          const extra = sc.k === 'policier' ? '\n👮 Tu es **de garde** pendant 1 h : si un casseur tente un coup, tu peux l\'arrêter.' : '';
          this.villeTo(ws, p, { who: good ? '✅ Bien joué' : '👌 Service fait', text: `${good ? row[3] : row[4]}\n+${gain} 🪙${tip} · service ${s.n}/${MAX_DAY}${extra}` });
          if (sc.k === 'policier') this.villeBcast(); return;
        }
        case 'talk': return this.villeTalk(ws, p, String(m.n || ''), m.o);
      }
    },

    villeHeist(ws, p, o) {
      const v = this.V(), s = this.vilP(p), now = Date.now();
      if (o !== 0 && o !== 1) return this.villeTo(ws, p, { who: '🦹 Ton plan', text: 'Tu rentres chez toi. Une autre fois peut-être.' });
      if (now < s.next || s.n >= MAX_DAY) return this.villeTo(ws, p);
      const bank = o === 1, cops = Object.keys(v.duty).filter(id => id !== p.id);
      const chance = Math.max(.1, (bank ? .5 : .75) - .12 * cops.length);
      s.n++; s.next = now + SHIFT; const mine = v.jobs[p.id]; if (mine) mine.w = now;
      const where = bank ? 'la banque' : 'l\'épicerie';
      for (const id of cops) this.toast(id, `🚨 Alarme à ${where} ! Un casseur est en action…`);
      if (Math.random() < chance) {
        const gain = this.villePay(p, bank ? 100 + rnd(81) : 40 + rnd(31)); p.coins += gain; this.addXP(p, 4);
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
        if (now - (s.talk[n] || 0) < TALK_CD) return this.villeTo(ws, p, { who, text: pickA(['On s\'est déjà parlé tout à l\'heure, repasse plus tard !', 'Ah, re ! Je n\'ai rien de neuf pour l\'instant.', 'Toujours là ? Va travailler un peu 😄']) });
        if (n === 'jorel') { s.talkQ = { n }; return this.villeTo(ws, p, { who, text: 'Eh, toi. 20 🪙. Maintenant.', opts: ['Donner 20 🪙', 'Refuser'] }); }
        if (n === 'colette') { const i = rnd(PROVERBES.length); s.talkQ = { n, i }; return this.villeTo(ws, p, { who, text: `Viens là, mon enfant. Tu connais celui-là ?\n« ${PROVERBES[i][0]} »`, opts: ['Non, ça veut dire quoi ?', 'Oui Mamie !'] }); }
        if (n === 'max') { const i = rnd(DEVINETTES.length); s.talkQ = { n, i }; return this.villeTo(ws, p, { who, text: `Devinette ! ${DEVINETTES[i][0]} Qui suis-je ?`, opts: DEVINETTES[i][1] }); }
        if (n === 'odette') { s.talkQ = { n, good: rnd(2) }; return this.villeTo(ws, p, { who, text: 'Tu n\'aurais pas vu Ti-Mine, mon chat ? Il a encore disparu…', opts: ['Chercher dans le parc', 'Chercher près du port'] }); }
        return;
      }
      const q = s.talkQ; delete s.talkQ; s.talk[n] = now; o = +o; let text = '';
      if (n === 'jorel') {
        if (o !== 0) text = '« Pas deux fois, lui. » Jorel hausse les épaules et s\'en va.';
        else if (p.coins < 20) text = 'T\'as même pas 20 🪙 ? Laisse tomber…';
        else { p.coins -= 20; s.jorel = (s.jorel || 0) + 1;
          if (s.jorel >= 3 || Math.random() < .35) { const g = s.jorel >= 3 ? 100 : 50; s.jorel = 0; p.coins += g; text = `Jorel revient un peu plus tard : « T'es réglo, toi. » Il te glisse **${g} 🪙**.`; }
          else text = 'Jorel prend la pièce et part sans un mot… Il s\'en souviendra peut-être.'; }
      } else if (n === 'colette') {
        const pr = PROVERBES[q.i]; p.coins += 5; this.addXP(p, 5);
        text = `${o === 0 ? 'Ça veut dire' : 'C\'est bien ! Ça veut dire'} : « ${pr[1]} »\nMamie te glisse un sucre d'orge. +5 🪙`;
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
