// Discolife — Noël, deuxième vague : calendrier de l'Avent (/avent), Père Noël secret (/pere-noel-secret),
// et protections pour un serveur ouvert (arnaques, insultes graves, vague d'arrivées, comptes tout neufs).
import { card, txt, sep, gal, GIF } from './plus.js';

const pp = (t = Date.now()) => { const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false }).formatToParts(new Date(t)); const o = {}; for (const p of f) o[p.type] = +p.value; return { y: o.year, m: o.month, d: o.day, h: o.hour % 24 }; };
const YEAR = 2026;
// ---------------------------------------------------------------- calendrier de l'Avent : [pièces, bonus] par jour (1 → 24)
// bonus : 'boost' = booster XP x2 1 h, 'obj' = objet de collection, null = rien de plus
const AVENT = [
  [60], [70], [80], [90, 'boost'], [100], [300, null, '🎅 Saint-Nicolas !'], [80], [90], [100], [110, 'boost'], [120], [150, 'obj'],
  [100], [110], [120], [130, 'boost'], [140], [150], [160], [170, 'boost'], [180], [200], [250], [500, 'obj', '🎄 Veille de Noël !'],
];
const AV_OBJ = { 12: ['🔴', 'Boule de l\'Avent 2026'], 24: ['🎄', 'Sapin d\'or 2026'] };

