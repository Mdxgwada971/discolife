// « Discord vivant » : le serveur bouge tout seul, comme Discolife.
// Salons stats en direct, vocaux à la demande, question du jour, quiz express, coffres surprise, anniversaires,
// comptage collectif, duels à mise, mot mystère, membre de la semaine, starboard automatique, journal du matin, bannière.
import { FURN } from './social.js';
import { QOTD2, QUIZ2, WORDS2, QUIZ_2026, QUIZ_EASY, QUIZ_CARS, QUIZ_VALO, QUIZ_CULTURE, QUIZ_2026B, QUIZ_SPORT, QUIZ_MUSIQUE, QUIZ_CINE, QUIZ_JV, QUIZ_GEO, QUIZ_ANTILLES, QUIZ_CARS2, QUIZ_EASY2, QUIZ_2026C, QUIZ_NOEL, QUIZ_VALO2, QUIZ_ANTILLES2, QUIZ_CARS3, QUIZ_SPORT2, QUIZ_OSE, QUIZ_NOEL2, QUIZ_LOGIQUE, QUIZ_ENIGMES, QUIZ_VRAIFAUX, QUIZ_EMOJI } from './banks.js';

const QOTD = [
  'Pire jeu auquel tu as joué de ta vie ?', 'Si tu pouvais vivre dans un jeu vidéo, lequel ?', 'Ton plat préféré de tous les temps ?', 'La série que tu conseillerais à tout le monde ?',
  'Ton pire fail en public ?', 'Super-pouvoir de rêve ?', 'La voiture de tes rêves ?', 'Le son que tu écoutes en boucle en ce moment ?',
  'Pizza ananas : oui ou non ? Défends ta position.', 'Ton meilleur souvenir de vacances ?', 'Le jeu qui t\'a le plus marqué enfant ?', 'Si tu gagnais 1 million demain, première dépense ?',
  'Ton film culte ?', 'Matin ou soir ?', 'Le pire cadeau que tu as reçu ?', 'Une compétence que tu aimerais apprendre ?',
  'Ton emoji le plus utilisé ?', 'Chat ou chien ?', 'Le meilleur personnage de jeu vidéo ?', 'Ta destination de voyage de rêve ?',
  'Le dernier truc qui t\'a fait rire aux larmes ?', 'Ton snack de session gaming ?', 'PC, console ou mobile ?', 'Le métier que tu voulais faire petit ?',
  'Ta plus grosse rage quit ?', 'Un talent caché ?', 'Le meilleur album de tous les temps ?', 'Tu préfères : jamais plus de musique ou jamais plus de films ?',
  'La pire mode que tu as suivie ?', 'Ton spot préféré dans ta ville ?', 'Le meilleur anime / dessin animé ?', 'Quel jeu on devrait tous lancer ce week-end ?',
  'Ton pire boss de jeu vidéo ?', 'Le meilleur fast-food ?', 'Si tu étais un objet de la maison Discolife, lequel ?', 'Ta citation préférée ?',
  'Le pays où tu aimerais vivre ?', 'Ton record perso dont tu es fier ?', 'Le dernier achat inutile que tu as fait ?', 'Une appli que tu ne peux pas lâcher ?',
];
const QUIZ = [
  ['Combien de joueurs dans une équipe de foot sur le terrain ?', ['11', 'onze']], ['Quelle est la capitale de l\'Australie ?', ['canberra']],
  ['Quel plombier moustachu porte une casquette rouge ?', ['mario']], ['Combien de côtés a un hexagone ?', ['6', 'six']],
  ['Quelle planète est surnommée la planète rouge ?', ['mars']], ['Dans Minecraft, quel monstre vert explose ?', ['creeper', 'un creeper']],
  ['Quel est le plus grand océan du monde ?', ['pacifique', 'l\'ocean pacifique', 'ocean pacifique']], ['En quelle année l\'homme a marché sur la Lune ?', ['1969']],
  ['Quel pays a gagné la Coupe du monde de foot 2018 ?', ['france', 'la france']], ['Combien font 12 × 12 ?', ['144']],
  ['Quel est le métal le plus précieux : or ou argent ?', ['or', 'l\'or']], ['Quel animal est le plus rapide sur terre ?', ['guepard', 'le guepard']],
  ['Dans quel jeu construit-on avec des blocs et affronte-t-on l\'Ender Dragon ?', ['minecraft']], ['Quelle est la langue la plus parlée au monde ?', ['anglais', 'mandarin', 'chinois']],
  ['Combien de minutes dans une heure et demie ?', ['90', 'quatre-vingt-dix']], ['Quel hérisson bleu est la mascotte de Sega ?', ['sonic']],
  ['Quelle est la monnaie du Japon ?', ['yen', 'le yen']], ['Qui a peint la Joconde ?', ['leonard de vinci', 'de vinci', 'vinci', 'leonard']],
  ['Quel est le plus long fleuve de France ?', ['loire', 'la loire']], ['Combien de cases sur un échiquier ?', ['64', 'soixante-quatre']],
  ['Dans Fortnite, comment s\'appelle la zone qui rétrécit ?', ['tempete', 'la tempete', 'storm', 'zone']], ['Quel gaz respirons-nous pour vivre ?', ['oxygene', 'l\'oxygene', 'o2']],
  ['Quelle marque fabrique la PlayStation ?', ['sony']], ['Combien de continents sur Terre (réponse classique en France) ?', ['5', 'cinq', '6', 'six', '7', 'sept']],
  ['Quel est le symbole chimique de l\'eau ?', ['h2o']], ['Dans quel pays se trouve la tour de Pise ?', ['italie', 'l\'italie']],
  ['Combien de pattes a une araignée ?', ['8', 'huit']], ['Quelle couleur obtient-on en mélangeant bleu et jaune ?', ['vert', 'le vert']],
  ['Quel est le personnage principal de Zelda (celui qu\'on joue) ?', ['link']], ['Quelle ville est surnommée la Ville Lumière ?', ['paris']],
];
const WORDS = ['banane', 'tornade', 'pingouin', 'galaxie', 'trompette', 'cactus', 'volcan', 'sardine', 'parapluie', 'dinosaure', 'citrouille', 'boussole', 'kangourou', 'moustache', 'baguette', 'chocolat',
  'licorne', 'toboggan', 'crocodile', 'escargot', 'aspirateur', 'girafe', 'brioche', 'fusee', 'chaussette', 'arcenciel', 'piscine', 'trampoline', 'hamster', 'saucisson', 'bonbon', 'pirate', 'robot',
  'raclette', 'tracteur', 'flamant', 'ananas', 'cornichon', 'grenouille', 'papillon', 'manette', 'pastèque', 'camembert', 'karaoke', 'igloo', 'requin', 'sorcier', 'trottinette', 'popcorn', 'koala'];
function uniqQ(list) { const seen = new Set(); return list.filter(q => { const k = String(q[0]).toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, ''); if (seen.has(k)) return false; seen.add(k); return true; }); }
const NOEL_ALL = uniqQ([...QUIZ_NOEL, ...QUIZ_NOEL2]);
const ALL_QOTD = [...new Set([...QOTD, ...QOTD2])], ALL_QUIZ = uniqQ([...QUIZ, ...QUIZ2, ...QUIZ_SPORT, ...QUIZ_MUSIQUE, ...QUIZ_CINE, ...QUIZ_JV, ...QUIZ_GEO, ...QUIZ_ANTILLES, ...QUIZ_CARS2, ...QUIZ_2026C, ...QUIZ_VALO2, ...QUIZ_ANTILLES2, ...QUIZ_CARS3, ...QUIZ_SPORT2, ...QUIZ_LOGIQUE, ...QUIZ_ENIGMES, ...QUIZ_VRAIFAUX, ...QUIZ_EMOJI]), ALL_WORDS = [...new Set([...WORDS, ...WORDS2].map(w => String(w).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '')))];
// 🧠 questions « cerveau » générées à l'infini : calcul mental et anagrammes, 3 niveaux (1 facile, 2 moyen, 3 difficile)
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const LVL = { 1: '🟢 facile', 2: '🟡 moyen', 3: '🔴 difficile' };
const BRAIN = ['logique', 'enigmes', 'vraifaux', 'emoji', 'calcul', 'anagramme', 'cerveau'];
function genCalc(lvl) {
  lvl = lvl || rnd(1, 3); const t = rnd(0, 3); let q, a;
  if (lvl === 1) { if (t === 0) { const x = rnd(11, 49), y = rnd(11, 49); q = `${x} + ${y}`; a = x + y; } else if (t === 1) { const x = rnd(30, 99), y = rnd(11, x - 5); q = `${x} − ${y}`; a = x - y; }
    else if (t === 2) { const x = rnd(2, 10), y = rnd(2, 10); q = `${x} × ${y}`; a = x * y; } else { const y = rnd(2, 9), a0 = rnd(2, 10); q = `${a0 * y} ÷ ${y}`; a = a0; } }
  else if (lvl === 2) { if (t === 0) { const x = rnd(11, 19), y = rnd(3, 9); q = `${x} × ${y}`; a = x * y; } else if (t === 1) { const x = rnd(20, 90), y = rnd(10, 60), z = rnd(5, 40); q = `${x} + ${y} − ${z}`; a = x + y - z; }
    else if (t === 2) { const pc = [10, 25, 50, 20][rnd(0, 3)], n = rnd(2, 12) * 20; return [`🧮 Calcul mental : combien font ${pc} % de ${n} ?`, [String(pc * n / 100)], 2]; } else { const x = rnd(2, 9), y = rnd(2, 9), z = rnd(2, 20); q = `${z} + ${x} × ${y}`; a = z + x * y; } }
  else { if (t === 0) { const x = rnd(12, 25), y = rnd(12, 25); q = `${x} × ${y}`; a = x * y; } else if (t === 1) { const x = rnd(13, 25); q = `${x}²`; a = x * x; }
    else if (t === 2) { const pc = [15, 30, 40, 75][rnd(0, 3)], n = rnd(2, 10) * 20; return [`🧮 Calcul mental : combien font ${pc} % de ${n} ?`, [String(pc * n / 100)], 3]; } else { const x = rnd(6, 15), y = rnd(6, 15), z = rnd(2, 9), w = rnd(2, 9); q = `${x} × ${y} − ${z} × ${w}`; a = x * y - z * w; } }
  return [`🧮 Calcul mental : combien font **${q}** ?`, [String(a)], lvl];
}
function genSuite(lvl) {
  lvl = lvl || rnd(1, 3); let s = [];
  if (lvl === 1) { const a = rnd(1, 20), r = rnd(2, 9); s = [0, 1, 2, 3, 4].map(i => a + i * r); }
  else if (lvl === 2) { if (Math.random() < .5) { const a = rnd(2, 5), r = rnd(2, 3); s = [0, 1, 2, 3, 4].map(i => a * r ** i); } else { const a = rnd(1, 10), d = rnd(1, 4); s = [a]; for (let i = 1; i < 5; i++) s.push(s[i - 1] + d * i); } }
  else { const a = rnd(1, 5), m = rnd(2, 3), k = rnd(1, 3); s = [a]; for (let i = 1; i < 5; i++) s.push(s[i - 1] * m + k); }
  return [`🧠 Suite : ${s.slice(0, 4).join(', ')}, … ?`, [String(s[4])], lvl];
}
function genAnag(lvl) {
  lvl = lvl || rnd(1, 3); const pool = ALL_WORDS.filter(w => lvl === 1 ? w.length <= 6 : lvl === 2 ? w.length >= 6 && w.length <= 8 : w.length >= 8); const list = pool.length ? pool : ALL_WORDS;
  const w = list[rnd(0, list.length - 1)]; let m = w; for (let k = 0; k < 9 && m === w; k++) m = w.split('').sort(() => Math.random() - .5).join('');
  return [`🔀 Anagramme : remets les lettres dans l'ordre → **${m.toUpperCase().split('').join(' ')}**`, [w], lvl];
}
const norm = s => String(s || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’`.-]/g, ' ').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
function lev(a, b) { const m = a.length, n = b.length; if (!m) return n; if (!n) return m; let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; } return prev[n]; }
// « tu chauffes / tu refroidis » : 4 niveaux, + flèche pour les nombres
function heat(guess, answers) {
  const g = norm(guess); let best = { lvl: 0, dir: null };
  for (const a of answers) {
    if (/^\d+$/.test(g) && /^\d+$/.test(a)) { const x = +g, y = +a, rel = Math.abs(x - y) / Math.max(Math.abs(y), 1); const lvl = rel <= 0.05 ? 3 : rel <= 0.2 ? 2 : rel <= 0.5 ? 1 : 0; if (lvl >= best.lvl) best = { lvl, dir: x < y ? 'up' : 'down' }; continue; }
    const r = 1 - lev(g, a) / Math.max(g.length, a.length, 1); const lvl = r >= 0.75 ? 3 : r >= 0.5 ? 2 : r >= 0.3 ? 1 : 0; if (lvl > best.lvl) best = { lvl, dir: null };
  }
  return best;
}
const HEAT = [['🥶', 'froid'], ['🙂', 'tiède'], ['🥵', 'chaud'], ['🔥', 'brûlant']];
function hintFor(ans, level) {
  if (/^\d+$/.test(ans)) { const v = +ans, w = level === 1 ? 0.3 : level === 2 ? 0.1 : 0.03; const lo = Math.floor(v * (1 - w)), hi = Math.ceil(v * (1 + w)); return `C'est un nombre entre **${lo}** et **${hi}**`; }
  const letters = [...ans]; if (level === 1) return `Ça commence par « **${letters[0].toUpperCase()}** » · **${letters.filter(c => c !== ' ').length}** lettres`;
  const keep = level === 2 ? (i => i % 2 === 0) : (i => i < letters.length - 2 || i === letters.length - 1);
  return '`' + letters.map((c, i) => c === ' ' ? ' ' : keep(i) ? c.toUpperCase() : '_').join(' ') + '`';
}
const parisNow = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Paris' }));
const dayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
const rndInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const SITE = 'https://discolife.warren-molongo.workers.dev';
const ROLES_LIST = ['🌱 Nouveau', '🌱 Membre', '🏎️ Pilote', '🎧 DJ', '🗣️ Crieur officiel', '🕹️ Champion arcade', '👑 Légende'];

