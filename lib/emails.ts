/** E-mail bodies (French). Plain, readable in any mail app, no external images. */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const da = (n: number) => `${new Intl.NumberFormat("fr-FR").format(n).replace(/ | /g, " ")} DA`;
const day = (d: Date | string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(d));

const frame = (title: string, body: string) => `<!doctype html><html lang="fr"><body style="margin:0;background:#f5f2ec;font-family:Segoe UI,Arial,sans-serif;color:#17130f">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="560" cellspacing="0" cellpadding="0" style="max-width:560px;width:100%;background:#ffffff;border:1px solid #e6e0d6;border-radius:14px">
<tr><td style="padding:26px 30px 8px;font:600 26px Georgia,serif">Naklo</td></tr>
<tr><td style="padding:6px 30px 0;font:500 20px Georgia,serif">${esc(title)}</td></tr>
<tr><td style="padding:14px 30px 28px;font-size:15px;line-height:1.65;color:#3a342c">${body}</td></tr>
<tr><td style="padding:16px 30px;border-top:1px solid #e6e0d6;font-size:12px;color:#6e6558">Menu QR, cuisine et caisse pour restaurants.</td></tr>
</table></td></tr></table></body></html>`;

const row = (k: string, v: string) => `<tr><td style="padding:6px 0;color:#6e6558">${esc(k)}</td><td style="padding:6px 0;text-align:right;font-weight:600">${v}</td></tr>`;
const button = (href: string, label: string) => `<p style="margin:22px 0 0"><a href="${href}" style="background:#17130f;color:#f5f2ec;text-decoration:none;padding:12px 22px;border-radius:999px;display:inline-block;font-weight:600">${esc(label)}</a></p>`;

export function invoiceEmail(i: { restaurant: string; invoiceNo: string; plan: string; cycle: string; amount: number; method?: string | null; reference?: string | null; paidAt: Date; from: Date; until: Date }) {
  const cycle = i.cycle === "yearly" ? "12 mois" : i.cycle === "semi" ? "6 mois" : i.cycle === "quarter" ? "3 mois" : "1 mois";
  return {
    subject: `Reçu de paiement ${i.invoiceNo}  -  ${i.restaurant}`,
    html: frame(
      "Merci, votre paiement est confirmé",
      `<p>Bonjour,</p><p>Nous avons bien reçu le paiement de <b>${esc(i.restaurant)}</b>. Votre abonnement est actif.</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:10px;border-top:1px solid #e6e0d6">
${row("Reçu n°", esc(i.invoiceNo))}${row("Offre", esc(i.plan))}${row("Durée", cycle)}${row("Montant", da(i.amount))}
${i.method ? row("Paiement", esc(i.method)) : ""}${i.reference ? row("Référence", esc(i.reference)) : ""}${row("Payé le", day(i.paidAt))}${row("Valable jusqu'au", day(i.until))}
</table><p style="margin-top:18px;color:#6e6558;font-size:13px">Conservez cet e-mail comme justificatif de paiement.</p>`
    ),
  };
}

export function reminderEmail(r: { restaurant: string; daysLeft: number; endDate: Date; trial: boolean; renewUrl: string }) {
  const when = r.daysLeft <= 1 ? "demain" : `dans ${r.daysLeft} jours`;
  return {
    subject: r.trial ? `Votre essai gratuit se termine ${when}  -  ${r.restaurant}` : `Votre abonnement se termine ${when}  -  ${r.restaurant}`,
    html: frame(
      r.trial ? `Votre essai se termine ${when}` : `Votre abonnement se termine ${when}`,
      `<p>Bonjour,</p><p>${r.trial ? "L'essai gratuit" : "L'abonnement"} de <b>${esc(r.restaurant)}</b> se termine le <b>${day(r.endDate)}</b>.
Après cette date, vous avez 5 jours pour régler ; passé ce délai, le restaurant est mis en pause et vos clients ne pourront plus commander.</p>
<p>Pour continuer sans interruption, choisissez votre offre et envoyez votre paiement depuis la page Abonnement.</p>${button(r.renewUrl, "Renouveler mon abonnement")}`
    ),
  };
}

export function expiredEmail(r: { restaurant: string; renewUrl: string }) {
  return {
    subject: `Votre abonnement a expiré  -  ${r.restaurant}`,
    html: frame("Votre abonnement a expiré", `<p>Bonjour,</p><p>L'abonnement de <b>${esc(r.restaurant)}</b> est arrivé à son terme : le menu en ligne et la prise de commande sont suspendus.</p><p>Réglez votre abonnement pour les réactiver immédiatement.</p>${button(r.renewUrl, "Réactiver mon restaurant")}`),
  };
}

