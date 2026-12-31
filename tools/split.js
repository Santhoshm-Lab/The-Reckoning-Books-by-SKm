// Cuts the app's code into parts, so opening the app downloads only what opening needs (used by tools/build.js).
//
//   main    what is needed to open the app and show the Dashboard, and everything about sign-in, the vault,
//           the audit trail and security. Anything this step is not sure about stays here.
//   rest    the other screens; fetched by itself as soon as the app has opened
//   in, us, uk, ae, af (shared African, Saudi and Russian screens), ke, bw, gh, ng, sa, ru    one country's screens and rules
//   words   the Arabic and Russian words
//   tahi    the Tamil and Hindi words of h141 (RB_TR141) and of h172 and h174 (GV_TH, GV_TH2)
//
// index.html is not changed and nothing in it has to be written differently. The code of a part is the same text; in
// the main file a short stand-in with the same name takes its place. A stand-in that is used before its part has
// arrived fetches the part on the spot and then runs the real code, so a wrong guess here costs a moment, never a mistake.
// tools/parts.json (made by tools/make-parts.js) holds two lists of names: "rest" (not needed for opening) and "main" (needed, or shared by several
// countries). They were made by opening every sample company and noting what ran. A name in neither list goes to its
// country's part when it is named that way, and otherwise stays in the main file.
const acorn = require('acorn');

const COUNTRY = [ // part, names that belong to it
  ['us', /^(us[A-Z0-9]|US[A-Z0-9_]|buildUs|usc[A-Z0-9])/], ['uk', /^(gi[A-Z0-9]|gic[A-Z]|gb[A-Z0-9]|ie[A-Z0-9]|GI\d*_|GB_|IE_|buildGi|u9[0-4])/],
  ['ae', /^(uae[A-Z0-9]|UAE_|u95|buildUae)/], ['ke', /^(ke[A-Z0-9]|KE_|k87|K87|k105|K105|x99Ke)/], ['bw', /^(bw[A-Z0-9]|BW_)/], ['gh', /^(gh[A-Z0-9]|GH_|x99Gh)/],
  ['ng', /^(ng[A-Z0-9]|NG_)/], ['sa', /^(sa[A-Z0-9]|SA_)/], ['ru', /^(ru[A-Z0-9]|RU_)/], ['af', /^(af[A-Z0-9]|AF_)/],
  ['in', /^(gst[A-Z0-9]|gstcc|GST|gst2b|tds[A-Z0-9]|TDS_|roc[A-Z0-9]|ROC_|i98|I98|gstr|buildG(st|ST)|downloadG(st|ST)|downloadTds|exportGst|inIncome|inPay|IN_PT)/],
];
const PARTS_OF = { India:['in'], 'United States':['us'], 'United States of America':['us'], 'United Kingdom':['uk'], Ireland:['uk'], 'United Arab Emirates':['ae'], Kenya:['af', 'ke'], Botswana:['af', 'bw'], Ghana:['af', 'gh'], Nigeria:['af', 'ng'], 'Saudi Arabia':['af', 'sa'], Russia:['af', 'ru'] };
// never moved out of the main file: sign-in, vault, audit trail, security, and saving
const KEEP = /appcheck|rbaSec|login|logout|signin|signup|auth|passw|passkey|mpin|otp|captcha|vault|crypt|unlock|lock(ed|out)|secur|audit|seal|trusted|device|session|stepup|twostep|2fa|totp|gpw|verify|permission|member|readonly|consent|hash|sha256|token|secret|^save[A-Z]|^rbz|^fbx|firestore|^db|^safe|escape/i;
const WORDS = ['RB_I18N_DATA', 'X99_AR', 'X101_TR', 'X110_TR', 'GV_AR', 'GV_AR2'], WORDS_MAY_USE = new Set(['Set', 'Map', 'Array', 'JSON', 'rbI18nMaps', 'rbI18nCache', 'undefined']);

