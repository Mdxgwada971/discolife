// Discolife — pack de Noël 2026 : autocollants (stickers) et emojis animés de Noël pour tout le monde,
// et annonce de la mise à jour du 9 décembre.
// Les stickers de Noël restent du 1er décembre au 6 janvier. Un serveur sans boost n'a que 5 places :
// on met de côté (temporairement) « La Maison », « Let's go » et « Bienvenue », puis on les remet après les fêtes.
import { card, txt, sep, gal, GIF } from './plus.js';

const BASE = 'https://discolife.warren-molongo.workers.dev';
// [fichier, nom, description, tag (emoji de recherche)] — dans l'ordre de priorité
const XMAS_ST = [
  ['sapin', 'Bonnes fêtes', 'Un sapin qui clignote : bonnes fêtes à tous !', 'christmas_tree'],
  ['hohoho', 'Ho ho ho', 'Le Père Noël te fait un clin d\'œil', 'santa'],
  ['cadeau', 'Pour toi', 'Un cadeau qui s\'ouvre, rien que pour toi', 'gift'],
  ['bonhomme', 'Brrr', 'Un bonhomme de neige qui fait coucou', 'snowman'],
  ['renne', 'En route', 'Le renne au nez qui brille', 'deer'],
];
const SWAPPABLE = ['La Maison', "Let's go", 'Bienvenue']; // stickers du bot qu'on peut mettre de côté pendant les fêtes
const XMAS_EM = ['sapin', 'perenoel', 'bonhomme', 'flocon', 'boule', 'sucredorge', 'renne'];
const LIMIT = [5, 15, 30, 60];

