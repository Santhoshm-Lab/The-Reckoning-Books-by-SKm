// h176 — hours of the people, wages in the goods, better stock, figures of production and the accounts of production.
// Every expected figure is worked out by hand in the comment beside it. The day of the test is Wednesday, 23 December 2026.
const { kit } = require('./h145-kit');
(async () => {
  const k = await kit(process.argv[2]), { page, eq } = k;
  await page.evaluate(() => {
    window.D = (m, d) => `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    window.LIST = (id, itemId, makes, parts, x) => ({ id, itemId, name: 'List ' + itemId, makes, items: Object.entries(parts).map(([i, q]) => ({ itemId: i, qty: q })), extras: [], active: true, st: 'ok', v: 1, ...x });
    window.fab = async (items, vouchers, lists, o = {}) => { await shop(items, vouchers, { ...o, co: { ...(o.co || {}), mfg: { boms: lists, runs: [], ...(o.mfg || {}) } } }); };
    window.ORDER = async (bomId, qty, x) => { const o = await mfoMake({ bomId, qty, wh: defaultWarehouseId(), start: D(5, 1), ...x }); if (typeof o === 'string' || !o) return o; await mfoStep(o.id, 'ok'); await mfoStep(o.id, 'rel'); return o.id; };
    window.STEP = async (oid, kind, d, x, opt) => { const r = await mfoPost(oid, { k: kind, d, ...x }, opt); return typeof r === 'string' ? r : r ? 'ok' : r; };
    window.led = n => { const l = state.ledgers.find(x => x.name === n); return l ? r2(ledgerBalanceAsOf(l.id, '2026-12-31')) : null; };
    window.ME = null; window.as = (id, role) => { ME = ME || currentUser; currentUser = id ? { ...ME, id, name: 'Person ' + id, username: id, role } : ME; gvMemo.k = ''; };
    window.txt = r => typeof r === 'string' ? r : r ? 'ok' : r;
    window.SLIP = (id, m, basic, pf) => ({ id, employeeId: 'e1', month: m, date: m + '-28', basic, hra: 0, allowances: 0, bonus: 0, employerPF: pf || 0, employerESI: 0, netPay: basic });
    window.STAFF = [{ id: 'e1', name: 'Worker One', active: true, department: 'Cutting' }, { id: 'e2', name: 'Worker Two', active: true, department: 'Cutting' }];
    window.WAIT = ms => new Promise(r => setTimeout(r, ms));
  });
  const start = x => page.evaluate(async x => { await fab([IT('raw', { itype: 'raw', openingQty: 1000, openingRate: 100 }), IT('fg', { itype: 'fin', rate: 250 })], [], [LIST('b1', 'fg', 1, { raw: 1 })], { co: { employees: STAFF, salaryVouchers: x || [] } }); await pxCatSave('', { n: 'Fitter', rate: 100, ot: 1.5, cnt: 2, hrs: 8, sh: 1, from: D(1, 1) }); window.CAT = pxS().lc[0].id; window.O = await ORDER('b1', 100); window.O2 = await ORDER('b1', 100); }, x);

  console.log('Kinds of work and approved rates');
  await start();
  await eq('a kind of work keeps its rate and overtime', { r: 100, ot: 1.5 }, () => pxRate(pxCat(CAT), D(6, 1)));
  await eq('before its first day there is no rate', null, () => pxRate(pxCat(CAT), '2025-12-31'));
  await eq('a new rate counts from its day only', [100, 120], async () => { await pxCatSave(CAT, { n: 'Fitter', rate: 120, ot: 1.5, cnt: 2, hrs: 8, sh: 1, from: D(7, 1) }); return [pxRate(pxCat(CAT), D(6, 30)).r, pxRate(pxCat(CAT), D(7, 1)).r]; });
  await eq('the same name twice is refused', 'There is one with this name already', () => pxCatSave('', { n: 'fitter', rate: 1, hrs: 8 }));
  await eq('a day has 24 hours', 'A day has 24 hours', () => pxCatSave('', { n: 'Other', rate: 1, hrs: 25 }));

  console.log('A sheet of hours: 8 normal, 2 overtime, 1 preparing, 3 idle at a rate of 100');
  // 8 × 100 + 2 × 150 + 1 × 100 = 1,200 in the goods; 3 idle hours (300) stay in the expenses
  await start();
  await page.evaluate(async () => { window.T1 = await pxTsSave({ d: D(6, 1), L: [{ e: 'e1', cat: CAT, k: 'work', h: 8, o: O }, { e: 'e1', cat: CAT, k: 'over', h: 2, o: O }, { e: 'e2', cat: CAT, k: 'setup', h: 1, o: O2 }, { e: 'e2', cat: CAT, k: 'idle', h: 3 }] }); });
  await eq('a sheet waits and changes no cost', ['wait', 0, 0], () => [pxTsSt(pxS().ts[0]), mfoWip(O), mfoWip(O2)]);
  await eq('approved: 1,100 for the first order, 100 for the second', [true, 'ok', 1100, 100], async () => { const r = !!(await pxTsOk(T1, true)); return [r, pxTsSt(pxS().ts[0]), mfoWip(O), mfoWip(O2)]; });
  await eq('the ledgers have the same 1,200', [1200, -1200], () => [led('Work in Progress'), led('Production Labour Absorbed')]);
  await eq('approving again records nothing more', [false, 1200, 2], async () => { const r = !!(await pxTsOk(T1, true)); return [r, led('Work in Progress'), mfoS().ops.filter(p => p.k === 'labour').length]; });
  await eq('two clicks at the same moment record once', [100, 1], async () => { const id = await pxTsSave({ d: D(6, 2), L: [{ e: 'e1', cat: CAT, k: 'work', h: 1, o: O }] }), was = mfoWip(O); await Promise.all([pxTsOk(id, true), pxTsOk(id, true)]); return [r2(mfoWip(O) - was), mfoS().ops.filter(p => p.ts === id).length]; });
  await eq('the hours by kind', { work: 9, over: 2, setup: 1, rework: 0, idle: 3, other: 0 }, () => pxLab('2026-06', '2026-06').H);
  await eq('idle hours at the approved rate are shown apart', 300, () => pxLab('2026-06', '2026-06').idleV);
  await eq('taking a step back is seen in the sheet', ['back', 100], async () => { const o = mfoS().ops.filter(p => p.ts === T1); for (const p of o) await STEP(p.ord, 'rev', D(6, 1), { of: p.id, note: 'Wrong day' }); return [pxTsSt(pxS().ts.find(t => t.id === T1)), led('Work in Progress')]; });

  console.log('What is refused');
  await start();
  await eq('more than 24 hours of a person', 'Worker One would have more than 24 hours on this day', () => pxTsSave({ d: D(6, 1), L: [{ e: 'e1', cat: CAT, k: 'work', h: 13, o: O }, { e: 'e1', cat: CAT, k: 'idle', h: 12 }] }));
  await eq('more than 24 hours in two sheets', 'Worker One would have more than 24 hours on this day', async () => { await pxTsSave({ d: D(6, 1), L: [{ e: 'e1', cat: CAT, k: 'work', h: 14, o: O }] }); return pxTsSave({ d: D(6, 1), L: [{ e: 'e1', cat: CAT, k: 'work', h: 11, o: O }] }); });
  await eq('hours of work without an order', 'Choose the order', () => pxTsSave({ d: D(6, 1), L: [{ cat: CAT, k: 'work', h: 2 }] }));
  await eq('a day in the future', 'Choose today or an earlier date', () => pxTsSave({ d: '2026-12-24', L: [{ cat: CAT, k: 'idle', h: 2 }] }));
  await eq('no hours', 'Enter the hours', () => pxTsSave({ d: D(6, 1), L: [] }));
  await eq('a rejected sheet needs a reason and costs nothing', [false, true, 'no', 0], async () => { const id = pxS().ts[0].id, a = !!(await pxTsOk(id, false, '')), b = !!(await pxTsOk(id, false, 'Wrong order')); return [a, b, pxTsSt(pxS().ts[0]), mfoWip(O)]; });
  await eq('a failed save leaves nothing behind', [false, 0, 0, 'wait'], async () => { const id = await pxTsSave({ d: D(6, 3), L: [{ cat: CAT, k: 'work', h: 5, o: O }] }); window.__fsDeny = 1; const r = !!(await pxTsOk(id, true)); window.__fsDeny = 0; return [r, mfoWip(O), mfoS().ops.length, pxTsSt(pxS().ts.find(t => t.id === id))]; });
  await eq('trying it again records it once', [500, 1], async () => { const id = pxS().ts.slice(-1)[0].id; await pxTsOk(id, true); return [mfoWip(O), mfoS().ops.length]; });
  await eq('with two people nobody approves the own sheet', ['wait', 'ok'], async () => { await gvPolSave({ maker: 'yes', why: 'Two people' }); const id = await pxTsSave({ d: D(6, 4), L: [{ cat: CAT, k: 'work', h: 1, o: O }] }), S = () => pxTsSt(pxS().ts.find(t => t.id === id)); await pxTsOk(id, true); const a = S(); as('u2', 'admin'); await pxTsOk(id, true); if (S() === 'ap') { as(); for (const w of mfoS().wait.slice()) await mfoWaitOk(w.id, true); } const b = S(); as(); return [a, b]; });

  console.log('Payroll of 50,000: 35,000 in the goods, 15,000 not');
  // pay slips 46,000 + 4,000 of the employer = 50,000; 350 hours × 100 = 35,000 in the goods
  await start([{ id: 's1', employeeId: 'e1', month: '2026-06', date: '2026-06-28', basic: 30000, hra: 5000, allowances: 1000, bonus: 0, employerPF: 3000, employerESI: 0, netPay: 36000 }, { id: 's2', employeeId: 'e2', month: '2026-06', date: '2026-06-28', basic: 10000, hra: 0, allowances: 0, bonus: 0, employerPF: 1000, employerESI: 0, netPay: 10000 }, { id: 's3', employeeId: 'e2', month: '2026-06', date: '2026-06-28', basic: 99999, voided: true }]);
  await page.evaluate(async () => { for (let d = 1; d <= 25; d++) { const id = await pxTsSave({ d: D(6, d), L: [{ e: 'e1', cat: CAT, k: 'work', h: 7, o: O }, { e: 'e2', cat: CAT, k: 'work', h: 7, o: O }] }); await pxTsOk(id, true); } });
  await eq('payroll 50,000 = 35,000 in the goods + 15,000 not given yet', [50000, 35000, 15000], () => { const L = pxLab('2026-06', '2026-06'); return [L.pay, L.abs, L.left]; });
  await eq('the wages are not counted twice: the expenses fall by what the goods take', [35000, -35000], () => [led('Work in Progress'), led('Production Labour Absorbed')]);
  await eq('more than what is left cannot be given away', 'Only ₹15,000.00 of the payroll of this month is not given to anything yet', () => pxLaAdd({ m: '2026-06', amt: 15001, n: 'Office' }));
  await eq('15,000 for the office leaves nothing', [0, 0], async () => { await pxLaAdd({ m: '2026-06', amt: 15000, n: 'Office' }); const v = state.vouchers.length; return [pxLab('2026-06', '2026-06').left, state.vouchers.length - v]; });
  await eq('a person without the right to payroll sees no payroll amount', [null, null, 35000, false], () => { const was = GV_CAN.pay; GV_CAN.pay = () => false; gvMemo.k = ''; gvUi().f.pxa = '2026-06'; const L = pxLab('2026-06', '2026-06'), r = [L.pay, L.left, L.abs, /50,000|15,000/.test(mfAll().lab())]; GV_CAN.pay = was; return r; });
  await eq('and never a salary of one person in the page', false, () => /30,000|36,000|Worker One.*36/.test(mfAll().lab()));

  console.log('Planned hours against used hours');
  // the list plans 0.5 h for a unit: 100 units = 50 h; 40 h used → 125%
  await eq('efficiency 125%', [50, 40, 125], async () => { await fab([IT('raw', { itype: 'raw', openingQty: 1000, openingRate: 100 }), IT('fg', { itype: 'fin', rate: 250 })], [], [LIST('b1', 'fg', 1, { raw: 1 }, { lab: [{ n: 'Fitter', h: 0.5, r: 100 }] })]); await pxCatSave('', { n: 'Fitter', rate: 100, ot: 1, cnt: 2, hrs: 8, sh: 1, from: D(1, 1) }); const O = await ORDER('b1', 100), S = mfoStd ? mfoCost(O).S : null; if (!S || !S.lh) return ['no plan', S]; const id = await pxTsSave({ d: D(6, 1), L: [{ cat: pxS().lc[0].id, k: 'work', h: 20, o: O }, { cat: pxS().lc[0].id, k: 'work', h: 20, o: O }] }); await pxTsOk(id, true); await STEP(O, 'issue', D(6, 1), { L: [{ itemId: 'raw', q: 100 }] }); await STEP(O, 'out', D(6, 2), { q: 100 }); const L = pxLab('2026-06', '2026-06'); return [L.std, L.act, L.eff]; });

  console.log('Order quantity, safety stock, classes: demand of 100 every month, cost 10');
  // 12 months × 100 = 1,200 a year; one order 60; keeping 14.4% of 10 = 1.44 → √(2 × 1,200 × 60 / 1.44) = √100,000 = 316.2 → 317
  await page.evaluate(async () => { const S = []; for (let m = 0; m < 12; m++) { const d = aiAddMonths('2026-12', m - 12) + '-10'; S.push(SELL(d, 'a', 100, 20)); if (m % 2) S.push(SELL(d, 'z', m === 5 ? 60 : 1, 5)); if (m === 11) S.push(SELL(d, 'n', 5, 5)); } await shop([IT('a', { openingQty: 1300, openingRate: 10, lead: 15 }), IT('z', { openingQty: 100, openingRate: 1 }), IT('n', { openingQty: 50, openingRate: 1 }), IT('dead', { openingQty: 7, openingRate: 30 })], S); });
  await eq('no order quantity without the two costs', null, () => pxOpt().find(o => o.i.id === 'a').eoq);
  await eq('order quantity 317', 317, async () => { const K = rbKeep('mfg'); iwS().oc = { s: 60, h: 14.4 }; gvMemo.k = ''; await iwSave(K); return pxOpt().find(o => o.i.id === 'a').eoq; });
  await eq('even demand: average 100, no spread, no safety stock, order again at 50', [100, 0, 0, 50, 'X'], () => { const o = pxOpt().find(o => o.i.id === 'a'); return [o.avg, o.sd, o.safe.q, o.point.q, o.xyz]; });
  await eq('uneven demand is Z', 'Z', () => pxOpt().find(o => o.i.id === 'z').xyz);
  await eq('one month is not enough for X, Y or Z', '', () => pxOpt().find(o => o.i.id === 'n').xyz);
  await eq('goods that were never sold do not move: 7 pieces, 210', ['non', 7, 210], () => { const o = pxOpt().find(o => o.i.id === 'dead'); return [o.over, o.more, o.moreV]; });
  // 100 left, 100/30 a day → 30 days; the delivery needs 15 → no risk; with 40 days → risk
  await eq('it lasts 30 days, delivery in 15: no risk', [30, ''], () => { const o = pxOpt().find(o => o.i.id === 'a'); return [Math.round(o.cover), o.risk]; });
  await eq('delivery in 40 days: runs out about 22 January', '2027-01-22', async () => { iwIt('a').lead = 40; gvMemo.k = ''; const r = pxOpt().find(o => o.i.id === 'a').risk; iwIt('a').lead = 15; gvMemo.k = ''; return r; });
  await eq('a level of the owner goes before the calculated one', [77, 1], () => { iwIt('a').reorderLevel = 77; gvMemo.k = ''; const o = pxOpt().find(o => o.i.id === 'a').point; iwIt('a').reorderLevel = 0; gvMemo.k = ''; return [o.q, o.own]; });

  console.log('Goods for another location');
  // shop B sold 180 in 90 days = 2 a day, needs 14 days = 28, has 0 → 28 from A, which has 500
  await page.evaluate(async () => { const S = []; for (let n = 0; n < 9; n++) { const v = SELL(addDays('2026-12-23', -5 - n * 9), 'a', 20, 20); v.items[0].warehouseId = 'w2'; S.push(v); } await shop([IT('a', { openingQty: 680, openingRate: 10 })], S, { co: { warehouses: [{ id: 'w1', name: 'Main', active: true, isDefault: true }, { id: 'w2', name: 'Shop B', active: true }], stockTransfers: [{ id: 'tr1', itemId: 'a', qty: 180, fromWarehouseId: 'w1', toWarehouseId: 'w2', date: '2026-09-01' }] } }); });
  await eq('28 pieces from the main location to shop B', [['Main', 'Shop B', 28]], () => pxMoves2().map(x => [x.from.name, x.to.name, x.q]));
  await eq('trying it changes nothing and the total stays 500', [[500, 472], [0, 28], 500, 500], () => { const x = pxMoves2()[0], s = pxSim(x, 28); return [s.a, s.b, s.tot, stockValuation(iwIt('a')).closing]; });
  await eq('more than there is is not possible', true, () => pxSim(pxMoves2()[0], 501).bad);
  await eq('looking at the advice makes no transfer', 0, () => iwS().xf.length);
  await eq('the button makes one request, then the advice is gone', [1, 28, 0], async () => { const x = pxMoves2()[0]; await iwXfAsk({ itemId: 'a', q: x.q, from: x.from.id, to: x.to.id, why: 'Test' }); gvMemo.k = ''; return [iwS().xf.length, iwS().xf[0].q, pxMoves2().length]; });

  console.log('Material that was used in another quantity');
  // five orders of 10 units use 10 each, the sixth uses 15: +50%, 5 more × 100 = 500
  await page.evaluate(async () => { await fab([IT('raw', { itype: 'raw', openingQty: 1000, openingRate: 100 }), IT('fg', { itype: 'fin', rate: 250 })], [], [LIST('b1', 'fg', 1, { raw: 1 })]); for (let n = 0; n < 6; n++) { const o = await ORDER('b1', 10); await STEP(o, 'issue', D(6, 1 + n), { L: [{ itemId: 'raw', q: n === 5 ? 15 : 10 }] }); await STEP(o, 'out', D(6, 10 + n), { q: 10 }); window.LAST = o; } });
  await eq('only the sixth order is shown: +50%, not as usual, 500', [[true, 50, 1, true, true, 500]], () => pxUse().map(x => [x.o.id === LAST, x.pc, x.med, x.odd, x.far, x.v]));
  await eq('it is a hint in the stock alerts', 1, () => iwAlerts().filter(x => x.id.startsWith('use:')).length);

  console.log('Overall equipment effectiveness');
  await eq('without standing time there is no figure', [null, 'No standing time of machines is recorded, so the availability is not known'], async () => { await STEP(LAST, 'machine', D(6, 5), { L: [] }); const O = await ORDER('b1', 10); await STEP(O, 'machine', D(6, 5), { L: [{ n: 'Press', kind: 'run', h: 8, r: 10 }] }); window.OE = O; const q = pxOee(D(6, 1), D(6, 30)); return [q.p, q.why]; });
  // run 8 h, stop 2 h → 80%; the list plans 0.4 h × 20 units = 8 h → 100%... 6.4 h for 16 units → 80%; 12 good of 16 → 75%; together 48%
  await eq('80% × 80% × 75% = 48%', [80, 80, 75, 48], async () => { await fab([IT('raw', { itype: 'raw', openingQty: 1000, openingRate: 100 }), IT('fg', { itype: 'fin', rate: 250 })], [], [LIST('b1', 'fg', 1, { raw: 1 }, { mach: [{ wc: '', h: 0.4, s: 0 }] })]); const O = await ORDER('b1', 16), s = mfoOrd(O).std; if (!s || !s.mh) return s; await STEP(O, 'issue', D(6, 1), { L: [{ itemId: 'raw', q: 16 }] }); await STEP(O, 'machine', D(6, 2), { L: [{ n: 'Press', kind: 'run', h: 8, r: 10 }, { n: 'Press', kind: 'down', h: 2, r: 10 }] }); await STEP(O, 'out', D(6, 3), { q: 12, rej: 4 }); window.OE = O; const q = pxOee(D(6, 1), D(6, 30)); return [q.A, q.P, q.Q, q.p].map(x => Math.round(x * 100) / 100); });
  await eq('good units 75%, finished in 2 days, 0 units open', [75, 2, 0], () => { const f = pxFig({ from: D(6, 1), to: '2026-12-23' }); return [f.yl, f.cyc, f.bl]; });

  console.log('Prices, items that ran out');
  // 10 at 10, then 10 at 12: 2 more a piece = 20. The stock of 20 was sold on one day: ran out once
  await page.evaluate(async () => { await shop([IT('a', {})], [BUY(D(6, 1), 'a', 10, 10), BUY(D(6, 5), 'a', 10, 12), SELL(D(6, 10), 'a', 20, 30)]); });
  await eq('20 more paid than before', [20], () => pxPpv(D(4, 1), '2026-12-23').map(x => x.d));
  await eq('the item ran out once', [1], () => pxOut(D(4, 1), '2026-12-23').map(x => x.n));
  await eq('what is not recorded stays empty, never zero', [null, null, null, null], () => { const f = pxFig({ from: D(4, 1), to: '2026-12-23' }); return [f.oee, f.yl, f.pick, f.sp]; });

  console.log('The accounts of production');
  await start();
  await eq('a company that is there already works as before', ['ok', false], async () => { const r = await STEP(O, 'issue', D(6, 1), { L: [{ itemId: 'raw', q: 10 }] }); return [r, pxNew()]; });
  await eq('everything agrees', [], () => pxRecon().filter(r => r.st === 'bad').map(r => r.n));
  await eq('an entry by hand in the ledger is found', ['Labour taken over: ledger and steps'], async () => { const id = await pxTsSave({ d: D(6, 1), L: [{ cat: CAT, k: 'work', h: 2, o: O }] }); await pxTsOk(id, true); const K = rbKeep('vouchers'), a = state.ledgers.find(l => l.name === 'Production Labour Absorbed').id; state.vouchers.push(JV(D(6, 2), a, 'cash', 50)); gvMemo.k = ''; rbDataVersion++; const r = pxRecon().filter(r => r.st === 'bad').map(r => r.n); rbKeepBack(K); rbDataVersion++; gvMemo.k = ''; return r; });
  await eq('two purposes with one ledger are refused', 1, () => { const e = state.ledgers.find(l => l.name === 'Production Labour Absorbed').id; return pxMapBad({ lab: e, mach: e }).length; });
  await eq('a ledger of the wrong kind is refused', 1, () => pxMapBad({ wip: 'cash' }).length);
  await page.evaluate(async () => { await fab([IT('raw', { itype: 'raw', openingQty: 1000, openingRate: 100 }), IT('fg', { itype: 'fin', rate: 250 })], [], [LIST('b1', 'fg', 1, { raw: 1 })], { co: { createdAt: '2027-01-05T00:00:00.000Z' } }); window.O = await ORDER('b1', 10); });
  await eq('a new company cannot record before the accounts are set up', ['Set up the accounts of production first. It takes one minute.', 0], async () => { const r = await STEP(O, 'issue', D(6, 1), { L: [{ itemId: 'raw', q: 10 }] }); await WAIT(80); xpShut(); await WAIT(80); return [r, mfoS().ops.length]; });
  await eq('it must be confirmed', 'Confirm that you have checked the accounts', () => pxSetup({ on: '1' }));
  await eq('then it works', ['ok', 'ok', 1000], async () => [txt(await pxSetup({ on: '1', ack: true, who: 'Accountant' })), await STEP(O, 'issue', D(6, 1), { L: [{ itemId: 'raw', q: 10 }] }), mfoWip(O)]);
  await eq('who confirmed it is kept', ['Accountant', true], () => [mfoS().acc.ack.who, !!mfoS().acc.ack.byN]);
  await eq('a person without the right cannot do it', false, async () => { as('u5', 'user'); const r = await pxSetup({ on: '0' }); as(); return !!r; });

  console.log('Reko');
  await start();
  await eq('late production orders', true, async () => { mfoOrd(O).due = D(12, 1); gvMemo.k = ''; return /production orders? (are|is) late/.test((abAnswer('which production orders are late') || {}).text || ''); });
  await eq('work that stands still', true, () => /no step for more than|No order stands still/.test((abAnswer('which work is stuck in production') || {}).text || ''));
  await eq('unfinished production', true, () => /Unfinished production|No order has unfinished work/.test((abAnswer('unfinished production') || {}).text || ''));
  await eq('where an item is', true, () => /is here/.test((abAnswer('where is item raw stored') || {}).text || ''));

  console.log('The pages');
  for (const [t, v] of [['lab', 'Hours of the people'], ['chk', 'Does production agree with the books'], ['fig', 'Overall equipment effectiveness']]) await eq('production: ' + t, true, ([t, v]) => mfAll()[t]().includes(v), [t, v]);
  await eq('all nine views of better stock', [], () => Object.keys(PX_OV).filter(x => { gvUi().f.pxo = x; gvMemo.k = ''; const h = iwAll().opt(); return !h.includes(xH(PX_OV[x])) || /undefined|NaN|\[object/.test(h); }));
  await eq('a view is kept and used again', ['Mine', 'sup'], async () => { gvUi().f.pxo = 'sup'; const K = rbKeep('aiBook'); enS().views.push({ id: 'v1', pg: 'opt', n: 'Mine', f: { pxo: 'sup' }, by: gvMe().by }); await gvSave(K); gvUi().f.pxo = 'move'; GV_DO.pxVw('v1'); return [enS().views[0].n, gvUi().f.pxo]; });
  await eq('forms open: hours, kinds of work, costs, accounts', [true, true, true, true], async () => { const r = []; for (const f of ['pxTs', 'pxLc', 'pxOc', 'pxSetup']) { GV_DO[f](''); await WAIT(60); r.push(!!document.querySelector('#gvForm')); xpShut(); await WAIT(90); } return r; });
  await eq('no text is undefined', [], () => ['lab', 'chk', 'fig', 'wip', 'plan'].filter(t => /undefined|NaN|\[object/.test(mfAll()[t]())));

  console.log('Many items: the books are read once, not once for every item');
  await eq('4,000 items: vouchers are gone through a few times only, and the stock is the same', [true, true, 4000], async () => {
    const I = [], A = [], V = []; for (let n = 0; n < 4000; n++) { I.push(IT('n' + n, { openingQty: 5, openingRate: 10 })); A.push({ id: 'a' + n, itemId: 'n' + n, date: '2026-06-01', qty: 3, reason: 'x', warehouseId: 'wa' }); } for (let n = 0; n < 300; n++) V.push(SELL('2026-07-01', 'n' + n, 2, 20));
    await shop(I, V, { co: { stockAdjustments: A, warehouses: [{ id: 'wa', name: 'A', active: true, isDefault: true }, { id: 'wb', name: 'B', active: true }] } });
    let reads = 0; state.stockAdjustments = new Proxy(state.stockAdjustments, { get: (t, k, r) => { if (k === Symbol.iterator) reads++; return Reflect.get(t, k, r); } }); gvMemo.k = ''; iwAlerts(); const R = [reads < 200];
    const by = i => stockByWarehouseForItem(iwIt(i)).map(x => x.qty).join(), plain = [by('n0'), by('n399')]; const memo = acxMemo(() => [by('n0'), by('n399')]); return [...R, JSON.stringify(plain) === JSON.stringify(memo) && plain[0] === '6,0' && plain[1] === '8,0', iwStock().length]; });
  await eq('more than 200 orders of one product: only the unusual one is shown', ['big'], async () => {
    const bom = { id: 'b', itemId: 'fin', name: 'b', makes: 1, items: [{ itemId: 'raw', qty: 1 }], extras: [], active: true, st: 'ok', v: 1 }, ords = [], ops = []; for (let n = 0; n < 250; n++) { const id = n === 100 ? 'big' : 'o' + n; ords.push({ id, no: 'MO-' + n, bomId: 'b', bom, itemId: 'fin', qty: 10, wh: 'wa', d: '2026-06-01', start: '2026-06-01', due: '2026-06-09', st: 'done', end: '2026-06-05' }); ops.push({ id: 'i' + n, no: 1, ord: id, d: '2026-06-01', at: '2026-06-01T01', k: 'issue', amt: 100, L: [{ itemId: 'raw', q: n === 100 ? 20 : 10, c: 100 }] }, { id: 'f' + n, no: 2, ord: id, d: '2026-06-05', at: '2026-06-05T01', k: 'out', amt: -100, q: 10, rej: 0, L: [] }); }
    await shop([IT('raw', { openingQty: 9999, openingRate: 10 }), IT('fin', {})], [], { co: { mfg: { boms: [bom], runs: [], ords, ops }, warehouses: [{ id: 'wa', name: 'A', active: true, isDefault: true }] } }); return pxUse().map(x => x.o.id); });
  k.done();
})();
