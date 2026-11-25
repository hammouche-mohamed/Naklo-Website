/**
 * What a platform ASSISTANT (role PLATFORM_ASSISTANT, hired by the super admin) can be allowed to do.
 * Client-safe: only data. The real check is server-side (lib/platformAccess.ts); the screens only hide what is not allowed.
 * Never assignable (super admin only): tariffs/plans, platform settings, backups, deleting a restaurant, managing assistants.
 */
export const PERMS = [
  { key: "restaurants", sensitive: false, fr: "Voir les restaurants", en: "See restaurants", ar: "عرض المطاعم", hint: { fr: "Liste, fiches, limites. Sans chiffre d'affaires.", en: "List, details, limits. No revenue.", ar: "القائمة والتفاصيل والحدود. دون إيرادات." } },
  { key: "restaurants_edit", sensitive: false, fr: "Modifier un restaurant", en: "Edit a restaurant", ar: "تعديل مطعم", hint: { fr: "Nom, e-mail de facturation, suspendre / réactiver.", en: "Name, billing e-mail, suspend / reactivate.", ar: "الاسم وبريد الفواتير والتعليق / إعادة التفعيل." } },
  { key: "restaurants_create", sensitive: false, fr: "Créer un restaurant", en: "Create a restaurant", ar: "إنشاء مطعم", hint: { fr: "Ouvre un compte pour un restaurant.", en: "Opens an account for a restaurant.", ar: "فتح حساب لمطعم." } },
  { key: "restaurants_access", sensitive: true, fr: "Récupérer les accès", en: "Recover access", ar: "استرجاع الوصول", hint: { fr: "Réinitialiser mots de passe et codes, e-mail du propriétaire.", en: "Reset passwords and codes, owner e-mail.", ar: "إعادة تعيين كلمات المرور والرموز وبريد المالك." } },
  { key: "grants", sensitive: false, fr: "Geste commercial", en: "Grants", ar: "منح", hint: { fr: "Prolonger l'essai / l'abonnement, tables et serveurs en plus.", en: "Extend trial / subscription, extra tables and waiters.", ar: "تمديد التجربة / الاشتراك وطاولات ونُدل إضافية." } },
  { key: "addresses", sensitive: false, fr: "Adresses (sous-domaines)", en: "Addresses (subdomains)", ar: "العناوين", hint: { fr: "Changer / libérer une adresse, demandes d'adresse.", en: "Change / release an address, address requests.", ar: "تغيير / تحرير عنوان وطلبات العناوين." } },
  { key: "qr", sensitive: false, fr: "QR codes et kits", en: "QR codes and kits", ar: "رموز QR والمجموعات", hint: { fr: "QR, NFC, tâches de kits.", en: "QR, NFC, kit tasks.", ar: "QR وNFC ومهام المجموعات." } },
  { key: "support", sensitive: false, fr: "Support", en: "Support", ar: "الدعم", hint: { fr: "Lire et répondre aux messages.", en: "Read and answer messages.", ar: "قراءة الرسائل والرد." } },
  { key: "traffic", sensitive: false, fr: "Trafic", en: "Traffic", ar: "الزيارات", hint: { fr: "Statistiques de visites.", en: "Visit statistics.", ar: "إحصاءات الزيارات." } },
  { key: "security", sensitive: false, fr: "Sécurité (lecture)", en: "Security (read)", ar: "الأمان (قراءة)", hint: { fr: "Voir et acquitter les alertes.", en: "See and acknowledge alerts.", ar: "عرض التنبيهات وتأكيدها." } },
  { key: "blocking", sensitive: true, fr: "Blocage d'IP", en: "IP blocking", ar: "حظر العناوين", hint: { fr: "Bloquer / débloquer des adresses IP.", en: "Block / unblock IP addresses.", ar: "حظر وإلغاء حظر عناوين IP." } },
  { key: "logs", sensitive: false, fr: "Journal", en: "Journal", ar: "السجل", hint: { fr: "Journal d'audit de la plateforme.", en: "Platform audit journal.", ar: "سجل تدقيق المنصة." } },
  { key: "errors", sensitive: false, fr: "Erreurs", en: "Errors", ar: "الأخطاء", hint: { fr: "Erreurs techniques et codes.", en: "Technical errors and codes.", ar: "الأخطاء التقنية والرموز." } },
  { key: "money", sensitive: true, fr: "Argent et chiffres", en: "Money and figures", ar: "المال والأرقام", hint: { fr: "Tableau de bord, paiements, factures, revenus, MRR, changement de plan.", en: "Dashboard, payments, invoices, revenue, MRR, plan change.", ar: "لوحة القيادة والمدفوعات والفواتير والإيرادات وتغيير الخطة." } },
] as const;

export type Perm = (typeof PERMS)[number]["key"];
export const PERM_KEYS: Perm[] = PERMS.map((p) => p.key);
export const isPerm = (k: unknown): k is Perm => typeof k === "string" && (PERM_KEYS as string[]).includes(k);

export const PRESETS: { id: string; fr: string; en: string; ar: string; perms: Perm[] }[] = [
  { id: "support", fr: "Support", en: "Support", ar: "الدعم", perms: ["restaurants", "support", "restaurants_access", "addresses"] },
  { id: "onboarding", fr: "Mise en route", en: "Onboarding", ar: "التهيئة", perms: ["restaurants", "restaurants_create", "restaurants_edit", "addresses", "qr", "grants"] },
  { id: "observer", fr: "Observateur", en: "Observer", ar: "مراقب", perms: ["restaurants", "traffic", "security", "logs", "errors"] },
];
