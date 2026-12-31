import { SHOP_TITLES } from './shop2.js';
// Discolife — fonctionnalités « plus » : quiz osé 18+, confessions anonymes, giveaways, quiz de Noël quotidien,
// statut automatique des vocaux, événements Discord programmés, alertes YouTube/TikTok, rôles de rang Valorant,
// et messages « Components V2 » (cartes animées).
const BASE = 'https://discolife.warren-molongo.workers.dev';
export const GIF = { annonce: BASE + '/gifs/annonce.gif', soiree: BASE + '/gifs/soiree.gif', nouveau: BASE + '/gifs/nouveau.gif', banniere: BASE + '/gifs/banniere.gif', noel: BASE + '/gifs/noel.gif' };
// --- petits constructeurs Components V2
export const V2F = 1 << 15;
export const txt = s => ({ type: 10, content: s });
export const sep = (big) => ({ type: 14, divider: true, spacing: big ? 2 : 1 });
export const gal = (...urls) => ({ type: 12, items: urls.map(u => ({ media: { url: u } })) });
export const sec = (texts, thumb) => ({ type: 9, components: texts.map(txt), accessory: { type: 11, media: { url: thumb } } });
export const row = (...btns) => ({ type: 1, components: btns });
export const btn = (label, id, style = 2, emoji, disabled) => ({ type: 2, style, label, custom_id: id, ...(emoji ? { emoji: { name: emoji } } : {}), ...(disabled ? { disabled: true } : {}) });
export const card = (accent, parts, extra = {}) => ({ flags: V2F | (extra.flags || 0), components: [{ type: 17, accent_color: accent, components: parts }], allowed_mentions: extra.allowed_mentions || { parse: [] } });

const BAD = /(n[i1]gg|nègre|negre|pd\b|p[ée]d[ée]|enculé|encule|salope|pute\b|connasse|tafiole|youpin|bougnoul|sale noir|sale arabe|suicide-toi|va mourir|kys\b)/i;
const RANKS = [['iron', 'Fer', 0x7c7c7c, '🔩'], ['bronze', 'Bronze', 0xa86b3c, '🥉'], ['silver', 'Argent', 0xc0c6d0, '🥈'], ['gold', 'Or', 0xf5c542, '🥇'], ['platinum', 'Platine', 0x3fb6c9, '💠'], ['diamond', 'Diamant', 0xb07cff, '💎'], ['ascendant', 'Ascendant', 0x3bd16f, '🟢'], ['immortal', 'Immortel', 0xe23b3b, '🔴'], ['radiant', 'Radiant', 0xfff1a6, '☀️']];
const parisParts = (t = Date.now()) => { const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false }).formatToParts(new Date(t)); const o = {}; for (const p of f) o[p.type] = p.value; return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, min: +o.minute, wd: o.weekday }; };
// heure de Paris → timestamp UTC
const parisToUTC = (y, m, d, h, mi = 0) => { const guess = Date.UTC(y, m - 1, d, h, mi); const p = parisParts(guess); const diff = (p.h - h + 24) % 24; return guess - diff * 3600e3; };

