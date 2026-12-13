/**
 * Terms of service and privacy policy, in French, English and Arabic.
 * Company details come from one place (lib/brand.ts → NAKLO.legal*): fill them in once and every page follows.
 * ⚠ These texts are a solid starting point written for how Naklo actually works; have a lawyer read them before launch.
 */
export type LegalLang = "fr" | "en" | "ar";
export interface LegalSection {
  h: string;
  p: string[];
}
export interface LegalDoc {
  title: string;
  updated: string; // label, the date is added by the page
  intro: string;
  sections: LegalSection[];
}

type Vars = { company: string; email: string; city: string };
const fill = (s: string, v: Vars) => s.replaceAll("{company}", v.company).replaceAll("{email}", v.email).replaceAll("{city}", v.city);

/* ─────────────────────────────── TERMS ─────────────────────────────── */
const TERMS: Record<LegalLang, LegalDoc> = {
  fr: {
    title: "Conditions d'utilisation",
    updated: "Dernière mise à jour",
    intro: "Ces conditions régissent l'utilisation de Naklo par les restaurants (« vous »). En créant un compte, vous les acceptez.",
    sections: [
      { h: "1. Le service", p: ["Naklo est un service en ligne pour restaurants : menu consultable par QR code ou carte NFC, commande depuis le téléphone du client, écran cuisine, outils de service en salle, caisse, statistiques et gestion d'équipe. Il est fourni par {company}.", "Naklo ne vend pas de repas et ne traite pas les paiements de vos clients : le règlement des repas se fait entre vous et vos clients, en dehors de Naklo."] },
      { h: "2. Votre compte", p: ["Vous êtes responsable de l'exactitude des informations de votre compte et de la confidentialité de vos mots de passe et codes (connexion, gestion, cuisine, serveur). Ne les partagez qu'avec votre équipe.", "Vous êtes responsable de ce que font les personnes à qui vous donnez accès. Prévenez-nous immédiatement si vous pensez qu'un accès a été compromis : nous pouvons réinitialiser vos mots de passe et codes sur demande vérifiée."] },
      { h: "3. Abonnement et paiement", p: ["L'abonnement dépend du nombre de tables et des fonctions de l'offre choisie. Les prix sont en dinars algériens (DA), par trois mois, par semestre ou par an. Vous payez par CIB, Edahabia, virement ou espèces ; votre offre est activée dès que nous confirmons le paiement. Nous ne prélevons aucune commission sur vos ventes.", "Essai gratuit : la durée est indiquée à l'inscription et l'essai ouvre l'offre de base ; une offre supérieure est payante. Une succursale d'un même établissement ne bénéficie pas d'un nouvel essai.", "À la fin de la période payée, vous disposez de 5 jours pour régler. Passé ce délai, le restaurant est mis en pause : vos clients ne peuvent plus commander et l'accès à l'application est limité à la page de paiement, jusqu'au règlement.", "Pause volontaire : vous pouvez mettre un abonnement payé et actif en pause. Les jours restants sont conservés, rien n'est facturé pendant la pause, le menu est fermé, et vous retrouvez vos jours en reprenant. Un essai gratuit ne peut pas être mis en pause.", "Une période déjà payée n'est pas remboursée, sauf geste commercial de notre part ou obligation légale. Nous vous prévenons au moins 30 jours avant tout changement de prix."] },
      { h: "4. Utilisation acceptable", p: ["Vous vous engagez à : ne publier que des informations exactes sur vos plats et vos prix ; n'utiliser que des photos dont vous avez les droits ; ne pas tenter de contourner la sécurité, de copier le service, d'en faire l'ingénierie inverse ou de revendre l'accès ; ne pas perturber le service pour les autres restaurants.", "Nous pouvons suspendre un compte en cas d'abus, de contenu illégal ou d'impayé, après vous avoir prévenu quand c'est possible."] },
      { h: "5. Vos contenus et vos données", p: ["Votre menu, vos photos, votre logo et vos données restent à vous. Vous nous donnez le droit de les afficher et de les traiter uniquement pour faire fonctionner Naklo pour vous. Le logiciel, la marque et le design de Naklo restent notre propriété.", "Sur demande, nous vous remettons une copie de votre menu et de vos données clients. Si vous fermez votre compte, vos données sont supprimées dans un délai de 30 jours ; les sauvegardes de sécurité sont écrasées au plus tard 90 jours après."] },
      { h: "6. Disponibilité et responsabilité", p: ["Nous faisons au mieux pour que le service soit disponible en continu, mais nous ne garantissons pas l'absence d'interruption (maintenance, panne d'internet, force majeure). Prévoyez une solution de repli (carnet de commandes) en cas de coupure.", "Dans les limites permises par la loi, notre responsabilité est limitée au montant que vous avons payé au cours des 3 derniers mois, et nous ne répondons pas des pertes de ventes indirectes."] },
      { h: "7. Fin du contrat", p: ["Vous pouvez arrêter à tout moment : l'abonnement court jusqu'à la fin de la période payée. Nous pouvons mettre fin au contrat en cas de manquement grave, avec préavis raisonnable."] },
      { h: "8. Modifications et droit applicable", p: ["Nous pouvons faire évoluer ces conditions ; en cas de changement important, nous vous prévenons à l'avance par e-mail ou dans l'application. Ces conditions sont soumises au droit algérien ; en cas de litige, les tribunaux de {city} sont compétents après tentative de règlement amiable."] },
      { h: "9. Contact", p: ["Pour toute question : {email}, ou la messagerie « Support » de votre espace."] },
    ],
  },
  en: {
    title: "Terms of service",
    updated: "Last updated",
    intro: "These terms govern how restaurants (“you”) use Naklo. By creating an account you accept them.",
    sections: [
      { h: "1. The service", p: ["Naklo is an online service for restaurants: a menu guests open by QR code or NFC card, ordering from the guest's phone, a kitchen screen, floor-service tools, a cash register, statistics and team management. It is provided by {company}.", "Naklo does not sell meals and does not process your guests' payments: guests pay you directly, outside Naklo."] },
      { h: "2. Your account", p: ["You are responsible for the accuracy of your account details and for keeping your passwords and codes (sign-in, management, kitchen, waiter) secret. Share them only with your team.", "You are responsible for what the people you give access to do. Tell us immediately if you think access was compromised: we can reset your passwords and codes on a verified request."] },
      { h: "3. Subscription and payment", p: ["The subscription depends on your number of tables and the features of the plan you choose. Prices are in Algerian dinars (DA), per three months, six months or year. You pay by CIB, Edahabia, bank transfer or cash; your plan is activated once we confirm the payment. We take no commission on your sales.", "Free trial: its length is shown at sign-up and it opens the basic plan; a bigger plan is paid. A branch of an existing business does not get a new trial.", "When the paid period ends you have 5 days to pay. After that the restaurant is paused: guests can no longer order and access to the app is limited to the payment page until you pay.", "Voluntary pause: you can pause a paid, active subscription. Your remaining days are kept, nothing is charged during the pause, the menu is closed, and you get your days back when you resume. A free trial cannot be paused.", "A period already paid is not refunded, unless we choose to as a goodwill gesture or the law requires it. We give you at least 30 days' notice of any price change."] },
      { h: "4. Acceptable use", p: ["You agree to: publish accurate information about your dishes and prices; use only photos you have the rights to; not try to bypass security, copy the service, reverse-engineer it or resell access; and not disrupt the service for other restaurants.", "We may suspend an account for abuse, illegal content or non-payment, warning you first where possible."] },
      { h: "5. Your content and your data", p: ["Your menu, photos, logo and data remain yours. You give us the right to display and process them only to run Naklo for you. The software, brand and design of Naklo remain ours.", "On request we give you a copy of your menu and customer data. If you close your account your data is deleted within 30 days; security backups are overwritten no later than 90 days afterwards."] },
      { h: "6. Availability and liability", p: ["We do our best to keep the service available, but we do not guarantee it will never be interrupted (maintenance, internet outages, force majeure). Keep a fallback (an order pad) for outages.", "To the extent the law allows, our liability is limited to what you paid us in the last 3 months, and we are not liable for indirect lost sales."] },
      { h: "7. Ending the contract", p: ["You can stop at any time: the subscription runs until the end of the paid period. We may end the contract for serious breach, with reasonable notice."] },
      { h: "8. Changes and governing law", p: ["We may update these terms; for an important change we tell you in advance by e-mail or in the app. These terms are governed by Algerian law; in a dispute the courts of {city} have jurisdiction after an attempt at an amicable settlement."] },
      { h: "9. Contact", p: ["Any question: {email}, or the “Support” inbox in your workspace."] },
    ],
  },
  ar: {
    title: "شروط الاستخدام",
    updated: "آخر تحديث",
    intro: "تنظّم هذه الشروط استخدام المطاعم («أنتم») لخدمة Naklo. بإنشاء حساب فإنكم توافقون عليها.",
    sections: [
      { h: "1. الخدمة", p: ["Naklo خدمة عبر الإنترنت للمطاعم: قائمة يفتحها الزبون برمز QR أو بطاقة NFC، وطلب من هاتف الزبون، وشاشة للمطبخ، وأدوات لخدمة القاعة، وصندوق، وإحصاءات، وإدارة الفريق. تقدّمها {company}.", "لا تبيع Naklo وجبات ولا تعالج مدفوعات زبائنكم: يدفع الزبون لكم مباشرة خارج Naklo."] },
      { h: "2. حسابكم", p: ["أنتم مسؤولون عن صحة بيانات حسابكم وعن سرّية كلمات المرور والرموز (الدخول، الإدارة، المطبخ، النادل). لا تشاركوها إلا مع فريقكم.", "أنتم مسؤولون عمّا يفعله من تمنحونهم الوصول. أبلغونا فوراً إذا اشتبهتم باختراق أي وصول: يمكننا إعادة تعيين كلمات المرور والرموز بطلب موثّق."] },
      { h: "3. الاشتراك والدفع", p: ["يعتمد الاشتراك على عدد الطاولات وميزات الباقة المختارة. الأسعار بالدينار الجزائري (دج) 3 أشهر أو كل 6 أشهر أو سنوياً. يتم الدفع عبر CIB أو الذهبية أو تحويل بنكي أو نقداً، وتُفعَّل باقتكم بمجرد تأكيدنا للدفع. لا نقتطع أي عمولة من مبيعاتكم.", "التجربة المجانية: تُعرض مدتها عند التسجيل وتفتح الباقة الأساسية، أما الباقة الأكبر فمدفوعة. لا يحصل فرع تابع لمؤسسة قائمة على تجربة جديدة.", "عند انتهاء الفترة المدفوعة لديكم 5 أيام للدفع. بعدها يُوقَف المطعم مؤقتاً: لا يستطيع الزبائن الطلب ويقتصر الدخول إلى التطبيق على صفحة الدفع إلى أن تدفعوا.", "الإيقاف المؤقت الاختياري: يمكنكم إيقاف اشتراك مدفوع ونشط مؤقتاً. تُحفظ أيامكم المتبقية ولا يُحتسب شيء أثناء الإيقاف وتُغلق القائمة، وتستعيدون أيامكم عند الاستئناف. لا يمكن إيقاف التجربة المجانية.", "لا يُسترد مبلغ فترة دُفعت، إلا إذا قررنا ذلك من باب الود أو أوجبه القانون. نُعلمكم قبل 30 يوماً على الأقل بأي تغيير في الأسعار."] },
      { h: "4. الاستخدام المقبول", p: ["تلتزمون بما يلي: نشر معلومات صحيحة عن أطباقكم وأسعاركم، واستعمال صور تملكون حقوقها فقط، وعدم محاولة تجاوز الحماية أو نسخ الخدمة أو هندستها عكسياً أو إعادة بيع الوصول، وعدم تعطيل الخدمة عن المطاعم الأخرى.", "يمكننا تعليق حساب عند إساءة الاستخدام أو المحتوى غير القانوني أو عدم الدفع، بعد تنبيهكم متى أمكن."] },
      { h: "5. محتواكم وبياناتكم", p: ["قائمتكم وصوركم وشعاركم وبياناتكم تبقى ملككم. تمنحوننا حق عرضها ومعالجتها فقط لتشغيل Naklo لكم. البرنامج والعلامة والتصميم يبقون ملكاً لنا.", "عند الطلب نسلّمكم نسخة من قائمتكم وبيانات زبائنكم. إذا أغلقتم حسابكم تُحذف بياناتكم خلال 30 يوماً، وتُستبدل النسخ الاحتياطية الأمنية في أجل أقصاه 90 يوماً بعد ذلك."] },
      { h: "6. التوفر والمسؤولية", p: ["نبذل جهدنا ليبقى الخدمة متاحة، لكننا لا نضمن عدم انقطاعها (صيانة، انقطاع الإنترنت، قوة قاهرة). احتفظوا بحل بديل (دفتر طلبات) عند الانقطاع.", "في حدود ما يسمح به القانون تنحصر مسؤوليتنا في ما دفعتموه لنا خلال آخر 3 أشهر، ولا نتحمل خسائر المبيعات غير المباشرة."] },
      { h: "7. إنهاء العقد", p: ["يمكنكم التوقف في أي وقت: يستمر الاشتراك حتى نهاية الفترة المدفوعة. يمكننا إنهاء العقد عند إخلال جسيم مع مهلة معقولة."] },
      { h: "8. التعديلات والقانون الواجب التطبيق", p: ["قد نحدّث هذه الشروط؛ وعند تغيير مهم نُعلمكم مسبقاً بالبريد أو داخل التطبيق. تخضع هذه الشروط للقانون الجزائري، وعند النزاع تختص محاكم {city} بعد محاولة تسوية ودية."] },
      { h: "9. التواصل", p: ["لأي سؤال: {email}، أو صندوق «الدعم» في فضائكم."] },
    ],
  },
};

