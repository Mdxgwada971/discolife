// Discolife — vague 3 : bilan de l'année (/bilan + grand post du 31 décembre), réveillon en vocal,
// tournoi du week-end (clic + course, meilleurs temps du samedi 14 h au dimanche 20 h).
import { card, txt, sep, gal, GIF } from './plus.js';

const BASE = 'https://discolife.warren-molongo.workers.dev';
const FEU = BASE + '/gifs/feux.gif', BILAN = BASE + '/gifs/bilan.gif';
const parts = (t = Date.now()) => { const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false }).formatToParts(new Date(t)); const o = {}; for (const p of f) o[p.type] = p.value; return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, min: +o.minute, wd: o.weekday }; };
const dayKey = t => { const p = parts(t); return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`; };
const hrs = s => Math.floor((s || 0) / 3600);
const fmt = (g, ms) => g === 'clic' ? `${ms} ms` : `${(ms / 1000).toFixed(2)} s`;
const MED = ['🥇', '🥈', '🥉', '4.', '5.'];

// titre de l'année selon le point fort du joueur
function yearTitle(p) {
  const s = p.stats || {}, c = [
    [hrs(p.vocSec) * 6, '🎙️ Pilier du vocal'], [(s.msgs || 0) / 25, '💬 Âme du tchat'], [(s.races || 0) * 2, '🏎️ Fou du volant'],
    [(s.duels || 0) * 2, '⚔️ Duelliste'], [(s.daily || 0) * 3, '📅 Toujours au rendez-vous'], [(s.songs || 0) * 2, '🎵 Mélomane'],
    [(p.lims || []).length * 15, '💎 Collectionneur'], [(p.coins || 0) / 300, '🪙 Grand trésorier'],
  ].sort((a, b) => b[0] - a[0]);
  return c[0][0] > 0 ? c[0][1] : '🌱 Nouvelle recrue';
}

export function installVague3(House) {
  Object.assign(House.prototype, {
    // ---------------------------------------------------------------- bilan perso
    bilanCard(p) {
      const s = p.stats || {}, y = parts().y, L = [];
      if (p.vocSec) L.push(`🎙️ **${hrs(p.vocSec)} h** en vocal${p.vocChests ? ` · ${p.vocChests} coffre${p.vocChests > 1 ? 's' : ''}` : ''}`);
      if (s.msgs) L.push(`💬 **${s.msgs}** messages`);
      if (s.races) L.push(`🏎️ **${s.races}** courses${s.raceBest ? ` · record ${fmt('course', s.raceBest)}` : ''}`);
      if (s.clickBest) L.push(`⚡ Meilleur réflexe : **${s.clickBest} ms**`);
      if (s.duels) L.push(`⚔️ **${s.duels}** duels`);
      if (s.daily) L.push(`📅 **${s.daily}** récompenses du jour récupérées`);
      if (s.songs) L.push(`🎵 **${s.songs}** musiques lancées`);
      if ((p.lims || []).length) L.push(`💎 **${p.lims.length}** objet${p.lims.length > 1 ? 's' : ''} rare${p.lims.length > 1 ? 's' : ''} : ${p.lims.slice(0, 8).map(x => x.e).join(' ')}`);
      L.push(`🪙 **${p.coins || 0}** pièces · ⭐ niveau ${p.lvl || 1}`);
      const all = Object.values(this.profiles || {}).filter(x => x.vocSec || (x.stats && x.stats.msgs));
      const rank = all.sort((a, b) => ((b.vocSec || 0) / 60 + ((b.stats || {}).msgs || 0)) - ((a.vocSec || 0) / 60 + ((a.stats || {}).msgs || 0))).findIndex(x => x.id === p.id);
      return card(0xb07cff, [gal(BILAN), txt(`## 🎆 Ton bilan ${y} à La Maison`), txt(`Ton titre de l'année : **${yearTitle(p)}**`), sep(), txt(L.join('\n')), sep(),
        txt(rank >= 0 ? `🏠 Tu es **n°${rank + 1}** sur ${all.length} pour l'activité (vocal + messages).` : '🏠 Viens en vocal et dans le tchat pour apparaître au classement !'),
        txt('-# Le grand bilan du serveur sort le 31 décembre à 19 h dans #annonces. Être en vocal à minuit le 1er janvier = badge 🎆 Réveillon.')]);
    },

    // ---------------------------------------------------------------- grand bilan du serveur (31 déc. 19 h)
    async bilanTick() {
      const p = parts(), X = this.X(), key = 'bilan' + p.y; if (p.m !== 12 || p.d !== 31 || p.h < 19 || X[key]) return;
      X[key] = 1; this.save();
      const all = Object.values(this.profiles || {}), top = (f, n = 3) => all.filter(x => f(x) > 0).sort((a, b) => f(b) - f(a)).slice(0, n);
      const low = (f, n = 3) => all.filter(x => f(x) > 0).sort((a, b) => f(a) - f(b)).slice(0, n);
      const line = (arr, f) => arr.length ? arr.map((x, i) => `${MED[i]} ${x.name} · ${f(x)}`).join('\n') : '—';
      const P = this.world.plays || {}, games = Object.values(P).reduce((a, x) => a + (x.t || 0), 0);
      const fav = Object.entries(P).sort((a, b) => (b[1].t || 0) - (a[1].t || 0))[0];
      const vocH = Math.round(all.reduce((a, x) => a + (x.vocSec || 0), 0) / 3600), msgs = all.reduce((a, x) => a + ((x.stats || {}).msgs || 0), 0);
      const blocks = [gal(BILAN), txt(`# 🎆 Le bilan ${p.y} de La Maison`),
        txt(`**${all.length}** membres ont joué · **${games}** parties lancées · **${vocH} h** de vocal · **${msgs}** messages${fav ? `\nLe jeu de l'année : **${fav[0]}** (${fav[1].t} parties)` : ''}`), sep(),
        txt('### 🎙️ Piliers du vocal\n' + line(top(x => x.vocSec || 0), x => `${hrs(x.vocSec)} h`)),
        txt('### 💬 Âmes du tchat\n' + line(top(x => (x.stats || {}).msgs || 0), x => `${x.stats.msgs} messages`)),
        txt('### 🏎️ Pilotes les plus rapides\n' + line(low(x => (x.stats || {}).raceBest || 0), x => fmt('course', x.stats.raceBest))),
        txt('### ⚡ Meilleurs réflexes\n' + line(low(x => (x.stats || {}).clickBest || 0), x => `${x.stats.clickBest} ms`)),
        txt('### 🪙 Plus grosses fortunes\n' + line(top(x => x.coins || 0), x => `${x.coins} 🪙`)), sep(),
        txt('🎁 Les 3 piliers du vocal gagnent **1000 / 600 / 300 🪙**. Tape **/bilan** pour voir ton bilan perso !\n🎆 Rendez-vous en vocal à minuit : tous ceux qui y sont gagnent le badge **Réveillon** + 300 🪙.')];
      top(x => x.vocSec || 0).forEach((x, i) => { x.coins += [1000, 600, 300][i]; this.pushProf(x); });
      const ch = await this.chanId(/annonce/i, 0) || await this.chanId(/g[ée]n[ée]ral/i, 0);
      if (ch) await this.discord('POST', `/channels/${ch}/messages`, { ...card(0xb07cff, blocks), allowed_mentions: { parse: [] } });
    },

    // ---------------------------------------------------------------- réveillon : en vocal à minuit
    async reveillonTick() {
      const p = parts(), X = this.X(), key = 'ny' + p.y; if (p.m !== 1 || p.d !== 1 || p.h !== 0 || p.min > 20 || X[key]) return;
      X[key] = 1; this.save();
      const S = this.srv(), afk = this.world.afkCh || null, names = [];
      for (const [uid, v] of Object.entries(S.voice || {})) {
        if (!v || !v.ch || v.ch === afk) continue; const m = (S.mem || {})[uid]; if (m && m.bot) continue;
        const q = this.liveProfile(uid); q.coins += 300; q.lims = q.lims || []; q.lims.push({ e: '🎆', n: `Réveillon ${p.y - 1}`, no: 0, wk: 'ny' + p.y }); this.pushProf(q); names.push(q.name);
      }
      const ch = await this.chanId(/annonce/i, 0) || await this.chanId(/g[ée]n[ée]ral/i, 0);
      if (ch) await this.discord('POST', `/channels/${ch}/messages`, { ...card(0xffd84a, [gal(FEU), txt(`# 🎆 Bonne année ${p.y} à toute La Maison !`),
        txt(names.length ? `Ils étaient en vocal à minuit 🥂 badge **Réveillon** + 300 🪙 :\n${names.join(', ')}` : 'Merci à tous pour cette année. Que 2027 soit encore plus folle ici !'),
        txt('-# Nouvelle année = nouvelle saison, nouveaux records à battre. Tape /saison pour démarrer.')]), allowed_mentions: { parse: [] } });
    },

    // ---------------------------------------------------------------- tournoi du week-end
    tourneyNow(t = Date.now()) {
      const p = parts(t); const on = (p.wd === 'Sat' && p.h >= 14) || (p.wd === 'Sun' && p.h < 20);
      if (!on) return null; const satKey = p.wd === 'Sat' ? dayKey(t) : dayKey(t - 864e5); return satKey;
    },
    tourneyCheck(uid, game, ms) {
      const k = this.tourneyNow(); if (!k || !(ms > 0)) return; const T = this.world.tourney = this.world.tourney || {};
      if (T.k !== k) { T.k = k; T.best = { clic: {}, course: {} }; T.paid = false; }
      const b = T.best[game]; if (!b) return; const p = this.liveProfile(uid);
      if (!b[uid] || ms < b[uid].ms) { const before = this.tourneyTop(game).findIndex(x => x.id === uid); b[uid] = { ms, n: p.name }; this.save();
        const after = this.tourneyTop(game).findIndex(x => x.id === uid); if (after === 0 && before !== 0) this.toUser(uid, { t: 'toast', text: `🏆 Tu prends la tête du tournoi du week-end (${game === 'clic' ? 'réflexe' : 'course'}) avec ${fmt(game, ms)} !` }); }
    },
    tourneyTop(game, n = 3) { const T = this.world.tourney; if (!T || !T.best || !T.best[game]) return []; return Object.entries(T.best[game]).map(([id, x]) => ({ id, ...x })).sort((a, b) => a.ms - b.ms).slice(0, n); },
    tourneyCard() {
      const k = this.tourneyNow(), T = this.world.tourney;
      const show = g => { const t = (T && T.k === k) ? this.tourneyTop(g, 5) : []; return t.length ? t.map((x, i) => `${MED[i]} ${x.n} · ${fmt(g, x.ms)}`).join('\n') : 'Personne encore. Fonce !'; };
      return card(0xff5a7a, [txt('## 🏆 Tournoi du week-end'), txt(k ? 'En cours jusqu\'à **dimanche 20 h**. Ton meilleur temps compte, rejoue autant que tu veux !' : 'Prochain tournoi **samedi 14 h → dimanche 20 h**.'), sep(),
        txt('### ⚡ Réflexe (test de clic)\n' + show('clic')), txt('### 🏎️ Grand Prix\n' + show('course')), sep(),
        txt('🎁 Par jeu : **800 / 500 / 300 🪙** + badge 🏆 pour le 1er. Joue dans Discolife (bouton Activité ou le site).')]);
    },
    async tourneyTick() {
      const X = this.X(), k = this.tourneyNow(), T = this.world.tourney;
      if (k && X.tourneyOpen !== k) { X.tourneyOpen = k; this.save(); const ch = await this.chanId(/mini-jeux/i, 0) || await this.chanId(/annonce/i, 0);
        if (ch) await this.discord('POST', `/channels/${ch}/messages`, { ...this.tourneyCard(), allowed_mentions: { parse: [] } }); }
      if (!k && T && T.k && !T.paid) { T.paid = true; this.save(); const blocks = [txt('## 🏁 Fin du tournoi du week-end')];
        for (const g of ['clic', 'course']) { const t = this.tourneyTop(g); t.forEach((x, i) => { const q = this.liveProfile(x.id); q.coins += [800, 500, 300][i]; if (!i) { q.lims = q.lims || []; q.lims.push({ e: '🏆', n: `Champion ${g === 'clic' ? 'réflexe' : 'Grand Prix'} du ${T.k}`, no: 0, wk: 't' + T.k }); } this.pushProf(q); });
          blocks.push(txt(`### ${g === 'clic' ? '⚡ Réflexe' : '🏎️ Grand Prix'}\n` + (t.length ? t.map((x, i) => `${MED[i]} ${x.n} · ${fmt(g, x.ms)} · +${[800, 500, 300][i]} 🪙`).join('\n') : 'Aucun participant.'))); }
        blocks.push(txt('-# Prochain tournoi samedi prochain 14 h.'));
        const ch = await this.chanId(/mini-jeux/i, 0) || await this.chanId(/annonce/i, 0); if (ch) await this.discord('POST', `/channels/${ch}/messages`, { ...card(0xff5a7a, blocks), allowed_mentions: { parse: [] } }); }
    },

    async vague3Command(d, me, reply) {
      if (d.name === 'bilan') return reply(this.bilanCard(me));
      if (d.name === 'tournoi') return reply(this.tourneyCard());
      return null;
    },
    async vague3Tick() { for (const f of ['bilanTick', 'reveillonTick', 'tourneyTick']) { try { await this[f](); } catch (e) { console.log('vague3', f, e); } } },
  });
  // le tournoi écoute les mêmes résultats que les défis
  const orig = House.prototype.challengeCheck;
  House.prototype.challengeCheck = async function (uid, game, ms) { try { this.tourneyCheck(uid, game, ms); } catch (e) { console.log('tournoi', e); } return orig.call(this, uid, game, ms); };
}
