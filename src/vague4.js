// Discolife — vague 4 : pêche aux Antilles (/peche, /aquarium, collection de 20 espèces)
// et grande enchère du week-end (vendredi 18 h → samedi 21 h, un objet unique, boutons pour enchérir).
import { card, txt, sep, row, btn } from './plus.js';

// [id, emoji, nom, rareté, valeur de revente]
const FISH = [
  ['sardine', '🐟', 'Sardine', 0, 8], ['balaou', '🐟', 'Balaou', 0, 10], ['coulirou', '🐟', 'Coulirou', 0, 10], ['vivaneau', '🐠', 'Vivaneau rouge', 0, 14],
  ['chirurgien', '🐠', 'Poisson-chirurgien', 0, 12], ['crabe', '🦀', 'Crabe de terre', 0, 12],
  ['carangue', '🐟', 'Carangue', 1, 30], ['perroquet', '🐠', 'Poisson-perroquet', 1, 35], ['lambi', '🐚', 'Lambi', 1, 40], ['poulpe', '🐙', 'Chatrou (poulpe)', 1, 38],
  ['thazard', '🐟', 'Thazard', 1, 32], ['langouste', '🦞', 'Langouste', 2, 90], ['dorade', '🐡', 'Daurade coryphène', 2, 80], ['barracuda', '🐊', 'Barracuda', 2, 100],
  ['espadon', '🗡️', 'Espadon', 3, 220], ['thon', '🐟', 'Thon jaune', 3, 180], ['raie', '🪼', 'Raie léopard', 3, 200],
  ['marlin', '🐋', 'Marlin bleu', 4, 600], ['requin', '🦈', 'Requin-baleine (photo !)', 4, 700], ['tresor', '💰', 'Coffre de pirate', 4, 900],
];
const RAR = [['Commun', 62, '⚪'], ['Peu commun', 25, '🟢'], ['Rare', 9, '🔵'], ['Épique', 3.3, '🟣'], ['Légendaire', 0.7, '🟡']];
const JUNK = [['🥾', 'une vieille basket'], ['🍾', 'une bouteille à la mer'], ['🌿', 'des algues'], ['🧦', 'une chaussette mouillée']];
const CD = 20 * 60e3; // une ligne toutes les 20 min

function pick(bonus = 0) {
  if (Math.random() < 0.08) return null; // bredouille / déchet
  // tirage du plus rare au plus commun (un aquarium bien rempli aide un peu pour les rares)
  const r = Math.random() * 100; let tier = 0, acc = 0;
  for (let i = RAR.length - 1; i >= 0; i--) { acc += RAR[i][1] + (i >= 2 ? bonus : 0); if (r < acc) { tier = i; break; } }
  const pool = FISH.filter(f => f[3] === tier); return pool[Math.floor(Math.random() * pool.length)];
}

// objets uniques mis aux enchères (un par semaine, en boucle)
const AUCTION = [['👑', 'Couronne de La Maison'], ['🦄', 'Licorne dorée'], ['🌋', 'Cœur de volcan'], ['🛸', 'Soucoupe du boss'], ['🐉', 'Œuf de dragon'], ['🎷', 'Saxo du zouk'], ['🏝️', 'Île privée'], ['🗿', 'Totem ancien']];
const STEPS = [50, 100, 250];
const parts = (t = Date.now()) => { const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short', hour: '2-digit', hour12: false }).formatToParts(new Date(t)); const o = {}; for (const p of f) o[p.type] = p.value; return { wd: o.weekday, h: +o.hour % 24 }; };
const isoWeek = (t = Date.now()) => { const d = new Date(t); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7)); const y = new Date(Date.UTC(d.getUTCFullYear(), 0, 1)); return d.getUTCFullYear() + '-' + Math.ceil(((d - y) / 864e5 + 1) / 7); };

