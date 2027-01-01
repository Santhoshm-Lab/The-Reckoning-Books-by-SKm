// Takes the accounting and storage rules the server uses out of index.html, so that there is one version of them.
//   node server/extract.js          writes server/functions/core.js
//   node server/extract.js --check  fails when core.js is older than index.html
const fs = require('fs'), path = require('path'), acorn = require(path.join(__dirname, '../tools/node_modules/acorn'));
const OUT = path.join(__dirname, 'functions/core.js'), html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
// what the server calls. Everything these use is taken along.
const WANT = ['rbVoucherWrong', 'voucherAmount', 'enPer', 'enShut', 'enWin', 'enNeedN', 'enVNeedN', 'enVSig', 'enMayOk', 'acxNext', 'acxOver', 'acxOccId', 'acxOccMake', 'EN_PST', 'EN_AK', 'lvWhy'];
// parts of the page the server does not have. Each gets a small stand-in.
const STAND_IN = {
  gvBoss: 'const gvBoss = () => ctx.boss;', isReadOnlyMode: 'const isReadOnlyMode = () => false;', gvNow: 'const gvNow = () => new Date(ctx.now).toISOString();', aiToday: 'const aiToday = () => new Date(ctx.now).toISOString().slice(0, 10);',
  gvB: 'const gvB = () => ctx.gv || { sg: [], bat: [] };', hpActive: 'const hpActive = () => false;', enS: 'const enS = () => ctx.en;', ledgerOf: 'const ledgerOf = id => state.ledgers.find(l => l.id===id);', xT: 'const xT = (s, x) => String(s).replace(/\\{(\\w+)\\}/g, (m, k) => (x || {})[k]!==undefined ? x[k] : m);', rbDate: 'const rbDate = d => String(d);', rbMon: 'const rbMon = m => String(m);' };
const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)].filter(m => !/type="(?!text\/javascript)/.test(m[1])).map(m => m[2]).filter(s => s.length > 1000);
const decl = new Map(), patched = new Set();
for (const src of scripts) { const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script' }); for (const n of ast.body) {
  if (n.type === 'FunctionDeclaration') decl.set(n.id.name, { t: src.slice(n.start, n.end), n });
  else if (n.type === 'VariableDeclaration') n.declarations.forEach(d => { if (d.id.type === 'Identifier') decl.set(d.id.name, { t: `${n.kind} ${src.slice(d.start, d.end)};`, n: d }); });
  else if (n.type === 'ExpressionStatement' && n.expression.type === 'AssignmentExpression' && n.expression.left.type === 'Identifier') patched.add(n.expression.left.name); } }
const refs = n => { const out = new Set(), seen = new Set(), walk = x => { if (!x || typeof x !== 'object' || seen.has(x)) return; seen.add(x); if (Array.isArray(x)) return x.forEach(walk); if (x.type === 'Identifier') out.add(x.name); for (const k in x) { if (k === 'property' && x.type === 'MemberExpression' && !x.computed) continue; if (k === 'key' && !x.computed) continue; walk(x[k]); } }; walk(n); return out; };
const take = new Map(), go = name => { if (take.has(name)) return; if (STAND_IN[name]) { take.set(name, STAND_IN[name]); return; } const d = decl.get(name); if (!d || ['state', 'currentCompany', 'currentUser'].includes(name)) return; take.set(name, ''); refs(d.n).forEach(r => { if (r !== name) go(r); }); take.delete(name); take.set(name, d.t); if (patched.has(name)) console.warn('note: changed later in the page:', name); };
WANT.forEach(w => { if (!decl.has(w)) throw new Error('not found in index.html: ' + w); go(w); });
const rbz = decl.get('RBZ').t.replace(/\breturn R;(\s*\}\)\(\);)$/, 'R.core = { cut, rowsOf, mapOf, overMap, hashText, idHash, leaves, utf8, isPieces, isMeta, zable, mapable, MIN_ZIP, INLINE_RAW_MAX, PIECES }; return R;$1'); if (!/R\.core = /.test(rbz)) throw new Error('storage part not found');
const maps = decl.get('BOOK_MAPS').t;
const text = `// Made by server/extract.js from index.html. Do not change it here.\nmodule.exports = function(ctx, state, currentCompany, currentUser){\n${[...take.values()].join('\n')}\nreturn { ${WANT.join(', ')} };\n};\nmodule.exports.storage = function(firebase, db){\n${rbz}\n${maps}\nRBZ.maps = new Set([...BOOK_MAPS, 'invLinks', 'acLinks']);\nreturn RBZ;\n};\n`;
if (process.argv.includes('--check')) { const old = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : ''; if (old !== text) { console.error('server/functions/core.js does not match index.html. Run: node server/extract.js'); process.exit(1); } console.log('core.js matches index.html'); }
else { fs.writeFileSync(OUT, text); console.log(`core.js: ${take.size} parts, ${(text.length / 1024).toFixed(0)} KB`); console.log([...take.keys()].join(' ')); }
