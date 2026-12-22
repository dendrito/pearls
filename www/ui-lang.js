/* The interface in the reading language (PEARLS_UI).
   Buttons, menus, Settings, hints and messages follow the reading language: Español, Português, Français or עברית
   (right to left). English, "Both" and "Side by side" with English keep the English interface.
   How: app.js writes its interface in English, as before. This file swaps each English phrase for its translation
   as it reaches the page (a MutationObserver over <body>), by exact phrase (DICT) or by a pattern with numbers or
   names in it (PATS). Only phrases listed here change, so a phrase not translated yet stays English rather than
   becoming something wrong.
   Never touched: Har Bracha's text and our AI translations (.en-body, .he-body, the notes, anything inside an
   element whose lang is not "en", and anything marked data-noui), book and chapter titles, section titles and the
   sayings. They are not in the lists, and the reading text is skipped whole.
   Words follow Har Bracha's own forms in each language (work/TRANSLATE-*.md): Rav Eliezer Melamed (fr Rav Eliézer
   Melamed), Peninei Halakha as the name everywhere, precepto / précepte, bendición / bénédiction. */
(() => {
const LANGS = ["es", "pt", "fr", "he"];
const SKIP = ".en-body,.he-body,ol.fn,.fn,.say-q,[data-noui],script,style,svg,textarea,input,[contenteditable]";
const ATTRS = ["aria-label", "title", "placeholder", "data-show", "data-hide"];

/* Exact phrases: English -> [es, pt, fr, he] */
const D = {
  /* top bar and tabs */
  "Beta": ["Beta", "Beta", "Bêta", "בטא"],
  "Powered by Peninei Halakha": ["Con Peninei Halakha", "Com Peninei Halakha", "Avec Peninei Halakha", "מבוסס על פניני הלכה"],
  "Back": ["Atrás", "Voltar", "Retour", "אחורה"],
  "Settings": ["Ajustes", "Ajustes", "Réglages", "הגדרות"],
  "Search": ["Buscar", "Buscar", "Rechercher", "חיפוש"],
  "Home": ["Inicio", "Início", "Accueil", "בית"],
  "Books": ["Libros", "Livros", "Livres", "ספרים"],
  "Playlists": ["Playlists", "Playlists", "Playlists", "רשימות השמעה"],
  "Store": ["Tienda", "Loja", "Boutique", "חנות"],
  "Sections": ["Secciones", "Seções", "Sections", "מדורים"],
  "Store: Har Bracha's books (opens in a new tab)": ["Tienda: los libros de Har Bracha (se abre en otra pestaña)", "Loja: os livros de Har Bracha (abre em outra aba)", "Boutique : les livres de Har Bracha (s’ouvre dans un nouvel onglet)", "חנות: הספרים של הר ברכה (נפתח בכרטיסייה חדשה)"],
  /* Home */
  "All": ["Todo", "Tudo", "Tout", "הכול"],
  "Read": ["Leer", "Ler", "Lire", "קריאה"],
  "Listen": ["Escuchar", "Ouvir", "Écouter", "האזנה"],
  "Guides": ["Guías", "Guias", "Guides", "מדריכים"],
  "Show on Home": ["Mostrar en Inicio", "Mostrar no Início", "Afficher sur l’accueil", "להציג בדף הבית"],
  "A pearl for you": ["Una perla para ti", "Uma pérola para você", "Une perle pour vous", "פנינה בשבילכם"],
  "A saying from Peninei Halakha": ["Una frase de Peninei Halakha", "Uma frase de Peninei Halakha", "Une phrase de Peninei Halakha", "משפט מפניני הלכה"],
  "Another one": ["Otra", "Outra", "Une autre", "עוד אחד"],
  "From": ["De", "De", "Tiré de", "מתוך"],
  "by Rabbi Eliezer Melamed, Yeshivat Har Bracha ·": ["del Rav Eliezer Melamed, Yeshivat Har Bracha ·", "do Rav Eliezer Melamed, Yeshivat Har Bracha ·", "du Rav Eliézer Melamed, Yeshivat Har Bracha ·", "מאת הרב אליעזר מלמד, ישיבת הר ברכה ·"],
  "by Rabbi Eliezer Melamed": ["del Rav Eliezer Melamed", "do Rav Eliezer Melamed", "du Rav Eliézer Melamed", "מאת הרב אליעזר מלמד"],
  "This section on ph.yhb.org.il ↗": ["Esta sección en ph.yhb.org.il ↗", "Esta seção em ph.yhb.org.il ↗", "Cette section sur ph.yhb.org.il ↗", "המדור הזה ב־ph.yhb.org.il ↗"],
  "This chapter on ph.yhb.org.il ↗": ["Este capítulo en ph.yhb.org.il ↗", "Este capítulo em ph.yhb.org.il ↗", "Ce chapitre sur ph.yhb.org.il ↗", "הפרק הזה ב־ph.yhb.org.il ↗"],
  "For you": ["Para ti", "Para você", "Pour vous", "בשבילכם"],
  "Today": ["Hoy", "Hoje", "Aujourd’hui", "היום"],
  "This week": ["Esta semana", "Esta semana", "Cette semaine", "השבוע"],
  "Today's Pearl · two halakhot": ["La perla de hoy · dos halajot", "A pérola de hoje · duas halachot", "La perle du jour · deux halakhot", "הפנינה היומית · שתי הלכות"],
  "Tune in": ["Sintonizar", "Sintonizar", "Écouter", "להאזין"],
  "Pearls FM · one tap and listen": ["Pearls FM · un toque y a escuchar", "Pearls FM · um toque e pronto", "Pearls FM · un geste et on écoute", "Pearls FM · נגיעה אחת ומאזינים"],
  "Set a daily plan": ["Fijar un plan diario", "Definir um plano diário", "Choisir un programme quotidien", "לקבוע תוכנית יומית"],
  "A little every day": ["Un poco cada día", "Um pouco a cada dia", "Un peu chaque jour", "קצת בכל יום"],
  "On the calendar": ["En el calendario", "No calendário", "Au calendrier", "בלוח השנה"],
  "The year": ["El año", "O ano", "L’année", "השנה"],
  "Made for you": ["Hecho para ti", "Feito para você", "Choisi pour vous", "נבחר בשבילכם"],
  "All playlists": ["Todas las playlists", "Todas as playlists", "Toutes les playlists", "כל רשימות ההשמעה"],
  "Your Daily Mix": ["Tu mezcla del día", "Seu mix do dia", "Votre mix du jour", "המיקס היומי שלכם"],
  "Fits one sitting": ["De una sola vez", "De uma vez só", "Pour une séance", "לישיבה אחת"],
  "The books": ["Los libros", "Os livros", "Les livres", "הספרים"],
  "See all": ["Ver todo", "Ver tudo", "Tout voir", "הצגת הכול"],
  "Official": ["Oficial", "Oficial", "Officiel", "רשמי"],
  "AI": ["IA", "IA", "IA", "AI"],
  "Pearls is in beta.": ["Pearls está en beta.", "O Pearls está em beta.", "Pearls est en bêta.", "Pearls בגרסת בטא."],
  "It is free and open to everyone, and it changes often as translations and audio are reviewed and added.": ["Es gratis y abierto a todos, y cambia a menudo a medida que se revisan y añaden traducciones y audios.", "É gratuito e aberto a todos, e muda com frequência à medida que traduções e áudios são revisados e acrescentados.", "Il est gratuit et ouvert à tous, et il change souvent à mesure que des traductions et des enregistrements sont relus et ajoutés.", "הוא חינמי ופתוח לכולם, ומשתנה לעיתים קרובות כשתרגומים והקלטות נבדקים ומתווספים."],
  "Credits, licence and thanks": ["Créditos, licencia y agradecimientos", "Créditos, licença e agradecimentos", "Crédits, licence et remerciements", "קרדיטים, רישיון ותודות"],
  /* chapter page */
  "Language": ["Idioma", "Idioma", "Langue", "שפה"],
  "English": ["Inglés", "Inglês", "Anglais", "אנגלית"],
  "Hebrew": ["Hebreo", "Hebraico", "Hébreu", "עברית"],
  "Playing now ·": ["Sonando ahora ·", "Tocando agora ·", "En cours de lecture ·", "מתנגן עכשיו ·"],
  "Go to where it is reading": ["Ir a donde está leyendo", "Ir para onde está lendo", "Aller à l’endroit lu", "לעבור למקום שנקרא"],
  "All sections": ["Todas las secciones", "Todas as seções", "Toutes les sections", "כל המדורים"],
  "One at a time": ["Una a una", "Uma de cada vez", "Une à la fois", "אחד בכל פעם"],
  "Listen from here": ["Escuchar desde aquí", "Ouvir a partir daqui", "Écouter à partir d’ici", "להאזין מכאן"],
  "Save": ["Guardar", "Salvar", "Garder", "שמירה"],
  "Share": ["Compartir", "Compartilhar", "Partager", "שיתוף"],
  "Report": ["Avisar", "Avisar", "Signaler", "דיווח"],
  "← Previous section": ["← Sección anterior", "← Seção anterior", "← Section précédente", "המדור הקודם →"],
  "Next section →": ["Sección siguiente →", "Próxima seção →", "Section suivante →", "← המדור הבא"],
  "Mark as done": ["Marcar como hecho", "Marcar como concluído", "Marquer comme terminé", "סימון כגמור"],
  "Listen next": ["Escuchar después", "Ouvir em seguida", "À écouter ensuite", "להאזנה בהמשך"],
  "Like": ["Me gusta", "Curtir", "J’aime", "אהבתי"],
  "Add to playlist": ["Añadir a una playlist", "Adicionar à playlist", "Ajouter à une playlist", "הוספה לרשימת השמעה"],
  "Sections in this chapter": ["Secciones de este capítulo", "Seções deste capítulo", "Sections de ce chapitre", "המדורים בפרק"],
  "How sections show": ["Cómo se muestran las secciones", "Como as seções aparecem", "Affichage des sections", "איך המדורים מוצגים"],
  "Save this section": ["Guardar esta sección", "Salvar esta seção", "Garder cette section", "לשמור את המדור"],
  "Share this section": ["Compartir esta sección", "Compartilhar esta seção", "Partager cette section", "לשתף את המדור"],
  "Report a problem in this section": ["Avisar de un error en esta sección", "Avisar de um erro nesta seção", "Signaler un problème dans cette section", "לדווח על בעיה במדור"],
  "More options": ["Más opciones", "Mais opções", "Plus d’options", "אפשרויות נוספות"],
  "Show notes": ["Mostrar las notas", "Mostrar as notas", "Afficher les notes", "הצגת ההערות"],
  "Hide notes": ["Ocultar las notas", "Ocultar as notas", "Masquer les notes", "הסתרת ההערות"],
  "More": ["Más", "Mais", "Plus", "עוד"],
  "Change voice": ["Cambiar de voz", "Trocar a voz", "Changer de voix", "החלפת קול"],
  "AI translation": ["Traducción con IA", "Tradução por IA", "Traduction par IA", "תרגום AI"],
  "Official translation": ["Traducción oficial", "Tradução oficial", "Traduction officielle", "תרגום רשמי"],
  /* mini player */
  "Play": ["Reproducir", "Tocar", "Écouter", "ניגון"],
  "Pause": ["Pausa", "Pausar", "Pause", "השהיה"],
  "Read along": ["Leer mientras escuchas", "Ler junto", "Lire en écoutant", "לקרוא תוך כדי"],
  "Now playing": ["Sonando ahora", "Tocando agora", "En cours de lecture", "מתנגן עכשיו"],
  "Shuffle": ["Aleatorio", "Aleatório", "Aléatoire", "ערבוב"],
  "Repeat": ["Repetir", "Repetir", "Répéter", "השמעה חוזרת"],
  "Continue the book": ["Seguir con el libro", "Continuar o livro", "Continuer le livre", "להמשיך בספר"],
  "Sleep timer": ["Temporizador", "Timer para dormir", "Minuterie", "טיימר שינה"],
  /* Hebrew beside the text */
  "Hebrew not shown": ["Hebreo no mostrado", "Hebraico não exibido", "Hébreu non affiché", "העברית לא מוצגת"],
  "The Hebrew needs a connection.": ["El hebreo necesita conexión.", "O hebraico precisa de conexão.", "L’hébreu nécessite une connexion.", "כדי להציג את העברית צריך חיבור לאינטרנט."],
  "Couldn't load the Hebrew. It needs a connection.": ["No se pudo cargar el hebreo. Necesita conexión.", "Não foi possível carregar o hebraico. Precisa de conexão.", "Impossible de charger l’hébreu. Une connexion est nécessaire.", "לא ניתן לטעון את העברית. צריך חיבור לאינטרנט."],
  "Retry": ["Reintentar", "Tentar de novo", "Réessayer", "לנסות שוב"]
};
/* language names inside a sentence, in each interface language */
const LN = { Spanish: ["español", "espanhol", "espagnol", "ספרדית"], Portuguese: ["portugués", "português", "portugais", "פורטוגזית"],
  French: ["francés", "francês", "français", "צרפתית"], English: ["inglés", "inglês", "anglais", "אנגלית"], Hebrew: ["hebreo", "hebraico", "hébreu", "עברית"] };
const ln = (n, i) => (LN[n] || [])[i] || n;
/* Phrases with numbers or names: [pattern, es, pt, fr, he]; $1, $2 … are the matched parts */
const P = [
  [/^2 chapters$/, "2 capítulos", "2 capítulos", "2 chapitres", "שני פרקים"],
  [/^(\d+) chapters$/, "$1 capítulos", "$1 capítulos", "$1 chapitres", "$1 פרקים"],
  [/^1 chapter$/, "1 capítulo", "1 capítulo", "1 chapitre", "פרק אחד"],
  [/^(\d+) chapters · (\d+) min$/, "$1 capítulos · $2 min", "$1 capítulos · $2 min", "$1 chapitres · $2 min", "$1 פרקים · $2 דק׳"],
  [/^1 chapter · (\d+) min$/, "1 capítulo · $1 min", "1 capítulo · $1 min", "1 chapitre · $1 min", "פרק אחד · $1 דק׳"],
  [/^Play (\d+) chapters · (\d+) min$/, "Reproducir $1 capítulos · $2 min", "Tocar $1 capítulos · $2 min", "Écouter $1 chapitres · $2 min", "לנגן $1 פרקים · $2 דק׳"],
  [/^in (\d+) days$/, "en $1 días", "em $1 dias", "dans $1 jours", m => +m[1] === 2 ? "בעוד יומיים" : `בעוד ${m[1]} ימים`],
  [/^in (\d+) days · a good time to learn it$/, "en $1 días · buen momento para estudiarlo", "em $1 dias · bom momento para estudar", "dans $1 jours · un bon moment pour l’étudier", m => (+m[1] === 2 ? "בעוד יומיים" : `בעוד ${m[1]} ימים`) + " · זמן טוב ללמוד"],
  [/^· (.+) in 2 days$/, "· $1 en 2 días", "· $1 em 2 dias", "· $1 dans 2 jours", "· $1 בעוד יומיים"],
  [/^· (.+) in (\d+) days$/, "· $1 en $2 días", "· $1 em $2 dias", "· $1 dans $2 jours", "· $1 בעוד $2 ימים"],
  [/^Get ready for (.+)$/, "Prepárate para $1", "Prepare-se para $1", "Préparez-vous pour $1", "מתכוננים ל$1"],
  [/^Play (.+)$/, "Reproducir $1", "Tocar $1", "Écouter $1", "לנגן: $1"],
  [/^Chapter (\d+) of (\d+) · (\d+) min$/, "Capítulo $1 de $2 · $3 min", "Capítulo $1 de $2 · $3 min", "Chapitre $1 sur $2 · $3 min", "פרק $1 מתוך $2 · $3 דק׳"],
  [/^Chapter (\d+) of (\d+)$/, "Capítulo $1 de $2", "Capítulo $1 de $2", "Chapitre $1 sur $2", "פרק $1 מתוך $2"],
  [/^Section (\d+) of (\d+) · Finish this section to keep a sentence from it$/, "Sección $1 de $2 · Termina la sección para guardar una frase de ella", "Seção $1 de $2 · Termine a seção para guardar uma frase dela", "Section $1 sur $2 · Terminez la section pour en garder une phrase", "מדור $1 מתוך $2 · סיימו את המדור כדי לשמור ממנו משפט"],
  [/^Section (\d+) of (\d+)$/, "Sección $1 de $2", "Seção $1 de $2", "Section $1 sur $2", "מדור $1 מתוך $2"],
  [/^← Ch\. (\d+)$/, "← Cap. $1", "← Cap. $1", "← Ch. $1", "פרק $1 →"],
  [/^Ch\. (\d+) →$/, "Cap. $1 →", "Cap. $1 →", "Ch. $1 →", "← פרק $1"],
  [/^(.+) · ch\. (\d+) · (\d+) min$/, "$1 · cap. $2 · $3 min", "$1 · cap. $2 · $3 min", "$1 · ch. $2 · $3 min", "$1 · פרק $2 · $3 דק׳"],
  [/^(.+) · ch\. (\d+)$/, "$1 · cap. $2", "$1 · cap. $2", "$1 · ch. $2", "$1 · פרק $2"],
  [/^Also about (.+)$/, "También sobre $1", "Também sobre $1", "Aussi sur $1", "גם על $1"],
  [/^What's new \((.+)\)$/, "Novedades ($1)", "Novidades ($1)", "Nouveautés ($1)", "מה חדש ($1)"],
  [/^Language: (.+)\. Change$/, "Idioma: $1. Cambiar", "Idioma: $1. Trocar", "Langue : $1. Changer", "שפה: $1. החלפה"],
  [/^(.+?): language (.+)\. Change$/, "$1: idioma $2. Cambiar", "$1: idioma $2. Trocar", "$1 : langue $2. Changer", "$1: שפה $2. החלפה"],
  [/^(.+)\. Read it$/, "$1. Leerla", "$1. Ler", "$1. La lire", "$1. לקריאה"],
  [/^Appearance: (.+)$/, "Aspecto: $1", "Aparência: $1", "Apparence : $1", "מראה: $1"],
  /* the translation banners (Har Bracha's condition: AI is always labelled; here in the reader's own language) */
  [/^The (\w+) below is Yeshivat Har Bracha's own translation of Rabbi Melamed's Hebrew\.$/,
    m => `El ${ln(m[1], 0)} que sigue es la traducción de Yeshivat Har Bracha del hebreo del Rav Melamed.`,
    m => `O ${ln(m[1], 1)} abaixo é a tradução da Yeshivat Har Bracha do hebraico do Rav Melamed.`,
    m => `Le ${ln(m[1], 2)} ci-dessous est la traduction de Yeshivat Har Bracha de l’hébreu du Rav Melamed.`,
    m => `ה${ln(m[1], 3)} שלהלן היא התרגום של ישיבת הר ברכה מן העברית של הרב מלמד.`],
  [/^Yeshivat Har Bracha's own (\w+) translation of Rabbi Melamed's Hebrew, from ph\.yhb\.org\.il\. Each section links to its \w+ page and to the Hebrew\.$/,
    m => `La traducción al ${ln(m[1], 0)} de Yeshivat Har Bracha, del hebreo del Rav Melamed, tomada de ph.yhb.org.il. Cada sección enlaza con su página en ${ln(m[1], 0)} y con el hebreo.`,
    m => `A tradução para o ${ln(m[1], 1)} da Yeshivat Har Bracha, do hebraico do Rav Melamed, tirada de ph.yhb.org.il. Cada seção tem um link para a sua página em ${ln(m[1], 1)} e para o hebraico.`,
    m => `La traduction en ${ln(m[1], 2)} de Yeshivat Har Bracha, de l’hébreu du Rav Melamed, tirée de ph.yhb.org.il. Chaque section renvoie à sa page en ${ln(m[1], 2)} et à l’hébreu.`,
    m => `התרגום של ישיבת הר ברכה ל${ln(m[1], 3)}, מהעברית של הרב מלמד, מתוך ph.yhb.org.il. כל מדור מקשר לעמוד שלו ב${ln(m[1], 3)} ולעברית.`],
  [/^The (\w+) below is an AI translation of Rabbi Melamed's Hebrew, marked AI throughout\.$/,
    m => `El ${ln(m[1], 0)} que sigue es una traducción con IA del hebreo del Rav Melamed, marcada como IA en todo el texto.`,
    m => `O ${ln(m[1], 1)} abaixo é uma tradução por IA do hebraico do Rav Melamed, marcada como IA em todo o texto.`,
    m => `Le ${ln(m[1], 2)} ci-dessous est une traduction par IA de l’hébreu du Rav Melamed, signalée IA partout.`,
    m => `ה${ln(m[1], 3)} שלהלן היא תרגום AI של העברית של הרב מלמד, ומסומנת AI לכל אורכה.`],
  [/^Translated into (\w+) by AI from Rabbi Melamed's Hebrew\. Not an official translation and not reviewed by Yeshivat Har Bracha or a rabbi\. It can be wrong: check the Hebrew before relying on it in practice\. Each section links to its Hebrew source\.$/,
    m => `Traducido al ${ln(m[1], 0)} con IA del hebreo del Rav Melamed. No es una traducción oficial y no la revisó Yeshivat Har Bracha ni un rabino. Puede tener errores: consulta el hebreo antes de aplicarla en la práctica. Cada sección enlaza con su fuente en hebreo.`,
    m => `Traduzido para o ${ln(m[1], 1)} por IA a partir do hebraico do Rav Melamed. Não é uma tradução oficial e não foi revisado pela Yeshivat Har Bracha nem por um rabino. Pode conter erros: confira o hebraico antes de seguir na prática. Cada seção tem um link para a sua fonte em hebraico.`,
    m => `Traduit en ${ln(m[1], 2)} par IA à partir de l’hébreu du Rav Melamed. Ce n’est pas une traduction officielle et elle n’a été relue ni par Yeshivat Har Bracha ni par un rabbin. Elle peut contenir des erreurs : vérifiez l’hébreu avant de l’appliquer en pratique. Chaque section renvoie à sa source en hébreu.`,
    m => `תרגום AI ל${ln(m[1], 3)} מהעברית של הרב מלמד. זה אינו תרגום רשמי, והוא לא נבדק על ידי ישיבת הר ברכה או רב. ייתכנו בו טעויות: יש לבדוק את העברית לפני שמסתמכים עליו למעשה. כל מדור מקשר למקור העברי שלו.`]
];
/* ui-words.js: loaded at startup for a reader using another interface language, and otherwise only when one is chosen
   (lazy.js), which calls add() once it is in */
let added = 0;
function add() {
  const W = window.PEARLS_UI_WORDS || [], Q = window.PEARLS_UI_PATS || [];
  if (W.length + Q.length === added) return;
  for (const r of W) if (!D[r[0]]) D[r[0]] = r.slice(1);
  P.push(...Q.filter(q => !P.includes(q))); added = W.length + Q.length;
  if (lang !== "en" && obs) { busy = true; try { walk(document.body); } finally { busy = false; } }
}
/* The device, named as app.js names it ("this Mac", "Match Linux computer"): {this} and {dev} in the lists */
const DEV = { "Android phone": ["este teléfono Android", "este celular Android", "ce téléphone Android", "טלפון האנדרואיד הזה", "teléfono Android", "celular Android", "téléphone Android", "טלפון אנדרואיד"],
  "Android tablet": ["esta tableta Android", "este tablet Android", "cette tablette Android", "הטאבלט הזה", "tableta Android", "tablet Android", "tablette Android", "טאבלט אנדרואיד"],
  "iPhone": ["este iPhone", "este iPhone", "cet iPhone", "האייפון הזה", "iPhone", "iPhone", "iPhone", "אייפון"],
  "iPad": ["este iPad", "este iPad", "cet iPad", "האייפד הזה", "iPad", "iPad", "iPad", "אייפד"],
  "Mac": ["este Mac", "este Mac", "ce Mac", "המק הזה", "Mac", "Mac", "Mac", "מק"],
  "Windows PC": ["este PC con Windows", "este PC com Windows", "ce PC Windows", "המחשב הזה", "PC con Windows", "PC com Windows", "PC Windows", "מחשב Windows"],
  "Chromebook": ["este Chromebook", "este Chromebook", "ce Chromebook", "הכרומבוק הזה", "Chromebook", "Chromebook", "Chromebook", "כרומבוק"],
  "Linux computer": ["este ordenador Linux", "este computador Linux", "cet ordinateur Linux", "המחשב הזה", "ordenador Linux", "computador Linux", "ordinateur Linux", "מחשב לינוקס"],
  "device": ["este dispositivo", "este dispositivo", "cet appareil", "המכשיר הזה", "dispositivo", "dispositivo", "appareil", "מכשיר"] };
const DEVRX = new RegExp("\\b(this |This )?(" + Object.keys(DEV).sort((a, b) => b.length - a.length).join("|") + ")\\b");
const IX = { es: 0, pt: 1, fr: 2, he: 3 };
let lang = "en";
const orig = new WeakMap();   // node -> English text; attrs: element -> {attr: English}

function tr(s) {   // one English phrase -> the interface language, or null
  const r = tr1(s);   // Portuguese contracts "de este" / "em este" (deste Mac, neste Mac)
  return r && lang === "pt" ? r.replace(/\b([Dd])e (est[ea]s?)\b/g, "$1$2").replace(/\b([Ee])m (est[ea]s?)\b/g, (_, e, w) => (e === "E" ? "N" : "n") + w) : r;
}
function tr1(s, whole) {
  const i = IX[lang]; if (i == null) return null;
  const k = s.replace(/\s+/g, " ").trim(); if (!k) return null;
  const d = D[k]; if (d) return d[i];
  const dm = k.match(DEVRX);
  if (dm) { const key = k.replace(DEVRX, dm[1] ? "{this}" : "{dev}"), e = D[key] || D[key.replace("{dev}", "{this}")];
    if (e) { const n = DEV[dm[2]]; return e[i].replace("{this}", n[i]).replace("{dev}", n[i + 4]); } }
  for (const p of P) {
    const m = k.match(p[0]); if (!m) continue;
    const r = p[i + 1]; if (typeof r === "function") { const x = r(m); if (x == null) continue; return x; }   // this pattern can't say it: try the next
    /* Hebrew: an English name inside a Hebrew sentence keeps its own direction (first strong isolate … pop) */
    return r.replace(/\$(\d)/g, (_, d) => { let v = m[+d] || ""; if (/[A-Za-z]/.test(v)) v = tr(v) ?? theName(v) ?? heName(v) ?? v;   // a name inside (a festival, a month, a book) is translated too
      return lang === "he" && /[A-Za-z]/.test(v) ? "\u2068" + v + "\u2069" : v; });
  }
  return whole === true ? null : pieces(k) || sentences(k);
}
/* A line put together from pieces ("Shabbat · ch. 5 · ✓ heard"): each is looked up on its own; a name or a number stays as it is */
function pieces(k) {
  const a = k.split(" · "); if (a.length < 2) return null;
  const b = a.map(tr1Of); if (!b.some(x => x != null)) return null;
  return b.map((x, i) => x ?? (lang === "he" && /[A-Za-z]/.test(a[i]) ? "\u2068" + a[i] + "\u2069" : a[i])).join(" · ");
}
const tr1Of = x => tr1(x);
/* Sentences in a row, each with its own row or sharing one with the next: they change together or not at all */
function sentences(k) {
  const a = k.replace(/([.!?…]) (?=[A-Z“])/g, "$1\n").split("\n"), out = []; if (a.length < 2) return null;
  for (let i = 0, n; i < a.length; i = n) {
    let t = null; for (n = a.length; n > i && t == null; n--) t = n - i < a.length ? tr1(a.slice(i, n).join(" "), true) : null;
    if (t == null) return null; out.push(t); n++; }
  return out.join(" ");
}
/* a book's name inside a Hebrew note, in Hebrew (ui-words.js, PEARLS_UI_HE_NAMES) */
function heName(v) { return lang === "he" && window.pearlsHeName ? window.pearlsHeName(v) : null; }
/* "the Tenth of Tevet" inside a sentence: the name is listed as "The Tenth of Tevet", and its article stays small
   after a preposition (para el diez de Tevet, pour le dix Tévet) */
function theName(v) {
  if (!/^the /.test(v)) return null;
  const t = tr("T" + v.slice(1)); if (t == null) return null;
  return t.replace(/^(El|La|Los|Las|O|A|Os|As|Le|Les|L’)(?=[\s’])/, w => w.toLowerCase());
}
const PICK_EN = '[data-read="en"],[data-pair="en"],[data-act="setread"][data-v="en"],[data-act="setpair"][data-v="en"],[data-act="flagpick"][data-v="en"],[data-m="en"]';
const skip = el => !el || !!el.closest(SKIP) || (el.closest("[lang]") && el.closest("[lang]") !== document.documentElement && !/^en\b/.test(el.closest("[lang]").getAttribute("lang")));
function doText(n) {
  const p = n.parentElement; if (skip(p)) return;
  let en = orig.get(n);
  if (en == null || (n.nodeValue !== en && n.nodeValue !== n._ui)) { en = n.nodeValue; orig.set(n, en); }   // new English from app.js
  if (window.PEARLS_UI_SEEN) PEARLS_UI_SEEN(en, p);   // tests only: every English phrase the page showed (test_language_states.py)
  /* a language picker names each language in itself (English, עברית, Español…), whatever the interface language */
  const t = lang === "en" || (/^\s*English\b/.test(en) && p.closest(PICK_EN)) ? null : tr(en);
  const want = t == null ? en : en.replace(/\S[\s\S]*\S|\S/, t);   // keep the spaces around it
  if (n.nodeValue !== want) { n._ui = want; n.nodeValue = want; }
}
/* Attributes (tooltips, labels, placeholders) are always ours, even on a text box or inside the reading text */
const skipA = el => !el || !!el.closest("[data-noui],script,style");
const attrsIn = r => r.querySelectorAll(ATTRS.map(a => "[" + a + "]").join(",")).forEach(doAttrs);
function doAttrs(el) {
  if (skipA(el)) return;
  let o = orig.get(el); if (!o) { o = {}; orig.set(el, o); }
  for (const a of ATTRS) {
    const v = el.getAttribute(a); if (v == null) continue;
    if (o[a] == null || (v !== o[a] && v !== (o["_" + a]))) o[a] = v;
    if (window.PEARLS_UI_SEEN) PEARLS_UI_SEEN(o[a], el, a);
    const t = lang === "en" ? null : a === "title" && window.PEARLS_CITE_NAME && el.matches("a.pc-cite[data-ref]") ? PEARLS_CITE_NAME(o[a], lang, el.textContent) : tr(o[a]); const want = t == null ? o[a] : t;
    if (v !== want) { o["_" + a] = want; el.setAttribute(a, want); }
  }
}
/* English reading text under a Spanish or Hebrew page says it is English, for screen readers and hyphenation */
function keepEn(el) { if (el.matches(".en-body,ol.fn") && !el.hasAttribute("lang") && (el.parentElement && el.parentElement.closest("[lang]")) === document.documentElement && lang !== "en") el.setAttribute("lang", "en"); }
function walk(root) {
  if (!root) return;
  if (root.nodeType === 3) return doText(root);
  if (root.nodeType !== 1) return;
  doAttrs(root);
  if (root.matches(SKIP)) { keepEn(root); attrsIn(root); return; }
  if (skip(root)) { attrsIn(root); return; }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode: x => x.nodeType === 1 && x.matches(SKIP) ? (keepEn(x), doAttrs(x), attrsIn(x), NodeFilter.FILTER_REJECT) : NodeFilter.FILTER_ACCEPT });
  let x; while ((x = w.nextNode())) x.nodeType === 3 ? doText(x) : doAttrs(x);
}
let obs = null, busy = false;
function start() {
  if (obs || !document.body) return;
  obs = new MutationObserver(ms => {
    if (busy) return; busy = true;
    try { for (const m of ms) {
      if (m.type === "childList") m.addedNodes.forEach(walk);
      else if (m.type === "characterData") doText(m.target);
      else if (m.type === "attributes") doAttrs(m.target);
    } } finally { busy = false; }
  });
  obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
/* lang: the interface language ("en", "es", "pt", "fr" or "he") */
function set(l) {
  l = LANGS.includes(l) ? l : "en";
  const h = document.documentElement;
  h.lang = l; h.dir = l === "he" ? "rtl" : "ltr";
  h.classList.toggle("ui-rtl", l === "he");
  if (l === lang && obs) return;
  lang = l; start(); busy = true; try { walk(document.body); } finally { busy = false; }
}
/* the English an element showed before translation (tests read it, whatever the interface language) */
function en(el) { let s = ""; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const o = orig.get(n); s += o != null && n.nodeValue === n._ui ? o : n.nodeValue; } return s; }
/* dev(name, i) is the device as "this Mac" in language i (0 es, 1 pt, 2 fr, 3 he); DEVNAMES is the regex alternation of the names */
const dev = (name, i) => (DEV[name] || DEV.device)[i];
const DEVNAMES = Object.keys(DEV).sort((a, b) => b.length - a.length).join("|");
add();
window.PEARLS_UI = { set, add, en, t: s => tr(s) ?? s, get lang() { return lang; }, LANGS, D, P, dev, DEVNAMES };
})();
