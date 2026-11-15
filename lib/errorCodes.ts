/**
 * What the user reads for an API error. Every API error carries a `code` (see docs/ERROR_CODES.md);
 * the codes below have a message in each language, the rest show the server's message plus the code.
 * `{name}` placeholders are filled from the response's `vars`.
 */
type L = "fr" | "en" | "ar";
const WAIT_MSG: Record<L, string> = {
  fr: "Trop de tentatives incorrectes. Réessayez dans {wait}.",
  en: "Too many wrong tries. Try again in {wait}.",
  ar: "محاولات خاطئة كثيرة. حاول مرة أخرى بعد {wait}.",
};

/** "15 seconds", "3 minutes", "2 hours 5 minutes" in the user's language. */
export function formatWait(seconds: number, lang: string): string {
  const l = (["fr", "en", "ar"].includes(lang) ? lang : "fr") as L;
  const u = {
    fr: { s: (n: number) => `${n} seconde${n > 1 ? "s" : ""}`, m: (n: number) => `${n} minute${n > 1 ? "s" : ""}`, h: (n: number) => `${n} heure${n > 1 ? "s" : ""}` },
    en: { s: (n: number) => `${n} second${n > 1 ? "s" : ""}`, m: (n: number) => `${n} minute${n > 1 ? "s" : ""}`, h: (n: number) => `${n} hour${n > 1 ? "s" : ""}` },
    ar: { s: (n: number) => `${n} ثانية`, m: (n: number) => `${n} دقيقة`, h: (n: number) => `${n} ساعة` },
  }[l];
  const sec = Math.max(1, Math.ceil(seconds));
  if (sec < 60) return u.s(sec);
  if (sec < 3600) return u.m(Math.ceil(sec / 60));
  const h = Math.floor(sec / 3600), m = Math.ceil((sec % 3600) / 60);
  return m && m < 60 ? `${u.h(h)} ${u.m(m)}` : u.h(m === 60 ? h + 1 : h);
}

