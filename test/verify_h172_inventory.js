// h172 — inventory: units, the states of stock, batches and serial numbers, first-expiry picking, transfers in parts,
// counts, standard cost, buying, labels and forecasts. Every expected figure is worked out by hand.
const { kit } = require('./h145-kit');
(async () => {
  const k = await kit(process.argv[2]), { page, eq } = k;
  await page.evaluate(() => {
    window.D = (m, d) => `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    window.it = id => state.items.find(i => i.id === id); window.val = id => { const s = stockValuation(it(id)); return [s.closing, r2(s.value)]; };
    window.at = (id, wh) => (stockByWarehouseForItem(it(id)).find(r => r.warehouse.id === wh) || { qty: 0 }).qty;
    window.BB = (date, item, qty, rate, batch, expiry, x) => { const v = BUY(date, item, qty, rate, x); Object.assign(v.items[0], { batch, expiry }); return v; };
    window.SB = (date, item, qty, rate, batch) => { const v = SELL(date, item, qty, rate); v.items[0].batch = batch; return v; };
    window.WH = [{ id: 'w1', name: 'Main store', active: true }, { id: 'w2', name: 'Shop', active: true }, { id: 'w3', name: 'Faulty goods', active: true, kind: 'damaged' }, { id: 'w4', name: 'Workshop', active: true, kind: 'sub' }];
    window.sum = s => r2(s.avail + s.res + s.block + s.qual + s.dmg + s.exp - s.short); // must be what is in stock
  });

  console.log('Cost methods on the same purchases: 100 at 10, 100 at 15, 120 sold');
  const two = m => page.evaluate(async m => { await shop([IT('a', { costingMethod: m })], [BUY(D(4, 10), 'a', 100, 10), BUY(D(5, 10), 'a', 100, 15), SELL(D(6, 1), 'a', 120, 20)]); const c = mfoCogsRows(D(4, 1), D(12, 31))[0]; return [c.c, ...val('a')]; }, m);
  await eq('first in, first out: cost 1,300, 80 left worth 1,200', [1300, 80, 1200], await two('fifo'));
  await eq('weighted average 12.50: cost 1,500, 80 left worth 1,000', [1500, 80, 1000], await two('wavg'));
  await page.evaluate(async () => { await shop([IT('a', { costingMethod: 'spec', trackBatches: true })], [BB(D(4, 10), 'a', 100, 10, 'B1'), BB(D(5, 10), 'a', 100, 15, 'B2'), SB(D(6, 1), 'a', 60, 20, 'B2')]); });
  await eq('specific batch: 60 of the batch at 15 cost 900, 1,600 stay', [900, 140, 1600], () => [mfoCogsRows(D(4, 1), D(12, 31))[0].c, ...val('a')]);

  console.log('Units');
  await page.evaluate(async () => { await shop([IT('p', { unit: 'pcs', units: [{ u: 'box', f: 12 }], altUnit: 'carton', altUnitFactor: 144 }), IT('k', { unit: 'kg' }), IT('o', { unit: 'litre' })], []); });
  await eq('1 box = 12 pieces, 3 boxes = 36', [12, 36], () => [iwFactor(it('p'), 'box'), iwBase(it('p'), 3, 'Box')]);
  await eq('1 carton = 144 pieces', 144, () => iwBase(it('p'), 1, 'carton'));
  await eq('250 g = 0.25 kg, 1 tonne = 1,000 kg', [0.25, 1000], () => [iwBase(it('k'), 250, 'g'), iwBase(it('k'), 1, 'tonne')]);
  await eq('750 ml = 0.75 litre', 0.75, () => iwBase(it('o'), 750, 'ml'));
  await eq('weight is never changed into volume on its own', [null, null], () => [iwBase(it('k'), 1, 'litre'), iwBase(it('o'), 1, 'kg')]);
  await eq('with a factor on the item it works', 0.92, async () => { it('k').units = [{ u: 'litre', f: 0.92 }]; return iwBase(it('k'), 1, 'litre'); });
  const V = x => ({ itype: '', group: '', units: [], ...x });
  await eq('a dozen can not be 10 pieces', 'One dozen is always 12 pcs', v => iwItemCheck(it('p'), v), V({ units: [{ u: 'dozen', f: '10' }] }));
  await eq('the same unit twice is refused', 'A unit is listed twice', v => iwItemCheck(it('p'), v), V({ units: [{ u: 'bag', f: '5' }, { u: 'Bag', f: '6' }] }));
  await eq('least stock above most stock is refused', 'Least stock is more than most stock', v => iwItemCheck(it('p'), v), V({ minQ: 50, maxQ: 10 }));
  await eq('item details are saved, old fields stay', [true, 'raw', 'Acme', 5, 'pcs', 144], async v => { const r = await iwItemSave('p', v), i = it('p'); return [r, i.itype, i.brand, i.minQ, i.unit, i.altUnitFactor]; }, V({ itype: 'raw', brand: 'Acme', minQ: '5', units: [{ u: 'box', f: '12' }] }));
  await eq('two items never share a barcode', 'Another item has this barcode', async v => { it('k').barcode = '890'; return iwItemSave('p', v); }, V({ barcode: '890' }));

  console.log('The states of stock');
  await page.evaluate(async () => { await shop([IT('a', { openingQty: 100, openingRate: 10, trackBatches: true })], [BB(D(5, 1), 'a', 20, 10, 'OLD', D(6, 1))], { co: { warehouses: WH, stockTransfers: [{ id: 't1', date: D(5, 2), itemId: 'a', qty: 10, fromWarehouseId: 'w1', toWarehouseId: 'w3', status: 'received' }, { id: 't2', date: D(5, 2), itemId: 'a', qty: 15, fromWarehouseId: 'w1', toWarehouseId: 'w4', status: 'received' }, { id: 't3', date: D(12, 20), itemId: 'a', qty: 5, fromWarehouseId: 'w1', toWarehouseId: 'w2', status: 'in-transit' }] } }); await iwHold({ itemId: 'a', k: 'reserve', q: 12 }); await iwHold({ itemId: 'a', k: 'block', q: 3 }); });
  // 120 in all: 15 at the workshop, 5 on the way, 100 in stock = 10 damaged + 20 expired + 3 blocked + 12 reserved + 55 available
  await eq('every piece is in one state', { phys: 100, avail: 55, res: 12, block: 3, dmg: 10, exp: 20, sub: 15, tran: 5 }, () => { const s = iwState(it('a')); return { phys: s.phys, avail: s.avail, res: s.res, block: s.block, dmg: s.dmg, exp: s.exp, sub: s.sub, tran: s.tran }; });
  await eq('the states add up to the stock', [100, 120], () => { const s = iwState(it('a')); return [sum(s), s.phys + s.sub + s.tran]; });
  await eq('more than available cannot be reserved', 'Only 55 are available', () => iwHold({ itemId: 'a', k: 'reserve', q: 56 }));
  await eq('released goods are available again', 67, async () => { await iwFree(iwS().hold.find(h => h.k === 'reserve').id); return iwState(it('a')).avail; });

  console.log('Batches: what expires first leaves first');
  await page.evaluate(async () => { await shop([IT('a', { trackBatches: true, trackExpiry: true })], [BB(D(5, 1), 'a', 50, 10, 'LATE', '2027-06-30'), BB(D(6, 1), 'a', 30, 12, 'SOON', '2027-01-10'), BB(D(3, 1), 'a', 10, 9, 'DEAD', '2026-12-01'), SB(D(7, 1), 'a', 5, 20, 'LATE')], { co: { warehouses: WH } }); });
  await eq('40 pieces: 30 of the batch that expires first, 10 of the next, none expired', [['SOON', 30], ['LATE', 10]], () => iwPick('a', 40).L.map(x => [x.no, x.q]));
  await eq('90 pieces: 15 are missing, the expired ones are not offered', 15, () => iwPick('a', 90).left);
  await eq('alerts: one expired batch, one that expires in 18 days', ['Expired goods in stock', 'Expires soon'], () => iwAlerts().filter(x => /xpire/.test(x.n)).map(x => x.n).sort());
  await eq('where it came from and where it went', [50, 5, 'Purchase', 'Sales'], () => { const u = iwTrace('a', 'LATE', 'up'), d = iwTrace('a', 'LATE', 'down'); return [u[0].q, d[0].q, u[0].t, d[0].t]; });
  await eq('to call back: 5 sold, 45 left', [5, 45], () => { const r = iwRecall('a', 'LATE'); return [r.sold[0].q, r.left[0].q]; });
  await page.evaluate(async () => { await fresh({ co: { items: [IT('raw', { trackBatches: true, itype: 'raw' }), IT('fg', { trackBatches: true, itype: 'fin' })], ledgers: LL(), vouchers: [BB(D(5, 1), 'raw', 20, 10, 'R1')], mfg: { boms: [{ id: 'b', itemId: 'fg', name: 'L', makes: 1, items: [{ itemId: 'raw', qty: 2 }], extras: [], active: true, st: 'ok', v: 1 }], runs: [] } } }); const o = await mfoMake({ bomId: 'b', qty: 10, wh: defaultWarehouseId(), start: D(5, 2) }); await mfoStep(o.id, 'ok'); await mfoStep(o.id, 'rel'); await mfoPost(o.id, { k: 'issue', d: D(5, 3), L: [{ itemId: 'raw', q: 20, batch: 'R1' }] }); await mfoPost(o.id, { k: 'out', d: D(5, 4), q: 10, batch: 'F1' }); const v = SB(D(6, 1), 'fg', 4, 90, 'F1'); state.vouchers.push(v); rbDataVersion++; gvMemo.k = ''; });
  await eq('a raw batch is found in the finished goods and at the customer', [['fg', 'F1', 4]], () => iwRecall('raw', 'R1').sold.map(x => [x.itemId, x.batch, x.q]));
  await eq('and 6 finished pieces are still here', [['fg', 6]], () => iwRecall('raw', 'R1').left.map(x => [x.itemId, x.q]));
  await eq('backwards: the sold batch leads to the raw batch', true, () => iwTrace('fg', 'F1', 'up').some(x => x.itemId === 'raw' && x.batch === 'R1' && x.t === 'Purchase'));

  console.log('Transfers in parts');
  await page.evaluate(async () => { await shop([IT('a', { openingQty: 100, openingRate: 10 })], [], { co: { warehouses: WH } }); window.X = await iwXfAsk({ itemId: 'a', q: 30, from: 'w1', to: 'w2', d: D(12, 1) }); });
  await eq('sent: 70 here, 30 on the way, 100 in all', [true, 70, 30, 0, [100, 1000]], async () => { const r = await iwXfSend(X.id, D(12, 1)); return [r, at('a', 'w1'), iwState(it('a')).tran, at('a', 'w2'), val('a')]; });
  await eq('it is not sent twice', [false, 1], async () => [await iwXfSend(X.id, D(12, 1)), state.stockTransfers.length]);
  await eq('20 arrive: 20 there, 10 still on the way', [true, 20, 10, 'part'], async () => [await iwXfGet(X.id, { q: 20, d: D(12, 2) }), at('a', 'w2'), iwState(it('a')).tran, iwXf(X.id).st]);
  await eq('more than is on the way is refused', 'Only 10 are on the way', () => iwXfGet(X.id, { q: 11, d: D(12, 2) }));
  await eq('lost goods need a reason', 'Say what happened to the missing or damaged goods', () => iwXfGet(X.id, { q: 7, lost: 3, d: D(12, 3) }));
  // 100 − 2 lost = 98 × 10
  await eq('6 good, 2 damaged, 2 lost: 98 left worth 980, 2 cannot be sold', [true, [98, 980], 28, 2, 0, 'done'], async () => { const r = await iwXfGet(X.id, { q: 6, dmg: 2, lost: 2, why: 'fell down', d: D(12, 3) }), s = iwState(it('a')); return [r, val('a'), at('a', 'w2'), s.dmg, s.tran, iwXf(X.id).st]; });
  await eq('a transfer makes no entry in the books', 0, () => state.vouchers.length);
  await eq('a simple transfer of 30: 70 here, 30 there, no profit', [70, 30, 100, 0], async () => { await shop([IT('a', { openingQty: 100, openingRate: 10 })], [], { co: { warehouses: WH } }); const x = await iwXfAsk({ itemId: 'a', q: 30, from: 'w1', to: 'w2', d: D(12, 1) }); await iwXfSend(x.id, D(12, 1)); await iwXfGet(x.id, { q: 30, d: D(12, 2) }); window.X = x; return [at('a', 'w1'), at('a', 'w2'), val('a')[0], four()[0]]; });
  await eq('reversed: everything is back', [true, 100, 0], async () => [await iwXfBack(X.id, 'wrong shop'), at('a', 'w1'), at('a', 'w2')]);
  await eq('more than there is cannot be sent', [false, 100], async () => { const x = await iwXfAsk({ itemId: 'a', q: 101, from: 'w1', to: 'w2' }); const r = await iwXfSend(x.id); return [!!r, at('a', 'w1')]; });
  await eq('cancelled on the way: the goods are back', [true, 100, 'gone'], async () => { const x = await iwXfAsk({ itemId: 'a', q: 5, from: 'w1', to: 'w2' }); await iwXfSend(x.id); const r = await iwXfStop(x.id, 'no van'); return [r, at('a', 'w1'), iwXf(x.id).st]; });

  console.log('Counting');
  await page.evaluate(async () => { await shop([IT('a', { openingQty: 100, openingRate: 10 }), IT('b', { openingQty: 50, openingRate: 4 })], [], { co: { warehouses: WH } }); window.C = await iwCount({ wh: 'w1', blind: true }); });
  await eq('a second open count of the same place is refused', 'A count is open for this location. Finish it first.', () => iwCount({ wh: 'w1' }));
  await eq('a blind count does not show what the books say', true, () => { gvUi().iw = 'cnt'; gvUi().iwc = C.id; const t = show('inventory'); return !/In the books/.test(t) && /Blind count/.test(t); });
  await eq('97 and 50 are typed', true, () => iwCountPut(C.id, [['a||', '97'], ['b||', '50']]));
  await eq('a sale after the count does not change the difference', [-3, -30], async () => { state.vouchers.push({ ...SELL(D(12, 23), 'a', 10, 20), createdAt: '2026-12-23T10:00:00Z' }); rbDataVersion++; gvMemo.k = ''; const d = iwDiff(iwC(C.id)); return [d[0].d, d[0].v]; });
  await eq('approved: 3 pieces less, one adjustment, 870 + 200 in stock', [true, 1, [87, 870], [50, 200]], async () => { await iwCountStep(C.id, 'review'); const r = await iwCountStep(C.id, 'posted'); return [r, state.stockAdjustments.length, val('a'), val('b')]; });
  await eq('approved twice: still one adjustment', [false, 1], async () => [await iwCountStep(C.id, 'posted'), state.stockAdjustments.length]);
  await eq('an entry typed later with an earlier date asks for a new count', [false, 'open', 0], async () => { await shop([IT('a', { openingQty: 100, openingRate: 10 })], [], { co: { warehouses: WH } }); const c = await iwCount({ wh: 'w1' }); await iwCountPut(c.id, [['a||', '90']]); state.vouchers.push({ ...SELL(D(12, 20), 'a', 10, 20), createdAt: '2026-12-23T11:00:00Z' }); rbDataVersion++; gvMemo.k = ''; await iwCountStep(c.id, 'review'); const r = await iwCountStep(c.id, 'posted'); return [r, iwC(c.id).status, state.stockAdjustments.length]; });
  await eq('a negative figure is refused', 'A counted quantity cannot be less than zero', () => iwCountPut(state.cycleCounts[0].id, [['a||', '-1']]));

  console.log('Serial numbers');
  await page.evaluate(async () => { const v = BUY(D(5, 1), 's', 1, 100); v.items[0].serial = 'SN1'; v.items[0].serials = ['SN1']; await shop([IT('s', { trackSerials: true })], [v]); });
  await eq('a number that is in stock cannot come in again', true, () => { const r = iwSer('s'); return r.length ? iwSerBad('s', ['SN1']) === 'Serial number SN1 is in stock already' : 'no register'; });
  await eq('typed twice is refused', 'A serial number is typed twice', () => iwSerBad('s', ['A', 'A']));

  console.log('Standard cost and the ledgers');
  await page.evaluate(async () => { await shop([IT('a', { openingQty: 100, openingRate: 10 })], []); });
  await eq('from 1 December one costs 12: 1,200 now, 1,000 before', [true, 1200, 1000, 200], async () => { const r = await iwStd('a', D(12, 1), '12', 'new price list'); return [r, val('a')[1], r2(stockValuation(it('a'), D(11, 30)).value), iwS().std[0].d]; });
  await eq('a closed period is refused', 'In a locked period', async () => { currentCompany.lockDate = D(12, 31); const r = await iwStd('a', D(12, 5), '13', 'x'); delete currentCompany.lockDate; return r; });
  await eq('a reason is needed', 'Say why', () => iwStd('a', D(12, 6), '13', ''));

  console.log('Buying');
  // 90 days of sales, 1 a day; 10 days to deliver; safety 5 → order again at 15; 12 left
  await page.evaluate(async () => { const S = []; for (let m = 6; m <= 11; m++) S.push(SELL(D(m, 15), 'a', 30, 20)); await shop([IT('a', { openingQty: 192, openingRate: 10, lead: 10, safety: 5, maxQ: 100, moq: 24, mult: 12, supId: 'l_supp' })], S); });
  await eq('order again at 15, 12 are left, order 96', [15, 12, 96], () => { const b = iwBuy()[0]; return [b.point, b.have, b.q]; });
  await eq('one requisition, not two', ['REQ', 'There is an open requisition for these items already', 1], async () => { const b = iwBuy()[0], r = [{ itemId: 'a', q: b.q, rate: 10, sup: 'l_supp' }]; return [String(await iwReq(r)).slice(0, 3), await iwReq(r), state.spendControl.requisitions.length]; });
  await eq('an order is only saved', [1, 'open', 96], async () => { await iwPo('l_supp', [{ itemId: 'a', q: 96, rate: 10 }]); const p = state.purchaseOrders[0]; return [state.purchaseOrders.length, p.status, p.items[0].qty]; });
  await eq('with the order under way nothing more is suggested', 0, () => iwBuy().length);

  console.log('Forecast');
  // 30 each month: every method says 30 and never misses
  await eq('steady sales of 30: forecast 30, no miss', [30, 0], () => { const F = iwFc(it('a')); return [F.f, F.best.err]; });
  await eq('the methods on 10, 20, 30', [20, 23.33, 18.1], () => [IW_FF.ma([10, 20, 30]), r2(IW_FF.wma([10, 20, 30])), r2(IW_FF.ses([10, 20, 30]))]);
  await eq('last year needs 12 months', [null, 1], () => [IW_FF.sea([1, 2]), IW_FF.sea([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])]);
  await eq('too few months: no forecast', null, async () => { await shop([IT('n', { openingQty: 9, openingRate: 1 })], [SELL(D(11, 1), 'n', 2, 3)]); return iwFc(it('n')).f; });
  await eq('an own figure needs a reason and is kept with it', ['Say why', true, 77, 'fair'], async () => [await iwFcOwn('n', '77', ''), await iwFcOwn('n', '77', 'fair'), iwFc(it('n')).f, iwS().fc[0].why]);

  console.log('Codes and labels');
  await page.evaluate(async () => { await shop([IT('a', { sku: 'SKU-1', barcode: '8901234567894', trackBatches: true })], [BB(D(5, 1), 'a', 5, 10, 'LOT7')], { co: { warehouses: [{ id: 'w1', name: 'Main store', active: true, bins: [{ id: 'n1', zone: 'A', rack: '2', shelf: '', bin: '7' }] }] } }); });
  await eq('barcode, item code, batch and place are recognised', ['item', 'item', 'bat', 'bat', 'wh', 'bin', null], () => ['8901234567894', 'sku-1', 'LOT7', iwCode.bat(it('a'), 'LOT7'), 'W|w1', 'L|w1|n1', 'nothing'].map(c => (iwRead(c) || { k: null }).k));
  // Code 128 B of "A": start 104, value 33, check (104 + 33) mod 103 = 34, stop
  await eq('the bars of “A” follow the standard', [211214, 111323, 131123], () => [IW_C128[104], IW_C128[33], IW_C128[34]].map(Number));
  await eq('a label holds no price and no customer', true, () => { iwLabels([{ c: iwCode.bat(it('a'), 'LOT7'), n: 'Item a', s: 'LOT7' }]); const t = document.querySelector('.gv-lab > div').innerText; xpShut(true); return /LOT7/.test(t) && !/10|₹/.test(t.replace('LOT7', '')); });

  console.log('The screens');
  for (const [t, w] of [['st', /What you can really use/], ['bat', /LOT7/], ['item', /Item details/], ['val', /Item list against the ledgers/], ['buy', /What to order/], ['xf', /Transfers between locations/], ['cnt', /Stock counts/], ['lab', /Print labels/], ['fc', /likely to be sold/]]) await eq('screen ' + t, true, a => { gvUi().iw = a[0]; gvUi().iwc = ''; return new RegExp(a[1]).test(show('inventory')); }, [t, w.source]);
  await eq('the stock list is as before', true, () => { gvUi().iw = ''; return /Stock/.test(show('inventory')) && !!document.querySelector('.bento-grid'); });
  console.log('Many items');
  await page.evaluate(async () => { await shop(Array.from({ length: 320 }, (_, i) => IT('m' + i, { name: 'Many ' + i })), [BUY(D(5, 1), 'm7', 5, 10)]); gvUi().iw = ''; });
  await eq('the closed “Advanced” part is not drawn for 320 items; a click draws it, a second click closes it', [false, true, false], async () => { const R = [], h = () => !!document.querySelector('#invAdvanced table'); show('inventory'); R.push(h()); for (let i = 0; i < 2; i++) { document.querySelector('#invAdvanced > summary').click(); await new Promise(r => setTimeout(r, 80)); R.push(h()); } return R; });
  await eq('an item is found by its id after it was replaced, moved or removed', ['New name', 'Many 9', null], () => { iwIt('m7'); state.items[7] = { ...state.items[7], name: 'New name' }; const a = iwIt('m7').name; [state.items[8], state.items[9]] = [state.items[9], state.items[8]]; const b = iwIt('m9').name; state.items.splice(5, 1); return [a, b, iwIt('m5') || null]; });
  await k.done();
})();
