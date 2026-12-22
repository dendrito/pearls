/* English the interface would leave as it is. The app is written in English and www/ui-lang.js swaps each phrase for its row
   in www/ui-words.js; a phrase with no row simply stays English, and nothing said so. That is how English kept turning up on
   Spanish, Portuguese, French and Hebrew screens (Curió, 22 Dec 2026). This reads every text in the app's code, puts each
   through the app's own translator, and fails on one that comes back in English.

       npm install --no-save acorn     (once)
       node tools/ui_strings.mjs       # must end "untranslated: none"

   When it fails: add a row to www/ui-words.js (docs/ui-languages.md). A name, a search word or a text of a switched-off
   feature goes in work/ui-exempt.json instead, under its reason, after reading it where it is used. `--exempt "reason"`
   writes down everything that is failing now under that reason. test_language_states.py is the other half: it presses the buttons
   and reads what really shows, which catches what this can't work out from the code. */
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import { createRequire } from "node:module";
const need = m => { for (const at of [import.meta.url, path.resolve("x.js"), "/opt/node-tools/node_modules/"]) try { return createRequire(at)(m); } catch {} console.error(`first: npm install --no-save ${m}`); process.exit(2); };
const acorn = need("acorn");
const www = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../www");
/* the page's own translator, without a page */
const box = { console, setTimeout, WeakMap, document: { documentElement: { classList: { toggle() {} } }, body: null }, NodeFilter: {} }; box.window = box; vm.createContext(box);
for (const f of ["ui-words.js", "ui-lang.js"]) vm.runInContext(fs.readFileSync(path.join(www, f), "utf8"), box, { filename: f });
const UI = box.PEARLS_UI;
UI.set("es"); const tr = s => { const t = UI.t(s); return t !== s || UI.D[s.replace(/\s+/g, " ").trim()] ? t : null; };
/* English left standing in a translated line: a run of the source's own words, word for word */
const LEFT = /\b(the|of|and|to|is|on|in|for|with|you|your|it|this|not|no|yet|heard|read|from|by|at|now|next|more|new|add|chapters?|sections?|books?|download\w*|voice|done|see|open|here|guides?|after|before|save\w*|remove\w*|all|other|about|schedule|night|day|tonight)\b/i;
const args = process.argv.slice(2), why = args.includes("--exempt") ? args.splice(args.indexOf("--exempt"), 2)[1] : "";
const files = args.length ? args : ["app.js", "calendar.js", "data.js", "daily-pearl.js", "meldar-record.js", "lazy.js"];
const EXEMPT = path.resolve(www, "../work/ui-exempt.json"), list = fs.existsSync(EXEMPT) ? JSON.parse(fs.readFileSync(EXEMPT, "utf8")) : {}, exempt = new Set(Object.values(list).flat()), bad = [], used = new Set();
const A = "\uE000", Z = "\uE001", UNK = "\uE002", EXP = [], HT = Object.create(null);
const ATTR = /\b(aria-label|title|placeholder|data-show|data-hide|alt)\s*=\s*"([^"]*)"/g;
const HTMLISH = /^I\.|^DLI\.|^(ext|hbNote|recBadge|kindTag|aiTitleTag|aboutFoot|phSrc|cover|art|aiTag|ic)\(|innerHTML|HTML\(|^(svg|body|card|head|foot|rows|btn|icon|credit)$/;
const sampleOf = c => /nCh\(/.test(c) ? ["3 chapters", "1 chapter"] : /chNo\(/.test(c) ? ["Chapter 5", "ch. 5"] : /^fmt\(/.test(c) ? ["5:12"] : /gbDate|toLocale|fmtDay|new Date/.test(c) ? ["3 January", "Monday", "5 Jan 2027"] : /ENGINE_NAME/.test(c) ? ["Natural", "Light"] : /READ_LABEL|pairName|listenName/.test(c) ? ["Spanish"] : /DEVICE|SHELL_WORD|webDevice/.test(c) ? ["Mac"] : /MB\(|^mb\(|\bmb$|size/i.test(c) ? ["63 MB", "63"] : /mins\(|dur\(/.test(c) ? ["3 min", "3 h 5 min"] : /english|LN\[|langName|lname|\.name$|lang/i.test(c) ? ["Spanish", "Shabbat", "Mike"] : /title|short|name|label|month|vol/i.test(c) ? ["Shabbat", "Shabbat 5", "Mac"] : /date|when|day/i.test(c) ? ["Monday", "3", "3 January"] : null;
const out = [];
for (const f of files) {
  const src = fs.readFileSync(path.join(www, f), "utf8"), ast = acorn.parse(src, { ecmaVersion: "latest", locations: true });
  const alts = n => {   // the strings an expression can be; UNK where it can't be known
    if (!n) return [UNK];
    switch (n.type) {
      case "Literal": return [typeof n.value === "string" ? n.value : typeof n.value === "number" ? String(n.value) : ""];
      case "ConditionalExpression": return [...alts(n.consequent), ...alts(n.alternate)];
      case "LogicalExpression": return n.operator === "&&" ? ["", ...alts(n.right)] : [...alts(n.left), ...alts(n.right)];
      case "BinaryExpression": if (n.operator !== "+") return [UNK]; return prod([alts(n.left), alts(n.right)]);
      case "TemplateLiteral": { const p = []; n.quasis.forEach((q, i) => { p.push([q.value.cooked]); if (n.expressions[i]) p.push(alts(n.expressions[i])); }); return prod(p); }
      case "SequenceExpression": return alts(n.expressions.at(-1));
      default: { const c = src.slice(n.start, n.end); HT[c] = (HT[c] || 0) + 1; if (HTMLISH.test(c)) return ["\uE003"]; if (HT[c] === 1) EXP.push(c); return [UNK + EXP.indexOf(c) + "\uE005"]; } } };
  const prod = ls => ls.reduce((a, b) => { const r = []; for (const x of a) for (const y of b) { if (r.length > 63) return r; r.push(x + y); } return r; }, [""]);
  const flat = n => {   // a string expression as one text with its parts marked
    const parts = []; const go = n => { if (n.type === "Literal" && typeof n.value === "string") return n.value;
      if (n.type === "TemplateLiteral") return n.quasis.map((q, i) => q.value.cooked + (n.expressions[i] ? go(n.expressions[i]) : "")).join("");
      if (n.type === "BinaryExpression" && n.operator === "+") return go(n.left) + go(n.right);
      parts.push(n); return A + (parts.length - 1) + Z; }; return [go(n), parts]; };
  const strish = n => n.type === "Literal" && typeof n.value === "string" || n.type === "TemplateLiteral" || n.type === "BinaryExpression" && n.operator === "+" && (strish(n.left) || strish(n.right));
  const text = (s, parts, line, where, ctx) => {
    let opts = [""];
    for (const bit of s.split(/(\uE000\d+\uE001)/)) { const m = /^\uE000(\d+)\uE001$/.exec(bit); let a = m ? alts(parts[+m[1]]) : [bit];
      a = [...new Set(a.map(x => /<[a-z/]/i.test(x) ? "\uE003" : x))]; opts = prod([opts, a]); }
    for (const o of opts) for (const piece of o.split("\uE003")) out.push({ f, line, where, ctx, s: piece.replace(/&amp;/g, "&").replace(/&nbsp;/g, "\u00a0").replace(/&quot;/g, '"').replace(/&rsquo;/g, "’").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim() }); };
  const root = (n, ctx) => { const [s, parts] = flat(n), line = n.loc.start.line;
    if (/<[a-z/][^]*>|<[a-z]+ [^]*$/i.test(s)) { for (const m of s.matchAll(ATTR)) text(m[2], parts, line, "@" + m[1], ctx);
      const noui = /data-noui/.test(s) ? "noui" : "text"; for (const t of s.replace(/<svg[^]*?<\/svg>/g, "\uE004").split(/<[^>]*>|\uE004|^[^<>]*">/)) text(t, parts, line, noui, ctx); }
    else text(s, parts, line, "plain", ctx); };
  const name = c => !c ? "" : c.type === "Identifier" ? c.name : c.type === "MemberExpression" ? (c.property.name || "?") : c.type;
  const walk = (n, up, ctx) => { if (!n || typeof n.type !== "string") return;
    if (strish(n)) { root(n, ctx); const inner = m => { if (!m || typeof m !== "object") return; if (Array.isArray(m)) return m.forEach(inner); if (m.type === "Literal" || m.type === "TemplateElement") return;
        if (m.type === "TemplateLiteral") return m.expressions.forEach(e => part(e)); if (m.type === "BinaryExpression" && m.operator === "+") { inner(m.left); inner(m.right); return; } part(m); };
      const part = e => { if (!e) return; if (e.type === "Literal") return; if (strish(e)) return inner(e); walk(e, n, "in"); }; inner(n); return; }
    for (const k in n) { if (k === "loc") continue; const v = n[k];
      let c = ctx;
      if (n.type === "CallExpression" || n.type === "NewExpression") c = k === "arguments" ? "call " + name(n.callee) : ctx;
      else if (n.type === "BinaryExpression" && /[=!]==?|in/.test(n.operator)) c = "compare"; else if (n.type === "SwitchCase" && k === "test") c = "compare";
      else if (n.type === "Property") c = k === "key" && !n.computed ? "key" : "prop " + (n.key.name || n.key.value); else if (n.type === "MemberExpression" && k === "property") c = "key";
      else if (n.type === "AssignmentExpression" && k === "right") c = "set " + name(n.left); else if (n.type === "VariableDeclarator" && k === "init") c = "var " + (n.id.name || "");
      if (Array.isArray(v)) v.forEach(x => walk(x, n, c)); else if (v && typeof v.type === "string") walk(v, n, c); } };
  walk(ast, null, "");
}
const NOT = /^(compare|key|call (\$|\$\$|querySelector|querySelectorAll|closest|matches|getItem|setItem|removeItem|addEventListener|removeEventListener|createElement|createElementNS|setAttribute|getAttribute|hasAttribute|removeAttribute|RegExp|require|need|warn|log|error|dispatchEvent|KeyboardEvent|Event|includes|indexOf|startsWith|endsWith|split|get|has|test|importScripts|Worker|URL|setProperty|getPropertyValue|matchMedia))$/;
const SAMPLE = [["3"], ["Shabbat"], ["the Shabbat"], ["Mac"], ["this Mac"], ["Shabbat 5"], ["5:12"], ["2"], ["10"], ["Spanish"], ["Mike"], ["3 min"], ["63 MB"], ["Monday"]].map(x => x[0]);
const SPL = /\uE002(\d+)\uE005/;
const ok = s => { const lits = s.split(/\uE002\d+\uE005| · /).map(x => x.trim()).filter(x => LEFT.test(x)); const n = s.split(UNK).length - 1; let budget = 4000;
  const go = t => { const m = SPL.exec(t); if (!m) { const r = tr(t); if (!r) return false; return !lits.some(l => r.includes(l)); } if (budget-- < 0) return false; const e = sampleOf(EXP[+m[1]]), S = n <= 2 ? [...(e || []), "1", ...SAMPLE] : e ? e : ["3", "1", "Shabbat", "3 min", "Spanish"];
    return S.some(v => go(t.replace(m[0], v))); }; return go(s); };
const show = s => s.replace(/\uE002(\d+)\uE005/g, (_, i) => "{" + EXP[+i].slice(0, 28).replace(/\s+/g, " ") + "}");
const seen = new Map(); let total = 0;
for (const o of out) { if (NOT.test(o.ctx) && o.where === "plain") continue; const s = o.s.replace(/\uE002\d+\uE005/g, "…").trim(); if (!/[A-Za-z]{2}/.test(s.replace(/…/g, ""))) continue;
  const key = o.s; if (seen.has(key)) continue; seen.set(key, o); }
for (const [s, o] of seen) { if (o.where === "plain" && !(/ /.test(s) && /^[A-Z“(…\uE002]/.test(s) || /^[A-Z][a-z]+$/.test(s))) continue; total++; if (ok(s)) continue;
  const t = show(s).trim(); used.add(t); if (!exempt.has(t) && !bad.some(b => b.t === t)) bad.push({ t, at: `${o.f}:${o.line}` }); }
/* a row with a language missing would fall back to English too */
const gaps = box.PEARLS_UI_WORDS.filter(r => r.length < 5 || r.slice(0, 5).some(x => typeof x !== "string")).map(r => r[0]);
if (why) { list[why] = [...(list[why] || []), ...bad.map(b => b.t)].sort(); if (args.length === 0) for (const k in list) list[k] = list[k].filter(t => used.has(t));
  fs.writeFileSync(EXEMPT, JSON.stringify(list, null, 1) + "\n"); console.log(`${bad.length} written to work/ui-exempt.json under "${why}"`); process.exit(0); }
for (const b of bad) console.log(`  ${b.at}: ${b.t.slice(0, 260)}`);
for (const g of gaps) console.log(`  www/ui-words.js, a language missing: ${g}`);
console.log(`read ${total.toLocaleString("en")} texts, ${exempt.size} of them on the list of exceptions`);
console.log("untranslated:", bad.length + gaps.length || "none"); process.exit(bad.length + gaps.length ? 1 : 0);
