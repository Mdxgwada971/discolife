// Discolife — boutique enrichie : badge au choix dans le pseudo, titre sur le profil, coffre mystère, booster XP x2.
export const SHOP_BADGES = ['🔥', '👑', '💀', '🌴', '🦁', '🐺', '👻', '🎮', '🍀', '🌙', '🐉', '💫'];
export const SHOP_TITLES = ['Le Boss', 'Roi du drift', 'Légende du quiz', 'Toujours en vocal', 'Pêcheur pro', 'Sniper', 'Maître du chill', 'Gros joueur', 'Fantôme', 'Le Mystérieux', 'Star de La Maison', 'Roi du zouk'];
const BADGE_P = 300, TITLE_P = 200, CHEST_P = 300, BOOST_P = 250;

export function installShop2(House) {
  // XP x2 pendant le booster perso (en plus du boost global éventuel)
  const addXP0 = House.prototype.addXP;
  House.prototype.addXP = function (p, n) { if (p && p.xpBoost > Date.now()) n *= 2; return addXP0.call(this, p, n); };
  // badge acheté ajouté au pseudo, avec les badges automatiques (rang, records)
  const nb0 = House.prototype.nickBadges;
  House.prototype.nickBadges = function (uid) { const b = nb0.call(this, uid) || ''; const p = this.profiles[uid] || {}; return (p.sBadge && SHOP_BADGES.includes(p.sBadge) ? p.sBadge : '') + b; };

  Object.assign(House.prototype, {
    shop2Rows(me) {
      const ob = me.sBadges || [], ot = me.sTitles || [], boost = me.xpBoost > Date.now() ? Math.ceil((me.xpBoost - Date.now()) / 60e3) : 0;
      return [
        { type: 1, components: [{ type: 3, custom_id: 'shopx', placeholder: '🎁 Coffre mystère · booster XP…', options: [
          { label: 'Coffre mystère', value: 'chest', emoji: { name: '🎁' }, description: `${CHEST_P} pièces · pièces, booster ou objet rare` },
          { label: 'Booster XP x2 (1 h)', value: 'boost', emoji: { name: '🚀' }, description: boost ? `Actif encore ${boost} min · rachète pour +1 h` : `${BOOST_P} pièces` }] }] },
        { type: 1, components: [{ type: 3, custom_id: 'shopb', placeholder: '🏷️ Badge à côté de ton pseudo…', options: [
          ...SHOP_BADGES.map(e => ({ label: `Badge ${e}`, value: e, emoji: { name: e }, description: ob.includes(e) ? (me.sBadge === e ? 'Équipé' : 'Acheté · équiper gratuitement') : `${BADGE_P} pièces` })),
          { label: 'Retirer mon badge', value: 'none', emoji: { name: '⚪' } }] }] },
        { type: 1, components: [{ type: 3, custom_id: 'shopt', placeholder: '📜 Titre sur ton profil…', options: [
          ...SHOP_TITLES.map((t, i) => ({ label: t, value: String(i), description: ot.includes(i) ? (me.sTitle === i ? 'Équipé' : 'Acheté · équiper gratuitement') : `${TITLE_P} pièces` })),
          { label: 'Retirer mon titre', value: 'none' }] }] },
      ];
    },
    shop2Info() { return '\n\n🎁 **Coffre mystère** · 🚀 **Booster XP x2** · 🏷️ **Badge dans ton pseudo** · 📜 **Titre de profil**\n🚗 **5 nouvelles voitures** au garage de Discolife (cabriolet, rallye, limousine, électrique, hypercar)\n💎 Objet rare de la semaine : `/limite` · 🔨 Grande enchère du week-end : `/enchere`'; },
    async shop2Buy(me, kind, val, follow) {
      const no = n => follow({ content: `💸 Il te faut **${n} 🪙** (tu en as ${me.coins}).`, flags: 64 });
      if (kind === 'shopx' && val === 'boost') {
        if (me.coins < BOOST_P) return no(BOOST_P); me.coins -= BOOST_P; me.xpBoost = Math.max(Date.now(), me.xpBoost || 0) + 3600e3; this.pushProf(me); this.save();
        return follow({ content: `🚀 **Booster XP x2** actif jusqu'à ${new Date(me.xpBoost).toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' })} ! **−${BOOST_P} 🪙**`, flags: 64 });
      }
      if (kind === 'shopx' && val === 'chest') {
        if (me.coins < CHEST_P) return no(CHEST_P); me.coins -= CHEST_P; const r = Math.random(); let msg;
        if (r < 0.45) { const c = 100 + Math.floor(Math.random() * 151); me.coins += c; msg = `🪙 **${c} pièces**`; }
        else if (r < 0.7) { const c = 300 + Math.floor(Math.random() * 301); me.coins += c; msg = `💰 **${c} pièces** !`; }
        else if (r < 0.8) { me.coins += 1000; msg = '💎 **JACKPOT : 1000 pièces** !!'; }
        else if (r < 0.95) { me.xpBoost = Math.max(Date.now(), me.xpBoost || 0) + 3600e3; msg = '🚀 un **booster XP x2 d\'1 h**'; }
        else { me.lims = me.lims || []; me.lims.push({ e: '🎁', n: 'Trésor du coffre mystère', no: 0, wk: 'chest' + Date.now() }); msg = '✨ l\'objet rare **🎁 Trésor du coffre mystère** (dans ton /profil) !'; }
        this.pushProf(me); this.save(); this.played('coffre');
        return follow({ content: `🎁 Tu ouvres le coffre mystère… et tu gagnes ${msg}\n-# Il te reste ${me.coins} 🪙`, flags: 64 });
      }
      if (kind === 'shopb') {
        if (val === 'none') { me.sBadge = null; this.pushProf(me); this.save(); this.nickRefresh(me.id).catch(() => {}); return follow({ content: '⚪ Badge retiré de ton pseudo.', flags: 64 }); }
        if (!SHOP_BADGES.includes(val)) return follow({ content: 'Badge inconnu.', flags: 64 }); me.sBadges = me.sBadges || [];
        const owned = me.sBadges.includes(val); if (!owned) { if (me.coins < BADGE_P) return no(BADGE_P); me.coins -= BADGE_P; me.sBadges.push(val); }
        me.sBadge = val; if (me.nickBadge === false) me.nickBadge = true; this.pushProf(me); this.save(); const r = await this.nickRefresh(me.id).catch(() => null);
        return follow({ content: `${val} Badge équipé${owned ? '' : ` (**−${BADGE_P} 🪙**)`} ! ${r === null ? '\n⚠️ Discord ne me laisse pas modifier ton pseudo (rôle au-dessus du bot) : le badge reste visible sur ton /profil.' : 'Il apparaît à côté de ton pseudo.'}`, flags: 64 });
      }
      if (kind === 'shopt') {
        if (val === 'none') { me.sTitle = null; this.pushProf(me); this.save(); return follow({ content: 'Titre retiré.', flags: 64 }); }
        const i = +val; if (!SHOP_TITLES[i]) return follow({ content: 'Titre inconnu.', flags: 64 }); me.sTitles = me.sTitles || [];
        const owned = me.sTitles.includes(i); if (!owned) { if (me.coins < TITLE_P) return no(TITLE_P); me.coins -= TITLE_P; me.sTitles.push(i); }
        me.sTitle = i; this.pushProf(me); this.save();
        return follow({ content: `📜 Titre **« ${SHOP_TITLES[i]} »** équipé${owned ? '' : ` (**−${TITLE_P} 🪙**)`} ! Il s'affiche sur ton /profil.`, flags: 64 });
      }
      return follow({ content: 'Article inconnu.', flags: 64 });
    },
  });
}