function each(node, f, parent, key) {
  if (!node || typeof node.type !== 'string') return;
  if (f(node, parent, key) === false) return;
  for (const k in node) { if (k === 'type' || k === 'start' || k === 'end') continue; const v = node[k]; if (Array.isArray(v)) { for (const x of v) if (x) each(x, f, node, k); } else if (v && typeof v.type === 'string') each(v, f, node, k); }
}
const isName = (n, p, k) => n.type === 'Identifier' && !(p && ((p.type === 'MemberExpression' && k === 'property' && !p.computed) || (p.type === 'Property' && k === 'key' && !p.computed && !p.shorthand) || (p.type === 'MethodDefinition' && k === 'key')));
function namesIn(node) { const s = new Set(); each(node, (n, p, k) => { if (isName(n, p, k)) s.add(n.name); }); return s; }
// a value that can be made at any time with the same result: text, numbers, lists of them, and functions (not run yet)
function plain(n, own) {
  if (!n) return true;
  switch (n.type) {
    case 'Literal': case 'FunctionExpression': case 'ArrowFunctionExpression': return true;
    case 'TemplateLiteral': return n.expressions.every(x => plain(x, own));
    case 'ArrayExpression': return n.elements.every(x => x && (x.type === 'SpreadElement' ? plain(x.argument, own) : plain(x, own)));
    case 'ObjectExpression': return n.properties.every(p => p.type === 'SpreadElement' ? plain(p.argument, own) : p.kind === 'init' && (!p.computed || plain(p.key, own)) && plain(p.value, own));
    case 'UnaryExpression': return n.operator !== 'delete' && plain(n.argument, own);
    case 'BinaryExpression': return plain(n.left, own) && plain(n.right, own);
    case 'Identifier': return own.has(n.name);
    case 'NewExpression': return n.callee.type === 'Identifier' && /^(Set|Map)$/.test(n.callee.name) && n.arguments.every(x => plain(x, own));
    case 'CallExpression': return n.callee.type === 'MemberExpression' && !n.callee.computed && n.callee.object.name === 'JSON' && n.callee.property.name === 'parse' && n.arguments.every(x => plain(x, own));
  }
  return false;
}

// What the main file starts with. Kept small: it is the first thing that runs.
function runtime(files, names, consts, partsOf) {
  const G = self, D = G.__rbD = G.__rbD || {}, ready = {}, tags = {}, stand = {}, hits = G.__rbHits = [];
  const say = () => { try { toast('This part of the app could not be downloaded. Check your internet connection, or reload the page to get the newest version.'); } catch (e) {} };
  function now(p) { // needed at this very moment and not here yet
    hits.push(p); const x = new XMLHttpRequest(); let ok = false;
    try { x.open('GET', files[p], false); x.send(); ok = x.status === 200 && /javascript/.test(x.getResponseHeader('content-type') || ''); } catch (e) {}
    if (ok) { const s = document.createElement('script'); s.text = x.responseText; document.head.appendChild(s); s.remove(); }
    if (D[p]) keep(p); else { say(); throw new Error('A part of the app could not be downloaded (' + p + ')'); }
  }
  function part(p, n) {
    if (!ready[p]) {
      if (!D[p]) { if (G.__rbWhy) G.__rbWhy.push(n); now(p); }
      const r = ready[p] = D[p]();
      for (const k of (names[p] || '').split(' ')) { if (!k) continue; Object.assign(r[k], stand[k]); if (G[k] === stand[k]) G[k] = r[k]; }
      for (const k of (consts[p] || '').split(' ')) if (k) Object.defineProperty(G, k, { value: r[k], writable: true, configurable: true });
    }
    return ready[p];
  }
  for (const p in names) for (const k of names[p].split(' ')) if (k) G[k] = stand[k] = function () { return part(p, k)[k].apply(this, arguments); };
  for (const p in consts) for (const k of consts[p].split(' ')) if (k) Object.defineProperty(G, k, { get: () => part(p, k)[k], configurable: true });
  G.__rbW = (p, i, o) => { let f; return function () { return (f || (f = part(p, i)[i](o))).apply(this, arguments); }; };
  const keep = p => { try { navigator.serviceWorker.ready.then(r => { if (r.active) r.active.postMessage({ type: 'rb-part', path: files[p] }); }).catch(() => {}); } catch (e) {} }; // saved for use without internet
  // fetch a part in the background; true when it is here
  const want = G.__rbWant = p => D[p] ? Promise.resolve(true) : !files[p] ? Promise.resolve(false) : tags[p] || (tags[p] = new Promise(done => { const s = document.createElement('script'); s.async = true; s.src = files[p];
    s.onload = () => { done(!!D[p]); keep(p); }; s.onerror = () => { delete tags[p]; s.remove(); done(false); }; document.head.appendChild(s); }));
  G.__rbHere = p => !files[p] || !!D[p];
  const tahi = () => { try { return rbLang === 'ta' || rbLang === 'hi'; } catch (e) { return false; } };
  try { if (/^(ta|hi)$/.test(localStorage.getItem('rb_lang') || '')) want('tahi'); } catch (e) {}
  G.__rbPartsOf = c => (partsOf[c] || []).filter(p => files[p]);
  // a company opens once its country's part is here, so its screens never wait
  G.__rbHook = open => async function (c) {
    const need = ['rest', ...G.__rbPartsOf((c && c.country) || 'India')]; try { if (rbCoLangWanted(c)) need.push('words'); } catch (e) {} if (tahi()) need.push('tahi');
    for (let i = need.length; i--;) if (!files[need[i]] || D[need[i]]) need.splice(i, 1);
    if (need.length) {
      const slow = setTimeout(() => { try { toast('Loading your accounts…'); } catch (e) {} }, 600), got = await Promise.all(need.map(want)); clearTimeout(slow);
      if (got.includes(false)) { say(); return false; }
    }
    return open.apply(this, arguments);
  };
  // the countries of a person's own companies, before they open one
  G.__rbAhead = list => { const own = (list || []).filter(c => c && !c.sharedDemo && !(typeof isSharedDemoId === 'function' && isSharedDemoId(c.id))).slice(0, 40); setTimeout(() => new Set(own.flatMap(c => G.__rbPartsOf(c.country || 'India'))).forEach(want), 500); };
  // switching the language: the words first, then the switch
  G.__rbTongue = set => function (l) { const p = l === 'ar' || l === 'ru' ? 'words' : l === 'ta' || l === 'hi' ? 'tahi' : ''; if (!p || D[p] || !files[p]) return set.apply(this, arguments); want(p).then(ok => ok ? set.call(this, l) : say()); };
  // the rest: at once when it is already saved on this device, otherwise when the page has finished loading
  // On a first visit it waits for the first press, key or scroll, or four seconds: reading 1 MB of code would hold up the first page on a phone.
  const later = () => { const E = ['pointerdown', 'keydown', 'scroll', 'touchstart'], go = () => { clearTimeout(t); E.forEach(e => G.removeEventListener(e, go, true)); want('rest'); }, t = setTimeout(go, 4000); E.forEach(e => G.addEventListener(e, go, { capture: true, passive: true })); }; let own = false; try { own = !!navigator.serviceWorker.controller; } catch (e) {}
  if (own) setTimeout(() => want('rest'), 0); else if (document.readyState === 'complete') later(); else G.addEventListener('load', later);
}

