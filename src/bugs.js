// Discolife — salon 🐛 bugs & idées : chaque message devient un ticket, le bot répond tout de suite,
// les tickets (et les erreurs JS des joueurs) sont lisibles sur /api/bugs pour la maintenance automatique.
// Les réponses de correction arrivent avec le code : src/bug-replies.json, posté au prochain déploiement.
import REPLIES from './bug-replies.json';
import { card, txt } from './plus.js';

const BUG = /bug|beug|marche pas|fonctionne pas|bloqu|crash|plant|erreur|probl|souci|impossible|freeze|lag|disparu|bizarre|ne s'affiche|n'apparait|perdu/i;
const IDEA = /id[ée]e|propos|ajout|ce serait|ça serait|faudrait|pourrait|suggest|j'aimerais|rajout/i;

// réponses immédiates du bot aux soucis fréquents (en plus du ticket)
const FAQ = [
  [/\b(pets?|animal|animaux|compagnon)\b/i, '🐾 Astuce : les pets s\'achètent dans l\'onglet **chambre** de Discolife ; si la fenêtre du nom ne s\'ouvre pas, ferme et relance l\'Activité.'],
  [/jante|couleur|peinture|phare|garage|voiture/i, '🚗 Astuce : dans le garage, choisis d\'abord ta voiture puis l\'onglet **Couleurs** ; la voiture est garée automatiquement après chaque changement.'],
  [/\b(musique|son|studio|musico)\b/i, '🎵 Astuce : pour la musique en vocal, utilise le bot **Musico** ; dans Discolife, vérifie que le son de l\'Activité n\'est pas coupé.'],
  [/charg|lance pas|écran noir|ecran noir|s'ouvre pas|ouvre pas|activit/i, '🔄 Astuce : ferme l\'Activité, quitte le vocal, reviens et relance. Sur téléphone, mets l\'appli Discord à jour.'],
  [/pi[eè]ce|coins|argent|perdu mes/i, '🪙 Astuce : tes pièces sont sauvegardées sur le serveur ; tape **/profil** pour voir ton solde réel.'],
  [/\b(valo|rangs?|rank)\b/i, '🎯 Astuce : en attendant le suivi automatique, choisis ton rang avec **/valo rang**.'],
  [/notif|chiffre/i, '🔔 Astuce : si une notif affiche des chiffres bizarres, dis-moi sur quel téléphone, ça aide à corriger.'],
];

