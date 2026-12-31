// h172 — production orders: material lists with versions, material, labour, overhead, finished goods, work in progress,
// losses, by-products, rework, planning and job work. Every expected figure is worked out by hand in the comment beside it.
const { kit } = require('./h145-kit');
(async () => {
  const k = await kit(process.argv[2]), { page, eq } = k;
  await page.evaluate(() => {
    window.D = (m, d) => `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    // a company with these items, purchases and one approved list
    window.fab = async (items, vouchers, lists, o = {}) => { await shop(items, vouchers, { ...o, co: { ...(o.co || {}), mfg: { boms: lists, runs: [], ...(o.mfg || {}) } } }); };
    window.LIST = (id, itemId, makes, parts, x) => ({ id, itemId, name: 'List ' + itemId, makes, items: Object.entries(parts).map(([i, q]) => ({ itemId: i, qty: q })), extras: [], active: true, st: 'ok', v: 1, ...x });
    window.ORDER = async (bomId, qty, x) => { const o = await mfoMake({ bomId, qty, wh: defaultWarehouseId(), start: D(5, 1), ...x }); if (typeof o === 'string' || !o) return o; await mfoStep(o.id, 'ok'); await mfoStep(o.id, 'rel'); return o.id; };
    window.STEP = async (oid, kind, d, x, opt) => { const r = await mfoPost(oid, { k: kind, d, ...x }, opt); return typeof r === 'string' ? r : r ? 'ok' : r; };
    window.led = n => { const l = state.ledgers.find(x => x.name === n); return l ? r2(ledgerBalanceAsOf(l.id, '2026-12-31')) : null; };
    window.val = id => { const s = stockValuation(state.items.find(i => i.id === id)); return [s.closing, r2(s.value)]; };
    window.bal = () => { let t = 0; state.vouchers.forEach(v => (v.entries || []).forEach(e => { t += Math.round((e.dr || 0) * 100) - Math.round((e.cr || 0) * 100); })); return t; };
  });

  console.log('One order, all costs: 10,000 material + 3,000 labour + 2,000 overhead');
  await page.evaluate(async () => { await fab([IT('raw', { itype: 'raw' }), IT('fg', { itype: 'fin', rate: 250 })], [BUY(D(4, 10), 'raw', 100, 100), PAY(D(5, 20), 'l_rent', 'l_bank', 5000)], [LIST('b1', 'fg', 100, { raw: 100 })]); window.O = await ORDER('b1', 100); });
  await eq('the order is released and keeps its own copy of the list', ['rel', 100, 'MO-0001'], () => { const o = mfoOrd(O); return [o.st, o.bom.items[0].qty, o.no]; });
  await eq('100 units of material are reserved, none are free', [100, 100, 0], () => { const s = iwState(state.items[0]); return [s.phys, s.res, s.avail]; });
  await eq('material is used', 'ok', () => STEP(O, 'issue', D(5, 5), { L: [{ itemId: 'raw', q: 100 }] }));
  await eq('work in progress is 10,000 and nothing is left on the shelf', [10000, [0, 0], 10000], () => [mfoWip(O), val('raw'), led('Work in Progress')]);
  await eq('3,000 labour: 30 hours at 100', 'ok', () => STEP(O, 'labour', D(5, 6), { L: [{ kind: 'work', h: 30, r: 100 }] }));
  await eq('2,000 overhead: 100 units at 20', 'ok', () => STEP(O, 'ovh', D(5, 7), { b: 'units', q: 100, r: 20 }));
  await eq('overhead is not added a second time for the same units', 'There is nothing new to add overhead to', () => STEP(O, 'ovh', D(5, 7), { b: 'units', r: 20 }));
  await eq('15,000 are in progress', 15000, () => mfoWip(O));
  await eq('100 units are finished', 'ok', () => STEP(O, 'out', D(5, 8), { q: 100 }));
  await eq('they cost 15,000, 150 each, and nothing is in progress', [[100, 15000], 0, 0, 15000, 'done'], () => [val('fg'), mfoWip(O), led('Work in Progress'), led('Finished Goods'), mfoOrd(O).st]);
  await eq('one unit costs 150', 150, () => mfoCost(O).unit);
  await eq('wages are not counted twice: 3,000 leave the expenses', [-3000, -2000], () => [led('Production Labour Absorbed'), led('Production Overhead Absorbed')]);
  await eq('every entry is balanced', 0, () => bal());
  // Purchases 10,000 + rent 5,000 − stock 15,000 = 0, because 5,000 went into the goods
  await eq('the profit is 0: all costs are in the finished goods', [0, 15000, 0], () => four().slice(0, 3));
  await eq('a second completion is refused', 'This order is completed', () => STEP(O, 'out', D(5, 8), { q: 100 }));
  await eq('the same step number is never carried out twice', ['This step is recorded already', 100], async () => { const p = mfoOps(O).find(x => x.k === 'out'); return [await mfoPost(O, { id: p.id, k: 'out', d: D(5, 8), q: 100 }), val('fg')[0]]; });
  await eq('two clicks at the same moment record one step', [1, 60], async () => { const o = await (async () => { state.stockAdjustments.push({ id: 'a_more', itemId: 'raw', date: D(5, 9), qty: 60, rate: 100, reason: 'x' }); rbDataVersion++; return ORDER('b1', 60); })(); const op = { id: 'op_same', k: 'issue', d: D(5, 10), L: [{ itemId: 'raw', q: 60 }] }; await Promise.all([mfoPost(o, op), mfoPost(o, op)]); window.O2 = o; return [mfoOps(o).length, mfoUsed(o, 'raw')]; });

  console.log('Sales of own products');
  await page.evaluate(async () => { await fab([IT('raw', { itype: 'raw' }), IT('fg', { itype: 'fin', openingQty: 100, openingRate: 150 })], [SELL(D(6, 1), 'fg', 40, 250)], [LIST('b1', 'fg', 1, { raw: 1 })]); });
  await eq('100 at 150, 40 sold for 250: cost 6,000, profit 4,000, stock 9,000', [6000, 4000, [60, 9000]], () => { const c = mfoCogsRows(D(4, 1), D(12, 31))[0].c, r = 40 * 250; return [c, r - c, val('fg')]; });
  await eq('profit in the statements is 4,000 too', [4000, 9000, 0], () => four().slice(0, 3));
  await eq('cost of the sale as an entry: profit and stock stay the same', [1, 4000, 9000, 0, 6000], async () => { const n = await mfoCogs([state.vouchers[0].id]), f = four(); return [n, f[0], f[1], f[2], led('Cost of Goods Sold')]; });
  await eq('it is never recorded twice', 'Nothing to record', () => mfoCogs([state.vouchers[0].id]));

  console.log('Partly finished: 60 of 100 units');
  await page.evaluate(async () => { await fab([IT('raw', { itype: 'raw' }), IT('fg', { itype: 'fin' })], [BUY(D(4, 10), 'raw', 100, 100)], [LIST('b1', 'fg', 1, { raw: 1 })]); window.O = await ORDER('b1', 100); await STEP(O, 'issue', D(5, 5), { L: [{ itemId: 'raw', q: 100 }] }); await STEP(O, 'labour', D(5, 6), { L: [{ h: 50, r: 100 }] }); });
  await eq('60 units take 9,000 and 6,000 stay in progress', ['ok', [60, 9000], 6000, 'part'], async () => [await STEP(O, 'out', D(5, 8), { q: 60 }), val('fg'), mfoWip(O), mfoOrd(O).st]);
  await eq('the Balance Sheet shows 9,000 + 6,000 once', [15000, 0], () => { const f = four(); return [f[1], f[2]]; });
  await eq('41 more are refused, 40 are open', 'Only 40 are still open on this order', () => STEP(O, 'out', D(5, 9), { q: 41 }));
  await eq('the last 40 take the rest', ['ok', [100, 15000], 0], async () => [await STEP(O, 'out', D(5, 9), { q: 40 }), val('fg'), mfoWip(O)]);
  await eq('work in progress by order: 10,000 + 5,000 in, 15,000 out', [[0, 10000, 5000, -15000, 0], 0], () => { const R = mfoWipRec(D(4, 1), D(12, 31)); return [['open', 'mat', 'lab', 'out', 'close'].map(x => R.T(x)), R.gap]; });
  await eq('from 7 May: 15,000 at the start, 15,000 out', [15000, 0, -15000, 0], () => { const R = mfoWipRec(D(5, 7), D(12, 31), 'item'); return ['open', 'mat', 'out', 'close'].map(x => R.T(x)); });

  console.log('Taking a step back');
  await page.evaluate(async () => { await fab([IT('raw', { itype: 'raw' }), IT('fg', { itype: 'fin' })], [BUY(D(4, 10), 'raw', 50, 10), BUY(D(4, 11), 'raw', 50, 20)], [LIST('b1', 'fg', 1, { raw: 1 })]); state.items[0].costingMethod = 'fifo'; window.O = await ORDER('b1', 60); await STEP(O, 'issue', D(5, 5), { L: [{ itemId: 'raw', q: 60 }] }); await STEP(O, 'out', D(5, 6), { q: 60 }); });
  // first in, first out: 50 × 10 + 10 × 20 = 700
  await eq('60 units of the first layers cost 700', [700, [40, 800], [60, 700]], () => [mfoOps(O)[0].amt, val('raw'), val('fg')]);
  await eq('the material cannot go back while its cost is in the finished goods', 'Its cost left the order with the finished goods. Take that step back first.', () => STEP(O, 'rev', D(5, 7), { of: mfoOps(O)[0].id, note: 'wrong' }));
  await eq('a reason is needed', 'Say why', () => STEP(O, 'rev', D(5, 7), { of: mfoOps(O)[1].id }));
  await eq('the finished goods go back', ['ok', [0, 0], 700], async () => [await STEP(O, 'rev', D(5, 7), { of: mfoOps(O)[1].id, note: 'wrong count' }), val('fg'), mfoWip(O)]);
  await eq('then the material: the stock is worth 1,500 again', ['ok', [100, 1500], 0, 0], async () => [await STEP(O, 'rev', D(5, 7), { of: mfoOps(O)[0].id, note: 'wrong count' }), val('raw'), mfoWip(O), led('Work in Progress')]);
  await eq('a step goes back only once', 'This step was taken back already', () => STEP(O, 'rev', D(5, 7), { of: mfoOps(O)[0].id, note: 'again' }));
  await eq('the opposite entry names the first one', true, () => { const p = mfoOps(O), r = state.vouchers.find(v => v.id === p[2].vid); return r.revOf === p[1].vid && bal() === 0; });
  await eq('the entries of an order cannot be changed outside it', true, () => /production order/.test(vxFiledLock(state.vouchers.find(v => v.mfo))));

  console.log('Locked periods, stock that is not there, stopped attempts');
  await page.evaluate(async () => { await fab([IT('raw', { itype: 'raw' }), IT('fg', { itype: 'fin' })], [BUY(D(4, 10), 'raw', 10, 100)], [LIST('b1', 'fg', 1, { raw: 1 })], { co: { lockDate: '2026-05-31' } }); currentCompany.lockDate = '2026-05-31'; window.O = await ORDER('b1', 10); });
  await eq('nothing is posted in a locked period, and the attempt is noted', ['In a locked period', 1, 0, 'stopped'], async () => { const n = state.vouchers.length, r = await STEP(O, 'issue', D(5, 5), { L: [{ itemId: 'raw', q: 10 }] }), l = gvB().log[gvB().log.length - 1]; return [r, state.vouchers.length - n + 1, mfoOps(O).length, l.dec]; });
  await eq('more than there is cannot be used', 'Only 10 Nos of Item raw can be used', () => STEP(O, 'issue', D(6, 5), { L: [{ itemId: 'raw', q: 11 }] }));
  await eq('nothing changed after the refusal', [[10, 1000], 0], () => [val('raw'), state.stockAdjustments.length]);
  await eq('when the write fails, neither goods nor entries stay', [false, [10, 1000], 0, 1, 'rel'], async () => { __fsDeny = true; let r; try { r = await STEP(O, 'issue', D(6, 5), { L: [{ itemId: 'raw', q: 10 }] }); } finally { __fsDeny = false; } return [r, val('raw'), mfoOps(O).length, state.vouchers.length, mfoOrd(O).st]; });
  await eq('two orders for the same goods: the one released first gets them, never both', [['ok', 'Only 0 Nos of Item raw can be used'], [0, 0]], async () => { const b = await ORDER('b1', 10); const r = await Promise.all([STEP(b, 'issue', D(6, 5), { L: [{ itemId: 'raw', q: 10 }] }), STEP(O, 'issue', D(6, 5), { L: [{ itemId: 'raw', q: 10 }] })]); return [r.reverse(), val('raw')]; });

  console.log('Rejects, by-products, second products and scrap');
  await page.evaluate(async () => { window.W = async (x, l) => { await fab([IT('raw', { itype: 'raw' }), IT('fg', { itype: 'fin' }), IT('by', { itype: 'by' }), IT('sc', { itype: 'scrap' })], [BUY(D(4, 10), 'raw', 100, 100)], [LIST('b1', 'fg', 100, { raw: 100 }, l)]); window.O = await ORDER('b1', 100); await STEP(O, 'issue', D(5, 5), { L: [{ itemId: 'raw', q: 100 }] }); return STEP(O, 'out', D(5, 8), x); }; });
  // 5 usual rejects of 100: 10,000 / 95 good units
  await eq('5 usual rejects: the 95 good units carry the 10,000', ['ok', [95, 10000], null], async () => [await W({ q: 95, rej: 5 }, { rejOk: 5 }), val('fg'), led('Abnormal Production Loss')]);
  // 10 rejects, 5 usual: 5 are too many. 10,000 × 5 / (90 + 5) = 526.32 is a loss
  await eq('5 more than usual: 526.32 go into the loss', ['ok', [90, 9473.68], 526.32], async () => [await W({ q: 90, rej: 10 }, { rejOk: 5 }), val('fg'), led('Abnormal Production Loss')]);
  await eq('a by-product of 20 × 15 takes 300', ['ok', [100, 9700], [20, 300]], async () => [await W({ q: 100, sd: [{ itemId: 'by', k: 'by', q: 20, v: 15 }] }), val('fg'), val('by')]);
  await eq('a second product with 25% of the cost', ['ok', [100, 7500], [50, 2500]], async () => [await W({ q: 100, sd: [{ itemId: 'by', k: 'co', q: 50, v: 25 }] }), val('fg'), val('by')]);
  await eq('a by-product worth more than everything is refused', 'The by-products are worth more than the whole cost', () => W({ q: 100, sd: [{ itemId: 'by', k: 'by', q: 200, v: 100 }] }));
  await eq('scrap worth 400 lowers the cost', ['ok', 9600, [8, 400]], async () => [await STEP(O, 'scrap', D(5, 9), { itemId: 'sc', q: 8, val: 400 }), mfoWip(O), val('sc')]);
  await eq('a loss of 600 goes to the profit and loss', ['ok', 9000, 600], async () => [await STEP(O, 'loss', D(5, 9), { amt: 600, note: 'fire' }), mfoWip(O), led('Abnormal Production Loss')]);
  await eq('10 units come back at their cost', ['ok', 'ok', 900, [90, 8100]], async () => [await STEP(O, 'out', D(5, 10), { q: 100 }), await STEP(O, 'rework', D(5, 11), { q: 10 }), mfoWip(O), val('fg')]);
  await eq('and are finished again with 100 more labour', ['ok', 'ok', [100, 9100], 0], async () => [await STEP(O, 'labour', D(5, 12), { L: [{ h: 1, r: 100 }] }), await STEP(O, 'out', D(5, 12), { q: 10 }), val('fg'), mfoWip(O)]);
  await eq('closing with nothing in progress', ['ok', 'closed'], async () => [await STEP(O, 'close', D(5, 13), {}), mfoOrd(O).st]);
  await eq('all entries are balanced', 0, () => bal());

  console.log('Standard cost and where a difference comes from');
  await page.evaluate(async () => { await fab([IT('raw', { itype: 'raw' }), IT('fg', { itype: 'fin', costingMethod: 'std', stdCosts: [{ from: '2026-01-01', c: 130 }] })], [BUY(D(4, 10), 'raw', 300, 50)], [LIST('b1', 'fg', 1, { raw: 2 }, { lab: [{ n: 'Assembly', h: 0.5, r: 60 }] })]); window.O = await ORDER('b1', 100); state.vouchers.push(BUY(D(5, 2), 'raw', 300, 70)); rbDataVersion++; await STEP(O, 'issue', D(5, 5), { L: [{ itemId: 'raw', q: 210 }] }); await STEP(O, 'labour', D(5, 6), { L: [{ h: 55, r: 64 }] }); await STEP(O, 'out', D(5, 8), { q: 100 }); });
  // average (15,000 + 21,000) / 600 = 60; 210 × 60 = 12,600; labour 55 × 64 = 3,520; all 16,120; at standard 130 → 13,000; difference 3,120
  await eq('goods come in at 130, the rest is a difference', [[100, 13000], 3120, 0], () => [val('fg'), led('Production Cost Variance'), mfoWip(O)]);
  // quantity (210 − 200) × 50 = 500; price 12,600 − 210 × 50 = 2,100; hours (55 − 50) × 60 = 300; rate 3,520 − 55 × 60 = 220
  await eq('quantity 500, price 2,100, hours 300, rate 220', [500, 2100, 300, 220], () => mfoCost(O).V.slice(0, 4).map(v => v[1]));
  // standard 100 × (2 × 50 + 30) = 13,000
  await eq('together 3,120: real 16,120 − standard 13,000', [16120, 13000, 3120], () => { const c = mfoCost(O); return [c.tot, c.std.tot, c.vt]; });
  await eq('labour efficiency 50 / 55', 90.9, () => Math.round(mfoCost(O).eff * 10) / 10);

  console.log('Lists with several levels');
  await page.evaluate(async () => { await fab(['table', 'top', 'leg', 'screw', 'wood'].map(i => IT(i, { itype: ['screw', 'wood'].includes(i) ? 'raw' : 'semi', openingQty: ['screw', 'wood'].includes(i) ? 1000 : 0, openingRate: i === 'screw' ? 2 : i === 'wood' ? 10 : 0 })), [], [LIST('b1', 'table', 1, { leg: 2, top: 1 }), LIST('b2', 'leg', 1, { screw: 3 }), LIST('b3', 'top', 1, { wood: 5 })]); });
  await eq('10 tables: 20 legs, 60 screws, 50 wood', [20, 60, 50], () => { const t = mfbTree('table', 10), F = mfbFlat(t); return [t.kids[0].q, F.get('screw'), F.get('wood')]; });
  // 60 × 2 + 50 × 10 = 620, each cost once
  await eq('they cost 620, the parts are not counted twice', 620, () => mfbTree('table', 10).cost);
  await eq('waste of 10% and a yield of 80%: 3 × 1.1 / 0.8', 4.125, () => { mfbOf('b2').items[0].w = 10; mfbOf('b2').yld = 80; const q = mfbTree('leg', 1).kids[0].q; mfbOf('b2').items[0].w = 0; mfbOf('b2').yld = 100; return q; });
  await eq('a product that would be made from itself is refused', 'Item screw would be made from itself. Remove it from the materials.', () => mfbSave('', { itemId: 'screw', name: 'loop', makes: 1, items: [{ itemId: 'table', uq: 1, u: 'Nos' }] }));

  console.log('Versions of a list');
  await eq('a change of an approved list is a new version, a draft', [2, 'draft', 3], async () => { const r = await mfbSave('b2', { itemId: 'leg', name: 'List leg', makes: 1, items: [{ itemId: 'screw', uq: 4, u: 'Nos' }], why: 'stronger' }); window.N = r.id; return [r.v, r.st, mfgBomOf('leg').items[0].qty]; });
  await eq('a running order keeps its version after the new one is approved', [3, 4, 'old'], async () => { window.O = await ORDER('b2', 5); await mfbStep(N, 'ok'); return [mfoOrd(O).bom.items[0].qty, mfgBomOf('leg').items[0].qty, mfbOf('b2').st]; });
  await eq('an order with a list that is not approved is refused', 'This material list is not approved yet', async () => { const r = await mfbSave(N, { itemId: 'leg', name: 'List leg', makes: 1, items: [{ itemId: 'screw', uq: 5, u: 'Nos' }] }); return mfoMake({ bomId: r.id, qty: 1, wh: defaultWarehouseId() }); });

  console.log('What to buy and make');
  await page.evaluate(async () => { await fab([IT('mat', { itype: 'raw', openingQty: 30, openingRate: 5, safety: 10, lead: 7 }), IT('fg', { itype: 'fin' })], [], [LIST('b1', 'fg', 1, { mat: 1 })], { co: { salesOrders: [{ id: 's1', docType: 'salesOrder', no: 1, date: D(12, 1), partyLedgerId: 'l_cust', items: [{ itemId: 'fg', name: 'Item fg', qty: 100, rate: 9 }], status: 'open', neededBy: '2027-01-20' }], purchaseOrders: [{ id: 'p1', docType: 'purchaseOrder', no: 1, date: D(12, 1), partyLedgerId: 'l_supp', items: [{ itemId: 'mat', name: 'Item mat', qty: 20, rate: 5 }], status: 'open', neededBy: '2027-01-05' }] } }); });
  // needed 100 + safety 10 − stock 30 − coming 20 = 60
  await eq('100 needed, 30 in stock, 20 coming, 10 safety: 60 short', [100, 30, 20, 10, 60, 60], () => { const m = mfoMrp({ days: 60 }).find(x => x.id === 'mat'); return [m.gross, m.have, m.sched, m.safe, m.net, m.q]; });
  await eq('the product itself: make 100', [100, true], () => { const m = mfoMrp({ days: 60 }).find(x => x.id === 'fg'); return [m.q, m.make]; });
  await eq('an order for the product does not count twice', [100, 60, 0], async () => { const o = await mfoMake({ bomId: 'b1', qty: 100, wh: defaultWarehouseId(), start: '2026-12-23', due: '2027-01-15' }); await mfoStep(o.id, 'ok'); const L = mfoMrp({ days: 60 }), m = L.find(x => x.id === 'mat'), f = L.find(x => x.id === 'fg'); window.O = o.id; return [m.gross, m.net, f ? f.q : 0]; });
  await eq('smallest order 50 and steps of 25: 75', 75, () => { Object.assign(state.items[0], { moq: 50, mult: 25 }); rbDataVersion++; return mfoMrp({ days: 60 }).find(x => x.id === 'mat').q; });
  await eq('order by = the day it is missing − 7 days', true, () => { const m = mfoMrp({ days: 60 }).find(x => x.id === 'mat'); return m.order === addDays(m.short, -7); });
  await eq('a requisition for 75 waits for approval', ['REQ', 75, 'submitted'], async () => { const r = await iwReq([{ itemId: 'mat', q: 75, rate: 5, sup: 'l_supp' }]), q = state.spendControl.requisitions[0]; return [String(r).slice(0, 3), q.items[0].qty, q.status]; });

  console.log('Planning with hours');
  await page.evaluate(async () => { await fab([IT('raw', { openingQty: 1000, openingRate: 1 }), IT('fg', { itype: 'fin' })], [], [LIST('b1', 'fg', 1, { raw: 1 }, { mach: [{ wc: 'w1', s: 0, h: 1 }] })], { mfg: { wcs: [{ id: 'w1', n: 'Press', n1: 1, hrs: 8, sh: 1, rate: 10, down: [{ from: '2026-12-25', to: '2026-12-25', h: 0 }] }], cal: { off: [0], hol: [] } } }); const a = await mfoMake({ bomId: 'b1', qty: 16, wh: defaultWarehouseId(), start: '2026-12-23', due: '2026-12-31', pri: 3 }), b = await mfoMake({ bomId: 'b1', qty: 8, wh: defaultWarehouseId(), start: '2026-12-23', due: '2026-12-23', pri: 1 }); await mfoStep(a.id, 'plan'); await mfoStep(b.id, 'plan'); });
  // Wed 23: the urgent order. Thu 24: 8 h, Fri 25 is closed for repair, Sat 26: 8 h
  await eq('the urgent order first, then two days around the repair day', [['2026-12-23', '2026-12-23'], ['2026-12-24', '2026-12-26']], () => { const P = mfoPlan().R; return P.map(r => [r.from, r.end]); });
  await eq('an order that comes too late is marked', [false, true], async () => { const o = mfoS().ords[0]; o.due = '2026-12-25'; rbDataVersion++; gvMemo.k = ''; return mfoPlan().R.map(r => r.late); });

  console.log('Quality');
  await page.evaluate(async () => { await fab([IT('raw', { openingQty: 100, openingRate: 10 }), IT('fg', { itype: 'fin' })], [], [LIST('b1', 'fg', 1, { raw: 1 })], { mfg: { iw: { qp: [{ id: 'q1', itemId: 'fg', k: 'out', s: 10, R: [{ n: 'Weight', min: '9', max: '11' }] }] } } }); window.O = await ORDER('b1', 50); await STEP(O, 'issue', D(5, 5), { L: [{ itemId: 'raw', q: 50 }] }); await STEP(O, 'out', D(5, 8), { q: 50 }); });
  await eq('finished goods wait: in stock but not available', [50, 0, 50, 'qc'], () => { const s = iwState(state.items[1]); return [s.phys, s.avail, s.qual, mfoOrd(O).st]; });
  await eq('all pieces must be accounted for', 'Accepted and rejected must be 50 together', () => mfqDone(mfoS().qc[0].id, { acc: 40, rej: 5, why: 'x' }));
  await eq('45 accepted, 5 rejected and blocked', [true, 45, 5, 0, 'done'], async () => { const r = await mfqDone(mfoS().qc[0].id, { acc: 45, rej: 5, why: 'too light', R: [{ n: 'Weight', min: '9', max: '11', v: '8' }] }), s = iwState(state.items[1]); return [r, s.avail, s.block, s.qual, mfoOrd(O).st]; });
  await eq('a value outside the limits is seen', [false, true], () => [mfqOk({ min: '9', max: '11', v: '8' }), mfqOk({ min: '9', max: '11', v: '10.5' })]);

  console.log('Job work');
  await page.evaluate(async () => { await fab([IT('raw', { itype: 'raw', openingQty: 100, openingRate: 10 }), IT('fg', { itype: 'fin' })], [], [LIST('b1', 'fg', 1, { raw: 2 })]); const o = await mfjMake({ party: 'l_supp', bomId: 'b1', qty: 40, start: D(5, 1) }); window.O = o.id; await mfoStep(O, 'ok'); await mfoStep(O, 'rel'); });
  await eq('80 are sent: still ours, no sale, same value', [true, 80, 20, 100, 0], async () => { const r = await mfjSend(O, [{ itemId: 'raw', q: 80, from: defaultWarehouseId() }], D(5, 2)), s = iwState(state.items[0]); return [r, s.sub, s.phys, stockValuation(state.items[0]).closing, state.vouchers.length]; });
  await eq('material used 80 × 10, charge 200, 40 units at 25', ['ok', 'ok', 'ok', [40, 1000]], async () => [await STEP(O, 'issue', D(5, 10), { L: [{ itemId: 'raw', q: 80 }] }), await STEP(O, 'other', D(5, 10), { amt: 200, led: 'l_supp' }), await STEP(O, 'out', D(5, 10), { q: 40 }), val('fg')]);
  await eq('the workshop gets its 200, once', -200, () => r2(ledgerBalanceAsOf('l_supp', D(12, 31))));
  await eq('nothing is left at the workshop', 0, () => iwState(state.items[0]).sub);
  await eq('the Balance Sheet is even', 0, () => four()[2]);

  console.log('The screens');
  for (const [t, w] of [['ord', /MO-0001/], ['bom', /List fg/], ['mrp', /What to buy and make/], ['plan', /simple plan/], ['wip', /Agrees/], ['qc', /To be checked/], ['jw', /Work done by others/], ['fig', /Units produced/], ['set', /Work in Progress/]]) await eq('screen ' + t, true, a => { gvUi().mf = a[0]; gvUi().mo = ''; gvUi().f.most = 'all'; return new RegExp(a[1]).test(show('mfg')); }, [t, w.source]);
  await eq('an order opens with its steps and costs', true, () => { GV_DO.mo(O); const x = main().innerText; return /Material used/.test(x) && /Finished goods/.test(x) && /What it cost against the standard/.test(x); });
  await eq('the quick production page is still there', true, () => { gvUi().mf = ''; return /Record production|Material lists/.test(show('mfg')); });
  await k.done();
})();
