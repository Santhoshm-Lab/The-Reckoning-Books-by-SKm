// h172 — a backup keeps the new parts, a company from before this version opens on every new page with the same figures,
// and text that looks like code in a name, a note or a bill is only ever shown as text.
const { kit } = require('./h145-kit'), seed = require('./h172-seed');
const PAGES = ['home', 'draft', 'bank', 'rev', 'coll', 'pay', 'cfo', 'cash', 'bud', 'close', 'auto', 'sim', 'ctl'].map(p => ['ai', p]).concat(['', 'st', 'bat', 'item', 'val', 'buy', 'xf', 'cnt', 'lab', 'fc'].map(p => ['iw', p]), ['', 'ord', 'mo', 'bom', 'mrp', 'plan', 'wip', 'qc', 'jw', 'fig', 'set'].map(p => ['mf', p]));
(async () => {
  const k = await kit(process.argv[2]), { page, errors } = k; let good = 0, bad = 0;
  const say = (ok, m, x) => { if (ok) good++; else { bad++; console.log('  FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } };
  await page.evaluate(() => {
    window.visit = (a, p) => { const u = gvUi(); u.mo = ''; modal = null; if (a === 'ai') gvGo(p); else { screen = 'app'; if (a === 'iw') { u.iw = p; view = 'inventory'; } else { u.mf = p === 'mo' ? 'ord' : p; u.mo = p === 'mo' && mfoS().ords[0] ? mfoS().ords[0].id : ''; view = 'mfg'; } render(); } };
    window.fig = () => { rbDataVersion++; gvMemo.k = ''; return state.ledgers.filter(l => !l.virtual).map(l => [l.id, Math.round(ledgerBalanceAsOf(l.id, '2027-03-31') * 100)]).filter(x => x[1]).sort((a, b) => a[0] < b[0] ? -1 : 1); };
    window.PART = () => JSON.parse(JSON.stringify({ ai: state.aiBook, mfg: state.mfg, xf: iwS().xf, cc: state.cycleCounts, st: state.stockAdjustments }));
    window.openAll = P => P.map(([a, p]) => { try { visit(a, p); const t = (document.querySelector('#mainContent') || document.body).innerText; return /could not be shown|undefined|NaN/i.test(t) || t.length < 40 ? a + '/' + p + ': ' + t.slice(0, 80) : ''; } catch (e) { return a + '/' + p + ': ' + e.message; } }).filter(Boolean);
  });
  // 1. the new parts come back from a backup
  await page.evaluate(async () => { await shop([], []); }); await page.evaluate(seed);
  const one = await page.evaluate(async () => { const a = PART(), f = fig(), file = JSON.parse(JSON.stringify(buildCompanyBackup())); state.aiBook = { sg: [] }; state.mfg = { boms: [] }; state.stockAdjustments = []; rbDataVersion++; gvMemo.k = ''; const lost = mfoS().ords.length; const r = await restoreCompanyBackup(file); return { ok: r.ok, err: r.error, a, b: PART(), f, g: fig(), lost, now: mfoS().ords.length }; });
  say(one.ok && one.lost === 0 && one.now === 3, 'the backup comes back with its production orders', [one.ok, one.err, one.lost, one.now]);
  for (const p of ['ai', 'mfg', 'xf', 'cc', 'st']) say(JSON.stringify(one.a[p]) === JSON.stringify(one.b[p]) && one.a[p] !== undefined, `the part "${p}" is the same after the restore`, [one.a[p], one.b[p]]);
  say(one.f.length > 5 && JSON.stringify(one.f) === JSON.stringify(one.g), 'every ledger has the same balance after the restore', [one.f, one.g]);
  let w = await page.evaluate(P => openAll(P), PAGES); say(!w.length, 'all 34 pages open after the restore', w);
  // 2. a company from before this version
  const two = await page.evaluate(async P => { const file = JSON.parse(JSON.stringify(buildCompanyBackup())); delete file.aiBook; file.mfg = { boms: file.mfg.boms.filter(b => b.id === 'sd_b').map(b => ({ id: b.id, itemId: b.itemId, name: b.name, makes: 1, items: b.items, extras: [], active: true })) }; if (file.finos) { delete file.finos.iw; delete file.finos.mfo; } file.vouchers = file.vouchers.filter(v => /^sd\d+$/.test(v.id)); file.pendingVouchers = []; file.stockAdjustments = []; file.stockTransfers = []; file.cycleCounts = []; const n = file.vouchers.length; const r = await restoreCompanyBackup(file); state.aiBook = undefined; delete state.mfg.ords; rbDataVersion++; gvMemo.k = ''; const f = fig(), v = JSON.stringify(state.vouchers), bad = openAll(P); return { ok: r.ok, err: r.error, n, f, g: fig(), same: v === JSON.stringify(state.vouchers), bad, on: [gvPol(aiToday()).auto, gvB().rules.length] }; }, PAGES);
  say(two.ok && two.n > 10, 'an older backup without the new parts is accepted', [two.ok, two.err, two.n]);
  say(!two.bad.length, 'all 34 pages open for a company from before', two.bad);
  say(two.same && JSON.stringify(two.f) === JSON.stringify(two.g), 'opening the pages changes no entry and no balance');
  say(!two.on[1], 'no rule is switched on by itself', two.on);
  // 3. text that looks like code
  await page.evaluate(async () => { await shop([], []); }); await page.evaluate(seed);
  const X = await page.evaluate(async P => {
    window.HIT = 0; const x = t => `${t}<img src=x onerror="HIT++"><script>HIT++</` + `script>"'\`\${HIT++}`;
    state.ledgers.filter(l => /^sd_/.test(l.id)).forEach(l => { l.name = x(l.name); }); state.items.forEach(i => { i.name = x(i.name); i.unit = x(i.unit); }); state.warehouses.forEach(q => { q.name = x(q.name); }); state.vouchers.forEach(v => { v.narration = x(v.narration); });
    const deep = o => { for (const q in o) { if (typeof o[q] === 'string' && /^(n|name|title|why|note|say|batch|t)$/.test(q) && !/^sd_/.test(o[q])) o[q] = x(o[q]); else if (o[q] && typeof o[q] === 'object') deep(o[q]); } }; deep(state.mfg.boms); deep(mfoS().ords); deep(mfoS().wcs); deep(gvB().sg); deep(gvB().bud); deep(gvB().rules); deep(iwS().xf);
    rbDataVersion++; gvMemo.k = ''; const out = []; let shown = 0; for (const [a, p] of P) { try { visit(a, p); } catch (e) { out.push([a, p, e.message]); } const m = document.querySelector('#mainContent') || document.body; if (/onerror=/.test(m.innerText)) shown++; m.querySelectorAll('img[src="x"],script').forEach(() => out.push([a, p, 'became a tag'])); await wait(20); }
    await wait(300); return { out, hit: HIT, shown }; }, PAGES);
  say(!X.out.length && X.hit === 0, 'no page turns such a text into code', X); say(X.shown > 15, 'the text itself is still shown', X.shown);
  say(!errors.length, 'no error on any page', errors.slice(0, 4));
  await k.browser.close(); console.log(`${good} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
})();
