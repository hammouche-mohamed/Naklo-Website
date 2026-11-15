/**
 * Plan lines (features, tags, descriptions) are free text typed by the platform owner, so they
 * cannot live in the dictionaries. The standard lines that ship with a fresh install are translated
 * here; any custom text you write in the platform panel is shown exactly as typed.
 */
const T: Record<string, { en: string; ar: string }> = {
  "Tout Simple": { en: "Everything in Simple", ar: "كل ما في باقة Simple" },
  "Tout Plus": { en: "Everything in Plus", ar: "كل ما في باقة Plus" },
  "Menu QR et commandes à table": { en: "QR menu and table ordering", ar: "قائمة QR وطلبات الطاولة" },
  "Écran cuisine": { en: "Kitchen screen", ar: "شاشة المطبخ" },
  "Statistiques de base": { en: "Basic statistics", ar: "إحصائيات أساسية" },
  "Stock et ingrédients": { en: "Stock and ingredients", ar: "المخزون والمكونات" },
  "Promotions et réservations": { en: "Promotions and reservations", ar: "العروض والحجوزات" },
  "Adresse web personnalisée": { en: "Custom web address", ar: "عنوان ويب مخصص" },
  "Support prioritaire": { en: "Priority support", ar: "دعم ذو أولوية" },
  "Recommandé": { en: "Recommended", ar: "موصى به" },
  "Pour un petit café ou un snack.": { en: "For a small café or snack bar.", ar: "لمقهى صغير أو وجبات خفيفة." },
  "Pour un restaurant qui grandit.": { en: "For a growing restaurant.", ar: "لمطعم في نمو." },
  "Tables et serveurs illimités, sans limite de croissance.": { en: "Unlimited tables and waiters, no growth limit.", ar: "طاولات ونُدل بلا حدود، دون سقف للنمو." },
};

export function planText(s: string, lang: string): string {
  if (lang !== "en" && lang !== "ar") return s;
  return T[s.trim()]?.[lang] ?? s;
}