export function addressNoticeEmail(r: { restaurant: string; address: string; releaseAt: Date; renewUrl: string; last: boolean }) {
  const when = day(r.releaseAt);
  const shown = esc(r.address.replace(/^https?:\/\//, ""));
  return {
    subject: r.last ? `Dernier rappel : votre adresse sera libérée le ${when}  -  ${r.restaurant}` : `Votre adresse est gardée jusqu'au ${when}  -  ${r.restaurant}`,
    html: frame(
      r.last ? "Dernier rappel pour votre adresse" : "Votre essai est terminé",
      `<p>Bonjour,</p><p>L'essai gratuit de <b>${esc(r.restaurant)}</b> est terminé. Nous gardons votre adresse <b>${shown}</b> pour vous jusqu'au <b>${when}</b>.</p><p>Passé cette date, <b>cette adresse ne sera plus à vous</b> et quelqu'un d'autre pourra la prendre. Abonnez-vous avant, et elle reste la vôtre.</p>${button(r.renewUrl, "Choisir mon abonnement")}`
    ),
  };
}

export function resetCodeEmail(r: { code: string; purpose: "account" | "admin"; restaurant?: string }) {
  const what = r.purpose === "admin" ? "le mot de passe de l'espace gestion" : "le mot de passe de votre compte";
  return {
    subject: `Votre code de réinitialisation : ${r.code}`,
    html: frame(
      "Code de réinitialisation",
      `<p>Bonjour,</p><p>Voici le code pour changer ${what}${r.restaurant ? ` de <b>${esc(r.restaurant)}</b>` : ""} :</p><p style="font-size:34px;letter-spacing:8px;font-weight:700;margin:18px 0">${esc(r.code)}</p><p>Il est valable <b>3 minutes</b> et ne fonctionne qu'une fois. Si vous n'avez rien demandé, ignorez ce message : rien n'est modifié et personne ne peut changer votre mot de passe sans ce code.</p>`
    ),
  };
}

export function passwordChangedEmail(r: { purpose: "account" | "admin" }) {
  return {
    subject: "Votre mot de passe a été changé",
    html: frame("Mot de passe changé", `<p>Bonjour,</p><p>${r.purpose === "admin" ? "Le mot de passe de l'espace gestion" : "Le mot de passe de votre compte"} vient d'être changé avec un code envoyé à cette adresse.</p><p><b>Ce n'était pas vous ?</b> Contactez-nous tout de suite.</p>`),
  };
}

export function graceEmail(r: { restaurant: string; renewUrl: string; daysLeft: number }) {
  const last = r.daysLeft <= 1;
  return {
    subject: last ? `Dernier jour avant la fermeture  -  ${r.restaurant}` : `Abonnement expiré : ${r.daysLeft} jour(s) avant la fermeture  -  ${r.restaurant}`,
    html: frame(
      last ? "Dernier jour avant la fermeture" : "Votre abonnement a expiré",
      `<p>Bonjour,</p><p>L'abonnement de <b>${esc(r.restaurant)}</b> est arrivé à son terme. Votre restaurant continue de fonctionner pendant la période de grâce : il vous reste <b>${r.daysLeft} jour(s)</b>, et ces jours sont comptés dans votre abonnement.</p><p>${last ? "<b>Demain, votre restaurant sera mis en pause : le menu en ligne et la prise de commande seront suspendus jusqu'au paiement.</b> " : "Passé ce délai, votre restaurant sera mis en pause (menu en ligne et commandes suspendus) jusqu'au paiement. "}Renouvelez maintenant pour que rien ne s'arrête.</p>${button(r.renewUrl, "Renouveler maintenant")}`
    ),
  };
}

export function welcomeEmail(r: { restaurant: string; ownerName: string; trialDays: number; planName?: string; loginUrl: string; kitchenCode: string; waiterCode?: string; cashierCode?: string }) {
  return {
    subject: `Bienvenue sur Naklo  -  ${r.restaurant}`,
    html: frame(
      `Bienvenue, ${r.ownerName}`,
      `<p>Votre espace <b>${esc(r.restaurant)}</b> est prêt. Vous profitez de <b>${r.trialDays} jours d'essai gratuit</b>${r.planName ? ` sur l'offre ${esc(r.planName)}` : ""}.</p>
<p>Pour commencer : ajoutez vos plats, créez vos tables et imprimez les QR codes.</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:8px;border-top:1px solid #e6e0d6">${row("Code cuisine", esc(r.kitchenCode))}${r.waiterCode ? row("Code serveur", esc(r.waiterCode)) : ""}${r.cashierCode ? row("Code caisse", esc(r.cashierCode)) : ""}</table>
${button(r.loginUrl, "Ouvrir mon espace")}`
    ),
  };
}

export function supportReplyEmail(r: { restaurant: string; subject: string; body: string; url: string }) {
  return {
    subject: `Réponse de l'équipe Naklo  -  ${r.subject}`,
    html: frame("Vous avez une réponse", `<p>Bonjour ${esc(r.restaurant)},</p><blockquote style="margin:12px 0;padding:10px 14px;border-left:3px solid #bf4a05;background:#faf7f1;white-space:pre-wrap">${esc(r.body)}</blockquote>${button(r.url, "Voir la conversation")}`),
  };
}

export function testEmail() {
  return { subject: "Test d'envoi Naklo", html: frame("L'envoi d'e-mails fonctionne", "<p>Si vous lisez ceci, la configuration e-mail de la plateforme est correcte.</p>") };
}

const stat = (label: string, value: string) => `<td align="center" style="padding:10px 6px"><div style="font:600 24px Georgia,serif;color:#17130f">${value}</div><div style="font-size:12px;color:#6e6558">${esc(label)}</div></td>`;

/** "Naklo brought you X orders": first week and monthly. Only sent above the minimum number of orders. */
export function summaryEmail(r: { restaurant: string; title: string; period: string; stats: { orders: number; revenue: number; avgTicket: number; top: { name: string; qty: number }[]; bestDay: string | null; rating: number | null; ratings: number; newCustomers: number }; url: string; first?: boolean }) {
  const s = r.stats;
  const top = s.top.length ? `<p style="margin:18px 0 6px;font-weight:600">Vos plats les plus commandés</p><ol style="margin:0;padding-left:20px">${s.top.map((t) => `<li>${esc(t.name)} <span style="color:#6e6558">(${t.qty}×)</span></li>`).join("")}</ol>` : "";
  const best = s.bestDay ? `<p style="margin:14px 0 0">Votre meilleur jour : <b>${day(s.bestDay)}</b>.</p>` : "";
  const rating = s.rating ? `<p style="margin:6px 0 0">Note moyenne de vos clients : <b>${s.rating} / 5</b> (${s.ratings} avis).</p>` : "";
  const cust = s.newCustomers ? `<p style="margin:6px 0 0">${s.newCustomers} nouveau(x) client(s) enregistré(s).</p>` : "";
  return {
    subject: `${r.first ? "Votre première semaine" : r.title} : ${s.orders} commandes avec Naklo  -  ${r.restaurant}`,
    html: frame(
      r.title,
      `<p>Bonjour,</p><p>${r.first ? `Voici ce que Naklo a fait pour <b>${esc(r.restaurant)}</b> pendant ${esc(r.period)} :` : `Voici le bilan de <b>${esc(r.restaurant)}</b> pour ${esc(r.period)} :`}</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:6px 0;border:1px solid #e6e0d6;border-radius:10px"><tr>${stat("commandes", String(s.orders))}${stat("chiffre d'affaires", da(s.revenue))}${stat("ticket moyen", da(s.avgTicket))}</tr></table>
${top}${best}${rating}${cust}${button(r.url, r.first ? "Voir mon tableau de bord" : "Voir mes statistiques")}`
    ),
  };
}

/** One friendly nudge, after a week with no orders at all. */
export function nudgeEmail(r: { restaurant: string; url: string }) {
  return {
    subject: `Un coup de main pour vos premières commandes ?  -  ${r.restaurant}`,
    html: frame(
      "Prêt pour vos premières commandes ?",
      `<p>Bonjour,</p><p>Votre espace <b>${esc(r.restaurant)}</b> est créé depuis une semaine, mais aucune commande n'a encore été passée. Ce n'est pas rare : il manque souvent une toute petite étape.</p>
<ol style="padding-left:20px"><li>Ajoutez vos plats (vous pouvez coller une liste depuis Excel).</li><li>Ajoutez vos tables et imprimez les QR codes.</li><li>Scannez un QR avec votre téléphone et passez une commande test.</li></ol>
<p>Besoin d'aide ? Répondez à cet e-mail ou écrivez-nous depuis la page « Support » de votre espace : nous vous répondons personnellement.</p>${button(r.url, "Reprendre là où j'en étais")}`
    ),
  };
}
