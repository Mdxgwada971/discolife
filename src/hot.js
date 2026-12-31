// Discolife — /quiz-hot : test de pureté hebdomadaire (salon 🔞, lancé uniquement par le propriétaire du serveur).
// Seuls les volontaires (bouton « Je joue ») participent et peuvent recevoir des votes. Votes anonymes,
// score de pureté visible seulement par le joueur, sauf s'il choisit de le partager.
import { txt, sep, gal, row, btn, card, GIF } from './plus.js';

// type : j = je n'ai jamais (Déjà / Jamais), v = qui est le plus susceptible (vote), t = vérité (un volontaire tiré au sort répond dans le salon)
const HOT = {
  1: [
    ['j', "Je n'ai jamais stalké le profil d'un(e) ex à 3 h du matin."], ['j', "Je n'ai jamais menti sur mon nombre d'ex."],
    ['j', "Je n'ai jamais embrassé quelqu'un dont je ne connaissais pas le prénom."], ['j', "Je n'ai jamais eu un crush sur quelqu'un de ce serveur."],
    ['j', "Je n'ai jamais envoyé un vocal que j'ai regretté direct."], ['j', "Je n'ai jamais dragué quelqu'un juste pour un pari."],
    ['v', 'Qui est le plus susceptible de tomber amoureux en une seule soirée ?'], ['v', "Qui est le plus susceptible d'avoir un crush secret ici ?"],
    ['v', 'Qui est le plus susceptible de se faire griller en train de stalker un ex ?'], ['v', 'Qui est le plus susceptible de draguer le serveur ou la serveuse au resto ?'],
    ['t', 'Vérité : ton premier bisou, c\'était où ? (le lieu, pas besoin du nom)'], ['t', 'Vérité : ton type physique en 3 mots ?'],
    ['t', "Vérité : la pire technique de drague qu'on t'ait faite ?"], ['t', 'Vérité : le dernier message que tu as effacé avant de l\'envoyer, ça disait quoi ?'],
  ],
  2: [
    ['j', "Je n'ai jamais envoyé un message chaud à la mauvaise personne."], ['j', "Je n'ai jamais embrassé deux personnes dans la même soirée."],
    ['j', "Je n'ai jamais eu une relation secrète."], ['j', "Je n'ai jamais dormi chez quelqu'un dès le premier rendez-vous."],
    ['j', "Je n'ai jamais recontacté un ex juste pour une nuit."], ['j', "Je n'ai jamais dormi tout(e) nu(e)."],
    ['j', "Je n'ai jamais fait un câlin un peu trop long… exprès."],
    ['v', "Qui est le plus susceptible d'avoir l'historique de recherche le plus inavouable ?"], ['v', "Qui est le plus susceptible d'avoir un plan à 3 h du matin ce week-end ?"],
    ['v', "Qui est le plus susceptible d'avoir embrassé quelqu'un dans un endroit très risqué ?"], ['v', "Qui est le plus susceptible de sortir avec l'ex d'un pote ?"],
    ['v', 'Qui est le plus susceptible d\'avoir des conversations à supprimer d\'urgence ?'],
    ['t', 'Vérité : la tenue (ou l\'absence de tenue 😏) dans laquelle tu dors vraiment ?'], ['t', 'Vérité : ton record entre « salut » et le premier bisou ?'],
    ['t', 'Vérité : la partie de ton corps dont tu es le plus fier ou la plus fière ?'], ['t', "Vérité : l'endroit le plus risqué où tu as embrassé quelqu'un ?"],
    ['t', "Vérité : quelqu'un de ce serveur t'a déjà fait de l'effet ? Oui ou non, sans donner de nom 😇"],
  ],
  3: [
    ['j', "Je n'ai jamais fait semblant pour faire plaisir à quelqu'un."], ['j', "Je n'ai jamais été surpris(e) en pleine action par quelqu'un."],
    ['j', "Je n'ai jamais envoyé une photo osée."], ['j', "Je n'ai jamais eu une aventure sans lendemain."],
    ['j', "Je n'ai jamais fait ça dans une voiture."], ['j', "Je n'ai jamais réalisé un de mes fantasmes."],
    ['j', "Je n'ai jamais fait ça ailleurs que dans un lit."],
    ['v', 'Qui est le plus susceptible d\'avoir le plus gros « body count » du serveur ?'], ['v', "Qui est le plus susceptible d'avoir déjà fait ça dans un lieu public ?"],
    ['v', 'Qui est le plus susceptible d\'être le ou la plus coquin(e) en secret ?'], ['v', 'Qui est le plus susceptible de réveiller les voisins ?'],
    ['v', "Qui est le plus susceptible d'avoir un fantasme vraiment inavouable ?"],
    ['t', 'Vérité : ton plus gros fantasme, en 3 mots maximum.'], ['t', "Vérité : l'endroit le plus fou où tu as fait ça (juste le lieu) ?"],
    ['t', 'Vérité : ta note sur 10 pour ta dernière nuit ?'], ['t', "Vérité : ce qui t'attire le plus chez quelqu'un, en un seul mot ?"],
    ['t', 'Vérité : ta pire expérience au lit, en une phrase ?'],
  ],
};
export const HOT_BANK = HOT;
const PINK = 0xff2d6f, TIMEOUT = 150e3, MAXP = 25;
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// 12 questions de plus en plus piquantes : 4 par niveau, avec au moins un de chaque type dans chaque niveau
export function hotPick() {
  const out = [];
  for (const lv of [1, 2, 3]) { const B = shuffle(HOT[lv]); const pick = ['j', 'v', 't'].map(t => B.find(q => q[0] === t)); for (const q of B) { if (pick.length >= 4) break; if (!pick.includes(q)) pick.push(q); } out.push(...shuffle(pick).map(([type, q]) => ({ type, q, lv }))); }
  return out;
}

