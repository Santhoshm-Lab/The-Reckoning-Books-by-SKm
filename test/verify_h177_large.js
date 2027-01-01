// h177 — a company with many items, batches, places and documents: lists are shown in parts, every batch has the right quantity,
// and the time does not grow faster than the company. Times are compared with each other, never with a fixed number of seconds.
const { kit } = require('./h145-kit');
(async () => {
  const k = await kit(process.argv[2]), { page, eq } = k;
  await page.evaluate(() => {
    window.BIG = async n => { const I = [], V = [], A = [], bn = [], want = {}; for (let i = 0; i < n; i++) I.push(IT('i' + i, { trackBatches: i % 2 === 0, openingQty: i % 2 ? 3 : 0, openingRate: 10 }));
      for (let v = 0; v < n * 2; v++) { const i = 2 * (v % (n / 2)), b = 'B' + v % 3, out = v % 4 === 3, q = out ? 1 : 5, x = (out ? SELL : BUY)(addDays('2026-04-01', v % 200), 'i' + i, q, 10); x.items[0].batch = b; V.push(x); const key = 'i' + i + '|' + b; want[key] = (want[key] || 0) + (out ? -q : q); }
      for (let a = 0; a < n; a += 4) { A.push({ id: 'a' + a, itemId: 'i' + a, date: '2026-11-01', qty: 2, batch: 'B1', reason: 'x', warehouseId: 'w2' }); want['i' + a + '|B1'] = (want['i' + a + '|B1'] || 0) + 2; }
      for (let b = 0; b < n / 2; b++) bn.push({ id: 'b' + b, i: 'i' + (2 * b + 1), w: 'w1', f: '', t: 'z' + b % 50, n: '', s: '', q: 2, d: '2026-11-02', at: '2026-11-02T01', k: 'put' });
      await shop(I, V, { co: { stockAdjustments: A, warehouses: [{ id: 'w1', name: 'Front', active: true, isDefault: true, bins: Array.from({ length: 50 }, (x, b) => ({ id: 'z' + b, zone: 'Z', rack: 'R' + b, area: 'stor' })) }, { id: 'w2', name: 'Back', active: true }], mfg: { boms: [], runs: [], iw: { bn } } } }); gvMemo.k = ''; window.WANT = want; };
    window.took = f => { let m = 1e9; for (let i = 0; i < 3; i++) { gvMemo.k = ''; const a = performance.now(); acxMemo(f); m = Math.min(m, performance.now() - a); } return m; };
  });
  console.log('1,200 items, 2,400 entries'); await page.evaluate(() => BIG(1200));
  await eq('every batch: the quantity counted separately', [true, []], () => { let n = 0; const bad = []; acxMemo(() => state.items.forEach(i => { if (i.trackBatches) iwBat(i.id).forEach(b => { n++; const w = WANT[i.id + '|' + b.no]; if (Math.abs(b.q - w) > 1e-6) bad.push([i.id, b.no, b.q, w]); }); })); return [n > 500 && n === Object.keys(WANT).length, bad.slice(0, 5)]; });
  await eq('batches together are the stock of the item', [], () => state.items.filter(i => i.trackBatches).filter(i => Math.abs(iwBat(i.id).reduce((s, b) => s + b.q, 0) - stockValuation(i).closing) > 1e-6).map(i => i.id).slice(0, 5));
  await eq('a new entry changes the batch at once', 7, async () => { const q = iwBat('i0').find(b => b.no === 'B0').q, x = BUY('2026-12-01', 'i0', 7, 10); x.items[0].batch = 'B0'; state.vouchers.push(x); await saveVouchers(); return iwBat('i0').find(b => b.no === 'B0').q - q; });
  await eq('the old lists by location and by batch show 50 rows and the number of the others', [true, true, true, true], () => { view = 'inventory'; gvUi().iw = ''; render(); const a = document.getElementById('whStockMoreBtn'), b = document.getElementById('batchMoreBtn'), R = e => e.parentElement.parentElement.querySelectorAll('tr').length - 1, n = [R(a), R(b)]; return [n[0] === 50, n[1] === 50, /1150/.test(a.textContent.replace(/\D/g, '')), +b.textContent.replace(/\D/g, '') === batchRegister().length - 50]; });
  await eq('Show more adds 50 to one list only', [100, 50], () => { const R = id => document.getElementById(id).parentElement.parentElement.querySelectorAll('tr').length - 1; document.getElementById('whStockMoreBtn').click(); return [R('whStockMoreBtn'), R('batchMoreBtn')]; });
  await eq('to put away: each row has its place, and the same one when it is asked again', [true, true], () => { iwAll(); const U = wbUnput('w1'), a = U.slice(0, 30).map(x => x.to && x.to.b.id), b = U.slice(0, 30).map(x => x.to && x.to.b.id); return [U.length > 100 && a.every(Boolean), a.join() === b.join()]; });
  await eq('a document that was linked by hand finds its entry; one without a link has none', ['yes', 'v', 'no', null], () => { const v = state.vouchers[3]; const a = edxBook({ root: 'r1', lnk: v.id }), b = edxBook({ root: 'r2' }); return [a.st, a.v === v ? 'v' : '', b.st, b.v]; });
  const T = () => page.evaluate(() => { iwAll(); return { alerts: took(() => iwAlerts().length), places: took(() => IW_V.pl()), list: took(() => iwStock().forEach(i => iwState(i, ''))) }; });
  const a = await T(); console.log('4,800 items, 9,600 entries'); await page.evaluate(() => BIG(4800)); const b = await T();
  // four times the company: four times the time is right, sixteen times would be a search inside a search
  for (const n of Object.keys(a)) await eq(`${n}: the time grows with the company, not faster`, true, ([x, y]) => y < 60 || y / Math.max(x, 4) < 11 || [x, y], [a[n], b[n]]);
  await k.done();
})().catch(e => { console.log('CRASH', e.stack || e); process.exit(1); });
