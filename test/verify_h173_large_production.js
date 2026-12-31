// h173 — a company with very many production orders is stored in many small parts: nothing is missing after opening it
// again, a small change sends little, two people can save at the same time, and small companies are stored as before.
const { open } = require('./harness'), path = require('path');
const FILE = process.env.RB_FILE || process.argv[2] || path.join(__dirname, '..', 'index.html');
let pass = 0, fail = 0; const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } };
(async () => {
  const start = async noZip => {
    const o = await open(FILE, { secure:true, rbz:true, initScript: noZip ? () => { window.__liveMock = true; delete window.CompressionStream; } : () => { window.__liveMock = true; } }), p = o.page;
    await p.evaluate(async () => {
      __fsStore.users = { a1:{ id:'a1', name:'Asha', username:'asha', role:'admin', plan:'paid', planExpiry:'2099-01-01' } }; currentUser = { ...__fsStore.users.a1, isAdmin:true };
      __fsStore.companies = { co:{ id:'co', name:'Demo Trading Co.', ownerId:'a1', country:'India', gstin:'33ABCDE1234F1Z5', state:'Tamil Nadu', fyStart:'2026-04-01', booksFrom:'2026-04-01', ledgers:[{ id:'l_cash', name:'Cash', group:'cash', opening:0 }], items:[], vouchers:[] } };
      window.__in = async () => { await RBZ.flush('companies/co'); await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id==='co')))); modal = null; };
      // every order carries its own numbers and words, so the parts do not become small by repetition
      let s = 7; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, word = n => Array.from({ length:n }, () => 'abcdefghijklmnopqrstuvwxyz '[Math.floor(rnd() * 27)]).join('');
      window.__make = n => { const M = { boms:[{ id:'b1', name:'List' }], runs:[], ords:[], ops:[], acc:{ on:0, led:{ wip:'l_cash' } }, iw:{ hold:[], xf:[] }, empty:[] }; for(let i = 0; i < n; i++){ const id = 'mo_' + i; M.ords.push({ id, no:'MO-' + i, qty:Math.floor(rnd() * 900) + 1, note:word(160), bom:{ items:Array.from({ length:4 }, () => ({ itemId:word(8), q:+(rnd() * 90).toFixed(3) })) }, wh:'', end:null }); for(let j = 0; j < 4; j++) M.ops.push({ id:'op_' + i + '_' + j, oid:id, k:'issue', amt:+(rnd() * 9000).toFixed(2), by:word(12), L:[{ itemId:word(8), q:+(rnd() * 90).toFixed(3), r:+(rnd() * 90).toFixed(4) }] }); } return M; };
      window.__save = async () => { const r = await rbSaveList(['mfg'], 'no'); await RBZ.flush('companies/co'); return r; };
      window.__parts = async () => { const u = b => b.toUint8Array().length, D = (await db.collection('companies').doc('co').collection('rbchunks').get()).docs, ids = new Set((__fsStore.companies.co.zm_mfg || { s:[] }).s); return D.filter(d => ids.has(d.id)).map(d => [d.id, u(d.data().b)]); };
      await __in();
    });
    return o;
  };
  const A = await start(false), p = A.page; let r;
  // ---- small stays as it was
  r = await p.evaluate(async () => { state.mfg = __make(20); await __save(); const c = __fsStore.companies.co; return [!!c.mfg && c.mfg.ords.length, Object.keys(c).filter(k => /^zm_/.test(k))]; });
  ok(r[0]===20 && !r[1].length, 'a small company is stored as before', r);
  r = await p.evaluate(async () => { state.mfg = __make(600); await __save(); const all = []; for(const [id] of await __parts()){ const b = (await db.collection('companies').doc('co').collection('rbchunks').doc(id).get()).data().b.toUint8Array(); all.push(...JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text())); } return [all.length, all.every(x => Array.isArray(x.p) && !x.q)]; });
  ok(r[0] > 3 && r[1], 'a middle-sized company keeps the form that earlier versions can read', r);
  // ---- 10,000 orders with 40,000 steps
  r = await p.evaluate(async () => { state.mfg = __make(10000); window.__want = JSON.stringify(state.mfg); const saved = await __save(), P = await __parts(); await __in(); const got = JSON.stringify(state.mfg), w = JSON.parse(__want), g = JSON.parse(got); return { saved, n:P.length, max:Math.max(...P.map(x => x[1])), main:JSON.stringify(__fsStore.companies.co.zm_mfg).length, plain:'mfg' in __fsStore.companies.co, ords:JSON.stringify(g.ords)===JSON.stringify(w.ords), ops:JSON.stringify(g.ops)===JSON.stringify(w.ops), rest:['boms', 'runs', 'acc', 'empty'].every(k => JSON.stringify(g[k])===JSON.stringify(w[k])), raw:__want.length }; });
  ok(r.saved===true && !r.plain, '10,000 production orders are stored', r); ok(r.max < 700 * 1024 && r.n > 10, 'every part stays far below the limit of the database (1 MB)', r); ok(r.main < 20000, 'the company record itself stays small', r.main);
  ok(r.ords && r.ops && r.rest, 'after opening the company again every order and every step is there, in the same order', r);
  // ---- a small change sends little
  r = await p.evaluate(async () => { const b = new Set((await __parts()).map(x => x[0])); state.mfg.ords[5000].note = 'changed'; state.mfg.ops.push({ id:'op_new', oid:'mo_5000', k:'out', amt:1 }); await __save(); const P = await __parts(); await __in(); return [P.filter(x => !b.has(x[0])).length, P.length, state.mfg.ords[5000].note, state.mfg.ops[state.mfg.ops.length - 1].id, state.mfg.ords.length, state.mfg.ops.length]; });
  ok(r[0] <= 4 && r[2]==='changed' && r[3]==='op_new' && r[4]===10000 && r[5]===40001, 'one changed order sends only the parts it stands in', r);
  // ---- two people at the same time
  r = await p.evaluate(async () => { const S = __fsStore.companies, was = S.co; state.mfg.ords[10].note = 'from the first person'; await __save(); const other = S.co; S.co = was; await __in(); S.co = { ...other, tw:{ ...(other.tw || {}), r:((was.tw || {}).r || 0) + 5, d:'other', n:'Ravi' } }; state.mfg.ords[9000].note = 'from the second person'; await __save(); await __in(); return [state.mfg.ords[10].note, state.mfg.ords[9000].note, state.mfg.ords.length, state.mfg.ops.length]; });
  ok(r[0]==='from the first person' && r[1]==='from the second person' && r[2]===10000 && r[3]===40001, 'two people save at the same time and both changes stay', r);
  // ---- lists one level deeper (transfers), and back to small
  r = await p.evaluate(async () => { const M = __make(5); M.iw.xf = __make(9000).ords; M.iw.hold = [{ id:'h1', q:2 }]; M.boms = []; state.mfg = M; const w = JSON.stringify(M); await __save(); const P = await __parts(); await __in(); const g = state.mfg, x = JSON.parse(w); return [Math.max(...P.map(x => x[1])), JSON.stringify(g.iw.xf)===JSON.stringify(x.iw.xf), JSON.stringify(g.iw.hold)===JSON.stringify(x.iw.hold), g.ords.length]; });
  ok(r[0] < 700 * 1024 && r[1] && r[2] && r[3]===5, 'very many stock transfers are stored in parts too', r);
  r = await p.evaluate(async () => { state.mfg = __make(3); await __save(); await __in(); const c = __fsStore.companies.co; return [state.mfg.ords.length, state.mfg.ops.length, 'zm_mfg' in c, !!c.mfg]; });
  ok(r[0]===3 && r[1]===12 && !r[2] && r[3], 'a company that becomes small again is stored in one place again', r);
  ok(!A.errors.length, 'no page errors', A.errors.slice(0, 3)); await A.browser.close();
  // ---- a browser that cannot compress
  const B = await start(true);
  r = await B.page.evaluate(async () => { state.mfg = __make(3000); const w = JSON.stringify(state.mfg.ops); const s = await __save(), P = await __parts(); await __in(); return [s, typeof CompressionStream, Math.max(...P.map(x => x[1])), JSON.stringify(state.mfg.ops)===w, state.mfg.ords.length]; });
  ok(r[0]===true && r[1]==='undefined' && r[2] < 1024 * 1024 && r[3] && r[4]===3000, 'a browser without compression stores the parts below the limit as well', r);
  ok(!B.errors.length, 'no page errors without compression', B.errors.slice(0, 3)); await B.browser.close();
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
