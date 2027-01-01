// h176 — places inside a location (zone, aisle, rack, shelf, bin), and the way of an order through the warehouse:
// reserve, pick, check, pack, send, deliver, return. Every figure was worked out by hand.
const { kit } = require('./h145-kit');
(async () => {
  const k = await kit(process.argv[2]), { page, eq } = k;
  await page.evaluate(() => {
    window.D = (m, d) => `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; window.ME = null; window.as = (id, role) => { ME = ME || currentUser; currentUser = id ? { ...ME, id, name: 'Person ' + id, username: id, role } : ME; gvMemo.k = ''; };
    window.W = 'wM'; window.SO = (id, no, L, x) => ({ id, docType: 'salesOrder', no, date: D(12, 1), partyLedgerId: 'l_cust', items: L.map(([i, q, r]) => ({ itemId: i, name: i, qty: q, rate: r || 10, disc: 0 })), status: 'open', ...x });
    // main location with five storage places, one picking place, one quarantine place, one returns place
    window.wh = async (items, V, orders) => { as(); await shop(items, V || []); state.warehouses = [{ id: 'wM', name: 'Main', active: true, isDefault: true, bins: [['A1', 'stor'], ['A2', 'stor'], ['A3', 'stor', { cap: 50 }], ['P1', 'pick'], ['Q1', 'quar'], ['R1', 'ret'], ['D1', 'dmg']].map(([bin, area, x]) => ({ id: 'b' + bin, zone: 'Z', rack: 'R', shelf: '', bin, area, ...x })) }, { id: 'wB', name: 'Branch store', active: true, bins: [{ id: 'bB1', zone: 'B', bin: '1', area: 'stor' }] }]; state.salesOrders = orders || []; state.mfg = {}; state.stockAdjustments = []; state.stockTransfers = []; rbDataVersion++; gvMemo.k = ''; window.W = defaultWarehouseId(); };
    window.places = (i, w) => Object.fromEntries(wbPos(i).filter(x => x.w === (w || W)).map(x => [(x.b ? wbN(x.w, x.b).replace('Z-R-', '') : '-') + (x.n ? ':' + x.n : '') + (x.s ? '#' + x.s : ''), x.q]).sort());
    window.st = (i, w) => { const s = iwState(iwIt(i), w || W); return [s.phys, s.avail, s.res, s.ship || 0]; }; window.books = i => rbQ6(stockByWarehouseForItem(iwIt(i)).reduce((s, r) => s + r.qty, 0)); window.sums = i => state.warehouses.every(w => { const p = rbQ6(wbPos(i).filter(x => x.w === w.id).reduce((s, x) => s + x.q, 0)); return Math.abs(p - iwState(iwIt(i), w.id).phys) < 1e-6; });
    window.shut1 = async () => { document.querySelectorAll('[data-xp="shut"]').forEach(b => b.click()); await new Promise(r => setTimeout(r, 400)); };
    window.put = (i, t, q, x) => wbMove({ i, w: W, f: '', t, q, k: 'put', ...x }); window.pickAll = async id => { const p = pkBy(id); for (let k = 0; k < p.L.length; k++) { const r = await pkGot(id, k, ''); if (r !== true) return r; } return pkBy(id).st; }; window.right = id => Object.fromEntries(pkSums(pkBy(id)).map(x => [x.k, x.q]));
    window.toSend = async (so, o) => { const p = await pkNew({ so: [].concat(so), w: W, ...o }); if (typeof p === 'string') return p; const a = await pickAll(p.id); if (a !== 'chk') return a; await pkCheck(p.id, right(p.id)); return p.id; };
    window.inv = async (so, no, d, x) => { pkInvoice(so); const f = vform, it = f.gst.items.map(i => ({ ...i })), conv = pendingConvertDoc, amt = it.reduce((s, i) => s + i.qty * i.rate, 0), K = rbKeep('salesOrders'), doc = pkSo(so); state.vouchers.push({ id: 'v' + no, type: 'Sales', date: d || D(12, 20), invNo: no, narration: no, entries: [{ ledgerId: 'l_cust', dr: amt, cr: 0 }, { ledgerId: 'l_sale', dr: 0, cr: amt }], items: it, ...x }); doc.items.forEach((i, n) => { i.convertedQty = (i.convertedQty || 0) + (conv.lineQtys[n] || 0); }); doc.convertedVoucherIds = [...(doc.convertedVoucherIds || []), 'v' + no]; doc.status = orderDocStatus(doc); vform = null; pendingConvertDoc = null; view = 'dashboard'; await saveVouchers(K); return it.map(i => [i.itemId, i.qty, i.warehouseId, i.batch || '']); };
  });

  console.log('Places: the stock of a location is the sum of its places');
  await page.evaluate(async () => { await wh([IT('a', { openingQty: 100, openingRate: 5 })]); });
  await eq('a company that never used places: everything is without a place', [{ '-': 100 }, [100, 100, 0, 0], false], () => [places('a'), st('a'), iwS().bn.length > 0]);
  await eq('60 and 40 are put away', { A1: 60, A2: 40 }, async () => { await put('a', 'bA1', 60); await put('a', 'bA2', 40); return places('a'); });
  await eq('20 move from the first to the second: 40 and 60, together 100', [{ A1: 40, A2: 60 }, 100, 100], async () => { await wbMove({ i: 'a', w: W, f: 'bA1', t: 'bA2', q: 20 }); return [places('a'), st('a')[0], books('a')]; });
  await eq('no entry was made and no value changed', [0, 500], () => [state.stockAdjustments.length + state.vouchers.length + state.stockTransfers.length, stockValuation(iwIt('a')).value]);
  await eq('more than is there cannot move', ['Only 40 are at Z-R-A1', { A1: 40, A2: 60 }], async () => [await wbMove({ i: 'a', w: W, f: 'bA1', t: 'bA2', q: 41 }), places('a')]);
  await eq('two moves of 30 from 40 in one step: none is stored', [true, { A1: 40, A2: 60 }], async () => [/^Only 10/.test(await wbMove([{ i: 'a', w: W, f: 'bA1', t: 'bA2', q: 30 }, { i: 'a', w: W, f: 'bA1', t: 'bP1', q: 30 }])), places('a')]);
  await eq('a place for 50 does not take 51', ['Z-R-A3 has room for 50 more', true], async () => [await wbMove({ i: 'a', w: W, f: 'bA2', t: 'bA3', q: 51 }), Array.isArray(await wbMove({ i: 'a', w: W, f: 'bA2', t: 'bA3', q: 50 }))]);
  await eq('and is full then', [50, 0], () => { const r = wbRoom(W, 'bA3'); return [r.q, r.free]; });
  await eq('a place of another location is refused', 'This place is not in this location', () => wbMove({ i: 'a', w: W, f: 'bA1', t: 'bB1', q: 1 }));
  await eq('nothing, minus and text are refused', ['Enter the quantity', 'Enter the quantity', 'Enter the quantity'], async () => [await wbMove({ i: 'a', w: W, f: 'bA1', t: 'bA2', q: 0 }), await wbMove({ i: 'a', w: W, f: 'bA1', t: 'bA2', q: -5 }), await wbMove({ i: 'a', w: W, f: 'bA1', t: 'bA2', q: 'x' })]);
  await eq('a failed save changes nothing', { A1: 40, A2: 10, A3: 50 }, async () => { __fsDeny = 'companies'; await wbMove({ i: 'a', w: W, f: 'bA1', t: 'bA2', q: 5 }).catch(() => {}); __fsDeny = null; gvMemo.k = ''; return places('a'); });
  await eq('a place with goods cannot be deleted', true, async () => { await shut1(); GV_DO.iwWh(W); gvFm.v.bins = gvFm.v.bins.filter(b => b.id !== 'bA1'); const r = await gvFm.o.go(gvFm.v); return /Goods still stand at/.test(r); });
  await eq('a location form keeps areas, sizes and ids', ['bA3', 'stor', 50, 7], async () => { await shut1(); GV_DO.iwWh(W); const r = await gvFm.o.go(gvFm.v); const b = iwW(W).bins.find(x => x.id === 'bA3'); return r ? [b.id, b.area, b.cap, iwW(W).bins.length] : r; });

  console.log('Inspection, quarantine, returns and damage places are not available');
  await eq('30 in quarantine: 100 in stock, 70 available, 30 blocked', [100, 70, 30], async () => { await wbMove({ i: 'a', w: W, f: 'bA1', t: 'bQ1', q: 30 }); const s = iwState(iwIt('a'), W); return [s.phys, s.avail, s.block]; });
  await eq('a block note for the same 30 does not count twice', [100, 70, 30], async () => { await iwHold({ itemId: 'a', k: 'block', q: 30, wh: W, why: 'x' }); const s = iwState(iwIt('a'), W); return [s.phys, s.avail, s.block]; });
  await eq('the states add up to what is in stock', true, () => { const s = iwState(iwIt('a'), W); return s.avail + s.res + s.block + s.qual + s.dmg + s.exp === s.phys; });
  await eq('picking leaves the quarantine place alone', [70, 30], () => { const T = wbTake('a', W, 100); return [T.L.reduce((s, x) => s + x.q, 0), T.left]; });

  console.log('Put away, refill, count, sold without naming a place');
  await page.evaluate(async () => { await wh([IT('a', { openingQty: 100, openingRate: 5 }), IT('b', { openingQty: 10, openingRate: 2 })]); iwW(W).bins.find(b => b.id === 'bP1').item = 'a'; Object.assign(iwW(W).bins.find(b => b.id === 'bP1'), { min: 10, max: 25 }); rbDataVersion++; });
  await eq('the place kept for an item comes first; other goods get an empty storage place', ['bP1', 'bA1'], () => [wbFor('a', W, 20).b.id, wbFor('b', W, 10).b.id]);
  await eq('80 at A1, 4 at the picking place, 16 nowhere: 21 are missing, the 16 first', [4, 21, [['', 'bP1', 16], ['bA1', 'bP1', 5]]], async () => { await put('a', 'bA1', 80); await put('a', 'bP1', 4); const r = wbRefill()[0]; return [r.have, r.need, r.rows.map(x => [x.f, x.t, x.q])]; });
  await eq('after the refill nothing is missing', [{ A1: 75, P1: 25 }, 0], async () => { await wbMove(wbRefill()[0].rows); return [places('a'), wbRefill().length]; });
  await eq('a count of 71 for 75 moves 4 to “without a place”; the stock stays 100', [1, { '-': 4, A1: 71, P1: 25 }, 100], async () => [await wbCount(W, 'bA1', [['a', '', '', '71']]), places('a'), books('a')]);
  await eq('30 sold without naming a place: 4 of them had none, 26 have to be taken', [{ '-': -26, A1: 71, P1: 25 }, 1], async () => { state.vouchers.push(SELL(D(12, 5), 'a', 30, 9)); await saveVouchers(); return [places('a'), wbCheck().length]; });
  await eq('they are taken from the picking place first', [[['bP1', 25], ['bA1', 1]], { A1: 70 }, 0], async () => { const R = wbFixRows('a', W), r = R.map(x => [x.f, x.q]); await wbMove(R); return [r, places('a'), wbCheck().length]; });
  await eq('sums of the places and the stock agree', true, () => sums('a') && sums('b'));
  await eq('a code of a place is found, a wrong one is not', ['bA2', null], () => [wbFind('Main-Z-R-A2').b.id, wbFind('nowhere')]);
  await eq('many places at once: 2 aisles × 3 racks × 2 shelves × 2 bins = 24', 24, async () => { const n = iwW('wB').bins.length; await shut1(); GV_DO.wbGen('wB'); await gvFm.o.go({ zone: 'N', aisle: 2, rack: 3, shelf: 2, bin: 2, area: 'stor', cap: 10 }); return iwW('wB').bins.length - n; });
  await eq('a transfer to another location takes the goods from here only once', [40, 30, 70, true], async () => { const x = await iwXfAsk({ itemId: 'a', q: 30, from: W, to: 'wB', why: 't' }); await iwXfSend(x.id); await iwXfGet(x.id, { q: 30 }); return [st('a')[0], st('a', 'wB')[0], books('a'), sums('a')]; });

  console.log('Batches and serial numbers at their places');
  await page.evaluate(async () => { const b = (d, n, q, e) => { const v = BUY(d, 'm', q, 5); Object.assign(v.items[0], { batch: n, expiry: e }); return v; }; await wh([IT('m', { trackBatches: true, trackExpiry: true }), IT('s', { trackSerials: true })], [b(D(10, 1), 'NEW', 50, '2027-06-30'), b(D(11, 1), 'OLD', 30, '2027-01-31'), b(D(9, 1), 'DEAD', 5, '2026-11-30')]); });
  await eq('each batch is without a place first', { '-:DEAD': 5, '-:NEW': 50, '-:OLD': 30 }, () => places('m'));
  await eq('a batch has to be named', 'Choose the batch', () => put('m', 'bA1', 5));
  await eq('a batch cannot move beyond itself', 'Only 30 are at Without a place', () => put('m', 'bA1', 31, { n: 'OLD' }));
  await eq('first what expires first, then the next; what expired never', [[['OLD', 30], ['NEW', 5]], 0], async () => { await put('m', 'bA1', 30, { n: 'OLD' }); await put('m', 'bA2', 50, { n: 'NEW' }); const T = wbTake('m', W, 35); return [T.L.map(x => [x.n, x.q]), T.left]; });
  await eq('first in, first out: the older purchase first', [['NEW', 50], ['OLD', 10]], () => wbTake('m', W, 60, { rule: 'fifo' }).L.map(x => [x.n, x.q]));
  await eq('more than the good batches hold is left over', 5, () => wbTake('m', W, 85).left);
  await eq('the picture stays whole', true, () => sums('m'));

  console.log('Order → pick list → picking → check → packing → dispatch → invoice: one deduction');
  await page.evaluate(async () => { await wh([IT('a', { openingQty: 100, openingRate: 70 })], [], [SO('o1', 1, [['a', 30, 100]])]); await put('a', 'bA1', 60); await put('a', 'bA2', 40); });
  await eq('30 of 100 reserved: 100 in stock, 70 available', [100, 70, 30, 0], async () => { await pkHold('o1'); return st('a'); });
  await eq('reserving again adds nothing', ['Everything is reserved already', 30], async () => [await pkHold('o1'), st('a')[2]]);
  await eq('the pick list takes over the reservation; still 70 available', [[['bA2', 30]], [100, 70, 30, 0]], async () => { window.p1 = await pkNew({ so: ['o1'], w: W, op: 'x1' }); return [p1.L.map(l => [l.b, l.q]), st('a')]; });
  await eq('the same request twice gives one list', [1, true], async () => { const r = await pkNew({ so: ['o1'], w: W, op: 'x1' }); return [iwS().pk.length, r.id === p1.id]; });
  await eq('a second list for the same order finds nothing to pick', 'Nothing is left to pick on these orders', () => pkNew({ so: ['o1'], w: W }));
  await eq('sending before picking is refused', 'Pick and check the goods first', () => pkShip(p1.id, {}));
  await eq('a wrong item is not accepted by the scanner, the right one is', [true, 1], () => { state.items.push(IT('zz', { sku: 'ZZ' })); rbDataVersion++; return [!!pkScan(p1.id, 'ZZ').bad, pkScan(p1.id, 'ITM-a').L.length]; });
  await eq('picked: at the place 10, in hand 30, still 100 in stock', ['chk', { A1: 60, A2: 10, 'Picked goods': 30 }, [100, 70, 30, 0]], async () => [await pickAll(p1.id), places('a'), st('a')]);
  await eq('a line is not picked twice', 'This pick list is not open', () => pkGot(p1.id, 0, ''));
  await eq('the check finds a wrong count and does not go on', [1, 'chk'], async () => { const r = await pkCheck(p1.id, { [pkSums(pkBy(p1.id))[0].k]: 29 }); return [r.bad.length, pkBy(p1.id).st]; });
  await eq('the right count goes on; one of two checks was right', ['pack', 2, 1], async () => { await pkCheck(p1.id, right(p1.id)); const p = pkBy(p1.id); return [p.st, p.chk.n, p.chk.bad]; });
  await eq('29 in boxes for 30 picked is refused', 'Item a: 29 in boxes, 30 picked', () => pkPack(p1.id, [{ L: [{ k: pkSums(pkBy(p1.id))[0].k, q: 29 }] }]));
  await eq('two boxes with 20 and 10', [2, 12.5], async () => { const k = pkSums(pkBy(p1.id))[0].k; await pkPack(p1.id, [{ kg: 12.5, dim: '40×30×20', L: [{ k, q: 20 }] }, { L: [{ k, q: 10 }] }]); return [pkBy(p1.id).box.length, pkBy(p1.id).box[0].kg]; });
  await eq('sent: 70 on the shelf, the books still say 100, no entry', [{ A1: 60, A2: 10 }, [70, 70, 0, 30], 100, 0], async () => { window.d1 = await pkShip(p1.id, { d: D(12, 10), tr: 'Fast Lines' }); return [places('a'), st('a'), books('a'), state.vouchers.length + state.stockAdjustments.length]; });
  await eq('sending again is refused', ['This pick list was sent already', 1], async () => [await pkShip(p1.id, {}), iwS().dp.length]);
  await eq('nothing is left to pick on the order', 0, () => pkTodo().length);
  await eq('30 wait for their invoice, 3,000 before tax', [['o1', 30, 3000]], () => pkUninv().map(u => [u.d.id, u.L[0].q, u.v]));
  await eq('the invoice takes the 30 from the right location', [['a', 30, 'wM', '']], () => inv('o1', 'S1', D(12, 11)));
  await eq('after the invoice: books 70, shelf 70. One deduction.', [70, [70, 70, 0, 0], { A1: 60, A2: 10 }, true], () => [books('a'), st('a'), places('a'), sums('a')]);
  await eq('cost of the goods sold 2,100, sales 3,000, profit 900', [2100, 900], () => { const c = r2(7000 - stockValuation(iwIt('a')).value); return [c, 3000 - c]; });
  await eq('no invoice is asked for any more', [0, false], () => [pkUninv().length, pkInvoice('o1')]);
  await eq('when the invoice is deleted, the goods count as sent again', [100, [70, 70, 0, 30]], async () => { state.vouchers = state.vouchers.filter(v => v.id !== 'vS1'); await saveVouchers(); return [books('a'), st('a')]; });
  await eq('an invoice typed by hand has to be linked: before 40, after 70', [[40, 70], 'converted'], async () => { const v = SELL(D(12, 12), 'a', 30, 100); state.vouchers.push(v); pkSo('o1').items[0].convertedQty = 0; pkSo('o1').convertedVoucherIds = []; await saveVouchers(); const x = st('a')[0]; await pkLink('o1', v.id); return [[x, st('a')[0]], orderDocStatus(pkSo('o1'))]; });
  await eq('one invoice is not linked twice', 'Choose the invoice', () => pkLink('o1', state.vouchers[0].id));

  console.log('Invoice first, goods later');
  await page.evaluate(async () => { await wh([IT('a', { openingQty: 100, openingRate: 70 })], [], [SO('o1', 1, [['a', 30, 100]])]); await put('a', 'bA1', 100); window.p1 = await pkNew({ so: ['o1'], w: W }); const v = SELL(D(12, 12), 'a', 30, 100); state.vouchers.push(v); await saveVouchers(); await pkLink('o1', v.id); });
  await eq('books 70, but 100 still stand here, 30 of them for this order', [70, [100, 70, 30, 0], { A1: 100 }], () => [books('a'), st('a'), places('a')]);
  await eq('sent afterwards: 70 everywhere', [70, [70, 70, 0, 0], { A1: 70 }], async () => { await pickAll(p1.id); await pkCheck(p1.id, right(p1.id)); await pkShip(p1.id, { d: D(12, 13) }); return [books('a'), st('a'), places('a')]; });

  console.log('Several orders, parts, short goods, two people');
  await page.evaluate(async () => { await wh([IT('a', { openingQty: 100, openingRate: 5 })], [], [SO('o1', 1, [['a', 80]]), SO('o2', 2, [['a', 80]], { date: D(12, 2) })]); await put('a', 'bA1', 100); });
  await eq('two requests of 80 for 100: the first gets 80, the second 20', [80, 20, 0], async () => { const a = await pkNew({ so: ['o1'], w: W }), b = await pkNew({ so: ['o2'], w: W }); return [a.L[0].q, b.L[0].q, st('a')[1]]; });
  await eq('both at once: the older order first', [['o1', 80], ['o2', 20], 60], async () => { for (const p of iwS().pk.slice()) await pkStop(p.id, 'again'); const p = await pkNew({ so: ['o2', 'o1'], w: W }); window.p2 = p; return [...p.L.map(l => [l.so, l.q]), p.miss[0].q]; });
  await eq('fewer found needs a reason', 'Say why fewer were found', () => pkGot(p2.id, 0, 70));
  await eq('70 found: the order still needs 10', [true, 10], async () => [await pkGot(p2.id, 0, 70, { why: 'Broken' }), (await pkGot(p2.id, 1, ''), pkLines('o1')[0].rem)]);
  await eq('a line can be put back and picked again', ['pick', { A1: 80, 'Picked goods': 20 }, 'chk'], async () => { await pkUn(p2.id, 0); const s = pkBy(p2.id).st, q = places('a'); await pkGot(p2.id, 0, ''); return [s, q, pkBy(p2.id).st]; });
  await eq('with two people nobody checks what they picked', ['Someone else must check what you picked', 'Your company works with two people. The check cannot be left out.', true], async () => { await gvPolSave({ maker: 'yes', why: 'Two people' }); const me = await pkCheck(p2.id, right(p2.id)); as('u2', 'admin'); const s = await pkCheck(p2.id, {}, true), r = await pkCheck(p2.id, right(p2.id)); as(); return [me, s, r]; });
  await eq('one note for both orders; each order got its own', [[80, 20], [[0, 80], [60, 20]]], async () => { const d = await pkShip(p2.id, {}); return [d.L.map(l => l.q), ['o1', 'o2'].map(o => { const l = pkLines(o)[0]; return [l.rem, l.gone]; })]; });
  await eq('a cancelled list puts the goods back', [{ A1: 0, '-': 7 }, true], async () => { state.stockAdjustments.push({ id: 'ad1', itemId: 'a', date: D(12, 14), qty: 7, reason: 'found', warehouseId: W }); rbDataVersion++; const p = await pkNew({ so: ['o2'], w: W }); await pickAll(p.id); await pkStop(p.id, 'No car'); return [{ A1: 0, ...places('a') }, sums('a')]; });

  console.log('Delivery, missing, damaged, returned, lost');
  await page.evaluate(async () => { await wh([IT('a', { openingQty: 100, openingRate: 5 })], [], [SO('o1', 1, [['a', 30, 10]])]); await put('a', 'bA1', 100); await gvPolSave({ maker: 'no', why: 'One person' }); window.d2 = await pkShip(await toSend('o1'), { d: D(12, 10) }); });
  await eq('25 good, 3 damaged, 2 missing needs a word', 'Say what happened to the missing or damaged goods', () => dpGot(d2.id, { d: D(12, 12), L: [{ got: 25, dmg: 3 }] }));
  await eq('31 received of 30 is refused', 'More than was sent', () => dpGot(d2.id, { d: D(12, 12), L: [{ got: 31 }] }));
  await eq('recorded: 25, 3, 2', ['part', 25, 3, 2], async () => { await dpGot(d2.id, { d: D(12, 12), rb: 'Mani', pod: 'POD-7', note: 'Box fell', L: [{ got: 25, dmg: 3 }] }); const d = dpBy(d2.id), l = d.L[0]; return [d.st, l.got, l.dm, l.sh]; });
  await eq('3 damaged come back before the invoice: 73 here, 70 can be used', [73, 70, 3, 27, 100], async () => { await dpBack(d2.id, 0, { q: 3, cond: 'bad', t: '', why: 'Damaged', d: D(12, 13) }); const s = iwState(iwIt('a'), W); return [s.phys, s.avail, s.dmg, s.ship, books('a')]; });
  await eq('2 are lost: books 98, 25 wait for the invoice', [98, 73, 25, 250], async () => { await dpBack(d2.id, 0, { q: 2, lost: 1, why: 'Lost', d: D(12, 13) }); const s = iwState(iwIt('a'), W); return [books('a'), s.phys, s.ship, pkUninv()[0].v]; });
  await eq('more than was sent never comes back', 'Only 25 can come back', () => dpBack(d2.id, 0, { q: 26, why: 'x' }));
  await eq('the invoice is for 25: books 73, shelf 73', [[['a', 25, 'wM', '']], 73, 73, true], async () => [await inv('o1', 'S2'), books('a'), st('a')[0], sums('a')]);
  await eq('5 come back after the invoice: 78 here, books 73 until the credit note', [78, 73, 1], async () => { await dpBack(d2.id, 0, { q: 5, cond: 'ok', t: 'bR1', why: 'Too many', d: D(12, 21) }); return [st('a')[0], books('a'), dpRets().length]; });
  await eq('goods at the returns place wait for a check', [70, 5], () => { const s = iwState(iwIt('a'), W); return [s.avail, s.qual]; });
  await eq('with the credit note: 78 in both, nothing open', [78, 78, 0, true], async () => { const c = CN(D(12, 22), 'a', 5, 10); state.vouchers.push(c); await saveVouchers(); await dpNote(d2.id, c.id); return [st('a')[0], books('a'), dpRets().length, sums('a')]; });
  await eq('a credit note is linked once', 'Choose the credit note', () => dpNote(d2.id, state.vouchers[state.vouchers.length - 1].id));
  await eq('replacement: 4 missing after the invoice are sent again', [66, 66, 4, true], async () => { await wh([IT('a', { openingQty: 100, openingRate: 5 })], [], [SO('o1', 1, [['a', 30, 10]])]); await put('a', 'bA1', 100); const d = await pkShip(await toSend('o1'), { d: D(12, 10) }); await inv('o1', 'S3'); await dpGot(d.id, { d: D(12, 12), note: 'Lost', L: [{ got: 26 }] }); await dpBack(d.id, 0, { q: 4, lost: 1, again: 1, why: 'Lost', d: D(12, 13) }); const l = pkLines('o1')[0].rem; await pkShip(await toSend('o1'), {}); return [st('a')[0], books('a'), l, sums('a')]; });

  console.log('Batches and serial numbers of an order');
  await page.evaluate(async () => { const b = (d, n, q, e) => { const v = BUY(d, 'm', q, 5); Object.assign(v.items[0], { batch: n, expiry: e }); return v; }; await wh([IT('m', { trackBatches: true, trackExpiry: true })], [b(D(10, 1), 'NEW', 50, '2027-06-30'), b(D(11, 1), 'OLD', 30, '2027-01-31')], [SO('o1', 1, [['m', 40, 10]])]); await put('m', 'bA1', 30, { n: 'OLD' }); await put('m', 'bA2', 50, { n: 'NEW' }); });
  await eq('30 of the batch that expires first and 10 of the next', [['OLD', 30], ['NEW', 10]], async () => { window.d3 = await pkShip(await toSend('o1'), { d: D(12, 10) }); return d3.L.map(l => [l.n, l.q]); });
  await eq('before the invoice only 40 of the new batch stand here', [{ 'A2:NEW': 40 }, true], () => [places('m'), sums('m')]);
  await eq('the invoice names both batches', [['m', 10, 'wM', 'NEW'], ['m', 30, 'wM', 'OLD']], async () => (await inv('o1', 'S4')).sort((a, b) => a[1] - b[1]));
  await eq('and the batches agree afterwards', [{ 'A2:NEW': 40 }, 40, 0], () => [places('m'), iwBatOf('m', 'NEW').q, wbCheck().length]);

  console.log('Rights, locked months, failed saves');
  await page.evaluate(async () => { await wh([IT('a', { openingQty: 100, openingRate: 5 })], [], [SO('o1', 1, [['a', 30, 10]])]); await put('a', 'bA1', 100); window.p5 = await toSend('o1'); });
  await eq('when the save fails nothing is sent; the next try works once', ['pack', 0, true, 1], async () => { __fsDeny = 'companies'; await pkShip(p5, {}).catch(() => 0); __fsDeny = null; gvMemo.k = ''; const s = pkBy(p5).st, n = iwS().dp.length, r = await pkShip(p5, { d: D(12, 10) }); return [s, n, !!r, iwS().dp.length]; });
  await eq('two clicks at the same time send once', [1, 1], async () => { state.salesOrders.push(SO('o9', 9, [['a', 5]])); rbDataVersion++; const id = await toSend('o9'), n = iwS().dp.length, R = await Promise.all([pkShip(id, {}), pkShip(id, {})]); return [R.filter(r => r && r.id).length, iwS().dp.length - n]; });
  await eq('a locked month takes no dispatch', true, async () => { state.salesOrders.push(SO('o10', 10, [['a', 5]], { date: D(11, 1) })); rbDataVersion++; const id = await toSend('o10'); currentCompany.lockDate = D(11, 30); const r = await pkShip(id, { d: D(11, 20) }); currentCompany.lockDate = ''; return typeof r === 'string' && /lock/i.test(r); });
  await eq('a person who may only look can do nothing here', [false, false, false], async () => { currentCompany.teamMembers = { u3: { permissions: { inventory: 'view' } } }; as('u3', 'user'); const R = [await wbMove({ i: 'a', w: W, f: 'bA1', t: 'bA2', q: 1 }), await pkHold('o1'), await pkNew({ so: ['o10'], w: W })]; as(); delete currentCompany.teamMembers; return R.map(r => !!r && typeof r !== 'string'); });
  await eq('production does not take goods that are picked for an order', true, () => { const o = { id: 'none', relAt: '9' }; return mfoFree(o, iwIt('a'), W) === st('a')[1]; });
  await eq('the pages open without an error', ['pl', 'so', 'pk'], () => { const u = gvUi(), out = []; view = 'inventory'; for (const p of ['pl', 'so']) { u.iw = p; u.pk = ''; render(); if (document.querySelector('.gv-pg') && !/could not be shown/i.test(document.querySelector('.gv-pg').textContent)) out.push(p); } u.pk = iwS().pk[0].id; render(); if (/PL-0001/.test(document.querySelector('.gv-pg').textContent)) out.push('pk'); u.pk = ''; u.iw = ''; return out; });
  await eq('trial balance is zero', 0, () => r2(state.ledgers.reduce((s, l) => s + ledgerBalance(l.id), 0)));
  await k.done();
})().catch(e => { console.log('CRASH', e.stack || e); process.exit(1); });