function split(code, lists, opts = {}) {
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script' }), text = n => code.slice(n.start, n.end), all = !!opts.trace, later = new Set(all ? [] : lists.rest.split(' ')), stay = new Set(all ? [] : lists.main.split(' '));
  const items = ast.body.map((n, i) => {
    const it = { n, i, kind: '', name: '', part: 'main', refs: namesIn(n) };
    if (n.type === 'FunctionDeclaration') { it.kind = 'f'; it.name = n.id.name; }
    else if (n.type === 'VariableDeclaration' && n.kind === 'const' && n.declarations.length === 1 && n.declarations[0].id.type === 'Identifier') { it.kind = 'c'; it.name = n.declarations[0].id.name; it.init = n.declarations[0].init; }
    else if (n.type === 'ExpressionStatement' && n.expression.type === 'AssignmentExpression' && n.expression.operator === '=' && n.expression.left.type === 'Identifier') {
      const x = n.expression, r = x.right, w = r.type === 'CallExpression' && r.callee.type === 'ArrowFunctionExpression' && r.callee.params.length === 1 && r.callee.params[0].type === 'Identifier' && r.callee.body.type === 'FunctionExpression' && r.arguments.length === 1 && r.arguments[0].type === 'Identifier' && r.arguments[0].name === x.left.name;
      if (w) { it.kind = 'w'; it.name = x.left.name; it.arrow = r.callee; }
    }
    return it;
  });
  const count = {}; for (const it of items) if (it.kind === 'f' || it.kind === 'c') count[it.name] = (count[it.name] || 0) + 1;
  const nth = {}; for (const it of items) if (it.kind === 'w') { nth[it.name] = (nth[it.name] || 0) + 1; it.key = it.name + '~' + nth[it.name]; } else it.key = it.name;
  const cc = s => { if (later.has(s)) return ''; for (const [p, re] of COUNTRY) if (re.test(s)) return p; return ''; };
  // a function that is handed to the browser and later taken back must be the very same one both times
  const same = new Set([...code.matchAll(/removeEventListener\([^,()]+,\s*([\w$]+)/g)].map(m => m[1]));
  const can = it => it.kind && !KEEP.test(it.name) && !stay.has(it.key) && !same.has(it.name) && it.name !== 'enterCompanyApp';

  // 1. functions, and the later versions laid over them
  const partOf = {};
  for (const it of items) if (it.kind === 'f' && count[it.name] === 1 && can(it)) { it.part = cc(it.name) || (all || later.has(it.name) ? 'rest' : 'main'); partOf[it.name] = it.part; }
  // a function only one country's part uses belongs to that part
  const users = new Map(); for (const it of items) for (const r of it.refs) if (r !== it.name) { if (!users.has(r)) users.set(r, []); users.get(r).push(it); }
  const place = () => { for (const it of items) if (it.kind === 'w') { const p = partOf[it.name]; it.part = !can(it) || it.n.end - it.n.start < 260 ? 'main' : p && p !== 'main' ? p : all || later.has(it.key) ? 'rest' : 'main'; } };
  place();
  for (let again = true, k = 0; again && k < 12; k++) { again = false; for (const it of items) if (it.kind === 'f' && it.part === 'rest' && !cc(it.name)) { const u = users.get(it.name) || [], ps = new Set(u.map(x => x.part)); if (ps.size === 1) { const p = [...ps][0]; if (p !== 'rest' && p !== 'main') { it.part = partOf[it.name] = p; again = true; } } } place(); }

  // 2. the Arabic and Russian words, with the lines that add to them
  const W = items.filter(it => WORDS.includes(it.name) && it.kind === 'c'), wordy = items.filter(it => !WORDS.includes(it.name) && !it.kind && WORDS.some(w => it.refs.has(w)));
  const own = new Set(WORDS), tidy = it => { const loc = new Set(); each(it.n, n => { const add = p => each(p, (x, q, k) => { if (isName(x, q, k)) loc.add(x.name); }); if (n.type === 'VariableDeclarator') add(n.id); if (n.params) n.params.forEach(add); if (n.type === 'CatchClause' && n.param) add(n.param); }); return [...it.refs].every(r => loc.has(r) || own.has(r) || WORDS_MAY_USE.has(r)); };
  if (W.length === WORDS.length && W.every(it => plain(it.init, own)) && wordy.every(tidy)) { for (const it of W) it.part = 'words'; for (const it of wordy) { it.part = 'words'; it.kind = 's'; } }

  // the Tamil and Hindi words: one text
  for (const it of items) if ((it.name === 'RB_TR141' || it.name === 'GV_TH' || it.name === 'GV_TH2') && it.kind === 'c' && count[it.name] === 1 && plain(it.init, new Set())) it.part = 'tahi';

  // 3. fixed lists and texts, when nothing outside the part uses them, or when they are listed as not needed for opening
  for (let k = 0; k < 6; k++) for (const it of items) if (it.kind === 'c' && it.part === 'main' && count[it.name] === 1 && can(it)) {
    const u = users.get(it.name) || [], ps = new Set(u.map(x => x.part)), only = ps.size === 1 ? [...ps][0] : '', size = it.n.end - it.n.start, p = all ? (size > 1500 ? 'lists' : '') : only && only !== 'main' && only !== 'words' ? only : size > 1500 && later.has(it.name) ? cc(it.name) || 'rest' : '';
    if (!p) continue; const mine = new Set(items.filter(x => x.kind === 'c' && x.part === p && x.i < it.i).map(x => x.name)); if (plain(it.init, mine)) it.part = p;
  }

  // 4. write the parts
  const parts = {}, names = {}, consts = {}, out = [];
  for (const it of items) {
    const p = it.part, n = it.n; if (p === 'main') { out.push(text(n)); continue; }
    const P = parts[p] = parts[p] || { top: [], fn: [] };
    if (it.kind === 'f') { P.fn.push(`${it.name}:${n.async ? 'async ' : ''}function${n.generator ? '*' : ''}${code.slice(n.id.end, n.end)}`); (names[p] = names[p] || []).push(it.name); }
    else if (it.kind === 'w') { P.fn.push(`"${it.key}":${text(it.arrow)}`); out.push(`${it.name}=__rbW("${p}","${it.key}",${it.name});`); }
    else { P.top.push(text(n)); if (it.kind === 'c') { P.fn.push(it.name); (consts[p] = consts[p] || []).push(it.name); } }
  }
  const files = {}; for (const p in parts) files[p] = `(self.__rbD=self.__rbD||{})[${JSON.stringify(p)}]=function(){${parts[p].top.join('\n')}\nreturn{${parts[p].fn.join(',\n')}}};\n`;
  const join = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.join(' ')]));
  let first = runtime.toString();
  if (all) first = first.replace("if (G[k] === stand[k]) G[k] = r[k];", '').replace(/if \(k\) Object\.defineProperty\(G, k, \{ value: r\[k\], writable: true, configurable: true \}\);/, ';').replace('function part(p, n) {', "function part(p, n) { (G.__rbUsed = G.__rbUsed || new Set()).add(p + ':' + n);");
  const main = where => `(${opts.small ? opts.small(first) : first})(${JSON.stringify(where)},${JSON.stringify(join(names))},${JSON.stringify(join(consts))},${JSON.stringify(PARTS_OF)});\n${out.join('\n')}\nenterCompanyApp=__rbHook(enterCompanyApp);rbSetLang=__rbTongue(rbSetLang);loadCompanies=(o=>async function(){const r=await o.apply(this,arguments);try{__rbAhead(companies)}catch(e){}return r})(loadCompanies);\n`;
  return { main, files, items };
}
module.exports = { split, KEEP, COUNTRY, PARTS_OF };