const parisMD = (t = Date.now()) => { const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', month: '2-digit', day: '2-digit' }).formatToParts(new Date(t)); const o = {}; for (const p of f) o[p.type] = +p.value; return o; };
export const xmasSeason = (t = Date.now()) => { const { month: m, day: d } = parisMD(t); return m === 12 || (m === 1 && d <= 6); };

export function installNoel(House) {
  Object.assign(House.prototype, {
    async assetBytes(path) { const r = await this.env.ASSETS.fetch(new Request(BASE + path)); return r.ok ? new Uint8Array(await r.arrayBuffer()) : null; },
    async uploadSticker(file, name, desc, tag) {
      const b = await this.assetBytes(`/stickers/st_${file}.gif`); if (!b) return null;
      const fd = new FormData(); fd.append('name', name); fd.append('description', desc); fd.append('tags', tag); fd.append('file', new Blob([b], { type: 'image/gif' }), `${file}.gif`);
      const r = await fetch(`https://discord.com/api/v10/guilds/${this.env.GUILD_ID}/stickers`, { method: 'POST', headers: { authorization: `Bot ${this.env.BOT_TOKEN}` }, body: fd });
      if (r.ok) return r.json(); console.log('sticker', name, r.status, await r.text()); return null;
    },
    async xmasEmojis() {
      const X = this.X(); if (X.xemDone === 1) return; const g = this.env.GUILD_ID;
      const em = await this.discord('GET', `/guilds/${g}/emojis`); if (!Array.isArray(em)) return; let ok = true;
      for (const n of XMAS_EM) {
        const name = 'lm_' + n; if (em.some(x => x.name === name)) continue; const b = await this.assetBytes(`/emojis/dl_${n}.gif`); if (!b) { ok = false; continue; }
        let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
        const r = await this.discord('POST', `/guilds/${g}/emojis`, { name, image: 'data:image/gif;base64,' + btoa(s) }); if (r) em.push(r); else ok = false;
      }
      if (ok) { X.xemDone = 1; this.save(); }
    },
    async xmasStickers() {
      const X = this.X(), g = this.env.GUILD_ID; X.xst = X.xst || { added: [], swapped: [] };
      const st = await this.discord('GET', `/guilds/${g}/stickers`); if (!Array.isArray(st)) return;
      if (xmasSeason()) {
        const guild = await this.discord('GET', `/guilds/${g}`); const limit = LIMIT[(guild && guild.premium_tier) || 0] || 5;
        for (const [file, name, desc, tag] of XMAS_ST) {
          if (st.some(x => x.name === name)) continue;
          if (st.length >= limit) { // plus de place : on met de côté un sticker « de tous les jours » créé par le bot
            const out = st.find(x => SWAPPABLE.includes(x.name)); if (!out) break;
            const del = await this.discord('DELETE', `/guilds/${g}/stickers/${out.id}`); if (del === null) break;
            st.splice(st.indexOf(out), 1); if (!X.xst.swapped.includes(out.name)) X.xst.swapped.push(out.name); this.save();
          }
          const r = await this.uploadSticker(file, name, desc, tag); if (!r) break;
          st.push(r); if (!X.xst.added.includes(name)) X.xst.added.push(name); this.save();
        }
      } else if (X.xst.added.length || X.xst.swapped.length) { // après les fêtes : on retire Noël et on remet les stickers habituels
        for (const name of X.xst.added) { const s = st.find(x => x.name === name); if (s && await this.discord('DELETE', `/guilds/${g}/stickers/${s.id}`) !== null) st.splice(st.indexOf(s), 1); }
        X.xst.added = []; this.save();
        if (X.xst.swapped.length) { X.exprDone = 0; await this.ensureExpressions(); X.xst.swapped = []; this.save(); }
      }
    },
    async xmasTick() {
      const X = this.X(); if (Date.now() - (X.xmasT || 0) < 6 * 3600e3) return; X.xmasT = Date.now(); this.save();
      if (xmasSeason()) { try { await this.xmasEmojis(); } catch (e) { console.log('xmas emojis', e); } }
      try { await this.xmasStickers(); } catch (e) { console.log('xmas stickers', e); }
      try { await this.announceXmas(); } catch (e) { console.log('annonce noel', e); }
    },
    // ---------------------------------------------------------------- annonce de la mise à jour du 9 décembre (une seule fois)
    async announceXmas() {
      const X = this.X(); if (X.annXmas === 1 || !xmasSeason() || Date.now() > Date.UTC(2026, 11, 20)) return;
      const ch = await this.chanId(/annonce/i, 0) || this.env.ANNOUNCE_CHANNEL_ID; if (!ch) return; X.annXmas = 1; this.save();
      const st = await this.discord('GET', `/guilds/${this.env.GUILD_ID}/stickers`); const have = Array.isArray(st) ? st.map(x => x.name) : [];
      const ICON = { 'Bonnes fêtes': '🎄', 'Ho ho ho': '🎅', 'Pour toi': '🎁', 'Brrr': '⛄', 'En route': '🦌' };
      const got = XMAS_ST.map(x => x[1]).filter(n => have.includes(n)); if (!got.length) { X.annXmas = 0; this.save(); return; } // on attend que les stickers soient en place
      const paused = (X.xst && X.xst.swapped) || [];
      const extra = [X.oseCh ? `🔞 **Quiz osé** (18+) : +20 devinettes à double sens, 65 au total, dans <#${X.oseCh}> · \`/quiz-ose\`` : '', X.bugCh ? `🐛 Un bug, une idée ? Écris-le dans <#${X.bugCh}>, on te répond !` : ''].filter(Boolean).join('\n');
      const r0 = await this.discord('POST', `/channels/${ch}/messages`, { content: '@everyone 🎄 **Mise à jour de Noël !**', allowed_mentions: { parse: ['everyone'] } });
      if (!r0) { X.annXmas = 0; this.save(); return; }
      await this.discord('POST', `/channels/${ch}/messages`, card(0xd62834, [gal(GIF.noel), txt('# 🎅 Le pack de Noël est arrivé !'),
        txt(`### 🏷️ ${got.length} autocollants de Noël pour tout le monde\n${got.map(n => `${ICON[n]} **${n}**`).join(' · ')}${['Joyeux Noël', 'GG'].filter(n => have.includes(n)).length ? ` (en plus de ${['Joyeux Noël', 'GG'].filter(n => have.includes(n)).map(n => `**${n}**`).join(' et ')})` : ''}\nIls sont animés : clique sur l'icône sticker à côté de la zone de texte, dans n'importe quel salon.${paused.length ? `\n-# Pour leur faire de la place, ${paused.map(n => `« ${n} »`).join(', ')} font une pause pendant les fêtes : retour le 7 janvier.` : ''}`),
        txt(`### ✨ ${XMAS_EM.length} emojis animés de Noël\n🎄 sapin qui clignote · 🎅 Père Noël · ⛄ bonhomme de neige · ❄️ flocon · 🔴 boule de sapin · 🍭 sucre d'orge · 🦌 renne\nTape **:lm_** pour les trouver, ils sont à tout le monde.`), sep(),
        txt('### 🎄 Quiz de Noël : 131 questions\n**96 nouvelles questions** pour le quiz de Noël de **20 h** dans #mini-jeux (jusqu\'au 24) : traditions, films, chansons, Noël aux Antilles, Noël dans le monde…\nFini les questions qui reviennent d\'un soir à l\'autre !'),
        txt(`### 🔧 Corrections\n🧠 Le quiz « mélange » (méga quiz du mercredi, quiz express) ne pose plus deux fois la même question\n🔁 Quand on ajoute des questions, celles déjà posées ne reviennent plus tout de suite${extra ? '\n\n' + extra : ''}`), sep(),
        txt('-# Joyeux Noël à toute La Maison 🏠🎄')]));
    },
  });
}