export function installBugs(House) {
  Object.assign(House.prototype, {
    async ensureBugCh() {
      const X = this.X(), g = this.env.GUILD_ID; const chs = await this.discord('GET', `/guilds/${g}/channels`); if (!chs) return;
      const ex = chs.find(c => c.id === X.bugCh) || chs.find(c => /bugs?-et-id/i.test(c.name)); if (ex) { X.bugCh = ex.id; this.save(); return; }
      const mj = chs.find(c => c.type === 0 && /mini-jeux/i.test(c.name));
      const c = await this.discord('POST', `/guilds/${g}/channels`, { name: '🐛・bugs-et-idées', type: 0, parent_id: mj ? mj.parent_id : null, rate_limit_per_user: 30,
        topic: '🐛 Un bug sur Discolife ou un bot ? 💡 Une idée ? Écris-le ici : le bot crée un ticket, ça part en correction automatique et tu as la réponse ici.' });
      if (!c) return; X.bugCh = c.id; this.save();
      await this.discord('POST', `/channels/${c.id}/messages`, card(0x3bd16f, [txt('# 🐛 Bugs & 💡 idées'),
        txt('Un truc ne marche pas sur **Discolife** ou un bot ? Une idée pour le serveur ?\n**Écris-le ici, simplement.** Plus tu donnes de détails, plus vite c\'est réglé :\n• ce que tu faisais (jeu, menu, commande…)\n• ce qui s\'est passé\n• téléphone ou PC'),
        txt('🤖 Le bot te répond tout de suite avec un **numéro de ticket**. Les tickets sont vérifiés et corrigés régulièrement, et tu reçois la réponse **ici, en réponse à ton message** ✅'),
        txt('-# 30 s entre deux messages · pas de spam, merci 🙏')]));
    },
    async bugReport(d) {
      const X = this.X(); if (!X.bugCh || d.channel_id !== X.bugCh || !d.author || d.author.bot) return;
      const text = String(d.content || '').trim(); if (text.length < 6 && !(d.attachments || []).length) return;
      const B = this.world.bugs = this.world.bugs || { n: 0, list: [] };
      const kind = BUG.test(text) ? 'bug' : IDEA.test(text) ? 'idee' : 'autre';
      const id = ++B.n; B.list.push({ id, mid: d.id, uid: d.author.id, name: (d.member && d.member.nick) || d.author.global_name || d.author.username, text: text.slice(0, 1500),
        img: (d.attachments || []).slice(0, 3).map(a => a.url), t: Date.now(), kind, status: 'ouvert' });
      if (B.list.length > 300) B.list = B.list.slice(-300); this.save();
      await this.discord('PUT', `/channels/${d.channel_id}/messages/${d.id}/reactions/${encodeURIComponent(kind === 'idee' ? '💡' : '👀')}/@me`);
      const msg = kind === 'bug' ? `🐛 **Ticket #${id}** créé, merci ! Je vérifie et je te réponds ici dès que c'est corrigé.`
        : kind === 'idee' ? `💡 **Idée #${id}** notée, merci ! Elle sera étudiée et tu auras la réponse ici.`
        : `📝 **Ticket #${id}** noté. Si c'est un bug, dis-moi ce que tu faisais et sur quel appareil, ça aide beaucoup !`;
      const tip = kind !== 'idee' ? (FAQ.find(f => f[0].test(text)) || [])[1] : null;
      await this.discord('POST', `/channels/${d.channel_id}/messages`, { content: msg + (tip ? '\n' + tip : ''), message_reference: { message_id: d.id, fail_if_not_exists: false }, allowed_mentions: { parse: [] } });
    },
    // erreurs JavaScript remontées par les clients Discolife
    clientErr(p, m) {
      const E = this.world.cerr = this.world.cerr || []; const msg = String(m.m || '').slice(0, 300), at = String(m.at || '').slice(0, 200); if (!msg) return;
      const ex = E.find(x => x.m === msg && x.at === at); if (ex) { ex.n++; ex.last = Date.now(); ex.ua = String(m.ua || '').slice(0, 120); }
      else { E.push({ m: msg, at, n: 1, first: Date.now(), last: Date.now(), ua: String(m.ua || '').slice(0, 120) }); if (E.length > 60) E.shift(); }
    },
    bugsView() {
      const B = this.world.bugs || { list: [] }, ans = this.X().bugAns || {};
      return { tickets: B.list.slice(-80).map(x => ({ id: x.id, t: new Date(x.t).toISOString(), kind: x.kind, status: x.status, answered: !!ans[x.id], name: (x.name || '').split(/\s/)[0], text: x.text, img: x.img })),
        clientErrors: (this.world.cerr || []).slice().sort((a, b) => b.last - a.last).slice(0, 40).map(x => ({ ...x, first: new Date(x.first).toISOString(), last: new Date(x.last).toISOString() })) };
    },
    // réponses livrées avec le code (src/bug-replies.json) : [{ id, status: 'corrigé'|'ajouté'|'refusé'|'info'|'en cours', text }]
    async bugRepliesTick() {
      const X = this.X(); if (!X.bugCh) return; X.bugAns = X.bugAns || {}; const B = this.world.bugs || { list: [] }; let n = 0;
      for (const r of (Array.isArray(REPLIES) ? REPLIES : [])) {
        const key = r.status + '|' + r.text; if (X.bugAns[r.id] === key) continue; const tk = B.list.find(x => x.id === r.id); if (!tk) continue; if (++n > 5) break;
        const em = { 'corrigé': '✅', 'ajouté': '🎉', 'refusé': '🙅', 'info': 'ℹ️', 'en cours': '🔧' }[r.status] || '💬';
        const ok = await this.discord('POST', `/channels/${X.bugCh}/messages`, { content: `${em} <@${tk.uid}> **Ticket #${r.id} · ${r.status}**\n${r.text}`, message_reference: { message_id: tk.mid, fail_if_not_exists: false }, allowed_mentions: { users: [tk.uid] } });
        if (!ok) continue; X.bugAns[r.id] = key; tk.status = r.status;
        if (['corrigé', 'ajouté'].includes(r.status)) await this.discord('PUT', `/channels/${X.bugCh}/messages/${tk.mid}/reactions/${encodeURIComponent('✅')}/@me`);
      }
      if (n) this.save();
    },
  });
}
