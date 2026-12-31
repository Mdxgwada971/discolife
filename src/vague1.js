// Discolife — vague 1 : récompense du jour + série, quêtes du jour, prime au parrain qui dure, objet limité de la semaine.
import { card, txt, sep, row, btn, gal, GIF } from './plus.js';
const parisDay = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(t)); // AAAA-MM-JJ
const dayBefore = d => parisDay(new Date(d + 'T12:00:00Z').getTime() - 864e5);
const DAILY = [50, 75, 100, 125, 150, 200, 400]; // jour 1 → jour 7 (le 7e = gros coffre), puis ça recommence
// quêtes possibles : clé, texte, objectif
const QUESTS = [['race', 'Jouer 1 Grand Prix', 1], ['click', 'Faire 2 tests de clic', 2], ['quiz', 'Trouver 1 bonne réponse à un quiz', 1], ['voc', 'Passer 30 min en vocal', 30],
  ['casino', 'Jouer 3 fois au casino', 3], ['pet', 'Faire 1 combat de pets', 1], ['duel', 'Lancer 1 duel', 1], ['msg', 'Envoyer 10 messages sur le serveur', 10], ['peche', 'Lancer 2 fois ta ligne avec /peche', 2]];
const LIMITED = [['❄️', 'Flocon de décembre'], ['🎅', 'Bonnet du Père Noël'], ['🦌', 'Renne doré'], ['🌟', 'Étoile filante'], ['🍾', 'Bouteille du Nouvel An'], ['💎', 'Diamant de La Maison'], ['🔥', 'Flamme éternelle'], ['👑', 'Couronne royale']];
const weekKeyP = () => { const d = new Date(parisDay() + 'T12:00:00Z'); const j = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - j); return d.toISOString().slice(0, 10); };

