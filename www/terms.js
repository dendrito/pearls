/* Hebrew terms explained where the reader meets them (17 Dec 2026, Curió: "a learner must learn the Hebrew term, but
   it's a load"). In an AI-translated chapter, a Hebrew term the translation keeps (in italics) gets a faint dotted
   underline; tapping it opens a small card with its meaning, the Hebrew and how to say it. The first time lechatchilá
   or bediavad appears in a section the translation itself adds the meaning in brackets (work/TRANSLATE-pt.md).
   Settings → Language → "Explain Hebrew terms" (prefs.terms, on unless turned off) removes the underline and those
   brackets for readers who know the terms.
   AI translations only: Har Bracha's own text is shown exactly as published, with nothing added.
   Portuguese and French. Each entry: forms the translation writes (lower case), meaning, Hebrew, how to say it
   (stressed syllable in capitals), gloss = the meaning the translation puts in brackets, if any, and go = the Peninei
   Halakha section that explains the term ("BB-CC:S"), which the card links as "read it in the book". */
(function () {
  const T = {
    pt: [
      { f: ["lechatchilá"], he: "לכתחילה", say: "le-chat-chi-LÁ", gloss: "idealmente",
        m: "O modo certo de agir desde o início: o que se deve fazer de saída, o ideal." },
      { f: ["bediavad"], he: "בדיעבד", say: "be-di-a-VAD", gloss: "depois de feito",
        m: "Depois de feito: quando já se agiu de outro modo, pergunta-se se ainda vale." },
      { f: ["rishonim"], he: "ראשונים", say: "ri-sho-NIM", m: "Os sábios da Idade Média, antes do Shulchan Aruch (Rashi, Rambam, Ramban e outros)." },
      { f: ["acharonim"], he: "אחרונים", say: "a-cha-ro-NIM", m: "Os sábios do Shulchan Aruch (século XVI) em diante." },
      { f: ["taref"], he: "טרף", say: "ta-REF", m: "Proibido para comer; não casher." },
      { f: ["trefá", "trefot"], go: "17-20:1", he: "טרפה", say: "tre-FÁ", m: "Animal com um defeito grave que o desqualifica mesmo com uma shechitá correta; também se diz de alimento não casher." },
      { f: ["nevelá", "nevelot"], go: "17-20:1", he: "נבלה", say: "ne-ve-LÁ", m: "Animal que morreu sem uma shechitá correta." },
      { f: ["shechitá"], go: "17-18:1", he: "שחיטה", say: "she-chi-TÁ", gloss: "abate ritual", m: "O abate ritual de um animal segundo a halachá." },
      { f: ["kashrut"], he: "כשרות", say: "kash-RUT", m: "As leis do que se pode comer e de como prepará-lo." },
      { f: ["hag’alá", "hag'alá"], go: "17-33:2", he: "הגעלה", say: "hag-a-LÁ", m: "Tornar casher um utensílio em água fervente, para que solte o sabor que absorveu." },
      { f: ["libun"], go: "17-33:7", he: "ליבון", say: "li-BUN", m: "Tornar casher um utensílio aquecendo-o ao fogo até ficar em brasa." },
      { f: ["libun kal"], go: "17-33:8", he: "ליבון קל", say: "li-BUN KAL", m: "Libun leve: um aquecimento ao fogo mais brando que o libun completo." },
      { f: ["keli rishon"], go: "17-35:2", he: "כלי ראשון", say: "ke-LI ri-SHON", m: "Primeiro recipiente: aquele que foi aquecido no fogo, como a panela." },
      { f: ["keli sheni"], go: "17-35:4", he: "כלי שני", say: "ke-LI she-NI", m: "Segundo recipiente: aquele para onde se passou o conteúdo quente do primeiro." },
      { f: ["irui"], go: "17-35:3", he: "עירוי", say: "i-RU-i", m: "Despejar um líquido quente diretamente do recipiente que estava no fogo." },
      { f: ["ben yomo", "ben yomam", "ben yomá"], go: "17-32:3", he: "בן יומו", say: "ben YO-mo", m: "Literalmente “do seu dia”: utensílio usado há pouco com algo quente. O livro explica quanto tempo conta." },
      { f: ["chelev"], go: "17-21:2", he: "חלב", say: "CHÉ-lev", m: "Certas gorduras do animal que a Torá proíbe comer." },
      { f: ["min be-mino"], go: "17-34:2", he: "מין במינו", say: "min be-MI-no", m: "Mistura de um alimento com outro da mesma espécie." },
      { f: ["nat bar nat"], go: "17-32:11", he: "נ\"ט בר נ\"ט", say: "nat bar NAT", m: "Sabor de segunda mão: sabor que passou por um utensílio antes de chegar ao alimento." },
      { f: ["yavesh be-yavesh"], go: "17-34:8", he: "יבש ביבש", say: "ya-VESH be-ya-VESH", m: "Mistura de pedaços secos, em que cada um continua inteiro." },
      { f: ["sfek sfeka"], he: "ספק ספיקא", say: "sfek sfe-KÁ", m: "Dúvida dupla: um caso em que há duas dúvidas, uma sobre a outra." },
      { f: ["techélet"], go: "21-02:13", he: "תכלת", say: "te-CHÉ-let", m: "O azul-celeste dos fios do tsitsit, tingido com o corante do chilazon." },
      { f: ["talit"], go: "21-01:3", he: "טלית", say: "ta-LIT", m: "Xale de oração com tsitsit nos quatro cantos." },
      { f: ["talit katan"], go: "21-01:3", he: "טלית קטן", say: "ta-LIT ka-TAN", m: "Talit pequeno, usado o dia todo por baixo ou por cima da roupa." },
      { f: ["talit gadol"], go: "21-01:3", he: "טלית גדול", say: "ta-LIT ga-DOL", m: "O talit grande, usado na oração da manhã." },
      { f: ["guedil"], go: "21-02:11", he: "גדיל", say: "gue-DIL", m: "A parte dos fios do tsitsit que é enrolada e atada." },
      { f: ["tefilin"], go: "21-03:1", he: "תפילין", say: "te-fi-LIN", m: "Caixinhas de couro com trechos da Torá, atadas ao braço e à cabeça." },
      { f: ["klaf"], go: "21-10:4", he: "קלף", say: "KLAF", m: "Pergaminho em que se escrevem o Sefer Torá, os tefilin e a mezuzá." },
      { f: ["stam"], he: "סת\"ם", say: "STAM", m: "Sifrei Torá, tefilin e mezuzot (as iniciais em hebraico), escritos à mão por um escriba." },
      { f: ["guenizá"], go: "21-11:16", he: "גניזה", say: "gue-ni-ZÁ", m: "Lugar onde se guardam com respeito textos sagrados gastos, em vez de jogá-los fora." },
      { f: ["cohen"], he: "כהן", say: "co-HEN", m: "Descendente de Aharon, da família dos sacerdotes." },
      { f: ["cohanim"], he: "כהנים", say: "co-ha-NIM", m: "Os descendentes de Aharon, da família dos sacerdotes." },
      { f: ["minyan"], he: "מנין", say: "min-YAN", m: "Grupo de dez homens adultos, necessário para a oração em público." },
      { f: ["bimá"], he: "בימה", say: "bi-MÁ", m: "O estrado na sinagoga de onde se lê a Torá." },
      { f: ["parashá"], he: "פרשה", say: "pa-ra-SHÁ", m: "Trecho da Torá: a porção lida a cada semana, ou um parágrafo do texto." },
      { f: ["teshuvá"], he: "תשובה", say: "te-shu-VÁ", m: "Arrependimento: voltar a D’us e corrigir o caminho." },
      { f: ["mikvê"], he: "מקוה", say: "mik-VÊ", m: "Banho ritual de água natural, usado para a imersão." },
      { f: ["shechiná"], he: "שכינה", say: "she-chi-NÁ", m: "A presença de D’us no mundo." },
      { f: ["segulá"], he: "סגולה", say: "se-gu-LÁ", m: "Virtude especial, muitas vezes oculta; também uma prática à qual se atribui proteção ou bênção." },
      { f: ["halachá lemoshé misinai"], he: "הלכה למשה מסיני", say: "ha-la-CHÁ le-mo-SHÉ mi-si-NAI", m: "Lei transmitida oralmente a Moshé no Sinai, sem fonte escrita no texto da Torá." },
      { f: ["karet"], he: "כרת", say: "KA-ret", m: "Literalmente “corte”, “extirpação”: um termo da Torá. O livro explica o que significa e quando se aplica." },
      { f: ["mehadrin"], go: "17-38:4", he: "מהדרין", say: "me-ha-DRIN", m: "Quem cumpre a mitsvá da forma mais bela, além do mínimo exigido." },
      { f: ["meonen"], he: "מעונן", say: "me-o-NEN", m: "Adivinho: quem anuncia tempos propícios ou ilude os olhos; uma das formas de feitiçaria." },
      { f: ["baraita"], he: "ברייתא", say: "ba-RAI-ta", m: "Ensinamento dos sábios da Mishná que não entrou na Mishná." },
      { f: ["maftir"], he: "מפטיר", say: "maf-TIR", m: "O último chamado à Torá, que depois lê a haftará." },
      { f: ["derech erets"], he: "דרך ארץ", say: "DE-rech E-rets", m: "Literalmente “o caminho da terra”: a conduta correta com as pessoas; às vezes também o trabalho e a vida no mundo." },
      { f: ["zatsal"], he: "זצ\"ל", say: "za-TSAL", m: "Sigla: “que a memória do justo seja uma bênção”, dita após o nome de um sábio falecido." },
      { f: ["gabai", "gabaim"], he: "גבאי", say: "ga-BAI", m: "Quem cuida da sinagoga e da ordem das orações e da leitura da Torá." },
      { f: ["sidur"], he: "סידור", say: "si-DUR", m: "Livro de orações." },
      { f: ["chumash", "chumashim"], he: "חומש", say: "chu-MASH", m: "Cada um dos cinco livros da Torá, ou o livro impresso que os reúne." },
      { f: ["beit midrash"], he: "בית מדרש", say: "beit mid-RASH", m: "Sala de estudo da Torá." },
      { f: ["yeshivá"], he: "ישיבה", say: "ye-shi-VÁ", m: "Instituição onde se estuda a Torá." },
      { f: ["tsedaká"], he: "צדקה", say: "tse-da-KÁ", m: "Ajuda dada aos pobres; a mitsvá de dar." },
      { f: ["lishmá"], he: "לשמה", say: "lish-MÁ", m: "Com a intenção certa: feito para a mitsvá, e não para outro fim." },
      { f: ["kal vachomer"], he: "קל וחומר", say: "kal va-CHÓ-mer", m: "Raciocínio do menor para o maior: se vale no caso mais leve, vale ainda mais no mais grave." },
      { f: ["kazait"], go: "10-10:5", he: "כזית", say: "ka-ZA-it", m: "Literalmente “como uma azeitona”: uma medida de volume usada nas leis sobre comer." },
      { f: ["mil"], he: "מיל", say: "MIL", m: "Medida de distância de 2.000 amot." },
      { f: ["parsá"], he: "פרסה", say: "par-SÁ", m: "Medida de distância de quatro mil." },
      { f: ["ma’asrot", "ma'asrot"], go: "17-07:1", he: "מעשרות", say: "ma-as-ROT", m: "Os dízimos que se separam dos produtos da Terra de Israel." },
      { f: ["sirtut"], go: "21-08:10", he: "שרטוט", say: "sir-TUT", m: "Linhas riscadas no pergaminho antes de escrever, para guiar a escrita." },
      { f: ["guevil"], go: "21-10:4", he: "גויל", say: "gue-VIL", m: "Pergaminho grosso, feito do couro inteiro." },
      { f: ["duchsustus"], go: "21-10:4", he: "דוכסוסטוס", say: "duch-SUS-tus", m: "A camada interna do couro; nela se escreve a mezuzá." },
      { f: ["kankantom"], go: "21-10:8", he: "קנקנתום", say: "kan-kan-TOM", m: "A tinta preta usada para escrever Sifrei Torá, tefilin e mezuzot." },
      { f: ["taguim"], go: "21-10:18", he: "תגין", say: "ta-GUIM", m: "As pequenas coroas sobre certas letras no Sefer Torá, nos tefilin e na mezuzá." },
      { f: ["azkarot"], he: "אזכרות", say: "az-ka-ROT", m: "Os Nomes sagrados de D’us escritos no texto." },
      { f: ["titura"], he: "תיתורא", say: "ti-TU-ra", m: "A base quadrada dos tefilin, sob a caixinha." },
      { f: ["chilazon"], he: "חלזון", say: "chi-la-ZON", m: "O animal marinho de onde se tira o corante da techélet." },
      { f: ["chulyá", "chulyot"], he: "חוליה", say: "chul-YÁ", m: "Um grupo de voltas do fio do tsitsit, separado do seguinte por um nó." },
      { f: ["hadachá"], go: "17-22:5", he: "הדחה", say: "ha-da-CHÁ", m: "Enxágue com água, por exemplo da carne antes e depois da salga." },
      { f: ["kavush"], go: "17-35:9", he: "כבוש", say: "ka-VUSH", m: "Deixado de molho num líquido durante muito tempo." },
      { f: ["briá"], go: "17-34:10", he: "בריה", say: "bri-Á", m: "Uma criatura inteira, como um inseto." },
      { f: ["ma’amid", "ma'amid"], go: "17-34:6", he: "מעמיד", say: "ma-a-MID", m: "Ingrediente que dá forma ao alimento, como o coalho no queijo." },
      { f: ["min be-she’eino mino", "min be-she'eino mino"], go: "17-34:2", he: "מין בשאינו מינו", say: "min be-she-ei-NO mi-NO", m: "Mistura de um alimento com outro de espécie diferente." },
      { f: ["palter"], he: "פלטר", say: "pal-TER", m: "Padeiro que vende pão ao público." },
      { f: ["yein nesech"], go: "17-29:1", he: "יין נסך", say: "YÉ-in NÉ-sech", m: "Vinho oferecido em culto idólatra." },
      { f: ["guer toshav"], he: "גר תושב", say: "guer to-SHAV", m: "Não judeu que aceitou as sete leis dos filhos de Noach e vive na Terra de Israel." },
      { f: ["amá", "amot"], he: "אמה", say: "a-MÁ", m: "Côvado: medida de comprimento, do cotovelo à ponta dos dedos." },
      { f: ["tefach", "tefachim"], he: "טפח", say: "TÉ-fach", m: "Palmo: medida da largura da mão, quatro dedos." }
    ],
    /* French: the translation writes these in plain text, not italics, so they are found by their spelling (every form
       the chapters use, case as written) and only the first one in each section is marked. */
    fr: [
      { f: ["che‘hita"], go: "17-18:1", he: "שחיטה", say: "che-‘hi-TA", m: "L’abattage rituel d’un animal selon la halakha." },
      { f: ["tréfa", "tréfot"], go: "17-20:1", he: "טרפה", say: "tré-FA", m: "Animal atteint d’un défaut grave qui le rend impropre même après une che‘hita correcte ; se dit aussi d’un aliment non cacher." },
      { f: ["névéla", "nevela", "névélot"], go: "17-20:1", he: "נבלה", say: "né-vé-LA", m: "Animal mort sans che‘hita correcte." },
      { f: ["sirkha", "sirkhot"], go: "17-20:5", he: "סירכא", say: "SIR-kha", m: "Adhérence sur le poumon de l’animal, que l’on examine après la che‘hita." },
      { f: ["‘hélev"], go: "17-21:2", he: "חלב", say: "‘HÉ-lev", m: "Certaines graisses de l’animal que la Torah interdit de manger." },
      { f: ["guid hanaché"], go: "17-21:4", he: "גיד הנשה", say: "guid ha-na-CHÉ", m: "Le nerf sciatique de l’animal, que la Torah interdit de manger." },
      { f: ["nikour"], go: "17-21:7", he: "ניקור", say: "ni-KOUR", m: "Retirer de la viande le ‘hélev et le nerf sciatique." },
      { f: ["chératsim"], go: "17-23:1", he: "שרצים", say: "ché-ra-TSIM", m: "Petites créatures qui rampent ou grouillent, comme les insectes et les vers." },
      { f: ["parvé"], go: "17-25:8", he: "פרווה", say: "PAR-vé", m: "Aliment qui n’est ni carné ni lacté." },
      { f: ["hag‘ala"], go: "17-33:2", he: "הגעלה", say: "ha-g‘a-LA", m: "Cachériser un ustensile dans l’eau bouillante, pour qu’il rejette le goût qu’il a absorbé." },
      { f: ["liboun"], go: "17-33:7", he: "ליבון", say: "li-BOUN", m: "Cachériser un ustensile en le chauffant au feu jusqu’à le rendre incandescent." },
      { f: ["liboun kal"], go: "17-33:8", he: "ליבון קל", say: "li-BOUN KAL", m: "Liboun léger : un chauffage au feu moins fort que le liboun complet." },
      { f: ["kli richon"], go: "17-35:2", he: "כלי ראשון", say: "KLI ri-CHON", m: "Premier récipient : celui qui a été chauffé sur le feu, comme la marmite." },
      { f: ["kli chéni"], go: "17-35:4", he: "כלי שני", say: "KLI ché-NI", m: "Deuxième récipient : celui dans lequel on a versé le contenu chaud du premier." },
      { f: ["ben yomo"], go: "17-32:3", he: "בן יומו", say: "ben YO-mo", m: "Littéralement « de son jour » : un ustensile utilisé récemment avec un aliment chaud. Le livre explique quel délai compte." },
      { f: ["nat bar nat"], go: "17-32:11", he: "נ\"ט בר נ\"ט", say: "nat bar NAT", m: "Goût de seconde main : un goût passé par un ustensile avant d’arriver à l’aliment." },
      { f: ["ma‘amid"], go: "17-34:6", he: "מעמיד", say: "ma-‘a-MID", m: "Ingrédient qui donne sa forme à l’aliment, comme la présure dans le fromage." },
      { f: ["yein nessekh"], go: "17-29:1", he: "יין נסך", say: "YÉ-in NÉ-ssekh", m: "Vin offert dans un culte idolâtre." },
      { f: ["mehadrin"], go: "17-38:4", he: "מהדרין", say: "mé-had-RIN", m: "Ceux qui accomplissent la mitsva de la plus belle façon, au-delà du minimum exigé." },
      { f: ["kilayim"], go: "17-03:1", he: "כלאים", say: "ki-la-YIM", m: "Mélanges interdits par la Torah : de semences, d’arbres, d’animaux, ou de laine et de lin dans un vêtement." },
      { f: ["cha‘atnez"], go: "17-05:4", he: "שעטנז", say: "cha-‘at-NEZ", m: "Mélange de laine et de lin dans un vêtement." },
      { f: ["péa"], go: "17-06:3", he: "פאה", say: "pé-A", m: "Le coin du champ que l’on laisse aux pauvres lors de la moisson." },
      { f: ["chikh‘ha"], go: "17-06:4", he: "שכחה", say: "chikh-‘HA", m: "Les gerbes oubliées dans le champ, que l’on laisse aux pauvres." },
      { f: ["léket"], go: "17-06:5", he: "לקט", say: "LÉ-ket", m: "Les épis tombés pendant la moisson, que l’on laisse aux pauvres." },
      { f: ["térouma", "terouma", "téroumot"], go: "17-07:1", he: "תרומה", say: "té-rou-MA", m: "La part des produits de la terre d’Israël que l’on prélève pour la donner au cohen." },
      { f: ["ma‘asser", "maasser", "ma‘asrot", "ma‘asserot"], go: "17-07:1", he: "מעשר", say: "ma-‘a-SSER", m: "La dîme : la part des produits de la terre d’Israël que l’on prélève et que l’on donne." },
      { f: ["hefker"], go: "17-08:3", he: "הפקר", say: "hef-KER", m: "Un bien sans propriétaire, que chacun peut prendre." },
      { f: ["chemita"], go: "16-01:1", he: "שמיטה", say: "ché-mi-TA", m: "La septième année, où l’on laisse reposer la terre d’Israël." },
      { f: ["chévi‘it"], go: "16-01:1", he: "שביעית", say: "ché-vi-‘IT", m: "Littéralement « la septième » : l’année de la chemita, où l’on laisse reposer la terre d’Israël." },
      { f: ["prozboul"], go: "16-06:5", he: "פרוזבול", say: "proz-BOUL", m: "Acte par lequel le prêteur confie ses créances au tribunal, pour qu’elles ne soient pas remises par la chemita." },
      { f: ["ketouba"], go: "11-04:6", he: "כתובה", say: "ké-tou-BA", m: "L’acte de mariage qui énonce les engagements du mari envers sa femme." },
      { f: ["tsitsit"], go: "21-01:1", he: "ציצית", say: "tsi-TSIT", m: "Les franges attachées aux quatre coins d’un vêtement." },
      { f: ["talit"], go: "21-01:3", he: "טלית", say: "ta-LIT", m: "Châle de prière muni de tsitsit aux quatre coins." },
      { f: ["talit katan"], go: "21-01:3", he: "טלית קטן", say: "ta-LIT ka-TAN", m: "Petit talit, porté toute la journée sous ou sur les vêtements." },
      { f: ["tekhélet"], go: "21-02:13", he: "תכלת", say: "té-KHÉ-let", m: "Le bleu des fils de tsitsit, obtenu à partir d’un animal marin." },
      { f: ["téfillines"], go: "21-03:1", he: "תפילין", say: "té-fi-LIN", m: "Boîtiers de cuir contenant des passages de la Torah, attachés au bras et à la tête." },
      { f: ["mezouza", "mezouzot"], go: "21-06:1", he: "מזוזה", say: "mé-zou-ZA", m: "Parchemin portant deux passages du Chéma, fixé au montant de la porte." },
      { f: ["sirtout"], go: "21-08:10", he: "שרטוט", say: "sir-TOUT", m: "Lignes tracées sur le parchemin avant d’écrire, pour guider l’écriture." },
      { f: ["kelaf"], go: "21-10:4", he: "קלף", say: "KLAF", m: "Parchemin sur lequel on écrit le Séfer Torah, les téfillines et la mezouza." },
      { f: ["kankantom"], go: "21-10:8", he: "קנקנתום", say: "kan-kan-TOM", m: "L’encre noire avec laquelle on écrit le Séfer Torah, les téfillines et les mezouzot." },
      { f: ["titoura"], he: "תיתורא", say: "ti-TOU-ra", m: "La base carrée des téfillines, sous le boîtier." },
      { f: ["azkarot"], he: "אזכרות", say: "az-ka-ROT", m: "Les Noms sacrés de Dieu écrits dans le texte." },
      { f: ["guenizah", "guéniza"], go: "21-11:16", he: "גניזה", say: "gué-ni-ZA", m: "Lieu où l’on dépose avec respect les textes sacrés usés, au lieu de les jeter." },
      { f: ["Richonim"], he: "ראשונים", say: "ri-cho-NIM", m: "Les sages du Moyen Âge, avant le Choul‘han ‘Aroukh (Rachi, Rambam, Ramban et d’autres)." },
      { f: ["A‘haronim"], he: "אחרונים", say: "a-‘ha-ro-NIM", m: "Les sages à partir du Choul‘han ‘Aroukh (XVIe siècle)." },
      { f: ["baraïta"], he: "ברייתא", say: "ba-RAÏ-ta", m: "Enseignement des sages de la Michna qui n’est pas entré dans la Michna." },
      { f: ["zatsal"], he: "זצ\"ל", say: "za-TSAL", m: "Abréviation : « que la mémoire du juste soit une bénédiction », dite après le nom d’un sage disparu." },
      { f: ["karet"], he: "כרת", say: "KA-ret", m: "Littéralement « retranchement » : un terme de la Torah. Le livre explique ce qu’il signifie et quand il s’applique." },
      { f: ["grama"], he: "גרמא", say: "GRA-ma", m: "Causer indirectement : l’acte ne fait pas la chose lui-même, il la provoque." },
      { f: ["nidda"], he: "נדה", say: "ni-DA", m: "La femme depuis le début de ses règles jusqu’à son immersion au miqvé." },
      { f: ["miqvé"], he: "מקוה", say: "miq-VÉ", m: "Bain rituel d’eau naturelle, qui sert à l’immersion." },
      { f: ["techouva", "téchouva"], he: "תשובה", say: "té-chou-VA", m: "Le repentir : revenir vers Dieu et corriger sa conduite." },
      { f: ["tsedaka", "tsédaka"], he: "צדקה", say: "tsé-da-KA", m: "L’aide donnée aux pauvres ; la mitsva de donner." },
      { f: ["lichma"], he: "לשמה", say: "lich-MA", m: "Avec la bonne intention : fait pour la mitsva, et non dans un autre but." },
      { f: ["guer tochav"], he: "גר תושב", say: "guer to-CHAV", m: "Non-Juif qui a accepté les sept lois des enfants de Noa‘h et vit en terre d’Israël." },
      { f: ["kazaït"], go: "10-10:5", he: "כזית", say: "ka-ZA-ït", m: "Littéralement « comme une olive » : une mesure de volume utilisée dans les lois sur la nourriture." },
      { f: ["ammot", "amot"], he: "אמה", say: "a-MA", m: "Coudée : mesure de longueur, du coude au bout des doigts." },
      { f: ["téfa‘h", "tefa‘h", "téfa‘him"], he: "טפח", say: "TÉ-fa‘h", m: "Palme : la largeur de la main, quatre doigts." },
      { f: ["parsa"], he: "פרסה", say: "par-SA", m: "Mesure de distance. Le livre en donne la longueur." },
      { f: ["minyan"], he: "מנין", say: "min-YAN", m: "Groupe de dix hommes adultes, nécessaire pour la prière publique." },
      { f: ["bima"], he: "בימה", say: "bi-MA", m: "L’estrade de la synagogue d’où l’on lit la Torah." },
      { f: ["paracha"], he: "פרשה", say: "pa-ra-CHA", m: "Passage de la Torah : la section lue chaque semaine, ou un paragraphe du texte." },
      { f: ["gabbaï", "gabbaïm"], he: "גבאי", say: "gab-BAÏ", m: "Celui qui s’occupe de la synagogue, de l’ordre des prières et de la lecture de la Torah." },
      { f: ["kaddich"], he: "קדיש", say: "ka-DICH", m: "Prière qui sanctifie le Nom de Dieu, dite par l’officiant ou par les endeuillés." },
      { f: ["siddour"], he: "סידור", say: "si-DOUR", m: "Livre de prières." },
      { f: ["yéchiva"], he: "ישיבה", say: "yé-chi-VA", m: "Établissement où l’on étudie la Torah." },
      { f: ["mohel"], he: "מוהל", say: "mo-HEL", m: "Celui qui pratique la circoncision." },
      { f: ["cohen"], he: "כהן", say: "co-HEN", m: "Descendant d’Aharon, de la famille des prêtres." },
      { f: ["Cohanim"], he: "כהנים", say: "co-ha-NIM", m: "Les descendants d’Aharon, de la famille des prêtres." }
    ]
  };
  const SAY_CH = { pt: "O ch soa como o rr de “carro”.", fr: "Le ‘h se dit au fond de la gorge, comme le ch allemand de « Bach »." };
  const WORDS = {
    pt: { title: "Termo em hebraico", say: "Como se diz", from: "Explicação breve do Pearls; não faz parte do livro.", close: "Fechar", go: "Leia no livro", q: t => `“${t}”` },
    fr: { title: "Terme hébreu", say: "Comment le dire", from: "Courte explication de Pearls ; elle ne fait pas partie du livre.", close: "Fermer", go: "Lire dans le livre", q: t => `« ${t} »`, sp: " " }
  };
  const PLAIN = { fr: true };   // terms in plain text (not italics): matched by spelling, first one per section
  const idx = {};
  for (const l in T) { idx[l] = {}; for (const e of T[l]) for (const f of e.f) idx[l][f] = e; }
  const norm = s => s.trim().toLowerCase().replace(/[’']/g, "’");
  const find = (l, txt) => idx[l] && (idx[l][norm(txt)] || idx[l][norm(txt).replace(/’/g, "'")]);
  const W = "\\p{L}\\p{N}‘’'-";
  const plainRx = {};
  for (const l in PLAIN) plainRx[l] = new RegExp(`(^|[^${W}])(${Object.keys(idx[l]).sort((a, b) => b.length - a.length)
    .map(f => f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![${W}])`, "gu");
  const asButton = (el, e) => { el.classList.add("hterm"); el.setAttribute("role", "button"); el.setAttribute("tabindex", "0");
    el.setAttribute("aria-haspopup", "dialog"); el.dataset.term = e.f[0]; };

  function markPlain(root, lang) {
    const seen = new Set(), rx = plainRx[lang], nodes = [];
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n =>
      n.parentElement.closest("a,h3,sup,button,.hterm,.fnref") || n.parentElement.closest("[lang]") !== root ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    while (tw.nextNode()) nodes.push(tw.currentNode);
    for (let node of nodes) {
      while (node) {
        let m, hit = null; rx.lastIndex = 0;
        while ((m = rx.exec(node.data))) {
          const e = idx[lang][m[2]], at = m.index + m[1].length, after = node.data.slice(at + m[2].length);
          if (!e || seen.has(e)) continue;
          if (/^ ?\(/.test(after) || (/\($/.test(node.data.slice(0, at)) && /^\)/.test(after))) { seen.add(e); continue; }   // the sentence explains it itself
          hit = { e, at, len: m[2].length }; break;
        }
        if (!hit) break;
        seen.add(hit.e);
        const mid = node.splitText(hit.at), rest = mid.splitText(hit.len), sp = document.createElement("span");
        sp.textContent = mid.data; mid.replaceWith(sp); asButton(sp, hit.e); node = rest;
      }
    }
  }
  /* mark the terms in a translated section; with on=false, drop the bracketed meanings instead */
  function mark(root, lang, on) {
    if (!idx[lang] || !root) return;
    if (PLAIN[lang]) { if (on) markPlain(root, lang); return; }
    const seen = new Set();   // only the first use of each term in a section is marked, as in French
    root.querySelectorAll("i").forEach(i => {
      if (i.closest("a,h3,.hterm")) return;
      const e = find(lang, i.textContent); if (!e) return;
      if (on) {
        /* the sentence already says what the word means here: "(stam)" in brackets after its meaning, or the term
           followed by its own "(…)" that is not our gloss. Its meaning may differ from the card (stam = anonymous
           ruling, derech erets = earning a living), so the sentence's meaning wins and there is no card. */
        const p = i.previousSibling, n = i.nextSibling, before = p && p.nodeType === 3 ? p.data : "", after = n && n.nodeType === 3 ? n.data : "";
        if (/\([“"]?$/.test(before) && /^[”"]?\)/.test(after)) return;
        const q = /^[”"]/.test(after) ? 1 : 0;   // “ben yomo” (do mesmo dia): the closing quote sits between term and bracket
        if (/^ \(/.test(after.slice(q)) && !(e.gloss && after.slice(q).startsWith(` (${e.gloss})`))) return;
        if (seen.has(e)) return;
        seen.add(e); asButton(i, e);
      } else if (e.gloss) {
        const n = i.nextSibling, g = ` (${e.gloss})`;
        if (n && n.nodeType === 3 && n.data.startsWith(g)) n.data = n.data.slice(g.length);
      }
    });
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]));
  /* "Read it in the book": the Peninei Halakha section that explains the term, by its title in the reader's language */
  function goLink(lang, e, w, here) {
    if (!e.go || e.go === here) return "";   // no link to the section the reader is already in
    const [id, sec] = e.go.split(":"), xl = window.PH_XL && PH_XL.ch && PH_XL.ch[id], tl = xl && xl[lang] && xl[lang].s && xl[lang].s[sec - 1];
    if (!tl) return "";
    const t = tl.replace(/<[^>]+>/g, "");
    return `<p class="hterm-go"><a href="#ch-${esc(id)}" data-termgo="${esc(id)}" data-sec="${+sec}">${esc(w.go)}${w.sp || ""}: ${esc(w.q(t))} ›</a></p>`;
  }
  function card(lang, term, here) {
    const e = idx[lang] && idx[lang][term]; if (!e) return "";
    const w = WORDS[lang] || WORDS.pt;
    return `<div class="hterm-card" lang="${lang}"><p class="hterm-kind">${esc(w.title)}</p>
      <h3><i>${esc(e.f[0])}</i> <span class="hterm-he" lang="he" dir="rtl">${esc(e.he)}</span></h3>
      <p>${esc(e.m)}</p>
      <p class="note"><b>${esc(w.say)}${w.sp || ""}:</b> ${esc(e.say)}${(lang === "fr" ? /‘h/i : /ch/i).test(e.say) && SAY_CH[lang] ? ` · ${esc(SAY_CH[lang])}` : ""}</p>
      ${goLink(lang, e, w, here)}
      <p class="note">${esc(w.from)}</p></div>`;
  }
  window.PEARLS_TERMS = { mark, card, has: l => !!T[l], words: l => WORDS[l] || WORDS.pt, list: l => T[l] || [] };
})();