const T: Record<string, Record<L, string>> = {
  "SUB-008": { fr: "Cette offre n'existe plus. Rechargez la page.", en: "This plan no longer exists. Reload the page.", ar: "هذه الباقة لم تعد موجودة. أعد تحميل الصفحة." },
  "SUB-009": {
    fr: "Vous utilisez {tables} table(s) et {waiters} serveur(s) ; l'offre {plan} en permet {maxTables} et {maxWaiters}. Choisissez une offre plus grande ou supprimez-en d'abord.",
    en: "You use {tables} table(s) and {waiters} waiter account(s); {plan} allows {maxTables} and {maxWaiters}. Choose a bigger plan or remove some first.",
    ar: "تستخدم {tables} طاولة و{waiters} نادلًا؛ باقة {plan} تسمح بـ {maxTables} و{maxWaiters}. اختر باقة أكبر أو احذف بعضها أولًا.",
  },
  "SUB-010": {
    fr: "Votre abonnement est actif encore {days} jour(s). Vous pourrez renouveler dans les {window} derniers jours, ou passer dès maintenant à une offre supérieure.",
    en: "Your subscription is active for {days} more day(s). You can renew in the last {window} days, or upgrade to a bigger plan now.",
    ar: "اشتراكك ساري لـ {days} يومًا أخرى. يمكنك التجديد في آخر {window} أيام، أو الترقية إلى باقة أكبر الآن.",
  },
  "SUB-011": {
    fr: "Un paiement a déjà été confirmé aujourd'hui. Un deuxième paiement le même jour n'est pas possible ; passer à une offre supérieure, oui.",
    en: "A payment was already confirmed today. A second payment on the same day is not possible; an upgrade to a bigger plan is.",
    ar: "تم تأكيد دفعة اليوم بالفعل. لا يمكن دفع مرة ثانية في اليوم نفسه، لكن الترقية إلى باقة أكبر ممكنة.",
  },
  "SUB-012": {
    fr: "Cette référence de paiement a déjà été utilisée. Vérifiez la référence de votre virement.",
    en: "This payment reference was already used. Check the reference of your transfer.",
    ar: "رقم مرجع الدفع هذا استُخدم من قبل. تحقق من مرجع تحويلك.",
  },
  "SUB-007": { fr: "L'abonnement n'est pas en pause.", en: "The subscription is not paused.", ar: "الاشتراك ليس في وضع الإيقاف المؤقت." },
  "SUB-014": { fr: "Un essai gratuit ne peut pas être mis en pause.", en: "A free trial can't be paused.", ar: "لا يمكن إيقاف التجربة المجانية مؤقتًا." },
  "SUB-015": { fr: "Seul un abonnement payé et actif peut être mis en pause.", en: "Only an active, paid subscription can be paused.", ar: "يمكن إيقاف الاشتراك المدفوع والنشط فقط مؤقتًا." },
  "GWY-001": { fr: "Trop de requêtes. Patientez une minute.", en: "Too many requests. Wait a minute.", ar: "طلبات كثيرة جدًا. انتظر دقيقة." },
  "GWY-005": { fr: "Session expirée. Reconnectez-vous.", en: "Your session ended. Please sign in again.", ar: "انتهت الجلسة. سجّل الدخول من جديد." },
  "GWY-006": { fr: "Abonnement terminé ou en pause. Seule la page de paiement est accessible.", en: "Subscription ended or paused. Only the payment page is available.", ar: "انتهى الاشتراك أو أُوقف مؤقتًا. صفحة الدفع فقط متاحة." },
  "GWY-007": { fr: "Choisissez d'abord un rôle.", en: "Choose a role first.", ar: "اختر دورًا أولًا." },
  "SUB-016": { fr: "Le paiement en ligne n'est pas encore disponible. Contactez-nous.", en: "Online payment is not available yet. Please contact us.", ar: "الدفع عبر الإنترنت غير متاح بعد. تواصل معنا." },
  "SUB-017": { fr: "La page de paiement n'a pas pu s'ouvrir. Rien n'a été débité. Réessayez dans un instant.", en: "The payment page could not be opened. Nothing was charged. Please try again in a moment.", ar: "تعذر فتح صفحة الدفع ولم يُخصم أي مبلغ. حاول مرة أخرى بعد قليل." },
  "AUT-026": { fr: "L'accès depuis cette adresse est bloqué. Contactez le support.", en: "Access from this address is blocked. Please contact support.", ar: "تم حظر الوصول من هذا العنوان. تواصل مع الدعم." },
  "PAY-003": { fr: "Cette demande a déjà été traitée.", en: "This request was already handled.", ar: "تمت معالجة هذا الطلب مسبقًا." },
  "PAY-004": { fr: "Cette demande a déjà été traitée.", en: "This request was already handled.", ar: "تمت معالجة هذا الطلب مسبقًا." },
  "PAY-006": { fr: "Cette demande a déjà été traitée.", en: "This request was already handled.", ar: "تمت معالجة هذا الطلب مسبقًا." },
};

/** Generic server messages that get a translation whatever the code. */
const GENERIC: Record<string, Record<L, string>> = {
  "Server error": { fr: "Erreur du serveur. Réessayez dans un instant.", en: "Server error. Please try again in a moment.", ar: "خطأ في الخادم. حاول مرة أخرى بعد قليل." },
  Unauthorized: { fr: "Session expirée. Reconnectez-vous.", en: "Your session ended. Please sign in again.", ar: "انتهت الجلسة. سجّل الدخول من جديد." },
  Forbidden: { fr: "Vous n'avez pas le droit de faire cela.", en: "You are not allowed to do this.", ar: "غير مسموح لك بهذا الإجراء." },
  "Not found": { fr: "Introuvable. Rechargez la page.", en: "Not found. Reload the page.", ar: "غير موجود. أعد تحميل الصفحة." },
};

export function errorText(code: string | undefined, serverMessage: string, lang: string, vars?: Record<string, string | number>): string {
  const l = (["fr", "en", "ar"].includes(lang) ? lang : "fr") as L;
  let s = (code && T[code]?.[l]) || GENERIC[serverMessage]?.[l] || serverMessage;
  if ((code === "AUT-023" || code === "AUT-024") && typeof vars?.seconds === "number") s = WAIT_MSG[l].replace("{wait}", formatWait(vars.seconds, l));
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return code ? `${s} (${code})` : s;
}
