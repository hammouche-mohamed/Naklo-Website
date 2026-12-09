/** Readable names for the activity log (the stored value is a code such as "access.change"). */
type Lang = "fr" | "en" | "ar";

const LABELS: Record<string, [fr: string, en: string, ar: string]> = {
  "access.change": ["Codes d'accès modifiés", "Access codes changed", "تغيير رموز الدخول"],
  "access.reset": ["Accès réinitialisé", "Access reset", "إعادة تعيين الدخول"],
  "access.reset_by_email": ["Accès réinitialisé par e-mail", "Access reset by e-mail", "إعادة تعيين الدخول بالبريد"],
  "access.session_revoke": ["Appareil déconnecté", "Device signed out", "تسجيل خروج جهاز"],
  "access.sessions_revoke_all": ["Tous les appareils déconnectés", "All devices signed out", "تسجيل خروج كل الأجهزة"],
  "address.approve": ["Nouvelle adresse acceptée", "New address approved", "قبول العنوان الجديد"],
  "address.reject": ["Nouvelle adresse refusée", "New address declined", "رفض العنوان الجديد"],
  "address.release": ["Adresse libérée", "Address released", "تحرير العنوان"],
  "address.set": ["Adresse choisie", "Address chosen", "اختيار العنوان"],
  "bill.discount": ["Remise accordée", "Discount given", "منح تخفيض"],
  "bill.discount_refused": ["Remise refusée", "Discount refused", "رفض تخفيض"],
  "bill.pay": ["Addition encaissée", "Bill paid", "تحصيل فاتورة"],
  "cash.close": ["Tiroir-caisse fermé", "Cash drawer closed", "إغلاق درج النقود"],
  "cash.open": ["Tiroir-caisse ouvert", "Cash drawer opened", "فتح درج النقود"],
  "customer.delete": ["Client supprimé", "Customer deleted", "حذف زبون"],
  "invoice.amount_mismatch": ["Montant de facture différent", "Invoice amount mismatch", "اختلاف مبلغ الفاتورة"],
  "invoice.approve": ["Paiement validé", "Payment approved", "قبول الدفع"],
  "invoice.reject": ["Paiement refusé", "Payment rejected", "رفض الدفع"],
  "kit.done": ["Kit livré", "Kit delivered", "تسليم الطقم"],
  "kit.reopen": ["Kit rouvert", "Kit reopened", "إعادة فتح الطقم"],
  "limits.extra": ["Limites augmentées", "Limits raised", "رفع الحدود"],
  "limits.reset": ["Limites remises à zéro", "Limits reset", "إعادة ضبط الحدود"],
  "order.cancel": ["Commande annulée", "Order cancelled", "إلغاء طلب"],
  "order.pay": ["Commande encaissée", "Order paid", "تحصيل طلب"],
  "order.change.refused": ["Changement de commande refusé", "Order change refused", "رفض تغيير طلب"],
  "order.paid.changed": ["Commande payée modifiée", "Paid order changed", "تعديل طلب مدفوع"],
  "pack.create": ["Formule créée", "Pack created", "إنشاء عرض مجمّع"],
  "pack.delete": ["Formule supprimée", "Pack deleted", "حذف عرض مجمّع"],
  "pack.update": ["Formule modifiée", "Pack changed", "تعديل عرض مجمّع"],
  "promo.create": ["Promotion créée", "Promotion created", "إنشاء تخفيض"],
  "promo.delete": ["Promotion supprimée", "Promotion deleted", "حذف تخفيض"],
  "promo.update": ["Promotion modifiée", "Promotion changed", "تعديل تخفيض"],
  "qr.change_request": ["Changement de QR demandé", "QR change requested", "طلب تغيير رمز QR"],
  "qr.reissue": ["QR code remplacé", "QR code replaced", "استبدال رمز QR"],
  "settings.address": ["Adresse modifiée", "Address changed", "تغيير العنوان"],
  "settings.address_released": ["Adresse libérée", "Address released", "تحرير العنوان"],
  "settings.address_request": ["Changement d'adresse demandé", "Address change requested", "طلب تغيير العنوان"],
  "settings.money": ["Réglages d'argent modifiés", "Money settings changed", "تغيير إعدادات المال"],
  "subscription.pause": ["Abonnement mis en pause", "Subscription paused", "إيقاف الاشتراك مؤقتاً"],
  "subscription.resume": ["Abonnement repris", "Subscription resumed", "استئناف الاشتراك"],
  "table.activate": ["Table activée", "Table switched on", "تفعيل طاولة"],
  "table.delete": ["Table supprimée", "Table deleted", "حذف طاولة"],
};

const ROLES: Record<string, [string, string, string]> = {
  OWNER: ["Propriétaire", "Owner", "المالك"],
  WAITER: ["Serveur", "Waiter", "النادل"],
  KITCHEN: ["Cuisine", "Kitchen", "المطبخ"],
  CASHIER: ["Caisse", "Cashier", "الصندوق"],
  GUEST: ["Client", "Guest", "الزبون"],
  PLATFORM: ["Naklo", "Naklo", "Naklo"],
};

const at = (lang: Lang) => (lang === "ar" ? 2 : lang === "en" ? 1 : 0);

export const auditLabel = (action: string, lang: Lang) => LABELS[action]?.[at(lang)] ?? action;
export const roleLabel = (role: string, lang: Lang) => ROLES[role]?.[at(lang)] ?? role;