export function installPlus(House) {
  Object.assign(House.prototype, {
    // ---------------------------------------------------------------- mise en place des salons
    async ensurePlus() {
      const X = this.X(), g = this.env.GUILD_ID; const chs = await this.discord('GET', `/guilds/${g}/channels`); if (!chs) return;
      const mj = chs.find(c => c.type === 0 && /mini-jeux/i.test(c.name)); const parent = mj ? mj.parent_id : null;
      const mk = async (key, name, topic, extra = {}) => {
        const ex = chs.find(c => c.id === X[key]) || chs.find(c => c.name === name); if (ex) { X[key] = ex.id; if (extra.nsfw && !ex.nsfw) await this.discord('PATCH', `/channels/${ex.id}`, { nsfw: true }); return null; }
        const c = await this.discord('POST', `/guilds/${g}/channels`, { name, type: 0, topic, parent_id: parent, ...extra }); if (c) { X[key] = c.id; return c.id; } return null;
      };
      const ro = [{ id: g, type: 0, deny: String(1 << 11) }]; // lecture seule pour @everyone (le bot est admin)
      const ose = await mk('oseCh', '🔞・quiz-osé', '🔞 Réservé aux 18+ · Devinettes à double sens… la vraie réponse est toujours innocente 😇 · Lance avec /quiz-ose', { nsfw: true });
      const conf = await mk('confCh', '🤫・confessions', '🤫 Confessions anonymes · utilise /confession (personne ne saura que c\'est toi… sauf les admins en cas d\'abus)', { permission_overwrites: ro });
      const vid = await mk('vidCh', '📺・nouvelles-vidéos', '📺 Les nouvelles vidéos YouTube et TikTok du boss, en direct', { permission_overwrites: ro });
      this.save();
      if (ose) await this.discord('POST', `/channels/${ose}/messages`, card(0xff4fa8, [gal(GIF.soiree), txt('# 🔞 Bienvenue dans le quiz osé'), txt('Des devinettes **à double sens** qui font rougir… mais la vraie réponse est **toujours innocente** 😇\n\n🎯 Lance une partie avec `/quiz-ose` (5 questions, 2 min max chacune)\n🏆 Pièces Discolife pour le podium\n\n⚠️ Salon réservé aux **18+**. Respect obligatoire : on rigole, on n\'humilie personne.')]));
      if (conf) await this.discord('POST', `/channels/${conf}/messages`, card(0x8b5cf6, [gal(GIF.nouveau), txt('# 🤫 Confessions anonymes'), txt('Un crush secret ? Une honte d\'enfance ? Un aveu ?\nTape `/confession` : ton message apparaît ici **sans ton nom**.\n\n🚫 Interdit : insultes, mentions @, liens, harcèlement. Les admins peuvent retrouver l\'auteur en cas d\'abus.')]));
      if (vid) await this.discord('POST', `/channels/${vid}/messages`, card(0xff0033, [txt('# 📺 Nouvelles vidéos'), txt('Chaque nouvelle vidéo YouTube et TikTok du boss arrive ici automatiquement. Active les notifs du salon pour ne rien rater 🔔')]));
    },

    // ---------------------------------------------------------------- expressions animées (gratuit, sans boost) : stickers + emojis animés du serveur
    async ensureExpressions() {
      const X = this.X(), g = this.env.GUILD_ID; const get = async path => { const r = await this.env.ASSETS.fetch(new Request(BASE + path)); return r.ok ? new Uint8Array(await r.arrayBuffer()) : null; };
      // stickers animés (5 places sur un serveur non boosté)
      const st = await this.discord('GET', `/guilds/${g}/stickers`);
      if (Array.isArray(st)) for (const [file, name, desc, tag] of [['gg', 'GG', 'Bien joué ! GG', 'trophy'], ['noel', 'Joyeux Noël', 'Joyeux Noël à La Maison', 'christmas_tree'], ['maison', 'La Maison', 'La Maison, notre serveur', 'house'], ['letsgo', "Let's go", "C'est parti !", 'fire'], ['bienvenue', 'Bienvenue', 'Bienvenue à la maison !', 'wave']]) {
        if (st.some(x => x.name === name) || st.length >= 5) continue; const b = await get(`/stickers/st_${file}.gif`); if (!b) continue;
        const fd = new FormData(); fd.append('name', name); fd.append('description', desc); fd.append('tags', tag); fd.append('file', new Blob([b], { type: 'image/gif' }), `${file}.gif`);
        const r = await fetch(`https://discord.com/api/v10/guilds/${g}/stickers`, { method: 'POST', headers: { authorization: `Bot ${this.env.BOT_TOKEN}` }, body: fd });
        if (r.ok) st.push(await r.json()); else console.log('sticker', name, r.status, await r.text());
      }
      // emojis animés du serveur : tout le monde peut les utiliser (pas seulement le bot)
      const em = await this.discord('GET', `/guilds/${g}/emojis`);
      if (Array.isArray(em)) for (const n of ['dl_coin', 'dl_maison', 'dl_disco', 'dl_cadeau', 'dl_cloche', 'dl_fete', 'dl_feu', 'dl_coeur', 'dl_etoile', 'dl_manette', 'dl_trophee', 'dl_micro', 'dl_coffre', 'dl_couronne', 'dl_fusee']) {
        const name = n.replace(/^dl_/, 'lm_'); if (em.some(x => x.name === name)) continue; const b = await get(`/emojis/${n}.gif`); if (!b) continue;
        let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
        const r = await this.discord('POST', `/guilds/${g}/emojis`, { name, image: 'data:image/gif;base64,' + btoa(s) }); if (r) em.push(r);
      }
      X.exprDone = 1; this.save();
    },
    // ---------------------------------------------------------------- commandes
    async plusCommand(d, me, reply, opt, isAdm, chId) {
      const X = this.X();
      if (d.name === 'quiz-ose') {
        if (!X.oseCh) return reply('⚠️ Le salon 🔞 n\'est pas encore prêt, réessaie dans quelques minutes.');
        if (chId !== X.oseCh) return reply(`🔞 Le quiz osé se lance uniquement dans <#${X.oseCh}> (réservé aux 18+).`);
        if (!isAdm && this.limited(me.id, 'ose', 15 * 60e3)) return reply('⏳ Un quiz osé toutes les 15 minutes maximum par personne.');
        return reply(await this.quizSpecialStart(me.name, 'ose', false));
      }
      if (d.name === 'confession') {
        const t = String(opt(d, 'texte') || '').trim(); if (t.length < 5) return reply('✍️ Écris au moins quelques mots.');
        if (!X.confCh) return reply('⚠️ Le salon des confessions n\'est pas encore prêt.');
        if (/<@|@everyone|@here|https?:\/\/|discord\.gg/i.test(t)) return reply('🚫 Pas de mentions @ ni de liens dans une confession (pour protéger tout le monde).');
        if (BAD.test(t)) return reply('🚫 Ta confession contient des mots interdits. Reste respectueux 🙏');
        if (!isAdm && this.limited(me.id, 'conf', 10 * 60e3)) return reply('⏳ Une confession toutes les 10 minutes maximum.');
        X.confN = (X.confN || 0) + 1; X.confLog = X.confLog || []; X.confLog.push({ n: X.confN, uid: me.id, at: Date.now() }); if (X.confLog.length > 300) X.confLog.shift(); this.save();
        await this.discord('POST', `/channels/${X.confCh}/messages`, card(0x8b5cf6, [txt(`## 🤫 Confession n°${X.confN}`), txt(t.slice(0, 1500).replace(/\n{3,}/g, '\n\n')), sep(), txt('-# Anonyme · toi aussi : `/confession`')]));
        await this.ownerDM(`🗒️ Confession n°${X.confN} postée par <@${me.id}> (${me.name}). Toi seul vois ce message.`);
        return reply(`✅ Confession n°${X.confN} publiée anonymement dans <#${X.confCh}> 🤫`);
      }
      if (d.name === 'giveaway') {
        if (!isAdm && !this.canQuiz(me.id, false)) return reply('🔒 Réservé aux admins et aux maîtres du jeu.');
        const coins = Math.max(0, Math.min(5000, opt(d, 'pieces') || 0)), lot = String(opt(d, 'lot') || '').slice(0, 120), mins = Math.max(2, Math.min(10080, opt(d, 'duree') || 60)), n = Math.max(1, Math.min(5, opt(d, 'gagnants') || 1));
        if (!coins && !lot) return reply('🎁 Indique un lot (texte) ou des pièces.');
        const id = String(Date.now()), end = Date.now() + mins * 60e3; const G = this.world.gw = this.world.gw || {};
        G[id] = { id, ch: chId, coins, lot, end, n, users: [], by: me.name, byId: me.id }; this.save();
        const m = await this.discord('POST', `/channels/${chId}/messages`, this.gwCard(G[id])); if (m) { G[id].msg = m.id; this.save(); }
        return reply(`🎉 Giveaway lancé ! Fin <t:${Math.floor(end / 1000)}:R>.`);
      }
      if (d.name === 'alerte-youtube') {
        if (!isAdm) return reply('🔒 Réservé aux admins.');
        const raw = String(opt(d, 'chaine') || '').trim(); let cid = (raw.match(/UC[\w-]{22}/) || [])[0];
        if (!cid) { try { const u = /^https?:/.test(raw) ? raw : `https://www.youtube.com/${raw.startsWith('@') ? raw : '@' + raw}`; const h = await (await fetch(u, { headers: { 'accept-language': 'fr' } })).text(); cid = (h.match(/"channelId":"(UC[\w-]{22})"/) || h.match(/channel\/(UC[\w-]{22})/) || [])[1]; } catch (e) {} }
        if (!cid) return reply('❌ Je ne trouve pas cette chaîne. Colle le lien de la chaîne (youtube.com/@tonpseudo) ou son identifiant UC…');
        X.yt = { id: cid, last: null }; this.save(); await this.ytPoll(true);
        return reply(`✅ Alertes YouTube activées pour la chaîne \`${cid}\`. Les nouvelles vidéos arriveront dans <#${X.vidCh}>.`);
      }
      if (d.name === 'badge-pseudo') {
        const on = opt(d, 'actif') !== false; const p = me; const g = this.env.GUILD_ID; const mem = await this.discord('GET', `/guilds/${g}/members/${me.id}`);
        if (on) { p.nickBadge = true; p.nickBase = (mem && (mem.nick || (mem.user && (mem.user.global_name || mem.user.username)))) || me.name; p.nickBase = p.nickBase.replace(/\s*[🔩🥉🥈🥇💠💎🟢🔴☀️🏎️⚡🔗🔥👑💀🌴🦁🐺👻🎮🍀🌙🐉💫\uFE0F]+$/u, ''); p.nickSet = null; this.save();
          const r = await this.nickRefresh(me.id); const b = this.nickBadges(me.id);
          if (r === null) return reply('⚠️ Je ne peux pas modifier ton pseudo (le propriétaire du serveur et les rôles au-dessus du bot sont protégés par Discord).');
          return reply(b ? `✅ Badge activé : ton pseudo devient **${p.nickBase} ${b}**. Il se met à jour tout seul (rang Valorant, records…).` : '✅ Badge activé ! Il apparaîtra dès que tu auras un rang Valorant lié ou un record du serveur.'); }
        p.nickBadge = false; this.save(); if (p.nickBase) await this.discord('PATCH', `/guilds/${g}/members/${me.id}`, { nick: p.nickBase }); return reply('↩️ Badge retiré, ton pseudo est redevenu normal.');
      }
      if (d.name === 'tiktok') {
        if (!isAdm) return reply('🔒 Réservé aux admins.');
        const url = String(opt(d, 'lien') || '').trim(); if (!/^https?:\/\/(www\.|vm\.|vt\.)?tiktok\.com\//i.test(url)) return reply('❌ Colle un lien TikTok valide.');
        const ch = X.vidCh; if (!ch) return reply('⚠️ Salon vidéos pas prêt.');
        await this.discord('POST', `/channels/${ch}/messages`, { content: `@here 🎵 **Nouveau TikTok du boss !** Allez liker et commenter 🔥\n${url}`, allowed_mentions: { parse: ['everyone'] } });
        return reply('✅ TikTok partagé dans le salon vidéos.');
      }
      return null;
    },

    // ---------------------------------------------------------------- giveaways
    gwCard(gw, done, winners) {
      const prize = [gw.lot, gw.coins ? `**${gw.coins} 🪙**` : ''].filter(Boolean).join(' + ');
      const parts = [gal(GIF.annonce), txt(done ? '# 🎉 Giveaway terminé !' : '# 🎁 GIVEAWAY'), txt(`**Lot :** ${prize}\n**Gagnant${gw.n > 1 ? 's' : ''} :** ${gw.n} · **Participants :** ${gw.users.length}\n${done ? `🏆 ${winners && winners.length ? winners.map(w => `<@${w}>`).join(', ') : 'Personne n\'a participé 😢'}` : `⏳ Fin <t:${Math.floor(gw.end / 1000)}:R>`}`), sep(),
        row(btn(done ? 'Terminé' : `Participer (${gw.users.length})`, `gw:${gw.id}`, done ? 2 : 3, '🎉', !!done)), txt(`-# Lancé par ${gw.by}`)];
      return card(0xffd84a, parts);
    },
    async plusButton(k, to, me, follow) {
      if (k !== 'gw') return false; const gw = (this.world.gw || {})[to];
      if (!gw || gw.done || Date.now() > gw.end) { await follow({ content: '⌛ Ce giveaway est terminé.', flags: 64 }); return true; }
      if (gw.byId === me.id) { await follow({ content: '🚫 Tu ne peux pas participer à ton propre giveaway.', flags: 64 }); return true; }
      const i = gw.users.indexOf(me.id); if (i >= 0) gw.users.splice(i, 1); else gw.users.push(me.id); this.save();
      await follow({ content: i >= 0 ? '↩️ Tu ne participes plus.' : '🎉 Participation enregistrée, bonne chance !', flags: 64 });
      if (gw.msg && !this.limited('gw', gw.id, 3000)) await this.discord('PATCH', `/channels/${gw.ch}/messages/${gw.msg}`, this.gwCard(gw));
      return true;
    },
    async gwTick() {
      const G = this.world.gw || {}; for (const gw of Object.values(G)) {
        if (gw.done) { if (Date.now() - gw.end > 7 * 864e5) delete G[gw.id]; continue; }
        if (Date.now() < gw.end) continue; gw.done = true; const pool = [...gw.users], win = [];
        while (pool.length && win.length < gw.n) win.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
        for (const w of win) { if (gw.coins) { const p = this.liveProfile(w); p.coins += gw.coins; this.pushProf(p); } }
        this.save(); this.played('giveaway');
        if (gw.msg) await this.discord('PATCH', `/channels/${gw.ch}/messages/${gw.msg}`, this.gwCard(gw, true, win));
        await this.discord('POST', `/channels/${gw.ch}/messages`, { content: win.length ? `🎉 Félicitations ${win.map(w => `<@${w}>`).join(', ')} ! Vous gagnez **${[gw.lot, gw.coins ? gw.coins + ' 🪙' : ''].filter(Boolean).join(' + ')}** 🎁${gw.lot ? '\nUn admin va vous contacter pour le lot.' : ''}` : '😢 Personne n\'a participé au giveaway…', allowed_mentions: { users: win } });
      }
    },

    // ---------------------------------------------------------------- quiz de Noël (1er → 24 décembre, 20 h)
    async noelTick() {
      const p = parisParts(); if (p.m !== 12 || p.d > 24 || p.h < 20 || p.h > 22) return; const X = this.X(), key = `${p.y}-${p.d}`; if (X.noelDay === key) return;
      const L = this.L(); if (L.qs && L.qs.on) return; X.noelDay = key; this.save();
      await this.quizSpecialStart(`🎅 le Père Noël (jour ${p.d}/24)`, 'noel', false, 0, [150, 90, 50]);
    },

    // ---------------------------------------------------------------- méga quiz automatique du mercredi 21 h
    async megaTick() {
      const p = parisParts(); if (p.wd !== 'Wed' || p.h !== 21) return; const X = this.X(), key = `${p.y}-${p.m}-${p.d}`; if (X.megaWk === key) return;
      const L = this.L(); if (L.qs && L.qs.on) return; X.megaWk = key; this.save(); await this.quizSpecialStart('🧠 le bot (méga quiz du mercredi)', 'mix', true);
    },
    // ---------------------------------------------------------------- annonce de la mise à jour de décembre (une seule fois)
    async announceShop() { // annonce du 4 déc. : boutique, voitures, pets, cosmiques
      const X = this.X(); if (X.annShop === 1 || Date.now() < Date.UTC(2026, 11, 4, 3, 50)) return;
      const ch = await this.chanId(/annonce/i, 0) || this.env.ANNOUNCE_CHANNEL_ID; if (!ch) return; X.annShop = 1; this.save();
      const B = 'https://discolife.warren-molongo.workers.dev';
      await this.discord('POST', `/channels/${ch}/messages`, { ...card(0x7c5cff, [gal(B + '/gifs/nouveau.gif'), txt('# 🛍️ Nouvelle boutique, nouvelles voitures, nouveaux pets !'),
        txt('### 🛒 `/boutique` s\'agrandit\n🎁 **Coffre mystère** (300 🪙) : pièces, jackpot de 1000 🪙, booster… ou bien pire 👀\n🚀 **Booster XP x2** pendant 1 h\n🏷️ **Badge à côté de ton pseudo** : 🔥 👑 💀 🌴 🦁 🐺 👻 🎮 🍀 🌙 🐉 💫\n📜 **Titre sur ton profil** : « Le Boss », « Roi du drift », « Roi du zouk »…'),
        txt('### 🚗 5 nouvelles voitures au garage\n⚡ Coupé électrique · 🌞 Cabriolet · 🏁 Voiture de rallye · 🎩 Limousine · 🔥 **Hypercar** (1500 🪙)'),
        txt('### 🐾 26 nouveaux pets (41 au total)\n🦁 Lion, 🦈 Requin, 🦦 Loutre, 🦥 Paresseux, 🦣 Mammouth, 🐋 Baleine…\nNouvelle rareté **Mythique** : 👻 Fantôme · 🤖 Robot · 🐲 Dragon céleste · 👾 Alien'), sep(),
        txt('### 🌌 Le secret le mieux gardé : les pets COSMIQUES\nPlus rares que n\'importe quel shiny. **Impossible à acheter.** Ils apparaissent seulement par chance : à l\'adoption, après une victoire en combat, ou dans un coffre mystère.\nChaque Cosmique est **numéroté** et annoncé à tout le serveur. Qui aura le **n°1** ? 👀'),
        txt('-# Ouvre Discolife (bouton Activité dans un vocal) · tape /boutique ici')]), allowed_mentions: { parse: [] } });
    },
    async announceDec() {
      const X = this.X(); if (X.annDec === 1 || !X.oseCh || !X.confCh || Date.now() < Date.UTC(2026, 11, 3, 11, 0)) return; // à partir d'aujourd'hui 12 h (Paris)
      const ch = await this.chanId(/annonce/i, 0) || this.env.ANNOUNCE_CHANNEL_ID; if (!ch) return; X.annDec = 1; this.save();
      await this.discord('POST', `/channels/${ch}/messages`, { content: '@everyone 🎄 **Mise à jour de décembre !**', allowed_mentions: { parse: ['everyone'] } });
      const r = await this.discord('POST', `/channels/${ch}/messages`, card(0xff4fa8, [gal(GIF.noel), txt('# 🎁 Plein de nouveautés pour les fêtes'),
        txt(`🎄 **Quiz de Noël tous les soirs à 20 h** jusqu'au 24 décembre, dans #mini-jeux · plus de pièces à gagner\n🧠 **Méga quiz chaque mercredi à 21 h**\n❓ **+180 nouvelles questions** : actu (Valorant Champions, GTA 6…), Noël, Valorant, Antilles, voitures, sport`), sep(),
        txt(`🎁 **\`/daily\`** : ta récompense chaque jour, la série monte jusqu'au **gros coffre du 7e jour**\n📜 **\`/quetes\`** : 3 missions par jour, **+250 🪙** si tu les finis\n💎 **\`/limite\`** : un objet rare par semaine, **10 exemplaires numérotés** seulement\n🔗 Parrainage : **+200 🪙** de plus quand ton filleul reste une semaine\n⭐ **\`/saison\`** : 30 paliers de récompenses ce mois-ci, badge **Légende de décembre** au bout\n⚔️ **\`/defi\`** : mise des pièces et défie le serveur de battre ton temps en 24 h\n🏆 **Tournoi chaque week-end** (sam. 14 h → dim. 20 h) : meilleur réflexe et meilleur Grand Prix, **800 🪙** + badge au 1er → \`/tournoi\`\n🐺 **Loup-garou** : nouveaux rôles **🧪 Sorcière** et **🏹 Chasseur**\n🎆 **\`/bilan\`** : ton bilan de l'année · grand bilan du serveur le **31 déc. à 19 h**, et badge **Réveillon** pour ceux en vocal à minuit\n🎣 **\`/peche\`** : pêche aux Antilles, 20 espèces à collectionner (\`/aquarium\`), collection complète = 2000 🪙\n🔨 **Grande enchère** chaque vendredi 18 h → samedi 21 h : un objet **unique** au plus offrant`), sep(),
        txt(`🔞 **Quiz osé** dans <#${X.oseCh}> (18+) : devinettes à double sens… mais la réponse est toujours innocente 😇 → \`/quiz-ose\`\n🤫 **Confessions anonymes** dans <#${X.confCh}> → \`/confession\`\n🎁 **Giveaways** avec un bouton pour participer${X.bugCh ? `\n🐛 **Un bug ou une idée ?** Écris-le dans <#${X.bugCh}>, on te répond !` : ''}`), sep(),
        txt(`📅 **Événements programmés** (onglet Événements du serveur, avec rappel) : Loup-garou le vendredi, Grand Prix le dimanche\n🎙️ Sous chaque vocal, on voit maintenant **à quoi les gens jouent**\n✨ **5 stickers animés** et **15 emojis animés** pour tout le monde (cherche « lm_ »)\n🏅 **Badges à côté du pseudo**, automatiques : 🏎️ record du Grand Prix, ⚡ record du clic, 🔗 meilleur recruteur, et bientôt ton rang Valorant (🥇 💎 ☀️…) en couleur · tu n'en veux pas ? \`/badge-pseudo actif:non\`\n🪪 \`/profil\` tout neuf`),
        sep(), txt('-# Bonnes fêtes à tous · La Maison 🏠')], { allowed_mentions: { parse: [] } }));
      if (!r) { X.annDec = 0; this.save(); }
    },
    // ---------------------------------------------------------------- statut des salons vocaux
    async voiceStatusTick() {
      const S = this.srv(), X = this.X(); if (!S.voice) return; X.vst = X.vst || {}; const by = {};
      for (const [uid, v] of Object.entries(S.voice)) { if (!v || !v.ch) continue; const m = (S.mem || {})[uid]; if (m && m.bot) continue; (by[v.ch] = by[v.ch] || []).push(uid); }
      const chans = new Set([...Object.keys(by), ...Object.keys(X.vst)]);
      for (const ch of chans) {
        const us = by[ch] || []; let st = '';
        if (us.length) { const games = {}; for (const u of us) { const g = (S.pres[u] || {}).g; if (g) games[g] = (games[g] || 0) + 1; } const top = Object.entries(games).sort((a, b) => b[1] - a[1])[0];
          const inApp = us.filter(u => this.online()[u]).length;
          st = top ? `🎮 ${top[0]} · ${top[1]} joueur${top[1] > 1 ? 's' : ''}` : inApp ? `🏠 ${inApp} sur Discolife · rejoins-les !` : `💬 ${us.length} en vocal · ça papote`; }
        if ((X.vst[ch] || '') === st) continue; if (this.limited('vst', ch, 90e3)) continue;
        const r = await this.discord('PUT', `/channels/${ch}/voice-status`, { status: st || null }); if (r !== null) { if (st) X.vst[ch] = st; else delete X.vst[ch]; }
      }
      this.save();
    },

    // ---------------------------------------------------------------- événements Discord programmés (avec rappel automatique)
    async eventsTick() {
      const X = this.X(); if (Date.now() - (X.evT || 0) < 6 * 3600e3) return; X.evT = Date.now(); this.save();
      const g = this.env.GUILD_ID; const list = await this.discord('GET', `/guilds/${g}/scheduled-events`); if (!Array.isArray(list)) return;
      const now = parisParts(); const next = (wd, h) => { const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']; const delta = (days.indexOf(wd) - days.indexOf(now.wd) + 7) % 7; let t = parisToUTC(now.y, now.m, now.d, h) + delta * 864e5; if (t < Date.now() + 3600e3) t += 7 * 864e5; return t; };
      const plan = [
        { name: '🐺 Soirée Loup-garou', t: next('Fri', 21), dur: 90, desc: 'Tout le monde en vocal ! On lance l\'Activité Discolife et on joue au Loup-garou (jusqu\'à 20 joueurs). Pièces doublées pour le jeu du soir 🎉' },
        { name: '🏁 Grand Prix du dimanche', t: next('Sun', 18), dur: 60, desc: 'Course au garage de Discolife : record à battre, paris entre potes et rôle 🏎️ Pilote pour le meilleur temps !' },
        { name: '🧠 Méga quiz du mercredi', t: next('Wed', 21), dur: 45, desc: '10 questions dans #mini-jeux, thèmes variés. Le podium gagne des pièces Discolife !' },
      ];
      if (now.m === 12 && now.d <= 24) { const d = now.h >= 20 ? now.d + 1 : now.d; if (d <= 24) plan.push({ name: `🎄 Quiz de Noël · jour ${d}/24`, t: parisToUTC(now.y, 12, d, 20), dur: 30, desc: 'Chaque soir à 20 h jusqu\'au 24 : 5 questions spéciales Noël, plus de pièces à gagner 🎅' }); }
      for (const e of plan) {
        if (list.some(x => x.name === e.name && x.status === 1)) continue;
        await this.discord('POST', `/guilds/${g}/scheduled-events`, { name: e.name, privacy_level: 2, entity_type: 3, entity_metadata: { location: 'Discolife · salons vocaux de La Maison' }, scheduled_start_time: new Date(e.t).toISOString(), scheduled_end_time: new Date(e.t + e.dur * 60e3).toISOString(), description: e.desc });
      }
    },

    // ---------------------------------------------------------------- alertes YouTube (flux RSS public de la chaîne)
    async ytPoll(force) {
      const X = this.X(); if (!X.yt || !X.yt.id) return; if (!force && Date.now() - (X.ytT || 0) < 10 * 60e3) return; X.ytT = Date.now();
      let xml = ''; try { const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${X.yt.id}`); if (!r.ok) return; xml = await r.text(); } catch (e) { return; }
      const ent = xml.split('<entry>')[1]; if (!ent) return; const vid = (ent.match(/<yt:videoId>([^<]+)</) || [])[1], title = (ent.match(/<title>([^<]+)</) || [])[1] || 'Nouvelle vidéo';
      if (!vid) return; if (!X.yt.last) { X.yt.last = vid; this.save(); return; } if (X.yt.last === vid) return; X.yt.last = vid; this.save();
      if (X.vidCh) await this.discord('POST', `/channels/${X.vidCh}/messages`, { content: `@here 📺 **Nouvelle vidéo YouTube du boss !** ${title.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"')}\nhttps://youtu.be/${vid}`, allowed_mentions: { parse: ['everyone'] } });
    },

    // ---------------------------------------------------------------- rôles de rang Valorant (à partir du compte lié avec /valo lier)
    async valoRankRole(p) {
      const name = ((p.valo && p.valo.rank) || '').toLowerCase(); const R = RANKS.find(r => name.startsWith(r[0])); const g = this.env.GUILD_ID; const X = this.X(); X.rankRoles = X.rankRoles || {};
      const roles = await this.discord('GET', `/guilds/${g}/roles`); if (!roles) return;
      for (const [k, fr, col] of RANKS) { let r = roles.find(x => x.id === X.rankRoles[k]) || roles.find(x => x.name === `🎯 ${fr}`); if (!r && R && R[0] === k) r = await this.discord('POST', `/guilds/${g}/roles`, { name: `🎯 ${fr}`, color: col, hoist: true, mentionable: false }); if (r) X.rankRoles[k] = r.id; }
      this.save(); const mem = await this.discord('GET', `/guilds/${g}/members/${p.id}`); if (!mem) return;
      for (const [k] of RANKS) { const rid = X.rankRoles[k]; if (!rid) continue; const has = mem.roles.includes(rid), want = R && R[0] === k;
        if (has && !want) await this.discord('DELETE', `/guilds/${g}/members/${p.id}/roles/${rid}`); if (!has && want) await this.discord('PUT', `/guilds/${g}/members/${p.id}/roles/${rid}`); }
      await this.nickRefresh(p.id);
    },
    async nickSweep() { const X = this.X(); if (Date.now() - (X.nickT || 0) < 3 * 3600e3) return; X.nickT = Date.now(); this.save();
      for (const uid of Object.keys(this.profiles)) { if (this.nickBadges(uid)) await this.nickRefresh(uid).catch(() => {}); } },
    // ---------------------------------------------------------------- badge dans le pseudo (sur demande) : rang Valorant + records
    nickBadges(uid) { const p = this.profiles[uid] || {}; const out = []; const name = ((p.valo && p.valo.rank) || '').toLowerCase(); const R = RANKS.find(r => name.startsWith(r[0])); if (R) out.push(R[3]);
      const rec = this.world.records || {}; if (rec.race && rec.race.id === uid) out.push('🏎️'); if (rec.click && rec.click.id === uid) out.push('⚡'); const inv = (this.world.inv || {}).holder; if (inv === uid) out.push('🔗'); return out.join(''); },
    async nickRefresh(uid) { const p = this.profiles[uid]; if (!p || p.nickBadge === false) return; const b = this.nickBadges(uid); if (!b && !p.nickSet) return; // automatique pour tout le monde, sauf ceux qui l'ont retiré
      if (!p.nickBase) { const mem = await this.discord('GET', `/guilds/${this.env.GUILD_ID}/members/${uid}`); if (!mem) return; p.nickBase = (mem.nick || (mem.user && (mem.user.global_name || mem.user.username)) || p.name || '').replace(/\s*[🔩🥉🥈🥇💠💎🟢🔴☀️🏎️⚡🔗🔥👑💀🌴🦁🐺👻🎮🍀🌙🐉💫\uFE0F]+$/u, ''); } const base = (p.nickBase || p.name || '').slice(0, 32 - (b ? b.length + 1 : 0)); const nick = b ? `${base} ${b}` : base;
      if (p.nickSet === nick) return; const r = await this.discord('PATCH', `/guilds/${this.env.GUILD_ID}/members/${uid}`, { nick }); if (r) { p.nickSet = nick; this.save(); } return r; },

    // ---------------------------------------------------------------- tout ce qui tourne en fond
    async plusTick() {
      for (const f of ['gwTick', 'noelTick', 'megaTick', 'voiceStatusTick', 'eventsTick', 'ytPoll', 'announceDec', 'announceShop', 'nickSweep', 'hotTick']) { try { await this[f](); } catch (e) { console.log('plus', f, e); } }
    },

    // ---------------------------------------------------------------- profil en carte Components V2
    profileCard(t, T, roleOf) {
      const tm = t.team && T[t.team]; const accent = tm ? parseInt(tm.col.slice(1), 16) : 0xff4fa8;
      const av = t.avatar ? `https://cdn.discordapp.com/avatars/${t.id}/${t.avatar}.png?size=256` : 'https://cdn.discordapp.com/embed/avatars/0.png';
      const xpF = Math.max(0, Math.min(10, Math.round(10 * (t.xp || 0) / (100 * (t.lvl || 1))))), bar = '▰'.repeat(xpF) + '▱'.repeat(10 - xpF);
      const v = t.vocSec || 0, nextChest = this.vocChest(Math.floor(v / 7200) + 1), mins = Math.ceil((7200 - v % 7200) / 60);
      const vocFull = t.vocDay === new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date()) && (t.vocN || 0) >= 4;
      const pet = t.pet ? `${t.pet.sh ? '✨ ' : ''}${t.pet.name || 'compagnon'}` : 'aucun';
      return card(accent, [
        sec([`# ${T[t.id] ? '⭐ ' : ''}${t.name}${t.sBadge ? ' ' + t.sBadge : ''}`, `${t.sTitle != null && SHOP_TITLES[t.sTitle] ? `📜 *« ${SHOP_TITLES[t.sTitle]} »*\n` : ''}**Niveau ${t.lvl}** · ${roleOf(t.lvl)}\n${bar}`, tm ? `🛡️ Équipe **${tm.name}**` : '🛡️ Pas d\'équipe'], av), sep(),
        txt(`🪙 **${t.coins}** pièces · 🔥 série **${t.streak || 0} j** · 🏅 **${(t.badges || []).length}** badges`),
        txt(`🎙️ Vocal : **${Math.floor(v / 3600)} h ${Math.floor(v % 3600 / 60)} min** · ${vocFull ? '🎁 limite de 4 coffres atteinte, reprise demain' : `🎁 prochain coffre **${nextChest} 🪙** dans **${mins} min**`}`),
        txt(`🏁 Courses **${t.stats.races || 0}** · ⚔️ Duels **${t.stats.duels || 0}** · 🐾 ${pet}${t.valo && t.valo.rank ? ` · 🎯 ${t.valo.rank}` : ''}`),
        ...(t.lims && t.lims.length ? [txt(`💎 Collection : ${t.lims.map(l => `${l.e} ${l.n}${l.no ? ` n°${l.no}` : ''}`).join(' · ')}`)] : []),
        ...(t.dcl ? [txt(`🎁 Série du jour : **${t.dcl.n} j** (record ${t.dcl.best || t.dcl.n} j)`)] : []), sep(),
        txt('-# Discolife · La Maison'),
      ]);
    },
  });
}