export function installLive(House) {
  Object.assign(House.prototype, {
    L() { const w = this.world; if (!w.live) w.live = {}; const L = w.live; L.temp = L.temp || {}; L.count = L.count || { n: 0, last: null, record: 0 }; L.starred = L.starred || []; return L; },
    liveProfile(uid) {
      const S = this.srv(), m = S.mem[uid]; if (this.profiles[uid]) return this.profiles[uid];
      return this.ensureProfile({ id: uid, name: (m && m.name) || 'membre', avatar: (m && m.avatar) || null }, true);
    },
    liveStat(uid, k, n = 1) {
      const L = this.L(), d = dayKey(); if (!L.day || L.day.d !== d) { L.yday = L.day || null; L.day = { d, msgs: 0, voice: 0, joins: 0, users: {} }; }
      const u = L.day.users[uid] = L.day.users[uid] || { m: 0, v: 0 }; if (k === 'm') { u.m += n; L.day.msgs += n; } else { u.v += n; L.day.voice += n; }
      const wk = this.weekKeyL(); if (!L.wk || L.wk.k !== wk) { L.lastWk = L.wk || null; L.wk = { k: wk, users: {} }; }
      const x = L.wk.users[uid] = L.wk.users[uid] || { m: 0, v: 0 }; if (k === 'm') x.m += n; else x.v += n;
    },
    weekKeyL() { const d = parisNow(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; },
    async chanId(re, type = 0) { return this.channelByName(re, type); },

    // ---------------------------------------------------------------- création des salons utiles
    async ensureLive() {
      const g = this.env.GUILD_ID, L = this.L(), CONNECT = 1 << 20, VIEW = 1 << 10, SEND = 1 << 11;
      const chs = await this.discord('GET', `/guilds/${g}/channels`); if (!chs) return;
      const find = (re, type) => chs.find(c => c.type === type && re.test(c.name));
      const voiceParent = (find(/garage/i, 2) || find(/g[ée]n[ée]ral/i, 2) || {}).parent_id || null;
      const textParent = (find(/mini-jeux/i, 0) || find(/g[ée]n[ée]ral/i, 0) || {}).parent_id || null;
      if (!L.countCh || !chs.some(c => c.id === L.countCh)) { const ex = find(/comptage/i, 0); const c = ex || await this.discord('POST', `/guilds/${g}/channels`, { name: '🔢・comptage', type: 0, parent_id: textParent || undefined, topic: 'Comptez ensemble : 1, 2, 3… Un nombre par message, pas deux fois de suite la même personne. Record : 0' }); if (c) L.countCh = c.id; }
      if (!L.valoCh || !chs.some(c => c.id === L.valoCh)) { const ex = find(/valorant/i, 0); const c = ex || await this.discord('POST', `/guilds/${g}/channels`, { name: '🎯・valorant', type: 0, parent_id: textParent || undefined, topic: 'Résultats Valorant en direct : chaque victoire ou défaite classée avec les RR · /valo lier Pseudo#TAG' }); if (c) L.valoCh = c.id; }
      if (!L.createVc || !chs.some(c => c.id === L.createVc)) { const ex = find(/cr[ée]er un salon/i, 2); const c = ex || await this.discord('POST', `/guilds/${g}/channels`, { name: '➕ Créer un salon', type: 2, parent_id: voiceParent || undefined }); if (c) L.createVc = c.id; }
      if (!L.statCat || !chs.some(c => c.id === L.statCat)) {
        const cat = await this.discord('POST', `/guilds/${g}/channels`, { name: '📊 EN DIRECT', type: 4, position: 0 }); if (cat) L.statCat = cat.id; L.stat = {};
        for (const k of ['on', 'voice', 'members']) { const c = await this.discord('POST', `/guilds/${g}/channels`, { name: k === 'on' ? '🟢 Discolife : …' : k === 'voice' ? '🔊 En vocal : …' : '👥 Membres : …', type: 2, parent_id: L.statCat, permission_overwrites: [{ id: g, type: 0, deny: String(CONNECT), allow: String(VIEW) }, { id: this.env.CLIENT_ID, type: 1, allow: String(VIEW + CONNECT + (1 << 4)) }] }); if (c) L.stat[k] = c.id; }
        await this.discord('PATCH', `/guilds/${g}/channels`, [{ id: L.statCat, position: 0 }]);
      }
      this.save();
    },

    // ---------------------------------------------------------------- tic régulier (appelé par l'alarme)
    async liveTick() {
      if (!this.env.BOT_TOKEN) return; const L = this.L(), now = Date.now(), d = parisNow(), h = d.getHours() + d.getMinutes() / 60, today = dayKey();
      // temps de vocal
      const S = this.srv(); for (const [u, v] of Object.entries(S.voice)) { if (!v.acc) v.acc = now; const sec = Math.floor((now - v.acc) / 1000); if (sec >= 30) { v.acc = now; if (v.ch !== L.createVc && !(L.stat && Object.values(L.stat).includes(v.ch))) this.liveStat(u, 'v', sec);  } } // le temps de vocal (coffres) est compté une seule fois, dans vocTick
      // temps de jeu (présences Discord)
      for (const [u, pr] of Object.entries(S.pres)) if (pr && pr.since) { const sec = Math.floor((now - pr.since) / 1000); if (sec >= 60) { this.addGameTime(pr.g, u, sec); pr.since = now; } }
      // suivi Valorant (RR)
      if (this.env.HENRIK_KEY && (!L.valoT || now - L.valoT > 3 * 60e3)) { L.valoT = now; try { await this.valoPoll(); } catch (e) { console.log('valo', e); } }
      // planning du jour
      if (!L.sched || L.sched.d !== today) {
        const at = (h0, h1) => { const base = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Paris' })); base.setHours(0, 0, 0, 0); return rndInt(h0 * 60, h1 * 60); };
        L.sched = { d: today, quiz: [at(13, 16), at(19, 22)].sort((a, b) => a - b), drop: [at(11, 14), at(16, 19), at(20, 23)].sort((a, b) => a - b), done: {} };
        L.word = { w: ALL_WORDS[this.bag('w', ALL_WORDS.length)], found: null, d: today };
      }
      try { await this.backupTick(today); } catch (e) { console.log('backupTick', e); }
      try { this.quizMasterAuto(); } catch (e) {}
      if (!L.iconT || now - L.iconT > 6 * 3600e3) { L.iconT = now; try { await this.ensureIcon(); } catch (e) {} }
      const mins = d.getHours() * 60 + d.getMinutes(), done = L.sched.done;
      if (mins >= 9 * 60 && !done.journal) { done.journal = 1; await this.postJournal(); await this.birthdays(); }
      if (mins >= 18 * 60 && !done.qotd) { done.qotd = 1; await this.postQotd(); }
      if (mins >= 20 * 60 && !done.soir) { done.soir = 1; try { await this.eveningPost(); } catch (e) { console.log('soir', e); } }
      for (let i = 0; i < L.sched.quiz.length; i++) if (mins >= L.sched.quiz[i] && !done['q' + i] && this.gwAlive() && !(L.qs && L.qs.on)) { done['q' + i] = 1; await this.postQuiz(); }
      for (let i = 0; i < L.sched.drop.length; i++) if (mins >= L.sched.drop[i] && !done['d' + i]) { done['d' + i] = 1; await this.postDrop(); }
      if (L.quiz && !L.quiz.done && !L.quiz.special && now > L.quiz.until) { L.quiz.done = true; await this.discord('POST', `/channels/${L.quiz.ch}/messages`, { content: `⌛ Personne n'a trouvé ! La réponse était **${L.quiz.show}**.` }); }
      /* quiz spécial / méga quiz resté bloqué (minuteries perdues après un redémarrage) : on le clôt */
      if (L.qs && L.qs.on && now - (L.qs.id || 0) > (L.qs.n || 5) * 135e3 + 60e3) { if (L.quiz) L.quiz.done = true; try { await this.qsEnd(); } catch (e) { console.log('qsEnd', e); } }
      // salons stats (Discord limite les renommages : au plus toutes les 6 min)
      if (L.stat && (!L.statT || now - L.statT > 6 * 60e3)) { L.statT = now; await this.updateStats(); }
      // bannière dynamique (toutes les heures)
      if (!L.banT || now - L.banT > 55 * 60e3) { L.banT = now; await this.updateBanner(); }
      // temporaires vides oubliés
      for (const ch of Object.keys(L.temp)) if (!Object.values(S.voice).some(v => v.ch === ch) && S.ready) { await this.discord('DELETE', `/channels/${ch}`); delete L.temp[ch]; }
      this.save();
    },
    async updateStats() {
      const L = this.L(), S = this.srv(); let members = Object.keys(S.mem).length;
      const g = await this.discord('GET', `/guilds/${this.env.GUILD_ID}?with_counts=true`); if (g && g.approximate_member_count) members = g.approximate_member_count;
      const vals = { on: `🟢 Discolife : ${Object.keys(this.online()).length}`, voice: `🔊 En vocal : ${S.ready ? Object.values(S.voice).filter(v => v.ch !== L.createVc).length : '…'}`, members: `👥 Membres : ${members}` };
      L.statV = L.statV || {}; L.stat = L.stat || {}; let broken = 0;
      for (const [k, name] of Object.entries(vals)) if (L.stat[k] && L.statV[k] !== name) { const ok = await this.discord('PATCH', `/channels/${L.stat[k]}`, { name }); if (ok) L.statV[k] = name; else broken++; }
      if (broken) await this.repairStats();
    },

    // les anciens compteurs refusaient l'accès au bot (connexion interdite à @everyone) : on leur ajoute un droit pour le bot, sinon on les recrée
    async repairStats() {
      const L = this.L(), g = this.env.GUILD_ID, CONNECT = 1 << 20, VIEW = 1 << 10; L.statFix = (L.statFix || 0) + 1; if (L.statFix > 3) return;
      let fixed = true;
      for (const id of Object.values(L.stat || {})) { const ok = await this.discord('PUT', `/channels/${id}/permissions/${this.env.CLIENT_ID}`, { type: 1, allow: String(VIEW + CONNECT + (1 << 4)), deny: '0' }); if (!ok) fixed = false; }
      if (fixed) return;
      if (L.statCat) await this.discord('PUT', `/channels/${L.statCat}/permissions/${this.env.CLIENT_ID}`, { type: 1, allow: String(VIEW + CONNECT + (1 << 4)), deny: '0' });
      for (const id of Object.values(L.stat || {})) await this.discord('DELETE', `/channels/${id}`);
      L.stat = {}; L.statV = {};
      for (const k of ['on', 'voice', 'members']) { const c = await this.discord('POST', `/guilds/${g}/channels`, { name: k === 'on' ? '🟢 Discolife : …' : k === 'voice' ? '🔊 En vocal : …' : '👥 Membres : …', type: 2, parent_id: L.statCat || undefined, permission_overwrites: [{ id: g, type: 0, deny: String(CONNECT), allow: String(VIEW) }, { id: this.env.CLIENT_ID, type: 1, allow: String(VIEW + CONNECT + (1 << 4)) }] }); if (c) L.stat[k] = c.id; }
      L.statT = 0; this.save();
    },

    // ---------------------------------------------------------------- bannière dynamique au thème Discolife
    bannerSlot() {
      const d = parisNow(), h = d.getHours(), mo = d.getMonth(), day = d.getDate();
      if (mo === 11) return 'xmas'; if (mo === 9 && day >= 18) return 'hallo';
      return h >= 8 && h < 18 ? 'day' : h >= 18 && h < 21 ? 'dusk' : 'night';
    },
    async updateBanner() {
      const L = this.L(), slot = this.bannerSlot(); if (L.banSlot === slot && L.banMsg && L.banAnim === 1) return; const url = `${SITE}/banners/${slot}.jpg?v=2`; const shown = ['day', 'dusk', 'night'].includes(slot) ? `${SITE}/gifs/banniere.gif?v=1` : url; L.banAnim = 1;
      const g = await this.discord('GET', `/guilds/${this.env.GUILD_ID}`);
      if (g && g.premium_tier >= 2) { try { const r = await this.env.ASSETS.fetch(new Request(url)); const b = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); await this.discord('PATCH', `/guilds/${this.env.GUILD_ID}`, { banner: 'data:image/jpeg;base64,' + btoa(s) }); } catch (e) { console.log('banner', e); } }
      const ch = await this.chanId(/bienvenue/i, 0); if (!ch) return;
      const titles = { day: '☀️ La Maison · journée', dusk: '🌇 La Maison · soirée', night: '🌙 La Maison · de nuit', xmas: '🎄 La Maison · Noël', hallo: '🎃 La Maison · Halloween' };
      const body = { embeds: [{ color: 0xa66bff, title: titles[slot], description: `En ce moment : **${Object.keys(this.online()).length}** sur Discolife · **${Object.keys(this.srv().voice).length}** en vocal`, image: { url: shown + (shown.includes('?') ? '&' : '?') + 't=' + Date.now().toString(36).slice(-4) }, footer: { text: 'La bannière change selon l\'heure et les fêtes · Discolife' } }],
        components: [{ type: 1, components: [{ type: 2, style: 5, label: 'Entrer dans Discolife', emoji: { name: '🏠' }, url: SITE }] }] };
      if (L.banMsg && L.banCh === ch) { const ok = await this.discord('PATCH', `/channels/${ch}/messages/${L.banMsg}`, body); if (ok) { L.banSlot = slot; return; } }
      const m = await this.discord('POST', `/channels/${ch}/messages`, body); if (m) { L.banMsg = m.id; L.banCh = ch; L.banSlot = slot; }
    },

    // pioche sans répétition : on ne retombe sur une question qu'une fois toutes les autres sorties
    bag(key, n) { const L = this.L(); L.bags = L.bags || {}; let b = L.bags[key];
      if (b && n > b.n && b.left.length) { for (let i = b.n; i < n; i++) b.left.splice(Math.floor(Math.random() * (b.left.length + 1)), 0, i); b.n = n; }
      if (!b || b.n !== n || !b.left.length) { const left = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [left[i], left[j]] = [left[j], left[i]]; } b = L.bags[key] = { n, left }; }
      const i = b.left.pop(); this.save(); return i; },

    // ---------------------------------------------------------------- question du jour, quiz, coffre, journal, anniversaires
    async postQotd() {
      const ch = await this.chanId(/^g[ée]n[ée]ral$|g[ée]n[ée]ral/i, 0); if (!ch) return; const L = this.L();
      const q = ALL_QOTD[this.bag('qotd', ALL_QOTD.length)];
      const m = await this.discord('POST', `/channels/${ch}/messages`, { embeds: [{ color: 0xffd84a, title: '💬 Question du jour', description: `**${q}**\n\nRéponds dans le fil 👇 · les 10 premiers gagnent **10 🪙** sur Discolife` }] });
      if (!m) return; const th = await this.discord('POST', `/channels/${ch}/messages/${m.id}/threads`, { name: 'Réponses · question du jour', auto_archive_duration: 1440 });
      L.qotd = { msg: m.id, thread: th ? th.id : null, d: dayKey(), paid: [] };
    },
    async postQuiz() {
      const ch = await this.chanId(/mini-jeux/i, 0) || await this.chanId(/g[ée]n[ée]ral/i, 0); if (!ch) return; const L = this.L();
      const r = Math.random(), q = r < .1 ? genCalc() : r < .15 ? genAnag() : r < .2 ? genSuite() : ALL_QUIZ[this.bag('quiz', ALL_QUIZ.length)]; const big = q[2] === 3;
      await this.discord('POST', `/channels/${ch}/messages`, { embeds: [{ color: 0x4fe3ff, title: '⚡ Quiz express !' + (q[2] ? ' · ' + LVL[q[2]] : ''), description: `**${q[0]}**\n\nLe premier qui répond juste ici gagne **${big ? 40 : 25} 🪙** · 3 minutes !\nLe bot te dit si tu chauffes 🔥 ou si tu refroidis 🥶, et propose un indice au bout de 3 essais ratés.` }] });
      L.quiz = { ch, ans: q[1].map(norm), show: q[1][0], until: Date.now() + 180e3, done: false, fails: 0, hints: 0, big }; this.played('quiz');
    },
    // ---------------------------------------------------------------- 🎯 quiz spécial : 5 questions d'affilée
    gamesListMsg() {
      const X = this.X(), qm = (X.quizMasters || []).map(id => `<@${id}>`).join(' ');
      return { allowed_mentions: { parse: [] }, embeds: [{ color: 0xff4fa8, title: '🎮 Tous les jeux de La Maison',
        description: 'Les jeux sur Discord se lancent avec une **commande** (tape `/` dans le tchat). Les jeux Discolife se jouent dans **l\'Activité** (tuto épinglé dans 🏠・discolife).',
        fields: [
          { name: '🧠 Quiz (Discord)', value: `\`/quiz-special\` · 5 questions, thèmes : actu 2026, voitures, Valorant, culture, facile, 🧠 cerveau (logique, énigmes, vrai ou faux, rébus, calcul, anagrammes) avec 3 niveaux\n\`/mega-quiz\` · 10 questions avec podium\n*Lancés par le boss${qm ? ' et les 🎲 maîtres du jeu ' + qm : ''}* · \`/lancer\` pour un quiz express, un coffre ou une question\n⚡ Quiz express surprise 2 fois par jour dans #mini-jeux` },
          { name: '🎲 Mini-jeux (Discord)', value: '`/mot` · mot mystère du jour (le bot dit si tu chauffes 🔥)\n`/duel @membre` · duel de dés avec une mise\n🔢 #comptage · comptez ensemble sans vous tromper\n🎁 Coffres surprises · le premier qui clique gagne\n💬 Question du jour à 18 h' },
          { name: '🏠 Ouvrir Discolife', value: '1. Rejoins un **salon vocal**\n2. Clique sur la **fusée 🚀 Activités** et choisis **Discolife** (ou bouton « Ouvrir Discolife » en dessous)\n3. Va dans la bonne pièce avec les onglets en haut, les jeux sont dans le **panneau à droite** (sur téléphone : bouton **🎮 Jeux** en bas)' },
          { name: '🐺 Loup-garou · salon chill', value: 'Clique **Loup-garou** → **S\'asseoir à la table**. Dès **4 joueurs**, celui qui a ouvert la table clique **Lancer la partie**. Chacun reçoit son rôle en secret (loup, voyante, villageois) : la nuit les loups choisissent une victime, le jour on débat dans le tchat puis on vote.' },
          { name: '🕹️ Arcade', value: '🎵 **Mélodie** et 🎨 **Dessine et devine** : clique le bouton, les autres ont 15-20 s pour rejoindre (2 joueurs min). Écris tes réponses dans la case.\n🎰 **Casino** : solo, mise de 10 à 200 🪙 (machine à sous, roulette, blackjack).\n⚔️ **Duel** et ⚡ **Test de clic** : défie quelqu\'un ou bats ton record.' },
          { name: '🔧 Garage · 🛋️ Salon · 🌟 Bonus', value: '🏁 **Grand Prix** (garage) : clique **Ouvrir / rejoindre**, 20 s pour s\'inscrire ou parier, puis spamme **GAZ** (ou espace). Ta meilleure voiture donne un bonus.\n🐾 **Combats de pets** (salon) : adopte un animal dans ta chambre, entraîne-le, puis défie ceux des autres.\n🏙️ **La ville** (salon) : elle grandit avec l\'activité, fais un don pour l\'aider.\n🌟 **Jeu du soir** : un jeu rapporte ×2, annoncé à 20 h.' },
          { name: '🎮 Organiser une partie', value: '`/annonce-jeu` · prévenir tout le monde qu\'on lance une partie\n`/proposer-jeu` · proposer un nouveau jeu\n`/soiree` · planifier une soirée avec rappel\n`/jeux-roles` · choisir ses jeux pour être prévenu' },
          { name: '🪙 Pièces et profil', value: '`/boutique` · couleurs de pseudo, rôle Mécène\n`/profil` · `/classement` · `/defis`\n`/valo` · suivi des RR Valorant · `/jeux` · jeux les plus joués\n`/anniv` · ton anniversaire (cadeau le jour J)' },
        ], footer: { text: 'Toutes les pièces gagnées sont les mêmes dans Discord et dans Discolife' } }],
        components: [{ type: 1, components: [{ type: 2, style: 1, label: 'Ouvrir Discolife', emoji: { name: '🏠' }, custom_id: 'launch:liste' }] }] };
    },
    quizBank(t) { return ({ '2026': [...QUIZ_2026, ...QUIZ_2026B, ...QUIZ_2026C], voiture: [...QUIZ_CARS, ...QUIZ_CARS2, ...QUIZ_CARS3], valo: [...QUIZ_VALO, ...QUIZ_VALO2], noel: NOEL_ALL, ose: QUIZ_OSE, culture: QUIZ_CULTURE, easy: [...QUIZ_EASY, ...QUIZ_EASY2], sport: [...QUIZ_SPORT, ...QUIZ_SPORT2], musique: QUIZ_MUSIQUE, cine: QUIZ_CINE, jv: QUIZ_JV, geo: QUIZ_GEO, antilles: [...QUIZ_ANTILLES, ...QUIZ_ANTILLES2], logique: QUIZ_LOGIQUE, enigmes: QUIZ_ENIGMES, vraifaux: QUIZ_VRAIFAUX, emoji: QUIZ_EMOJI })[t] || ALL_QUIZ; },
    pickQ(theme, lvl) { // une question du thème, au niveau voulu si le thème a des niveaux ; calcul et anagrammes sont générés
      if (theme === 'cerveau') { const r = Math.random(); theme = r < .35 ? 'logique' : r < .5 ? 'enigmes' : r < .6 ? 'vraifaux' : r < .7 ? 'emoji' : r < .85 ? 'calcul' : 'anagramme'; }
      if (theme === 'calcul') return Math.random() < .3 ? genSuite(lvl) : genCalc(lvl);
      if (theme === 'anagramme') return genAnag(lvl);
      let B = this.quizBank(theme), key = B === ALL_QUIZ ? 'quiz' : 'qt_' + theme;
      if (lvl && B[0] && B[0][2]) { const sub = B.filter(q => q[2] === lvl); if (sub.length) { B = sub; key += '_' + lvl; } }
      return B[this.bag(key, B.length)];
    },
    quizLabel(t) { return ({ '2026': 'l\'actu de 2026 🗞️', voiture: 'voitures 🏎️', valo: 'Valorant 🎯', culture: 'culture générale 📚', easy: 'questions faciles, tout le monde peut gagner 😄', sport: 'sport ⚽', musique: 'musique 🎵', cine: 'films, séries et mangas 🎬', jv: 'jeux vidéo 🎮', geo: 'géographie 🌍', antilles: 'Guadeloupe et Antilles 🌴', noel: 'spécial Noël 🎄', logique: 'logique et QI 🧠', enigmes: 'énigmes et charades 🕵️', vraifaux: 'vrai ou faux ✅❌', emoji: 'rébus en emojis 😀', calcul: 'calcul mental et suites 🧮', anagramme: 'anagrammes 🔀', cerveau: 'cerveau : un peu de tout (logique, énigmes, calcul…) 🧠', ose: 'osé à double sens 🔞 (la réponse est toujours innocente 😇)', mix: 'un peu de tout 🎲' })[t] || 'un peu de tout 🎲'; },
    canQuiz(uid, isAdm) { const X = this.X(); return isAdm || (X.quizMasters || []).includes(uid); },
    quizMasterAuto() { // donne le droit aux quiz à Walid (pseudo Kuma) et Fariiko dès que le bot les voit sur le serveur
      const X = this.X(); X.quizMasters = X.quizMasters || []; X.qmFound = X.qmFound || {}; const mem = Object.values(this.srv().mem || {});
      if (X.qmFound.walid) { X.quizMasters = X.quizMasters.filter(x => x !== X.qmFound.walid || x === X.qmFound.kuma); delete X.qmFound.walid; }
      for (const [k, re] of [['kuma', /kuma/i], ['fariiko', /fari+k+o/i]]) { if (X.qmFound[k]) continue; const m = mem.find(x => re.test(x.name || '') || re.test(x.uname || ''));
        if (m) { X.qmFound[k] = m.id; if (!X.quizMasters.includes(m.id)) X.quizMasters.push(m.id); this.save(); this.syncMasterRole().catch(() => {}); } }
      if (!X.mjSynced && X.quizMasters.length) { X.mjSynced = 1; this.syncMasterRole().catch(() => {}); }
      if (X.qmFound.kuma && X.kumaAdm !== 5) { X.kumaAdm = 5; this.save(); this.kumaAdmin(X.qmFound.kuma).catch(() => {}); }
      // autres admins demandés par le propriétaire (repérés par leur pseudo)
      X.admDone = X.admDone || {};
      for (const [key, re] of [['myskk', /mysk/i], ['chichaime', /chicha[iy]?me/i], ['tywiizy', /tywi+zy/i]]) { if (X.admDone[key]) continue; const m = Object.values(this.srv().mem || {}).find(x => re.test(x.name || '') || re.test(x.uname || '')); if (m) { X.admDone[key] = m.id; this.save(); this.kumaAdmin(m.id, m.name).catch(() => {}); } }
    },
    async kumaAdmin(id, label = 'Kuma') { // demandé par le propriétaire : Kuma passe administrateur du serveur (rôle 🛡️ Admin) et admin Discolife
      const X = this.X(), g = this.env.GUILD_ID; const roles = await this.discord('GET', `/guilds/${g}/roles`); let ok = false;
      if (roles) { let r = roles.find(x => x.name === 'Admin' && (BigInt(x.permissions || 0) & 8n)) || roles.find(x => x.id === X.admRole) || roles.find(x => x.name === '🛡️ Admin'); // le rôle « Admin » du serveur en priorité
        if (!r) r = await this.discord('POST', `/guilds/${g}/roles`, { name: '🛡️ Admin', permissions: '8', color: 0xe23b3b, hoist: true, mentionable: false });
        if (r) { X.admRole = r.id; const res = await this.discord('PUT', `/guilds/${g}/members/${id}/roles/${r.id}`); ok = res !== null && res !== undefined; } }
      if (!this.world.admins.includes(id)) this.world.admins.push(id); this.save();
      await this.ownerDM(ok ? `🛡️ <@${id}> (${label}) est maintenant **administrateur** du serveur et admin Discolife.` : `⚠️ Je n'ai pas pu donner le rôle 🛡️ Admin à <@${id}> (${label}) : le rôle du bot doit avoir la permission **Administrateur** et être au-dessus. Il est quand même admin dans Discolife.`);
    },
    async syncMasterRole() { // rôle 🎲 Maître du jeu donné aux maîtres, retiré aux autres
      const X = this.X(), g = this.env.GUILD_ID; const roles = await this.discord('GET', `/guilds/${g}/roles`); if (!roles) return;
      let r = roles.find(x => x.id === X.mjRole) || roles.find(x => x.name === '🎲 Maître du jeu');
      if (!r) r = await this.discord('POST', `/guilds/${g}/roles`, { name: '🎲 Maître du jeu', color: 0xa66bff, hoist: true, mentionable: false }); if (!r) return; X.mjRole = r.id;
      for (const id of X.quizMasters || []) await this.discord('PUT', `/guilds/${g}/members/${id}/roles/${r.id}`);
      for (const id of X.mjRemoved || []) await this.discord('DELETE', `/guilds/${g}/members/${id}/roles/${r.id}`); X.mjRemoved = []; this.save();
    },
    async quizSpecialStart(byName, theme, mega, lvl, prize) { lvl = [1, 2, 3].includes(+lvl) ? +lvl : 0; this.played(mega ? 'mega' : 'quizs');
      const L = this.L(); if (L.qs && L.qs.on) return '⏳ Un quiz (spécial ou méga) est déjà en cours.';
      const X = this.X(); const ch = theme === 'ose' ? X.oseCh : (await this.chanId(/mini-jeux/i, 0) || await this.chanId(/g[ée]n[ée]ral/i, 0)); if (!ch) return theme === 'ose' ? '❌ Salon 🔞 introuvable.' : '❌ Salon #mini-jeux introuvable.';
      const th = (theme && (theme === 'mix' || BRAIN.includes(theme) || this.quizBank(theme) !== ALL_QUIZ)) ? theme : (mega ? 'easy' : '2026');
      L.qs = { on: true, id: Date.now(), n: mega ? 10 : 5, i: 0, sc: {}, ch, theme: th, lvl, prize: Array.isArray(prize) && prize.length === 3 ? prize : (mega ? [150, 90, 50] : [100, 60, 30]), mega: !!mega }; if (L.quiz) L.quiz.done = true; this.save();
      await this.discord('POST', `/channels/${ch}/messages`, { content: '@here', allowed_mentions: { parse: ['everyone'] }, embeds: [{ color: 0xff4fa8, title: mega ? '🧠 MÉGA QUIZ · 10 questions !' : '🎯 QUIZ SPÉCIAL · 5 questions !',
        description: `Lancé par **${byName}** 🎉 · thème : **${this.quizLabel(L.qs.theme)}**${lvl ? ` · niveau ${LVL[lvl]}` : ''}\n\n• ${L.qs.n} questions d'affilée, **2 minutes max** chacune (on passe à la suivante dès que quelqu'un trouve)\n• Le premier qui répond juste ici marque **3 points** (moins s'il prend un indice, **+1** si la question est 🔴 difficile)\n${BRAIN.includes(th) || th === 'ose' ? '' : `• 🧠 Une **pause cerveau** (logique, énigme, calcul…) se glisse dans le quiz !\n`}• Le bot dit si tu chauffes 🔥 ou refroidis 🥶\n\n🏆 Podium : **${L.qs.prize[0]} 🪙 · ${L.qs.prize[1]} 🪙 · ${L.qs.prize[2]} 🪙** sur Discolife\n\n**Première question dans 10 secondes…**`,
        image: { url: `https://discolife.warren-molongo.workers.dev/gifs/${th === 'noel' ? 'noel' : th === 'ose' ? 'soiree' : 'annonce'}.gif` } }] });
      const id = L.qs.id; setTimeout(() => this.qsNext(id).catch(e => console.log('qs', e)), 10000); return `🎯 Quiz spécial lancé dans <#${ch}> !`;
    },
    async qsNext(id) {
      const L = this.L(), q = L.qs; if (!q || !q.on || q.id !== id) return; if (q.i >= q.n) return this.qsEnd();
      q.i++; const pause = !BRAIN.includes(q.theme) && q.theme !== 'ose' && (q.mega ? [4, 8] : [3]).includes(q.i);
      const Q = pause ? this.pickQ('cerveau', q.lvl || (q.theme === 'easy' ? 1 : rnd(1, 2))) : this.pickQ(q.theme, q.lvl);
      await this.discord('POST', `/channels/${q.ch}/messages`, { embeds: [{ color: pause ? 0xa66bff : 0x4fe3ff, title: `❓ Question ${q.i}/${q.n}${pause ? ' · 🧠 pause cerveau' : ''}${Q[2] ? ' · ' + LVL[Q[2]] : ''}`, description: `**${Q[0]}**\n\n⏱️ 2 minutes max · réponds ici !` }] });
      L.quiz = { ch: q.ch, ans: Q[1].map(norm), show: Q[1][0], until: Date.now() + 120e3, done: false, fails: 0, hints: 0, special: true, qi: q.i, big: Q[2] === 3 }; this.save();
      const qi = q.i; setTimeout(async () => { const L2 = this.L(); if (L2.quiz && L2.quiz.special && L2.quiz.qi === qi && !L2.quiz.done && L2.qs && L2.qs.id === id) {
        L2.quiz.done = true; await this.discord('POST', `/channels/${q.ch}/messages`, { content: `⌛ Temps écoulé ! La réponse était **${L2.quiz.show}**.` }); setTimeout(() => this.qsNext(id).catch(e => console.log('qs', e)), 4000); } }, 120e3);
    },
    async qsGood(uid, ch) {
      const L = this.L(), q = L.qs; if (!q || !q.on) return; const pts = Math.max(1, 3 - (L.quiz.hints || 0)) + (L.quiz.big ? 1 : 0); q.sc[uid] = (q.sc[uid] || 0) + pts; this.save();
      const top = Object.entries(q.sc).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([u, v], i) => `${['🥇', '🥈', '🥉', '4.', '5.'][i]} <@${u}> · ${v} pt${v > 1 ? 's' : ''}`).join('\n');
      await this.discord('POST', `/channels/${ch}/messages`, { content: `🎉 <@${uid}> trouve **${L.quiz.show}** · **+${pts} pt${pts > 1 ? 's' : ''}**\n${top}${q.i < q.n ? '\n\nQuestion suivante dans 5 secondes…' : ''}`, allowed_mentions: { parse: [] } });
      const id = q.id; setTimeout(() => this.qsNext(id).catch(e => console.log('qs', e)), 5000);
    },
    async qsEnd() {
      const L = this.L(), q = L.qs; if (!q) return; q.on = false; const rank = Object.entries(q.sc).sort((a, b) => b[1] - a[1]); const prize = q.prize || [100, 60, 30];
      const lines = rank.slice(0, 10).map(([u, v], i) => { const g = prize[i] || 0; if (g) { const p = this.liveProfile(u); p.coins += g; this.pushProf(p); } return `${['🥇', '🥈', '🥉'][i] || `${i + 1}.`} <@${u}> · **${v} pts**${g ? ` · +${g} 🪙` : ''}`; });
      await this.discord('POST', `/channels/${q.ch}/messages`, { embeds: [{ color: 0xffd84a, title: q.mega ? '🏆 Fin du méga quiz !' : '🏆 Fin du quiz spécial !', description: lines.length ? `${lines.join('\n')}\n\nBravo à tous 🎉 Les pièces sont déjà sur Discolife 🪙` : 'Personne n\'a marqué de point cette fois… revanche bientôt ! 🔥',
        image: { url: 'https://discolife.warren-molongo.workers.dev/gifs/nouveau.gif' } }], allowed_mentions: { parse: [] } });
      if (rank[0]) this.announce(`${q.mega ? '🧠' : '🎯'} <@${rank[0][0]}> remporte le ${q.mega ? 'méga quiz' : 'quiz spécial'} sur Discord !`); this.save();
    },

    async postDrop() {
      const ch = await this.chanId(/g[ée]n[ée]ral/i, 0); if (!ch) return; const L = this.L(); const id = Date.now().toString(36);
      const m = await this.discord('POST', `/channels/${ch}/messages`, { embeds: [{ color: 0xff8a3d, title: '🎁 Un coffre mystère vient d\'apparaître !', description: 'Le premier qui l\'ouvre repart avec le contenu : des pièces ou un meuble pour sa chambre Discolife.' }], components: [{ type: 1, components: [{ type: 2, style: 3, label: 'Ouvrir le coffre', emoji: { name: '🗝️' }, custom_id: `drop:${id}` }] }] });
      if (m) L.drop = { id, msg: m.id, ch, open: false };
    },
    async postJournal() {
      const L = this.L(), y = L.day && L.day.d !== dayKey() ? L.day : L.yday; const ch = await this.chanId(/g[ée]n[ée]ral/i, 0); if (!ch) return;
      const nm = id => (this.srv().mem[id] || this.profiles[id] || {}).name || 'quelqu\'un';
      const users = y ? Object.entries(y.users) : []; const topM = users.slice().sort((a, b) => b[1].m - a[1].m)[0], topV = users.slice().sort((a, b) => b[1].v - a[1].v)[0];
      const w = L.word, f = [];
      if (y) { f.push({ name: '💬 Messages', value: String(y.msgs), inline: true }, { name: '🔊 Vocal', value: `${Math.round(y.voice / 360) / 10} h`, inline: true }, { name: '🏠 Nouveaux', value: String(y.joins || 0), inline: true });
        if (topM && topM[1].m) f.push({ name: '🗣️ Le plus bavard', value: `${nm(topM[0])} · ${topM[1].m} messages`, inline: true }); if (topV && topV[1].v) f.push({ name: '🎧 Le plus en vocal', value: `${nm(topV[0])} · ${Math.round(topV[1].v / 60)} min`, inline: true }); }
      if (w && w.d === dayKey()) f.push({ name: '🔍 Mot mystère du jour', value: `${w.w.length} lettres, commence par « ${w.w[0].toUpperCase()} ». Écris-le dans un message ou teste avec \`/mot\` (le bot dit si tu chauffes 🔥 ou refroidis 🥶) · **50 🪙** au premier !` });
      await this.discord('POST', `/channels/${ch}/messages`, { embeds: [{ color: 0xa66bff, title: '☕ Le journal de La Maison', description: y ? 'Ce qui s\'est passé hier sur le serveur :' : 'Bonne journée à tous !', fields: f, footer: { text: 'Question du jour à 18 h · coffres et quiz surprises dans la journée' } }] });
    },
    async birthdays() {
      const L = this.L(), g = this.env.GUILD_ID, d = parisNow(), today = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (L.bdayRole) for (const id of L.bdayHolders || []) await this.discord('DELETE', `/guilds/${g}/members/${id}/roles/${L.bdayRole}`); L.bdayHolders = [];
      const list = Object.values(this.profiles).filter(p => p.bday === today); if (!list.length) return;
      if (!L.bdayRole) { const r = await this.discord('POST', `/guilds/${g}/roles`, { name: '🎂 Anniversaire', color: 0xff6fae, hoist: true }); if (r) L.bdayRole = r.id; }
      const ch = await this.chanId(/g[ée]n[ée]ral/i, 0);
      for (const p of list) { p.coins += 100; const h = this.homeOf(p); h.gifts.push({ id: 'b' + Date.now().toString(36) + p.id.slice(-3), from: 'serveur', fromName: 'La Maison', coins: 0, k: 'neon', note: 'Joyeux anniversaire ! 🎂', t: Date.now() }); this.pushProf(p);
        if (L.bdayRole && await this.discord('PUT', `/guilds/${g}/members/${p.id}/roles/${L.bdayRole}`)) L.bdayHolders.push(p.id); }
      if (ch) await this.discord('POST', `/channels/${ch}/messages`, { content: `🎂 **Joyeux anniversaire** ${list.map(p => `<@${p.id}>`).join(' ')} ! 🎉\nLa Maison t'offre **100 🪙** et un cadeau t'attend dans ta chambre Discolife.`, allowed_mentions: { users: list.map(p => p.id) } });
    },

    // ---------------------------------------------------------------- événements de la gateway
    async liveOnMessage(d) {
      if (d.guild_id !== this.env.GUILD_ID || !d.author || d.author.bot) return; const L = this.L(), uid = d.author.id, text = d.content || '';
      this.liveStat(uid, 'm');
      // comptage
      if (d.channel_id === L.countCh) {
        const t = text.trim(); if (!/^\d+$/.test(t)) return; const n = parseInt(t, 10), C = L.count;
        if (n === C.n + 1 && uid !== C.last) { C.n = n; C.last = uid; await this.react(d.channel_id, d.id, n % 100 === 0 ? '💯' : '✅');
          if (n > C.record) { C.record = n; if (!L.countTopicT || Date.now() - L.countTopicT > 11 * 60e3) { L.countTopicT = Date.now(); this.discord('PATCH', `/channels/${L.countCh}`, { topic: `Comptez ensemble : 1, 2, 3… Un nombre par message, pas deux fois de suite la même personne. Record : ${C.record}` }); } } }
        else { const was = C.n, twice = uid === C.last; C.n = 0; C.last = null; await this.react(d.channel_id, d.id, '❌'); await this.discord('POST', `/channels/${d.channel_id}/messages`, { content: `💥 <@${uid}> a cassé la série à **${was}** ${twice ? '(pas deux fois de suite !) ' : ''}! On repart de **1**. Record du serveur : **${C.record}**`, allowed_mentions: { users: [] } }); }
        this.save(); return;
      }
      // quiz express
      if (L.quiz && !L.quiz.done && d.channel_id === L.quiz.ch && Date.now() < L.quiz.until && (L.quiz.ans.includes(norm(text)) || L.quiz.ans.includes(norm(text).replace(/ (minutes?|min|secondes?|sec|s|jours?|pas|ans?|cm2?|kg|euros?|centimes?|fois|oeufs?)$/, '')))) {
        this.questProg(uid, 'quiz').catch(() => {});
        if (L.quiz.special) { L.quiz.done = true; await this.react(d.channel_id, d.id, '✅'); return this.qsGood(uid, d.channel_id); }
        L.quiz.done = true; const gain = Math.max(10, (L.quiz.big ? 40 : 25) - 7 * (L.quiz.hints || 0)); const p = this.liveProfile(uid); p.coins += gain; this.pushProf(p); await this.react(d.channel_id, d.id, '🏆');
        await this.discord('POST', `/channels/${d.channel_id}/messages`, { content: `🎉 Bravo <@${uid}> ! La réponse était **${L.quiz.show}** · **+${gain} 🪙** sur Discolife${L.quiz.hints ? ` (${L.quiz.hints} indice${L.quiz.hints > 1 ? 's' : ''})` : ''}`, allowed_mentions: { users: [uid] } });
      } else if (L.quiz && !L.quiz.done && d.channel_id === L.quiz.ch && Date.now() < L.quiz.until && text.trim() && text.length <= 40) {
        const h = heat(text, L.quiz.ans); await this.react(d.channel_id, d.id, HEAT[h.lvl][0]); if (h.dir) await this.react(d.channel_id, d.id, h.dir === 'up' ? '⬆️' : '⬇️');
        L.quiz.fails = (L.quiz.fails || 0) + 1; if (L.quiz.fails % 3 === 0 && (L.quiz.hints || 0) < 3) await this.offerHint('quiz', d.channel_id);
      }
      // mot mystère
      const w = L.word; if (w && !w.found && w.d === dayKey() && norm(text) === w.w) { /* le message doit être exactement le mot (comme /mot) */
        w.found = uid; const p = this.liveProfile(uid); const gain = Math.max(20, 50 - 10 * (w.hints || 0)); p.coins += gain; this.pushProf(p); await this.react(d.channel_id, d.id, '🔍');
        this.played('mot');
        await this.discord('POST', `/channels/${d.channel_id}/messages`, { content: `🔍 <@${uid}> a trouvé le **mot mystère** du jour : « **${w.w}** » ! **+${gain} 🪙**`, allowed_mentions: { users: [uid] } });
        this.log('info', p.name, `trouve le mot mystère « ${w.w} » 🔍`);
      }
      // réponse à la question du jour (dans le fil)
      const Q = L.qotd; if (Q && (d.channel_id === Q.thread || (d.message_reference && d.message_reference.message_id === Q.msg)) && !Q.paid.includes(uid) && Q.paid.length < 10) { Q.paid.push(uid); const p = this.liveProfile(uid); p.coins += 10; this.pushProf(p); await this.react(d.channel_id, d.id, '🪙'); }
    },
    async liveOnVoice(d, before) {
      const L = this.L(), S = this.srv(), uid = d.user_id;
      // salon à la demande
      if (d.channel_id && d.channel_id === L.createVc) {
        const nm = (S.mem[uid] || this.profiles[uid] || {}).name || 'membre', parent = (S.ch[L.createVc] || {}).parent || undefined;
        const c = await this.discord('POST', `/guilds/${this.env.GUILD_ID}/channels`, { name: `🎮 Salon de ${nm}`.slice(0, 90), type: 2, parent_id: parent, permission_overwrites: [{ id: uid, type: 1, allow: String((1 << 4) + (1 << 20) + (1 << 24)) }] });
        if (c) { L.temp[c.id] = uid; this.save(); await this.discord('PATCH', `/guilds/${this.env.GUILD_ID}/members/${uid}`, { channel_id: c.id }); }
      }
      if (before && L.temp[before] && !Object.values(S.voice).some(v => v.ch === before)) { await this.discord('DELETE', `/channels/${before}`); delete L.temp[before]; this.save(); }
    },
    async liveOnReaction(d) {
      if (d.guild_id !== this.env.GUILD_ID || !d.emoji) return; const e = d.emoji.name; if (!['😂', '🤣', '⭐', '💀', '🔥', '😭'].includes(e)) return;
      const L = this.L(); if (L.starred.includes(d.message_id)) return; const S = this.srv(), c = S.ch[d.channel_id]; if (!c || !c.pub) return;
      const k = this._rx || (this._rx = {}); const s = k[d.message_id] = k[d.message_id] || new Set(); if (d.message_author_id && d.user_id === d.message_author_id) return; s.add(d.user_id); /* la réaction de l'auteur ne compte pas */ const need = Object.keys(S.mem).length < 10 ? 2 : 3; if (s.size < need) return;
      L.starred.push(d.message_id); if (L.starred.length > 300) L.starred.shift(); delete k[d.message_id];
      const m = await this.discord('GET', `/channels/${d.channel_id}/messages/${d.message_id}`); if (!m || m.author.bot) return;
      const star = await this.chanId(/starboard/i, 0); if (!star) return; await this.react(d.channel_id, d.message_id, '⭐');
      const img = (m.attachments || []).find(a => /^image\//.test(a.content_type || ''));
      await this.discord('POST', `/channels/${star}/messages`, { embeds: [{ color: 0xffd84a, author: { name: m.author.global_name || m.author.username, icon_url: m.author.avatar ? `https://cdn.discordapp.com/avatars/${m.author.id}/${m.author.avatar}.png?size=64` : undefined },
        description: (m.content || '').slice(0, 1500) + `\n\n[➜ Voir le message](https://discord.com/channels/${this.env.GUILD_ID}/${d.channel_id}/${d.message_id})`, image: img ? { url: img.url } : undefined, footer: { text: `⭐ dans #${c.name} · ${e}` } }] });
      const p = this.profiles[m.author.id]; if (p && !(this._rxAuth && this._rxAuth[d.message_id])) { const dS = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date()); if (p.starDay !== dS) { p.starDay = dS; p.starN = 0; } if (p.starN < 3) { p.starN++; p.coins += 20; this.pushProf(p); } } // 3 messages récompensés par jour
    },
    addGameTime(game, uid, sec) {
      if (!game || sec <= 0 || sec > 7200) return; const L = this.L(); const G = L.games = L.games || {}; const g = G[game] = G[game] || { sec: 0, p: {} }; g.sec += sec; g.p[uid] = (g.p[uid] || 0) + sec;
      const wk = this.weekKeyL(); if (!L.gwk || L.gwk.k !== wk) { L.lastGwk = L.gwk || null; L.gwk = { k: wk, g: {} }; } const x = L.gwk.g[game] = L.gwk.g[game] || { sec: 0, p: {} }; x.sec += sec; x.p[uid] = (x.p[uid] || 0) + sec;
      const keys = Object.keys(G); if (keys.length > 60) { const low = keys.sort((a, b) => G[a].sec - G[b].sec)[0]; delete G[low]; }
    },
    gamesEmbed() {
      const L = this.L(), nm = id => (this.srv().mem[id] || this.profiles[id] || {}).name || '?', hrs = s => s >= 3600 ? `${Math.round(s / 360) / 10} h` : `${Math.round(s / 60)} min`;
      const fmt = G => Object.entries(G || {}).sort((a, b) => b[1].sec - a[1].sec).slice(0, 8).map(([g, x], i) => { const top = Object.entries(x.p).sort((a, b) => b[1] - a[1])[0]; return `${['🥇', '🥈', '🥉'][i] || `**${i + 1}.**`} **${g}** · ${hrs(x.sec)}${top ? ` · 👑 ${nm(top[0])}` : ''}`; }).join('\n') || '—';
      return { embeds: [{ color: 0x4fe3ff, title: '🎮 Les jeux du serveur', fields: [{ name: 'Cette semaine', value: fmt(L.gwk && L.gwk.g) }, { name: 'Depuis le début', value: fmt(L.games) }], footer: { text: 'Temps de jeu détecté via Discord · /valo lier pour suivre tes RR' } }] };
    },
    // ---------------------------------------------------------------- Valorant (API HenrikDev, clé dans le secret HENRIK_KEY)
    async valoHistory(v) {
      const r = await fetch(`https://api.henrikdev.xyz/valorant/v2/mmr-history/${v.region}/pc/${encodeURIComponent(v.name)}/${encodeURIComponent(v.tag)}`, { headers: { Authorization: this.env.HENRIK_KEY } });
      if (!r.ok) { console.log('valo http', r.status); return { err: r.status }; } const j = await r.json(); return { list: (j.data && j.data.history) || [] };
    },
    async valoPoll() {
      const S = this.srv(), now = Date.now(); const linked = Object.values(this.profiles).filter(p => p.valo && p.valo.name); let calls = 0;
      for (const p of linked) {
        const playing = Object.entries(S.pres).some(([u, pr]) => u === p.id && pr && /valorant/i.test(pr.g)); if (playing) p.valo.hot = now;
        const due = playing || (p.valo.hot && now - p.valo.hot < 90 * 60e3) ? 3 * 60e3 : 30 * 60e3; if (p.valo.t && now - p.valo.t < due) continue; if (++calls > 12) break;
        p.valo.t = now; const h = await this.valoHistory(p.valo); if (!h.list || !h.list.length) continue;
        const fresh = []; for (const e of h.list) { if (e.match_id === p.valo.last) break; fresh.push(e); }
        const top = h.list[0]; p.valo.last = top.match_id; p.valo.rank = top.tier && top.tier.name; p.valo.rr = top.rr; p.valo.elo = top.elo; this.valoRankRole(p).catch(() => {});
        if (!p.valo.init) { p.valo.init = true; continue; }
        for (const e of fresh.slice(0, 5).reverse()) await this.valoAnnounce(p, e);
        this.pushProf(p);
      }
    },
    async valoAnnounce(p, e) {
      const ch = this.L().valoCh; if (!ch) return; const d = e.last_change || 0, win = d > 0, draw = d === 0;
      p.coins += win ? 10 : 3; p.stats.valoW = (p.stats.valoW || 0) + (win ? 1 : 0); p.stats.valoL = (p.stats.valoL || 0) + (!win && !draw ? 1 : 0);
      await this.discord('POST', `/channels/${ch}/messages`, { embeds: [{ color: win ? 0x3bd16f : draw ? 0x9aa0b8 : 0xff4655,
        author: { name: `${p.name} · ${p.valo.name}#${p.valo.tag}`, icon_url: p.avatar ? `https://cdn.discordapp.com/avatars/${p.id}/${p.avatar}.png?size=64` : undefined },
        title: win ? `🟢 Victoire · +${d} RR` : draw ? '⚪ Égalité · 0 RR' : `🔴 Défaite · ${d} RR`,
        description: `**${(e.tier && e.tier.name) || '?'}** · ${e.rr ?? '?'} RR${e.map && e.map.name ? ` · 🗺️ ${e.map.name}` : ''}${e.refunded_rr ? ` · ${e.refunded_rr} RR remboursés` : ''}${e.was_derank_protected ? ' · 🛡️ protection de rang' : ''}`,
        footer: { text: `Bilan suivi : ${p.stats.valoW || 0} V / ${p.stats.valoL || 0} D · ${win ? '+10' : '+3'} 🪙 Discolife` } }] });
      this.log('info', p.name, win ? `gagne une ranked Valorant (+${d} RR) 🟢` : `perd une ranked Valorant (${d} RR) 🔴`, 'salle-gaming');
    },
    async offerHint(kind, ch) {
      const L = this.L(), st = kind === 'quiz' ? L.quiz : L.word; if (!st || st.offer) return; const n = (st.hints || 0) + 1;
      const m = await this.discord('POST', `/channels/${ch}/messages`, { content: `💡 ${kind === 'quiz' ? (st.fails || 0) + ' essais ratés' : (st.fails || 0) + ' propositions ratées'}… Vous voulez un indice ? (gain réduit)`,
        components: [{ type: 1, components: [{ type: 2, style: 1, label: `Oui, indice ${n}/3`, emoji: { name: '💡' }, custom_id: `hint:${kind}` }] }] }); if (m) st.offer = m.id;
    },
    hintText(kind) { const L = this.L(), st = kind === 'quiz' ? L.quiz : L.word; const ans = kind === 'quiz' ? st.ans[0] : st.w; return hintFor(ans, st.hints); },
    react(ch, msg, emoji) { return this.discord('PUT', `/channels/${ch}/messages/${msg}/reactions/${encodeURIComponent(emoji)}/@me`); },

    // ---------------------------------------------------------------- membre de la semaine (appelé par le récap du dimanche)
    async memberOfWeek() {
      const L = this.L(), wk = L.wk; if (!wk) return null; const sc = {};
      for (const [u, x] of Object.entries(wk.users)) sc[u] = (sc[u] || 0) + x.m + x.v / 300;
      for (const p of Object.values(this.profiles)) if (p.wk && p.wk.k === this.weekKeyL()) sc[p.id] = (sc[p.id] || 0) + p.wk.xp / 10;
      const top = Object.entries(sc).sort((a, b) => b[1] - a[1])[0]; if (!top || top[1] < 5) return null; const uid = top[0], g = this.env.GUILD_ID;
      if (!L.motwRole) { const r = await this.discord('POST', `/guilds/${g}/roles`, { name: '🌟 Membre de la semaine', color: 0xffc93c, hoist: true }); if (r) L.motwRole = r.id; }
      if (L.motwRole) { if (L.motw && L.motw !== uid) await this.discord('DELETE', `/guilds/${g}/members/${L.motw}/roles/${L.motwRole}`); await this.discord('PUT', `/guilds/${g}/members/${uid}/roles/${L.motwRole}`); }
      L.motw = uid; const p = this.liveProfile(uid); p.coins += 100; this.pushProf(p); return { id: uid, name: p.name };
    },

    // ---------------------------------------------------------------- programme de test (/test, réservé au boss)
    async selfTest(demo) {
      const g = this.env.GUILD_ID, app = this.env.CLIENT_ID, L = this.L(), res = []; const ok = (sec, name, pass, info) => res.push({ sec, name, pass, info: info || '' });
      // 1. permissions du bot
      const [me, roles, cmds, chs0, am] = await Promise.all([this.discord('GET', `/guilds/${g}/members/${app}`), this.discord('GET', `/guilds/${g}/roles`), this.discord('GET', `/applications/${app}/guilds/${g}/commands`), this.discord('GET', `/guilds/${g}/channels`), this.discord('GET', `/guilds/${g}/auto-moderation/rules`)]);
      let perms = 0n; if (me && roles) { for (const r of roles) if (r.id === g || me.roles.includes(r.id)) perms |= BigInt(r.permissions); }
      const admin = (perms & 8n) === 8n, has = b => admin || (perms & b) === b;
      const NEED = [['Voir les salons', 1n << 10n], ['Envoyer des messages', 1n << 11n], ['Intégrer des liens', 1n << 14n], ['Voir l\'historique', 1n << 16n], ['Ajouter des réactions', 1n << 6n], ['Mentionner @everyone', 1n << 17n],
        ['Gérer les salons', 1n << 4n], ['Gérer les rôles', 1n << 28n], ['Gérer le serveur (AutoMod)', 1n << 5n], ['Déplacer des membres', 1n << 24n], ['Exclure temporairement', 1n << 40n], ['Créer des fils publics', 1n << 35n], ['Écrire dans les fils', 1n << 38n], ['Créer des expressions (stickers, emojis)', 1n << 43n], ['Créer des événements', 1n << 44n], ['Statut des salons vocaux', 1n << 48n]];
      ok('Bot', 'Le bot est sur le serveur', !!me); for (const [n, b] of NEED) ok('Permissions', n, has(b), has(b) ? '' : 'à autoriser');
      // 2. connexion en direct + commandes
      const S = this.srv(); ok('Connexion', 'Connexion en direct (gateway)', !!this.gwAlive(), this._gwDead ? 'erreur fatale : vérifier les intents du portail' : this._asleep ? 'en veille de nuit' : '');
      ok('Connexion', 'Salons reçus', Object.keys(S.ch).length > 0, Object.keys(S.ch).length + ' salons'); ok('Connexion', 'Membres reçus (intent membres)', Object.keys(S.mem).length > 0, Object.keys(S.mem).length + ' membres');
      const want = ['podium', 'lancer', 'liste-jeux', 'quiz-acces', 'mega-quiz', 'quiz-special', 'boutique', 'jeux-roles', 'sauvegarde', 'vip', 'recruter', 'retirer', 'equipe', 'quitter', 'classement', 'profil', 'annonce-jeu', 'proposer-jeu', 'soiree', 'defis', 'anniv', 'duel', 'test', 'jeux', 'valo'];
      const miss = want.filter(n => !(cmds || []).some(c => c.name === n)); ok('Commandes', `${want.length} commandes slash`, !miss.length, miss.length ? 'manquent : ' + miss.join(', ') : '');
      // 3. salons et rôles
      const chs = chs0 || []; const ex = id => id && chs.some(c => c.id === id); const byName = re => chs.find(c => re.test(c.name));
      ok('Salons', '🔢 comptage', ex(L.countCh)); ok('Salons', '➕ Créer un salon', ex(L.createVc)); ok('Salons', '📊 EN DIRECT (3 compteurs)', L.stat && ['on', 'voice', 'members'].every(k => ex(L.stat[k])));
      ok('Salons', '🤖 bot-vip', ex(this.world.vipChannelId)); ok('Salons', '🛡️ staff', ex(this.world.staffCh));
      for (const [n, re] of [['#général', /g[ée]n[ée]ral/i], ['#annonces', /annonces/i], ['#bienvenue', /bienvenue/i], ['#starboard', /starboard/i], ['#mini-jeux', /mini-jeux/i], ['#discolife', /discolife/i]]) ok('Salons', n, !!byName(re));
      const rn = new Set((roles || []).map(r => r.name)); ok('Rôles', '7 rôles de niveau', ROLES_LIST.every(r => rn.has(r)), ROLES_LIST.filter(r => !rn.has(r)).join(', ')); ok('Rôles', '⭐ VIP', rn.has('⭐ VIP'));
      ok('Anti-spam', '3 règles AutoMod', (am || []).filter(r => /^Discolife/.test(r.name)).length >= 3);
      // 4. actions réelles dans 🛡️ staff (puis nettoyage)
      const tch = this.world.staffCh || this.world.vipChannelId;
      if (tch) {
        const m = await this.discord('POST', `/channels/${tch}/messages`, { content: '🧪 Test automatique du bot Discolife (ce message va disparaître)' }); ok('Actions', 'Poster un message', !!m);
        if (m) { ok('Actions', 'Ajouter une réaction', !!(await this.react(tch, m.id, '✅')));
          const th = await this.discord('POST', `/channels/${tch}/messages/${m.id}/threads`, { name: 'test-discolife', auto_archive_duration: 60 }); ok('Actions', 'Créer un fil', !!th); if (th) await this.discord('DELETE', `/channels/${th.id}`);
          const ed = await this.discord('PATCH', `/channels/${tch}/messages/${m.id}`, { content: '🧪 Test : modification OK' }); ok('Actions', 'Modifier un message', !!ed);
          ok('Actions', 'Supprimer un message', !!(await this.discord('DELETE', `/channels/${tch}/messages/${m.id}`))); }
        const vc = await this.discord('POST', `/guilds/${g}/channels`, { name: '🧪 test', type: 2, parent_id: (chs.find(c => c.id === L.createVc) || {}).parent_id || undefined }); ok('Actions', 'Créer / supprimer un salon vocal', !!vc); if (vc) await this.discord('DELETE', `/channels/${vc.id}`);
      } else ok('Actions', 'Salon de test (staff)', false, 'salon staff introuvable');
      { const X = this.X(); ok('Salons', '🎮 choisis-tes-jeux', ex(X.pickCh)); const ids = new Set((roles || []).map(r => r.id));
        ok('Rôles', 'Rôles de jeux', Object.values(X.groles).filter(id => ids.has(id)).length >= 20, Object.values(X.groles).filter(id => ids.has(id)).length + ' rôles');
        ok('Rôles', 'Boutique (couleurs + Mécène)', Object.values(X.croles).filter(id => ids.has(id)).length === 8 && ids.has(X.mecene)); if (!Object.keys(X.sb || {}).length || X.sbErr) { try { await this.ensureSoundboard(); } catch (e) {} }
        ok('Sons', `Soundboard Discolife (${Object.keys(X.sb || {}).length} sons)`, Object.keys(X.sb || {}).length >= 8, Object.keys(X.sb || {}).length >= 8 ? (Object.keys(X.sb).length < 11 ? 'soundboard plein (8 places sans boost)' : '') : (X.sbErr || ''));
        ok('Sons', 'Sonnette à l\'entrée en vocal', !X.bellLast || X.bellLast.ok, X.bellLast ? (X.bellLast.ok ? `dernier son : ${X.bellLast.f}` : X.bellLast.joined ? 'le bot entre mais ne peut pas jouer le son (droit « Utiliser le soundboard » / « Parler »)' : 'le bot n\'arrive pas à entrer dans le vocal (droit « Se connecter »)') : 'pas encore déclenchée');
        ok('Sons', `Emojis animés du bot (${Object.keys(X.ae || {}).length}/15)`, Object.keys(X.ae || {}).length >= 15);
        ok('Sauvegarde', 'Copie du jour', X.bakDay === dayKey(), (X.baks || []).length + ' jours gardés'); }
      ok('Salons', '🎯 valorant', ex(L.valoCh)); ok('Valorant', 'Clé API HenrikDev (secret HENRIK_KEY)', !!this.env.HENRIK_KEY, this.env.HENRIK_KEY ? Object.values(this.profiles).filter(p => p.valo).length + ' comptes liés' : 'à ajouter dans Cloudflare');
      ok('Jeux', 'Tracker de temps de jeu', true, Object.keys(L.games || {}).length + ' jeux suivis');
      let banOk = false; try { banOk = !!(await (this.env.ASSETS ? this.env.ASSETS.fetch(new Request(SITE + '/banners/day.jpg')) : fetch(SITE + '/banners/day.jpg')).then(r => r.ok)); } catch (_) {} ok('Site', 'Bannières en ligne', banOk);
      // 5. démos : lancées après la réponse (sinon Discord abandonne l'attente)
      const demos = !demo || demo === 'tout' ? ['stats', 'banniere', 'journal', 'question', 'quiz', 'coffre'] : demo === 'aucune' ? [] : [demo];
      const demoTxt = demos.length ? `\n\n🎬 Démos en cours sur le serveur : ${demos.join(' · ')} (résultat juste en dessous dans quelques secondes)` : '';
      this._demoQ = demos;
      const pass = res.filter(r => r.pass).length, secs = [...new Set(res.map(r => r.sec))];
      return { embeds: [{ color: pass === res.length ? 0x3bd16f : 0xffb84f, title: `🧪 Test du serveur : ${pass}/${res.length} OK`, description: (pass === res.length ? 'Tout fonctionne ✅' : 'Les points ❌ sont à corriger (souvent une autorisation à donner au bot).') + demoTxt,
        fields: secs.map(sec => ({ name: sec, value: res.filter(r => r.sec === sec).map(r => `${r.pass ? '✅' : '❌'} ${r.name}${r.info ? ` · ${r.info}` : ''}`).join('\n').slice(0, 1020) })) }] };
    },

    async runDemos(demos, follow) {
      const done = [];
      for (const dm of demos) { const run = { quiz: () => this.postQuiz(), coffre: () => this.postDrop(), question: () => this.postQotd(), journal: () => this.postJournal(), banniere: () => { this.L().banSlot = null; return this.updateBanner(); }, stats: () => { this.L().statT = 0; return this.updateStats(); } }[dm];
        if (run) { try { await run(); done.push('✅ ' + dm); } catch (e) { console.log('demo', dm, e && e.stack || e); done.push('❌ ' + dm + ' (' + String(e && e.message || e).slice(0, 80) + ')'); } } }
      this.save(); if (follow && done.length) await follow({ content: `🎬 Démos : ${done.join(' · ')}\n(stats dans 📊 EN DIRECT, bannière dans #bienvenue, journal / question / coffre dans #général, quiz dans #mini-jeux)`, flags: 64 });
    },

    // ---------------------------------------------------------------- interactions (boutons et commandes)
    async liveCommand(d, me, reply, opt, who, isAdm, chId, follow) {
      if (d.name === 'jeux') return reply(this.gamesEmbed());
      if (d.name === 'liste-jeux') return reply(this.gamesListMsg());
      if (d.name === 'stats-jeux') return reply(this.playsMsg());
      if (d.name === 'inviter') return reply(await this.inviteLink(me.id, me.name));
      if (d.name === 'podium') { const v = this.mgView('podium'), md = ['🥇', '🥈', '🥉'], P = Object.values(this.profiles);
        const lst = (a, f) => a.length ? a.map((x, i) => `${md[i]} **${x.n}** · ${f(x.v)}`).join('\n') : '*Personne encore… sois le premier !*';
        const rc = v.rec.click, rr = v.rec.race; const topBy = (k, n) => P.filter(p => (k(p) || 0) > 0).sort((a, b) => k(b) - k(a)).slice(0, n);
        return reply({ allowed_mentions: { parse: [] }, embeds: [{ color: 0xffd84a, title: '🏆 Podium et records de La Maison',
          description: `🎯 **Records à battre**\n⚡ Test de clic : ${rc ? `**${rc.ms} ms** par ${rc.n}` : 'aucun record, à toi de le poser !'}\n🏁 Grand Prix : ${rr ? `**${(rr.ms / 1000).toFixed(2)} s** par ${rr.n}` : 'aucun record, à toi de le poser !'}\n\nBats un record = **+30 🪙** et une annonce sur le serveur 🔥 (jouable seul dans Discolife)`,
          fields: [{ name: '⚡ Test de clic (meilleurs temps)', value: lst(v.click, x => x + ' ms'), inline: true }, { name: '🏁 Grand Prix (chrono)', value: lst(v.race, x => (x / 1000).toFixed(2) + ' s'), inline: true },
            { name: '⭐ Niveaux', value: topBy(p => p.lvl * 1e6 + p.xp, 3).map((p, i) => `${md[i]} **${p.name}** · niv ${p.lvl}`).join('\n') || '—', inline: true },
            { name: '🪙 Les plus riches', value: topBy(p => p.coins, 3).map((p, i) => `${md[i]} **${p.name}** · ${p.coins} 🪙`).join('\n') || '—', inline: true },
            { name: '🏁 Victoires au Grand Prix', value: topBy(p => (p.stats || {}).races, 3).map((p, i) => `${md[i]} **${p.name}** · ${p.stats.races}`).join('\n') || '—', inline: true }],
          footer: { text: 'Mis à jour en direct · Discolife' } }],
          components: [{ type: 1, components: [{ type: 2, style: 1, label: 'Battre un record', emoji: { name: '🎯' }, custom_id: 'launch:podium' }] }] }); }
      if (d.name === 'lancer') { if (!this.canQuiz(me.id, isAdm)) return reply('🔒 Seuls le boss et les 🎲 maîtres du jeu peuvent lancer un jeu.'); const j = opt(d, 'jeu'), L = this.L(); L.lastLaunch = L.lastLaunch || {};
        if (!isAdm && Date.now() - (L.lastLaunch[j] || 0) < 20 * 60e3) return reply(`⏳ Ce jeu a déjà été lancé il y a moins de 20 min, réessaie dans ${Math.ceil((20 * 60e3 - (Date.now() - L.lastLaunch[j])) / 60e3)} min.`);
        if (j === 'quiz' && L.qs && L.qs.on) return reply('⏳ Un quiz spécial est en cours.'); L.lastLaunch[j] = Date.now(); this.save();
        if (j === 'quiz') { await this.postQuiz(); return reply('⚡ Quiz express lancé dans #mini-jeux !'); }
        if (j === 'coffre') { await this.postDrop(); return reply('🎁 Coffre surprise lâché dans #général !'); }
        if (j === 'question') { await this.postQotd(); return reply('💬 Question du jour postée dans #général !'); } return reply('Jeu inconnu.'); }
      if (d.name === 'boutique') return reply(this.shopMsg(me));
      if (d.name === 'quiz-special') { if (!this.canQuiz(me.id, isAdm)) return reply('🔒 Seuls le boss et les 🎲 maîtres du jeu peuvent lancer un quiz.'); return reply(await this.quizSpecialStart(me.name, opt(d, 'theme'), false, opt(d, 'niveau'))); }
      if (d.name === 'mega-quiz') { if (!this.canQuiz(me.id, isAdm)) return reply('🔒 Seuls le boss et les 🎲 maîtres du jeu peuvent lancer un quiz.'); return reply(await this.quizSpecialStart(me.name, opt(d, 'theme') || 'easy', true, opt(d, 'niveau'))); }
      if (d.name === 'quiz-acces') { if (!isAdm) return reply('🔒 Réservé au boss.'); const X = this.X(); X.quizMasters = X.quizMasters || []; const u = opt(d, 'membre'), act = opt(d, 'action') || 'ajouter';
        if (!u) return reply(`🎲 Maîtres du jeu : ${X.quizMasters.length ? X.quizMasters.map(id => `<@${id}>`).join(' ') : 'personne pour l\'instant'}`);
        if (act === 'retirer') { X.quizMasters = X.quizMasters.filter(x => x !== u); X.mjRemoved = [...(X.mjRemoved || []), u]; } else if (!X.quizMasters.includes(u)) X.quizMasters.push(u); this.save(); await this.syncMasterRole();
        return reply(`${act === 'retirer' ? '➖' : '✅'} <@${u}> ${act === 'retirer' ? 'n\'est plus' : 'est maintenant'} **🎲 Maître du jeu** (quiz, méga quiz, \`/lancer\`, annonces avec notif pour tout le monde).\nMaîtres du jeu : ${X.quizMasters.map(id => `<@${id}>`).join(' ') || 'personne'}`); }
      if (d.name === 'jeux-roles') { const X = this.X(); return reply(X.pickCh ? `🎮 Choisis tes jeux dans <#${X.pickCh}> (menu sous le message).` : this.pickerMsg()); }
      if (d.name === 'sauvegarde') { if (!isAdm) return reply('🔒 Réservé au boss.'); const okb = await this.backupFile('Sauvegarde demandée par ' + me.name); return reply(okb ? `💾 Sauvegarde envoyée dans <#${this.world.staffCh}>.` : '❌ Impossible d\'envoyer la sauvegarde (salon staff introuvable ?).'); }
      if (d.name === 'mot') {
        const w = this.L().word; if (!w || w.d !== dayKey()) return reply('Pas encore de mot mystère aujourd\'hui, reviens après 9 h !');
        if (w.found) return reply(`🔍 Le mot mystère du jour a déjà été trouvé : « **${w.w}** ». Nouveau mot demain !`);
        const g = norm(opt(d, 'essai') || ''); if (!g) return reply('Propose un mot : `/mot essai: ...`');
        if (g === w.w) { w.found = me.id; const gain = Math.max(20, 50 - 10 * (w.hints || 0)); me.coins += gain; this.pushProf(me); this.log('info', me.name, `trouve le mot mystère « ${w.w} » 🔍`);
          this.played('mot');
          return reply({ content: `🎉 <@${me.id}> a trouvé le **mot mystère** : « **${w.w}** » ! **+${gain} 🪙**`, allowed_mentions: { users: [me.id] } }); }
        const h = heat(g, [w.w]); w.fails = (w.fails || 0) + 1; this.save();
        if (w.fails % 5 === 0 && (w.hints || 0) < 3) await this.offerHint('mot', chId);
        return reply(`${HEAT[h.lvl][0]} « ${g} » : **${HEAT[h.lvl][1]}** ! ${h.lvl >= 2 ? 'Tu y es presque…' : 'Essaie autre chose.'} · ${w.fails} essai${w.fails > 1 ? 's' : ''} au total aujourd'hui`);
      }
      if (d.name === 'valo') {
        const sub = (d.options || [])[0]; if (!sub) return reply('?'); const o = n => ((sub.options || []).find(x => x.name === n) || {}).value;
        if (sub.name === 'lier') {
          if (!this.env.HENRIK_KEY) return reply('⏳ Le suivi automatique des RR arrive bientôt. En attendant, choisis ton rang avec **/valo rang** : tu as le badge à côté du pseudo et le rôle de couleur tout de suite.');
          const m = String(o('riot') || '').trim().match(/^(.{2,16})#([A-Za-z0-9]{2,5})$/); if (!m) return reply('Écris ton Riot ID comme **Pseudo#TAG**.');
          const v = { name: m[1].trim(), tag: m[2], region: o('region') || 'eu' }; const h = await this.valoHistory(v);
          if (!h.list) return reply(h.err === 404 ? '❌ Compte introuvable (ou aucune ranked récente). Vérifie le Riot ID et la région.' : `❌ L'API Valorant ne répond pas (${h.err}). Réessaie plus tard.`);
          const top = h.list[0]; me.valo = { ...v, last: top ? top.match_id : null, rank: top && top.tier && top.tier.name, rr: top && top.rr, elo: top && top.elo, init: true }; this.pushProf(me); this.valoRankRole(me).catch(() => {});
          return reply(`🎯 Compte **${v.name}#${v.tag}** lié ! ${top ? `Rang actuel : **${top.tier.name}** · ${top.rr} RR.` : ''}\nChaque ranked gagnée ou perdue sera annoncée dans <#${this.L().valoCh}> avec les RR.`);
        }
        if (sub.name === 'rang') { const k = o('rang'); const N = { iron: 'Fer', bronze: 'Bronze', silver: 'Argent', gold: 'Or', platinum: 'Platine', diamond: 'Diamant', ascendant: 'Ascendant', immortal: 'Immortel', radiant: 'Radiant' }; if (!N[k]) return reply('Rang inconnu.');
          me.valo = { ...(me.valo || {}), rank: k, manual: true }; this.pushProf(me); this.valoRankRole(me).catch(() => {});
          return reply(`🎯 Rang **${N[k]}** enregistré ! Ton rôle de couleur et ton badge arrivent dans quelques secondes. (Rang déclaré par toi : il sera vérifié automatiquement quand le suivi des RR sera activé.)`); }
        if (sub.name === 'delier') { delete me.valo; this.pushProf(me); return reply('Compte Valorant délié.'); }
        if (sub.name === 'voir') { const t = o('membre') ? this.profiles[o('membre')] : me; if (!t || !t.valo) return reply('Aucun compte Valorant lié.');
          return reply({ embeds: [{ color: 0xff4655, title: `🎯 ${t.name}${t.valo.name ? ` · ${t.valo.name}#${t.valo.tag}` : ''}`, description: `Rang : **${({ iron: 'Fer', bronze: 'Bronze', silver: 'Argent', gold: 'Or', platinum: 'Platine', diamond: 'Diamant', ascendant: 'Ascendant', immortal: 'Immortel', radiant: 'Radiant' })[t.valo.rank] || t.valo.rank || '?'}**${t.valo.manual && !t.valo.name ? ' (déclaré)' : ` · ${t.valo.rr ?? '?'} RR`}\nBilan suivi : ${t.stats.valoW || 0} victoires / ${t.stats.valoL || 0} défaites` }] }); }
        const VR = ['iron', 'bronze', 'silver', 'gold', 'platinum', 'diamond', 'ascendant', 'immortal', 'radiant'], VN = { iron: 'Fer', bronze: 'Bronze', silver: 'Argent', gold: 'Or', platinum: 'Platine', diamond: 'Diamant', ascendant: 'Ascendant', immortal: 'Immortel', radiant: 'Radiant' };
        if (sub.name === 'classement') { const l = Object.values(this.profiles).filter(p => p.valo && p.valo.rank); return reply({ embeds: [{ color: 0xff4655, title: '🎯 Classement Valorant du serveur', description: l.sort((a, b) => (b.valo.elo || 0) - (a.valo.elo || 0) || VR.indexOf(b.valo.rank) - VR.indexOf(a.valo.rank)).map(p => `**${p.name}** · ${VN[p.valo.rank] || p.valo.rank}${p.valo.rr != null ? ` · ${p.valo.rr} RR` : ''} · ${p.stats.valoW || 0}V/${p.stats.valoL || 0}D`).join('\n') || 'Personne n\'a encore lié son compte (/valo lier).' }] }); }
      }
      if (d.name === 'test') { if (!isAdm) return reply('🔒 Réservé au boss.'); this._demoQ = null; const rep = await this.selfTest(opt(d, 'demo')); await reply(rep); const q = this._demoQ; this._demoQ = null; if (q && q.length) await this.runDemos(q, follow); return; }
      if (d.name === 'anniv') {
        const v = (opt(d, 'date') || '').trim(), m = v.match(/^(\d{1,2})\/(\d{1,2})$/); if (!m || +m[1] > 31 || +m[2] > 12 || +m[1] < 1 || +m[2] < 1) return reply('Date invalide : écris par exemple **14/03**.');
        me.bday = `${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}`; this.pushProf(me); return reply(`🎂 C'est noté : ton anniversaire est le **${me.bday}**. Le serveur te le souhaitera avec un cadeau !`);
      }
      if (d.name === 'duel') {
        const t = who(d); if (!t || t === 'bot' || t.id === me.id) return reply('Choisis un vrai adversaire 🙂'); const mise = Math.max(0, Math.min(500, Math.floor(+opt(d, 'mise') || 0)));
        if (mise > me.coins) return reply(`Tu n'as que ${me.coins} 🪙.`); const L = this.L(); L.dd = L.dd || {}; const id = Date.now().toString(36);
        L.dd[id] = { id, a: me.id, b: t.id, an: me.name, bn: t.name, mise, t: Date.now() }; this.save();
        this.played('duelD', 2);
        return reply({ content: `⚔️ <@${t.id}>, **${me.name}** te défie en duel de dés${mise ? ` pour **${mise} 🪙** chacun` : ''} ! Le plus gros lancer remporte ${mise ? 'la mise' : 'la gloire'}.`, allowed_mentions: { users: [t.id] },
          components: [{ type: 1, components: [{ type: 2, style: 3, label: 'Accepter', emoji: { name: '🎲' }, custom_id: `dd:${id}:1` }, { type: 2, style: 4, label: 'Refuser', custom_id: `dd:${id}:0` }] }] });
      }
      return null;
    },
    async liveButton(k, to, ok, me, reply, follow) {
      const L = this.L();
      if (k === 'hint') {
        const st = to === 'quiz' ? L.quiz : L.word; const active = st && (to === 'quiz' ? !st.done && Date.now() < st.until : !st.found && st.d === dayKey());
        if (!active) return reply({ content: '⌛ Trop tard, la réponse a été trouvée ou le temps est écoulé.', components: [] });
        st.hints = Math.min(3, (st.hints || 0) + 1); st.offer = null; this.save();
        return reply({ content: `💡 **Indice ${st.hints}/3** (demandé par ${me.name}) : ${this.hintText(to)}`, components: [] });
      }
      if (k === 'drop') {
        const D = L.drop; if (!D || D.id !== to || D.open) return follow({ content: 'Trop tard, le coffre a déjà été ouvert 😅', flags: 64 }); D.open = true;
        const p = me, r = Math.random(); let txt;
        if (r < 0.15) { const keys = Object.keys(FURN).filter(f => !FURN[f].ltd); const f = keys[rndInt(0, keys.length - 1)]; p.furn = p.furn || {}; p.furn[f] = (p.furn[f] || 0) + 1; txt = `${FURN[f].e} **${FURN[f].n}** pour sa chambre`; }
        else { const n = r < 0.4 ? rndInt(100, 150) : rndInt(20, 80); p.coins += n; txt = `**${n} 🪙**`; }
        this.pushProf(p); this.log('info', p.name, `ouvre le coffre mystère du serveur 🎁`);
        this.played('coffre');
        return reply({ embeds: [{ color: 0x3bd16f, title: '🎁 Coffre ouvert !', description: `<@${p.id}> a été le plus rapide et gagne ${txt} !` }], components: [] });
      }
      if (k === 'dd') {
        const D = (L.dd || {})[to]; if (!D) return follow({ content: '⌛ Ce duel a expiré.', flags: 64 }); if (me.id !== D.b) return follow({ content: 'Ce duel n\'est pas pour toi 😉', flags: 64 });
        delete L.dd[to]; if (ok !== '1') return reply({ content: `🏳️ **${D.bn}** refuse le duel de **${D.an}**.`, components: [] });
        const A = this.profiles[D.a], B = me; if (!A) return reply({ content: 'Duel annulé.', components: [] });
        if (D.mise && (A.coins < D.mise || B.coins < D.mise)) return reply({ content: `❌ Pas assez de 🪙 pour la mise de ${D.mise}.`, components: [] });
        let ra, rb; do { ra = rndInt(1, 100); rb = rndInt(1, 100); } while (ra === rb);
        const win = ra > rb ? A : B, lose = win === A ? B : A; if (D.mise) { win.coins += D.mise; lose.coins -= D.mise; } this.pushProf(A); this.pushProf(B);
        return reply({ content: `🎲 **${A.name}** lance **${ra}** · **${B.name}** lance **${rb}**\n🏆 **${win.name}** gagne${D.mise ? ` **${D.mise} 🪙**` : ''} !`, components: [], allowed_mentions: { parse: [] } });
      }
      return null;
    },
  });
}