export function installVague4(House) {
  Object.assign(House.prototype, {
    // ---------------------------------------------------------------- pêche
    fishCast(p) {
      const now = Date.now(); p.fish = p.fish || { col: {}, n: 0, t: 0 }; const F = p.fish;
      if (now - F.t < CD) { const m = Math.ceil((CD - (now - F.t)) / 60e3); return card(0x3fb6c9, [txt(`🎣 Ta ligne sèche encore… Relance dans **${m} min**.`), txt(`-# ${Object.keys(F.col).length}/${FISH.length} espèces dans ton aquarium · /aquarium`)]); }
      { const dF = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date()); if (F.day !== dF) { F.day = dF; F.dn = 0; } if (F.dn >= 15) return card(0x3fb6c9, [txt('🎣 Tu as déjà lancé ta ligne 15 fois aujourd\'hui : les poissons se reposent ! Reviens demain.'), txt(`-# ${Object.keys(F.col).length}/${FISH.length} espèces dans ton aquarium · /aquarium`)]); F.dn++; } /* 15 lancers par jour */
      F.t = now; F.n++; const f = pick(Math.min(1, Object.keys(F.col).length / 20)); this.questProg && this.questProg(p.id, 'peche').catch(() => {});
      if (!f) { const j = JUNK[Math.floor(Math.random() * JUNK.length)]; let bonus = '';
        if (j[0] === '🍾') { const c = 20 + Math.floor(Math.random() * 60); p.coins += c; bonus = `\nDedans, un petit mot : « bonne pêche ! » et **${c} 🪙**.`; }
        this.pushProf(p); this.save(); return card(0x9aa0b8, [txt(`🎣 Tu remontes… ${j[0]} **${j[1]}**.${bonus}`), txt('-# Retente ta chance dans 20 min.')]); }
      const [id, e, n, t, v] = f, first = !F.col[id]; F.col[id] = (F.col[id] || 0) + 1; this.addXP(p, 5 + t * 10); this.played('peche');
      const done = Object.keys(F.col).length === FISH.length && !F.done; let extra = '';
      if (done) { F.done = true; p.coins += 2000; p.lims = p.lims || []; p.lims.push({ e: '🐠', n: 'Maître pêcheur', no: 0, wk: 'fish' }); extra = '\n🏆 **Collection complète !** +2000 🪙 et le badge 🐠 Maître pêcheur !'; }
      this.pushProf(p); this.save();
      if (t >= 3) this.chanId(/mini-jeux/i, 0).then(ch => ch && this.discord('POST', `/channels/${ch}/messages`, { content: `🎣 ${RAR[t][2]} **${p.name}** vient de pêcher ${e} **${n}** (${RAR[t][0].toLowerCase()}) ! → \`/peche\``, allowed_mentions: { parse: [] } })).catch(() => {});
      return card([0x9aa0b8, 0x3bd16f, 0x4f8cff, 0xb07cff, 0xffd84a][t], [txt(`## 🎣 ${e} ${n}`), txt(`${RAR[t][2]} **${RAR[t][0]}**${first ? ' · ✨ **nouvelle espèce !**' : ` · tu en as ${F.col[id]}`}\nValeur : ${v} 🪙 (vends tes doubles dans /aquarium)${extra}`),
        txt(`-# ${Object.keys(F.col).length}/${FISH.length} espèces · prochaine ligne dans 20 min`)]);
    },
    aquariumCard(p) {
      const F = (p.fish = p.fish || { col: {}, n: 0, t: 0 }); const lines = [];
      for (let t = RAR.length - 1; t >= 0; t--) lines.push(`${RAR[t][2]} **${RAR[t][0]}** : ` + FISH.filter(f => f[3] === t).map(f => F.col[f[0]] ? `${f[1]} ${f[2]}${F.col[f[0]] > 1 ? ` ×${F.col[f[0]]}` : ''}` : '❔').join(' · '));
      const dup = FISH.reduce((a, f) => a + Math.max(0, (F.col[f[0]] || 0) - 1) * f[4], 0);
      return card(0x3fb6c9, [txt(`## 🐠 Aquarium de ${p.name}`), txt(`**${Object.keys(F.col).length}/${FISH.length}** espèces · ${F.n} lancers${F.done ? ' · 🏆 Maître pêcheur' : ' · collection complète = 2000 🪙 + badge'}`), sep(), txt(lines.join('\n')),
        row(btn(dup ? `Vendre les doubles (+${dup} 🪙)` : 'Aucun double à vendre', 'fish:sell', dup ? 3 : 2, '💰', !dup))]);
    },
    fishSell(p) { const F = p.fish; if (!F) return 0; let g = 0; for (const f of FISH) { const k = F.col[f[0]] || 0; if (k > 1) { g += (k - 1) * f[4]; F.col[f[0]] = 1; } } if (g) { p.coins += g; this.pushProf(p); this.save(); } return g; },

    // ---------------------------------------------------------------- grande enchère du week-end
    auctionOn(t = Date.now()) { const p = parts(t); return (p.wd === 'Fri' && p.h >= 18) || (p.wd === 'Sat' && p.h < 21); },
    auctionCard(A) {
      return card(0xffd84a, [txt(`# 🔨 Grande enchère : ${A.e} ${A.n}`), txt(`Objet **unique** (un seul exemplaire au monde), il ira dans le /profil du gagnant.`), sep(),
        txt(A.top ? `💰 Meilleure offre : **${A.bid} 🪙** par **${A.topN}**` : `💰 Mise de départ : **${A.bid} 🪙**`), txt(A.done ? '🏁 **Enchère terminée.**' : `⏳ Fin **samedi 21 h**${A.ext > Date.now() ? ' (prolongée de 5 min : offre de dernière minute !)' : ''} · les pièces ne sont prises qu'à la fin`),
        ...(A.done ? [] : [row(...STEPS.map(s => btn(`+${s} 🪙`, `auc:${s}`, 1, '🔨')))])]);
    },
    async auctionBid(p, step, follow) {
      const A = this.world.auction; step = +step; if (!A || A.done || !STEPS.includes(step)) return follow({ content: 'Pas d\'enchère en cours.', flags: 64 });
      if (!this.auctionOn() && Date.now() >= (A.ext || 0)) return follow({ content: '⌛ L\'enchère est terminée.', flags: 64 });
      if (A.top === p.id) return follow({ content: 'Tu as déjà la meilleure offre 😎', flags: 64 });
      const nb = A.top ? A.bid + step : A.bid + step - 50; if (p.coins < nb) return follow({ content: `💸 Il te faut ${nb} 🪙 (tu en as ${p.coins}).`, flags: 64 });
      const prev = A.top; A.bid = nb; A.top = p.id; A.topN = p.name; A.hist = (A.hist || []).concat([[p.id, nb]]).slice(-30);
      { const p2 = parts(); if (p2.wd === 'Sat' && p2.h === 20 && new Date().getUTCMinutes() >= 55) A.ext = Date.now() + 5 * 60e3; } // anti-dernière seconde
      this.save(); if (A.ch && A.msg) await this.discord('PATCH', `/channels/${A.ch}/messages/${A.msg}`, this.auctionCard(A));
      if (prev) this.toUser(prev, { t: 'toast', text: `🔨 ${p.name} a surenchéri sur ${A.e} ${A.n} : ${nb} 🪙 !` });
      return follow({ content: `🔨 Offre de **${nb} 🪙** enregistrée ! Tu es en tête.`, flags: 64 });
    },
    async auctionTick() {
      const X = this.X(), wk = isoWeek(), on = this.auctionOn(); let A = this.world.auction;
      if (on && (!A || A.wk !== wk)) {
        const it = AUCTION[(X.aucI || 0) % AUCTION.length]; X.aucI = (X.aucI || 0) + 1;
        A = this.world.auction = { wk, e: it[0], n: it[1], bid: 200, top: null, topN: '', ext: 0, done: false };
        const ch = await this.chanId(/mini-jeux/i, 0) || await this.chanId(/annonce/i, 0);
        if (ch) { const m = await this.discord('POST', `/channels/${ch}/messages`, this.auctionCard(A)); if (m) { A.ch = ch; A.msg = m.id; } }
        this.save(); return;
      }
      if (A && !A.done && !on && Date.now() >= (A.ext || 0)) {
        A.done = true; let w = A.top ? this.liveProfile(A.top) : null;
        if (w && w.coins < A.bid) { // le gagnant n'a plus les pièces : on passe au précédent qui les a
          w = null; for (const [id, b] of (A.hist || []).slice().reverse()) { const q = this.liveProfile(id); if (id !== A.top && q.coins >= b) { w = q; A.bid = b; A.top = id; A.topN = q.name; break; } }
        }
        if (w) { w.coins -= A.bid; w.lims = w.lims || []; w.lims.push({ e: A.e, n: A.n + ' (unique)', no: 1, wk: 'auc' + A.wk }); this.pushProf(w); }
        this.save(); if (A.ch && A.msg) await this.discord('PATCH', `/channels/${A.ch}/messages/${A.msg}`, this.auctionCard(A));
        if (A.ch) await this.discord('POST', `/channels/${A.ch}/messages`, { content: w ? `🔨 **Adjugé !** ${A.e} **${A.n}** part chez **${w.name}** pour **${A.bid} 🪙** !` : `🔨 Personne n'a remporté ${A.e} ${A.n}… Il reviendra plus tard !`, allowed_mentions: { parse: [] } });
      }
    },

    async vague4Command(d, me, reply) {
      if (d.name === 'peche') return reply(this.fishCast(me));
      if (d.name === 'aquarium') return reply(this.aquariumCard(me));
      if (d.name === 'enchere') { const A = this.world.auction; return reply(A && !A.done ? this.auctionCard(A) : { content: '🔨 La grande enchère ouvre chaque **vendredi à 18 h** (jusqu\'à samedi 21 h) dans #mini-jeux : un objet unique, au plus offrant !', flags: 64 }); }
      return null;
    },
    async vague4Button(k, to, me, follow) {
      if (k === 'fish') { const g = this.fishSell(me); await follow({ content: g ? `💰 Doubles vendus : **+${g} 🪙** !` : 'Rien à vendre.', flags: 64 }); return true; }
      if (k === 'auc') { await this.auctionBid(me, to, follow); return true; }
      return false;
    },
    async vague4Tick() { try { await this.auctionTick(); } catch (e) { console.log('enchere', e); } },
  });
}
