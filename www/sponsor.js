/* Dedicate Pearls (#dedicate): the page that invites one family to cover Apple's yearly developer fee and dedicate
   the year, in the way Torah books are dedicated. Web only: the native apps never show the invitation or any way to
   give (store rules), though a dedication, once made, is credited everywhere.

   What the page promises, and why the wording is careful:
   - a one-off gift towards the store fee, arranged personally; never a payment button, a subscription or a purchase;
   - Pearls stays free with or without it;
   - Har Bracha's text stays theirs, and they are not part of the gift (they neither receive nor handle it).

   CURRENT is this year's dedication once there is one: { type: "memory"|"refuah"|"honour"|"simcha", name: "…", he: "…" }.
   It shows on this page and in Credits. EMAIL is an address for sponsors; empty means the page offers the contact form. */
(function () {
  const CURRENT = null;
  const EMAIL = "";
  const FEE = "$99";

  const TYPES = ["memory", "refuah", "honour", "simcha"];
  const HE = { memory: "לעילוי נשמת", refuah: "לרפואה שלמה של", honour: "לכבוד", simcha: "לרגל שמחת" };

  const S = {
    en: {
      eyebrow: "Dedicate Pearls",
      h1: "Bring Pearls to the App Store, <em>in someone's name</em>.",
      sub: `Pearls is free, with no ads and no accounts, and it will stay that way. To reach iPhones, iPads and Macs it needs one thing it can't give itself: Apple's yearly developer fee of ${FEE}. One family can cover it, and dedicate the year, the way Torah books have always been dedicated.`,
      tryIt: "Try your dedication",
      types: { memory: "In memory of", refuah: "For a full recovery", honour: "In honour of", simcha: "Celebrating" },
      lines: { memory: "This year of Pearls is dedicated in memory of", refuah: "This year of Pearls is dedicated to the full recovery of", honour: "This year of Pearls is dedicated in honour of", simcha: "This year of Pearls is dedicated in celebration of" },
      blessing: { memory: "May the learning be an elevation for the soul.", refuah: "May the learning bring a full and speedy recovery.", honour: "With thanks, and with love.", simcha: "Mazal tov! May the learning add to the joy." },
      namePh: "A name", nameEmpty: "Your dedication here",
      private: "Only on your screen. Nothing you type here is saved or sent.",
      plaqueTop: "Pearls · this year",
      doesH: "What one gift does",
      does: [[FEE + ", once", "Covers Apple's developer fee for one year. Nothing more is asked."],
             ["iPhone, iPad and Mac", "Pearls goes on the App Store, where most people look for an app."],
             ["Free for everyone", "No price, no ads, no accounts, nothing to buy inside. Your gift keeps it that way."]],
      howH: "How it works",
      how: [["Write to us", "Say whose name you'd like and how we can reach you."],
            ["We arrange it personally", "The maker of Pearls replies and arranges the gift with you, one to one. There is nothing to pay inside the app."],
            ["The dedication goes up", "Your words appear in Pearls, on the Credits page, for the year."]],
      plainH: "Plainly",
      plain: ["A one-off gift towards the store fee. It is not a purchase, a subscription or payment for work, and nothing in Pearls is for sale.",
              "One dedication a year. If this year is already dedicated, we'll offer you the next.",
              "A dedication is a name and a few words. Never an advertisement.",
              "Pearls stays free whether or not a dedication comes in."],
      hb: "Peninei Halakha is Rabbi Eliezer Melamed's, published by Yeshivat Har Bracha. They are not part of this dedication, and they neither receive nor handle the gift. To support their work, give to them directly:",
      hbLink: "Support Har Bracha",
      cta: "Write to us about a dedication", mail: "Email us",
      ctaNote: "The form reaches the maker of Pearls. Add an email or phone number so we can reply.",
      prefill: "I'd like to dedicate a year of Pearls.\nIn memory of / for a recovery / in honour of / celebrating: \nName: \nHow to reach me: ",
      nowH: "This year's dedication",
      thanks: "Thank you. Every reader who opens Pearls this year learns in this merit.",
      lang: "Language",
    },
    es: {
      eyebrow: "Dedicar Pearls",
      h1: "Lleva Pearls a la App Store, <em>en nombre de alguien</em>.",
      sub: `Pearls es gratuita, sin anuncios ni cuentas, y seguirá así. Para llegar a iPhone, iPad y Mac necesita algo que no puede darse a sí misma: la cuota anual de desarrollador de Apple, ${FEE}. Una familia puede cubrirla y dedicar el año, como siempre se han dedicado los libros de Torá.`,
      tryIt: "Prueba tu dedicatoria",
      types: { memory: "En memoria de", refuah: "Por una pronta curación", honour: "En honor de", simcha: "Celebrando" },
      lines: { memory: "Este año de Pearls está dedicado a la memoria de", refuah: "Este año de Pearls está dedicado a la pronta curación de", honour: "Este año de Pearls está dedicado en honor de", simcha: "Este año de Pearls está dedicado a celebrar" },
      blessing: { memory: "Que el estudio eleve su alma.", refuah: "Que el estudio traiga una curación completa y pronta.", honour: "Con gratitud y con cariño.", simcha: "¡Mazal tov! Que el estudio sume a la alegría." },
      namePh: "Un nombre", nameEmpty: "Tu dedicatoria aquí",
      private: "Solo en tu pantalla. Nada de lo que escribes aquí se guarda ni se envía.",
      plaqueTop: "Pearls · este año",
      doesH: "Lo que hace un solo regalo",
      does: [[FEE + ", una vez", "Cubre la cuota de desarrollador de Apple durante un año. No se pide nada más."],
             ["iPhone, iPad y Mac", "Pearls entra en la App Store, donde la mayoría busca sus aplicaciones."],
             ["Gratis para todos", "Sin precio, sin anuncios, sin cuentas, nada que comprar dentro. Tu regalo lo mantiene así."]],
      howH: "Cómo funciona",
      how: [["Escríbenos", "Dinos a nombre de quién y cómo podemos contactarte."],
            ["Lo organizamos en persona", "El creador de Pearls te responde y organiza el regalo contigo, de persona a persona. No hay nada que pagar dentro de la aplicación."],
            ["La dedicatoria se publica", "Tus palabras aparecen en Pearls, en la página de Créditos, durante el año."]],
      plainH: "Con claridad",
      plain: ["Un regalo único para la cuota de la tienda. No es una compra, ni una suscripción, ni un pago por un trabajo, y nada en Pearls está a la venta.",
              "Una dedicatoria por año. Si este año ya está dedicado, te ofreceremos el siguiente.",
              "Una dedicatoria es un nombre y unas pocas palabras. Nunca un anuncio.",
              "Pearls sigue siendo gratuita, llegue o no una dedicatoria."],
      hb: "Peninei Halajá es del Rav Eliezer Melamed, publicado por la Yeshivá Har Brajá. No forman parte de esta dedicatoria y no reciben ni gestionan el regalo. Para apoyar su obra, dona directamente a ellos:",
      hbLink: "Apoyar a Har Brajá",
      cta: "Escríbenos sobre una dedicatoria", mail: "Envíanos un correo",
      ctaNote: "El formulario llega al creador de Pearls. Añade un correo o un teléfono para que podamos responderte.",
      prefill: "Quisiera dedicar un año de Pearls.\nEn memoria de / por la curación de / en honor de / celebrando: \nNombre: \nCómo contactarme: ",
      nowH: "La dedicatoria de este año",
      thanks: "Gracias. Cada lector que abre Pearls este año estudia por este mérito.",
      lang: "Idioma",
    },
    pt: {
      eyebrow: "Dedicar o Pearls",
      h1: "Leve o Pearls à App Store, <em>em nome de alguém</em>.",
      sub: `O Pearls é gratuito, sem anúncios nem contas, e vai continuar assim. Para chegar ao iPhone, ao iPad e ao Mac ele precisa de algo que não pode dar a si mesmo: a taxa anual de desenvolvedor da Apple, ${FEE}. Uma família pode cobri-la e dedicar o ano, como sempre se dedicaram os livros de Torá.`,
      tryIt: "Experimente a sua dedicatória",
      types: { memory: "Em memória de", refuah: "Pela pronta cura", honour: "Em honra de", simcha: "Celebrando" },
      lines: { memory: "Este ano do Pearls é dedicado à memória de", refuah: "Este ano do Pearls é dedicado à pronta cura de", honour: "Este ano do Pearls é dedicado em honra de", simcha: "Este ano do Pearls é dedicado a celebrar" },
      blessing: { memory: "Que o estudo eleve a sua alma.", refuah: "Que o estudo traga uma cura completa e rápida.", honour: "Com gratidão e com carinho.", simcha: "Mazal tov! Que o estudo aumente a alegria." },
      namePh: "Um nome", nameEmpty: "A sua dedicatória aqui",
      private: "Só na sua tela. Nada do que você digita aqui é guardado ou enviado.",
      plaqueTop: "Pearls · este ano",
      doesH: "O que um único presente faz",
      does: [[FEE + ", uma vez", "Cobre a taxa de desenvolvedor da Apple por um ano. Nada mais é pedido."],
             ["iPhone, iPad e Mac", "O Pearls entra na App Store, onde a maioria procura seus aplicativos."],
             ["Grátis para todos", "Sem preço, sem anúncios, sem contas, nada para comprar dentro. O seu presente mantém isso."]],
      howH: "Como funciona",
      how: [["Escreva para nós", "Diga em nome de quem e como podemos falar com você."],
            ["Combinamos pessoalmente", "O criador do Pearls responde e combina o presente com você, de pessoa para pessoa. Não há nada a pagar dentro do aplicativo."],
            ["A dedicatória é publicada", "As suas palavras aparecem no Pearls, na página de Créditos, durante o ano."]],
      plainH: "Com clareza",
      plain: ["Um presente único para a taxa da loja. Não é uma compra, nem uma assinatura, nem pagamento por trabalho, e nada no Pearls está à venda.",
              "Uma dedicatória por ano. Se este ano já estiver dedicado, oferecemos o seguinte.",
              "Uma dedicatória é um nome e poucas palavras. Nunca um anúncio.",
              "O Pearls continua gratuito, venha ou não uma dedicatória."],
      hb: "Peninei Halachá é do Rav Eliezer Melamed, publicado pela Yeshivá Har Brachá. Eles não fazem parte desta dedicatória e não recebem nem administram o presente. Para apoiar o trabalho deles, doe diretamente a eles:",
      hbLink: "Apoiar Har Brachá",
      cta: "Escreva sobre uma dedicatória", mail: "Envie um e-mail",
      ctaNote: "O formulário chega ao criador do Pearls. Inclua um e-mail ou telefone para podermos responder.",
      prefill: "Gostaria de dedicar um ano do Pearls.\nEm memória de / pela cura de / em honra de / celebrando: \nNome: \nComo falar comigo: ",
      nowH: "A dedicatória deste ano",
      thanks: "Obrigado. Cada leitor que abre o Pearls este ano estuda por este mérito.",
      lang: "Idioma",
    },
    fr: {
      eyebrow: "Dédier Pearls",
      h1: "Faites entrer Pearls sur l'App Store, <em>au nom d'un être cher</em>.",
      sub: `Pearls est gratuite, sans publicité ni compte, et le restera. Pour arriver sur iPhone, iPad et Mac, il lui manque une chose qu'elle ne peut se donner : la cotisation annuelle de développeur d'Apple, ${FEE}. Une famille peut la couvrir et dédier l'année, comme on a toujours dédié les livres de Torah.`,
      tryIt: "Essayez votre dédicace",
      types: { memory: "À la mémoire de", refuah: "Pour une guérison complète", honour: "En l'honneur de", simcha: "Pour célébrer" },
      lines: { memory: "Cette année de Pearls est dédiée à la mémoire de", refuah: "Cette année de Pearls est dédiée à la guérison complète de", honour: "Cette année de Pearls est dédiée en l'honneur de", simcha: "Cette année de Pearls est dédiée pour célébrer" },
      blessing: { memory: "Que l'étude élève son âme.", refuah: "Que l'étude apporte une guérison complète et rapide.", honour: "Avec gratitude et affection.", simcha: "Mazal tov ! Que l'étude ajoute à la joie." },
      namePh: "Un nom", nameEmpty: "Votre dédicace ici",
      private: "Seulement sur votre écran. Rien de ce que vous tapez ici n'est enregistré ni envoyé.",
      plaqueTop: "Pearls · cette année",
      doesH: "Ce que fait un seul don",
      does: [[FEE + ", une fois", "Couvre la cotisation de développeur d'Apple pour un an. Rien de plus n'est demandé."],
             ["iPhone, iPad et Mac", "Pearls entre sur l'App Store, là où la plupart cherchent leurs applications."],
             ["Gratuite pour tous", "Pas de prix, pas de publicité, pas de compte, rien à acheter. Votre don la garde ainsi."]],
      howH: "Comment ça marche",
      how: [["Écrivez-nous", "Dites-nous au nom de qui, et comment vous joindre."],
            ["Nous l'organisons en personne", "Le créateur de Pearls vous répond et organise le don avec vous, de personne à personne. Il n'y a rien à payer dans l'application."],
            ["La dédicace est publiée", "Vos mots apparaissent dans Pearls, sur la page Crédits, pendant l'année."]],
      plainH: "En toute clarté",
      plain: ["Un don unique pour la cotisation du magasin. Ce n'est ni un achat, ni un abonnement, ni la rémunération d'un travail, et rien dans Pearls n'est à vendre.",
              "Une dédicace par an. Si cette année est déjà dédiée, nous vous proposerons la suivante.",
              "Une dédicace, c'est un nom et quelques mots. Jamais une publicité.",
              "Pearls reste gratuite, qu'une dédicace arrive ou non."],
      hb: "Peninei Halakha est l'œuvre du Rav Eliezer Melamed, publiée par la Yeshiva Har Bérakha. Elle ne fait pas partie de cette dédicace et ne reçoit ni ne gère le don. Pour soutenir son travail, donnez-lui directement :",
      hbLink: "Soutenir Har Bérakha",
      cta: "Écrivez-nous pour une dédicace", mail: "Envoyez-nous un e-mail",
      ctaNote: "Le formulaire parvient au créateur de Pearls. Ajoutez un e-mail ou un téléphone pour que nous puissions répondre.",
      prefill: "Je voudrais dédier une année de Pearls.\nÀ la mémoire de / pour la guérison de / en l'honneur de / pour célébrer : \nNom : \nComment me joindre : ",
      nowH: "La dédicace de cette année",
      thanks: "Merci. Chaque lecteur qui ouvre Pearls cette année étudie par ce mérite.",
      lang: "Langue",
    },
    he: {
      eyebrow: "הקדשת Pearls",
      h1: "להביא את Pearls ל-App Store, <em>על שם אדם יקר</em>.",
      sub: `Pearls חינמית, בלי פרסומות ובלי חשבונות, וכך היא תישאר. כדי להגיע לאייפון, לאייפד ולמק היא צריכה דבר אחד שאינה יכולה לתת לעצמה: דמי המפתחים השנתיים של Apple, בסך ${FEE}. משפחה אחת יכולה לכסות אותם ולהקדיש את השנה, כמו שתמיד הקדישו ספרי תורה.`,
      tryIt: "נסו את ההקדשה שלכם",
      types: { memory: "לעילוי נשמת", refuah: "לרפואה שלמה", honour: "לכבוד", simcha: "לרגל שמחה" },
      lines: { memory: "השנה של Pearls מוקדשת לעילוי נשמת", refuah: "השנה של Pearls מוקדשת לרפואה שלמה של", honour: "השנה של Pearls מוקדשת לכבוד", simcha: "השנה של Pearls מוקדשת לרגל שמחת" },
      blessing: { memory: "יהי רצון שהלימוד יהיה לעילוי הנשמה.", refuah: "יהי רצון שהלימוד יביא רפואה שלמה במהרה.", honour: "בהכרת תודה ובאהבה.", simcha: "מזל טוב! יהי רצון שהלימוד יוסיף על השמחה." },
      namePh: "שם", nameEmpty: "ההקדשה שלכם כאן",
      private: "רק על המסך שלכם. שום דבר שתקלידו כאן לא נשמר ולא נשלח.",
      plaqueTop: "Pearls · השנה",
      doesH: "מה עושה מתנה אחת",
      does: [[FEE + ", פעם אחת", "מכסה את דמי המפתחים של Apple לשנה אחת. לא מתבקש דבר נוסף."],
             ["אייפון, אייפד ומק", "Pearls נכנסת ל-App Store, המקום שבו רוב האנשים מחפשים אפליקציה."],
             ["חינם לכולם", "בלי מחיר, בלי פרסומות, בלי חשבונות, בלי רכישות בתוך האפליקציה. המתנה שלכם שומרת על כך."]],
      howH: "איך זה עובד",
      how: [["כתבו לנו", "ספרו על שם מי ההקדשה ואיך אפשר לחזור אליכם."],
            ["מסדרים את זה באופן אישי", "יוצר Pearls חוזר אליכם ומסדר את המתנה איתכם, אחד על אחד. אין שום תשלום בתוך האפליקציה."],
            ["ההקדשה עולה", "המילים שלכם מופיעות ב-Pearls, בעמוד הקרדיטים, במשך השנה."]],
      plainH: "בפשטות",
      plain: ["מתנה חד-פעמית לדמי החנות. זו אינה קנייה, אינה מנוי ואינה תשלום על עבודה, ושום דבר ב-Pearls אינו למכירה.",
              "הקדשה אחת בשנה. אם השנה כבר הוקדשה, נציע לכם את השנה הבאה.",
              "הקדשה היא שם וכמה מילים. לעולם לא פרסומת.",
              "Pearls נשארת חינמית, בין אם תגיע הקדשה ובין אם לא."],
      hb: "פניני הלכה הם של הרב אליעזר מלמד, בהוצאת ישיבת הר ברכה. הם אינם חלק מההקדשה הזאת, ואינם מקבלים או מטפלים במתנה. כדי לתמוך בעבודתם, תרמו להם ישירות:",
      hbLink: "לתמיכה בהר ברכה",
      cta: "כתבו לנו על הקדשה", mail: "שלחו לנו מייל",
      ctaNote: "הטופס מגיע ליוצר Pearls. הוסיפו מייל או טלפון כדי שנוכל לחזור אליכם.",
      prefill: "אשמח להקדיש שנה של Pearls.\nלעילוי נשמת / לרפואה / לכבוד / לרגל שמחה: \nשם: \nאיך לחזור אליי: ",
      nowH: "ההקדשה של השנה",
      thanks: "תודה. כל מי שפותח את Pearls השנה לומד בזכות זו.",
      lang: "שפה",
    },
  };
  const LANGS = [["en", "English"], ["he", "עברית"], ["es", "Español"], ["pt", "Português"], ["fr", "Français"]];

  /* the plaque: the dedication as it would read. type and name come from the page; name is already escaped. */
  function plaque(L, type, name, esc) {
    const T = S[L] || S.en;
    return `<div class="plaque" data-type="${type}">
      <div class="pl-top">${esc(T.plaqueTop)}</div>
      <div class="pl-he" lang="he" dir="rtl">${HE[type]}</div>
      <div class="pl-line">${esc(T.lines[type])}</div>
      <div class="pl-name${name ? "" : " empty"}" dir="auto">${name || esc(T.nameEmpty)}</div>
      <div class="pl-bless">${esc(T.blessing[type])}</div>
    </div>`;
  }

  window.PEARLS_SPONSOR = { S, LANGS, TYPES, HE, CURRENT, EMAIL, FEE, plaque,
    strings: L => S[L] || S.en, lang: pref => (S[pref] ? pref : "en") };
})();
