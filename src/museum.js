// Discolife — 🏛️ musée des records : un salon en lecture seule avec un tableau d'honneur mis à jour chaque heure
// (records de tous les temps, pets cosmiques numérotés, objets uniques, champions) + la commande /musee.
import { card, txt, sep, gal } from './plus.js';

const MED = ['🥇', '🥈', '🥉'];
const sec = ms => `${(ms / 1000).toFixed(2)} s`;

export function installMuseum(House) {
  Object.assign(House.prototype, {
    async ensureMuseum() {
      const X = this.X(), g = this.env.GUILD_ID; const chs = await this.discord('GET', `/guilds/${g}/channels`); if (!chs) return; // pas de liste = on ne crée rien
      const ex = chs.find(c => c.id === X.musCh) || chs.find(c => /mus[ée]e-des-records/i.test(c.name)); if (ex) { X.musCh = ex.id; this.save(); return; }
      const mj = chs.find(c => c.type === 0 && /mini-jeux/i.test(c.name));
      const c = await this.discord('POST', `/guilds/${g}/channels`, { name: '🏛️・musée-des-records', type: 0, parent_id: mj ? mj.parent_id : null,
        topic: '🏛️ Les records de tous les temps de La Maison, les pets cosmiques et les objets uniques. Mis à jour chaque heure.',
        permission_overwrites: [{ id: g, type: 0, deny: String(1 << 11) }] }); // lecture seule
      if (c) { X.musCh = c.id; X.musMsg = null; this.save(); }
    },
    museumData() {
      const all = Object.values(this.profiles || {}); const low = (f, n = 3) => all.filter(p => f(p) > 0).sort((a, b) => f(a) - f(b)).slice(0, n);
      const top = (f, n = 3) => all.filter(p => f(p) > 0).sort((a, b) => f(b) - f(a)).slice(0, n);
      const pets = p => [p.pet, ...(p.petBox || [])].filter(Boolean);
      const cosmic = []; for (const p of all) for (const x of pets(p)) if (x.sh === 'c') cosmic.push({ owner: p.name, name: x.name, k: x.k, cn: x.cn || 0 });
      cosmic.sort((a, b) => a.cn - b.cn);
      const uniq = [], champs = []; for (const p of all) for (const l of (p.lims || [])) {
        const wk = String(l.wk || ''); if (wk.startsWith('auc')) uniq.push(`${l.e} **${String(l.n).replace(' (unique)', '')}** · ${p.name}`);
        else if (/^t\d/.test(wk)) champs.push(`${l.e} ${l.n} · **${p.name}**`); }
      return {
        race: low(p => (p.stats || {}).raceBest || 0), click: low(p => (p.stats || {}).clickBest || 0),
        fish: top(p => Object.keys((p.fish || {}).col || {}).length), voc: top(p => p.vocSec || 0), rich: top(p => p.coins || 0),
        lvl: top(p => p.lvl || 0), cosmic, uniq, champs: champs.slice(-8), masters: all.filter(p => p.fish && p.fish.done).map(p => p.name),
      };
    },
    museumCard() {
      const D = this.museumData(), L = (arr, f) => arr.length ? arr.map((p, i) => `${MED[i]} ${p.name} · ${f(p)}`).join('\n') : '*Personne encore… à toi de jouer !*';
      return card(0xc9a227, [gal('https://discolife.warren-molongo.workers.dev/gifs/banniere.gif'), txt('# 🏛️ Musée des records de La Maison'), txt('-# Mis à jour chaque heure · tape /musee pour le voir n\'importe où'), sep(true),
        txt('### 🏎️ Grand Prix (meilleur temps)\n' + L(D.race, p => sec(p.stats.raceBest))),
        txt('### ⚡ Réflexe (test de clic)\n' + L(D.click, p => `${p.stats.clickBest} ms`)),
        txt('### 🎣 Plus grands pêcheurs\n' + L(D.fish, p => `${Object.keys(p.fish.col).length}/20 espèces`) + (D.masters.length ? `\n🐠 Maîtres pêcheurs : ${D.masters.join(', ')}` : '')),
        txt('### 🎙️ Légendes du vocal\n' + L(D.voc, p => `${Math.floor(p.vocSec / 3600)} h`)),
        txt('### ⭐ Plus hauts niveaux\n' + L(D.lvl, p => `niveau ${p.lvl}`)),
        txt('### 🪙 Plus grosses fortunes\n' + L(D.rich, p => `${p.coins} 🪙`)), sep(true),
        txt('### 🌌 Galerie des pets cosmiques\n' + (D.cosmic.length ? D.cosmic.slice(0, 15).map(c => `**n°${c.cn}** · ${c.name} (${c.k}) · à ${c.owner}`).join('\n') : '*Aucun pet cosmique n\'a encore été trouvé… Qui aura le n°1 ?*')),
        txt('### 🔨 Objets uniques (enchères)\n' + (D.uniq.length ? D.uniq.slice(-10).join('\n') : '*La première grande enchère ouvre vendredi à 18 h.*')),
        txt('### 🏆 Champions des tournois\n' + (D.champs.length ? D.champs.join('\n') : '*Premier tournoi : samedi 14 h → dimanche 20 h.*'))]);
    },
    async museumTick() {
      const X = this.X(); if (!X.musCh || Date.now() - (X.musT || 0) < 3600e3) return; X.musT = Date.now(); this.save();
      const body = { ...this.museumCard(), allowed_mentions: { parse: [] } };
      if (X.musMsg) { const ok = await this.discord('PATCH', `/channels/${X.musCh}/messages/${X.musMsg}`, body); if (ok) return; }
      const m = await this.discord('POST', `/channels/${X.musCh}/messages`, body); if (m && m.id) { X.musMsg = m.id; this.save(); }
    },
    async museumCommand(d, me, reply) { if (d.name !== 'musee') return null; return reply(this.museumCard()); },
  });
}
