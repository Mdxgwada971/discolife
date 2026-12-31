// Discolife — Noël, vague 3 : bataille de boules de neige (/boule-de-neige), classement de l'hiver et récompenses le 6 janvier.
import { card, txt, sep, gal, GIF } from './plus.js';
import { xmasSeason } from './noel.js';

const CD = 2 * 60e3, MAX_DAY = 30, SAME_MAX = 5, HIT = 0.6, PTS_COINS = 4, PRIZES = [500, 300, 150];
const parisDay = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(t));
const HIT_TXT = ['en plein dans le dos ❄️💥', 'en pleine tête 🤯', 'pile dans le cou, ça glace 🥶', 'sur les fesses, la honte 🍑❄️', 'en pleine figure, gros fou rire 😂'];
const MISS_TXT = ['esquive comme un ninja 🥷', 'se cache derrière un sapin 🎄', 'attrape la boule au vol 🧤', 'glisse et la boule passe au-dessus 🛷', 'utilise le Père Noël comme bouclier 🎅'];
const pick = a => a[Math.floor(Math.random() * a.length)];

export function installNoel3(House) {
  Object.assign(House.prototype, {
    SNOW() { const X = this.X(), y = new Date().getUTCMonth() === 0 ? new Date().getUTCFullYear() - 1 : new Date().getUTCFullYear(); if (!X.snow || X.snow.y !== y) X.snow = { y, sc: {}, done: false }; return X.snow; },
    snowBoard(n = 10) { const S = this.SNOW(); return Object.entries(S.sc).filter(([, v]) => v.hit > 0).sort((a, b) => b[1].hit - a[1].hit || a[1].thrown - b[1].thrown).slice(0, n); },
    snowBoardCard(me) {
      const top = this.snowBoard(), md = ['🥇', '🥈', '🥉'], mine = this.SNOW().sc[me.id];
      return card(0x9fd8ff, [txt('## ❄️ Bataille de boules de neige'), txt(top.length ? top.map(([id, v], i) => `${md[i] || `**${i + 1}.**`} **${(this.profiles[id] || {}).name || '?'}** · ${v.hit} touché${v.hit > 1 ? 's' : ''}`).join('\n') : 'Personne n\'a encore touché personne… lance la première boule avec `/boule-de-neige membre:@quelqu\'un` !'),
        sep(), txt(`${mine ? `Toi : **${mine.hit}** touchés · ${mine.taken || 0} reçus\n` : ''}-# Une boule toutes les 2 min (30 par jour) · ${PTS_COINS} 🪙 par touche · le **6 janvier à 20 h**, le podium gagne **${PRIZES.join(' / ')} 🪙**`)]);
    },
    async snowThrow(me, target, chId) {
      if (!target) return this.snowBoardCard(me); /* le podium reste visible même après la saison */
      if (!xmasSeason()) return 'La neige a fondu ☀️ Rendez-vous en décembre pour la prochaine bataille !';
      if (this.SNOW().done) return '☃️ La bataille de cette année est terminée ! Regarde le podium avec `/boule-de-neige`.';
      if (target === 'bot') return '🤖 Le bot a un bouclier anti-neige. Vise un humain !';
      if (target.id === me.id) return '🤨 Tu ne peux pas te lancer une boule de neige à toi-même.';
      const S = this.SNOW(), day = parisDay(); const a = S.sc[me.id] = S.sc[me.id] || { hit: 0, thrown: 0, taken: 0 };
      if (a.day !== day) { a.day = day; a.today = 0; a.on = {}; }
      if (a.today >= MAX_DAY) return `🧤 Tu as les mains gelées : **${MAX_DAY} boules** aujourd'hui, c'est le maximum. Reviens demain !`;
      if ((a.on[target.id] || 0) >= SAME_MAX) return `😅 Laisse **${target.name}** respirer, tu l'as déjà visé ${SAME_MAX} fois aujourd'hui. Choisis quelqu'un d'autre !`;
      const wait = CD - (Date.now() - (a.last || 0)); if (wait > 0) return `⏳ Tu fabriques ta prochaine boule… encore **${Math.ceil(wait / 1000)} s**.`;
      a.last = Date.now(); a.today++; a.thrown++; a.on[target.id] = (a.on[target.id] || 0) + 1;
      const hit = Math.random() < HIT; let line;
      if (hit) { a.hit++; const b = S.sc[target.id] = S.sc[target.id] || { hit: 0, thrown: 0, taken: 0 }; b.taken = (b.taken || 0) + 1; me.coins += PTS_COINS; this.addXP(me, 3); this.pushProf(me);
        line = `❄️ **${me.name}** touche <@${target.id}> ${pick(HIT_TXT)} · **+${PTS_COINS} 🪙** (${a.hit} touché${a.hit > 1 ? 's' : ''})`; }
      else line = `💨 **${me.name}** lance une boule sur <@${target.id}>… qui ${pick(MISS_TXT)}`;
      this.save(); this.played('neige');
      return { content: `${line}\n-# Riposte avec \`/boule-de-neige\` · classement : \`/boule-de-neige\` sans membre`, allowed_mentions: { parse: [] } };
    },
    async snowPrizes() {
      const S = this.SNOW(); if (S.done) return; S.done = true; this.save(); const top = this.snowBoard(3); if (!top.length) return;
      const md = ['🥇', '🥈', '🥉'], lines = [];
      top.forEach(([id, v], i) => { const p = this.liveProfile(id); p.coins += PRIZES[i]; p.lims = p.lims || []; if (i === 0) p.lims.push({ e: '☃️', n: `Roi de la bataille de neige ${S.y}`, no: 0, wk: 'snow' + S.y }); this.pushProf(p); lines.push(`${md[i]} **${p.name}** · ${v.hit} touchés · **+${PRIZES[i]} 🪙**${i === 0 ? ' + l\'objet **☃️ Roi de la bataille de neige**' : ''}`); });
      this.save(); const ch = await this.chanId(/mini-jeux/i, 0); if (!ch) return;
      await this.discord('POST', `/channels/${ch}/messages`, card(0x9fd8ff, [gal(GIF.noel), txt('# ☃️ Fin de la bataille de boules de neige !'), txt(lines.join('\n')), sep(), txt('-# Merci à tous les lanceurs, rendez-vous en décembre prochain ❄️')]));
    },
    async noel3Tick() {
      // 6 janvier 20 h (Paris) : récompenses du podium
      const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false }).formatToParts(new Date()); const o = {}; for (const p of f) o[p.type] = +p.value;
      if (o.month === 1 && (o.day > 6 || (o.day === 6 && o.hour % 24 >= 20)) && o.day < 20) await this.snowPrizes();
    },
  });
}
