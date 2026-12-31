// Discolife — mise à jour « cerveau » du jeu (décembre 2026) :
// 🧠 salle Quiz (salle gaming), 📅 défi cerveau du jour, 📖 album à collectionner, 🏙️ nouveaux quartiers de la ville,
// ⚡ tournoi réflexe (salle gaming), 🎤 quiz musique (studio, via la salle Quiz), ☃️ boules de neige depuis le jeu.
// Tout passe par les messages { t: 'mg', g: 'quiz' | 'defi' | 'album' | 'reflex' | 'neige', a, ... }.
import { QUIZ_LOGIQUE, QUIZ_ENIGMES, QUIZ_VRAIFAUX, QUIZ_EMOJI } from './banks.js';
import { CITY, EVENING } from './minigames.js';
import { FURN, PETS } from './social.js';
import { CARS, BADGES } from './house.js';

const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const norm = s => String(s || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’`.-]/g, ' ').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
const UNITS = / (minutes?|min|secondes?|sec|s|jours?|pas|ans?|cm2?|kg|euros?|centimes?|fois|oeufs?)$/;
function lev(a, b) { const m = a.length, n = b.length; if (!m) return n; if (!n) return m; let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; } return prev[n]; }
// bonne réponse : exacte (accents, unité en trop tolérés), ou une faute de frappe sur un mot long (jamais pour un nombre)
export function goodAnswer(v, answers) {
  const g = norm(v); if (!g) return false; const g2 = g.replace(UNITS, ''); const A = answers.map(norm);
  if (A.includes(g) || A.includes(g2)) return true;
  return A.some(a => !/\d/.test(a) && a.length >= 6 && lev(g, a) <= (a.length >= 10 ? 2 : 1));
}
const strip = s => String(s).replace(/\*\*/g, '');
const rnd = n => Math.floor(Math.random() * n);
const parisDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());

// ------------------------------------------------------------------ 🧠 salle Quiz
export const QUIZ_THEMES = { cerveau: '🧠 Cerveau', mix: '🎲 Un peu de tout', easy: '😄 Facile', logique: '🧩 Logique & QI', enigmes: '🕵️ Énigmes', emoji: '😀 Rébus emojis',
  vraifaux: '✅ Vrai ou faux', calcul: '🧮 Calcul mental', anagramme: '🔀 Anagrammes', musique: '🎵 Musique', cine: '🎬 Ciné & mangas', jv: '🎮 Jeux vidéo', sport: '⚽ Sport', geo: '🌍 Géographie', antilles: '🌴 Antilles', noel: '🎄 Noël' };
const Q_ROUNDS = 8, Q_TIME = 20000, Q_LOBBY = 15000;

// ------------------------------------------------------------------ 📅 défi cerveau du jour : 5 questions, les mêmes pour tout le monde
const DEFI_POOL = [...QUIZ_LOGIQUE, ...QUIZ_ENIGMES, ...QUIZ_EMOJI, ...QUIZ_VRAIFAUX];
const DEFI_LVLS = [1, 1, 2, 2, 3], DEFI_TIME = 30000;
function seeded(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; }; }
function defiQuestions(day) {
  const r = seeded('defi' + day), used = new Set();
  return DEFI_LVLS.map(l => { const pool = DEFI_POOL.map((q, i) => [q, i]).filter(([q, i]) => q[2] === l && !used.has(i) && !(String(q[0]).startsWith('✅❌') && r() < .6));
    const [q, i] = pool[Math.floor(r() * pool.length)]; used.add(i); return q; });
}

// ------------------------------------------------------------------ 📖 album à collectionner
const CAR_E = { citadine: '🚗', berline: '🚘', van: '🚐', suv: '🚙', pickup: '🛻', offroad: '🚙', classique: '🚗', muscle: '🏎️', sportive: '🏎️', jdm: '🏎️', supercar: '🏎️', electrique: '⚡', cabriolet: '🚗', rallye: '🏁', limousine: '🚖', hypercar: '🚀' };
const ALBUM_REWARD = { half: 60, full: 300 };

// ------------------------------------------------------------------ 🏙️ la ville continue : un deuxième quartier après le château… et la base spatiale
const CITY2 = [['🚉', 'Gare'], ['🏥', 'Hôpital'], ['🎭', 'Théâtre'], ['🏖️', 'Plage aménagée'], ['🏬', 'Centre commercial'], ['🎳', 'Bowling'],
  ['🏊', 'Piscine olympique'], ['🎪', 'Cirque'], ['🛫', 'Aéroport'], ['🌉', 'Grand pont'], ['🏝️', 'Île des fêtes'], ['🌌', 'Observatoire']];

// ------------------------------------------------------------------ ⚡ tournoi réflexe
const RX_ROUNDS = 5, RX_LOBBY = 20000;

export function installDisco2(House) {
  // la ville passe de 12 à 24 bâtiments (CITY est partagé avec minigames.js)
  if (CITY.length === 12) CITY.push(...CITY2);
  // la salle Quiz entre dans la rotation du jeu du soir
  if (!EVENING.some(e => e[0] === 'quiz')) EVENING.push(['quiz', '🧠 Salle Quiz', 'gaming']);

  const origMsg = House.prototype.mgMsg, origSync = House.prototype.mgSync, origView = House.prototype.mgView;
  House.prototype.mgMsg = async function (ws, a, p, m) {
    if (m && m.g === 'quiz') return this.quizRoomMsg(p, m);
    if (m && m.g === 'defi') return this.defiMsg(p, m);
    if (m && m.g === 'album') return this.albumMsg(p, m);
    if (m && m.g === 'reflex') return this.reflexMsg(p, m);
    if (m && m.g === 'neige') return this.neigeMsg(p, m);
    return origMsg.call(this, ws, a, p, m);
  };
  House.prototype.mgView = function (g) {
    if (g === 'quiz') return this.quizRoomView();
    if (g === 'defi') return this.defiView();
    if (g === 'reflex') return this.reflexView();
    return origView.call(this, g);
  };
  House.prototype.mgSync = function (ws) {
    const r = origSync.call(this, ws);
    for (const g of ['quiz', 'defi', 'reflex']) this.send(ws, { t: 'mg', g, s: this.mgView(g) });
    return r;
  };

  Object.assign(House.prototype, {
    // ================================================================ 🧠 salle Quiz
    quizRoomView() {
      const s = this.MG().quiz; if (!s) return null;
      const showQ = s.st === 'play' || s.st === 'reveal';
      return { id: s.id, st: s.st, t: s.t, round: s.round, rounds: s.rounds, theme: s.theme, label: QUIZ_THEMES[s.theme] || s.theme, by: s.by,
        q: showQ && s.q ? s.q.text : null, lvl: showQ && s.q ? s.q.lvl || 0 : 0, ans: (s.st === 'reveal' || s.st === 'end') && s.q ? s.q.show : null,
        found: s.found, players: Object.keys(s.sc), sc: s.sc, names: s.names, cancel: s.cancel || null };
    },
    quizRoomMsg(p, m) {
      const M = this.MG(); let s = M.quiz;
      if (m.a === 'join') {
        if (!s || s.st === 'end') {
          const theme = QUIZ_THEMES[m.theme] ? m.theme : 'cerveau', lvl = [1, 2, 3].includes(+m.lvl) ? +m.lvl : 0;
          s = M.quiz = { id: Date.now(), st: 'lobby', t: Date.now() + Q_LOBBY, round: 0, rounds: Q_ROUNDS, theme, lvl, by: p.name, sc: {}, names: {}, found: null, q: null };
          this.log('info', p.name, `ouvre la 🧠 salle Quiz (${QUIZ_THEMES[theme]}) : 15 s pour rejoindre !`, 'salle-gaming');
          setTimeout(() => this.quizRoomNext(s.id), Q_LOBBY);
        }
        if (!(p.id in s.sc)) { s.sc[p.id] = 0; s.names[p.id] = p.name; }
        return this.mgB('quiz');
      }
      if (m.a === 'guess') {
        if (!s || s.st !== 'play' || !(p.id in s.sc) || s.found) return; if (this.limited(p.id, 'qzr', 500)) return;
        if (goodAnswer(clean(m.v, 60), s.q.ans)) {
          s.found = p.id; const pts = Math.max(1, Math.ceil((s.t - Date.now()) / 4000)) + (s.q.lvl === 3 ? 2 : 0); s.sc[p.id] += pts;
          this.toUser(p.id, { t: 'toast', text: `✅ Bonne réponse ! +${pts} pts` }); this.quizRoomReveal(s);
        } else this.toUser(p.id, { t: 'toast', text: '❌ Pas ça…' });
      }
      if (m.a === 'skip' && s && s.st === 'play' && s.by === p.name && Object.keys(s.sc).length === 1) this.quizRoomReveal(s); // seul : passer la question
    },
    quizRoomNext(id) {
      const s = this.MG().quiz; if (!s || s.id !== id) return;
      if (s.st === 'lobby' && Date.now() < s.t - 150) { setTimeout(() => this.quizRoomNext(id), s.t - Date.now()); return; }
      if (s.round >= s.rounds) return this.quizRoomEnd(s);
      if (!s.round) this.played('quizroom', Object.keys(s.sc).length);
      let Q = null; for (let k = 0; k < 5 && !Q; k++) { try { Q = this.pickQ(s.theme, s.lvl); } catch (e) { console.log('quiz room pick', e); } }
      if (!Q) { s.st = 'end'; s.cancel = 'Pas de question disponible'; return this.mgB('quiz'); }
      s.q = { text: strip(Q[0]), ans: Q[1], show: strip(Q[1][0]), lvl: Q[2] || 0 };
      s.round++; s.found = null; s.st = 'play'; s.t = Date.now() + Q_TIME; this.mgB('quiz');
      const r = s.round; setTimeout(() => { if (s.st === 'play' && s.round === r) this.quizRoomReveal(s); }, Q_TIME);
    },
    quizRoomReveal(s) { s.st = 'reveal'; s.t = Date.now() + 4500; this.mgB('quiz'); setTimeout(() => this.quizRoomNext(s.id), 4500); },
    quizRoomEnd(s) {
      s.st = 'end'; const best = Object.entries(s.sc).sort((a, b) => b[1] - a[1]); const n = best.length;
      if (n && best[0][1] > 0) { const w = this.profiles[best[0][0]];
        if (w) { const k = this.mgPay(w, n >= 2 ? 40 : 15, 'quiz'); this.log('info', w.name, `gagne la 🧠 salle Quiz ! +${k} 🪙`, 'salle-gaming');
          if (n >= 3) this.announce(`🧠 **${w.name}** gagne la salle Quiz de Discolife (${QUIZ_THEMES[s.theme]}) avec **${best[0][1]} pts** contre ${n - 1} joueurs !`); } }
      if (n >= 2) for (const [id, sc] of best.slice(1)) if (sc > 0) { const q = this.profiles[id]; if (q) this.mgPay(q, 10, 'quiz'); }
      for (const [id, sc] of best) if (sc > 0) this.questProg(id, 'quiz').catch(() => {});
      this.mgB('quiz');
    },

    // ================================================================ 📅 défi cerveau du jour
    DEFI() { const w = this.world, d = parisDay(); if (!w.defi || w.defi.d !== d) w.defi = { d, res: {} }; return w.defi; },
    defiView() {
      const D = this.DEFI(); const done = Object.entries(D.res).filter(([, r]) => r.done);
      const top = done.sort((a, b) => b[1].ok - a[1].ok || a[1].ms - b[1].ms).slice(0, 10).map(([id, r]) => ({ id, n: (this.profiles[id] || {}).name || '?', ok: r.ok, ms: r.ms }));
      return { d: D.d, n: DEFI_LVLS.length, players: done.length, top, doneIds: done.map(([id]) => id) };
    },
    defiSendQ(p, r) {
      const qs = defiQuestions(this.DEFI().d), q = qs[r.i]; if (r.qi !== r.i || !r.t) { r.qi = r.i; r.t = Date.now(); } /* le chrono ne repart pas si on redemande la même question */
      this.toUser(p.id, { t: 'defiQ', i: r.i, n: qs.length, q: strip(q[0]), lvl: q[2], dl: r.t + DEFI_TIME, ok: r.ok });
    },
    defiMsg(p, m) {
      const D = this.DEFI(); let r = D.res[p.id];
      if (m.a === 'start') {
        if (r && r.done) return this.toUser(p.id, { t: 'defiEnd', ok: r.ok, n: DEFI_LVLS.length, ms: r.ms, gain: r.gain, already: true });
        if (!r) { r = D.res[p.id] = { i: 0, ok: 0, ms: 0, hist: [] }; this.save(); }
        return this.defiSendQ(p, r);
      }
      if (m.a === 'ans' || m.a === 'pass') {
        if (!r || r.done || this.limited(p.id, 'defi', 400)) return; const qs = defiQuestions(D.d), q = qs[r.i];
        const took = Date.now() - (r.t || Date.now()), late = took > DEFI_TIME + 3000;
        const ok = m.a === 'ans' && !late && goodAnswer(clean(m.v, 60), q[1]);
        if (ok) r.ok++; r.ms += Math.min(took, DEFI_TIME); r.hist.push(ok ? 1 : 0); r.i++;
        this.toUser(p.id, { t: 'defiR', ok, show: strip(q[1][0]), late });
        if (r.i >= qs.length) {
          r.done = true; const gain = r.ok * 10 + (r.ok === qs.length ? 30 : 0); r.gain = gain;
          if (gain) { p.coins += gain; this.addXP(p, Math.round(gain / 2)); this.pushProf(p); }
          this.played('defi'); this.save();
          this.toUser(p.id, { t: 'defiEnd', ok: r.ok, n: qs.length, ms: r.ms, gain, rank: this.defiView().top.findIndex(x => x.id === p.id) + 1 });
          if (r.ok === qs.length) this.log('info', p.name, `réussit le 📅 défi cerveau du jour sans faute (${(r.ms / 1000).toFixed(1)} s) !`, 'salle-gaming');
          this.mgB('defi');
        } else { this.save(); setTimeout(() => { const r2 = this.DEFI().res[p.id]; if (r2 === r && !r.done) this.defiSendQ(p, r); }, 1800); }
      }
    },

    // ================================================================ 📖 album
    albumPages(p) {
      const owned = new Set(p.owned || []), pets = new Set([p.pet, ...(p.petBox || [])].filter(Boolean).map(x => x.k)), furn = p.furn || {}, badges = new Set(p.badges || []);
      return [
        { k: 'cars', n: 'Voitures', e: '🚗', items: Object.entries(CARS).map(([k, [n, pr]]) => [CAR_E[k] || '🚗', n.charAt(0).toUpperCase() + n.slice(1), !pr || owned.has('car_' + k)]) },
        { k: 'pets', n: 'Animaux', e: '🐾', items: Object.entries(PETS).map(([k, v]) => [v.e, v.n, pets.has(k)]) },
        { k: 'furn', n: 'Meubles', e: '🛋️', items: Object.entries(FURN).map(([k, v]) => [v.e, v.n, (furn[k] || 0) > 0]) },
        { k: 'badges', n: 'Badges', e: '🏅', items: Object.entries(BADGES).map(([k, v]) => [v.split(' ')[0], v.split(' ').slice(1).join(' '), badges.has(k)]) },
      ].map(pg => { const have = pg.items.filter(x => x[2]).length, al = (p.album || {})[pg.k] || {}; return { ...pg, have, tot: pg.items.length, half: !!al.h, full: !!al.f }; });
    },
    albumMsg(p, m) {
      if (m.a === 'claim') {
        const pg = this.albumPages(p).find(x => x.k === m.k); if (!pg) return; p.album = p.album || {}; const al = p.album[pg.k] = p.album[pg.k] || {};
        if (m.lv === 'f' && pg.have >= pg.tot && !al.f) { al.f = 1; al.h = 1; p.coins += ALBUM_REWARD.full; this.addXP(p, 100); this.toUser(p.id, { t: 'boom' });
          this.toast(p.id, `📖 Page « ${pg.n} » complète ! +${ALBUM_REWARD.full} 🪙`); this.log('info', p.name, `complète la page ${pg.e} ${pg.n} de son album 📖 !`); this.announce(`📖 **${p.name}** complète la page **${pg.e} ${pg.n}** de son album Discolife !`); }
        else if (m.lv === 'h' && pg.have * 2 >= pg.tot && !al.h) { al.h = 1; p.coins += ALBUM_REWARD.half; this.toast(p.id, `📖 Moitié de la page « ${pg.n} » : +${ALBUM_REWARD.half} 🪙`); }
        else return this.toast(p.id, 'Pas encore assez d\'éléments pour cette récompense');
        this.pushProf(p); this.save();
      }
      this.toUser(p.id, { t: 'album', pages: this.albumPages(p), r: ALBUM_REWARD });
    },

    // ================================================================ ⚡ tournoi réflexe
    reflexView() {
      const s = this.MG().reflex; if (!s) return null;
      return { id: s.id, st: s.st, t: s.t, round: s.round, rounds: s.rounds, players: Object.keys(s.sc), sc: s.sc, names: s.names, last: s.last || null, cancel: s.cancel || null };
    },
    reflexMsg(p, m) {
      const M = this.MG(); let s = M.reflex;
      if (m.a === 'join') {
        if (!s || s.st === 'end') {
          s = M.reflex = { id: Date.now(), st: 'lobby', t: Date.now() + RX_LOBBY, round: 0, rounds: RX_ROUNDS, sc: {}, names: {}, clicks: {} };
          this.log('info', p.name, 'lance un ⚡ tournoi réflexe en salle gaming : 20 s pour rejoindre !', 'salle-gaming');
          setTimeout(() => this.reflexNext(s.id), RX_LOBBY);
        }
        if (!(p.id in s.sc)) { s.sc[p.id] = 0; s.names[p.id] = p.name; } return this.mgB('reflex');
      }
      if (m.a === 'tap') {
        if (!s || !(p.id in s.sc) || (s.st !== 'ready' && s.st !== 'go') || (p.id in s.clicks)) return;
        if (s.st === 'ready') { s.clicks[p.id] = -1; this.toUser(p.id, { t: 'toast', text: '🚫 Trop tôt ! Faux départ pour cette manche' }); }
        else s.clicks[p.id] = Date.now() - s.goT;
        if (Object.keys(s.clicks).length >= Object.keys(s.sc).length && s.st === 'go') this.reflexRoundEnd(s);
      }
    },
    reflexNext(id) {
      const s = this.MG().reflex; if (!s || s.id !== id) return;
      if (s.st === 'lobby') { if (Object.keys(s.sc).length < 2) { s.st = 'end'; s.cancel = 'Il faut au moins 2 joueurs'; return this.mgB('reflex'); } this.played('reflex', Object.keys(s.sc).length); }
      if (s.round >= s.rounds) return this.reflexEnd(s);
      s.round++; s.clicks = {}; s.st = 'ready'; s.t = 0; this.mgB('reflex');
      const r = s.round, wait = 1800 + rnd(3200);
      setTimeout(() => { if (s.st !== 'ready' || s.round !== r) return; s.st = 'go'; s.goT = Date.now(); s.t = s.goT + 3000; this.mgB('reflex');
        setTimeout(() => { if (s.st === 'go' && s.round === r) this.reflexRoundEnd(s); }, 3000); }, wait);
    },
    reflexRoundEnd(s) {
      const ids = Object.keys(s.sc), ok = ids.filter(id => s.clicks[id] > 0).sort((a, b) => s.clicks[a] - s.clicks[b]);
      ok.forEach((id, i) => { s.sc[id] += Math.max(1, ids.length - i); });
      s.last = ok.slice(0, 5).map(id => ({ n: s.names[id], ms: s.clicks[id] })); s.st = 'reveal'; s.t = Date.now() + 3500; this.mgB('reflex');
      setTimeout(() => this.reflexNext(s.id), 3500);
    },
    reflexEnd(s) {
      s.st = 'end'; const best = Object.entries(s.sc).sort((a, b) => b[1] - a[1]);
      if (best.length && best[0][1] > 0) { const w = this.profiles[best[0][0]]; if (w) { const k = this.mgPay(w, 35, 'reflex'); this.log('info', w.name, `gagne le ⚡ tournoi réflexe ! +${k} 🪙`, 'salle-gaming');
        if (best.length >= 3) this.announce(`⚡ **${w.name}** gagne le tournoi réflexe de Discolife contre ${best.length - 1} joueurs !`); } }
      for (const [id, sc] of best.slice(1)) if (sc > 0) { const q = this.profiles[id]; if (q) this.mgPay(q, 8, 'reflex'); }
      this.mgB('reflex');
    },

    // ================================================================ ☃️ boules de neige depuis le jeu (même bataille que /boule-de-neige)
    async neigeMsg(p, m) {
      if (typeof this.snowThrow !== 'function') return; const target = this.profiles[m.id]; if (!target) return; if (this.limited(p.id, 'neigeg', 1500)) return;
      const r = await this.snowThrow(p, target); const raw = typeof r === 'string' ? r : (r && r.content) || '';
      const text = strip(raw.split('\n')[0]).replace(/<@!?(\d+)>/g, (x, id) => (this.profiles[id] || {}).name || 'quelqu\'un');
      this.toast(p.id, text); const hit = /^❄️/.test(text), threw = hit || /^💨/.test(text);
      if (threw) { this.bcast({ t: 'fx', id: target.id, k: hit ? '❄️' : '💨' }); this.log('info', p.name, text.replace(/^\S+\s+/, '').replace(p.name, '').trim().slice(0, 120) || 'lance une boule de neige'); }
      if (hit) this.toast(target.id, `❄️ ${p.name} t'a touché avec une boule de neige ! Riposte depuis son profil 😤`);
    },
  });
}
