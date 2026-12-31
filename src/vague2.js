// Discolife — vague 2 : saison mensuelle (30 paliers), défis « bats mon temps », parcours d'arrivée des nouveaux.
import { card, txt, sep, row, btn, gal, GIF } from './plus.js';
const parisMonth = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit' }).format(new Date(t)); // AAAA-MM
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const STEP = 150; // points de saison par palier
// récompense de chaque palier (1 → 30) : pièces, et des paliers spéciaux
const reward = t => t === 30 ? { c: 600, badge: true } : t % 10 === 0 ? { c: 250 } : t % 5 === 0 ? { c: 100 } : { c: 20 + t * 2 };
const SEASON_BADGE = { '12': ['🎄', 'Légende de décembre'], '01': ['🎆', 'Légende de janvier'], '02': ['💘', 'Légende de février'] };

export function installVague2(House) {
  Object.assign(House.prototype, {
    // ---------------------------------------------------------------- saison du mois
    seasonOf(p) { const m = parisMonth(); if (!p.season || p.season.m !== m) { if (p.season && p.season.m) p.seasonPrev = p.season; /* garde la saison passée pour le classement de fin de mois */ p.season = { m, pts: 0, tier: 0 }; } return p.season; },
    seasonFor(p, m) { return p.season && p.season.m === m ? p.season : p.seasonPrev && p.seasonPrev.m === m ? p.seasonPrev : null; },
    seasonGain(p, n) {
      if (!p || !(n > 0)) return; const S = this.seasonOf(p); S.pts += n; let up = [];
      while (S.tier < 30 && S.pts >= (S.tier + 1) * STEP) { S.tier++; const r = reward(S.tier); p.coins += r.c; up.push(S.tier);
        if (r.badge) { const mm = S.m.slice(5), b = SEASON_BADGE[mm] || ['🏆', `Légende de ${MOIS[+mm - 1]}`]; p.lims = p.lims || []; p.lims.push({ e: b[0], n: b[1], no: 0, wk: S.m }); } }
      if (up.length) { const t = up[up.length - 1]; this.toUser(p.id, { t: 'toast', text: `⭐ Palier de saison ${t}/30 atteint : +${up.reduce((a, x) => a + reward(x).c, 0)} 🪙 !` });
        if (t % 10 === 0) this.chanId(/mini-jeux/i, 0).then(ch => ch && this.discord('POST', `/channels/${ch}/messages`, { content: `⭐ **${p.name}** atteint le **palier ${t}/30** de la saison${t === 30 ? ' et devient **Légende du mois** 🏆' : ''} !`, allowed_mentions: { parse: [] } })).catch(() => {}); }
    },
    seasonCard(p) {
      const S = this.seasonOf(p), m = +S.m.slice(5), into = S.pts - S.tier * STEP, pct = S.tier >= 30 ? 10 : Math.floor(into / STEP * 10);
      const top = Object.values(this.profiles).filter(x => x.season && x.season.m === S.m && x.season.pts > 0).sort((a, b) => b.season.pts - a.season.pts).slice(0, 5);
      const next = [5, 10, 15, 20, 25, 30].find(t => t > S.tier);
      return card(0xffd84a, [txt(`## ⭐ Saison de ${MOIS[m - 1]}`), txt(`Palier **${S.tier}/30** · ${S.pts} points\n${'🟨'.repeat(pct)}${'⬛'.repeat(10 - pct)}${S.tier < 30 ? ` ${into}/${STEP}` : ' MAX'}`),
        txt(next ? `🎁 Prochain gros palier : **${next}** (${reward(next).c} 🪙${next === 30 ? ' + badge Légende du mois' : ''})` : '🏆 Tu es Légende du mois !'), sep(),
        txt('**Top de la saison**\n' + (top.length ? top.map((x, i) => `${['🥇', '🥈', '🥉', '4.', '5.'][i]} ${x.name} · palier ${x.season.tier} (${x.season.pts} pts)`).join('\n') : 'Personne encore, à toi de jouer !')),
        txt('-# Tout ce qui donne de l\'XP fait avancer la saison : jeux, quiz, vocal, quêtes… Les 3 premiers du mois gagnent 1500/1000/500 🪙.')]);
    },
    async seasonTick() {
      const m = parisMonth(), X = this.X(); if (!X.seasonM) { X.seasonM = m; this.save(); return; } if (X.seasonM === m) return;
      const old = X.seasonM; X.seasonM = m; this.save();
      const top = Object.values(this.profiles).map(x => [x, this.seasonFor(x, old)]).filter(([, S]) => S && S.pts > 0).sort((a, b) => b[1].pts - a[1].pts).slice(0, 3);
      [1500, 1000, 500].forEach((c, i) => { const p = top[i] && top[i][0]; if (p) { p.coins += c; this.pushProf(p); } });
      const ch = await this.chanId(/annonce/i, 0) || await this.chanId(/mini-jeux/i, 0);
      if (ch && top.length) await this.discord('POST', `/channels/${ch}/messages`, card(0xffd84a, [gal(GIF.annonce), txt(`# 🏆 Fin de la saison de ${MOIS[+old.slice(5) - 1]}`), txt(top.map(([p, S], i) => `${['🥇', '🥈', '🥉'][i]} **${p.name}** · palier ${S.tier} · +${[1500, 1000, 500][i]} 🪙`).join('\n')), txt(`La saison de **${MOIS[+m.slice(5) - 1]}** commence maintenant ! \`/saison\` pour voir ta progression.`)]));
    },

    // ---------------------------------------------------------------- défis « bats mon temps » (24 h)
    async challengeCreate(p, game, stake, chId) {
      const D = this.world.defis = this.world.defis || {}; const best = game === 'clic' ? p.stats.clickBest : p.stats.raceBest;
      if (!best) return `❌ Fais d'abord un ${game === 'clic' ? 'test de clic' : 'Grand Prix'} dans Discolife pour avoir un temps à défendre.`;
      if (Object.values(D).some(d => d.by === p.id && !d.done)) return '⏳ Tu as déjà un défi en cours.';
      stake = Math.max(20, Math.min(1000, stake || 100)); if (p.coins < stake) return `💸 Il te faut ${stake} 🪙 pour la mise.`;
      p.coins -= stake; this.pushProf(p); const id = String(Date.now()); D[id] = { id, by: p.id, name: p.name, game, ms: best, stake, end: Date.now() + 864e5, ch: chId, tries: 0 }; this.save();
      const txtTime = game === 'clic' ? `${best} ms au test de clic` : `${(best / 1000).toFixed(2)} s au Grand Prix`;
      const m = await this.discord('POST', `/channels/${chId}/messages`, card(0xff4fa8, [txt(`## ⚔️ ${p.name} défie le serveur !`), txt(`🎯 Bats **${txtTime}** dans Discolife avant <t:${Math.floor(D[id].end / 1000)}:R>\n💰 Le premier qui fait mieux gagne la mise : **${stake} 🪙**\n😈 Personne n'y arrive ? ${p.name} récupère sa mise (${stake} 🪙)`), txt('-# Ouvre Discolife et lance un ' + (game === 'clic' ? 'test de clic (arcade)' : 'Grand Prix (garage)') + ' : le temps est vérifié automatiquement.')]));
      if (m) { D[id].msg = m.id; this.save(); }
      this.played('defi'); return `⚔️ Défi lancé ! Mise : ${stake} 🪙.`;
    },
    async challengeCheck(uid, game, ms) {
      const D = this.world.defis || {}; for (const d of Object.values(D)) {
        if (d.done || d.game !== game || d.by === uid || Date.now() > d.end || !(ms < d.ms)) continue;
        d.done = true; d.winner = uid; const w = this.liveProfile(uid); w.coins += d.stake; /* le gagnant remporte la mise du créateur (plus de pièces créées) */ this.addXP(w, 50); this.pushProf(w); this.save();
        await this.discord('POST', `/channels/${d.ch}/messages`, { content: `🏆 **${w.name}** bat le défi de **${d.name}** avec ${game === 'clic' ? `${ms} ms` : `${(ms / 1000).toFixed(2)} s`} et gagne **${d.stake} 🪙** !`, allowed_mentions: { parse: [] } });
      }
    },
    async challengeTick() {
      const D = this.world.defis || {}; for (const d of Object.values(D)) {
        if (d.done) { if (Date.now() - d.end > 3 * 864e5) delete D[d.id]; continue; } if (Date.now() < d.end) continue;
        d.done = true; const p = this.liveProfile(d.by); const g = d.stake; /* personne n'a gagné : mise rendue */ p.coins += g; this.pushProf(p); this.save();
        await this.discord('POST', `/channels/${d.ch}/messages`, { content: `😈 Personne n'a battu le défi de **${d.name}** ! Il récupère **${g} 🪙**.`, allowed_mentions: { parse: [] } });
      }
    },

    // ---------------------------------------------------------------- parcours d'arrivée (3 étapes, +150 pièces)
    onboardStep(uid, k) {
      const p = this.profiles[uid]; if (!p) return; p.onb = p.onb || {}; if (p.onb.done || p.onb[k]) return; p.onb[k] = 1;
      if (p.onb.roles && p.onb.app && p.onb.daily) { p.onb.done = 1; p.coins += 150; this.addXP(p, 30); this.toUser(uid, { t: 'toast', text: '🎉 Parcours d\'arrivée terminé : +150 🪙 ! Bienvenue à la maison 🏠' });
        this.chanId(/mini-jeux/i, 0).then(ch => ch && this.discord('POST', `/channels/${ch}/messages`, { content: `🏠 **${p.name}** a terminé son parcours d'arrivée : **+150 🪙**. Bienvenue à la maison !`, allowed_mentions: { parse: [] } })).catch(() => {}); }
      this.pushProf(p);
    },
    onboardCard(p) {
      const o = p.onb || {};
      return card(0x3bd16f, [gal(GIF.nouveau), txt('## 🏠 Ton parcours d\'arrivée'), txt(`${o.roles ? '✅' : '1️⃣'} Choisis tes jeux dans le salon des rôles (pour être prévenu des parties)\n${o.app ? '✅' : '2️⃣'} Lance l'Activité **Discolife** dans un salon vocal (bouton fusée 🚀)\n${o.daily ? '✅' : '3️⃣'} Récupère ta première récompense avec \`/daily\``), sep(), txt(o.done ? '🎉 Parcours terminé, tu as gagné **+150 🪙** !' : '🎁 Les 3 étapes = **+150 🪙**')]);
    },

    // ---------------------------------------------------------------- branchements
    async vague2Command(d, me, reply, opt, chId) {
      if (d.name === 'saison') return reply(this.seasonCard(me));
      if (d.name === 'defi') return reply(await this.challengeCreate(me, opt(d, 'jeu') || 'clic', opt(d, 'mise'), chId));
      if (d.name === 'bienvenue') return reply(this.onboardCard(me));
      return null;
    },
    async vague2Tick() { for (const f of ['seasonTick', 'challengeTick']) { try { await this[f](); } catch (e) { console.log('vague2', f, e); } } },
  });
}
