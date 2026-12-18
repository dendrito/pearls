/* Hebrew terms explained where the reader meets them (17 Dec 2026, Curió: "a learner must learn the Hebrew term, but
   it's a load"). In an AI-translated chapter, a Hebrew term the translation keeps (in italics) gets a faint dotted
   underline; tapping it opens a small card with its meaning, the Hebrew and how to say it. The first time lechatchilá
   or bediavad appears in a section the translation itself adds the meaning in brackets (work/TRANSLATE-pt.md).
   Settings → Language → "Explain Hebrew terms" (prefs.terms, on unless turned off) removes the underline and those
   brackets for readers who know the terms.
   AI translations only: Har Bracha's own text is shown exactly as published, with nothing added.
   Portuguese only for now. Each entry: forms the translation writes (lower case), meaning, Hebrew, how to say it
   (stressed syllable in capitals), and gloss = the meaning the translation puts in brackets, if any. */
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
      { f: ["terefá", "terefot"], he: "טרפה", say: "te-re-FÁ", m: "Animal com um defeito grave que o desqualifica mesmo com uma shechitá correta; também se diz de alimento não casher." },
      { f: ["nevelá", "nevelot"], he: "נבלה", say: "ne-ve-LÁ", m: "Animal que morreu sem uma shechitá correta." },
      { f: ["shechitá"], he: "שחיטה", say: "she-chi-TÁ", m: "O abate ritual de um animal segundo a halachá." },
      { f: ["kashrut"], he: "כשרות", say: "kash-RUT", m: "As leis do que se pode comer e de como prepará-lo." },
      { f: ["hag’alá", "hag'alá"], he: "הגעלה", say: "hag-a-LÁ", m: "Tornar casher um utensílio em água fervente, para que solte o sabor que absorveu." },
      { f: ["libun"], he: "ליבון", say: "li-BUN", m: "Tornar casher um utensílio aquecendo-o ao fogo até ficar em brasa." },
      { f: ["libun kal"], he: "ליבון קל", say: "li-BUN KAL", m: "Libun leve: um aquecimento ao fogo mais brando que o libun completo." },
      { f: ["keli rishon"], he: "כלי ראשון", say: "ke-LI ri-SHON", m: "Primeiro recipiente: aquele que foi aquecido no fogo, como a panela." },
      { f: ["keli sheni"], he: "כלי שני", say: "ke-LI she-NI", m: "Segundo recipiente: aquele para onde se passou o conteúdo quente do primeiro." },
      { f: ["irui"], he: "עירוי", say: "i-RU-i", m: "Despejar um líquido quente diretamente do recipiente que estava no fogo." },
      { f: ["ben yomo", "ben yomam", "ben yomá"], he: "בן יומו", say: "ben YO-mo", m: "Literalmente “do seu dia”: utensílio usado há pouco com algo quente. O livro explica quanto tempo conta." },
      { f: ["chelev"], he: "חלב", say: "CHÉ-lev", m: "Certas gorduras do animal que a Torá proíbe comer." },
      { f: ["min be-mino"], he: "מין במינו", say: "min be-MI-no", m: "Mistura de um alimento com outro da mesma espécie." },
      { f: ["nat bar nat"], he: "נ\"ט בר נ\"ט", say: "nat bar NAT", m: "Sabor de segunda mão: sabor que passou por um utensílio antes de chegar ao alimento." },
      { f: ["yavesh be-yavesh"], he: "יבש ביבש", say: "ya-VESH be-ya-VESH", m: "Mistura de pedaços secos, em que cada um continua inteiro." },
      { f: ["sfek sfeka"], he: "ספק ספיקא", say: "sfek sfe-KÁ", m: "Dúvida dupla: um caso em que há duas dúvidas, uma sobre a outra." },
      { f: ["techélet"], he: "תכלת", say: "te-CHÉ-let", m: "O azul-celeste dos fios do tsitsit, tingido com o corante do chilazon." },
      { f: ["talit"], he: "טלית", say: "ta-LIT", m: "Xale de oração com tsitsit nos quatro cantos." },
      { f: ["talit katan"], he: "טלית קטן", say: "ta-LIT ka-TAN", m: "Talit pequeno, usado o dia todo por baixo ou por cima da roupa." },
      { f: ["talit gadol"], he: "טלית גדול", say: "ta-LIT ga-DOL", m: "O talit grande, usado na oração da manhã." },
      { f: ["guedil"], he: "גדיל", say: "gue-DIL", m: "A parte dos fios do tsitsit que é enrolada e atada." },
      { f: ["tefilin"], he: "תפילין", say: "te-fi-LIN", m: "Caixinhas de couro com trechos da Torá, atadas ao braço e à cabeça." },
      { f: ["klaf"], he: "קלף", say: "KLAF", m: "Pergaminho em que se escrevem o Sefer Torá, os tefilin e a mezuzá." },
      { f: ["stam"], he: "סת\"ם", say: "STAM", m: "Sifrei Torá, tefilin e mezuzot (as iniciais em hebraico), escritos à mão por um escriba." },
      { f: ["guenizá"], he: "גניזה", say: "gue-ni-ZÁ", m: "Lugar onde se guardam com respeito textos sagrados gastos, em vez de jogá-los fora." },
      { f: ["cohen"], he: "כהן", say: "co-HEN", m: "Descendente de Aharon, da família dos sacerdotes." },
      { f: ["cohanim"], he: "כהנים", say: "co-ha-NIM", m: "Os descendentes de Aharon, da família dos sacerdotes." },
      { f: ["minyan"], he: "מנין", say: "min-YAN", m: "Grupo de dez homens adultos, necessário para a oração em público." },
      { f: ["bimá"], he: "בימה", say: "bi-MÁ", m: "O estrado na sinagoga de onde se lê a Torá." },
      { f: ["parashá"], he: "פרשה", say: "pa-ra-SHÁ", m: "Trecho da Torá: a porção lida a cada semana, ou um parágrafo do texto." },
      { f: ["teshuvá"], he: "תשובה", say: "te-shu-VÁ", m: "Arrependimento: voltar a D’us e corrigir o caminho." },
      { f: ["mikvê"], he: "מקוה", say: "mik-VÊ", m: "Banho ritual de água natural, usado para a imersão." },
      { f: ["shechiná"], he: "שכינה", say: "she-chi-NÁ", m: "A presença de D’us no mundo." },
      { f: ["segulá"], he: "סגולה", say: "se-gu-LÁ", m: "Virtude especial, muitas vezes oculta; também uma prática à qual se atribui proteção ou bênção." },
      { f: ["halachá lemoshé misinai"], he: "הלכה למשה מסיני", say: "ha-la-CHÁ le-mo-SHÉ mi-si-NAI", m: "Lei transmitida oralmente a Moshé no Sinai, sem fonte escrita no versículo." },
      { f: ["karet"], he: "כרת", say: "KA-ret", m: "Literalmente “corte”, “extirpação”: um termo da Torá. O livro explica o que significa e quando se aplica." },
      { f: ["mehadrin"], he: "מהדרין", say: "me-ha-DRIN", m: "Quem cumpre a mitsvá da forma mais bela, além do mínimo exigido." },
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
      { f: ["kazait"], he: "כזית", say: "ka-ZA-it", m: "Literalmente “como uma azeitona”: uma medida de volume usada nas leis sobre comer." },
      { f: ["mil"], he: "מיל", say: "MIL", m: "Medida de distância de 2.000 amot." },
      { f: ["parsá"], he: "פרסה", say: "par-SÁ", m: "Medida de distância de quatro mil." },
      { f: ["ma’asrot", "ma'asrot"], he: "מעשרות", say: "ma-as-ROT", m: "Os dízimos que se separam dos produtos da Terra de Israel." },
      { f: ["sirtut"], he: "שרטוט", say: "sir-TUT", m: "Linhas riscadas no pergaminho antes de escrever, para guiar a escrita." },
      { f: ["guevil"], he: "גויל", say: "gue-VIL", m: "Pergaminho grosso, feito do couro inteiro." },
      { f: ["duchsustus"], he: "דוכסוסטוס", say: "duch-SUS-tus", m: "A camada interna do couro; nela se escreve a mezuzá." },
      { f: ["kankantom"], he: "קנקנתום", say: "kan-kan-TOM", m: "A tinta preta usada para escrever Sifrei Torá, tefilin e mezuzot." },
      { f: ["taguim"], he: "תגין", say: "ta-GUIM", m: "As pequenas coroas sobre certas letras no Sefer Torá, nos tefilin e na mezuzá." },
      { f: ["azkarot"], he: "אזכרות", say: "az-ka-ROT", m: "Os Nomes sagrados de D’us escritos no texto." },
      { f: ["titura"], he: "תיתורא", say: "ti-TU-ra", m: "A base quadrada dos tefilin, sob a caixinha." },
      { f: ["chilazon"], he: "חלזון", say: "chi-la-ZON", m: "O animal marinho de onde se tira o corante da techélet." },
      { f: ["chulyá", "chulyot"], he: "חוליה", say: "chul-YÁ", m: "Um grupo de voltas do fio do tsitsit, separado do seguinte por um nó." },
      { f: ["hadachá"], he: "הדחה", say: "ha-da-CHÁ", m: "Enxágue com água, por exemplo da carne antes e depois da salga." },
      { f: ["kavush"], he: "כבוש", say: "ka-VUSH", m: "Deixado de molho num líquido durante muito tempo." },
      { f: ["briá"], he: "בריה", say: "bri-Á", m: "Uma criatura inteira, como um inseto." },
      { f: ["ma’amid", "ma'amid"], he: "מעמיד", say: "ma-a-MID", m: "Ingrediente que dá forma ao alimento, como o coalho no queijo." },
      { f: ["min be-she’eino mino", "min be-she'eino mino"], he: "מין בשאינו מינו", say: "min be-she-ei-NO mi-NO", m: "Mistura de um alimento com outro de espécie diferente." },
      { f: ["palter"], he: "פלטר", say: "pal-TER", m: "Padeiro que vende pão ao público." },
      { f: ["yein nesech"], he: "יין נסך", say: "YÉ-in NÉ-sech", m: "Vinho oferecido em culto idólatra." },
      { f: ["guer toshav"], he: "גר תושב", say: "guer to-SHAV", m: "Não judeu que aceitou as sete leis dos filhos de Noach e vive na Terra de Israel." },
      { f: ["amá", "amot"], he: "אמה", say: "a-MÁ", m: "Côvado: medida de comprimento, do cotovelo à ponta dos dedos." },
      { f: ["tefach", "tefachim"], he: "טפח", say: "TÉ-fach", m: "Palmo: medida da largura da mão, quatro dedos." }
    ]
  };
  const SAY_CH = { pt: "O ch soa como o rr de “carro”." };
  const WORDS = { pt: { title: "Termo em hebraico", say: "Como se diz", from: "Explicação breve do Pearls; não faz parte do livro.", close: "Fechar" } };
  const idx = {};
  for (const l in T) { idx[l] = {}; for (const e of T[l]) for (const f of e.f) idx[l][f] = e; }
  const norm = s => s.trim().toLowerCase().replace(/[’']/g, "’");
  const find = (l, txt) => idx[l] && (idx[l][norm(txt)] || idx[l][norm(txt).replace(/’/g, "'")]);
  const glossRx = {}; for (const l in T) glossRx[l] = T[l].filter(e => e.gloss);

  /* mark the terms in a translated section; with on=false, drop the bracketed meanings instead */
  function mark(root, lang, on) {
    if (!idx[lang] || !root) return;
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
        i.classList.add("hterm"); i.setAttribute("role", "button"); i.setAttribute("tabindex", "0");
        i.setAttribute("aria-haspopup", "dialog"); i.dataset.term = e.f[0];
      } else if (e.gloss) {
        const n = i.nextSibling, g = ` (${e.gloss})`;
        if (n && n.nodeType === 3 && n.data.startsWith(g)) n.data = n.data.slice(g.length);
      }
    });
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]));
  function card(lang, term) {
    const e = idx[lang] && idx[lang][term]; if (!e) return "";
    const w = WORDS[lang] || WORDS.pt;
    return `<div class="hterm-card" lang="${lang}"><p class="hterm-kind">${esc(w.title)}</p>
      <h3><i>${esc(e.f[0])}</i> <span class="hterm-he" lang="he" dir="rtl">${esc(e.he)}</span></h3>
      <p>${esc(e.m)}</p>
      <p class="note"><b>${esc(w.say)}:</b> ${esc(e.say)}${/ch/i.test(e.say) && SAY_CH[lang] ? ` · ${esc(SAY_CH[lang])}` : ""}</p>
      <p class="note">${esc(w.from)}</p></div>`;
  }
  window.PEARLS_TERMS = { mark, card, has: l => !!T[l], words: l => WORDS[l] || WORDS.pt, list: l => T[l] || [] };
})();