export function installVague1(House) {
  Object.assign(House.prototype, {
    // ---------------------------------------------------------------- récompense du jour
    async dailyClaim(p) {
      /* série /daily dans son propre champ p.dcl (p.daily sert aux défis du jour) ; reprise de l'ancienne série si elle existe */
      if (!p.dcl && p.daily && p.daily.last) p.dcl = { last: p.daily.last, n: p.daily.n || 1, best: p.daily.best || p.daily.n || 1 };
      const today = parisDay(), D = p.dcl; if (D && D.last === today) {
        return card(0x5865f2, [txt(`## ⏳ Déjà récupéré aujourd'hui`), txt(`Reviens demain pour le jour **${(D.n % 7) + 1}/7** de ta série 🔥 (série actuelle : **${D.n} j**)`)]);
      }
      const keep = D && D.last === dayBefore(today); const n = keep ? D.n + 1 : 1; const lost = D && !keep && D.n > 1 ? D.n : 0;
      const step = (n - 1) % 7, gain = DAILY[step]; p.dcl = { last: today, n, best: Math.max(n, (D && D.best) || 0) }; try { this.onboardStep(p.id, 'daily'); } catch (e) {} p.coins += gain; this.addXP(p, 15 + step * 5); this.pushProf(p); this.played('daily');
      const bar = DAILY.map((g, i) => i < step ? '🟩' : i === step ? '🎁' : '⬜').join('');
      return card(step === 6 ? 0xffd84a : 0x3bd16f, [txt(`## ${step === 6 ? '🎉 Jour 7 : GROS COFFRE !' : '🎁 Récompense du jour'}`), txt(`**${p.name}** gagne **+${gain} 🪙**\n${bar}\nSérie : **${n} jour${n > 1 ? 's' : ''}** 🔥${lost ? `\n-# Ta série de ${lost} jours s'est arrêtée… elle repart !` : ''}`), sep(), txt(`-# Demain : **+${DAILY[(step + 1) % 7]} 🪙** · rate un jour et la série repart à zéro`)], { allowed_mentions: { parse: [] } });
    },

    // ---------------------------------------------------------------- quêtes du jour (3 par jour, bonus si les 3 sont faites)
    questsOf(p) {
      const today = parisDay(); if (!p.quests || p.quests.day !== today) {
        let seed = [...(p.id + today)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7); const pool = [...QUESTS]; const list = [];
        while (list.length < 3) { seed = (seed * 1103515245 + 12345) >>> 0; const [k, t, g] = pool.splice(seed % pool.length, 1)[0]; list.push({ k, t, g, n: 0 }); }
        p.quests = { day: today, list, done: false };
      } return p.quests;
    },
    async questProg(uid, k, amt = 1) {
      const p = this.profiles[uid]; if (!p) return; const Q = this.questsOf(p); const q = Q.list.find(x => x.k === k && x.n < x.g); if (!q) return;
      q.n = Math.min(q.g, q.n + amt); if (q.n >= q.g) this.toUser(uid, { t: 'toast', text: `✅ Quête faite : ${q.t}` });
      if (!Q.done && Q.list.every(x => x.n >= x.g)) { Q.done = true; p.coins += 250; this.addXP(p, 60); this.played('quests'); this.toUser(uid, { t: 'toast', text: '🏆 Les 3 quêtes du jour sont faites : +250 🪙 !' });
        const ch = await this.chanId(/mini-jeux/i, 0); if (ch) await this.discord('POST', `/channels/${ch}/messages`, { content: `🏆 **${p.name}** a terminé ses 3 quêtes du jour : **+250 🪙** ! (\`/quetes\` pour voir les tiennes)`, allowed_mentions: { parse: [] } }); }
      this.pushProf(p);
    },
    questsCard(p) {
      const Q = this.questsOf(p);
      return card(0x4fe3ff, [txt('## 📜 Tes quêtes du jour'), txt(Q.list.map(q => `${q.n >= q.g ? '✅' : '▫️'} ${q.t} — **${Math.floor(q.n)}/${q.g}**`).join('\n')), sep(), txt(Q.done ? '🏆 Bonus de **250 🪙** déjà gagné aujourd\'hui. Nouvelles quêtes demain !' : '🎁 Termine les 3 pour gagner **+250 🪙** · nouvelles quêtes chaque jour à minuit')]);
    },

    // ---------------------------------------------------------------- prime au parrain : +200 si le filleul est encore là et actif 7 jours plus tard
    referralNote(inviter, newId) { const I = this.world.inv || (this.world.inv = {}); I.pend = I.pend || []; I.pend.push({ by: inviter, id: newId, at: Date.now() }); this.save(); },
    async referralTick() {
      const I = this.world.inv; if (!I || !I.pend || !I.pend.length) return; const keep = [];
      for (const r of I.pend) {
        if (Date.now() - r.at < 7 * 864e5) { keep.push(r); continue; }
        const p = this.profiles[r.id]; const here = !!(this.srv().mem || {})[r.id]; const active = p && ((p.lvl || 1) > 1 || (p.xp || 0) > 30 || (p.vocSec || 0) > 1800);
        if (here && active) { const q = this.liveProfile(r.by); q.coins += 200; this.addXP(q, 40); this.pushProf(q); this.toUser(r.by, { t: 'toast', text: `🔗 Ton filleul ${p.name} est resté actif une semaine : +200 🪙 !` });
          const ch = await this.chanId(/mini-jeux/i, 0); if (ch) await this.discord('POST', `/channels/${ch}/messages`, { content: `🔗 **${q.name}** touche **+200 🪙** : son filleul **${p.name}** est toujours là après une semaine 🎉`, allowed_mentions: { parse: [] } }); }
      }
      I.pend = keep; this.save();
    },

    // ---------------------------------------------------------------- objet limité de la semaine (10 exemplaires numérotés)
    limitedNow() { const w = this.world, wk = weekKeyP(); if (!w.lim || w.lim.wk !== wk) { const i = Math.floor(new Date(wk).getTime() / 6048e5) % LIMITED.length; w.lim = { wk, e: LIMITED[i][0], n: LIMITED[i][1], price: 500, max: 10, sold: [] }; this.save(); } return w.lim; },
    limitedCard() {
      const L = this.limitedNow(), left = L.max - L.sold.length;
      return card(0xb07cff, [txt(`## ${L.e} Objet limité de la semaine`), txt(`**${L.n}** · ${L.price} 🪙\nSeulement **${L.max} exemplaires numérotés** · il en reste **${left}**\nIl s'affiche dans ton \`/profil\` pour toujours. Nouvel objet chaque lundi.`), row(btn(left > 0 ? `Acheter (${left} restants)` : 'Épuisé', `lim:${L.wk}`, left > 0 ? 3 : 2, L.e, left <= 0))]);
    },
    async limitedBuy(p, wk, follow) {
      const L = this.limitedNow(); if (wk !== L.wk) return follow({ content: '⌛ Cet objet n\'est plus en vente, regarde celui de la semaine avec `/limite`.', flags: 64 });
      if (L.sold.includes(p.id)) return follow({ content: `Tu as déjà le ${L.e} n°${L.sold.indexOf(p.id) + 1} !`, flags: 64 });
      if (L.sold.length >= L.max) return follow({ content: '😢 Épuisé ! Reviens lundi pour le prochain.', flags: 64 });
      if (p.coins < L.price) return follow({ content: `💸 Il te faut ${L.price} 🪙 (tu en as ${p.coins}).`, flags: 64 });
      p.coins -= L.price; L.sold.push(p.id); p.lims = p.lims || []; const no = L.sold.length; p.lims.push({ e: L.e, n: L.n, no, wk: L.wk }); this.pushProf(p); this.save(); this.played('limited');
      await follow({ content: `${L.e} **${L.n} n°${no}/${L.max}** est à toi ! Il apparaît dans ton /profil.`, flags: 64 });
      const ch = await this.chanId(/mini-jeux/i, 0); if (ch) await this.discord('POST', `/channels/${ch}/messages`, { content: `${L.e} **${p.name}** s'offre le **${L.n} n°${no}/${L.max}** ! Plus que ${L.max - no} exemplaires → \`/limite\``, allowed_mentions: { parse: [] } });
    },

    // ---------------------------------------------------------------- branchements
    async vague1Command(d, me, reply) {
      if (d.name === 'daily') return reply(await this.dailyClaim(me));
      if (d.name === 'quetes') return reply(this.questsCard(me));
      if (d.name === 'limite') return reply(this.limitedCard());
      return null;
    },
    async vague1Button(k, to, me, follow) { if (k !== 'lim') return false; await this.limitedBuy(me, to, follow); return true; },
    async vague1Tick() { try { await this.referralTick(); } catch (e) { console.log('parrain', e); } },
  });
}