export function installHot(House) {
  Object.assign(House.prototype, {
    H() { return this.world.hot; },
    async isBoss(uid) {
      const X = this.X(); if (!X.ownerId) { const g = await this.discord('GET', `/guilds/${this.env.GUILD_ID}`); if (g && g.owner_id) { X.ownerId = g.owner_id; this.save(); } }
      return !!X.ownerId && X.ownerId === uid;
    },
    // le boss + son co-admin Eleazar / Tiwizi (retrouvé tout seul par son pseudo sur le serveur)
    async hotHost(uid, isAdm, name) {
      if (await this.isBoss(uid)) return true; const X = this.X(); const RE = /[eé]l[eé]azar|t[iy]wi[sz]+[iy]/i;
      if (!X.hotCo && isAdm && RE.test(name || '')) { X.hotCo = uid; this.save(); }
      if (false) { /* recherche par pseudo retirée : n'importe qui pouvait prendre le pseudo (co-admin seulement via /quiz-hot co-admin ou admin) */
        const found = new Map(); for (const q of ['tywizzy', 'eleazar', 'tiwizi', 'éléazar']) { const r = await this.discord('GET', `/guilds/${this.env.GUILD_ID}/members/search?query=${encodeURIComponent(q)}&limit=10`);
          for (const m of Array.isArray(r) ? r : []) if (m.user && !m.user.bot && RE.test([m.nick, m.user.global_name, m.user.username].join(' '))) found.set(m.user.id, 1); }
        if (!found.size) for (const p of Object.values(this.profiles || {})) if (p && p.id && RE.test(p.name || '')) found.set(p.id, 1); // repli : profils connus du bot
        if (found.size === 1) { X.hotCo = [...found.keys()][0]; this.save(); }
      }
      return !!X.hotCo && X.hotCo === uid;
    },
    async hotCommand(d, me, reply, chId, isAdm) {
      if (d.name !== 'quiz-hot') return null; const X = this.X();
      const co = ((d.options || []).find(o => o.name === 'co-admin') || {}).value;
      if (co) { // le boss désigne lui-même son co-admin : salon 👑・vip-plus créé tout de suite
        if (!(await this.isBoss(me.id))) return reply('🔒 Seul le boss peut choisir le co-admin du quiz hot.');
        X.hotCo = co; X.hotCoCh = null; this.save(); const r = await this.hotCoWelcome();
        return reply(r || '⚠️ Je n\'ai pas réussi à créer le salon. Vérifie que le bot a bien la permission « Gérer les salons ».');
      }
      if (!(await this.hotHost(me.id, isAdm, me.name))) return reply('🔒 Le quiz hot ne peut être lancé que par le boss et Eleazar.');
      if (!X.oseCh) return reply('⚠️ Le salon 🔞 n\'est pas encore prêt.');
      if (chId !== X.oseCh) return reply(`🔞 Le quiz hot se lance uniquement dans <#${X.oseCh}>.`);
      const H = this.H(); if (H && H.phase !== 'end') return reply('⏳ Un quiz hot est déjà en cours (bouton ⛔ pour l\'arrêter).');
      const L = this.L(); if (L.qs && L.qs.on && L.qs.ch === X.oseCh) return reply('⏳ Un quiz osé est en cours dans ce salon, attends qu\'il finisse.');
      this.world.hot = { id: Date.now(), ch: X.oseCh, phase: 'lobby', at: Date.now(), players: [], names: {}, qs: hotPick(), i: -1, ans: {}, jam: {}, recap: [], told: [] };
      const m = await this.discord('POST', `/channels/${X.oseCh}/messages`, this.hotLobby()); if (m) this.world.hot.msg = m.id; this.save();
      return reply('🔥 Quiz hot ouvert ! Appuie sur ▶️ quand tout le monde a rejoint (2 joueurs minimum).');
    },
    hotLobby(closed) {
      const H = this.H(); const list = H.players.length ? H.players.map(u => H.names[u]).join(', ') : 'personne pour l\'instant';
      return card(PINK, [gal(GIF.soiree), txt('# 🔥 Quiz hot · test de pureté de la semaine'),
        txt('12 questions **de plus en plus piquantes** : *je n\'ai jamais*, *vérité* et *qui est le plus susceptible*.\n\n🙋 **Seuls ceux qui cliquent « Je joue » participent** et peuvent recevoir des votes.\n🤫 Les votes sont anonymes, ton score de pureté n\'est visible que par toi (sauf si tu le partages).\n🎭 Une vérité te gêne ? Tu as le droit de passer, sans te justifier.'),
        sep(), txt(`**Joueurs (${H.players.length}) :** ${list}`),
        ...(closed ? [txt(closed)] : [row(btn('Je joue', 'hot:join', 3, '🔥'), btn('Lancer', 'hot:go', 1, '▶️'), btn('Annuler', 'hot:stop', 4, '⛔'))]),
        txt('-# 18+ uniquement · Respect obligatoire : on rigole, on n\'humilie personne.')]);
    },
    hotQCard(done) {
      const H = this.H(), Q = H.qs[H.i]; const flame = '🌶️'.repeat(Q.lv); const n = Object.keys(H.ans).length;
      const head = txt(`## ${flame} Question ${H.i + 1}/${H.qs.length}`); const parts = [head];
      if (Q.type === 'j') {
        parts.push(txt(`### 🍷 ${Q.q}`));
        if (done) { const y = Object.values(H.ans).filter(v => v === 1).length; parts.push(txt(`🍷 **${y}** l'ont déjà fait · 😇 **${n - y}** jamais`)); }
        else parts.push(txt(`-# Réponds en secret · ${n}/${H.players.length} réponses`), row(btn('Déjà', 'hot:a:1', 4, '🍷'), btn('Jamais', 'hot:a:0', 3, '😇'), btn('Suivante', 'hot:next', 2, '⏭️')));
      } else if (Q.type === 'v') {
        parts.push(txt(`### 😈 ${Q.q}`));
        if (done) parts.push(txt(Q.res || 'Personne n\'a voté 🤷'));
        else parts.push(txt(`-# Vote anonyme (pas pour toi-même) · ${n}/${H.players.length} votes`),
          { type: 1, components: [{ type: 3, custom_id: 'hot:v', placeholder: 'Choisis quelqu\'un…', options: H.players.slice(0, MAXP).map(u => ({ label: String(H.names[u]).slice(0, 80), value: u })) }] },
          row(btn('Suivante', 'hot:next', 2, '⏭️')));
      } else {
        parts.push(txt(`### 🎤 ${Q.q}`), txt(`👉 C'est à **${H.names[Q.who]}** de répondre ici dans le salon.`));
        if (done) parts.push(txt(Q.res || '⏭️ Question passée.'));
        else parts.push(row(btn('J\'ai répondu', 'hot:t:ok', 3, '✅'), btn('Je passe', 'hot:t:skip', 2, '🙈'), btn('Suivante', 'hot:next', 2, '⏭️')));
      }
      return card(PINK, parts, { allowed_mentions: { parse: [] } });
    },
    async hotNext(id) {
      const H = this.H(); if (!H || H.id !== id || H.phase !== 'gap') return;
      H.i++; if (H.i >= H.qs.length) return this.hotEnd();
      const Q = H.qs[H.i]; H.ans = {}; H.phase = 'q'; H.at = Date.now();
      if (Q.type === 't') { let pool = H.players.filter(u => !H.told.includes(u)); if (!pool.length) { H.told = []; pool = H.players; } Q.who = pool[Math.floor(Math.random() * pool.length)]; H.told.push(Q.who); }
      this.save(); const m = await this.discord('POST', `/channels/${H.ch}/messages`, Q.type === 't' ? { ...this.hotQCard(), content: `<@${Q.who}>`, allowed_mentions: { users: [Q.who] } } : this.hotQCard());
      if (m) { H.qmsg = m.id; this.save(); }
    },
    async hotClose() {
      const H = this.H(); if (!H || H.phase !== 'q') return; const Q = H.qs[H.i]; H.phase = 'gap'; H.at = Date.now();
      if (Q.type === 'j') for (const [u, v] of Object.entries(H.ans)) { const s = H.jam[u] = H.jam[u] || { y: 0, n: 0 }; v ? s.y++ : s.n++; }
      if (Q.type === 'v') { const c = {}; for (const v of Object.values(H.ans)) c[v] = (c[v] || 0) + 1; const best = Math.max(0, ...Object.values(c)); const top = Object.keys(c).filter(u => c[u] === best);
        if (best) { Q.res = `😈 **${top.map(u => H.names[u]).join(' & ')}** avec ${best} vote${best > 1 ? 's' : ''}`; H.recap.push(`• ${Q.q.replace(/^Qui est le plus susceptible /, '').replace(/ \?$/, '')} → **${top.map(u => H.names[u]).join(' & ')}**`); } }
      if (Q.type === 't' && !Q.res) Q.res = '⏭️ Pas de réponse, on passe.';
      this.save(); if (H.qmsg) await this.discord('PATCH', `/channels/${H.ch}/messages/${H.qmsg}`, this.hotQCard(true));
      const id = H.id; setTimeout(() => this.hotNext(id).catch(e => console.log('hot', e)), 4000);
    },
    hotScore(u) { const s = (this.H() || {}).jam?.[u]; if (!s || !(s.y + s.n)) return null; return Math.round(100 * s.n / (s.y + s.n)); },
    async hotEnd() {
      const H = this.H(); H.phase = 'end'; H.at = Date.now();
      const sc = H.players.map(u => this.hotScore(u)).filter(v => v !== null); const avg = sc.length ? Math.round(sc.reduce((a, b) => a + b, 0) / sc.length) : null;
      for (const u of H.players) { const p = this.liveProfile(u); p.coins += 25; this.pushProf(p); }
      this.save(); this.played('quizhot');
      await this.discord('POST', `/channels/${H.ch}/messages`, card(PINK, [gal(GIF.soiree), txt('# 🔥 Fin du quiz hot !'),
        txt(avg === null ? 'Pas assez de réponses pour calculer la pureté du groupe.' : `😇 **Pureté moyenne du groupe : ${avg} %**`),
        ...(H.recap.length ? [sep(), txt('**Les votes de la soirée :**\n' + H.recap.join('\n'))] : []), sep(),
        txt(`🪙 +25 pièces pour les ${H.players.length} joueurs.\n📊 Ton score est secret : clique pour le voir, ou partage-le si tu l'assumes 😏`),
        row(btn('Mon score', 'hot:me', 1, '📊'), btn('Partager mon score', 'hot:share', 2, '📢')),
        txt('-# Prochain test de pureté la semaine prochaine 🔥')]));
    },
    async hotButton(to, ok, me, follow, values) {
      const H = this.H(); const eph = content => follow({ content, flags: 64 });
      if (!H) return eph('⌛ Aucun quiz hot en cours.');
      const isP = H.players.includes(me.id);
      if (to === 'me' || to === 'share') {
        if (!isP) return eph('Tu n\'as pas joué à ce quiz hot.'); const s = this.hotScore(me.id); if (s === null) return eph('Tu n\'as répondu à aucun « je n\'ai jamais ».');
        const label = s >= 85 ? 'ange 😇' : s >= 60 ? 'plutôt sage 🙂' : s >= 35 ? 'coquin(e) 😏' : 'démon 😈';
        if (to === 'me') return eph(`📊 Ton score de pureté : **${s} %** (${label})`);
        if (this.limited(me.id, 'hotshare', 60e3)) return eph('⏳ Déjà partagé.');
        await this.discord('POST', `/channels/${H.ch}/messages`, { content: `📢 **${me.name}** assume : **${s} %** de pureté (${label})`, allowed_mentions: { parse: [] } }); return eph('📢 Partagé !');
      }
      if (H.phase === 'end') return eph('⌛ Ce quiz hot est terminé.');
      const boss = await this.hotHost(me.id, false, me.name);
      if (to === 'join') {
        if (H.phase !== 'lobby') return eph('⌛ La partie a déjà commencé, rendez-vous au prochain !');
        const i = H.players.indexOf(me.id); if (i >= 0) H.players.splice(i, 1); else { if (H.players.length >= MAXP) return eph('Complet (25 joueurs max).'); H.players.push(me.id); H.names[me.id] = me.name; }
        this.save(); await eph(i >= 0 ? '↩️ Tu ne joues plus.' : '🔥 Tu es dans la partie ! Tu peux passer n\'importe quelle vérité.');
        if (H.msg && !this.limited('hot', 'lobby', 1500)) await this.discord('PATCH', `/channels/${H.ch}/messages/${H.msg}`, this.hotLobby()); return;
      }
      if (to === 'go' || to === 'stop') {
        if (!boss) return eph('🔒 Seuls le boss et Eleazar peuvent faire ça.');
        if (to === 'stop') { H.phase = 'end'; this.save(); if (H.msg) await this.discord('PATCH', `/channels/${H.ch}/messages/${H.msg}`, this.hotLobby('⛔ Partie annulée.')); if (H.qmsg) await this.discord('PATCH', `/channels/${H.ch}/messages/${H.qmsg}`, { components: [] }).catch(() => {}); return eph('⛔ Quiz hot arrêté.'); }
        if (H.phase !== 'lobby') return eph('La partie est déjà lancée.'); if (H.players.length < 2) return eph('Il faut au moins 2 joueurs.');
        H.phase = 'gap'; H.at = Date.now(); this.save(); if (H.msg) await this.discord('PATCH', `/channels/${H.ch}/messages/${H.msg}`, this.hotLobby('▶️ C\'est parti !'));
        await eph('▶️ Lancé !'); return this.hotNext(H.id);
      }
      if (H.phase !== 'q') return eph('⏳ Attends la prochaine question.');
      const Q = H.qs[H.i];
      if (to === 'next') { if (!boss) return eph('🔒 Seuls le boss et Eleazar peuvent passer à la suivante.'); await eph('⏭️'); return this.hotClose(); }
      if (!isP) return eph('🙋 Tu ne joues pas à cette partie (il fallait cliquer « Je joue » au début).');
      if (to === 'a' && Q.type === 'j') { H.ans[me.id] = ok === '1' ? 1 : 0; this.save(); await eph(ok === '1' ? '🍷 Noté, en secret.' : '😇 Noté, en secret.'); }
      else if (to === 'v' && Q.type === 'v') { const v = values[0]; if (!H.players.includes(v)) return eph('Ce joueur ne participe pas.'); if (v === me.id) return eph('😏 Pas le droit de voter pour toi-même.'); H.ans[me.id] = v; this.save(); await eph(`🗳️ Vote enregistré pour **${H.names[v]}** (anonyme).`); }
      else if (to === 't' && Q.type === 't') { if (me.id !== Q.who && !boss) return eph('Ce n\'est pas ton tour 😉'); Q.res = ok === 'ok' ? `✅ **${H.names[Q.who]}** a répondu !` : `🙈 **${H.names[Q.who]}** a passé son tour.`; this.save(); await eph('👍'); return this.hotClose(); }
      else return eph('⌛ Cette question est terminée.');
      if (Object.keys(H.ans).length >= H.players.length) return this.hotClose();
      if (H.qmsg && !this.limited('hot', 'q', 2000)) await this.discord('PATCH', `/channels/${H.ch}/messages/${H.qmsg}`, this.hotQCard());
    },
    async hotCoWelcome() { // salon privé « 👑・vip-plus » (Warren + Eleazar) : message de bienvenue + 3 mentions, une seule fois
      const X = this.X(); if (X.hotCoCh) return; if (!X.hotCo) await this.hotHost('', false, ''); if (!X.hotCo) return; await this.isBoss('');
      const g = this.env.GUILD_ID, ALLOW = String((1 << 10) | (1 << 11) | (1 << 16)); const chs = await this.discord('GET', `/guilds/${g}/channels`); if (!chs) return;
      let ch = chs.find(c => c.type === 0 && c.name === '👑・vip-plus');
      if (!ch) ch = await this.discord('POST', `/guilds/${g}/channels`, { name: '👑・vip-plus', type: 0, topic: '👑 Salon privé VIP++ : Warren et Eleazar uniquement', parent_id: this.world.vipCategory || undefined,
        permission_overwrites: [{ id: g, type: 0, deny: String(1 << 10) }, ...[X.ownerId, X.hotCo].filter(Boolean).map(id => ({ id, type: 1, allow: ALLOW }))] });
      else await this.discord('PUT', `/channels/${ch.id}/permissions/${X.hotCo}`, { type: 1, allow: ALLOW }); // salon déjà là : on s'assure qu'il y a accès
      if (!ch) return null; X.hotCoCh = ch.id; this.save(); const dm = ch;
      const ok = await this.discord('POST', `/channels/${dm.id}/messages`, { ...card(PINK, [txt(`## 👋 Salut <@${X.hotCo}>, petit message de la part de Warren`), txt(`👑 Bienvenue dans le salon **VIP++** : il n'y a que ${X.ownerId ? `<@${X.ownerId}>` : 'Warren'} et toi ici.`),
        txt(`🐛 **Une idée ou un bug ?** Écris-le quand tu veux dans ${X.bugCh ? `<#${X.bugCh}>` : 'le salon 🐛・bugs-et-idées'} : tes messages seront **traités en priorité**.`),
        sep(), txt(`🔥 **Nouveauté : le \`/quiz-hot\`**, un test de pureté avec des questions de plus en plus piquantes (*je n'ai jamais*, *vérité*, *qui est le plus susceptible*), dans ${X.oseCh ? `<#${X.oseCh}>` : 'le salon 🔞'}.\nIl n'est activé que pour **Warren et toi** : vous êtes les deux seuls à pouvoir le lancer.`),
        txt('⚠️ **À utiliser avec précaution** : seulement entre adultes, seuls ceux qui cliquent « Je joue » participent, et on n\'insiste jamais si quelqu\'un passe une question.')]), allowed_mentions: { users: [X.hotCo] } });
      for (let i = 0; i < 2; i++) await this.discord('POST', `/channels/${ch.id}/messages`, { content: `<@${X.hotCo}> 👋`, allowed_mentions: { users: [X.hotCo] } });
      const msg = ok ? `👑 Salon <#${ch.id}> créé pour toi et <@${X.hotCo}>, message posté avec 3 mentions.` : `⚠️ Salon <#${ch.id}> créé mais je n'ai pas pu y poster le message.`;
      await this.ownerDM(msg); return msg;
    },
    async hotTick() { // filet de sécurité si un minuteur s'est perdu
      try { await this.hotCoWelcome(); } catch (e) { console.log('hot dm', e); }
      const H = this.H(); if (!H) return; const age = Date.now() - H.at;
      if (H.phase === 'lobby' && age > 30 * 60e3) { H.phase = 'end'; this.save(); if (H.msg) await this.discord('PATCH', `/channels/${H.ch}/messages/${H.msg}`, this.hotLobby('⌛ Partie expirée.')); }
      else if (H.phase === 'q' && age > TIMEOUT) await this.hotClose();
      else if (H.phase === 'gap' && age > 30e3) await this.hotNext(H.id);
      else if (H.phase === 'end' && age > 7 * 864e5) delete this.world.hot;
    },
  });
}