// ---------------------------------------------------------------- Père Noël secret
const PSN_CLOSE = { m: 12, d: 20, h: 20 }; // fin des inscriptions + tirage : 20 déc. 20 h (Paris)
const PSN_OPEN = { m: 12, d: 25, h: 10 };  // ouverture des cadeaux : 25 déc. 10 h
const after = (P, x) => P.m > x.m || (P.m === x.m && (P.d > x.d || (P.d === x.d && P.h >= x.h)));
const cleanMsg = s => String(s || '').replace(/<[@#&!:a-z0-9_]+>/gi, '').replace(/@(everyone|here)/gi, '').replace(/https?:\/\/\S+|discord\.gg\/\S+/gi, '').replace(/\s+/g, ' ').trim().slice(0, 140);

// ---------------------------------------------------------------- serveur ouvert
const SCAMS = ['*free nitro*', '*nitro free*', '*nitro gratuit*', '*nitro gratuitement*', '*discord-nitro*', '*dlscord*', '*discrod*', '*discordgift*', '*discord-gift*', '*steamcommunlty*', '*steamcomunity*', '*stearncommunity*', '*gift nitro*', '*airdrop*', '*double ton argent*', '*crypto gratuite*'];
const RAID_N = 10, RAID_WIN = 60e3, RAID_HOLD = 30 * 60e3;
const snowTime = id => { try { return Number((BigInt(id) >> 22n) + 1420070400000n); } catch (e) { return 0; } };

export function installNoel2(House) {
  // vague d'arrivées et comptes tout neufs : on regarde chaque arrivée avant le message de bienvenue
  const w0 = House.prototype.gwWelcome;
  House.prototype.gwWelcome = function (mb) { try { this.joinWatch(mb); } catch (e) { console.log('joinWatch', e); } const X = this.X(); if (X.raid && X.raid.on) return; /* pas de bienvenue en masse pendant un raid */ return w0.call(this, mb); };

  Object.assign(House.prototype, {
    // ================================================================ calendrier de l'Avent
    aventCard(p) {
      const P = pp(); if (P.m !== 12 || P.y !== YEAR) return card(0xd62834, [txt('## 🎄 Calendrier de l\'Avent'), txt(P.m === 11 ? 'Il ouvre le **1er décembre** ! Une case par jour jusqu\'au 24.' : 'Le calendrier de l\'Avent est terminé. Rendez-vous l\'année prochaine 🎅')]);
      p.avent = p.avent && p.avent.y === YEAR ? p.avent : { y: YEAR, d: [] }; const A = p.avent;
      if (P.d > 24) return card(0xd62834, [txt('## 🎄 Calendrier de l\'Avent'), txt(`C'est fini pour cette année ! Tu as ouvert **${A.d.length}/24** cases. Joyeux Noël 🎅`)]);
      const today = P.d; let gotTxt = '';
      if (!A.d.includes(today)) {
        const [c, bonus, tag] = AVENT[today - 1]; A.d.push(today); let extra = 0;
        if (today === 24 && A.d.length >= 15) extra = 500;
        p.coins += c + extra; this.addXP(p, 20);
        const lines = [`**+${c} 🪙**${tag ? ` · ${tag}` : ''}`];
        if (extra) lines.push(`🌟 **+${extra} 🪙** de bonus : tu as ouvert ${A.d.length} cases sur 24 !`);
        if (bonus === 'boost') { p.xpBoost = Math.max(Date.now(), p.xpBoost || 0) + 3600e3; lines.push('🚀 + un **booster XP x2** pendant 1 h'); }
        if (bonus === 'obj') { const [e, n] = AV_OBJ[today]; p.lims = p.lims || []; if (!p.lims.some(l => l.wk === 'avent' + today + YEAR)) p.lims.push({ e, n, no: 0, wk: 'avent' + today + YEAR }); lines.push(`${e} + l'objet de collection **${n}** (dans ton /profil)`); }
        this.pushProf(p); this.save(); this.played('avent'); gotTxt = `### 🎁 Case du ${today} décembre ouverte !\n${lines.join('\n')}`;
      } else gotTxt = `### ✅ Tu as déjà ouvert la case du ${today}\nReviens demain pour la suivante !`;
      const grid = []; for (let r = 0; r < 4; r++) grid.push(Array.from({ length: 6 }, (_, i) => { const d = r * 6 + i + 1; return A.d.includes(d) ? '🟩' : d === today ? '🎁' : d < today ? '⬛' : d === 24 ? '🎄' : '⬜'; }).join(''));
      return card(0xd62834, [txt(`## 🎄 Calendrier de l'Avent de ${p.name}`), txt(gotTxt), sep(), txt(grid.join('\n') + `\n-# 🟩 ouverte · ⬛ ratée · ⬜ à venir · ${A.d.length}/24 · ouvre au moins 15 cases pour le bonus du 24 !`)]);
    },

    // ================================================================ Père Noël secret
    PSN() { const X = this.X(); if (!X.psn || X.psn.y !== YEAR) X.psn = { y: YEAR, players: [], pairs: null, gifts: {}, done: false }; return X.psn; },
    async psnCommand(d, me, reply) {
      const S = this.PSN(), P = pp(), sub = (d.options || [])[0] || {}, o = n => ((sub.options || []).find(x => x.name === n) || {}).value;
      const closed = after(P, PSN_CLOSE) || P.y !== YEAR || P.m !== 12, opened = S.done;
      const tgt = S.pairs && S.pairs[me.id] ? this.profiles[S.pairs[me.id]] : null;
      if (sub.name === 'participer') {
        if (closed) return reply(S.pairs ? '🎅 Le tirage est déjà fait, les inscriptions sont fermées. Rendez-vous l\'année prochaine !' : '🎅 Les inscriptions sont fermées.');
        if (S.players.includes(me.id)) return reply(`✅ Tu es déjà inscrit ! **${S.players.length}** participants. Tirage au sort le **20 décembre à 20 h**.`);
        S.players.push(me.id); this.save();
        return reply(`🎅 C'est noté, tu participes au **Père Noël secret** ! (**${S.players.length}** inscrits)\nLe **20 décembre à 20 h**, le bot tire au sort la personne à qui tu offres un cadeau, et te l'envoie en message privé.\nTu lui offres des pièces avec \`/pere-noel-secret offrir\` jusqu'au **25 décembre 10 h**, et tout le monde découvre son cadeau le matin de Noël 🎁`);
      }
      if (sub.name === 'quitter') {
        if (S.pairs) return reply('🎅 Le tirage est fait : ton destinataire compte sur toi, tu ne peux plus te retirer 😉');
        if (!S.players.includes(me.id)) return reply('Tu n\'es pas inscrit.'); S.players = S.players.filter(x => x !== me.id); this.save(); return reply('👋 Tu ne participes plus au Père Noël secret.');
      }
      if (sub.name === 'cible') {
        if (!S.players.includes(me.id)) return reply('Tu ne participes pas au Père Noël secret. Inscris-toi avec `/pere-noel-secret participer` (jusqu\'au 20 décembre 20 h).');
        if (!S.pairs) return reply(`⏳ Le tirage a lieu le **20 décembre à 20 h**. **${S.players.length}** inscrits pour l'instant.`);
        const g = S.gifts[me.id];
        return reply(`🤫 Tu es le Père Noël secret de **${tgt ? tgt.name : 'quelqu\'un'}** !${g ? `\n🎁 Ton cadeau : **${g.amt} 🪙**${g.msg ? ` avec le mot « ${g.msg} »` : ''}. Tu peux le changer jusqu'au 25 décembre 10 h.` : '\nOffre-lui des pièces avec `/pere-noel-secret offrir` avant le **25 décembre 10 h**.'}`);
      }
      if (sub.name === 'offrir') {
        if (!S.pairs || !S.pairs[me.id]) return reply(S.pairs ? 'Tu ne participes pas à ce Père Noël secret.' : '⏳ Attends le tirage du **20 décembre à 20 h** pour savoir à qui offrir.');
        if (opened) return reply('🎁 Les cadeaux ont déjà été ouverts !');
        const amt = Math.floor(+o('montant') || 0); if (amt < 50 || amt > 1000) return reply('Choisis un montant entre **50** et **1000** 🪙.');
        const prev = S.gifts[me.id]; const avail = me.coins + (prev ? prev.amt : 0); if (avail < amt) return reply(`💸 Il te faut **${amt} 🪙** (tu en as ${avail}).`);
        me.coins = avail - amt; S.gifts[me.id] = { amt, msg: cleanMsg(o('message')) }; this.pushProf(me); this.save();
        return reply(`🎁 Cadeau emballé : **${amt} 🪙** pour **${tgt ? tgt.name : 'ton destinataire'}**${S.gifts[me.id].msg ? ` avec le mot « ${S.gifts[me.id].msg} »` : ''} !\nIl le découvrira le **25 décembre à 10 h**. Tu peux encore changer d'avis jusque-là (l'ancien montant t'est rendu).`);
      }
      return reply('Choisis : participer, quitter, cible ou offrir.');
    },
    async psnDraw() {
      const S = this.PSN(); if (S.pairs) return; const ids = S.players.filter(id => this.profiles[id]);
      const ch = await this.chanId(/mini-jeux/i, 0);
      if (ids.length < 3) { S.pairs = {}; this.save(); if (ch) await this.discord('POST', `/channels/${ch}/messages`, { content: `🎅 Pas assez de participants pour le Père Noël secret cette année (${ids.length}/3)… On retente l'an prochain !`, allowed_mentions: { parse: [] } }); return; }
      for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
      S.pairs = {}; ids.forEach((id, i) => { S.pairs[id] = ids[(i + 1) % ids.length]; }); this.save(); // un grand cercle : personne ne s'offre à soi-même
      for (const id of ids) {
        const t = this.profiles[S.pairs[id]]; const dm = await this.discord('POST', '/users/@me/channels', { recipient_id: id });
        if (dm) await this.discord('POST', `/channels/${dm.id}/messages`, { content: `🎅 **Père Noël secret de La Maison**\nTu offres un cadeau à… **${t.name}** ! 🤫\nEnvoie-lui des pièces avec \`/pere-noel-secret offrir\` (50 à 1000 🪙, avec un petit mot) avant le **25 décembre à 10 h**. Chut, c'est secret !`, allowed_mentions: { parse: [] } });
      }
      if (ch) await this.discord('POST', `/channels/${ch}/messages`, card(0xd62834, [txt('## 🎅 Tirage du Père Noël secret !'), txt(`**${ids.length} participants** ont reçu en message privé le nom de la personne à gâter 🤫\nPas reçu ? Tape \`/pere-noel-secret cible\`.\nOuverture des cadeaux le **25 décembre à 10 h**, ici même 🎁`)]));
    },
    async psnOpen() {
      const S = this.PSN(); if (!S.pairs || S.done) return; S.done = true; this.save(); const entries = Object.entries(S.pairs); if (!entries.length) return;
      const lines = [];
      for (const [giver, to] of entries) {
        const g = S.gifts[giver], q = this.liveProfile(to), from = this.profiles[giver]; if (!q) continue;
        if (g) { q.coins += g.amt; const bonus = this.liveProfile(giver); bonus.coins += 100; this.pushProf(bonus); lines.push(`🎁 **${q.name}** reçoit **${g.amt} 🪙** de **${from ? from.name : '?'}**${g.msg ? ` : « ${g.msg} »` : ''}`); }
        else { q.coins += 100; lines.push(`🎁 **${q.name}** reçoit **100 🪙** du Père Noël de La Maison`); }
        this.pushProf(q); this.toUser(to, { t: 'toast', text: '🎁 Ton cadeau du Père Noël secret est arrivé !' });
      }
      this.save(); const ch = await this.chanId(/mini-jeux/i, 0); if (!ch) return;
      for (let i = 0; i < lines.length; i += 25) await this.discord('POST', `/channels/${ch}/messages`, card(0xd62834, [...(i ? [] : [gal(GIF.noel), txt('# 🎅 Les cadeaux du Père Noël secret !')]), txt(lines.slice(i, i + 25).join('\n')), ...(i + 25 >= lines.length ? [sep(), txt('-# Chaque Père Noël qui a offert un cadeau reçoit **+100 🪙** de remerciement. Joyeux Noël 🎄')] : [])]));
    },
    async psnTick() {
      const P = pp(); if (P.y !== YEAR || P.m !== 12) return; const S = this.PSN();
      if (!S.pairs && after(P, PSN_CLOSE)) await this.psnDraw();
      if (S.pairs && !S.done && after(P, PSN_OPEN)) await this.psnOpen();
    },

    // ================================================================ serveur ouvert
    async ensureOpenServer() {
      const X = this.X(), w = this.world, g = this.env.GUILD_ID; if (X.openSrv === 2 || Date.now() - (X.openSrvT || 0) < 6 * 3600e3) return; X.openSrvT = Date.now(); this.save();
      const ex = await this.discord('GET', `/guilds/${g}/auto-moderation/rules`); if (!ex) return; const have = new Set(ex.map(r => r.name));
      const alert = w.staffCh ? [{ type: 2, metadata: { channel_id: w.staffCh } }] : []; let ok = true;
      if (!have.has('Discolife · arnaques')) { const r = await this.discord('POST', `/guilds/${g}/auto-moderation/rules`, { name: 'Discolife · arnaques', event_type: 1, trigger_type: 1, trigger_metadata: { keyword_filter: SCAMS }, actions: [{ type: 1, metadata: { custom_message: 'Message bloqué : ça ressemble à une arnaque (faux Nitro, faux cadeau…).' } }, ...alert], enabled: true }); if (!r) ok = false; }
      if (!have.has('Discolife · insultes graves') && !ex.some(r => r.trigger_type === 4)) { const r = await this.discord('POST', `/guilds/${g}/auto-moderation/rules`, { name: 'Discolife · insultes graves', event_type: 1, trigger_type: 4, trigger_metadata: { presets: [3] }, actions: [{ type: 1, metadata: { custom_message: 'Message bloqué : insulte raciste ou haineuse.' } }, ...alert], enabled: true }); if (!r) ok = false; }
      // niveau de vérification « moyen » : compte Discord de plus de 5 minutes avec e-mail vérifié (bloque les comptes jetables)
      const gd = await this.discord('GET', `/guilds/${g}`); if (gd && (gd.verification_level || 0) < 2 && !(X.raid && X.raid.on)) { const r = await this.discord('PATCH', `/guilds/${g}`, { verification_level: 2 }); if (!r) ok = false; }
      X.openSrv = ok ? 2 : 1; this.save();
    },
    joinWatch(mb) {
      const u = mb.user; if (!u || u.bot) return; const now = Date.now(), X = this.X(), w = this.world;
      this._joins = (this._joins || []).filter(t => now - t < RAID_WIN); this._joins.push(now);
      const age = now - snowTime(u.id);
      if (w.staffCh && !(X.raid && X.raid.on) && this._joins.length < 4 && age > 0 && age < 864e5 && !this.limited('newacc', u.id, 864e5)) this.discord('POST', `/channels/${w.staffCh}/messages`, { content: `🆕 <@${u.id}> vient d'arriver avec un compte Discord créé il y a **${Math.max(1, Math.round(age / 3600e3))} h**. À surveiller (souvent un compte jetable).`, allowed_mentions: { parse: [] } }).catch(() => {});
      if (this._joins.length >= RAID_N && !(X.raid && X.raid.on)) { X.raid = { on: true, at: now, prev: null }; this.save(); } if (X.raid && X.raid.on && X.raid.prev == null && !this._raidGo) { this._raidGo = 1; this.raidOn().catch(e => { this._raidGo = 0; console.log('raid', e); }); }
    },
    async raidOn() {
      const X = this.X(), g = this.env.GUILD_ID; const gd = await this.discord('GET', `/guilds/${g}`); if (!gd) return;
      if (X.raid.prev == null) X.raid.prev = gd.verification_level || 0; this.save();
      const r = await this.discord('PATCH', `/guilds/${g}`, { verification_level: Math.max(3, X.raid.prev) });
      if (this.world.staffCh) await this.discord('POST', `/channels/${this.world.staffCh}/messages`, { content: `🚨 **Vague d'arrivées** : ${this._joins.length} personnes en moins d'une minute. ${r ? 'Niveau de vérification monté à **élevé** (compte inscrit depuis 10 min) pendant **30 min**, puis remis tout seul.' : 'Je n\'ai pas pu changer le niveau de vérification : vérifie les arrivées.'}`, allowed_mentions: { parse: [] } });
    },
    async raidTick() {
      const X = this.X(); if (!X.raid || !X.raid.on || Date.now() - X.raid.at < RAID_HOLD) return;
      if ((this._joins || []).filter(t => Date.now() - t < RAID_WIN).length >= RAID_N) { X.raid.at = Date.now(); this.save(); return; } // ça continue : on garde la protection
      const r = await this.discord('PATCH', `/guilds/${this.env.GUILD_ID}`, { verification_level: Math.max(2, X.raid.prev) }); if (!r) return;
      X.raid.on = false; this._raidGo = 0; this.save(); if (this.world.staffCh) await this.discord('POST', `/channels/${this.world.staffCh}/messages`, { content: '✅ Vague d\'arrivées terminée : niveau de vérification remis à la normale.', allowed_mentions: { parse: [] } });
    },

    // ================================================================ annonce (ce soir 18 h, quelques heures après celle du pack de Noël)
    async announceNoel2() {
      const X = this.X(); if (X.annNoel2 === 1 || Date.now() > Date.UTC(2026, 11, 19)) return; // publiée tout de suite (demande de Warren)
      const ch = await this.chanId(/annonce/i, 0) || this.env.ANNOUNCE_CHANNEL_ID; if (!ch) return; X.annNoel2 = 1; this.save();
      const r0 = await this.discord('POST', `/channels/${ch}/messages`, { content: '@everyone 🎅 **Encore plus de Noël à La Maison !**', allowed_mentions: { parse: ['everyone'] } });
      if (!r0) { X.annNoel2 = 0; this.save(); return; }
      await this.discord('POST', `/channels/${ch}/messages`, card(0x2ecc71, [gal(GIF.noel), txt('# 🎄 Calendrier de l\'Avent et Père Noël secret'),
        txt(`### 🎁 \`/avent\` : une case à ouvrir chaque jour jusqu'au 24\nDes pièces tous les jours, des **boosters XP**, des **objets de collection** le 12 et le 24…\nEt si tu ouvres **au moins 15 cases**, **+500 🪙 de bonus** le 24 ! Il en reste encore **${25 - pp().d}** (dont celle d'aujourd'hui), c'est le moment de commencer.`),
        txt('### 🎅 `/pere-noel-secret` : le grand échange de cadeaux du serveur\n**Inscris-toi** jusqu\'au **20 décembre à 20 h** (`/pere-noel-secret participer`).\nLe bot tire au sort la personne que tu vas gâter et te l\'envoie **en privé** 🤫. Tu lui offres des pièces avec un petit mot, et **tout le monde ouvre ses cadeaux le 25 décembre à 10 h** dans #mini-jeux.\nChaque Père Noël qui offre un cadeau reçoit **+100 🪙** de remerciement, et personne ne reste sans cadeau.'), sep(),
        txt('### ☃️ `/boule-de-neige @quelqu\'un` : la grande bataille de l\'hiver\nUne boule toutes les 2 min, **4 🪙 par touche**, et le **6 janvier à 20 h** le podium gagne **500 / 300 / 150 🪙** (+ un objet unique pour le roi de la neige).'),
        txt('### ❄️ Il neige dans Discolife !\nFlocons sur la maison et **bonnet de Père Noël sur tous les avatars** jusqu\'au 6 janvier (bouton ❄️ en haut pour les couper).'),
        txt('### 🛡️ Un serveur ouvert, mais protégé\nFaux Nitro et arnaques bloqués automatiquement · insultes racistes bloquées · protection automatique contre les vagues de faux comptes.\nInvite tes potes sans crainte 🏠'), sep(),
        txt('-# Joyeuses fêtes à toute La Maison 🎄')]));
    },

    async announceQuizCerveau() { // grosse annonce de la mise à jour des quiz cerveau (demande de Warren, 18/12/2026), une seule fois
      const X = this.X(); if (X.annCerveau === 1 || Date.now() > Date.UTC(2026, 11, 31)) return;
      const ch = await this.chanId(/annonce/i, 0) || this.env.ANNOUNCE_CHANNEL_ID; if (!ch) return; X.annCerveau = 1; this.save();
      const mj = await this.chanId(/mini-jeux/i, 0);
      const r0 = await this.discord('POST', `/channels/${ch}/messages`, { content: '@everyone 🧠 **GROSSE MISE À JOUR DES QUIZ !** Musclez vos cerveaux…', allowed_mentions: { parse: ['everyone'] } });
      if (!r0) { X.annCerveau = 0; this.save(); return; }
      await this.discord('POST', `/channels/${ch}/messages`, card(0xa66bff, [gal(GIF.annonce), txt('# 🧠 Les quiz cerveau débarquent à La Maison'),
        txt('Les quiz, c\'est le cœur du serveur. Alors on a vu les choses en grand : **plus de 230 nouvelles questions** façon **test de QI**, plus des questions **créées à l\'infini** qui ne se répètent jamais.'),
        txt('### 🆕 6 nouveaux thèmes\n🧠 **Logique & QI** · suites, intrus, analogies, pièges de raisonnement (129 questions)\n🕵️ **Énigmes et charades** · « qu\'est-ce qui a des dents mais ne mord jamais ? »\n✅ **Vrai ou faux** · les idées reçues qu\'on croit toutes vraies…\n😀 **Rébus en emojis** · devine le film, le manga ou l\'expression : 🦁👑 = ?\n🧮 **Calcul mental et suites** · générés à l\'infini\n🔀 **Anagrammes** · remets les lettres dans l\'ordre, à l\'infini aussi'),
        txt('### 🟢🟡🔴 Trois niveaux de difficulté\nChaque question cerveau a son niveau : **facile**, **moyen** ou **difficile**.\nUne question 🔴 difficile rapporte **+1 point** en quiz et **40 🪙 au lieu de 25** au quiz express. À vous de prouver qui a le plus gros cerveau 😏'),
        txt(`### 🧠 La pause cerveau\nDans **tous les quiz à thème** (sport, ciné, Antilles, Noël…), une question cerveau s\'invite par surprise : une dans le quiz spécial, **deux** dans le méga quiz. Même les experts en foot vont devoir réfléchir 😂`),
        txt(`### 🎮 Comment jouer\n⚡ **Quiz express** surprise 2 fois par jour${mj ? ` dans <#${mj}>` : ''} : il pioche maintenant aussi dans les questions cerveau\n🎯 \`/quiz-special\` et 🧠 \`/mega-quiz\` : nouveaux thèmes + option **niveau** (lancés par le boss et les 🎲 maîtres du jeu)\n📅 Le **méga quiz du mercredi** continue, avec ses pauses cerveau\nLe bot te dit toujours si tu chauffes 🔥 ou refroidis 🥶, et propose un indice si ça bloque.`),
        sep(), txt('### 👀 Et ce n\'est que le début…\nLa prochaine mise à jour amène les quiz **directement dans Discolife** : une vraie **salle Quiz** avec buzzer, à jouer ensemble en vocal. Restez connectés 🚀'),
        txt('-# Une question fausse ou une idée de question ? Dites-le dans 🐛・bugs-et-idées')]));
    },

    async announceDisco2() { // annonce des nouveautés du jeu Discolife (salle Quiz, défi du jour, album, réflexe…), une seule fois, après celle des quiz
      const X = this.X(); if (X.annDisco2 === 1 || X.annCerveau !== 1 || Date.now() > Date.UTC(2026, 11, 31)) return;
      if (!X.annCerveauT) { X.annCerveauT = Date.now(); this.save(); return; } if (Date.now() - X.annCerveauT < 20 * 60e3) return; // 20 min après l'annonce des quiz
      const ch = await this.chanId(/annonce/i, 0) || this.env.ANNOUNCE_CHANNEL_ID; if (!ch) return; X.annDisco2 = 1; this.save();
      const r = await this.discord('POST', `/channels/${ch}/messages`, card(0x4fe3ff, [gal(GIF.nouveau), txt('# 🚀 Surprise : les quiz sont DÉJÀ dans Discolife !'),
        txt('On avait dit « prochaine mise à jour »… elle est là 😎 Ouvre Discolife (fusée 🚀 dans un salon vocal) et file en **🎮 salle gaming** :'),
        txt('### 🧠 Salle Quiz\n8 questions, 20 s chacune, **le plus rapide marque**. 16 thèmes au choix (cerveau, logique, rébus, musique, ciné, Antilles…) et 3 niveaux. Seul ou à plusieurs, en vocal c\'est encore mieux.\n### 📅 Défi cerveau du jour\n5 questions, **les mêmes pour tout le monde**, une seule tentative. Classement du jour, **+30 🪙** pour un sans-faute.\n### ⚡ Tournoi réflexe\nAttends le vert… et tape ! 5 manches, faux départ interdit.'),
        txt('### 📖 Ton album\nVoitures, animaux, meubles, badges : remplis les pages pour gagner **jusqu\'à 300 🪙 par page** (dans ta chambre ou à l\'arcade).\n### 🎤 Studio\nQuiz musique et Devine la mélodie, directement au studio.\n### 🏙️ La ville s\'agrandit\n12 nouveaux bâtiments : gare, hôpital, théâtre, aéroport… jusqu\'à l\'🌌 observatoire.\n### ☃️ Boules de neige\nOuvre le profil d\'un membre dans le jeu et bombarde-le ! Ça compte pour la grande bataille de `/boule-de-neige`.'),
        sep(), txt('-# Un bug ou une idée ? 🐛・bugs-et-idées')]));
      if (!r) { X.annDisco2 = 0; this.save(); }
    },

    async noel2Tick() {
      try { await this.psnTick(); } catch (e) { console.log('psn', e); }
      try { await this.raidTick(); } catch (e) { console.log('raid', e); }
      try { await this.ensureOpenServer(); } catch (e) { console.log('serveur ouvert', e); }
      try { await this.announceNoel2(); } catch (e) { console.log('annonce noel2', e); }
      try { await this.announceQuizCerveau(); } catch (e) { console.log('annonce cerveau', e); }
      try { await this.announceDisco2(); } catch (e) { console.log('annonce disco2', e); }
    },
  });
}