/* ─────────────────────────────── PRIVACY ─────────────────────────────── */
const PRIVACY: Record<LegalLang, LegalDoc> = {
  fr: {
    title: "Politique de confidentialité",
    updated: "Dernière mise à jour",
    intro: "Cette page explique quelles données Naklo traite, pourquoi, et quels sont vos droits. Elle s'applique aux restaurants qui utilisent Naklo et aux clients qui commandent depuis un menu Naklo.",
    sections: [
      { h: "1. Qui est responsable de quoi", p: ["Pour les données de votre compte restaurant (propriétaire, équipe, facturation), {company} est responsable du traitement.", "Pour les données de vos clients saisies dans un menu Naklo (commandes, nom et téléphone à emporter, avis), c'est le restaurant qui est responsable du traitement ; Naklo agit pour son compte comme sous-traitant et ne les utilise pas pour autre chose."] },
      { h: "2. Les données que nous traitons", p: ["Restaurants : nom, e-mail, téléphone, informations du restaurant, mot de passe (conservé uniquement sous forme chiffrée), noms et codes de l'équipe, menus et photos, historique des commandes et statistiques, références de paiement et factures, messages au support.", "Clients des restaurants : le contenu de leurs commandes et la table, et, uniquement s'ils les donnent (commande à emporter, offres), leur nom et téléphone ; leur note et commentaire après le repas s'ils en laissent un.", "Techniques : un cookie de session (indispensable à la connexion du personnel), un cookie de table et vos préférences (langue, thème). Le panier, les plats favoris et la liste de « vos commandes » restent sur le téléphone du client, pas sur nos serveurs. Nous enregistrons aussi les erreurs techniques, nettoyées de toute donnée personnelle, pour réparer le service."] },
      { h: "3. Pourquoi, et sur quelle base", p: ["Fournir le service (commandes, cuisine, caisse, statistiques) ; facturer et gérer les abonnements ; assurer la sécurité et prévenir les abus ; respecter nos obligations légales. Les informations facultatives (téléphone d'un client pour les offres) reposent sur son consentement.", "Nous ne vendons pas de données, n'affichons pas de publicité et n'utilisons pas de traceurs publicitaires."] },
      { h: "4. Combien de temps", p: ["Les commandes et statistiques sont conservées tant que le compte du restaurant est actif, afin de lui fournir ses rapports ; le restaurant peut supprimer un client de sa liste à tout moment. Après fermeture du compte, les données sont supprimées sous 30 jours ; les sauvegardes de sécurité sont écrasées sous 90 jours. Les journaux d'erreurs sont gardés au plus 90 jours."] },
      { h: "5. Avec qui nous partageons", p: ["Uniquement avec les prestataires nécessaires au fonctionnement : l'hébergeur de nos serveurs et le service d'envoi d'e-mails. Ils n'ont pas le droit d'utiliser les données pour leur propre compte. Nous ne communiquons des données aux autorités que lorsque la loi l'exige."] },
      { h: "6. Sécurité", p: ["Connexion chiffrée (HTTPS), mots de passe chiffrés, accès limités par rôle, blocage après tentatives répétées, séparation des données de chaque restaurant, sauvegardes régulières et surveillance des erreurs. Aucun système n'étant infaillible, nous vous prévenons sans délai en cas d'incident touchant vos données."] },
      { h: "7. Vos droits", p: ["Conformément à la loi algérienne n° 18-07 relative à la protection des personnes physiques dans le traitement des données à caractère personnel, vous pouvez demander l'accès à vos données, leur rectification, leur suppression, ou vous opposer à un traitement. Pour vos données de compte : écrivez à {email}. Si vous êtes client d'un restaurant, adressez-vous d'abord à ce restaurant ; nous l'aidons à répondre.", "Vous pouvez aussi saisir l'autorité nationale de protection des données à caractère personnel."] },
      { h: "8. Mineurs", p: ["Naklo s'adresse aux professionnels. Nous ne collectons pas sciemment de données d'enfants."] },
      { h: "9. Modifications et contact", p: ["Nous pouvons mettre à jour cette politique ; la date de dernière mise à jour figure en haut de la page. Contact : {email}."] },
    ],
  },
  en: {
    title: "Privacy policy",
    updated: "Last updated",
    intro: "This page explains what data Naklo handles, why, and what your rights are. It applies to restaurants using Naklo and to guests ordering from a Naklo menu.",
    sections: [
      { h: "1. Who is responsible for what", p: ["For your restaurant account data (owner, team, billing), {company} is the data controller.", "For your guests' data entered in a Naklo menu (orders, takeaway name and phone, reviews), the restaurant is the controller; Naklo acts on its behalf as a processor and uses it for nothing else."] },
      { h: "2. The data we handle", p: ["Restaurants: name, e-mail, phone, restaurant details, password (stored only in encrypted form), team names and codes, menus and photos, order history and statistics, payment references and invoices, support messages.", "Restaurant guests: the contents of their orders and the table and, only if they provide them (takeaway, offers), their name and phone; their rating and comment after the meal if they leave one.", "Technical: a session cookie (essential for staff sign-in), a table cookie and your preferences (language, theme). The cart, favourite dishes and “your orders” list stay on the guest's phone, not on our servers. We also record technical errors, scrubbed of personal data, to fix the service."] },
      { h: "3. Why, and on what basis", p: ["To provide the service (orders, kitchen, cash register, statistics); to bill and manage subscriptions; to keep things secure and prevent abuse; to meet legal obligations. Optional information (a guest's phone for offers) is based on their consent.", "We do not sell data, show advertising or use advertising trackers."] },
      { h: "4. How long", p: ["Orders and statistics are kept while the restaurant's account is active, so it keeps its reports; the restaurant can remove a customer from its list at any time. After the account is closed the data is deleted within 30 days; security backups are overwritten within 90 days. Error logs are kept for at most 90 days."] },
      { h: "5. Who we share it with", p: ["Only the providers needed to run the service: our server host and our e-mail sending service. They may not use the data for their own purposes. We give data to authorities only when the law requires it."] },
      { h: "6. Security", p: ["Encrypted connection (HTTPS), encrypted passwords, role-based access, lock-out after repeated attempts, each restaurant's data kept separate, regular backups and error monitoring. No system is perfect, so we will tell you without delay if an incident affects your data."] },
      { h: "7. Your rights", p: ["Under Algerian Law No. 18-07 on the protection of individuals in the processing of personal data, you can ask for access to your data, correction, deletion, or object to a processing. For your account data: write to {email}. If you are a restaurant's guest, contact that restaurant first; we help it respond.", "You may also contact the national authority for the protection of personal data."] },
      { h: "8. Children", p: ["Naklo is aimed at professionals. We do not knowingly collect data from children."] },
      { h: "9. Changes and contact", p: ["We may update this policy; the date of the last update is at the top of the page. Contact: {email}."] },
    ],
  },
  ar: {
    title: "سياسة الخصوصية",
    updated: "آخر تحديث",
    intro: "توضّح هذه الصفحة البيانات التي تعالجها Naklo ولماذا وما هي حقوقكم. تسري على المطاعم المستعملة لـ Naklo وعلى الزبائن الذين يطلبون من قائمة Naklo.",
    sections: [
      { h: "1. من المسؤول عن ماذا", p: ["بخصوص بيانات حساب مطعمكم (المالك والفريق والفوترة) تكون {company} هي المسؤولة عن المعالجة.", "وبخصوص بيانات زبائنكم المدخلة في قائمة Naklo (الطلبات، الاسم والهاتف للطلب الخارجي، التقييمات) يكون المطعم هو المسؤول عن المعالجة، وتعمل Naklo لحسابه كمعالج ولا تستعملها لأي غرض آخر."] },
      { h: "2. البيانات التي نعالجها", p: ["المطاعم: الاسم والبريد والهاتف وبيانات المطعم وكلمة المرور (تُحفظ مشفّرة فقط) وأسماء الفريق ورموزه والقوائم والصور وسجل الطلبات والإحصاءات ومراجع الدفع والفواتير ورسائل الدعم.", "زبائن المطاعم: محتوى طلباتهم والطاولة، وفقط إن قدّموا ذلك (الطلب الخارجي، العروض) اسمهم وهاتفهم، وتقييمهم وتعليقهم بعد الوجبة إن تركوه.", "تقنياً: كوكي جلسة (ضروري لدخول الموظفين) وكوكي الطاولة وتفضيلاتكم (اللغة، المظهر). تبقى السلة والأطباق المفضلة وقائمة «طلباتك» على هاتف الزبون لا على خوادمنا. كما نسجّل الأخطاء التقنية بعد تنظيفها من أي بيانات شخصية لإصلاح الخدمة."] },
      { h: "3. لماذا وعلى أي أساس", p: ["لتقديم الخدمة (الطلبات والمطبخ والصندوق والإحصاءات) وللفوترة وإدارة الاشتراكات ولضمان الأمان ومنع الإساءة ولاحترام التزاماتنا القانونية. أما المعلومات الاختيارية (هاتف الزبون للعروض) فتعتمد على موافقته.", "لا نبيع البيانات ولا نعرض إعلانات ولا نستعمل متتبّعات إعلانية."] },
      { h: "4. لكم من الوقت", p: ["تُحفظ الطلبات والإحصاءات ما دام حساب المطعم نشطاً ليحتفظ بتقاريره، ويستطيع المطعم حذف أي زبون من قائمته في أي وقت. بعد إغلاق الحساب تُحذف البيانات خلال 30 يوماً وتُستبدل النسخ الاحتياطية الأمنية خلال 90 يوماً. تُحفظ سجلات الأخطاء 90 يوماً كحد أقصى."] },
      { h: "5. مع من نشاركها", p: ["فقط مع المزوّدين اللازمين لتشغيل الخدمة: مستضيف خوادمنا وخدمة إرسال البريد. لا يحق لهم استعمال البيانات لأغراضهم. ولا نسلّم بيانات للسلطات إلا عندما يوجب القانون ذلك."] },
      { h: "6. الأمان", p: ["اتصال مشفّر (HTTPS)، كلمات مرور مشفّرة، صلاحيات حسب الدور، حظر بعد محاولات متكررة، فصل بيانات كل مطعم، نسخ احتياطية منتظمة ومراقبة للأخطاء. ولأن أي نظام لا يخلو من الثغرات سنبلغكم دون تأخير إذا وقع حادث يمسّ بياناتكم."] },
      { h: "7. حقوقكم", p: ["وفق القانون الجزائري رقم 18-07 المتعلق بحماية الأشخاص الطبيعيين في معالجة المعطيات ذات الطابع الشخصي، يمكنكم طلب الاطلاع على بياناتكم أو تصحيحها أو حذفها أو الاعتراض على معالجة. لبيانات حسابكم راسلونا على {email}. وإن كنتم زبوناً لمطعم فتوجّهوا أولاً إلى ذلك المطعم ونحن نساعده في الرد.", "ويمكنكم أيضاً اللجوء إلى السلطة الوطنية لحماية المعطيات ذات الطابع الشخصي."] },
      { h: "8. القاصرون", p: ["Naklo موجّهة للمهنيين. لا نجمع عن قصد بيانات الأطفال."] },
      { h: "9. التعديلات والتواصل", p: ["قد نحدّث هذه السياسة؛ وتاريخ آخر تحديث في أعلى الصفحة. للتواصل: {email}."] },
    ],
  },
};

export function legalDoc(kind: "terms" | "privacy", lang: LegalLang, v: Vars): LegalDoc {
  const doc = (kind === "terms" ? TERMS : PRIVACY)[lang] ?? (kind === "terms" ? TERMS : PRIVACY).fr;
  return { ...doc, intro: fill(doc.intro, v), sections: doc.sections.map((s) => ({ h: s.h, p: s.p.map((x) => fill(x, v)) })) };
}

export const LEGAL_UPDATED = "2026-12-09";
