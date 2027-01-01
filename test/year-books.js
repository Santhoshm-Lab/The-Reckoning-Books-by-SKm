// The calculator and the checks of the whole-year files (verify_h172_years.js, verify_h177_years.js). The calculator knows nothing about the app:
// it keeps its own ledgers, its own stock (moving average, first in first out, or by serial number) and its own work in progress.
const { acc } = require('./h161-kit');
const c2 = x => Math.round(x * 100) / 100, FROM = '2026-04-01', TO = '2027-03-31';
const day = (m, d) => { const y = m > 3 ? 2026 : 2027; return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }, MON = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3];

// ---------- the calculator ----------
class Books {
  constructor() { this.b = { l_cash: 50000, l_bank: 500000, l_cap: -550000 }; this.S = {}; this.wip = {}; this.ops = []; this.n = 0; this.sales = 0; this.back = 0; this.purch = 0; this.pback = 0; this.cogs = 0; this.cost = 0; this.cash = 0; this.bank = []; this.svc = 0; this.abs = 0; this.lossWip = 0; this.items = []; this.lostV = 0; this.made = 0; }
  item(id, x = {}) { this.items.push({ id, name: 'Item ' + id, unit: 'Nos', openingQty: 0, openingRate: 0, rate: 0, ...x }); this.S[id] = { q: 0, v: 0, L: [], m: x.costingMethod || 'wavg', wh: {} }; return this; }
  led(l, a) { this.b[l] = (this.b[l] || 0) + a; if (l === 'l_cash' || l === 'l_bank' || l === 'l_bk2') this.cash += a; }
  v(type, date, dr, cr, a, x) { this.led(dr, a); this.led(cr, -a); const id = 'y' + (++this.n); this.ops.push({ k: 'v', v: { id, type, date, narration: x && x.narr || `${type} ${this.n}`, entries: [{ ledgerId: dr, dr: a, cr: 0 }, { ledgerId: cr, dr: 0, cr: a }], createdAt: date + 'T08:00:00Z', ...(x && x.items ? { items: x.items } : {}) } }); if (dr === 'l_bank' || cr === 'l_bank') this.bank.push({ id, date, a: dr === 'l_bank' ? a : -a }); return id; }
  into(id, q, v, tag) { const s = this.S[id]; s.q += q; s.v += v; s.L.push({ q, r: v / q, tag }); }
  out(id, q, tag) { const s = this.S[id]; let c = 0; if (q > s.q + 1e-9) throw new Error(`the made-up year sells more ${id} than there is`); if (s.m === 'wavg') c = q * s.v / s.q; else { let left = q; if (tag) s.L.sort((a, b) => (b.tag === tag) - (a.tag === tag)); while (left > 1e-9) { const l = s.L[0], t = Math.min(l.q, left); c += t * l.r; l.q -= t; left -= t; if (l.q < 1e-9) s.L.shift(); } } s.q -= q; s.v -= c; return c; }
  buy(date, who, id, q, r, x = {}) { const a = c2(q * r); this.purch += a; this.into(id, q, a, x.serial || x.batch); this.v('Purchase', date, 'l_purc', who, a, { narr: 'Bill ' + (this.n + 1), items: [{ itemId: id, qty: q, rate: r, ...x }] }); }
  sell(date, who, id, q, r, x = {}) { const a = c2(q * r), c = this.out(id, q, x.serial || x.batch); this.sales += a; this.cogs += c; this.last = { id, r: c / q }; this.v('Sales', date, who, 'l_sale', a, { items: [{ itemId: id, qty: q, rate: r, ...x }] }); }
  // goods a customer sends back return at the cost they left at
  cn(date, who, id, q, r) { const a = c2(q * r), v = q * this.last.r; this.back += a; this.cogs -= v; this.into(id, q, v); this.v('Credit Note', date, 'l_sale', who, a, { items: [{ itemId: id, qty: q, rate: r }] }); }
  dn(date, who, id, q, r) { const a = c2(q * r), s = this.S[id]; this.pback += a; s.q -= q; s.v -= a; this.v('Debit Note', date, who, 'l_purc', a, { items: [{ itemId: id, qty: q, rate: r }] }); }
  exp(date, l, from, a) { this.cost += a; this.v(from === 'l_cash' || from === 'l_bank' ? 'Payment' : 'Journal', date, l, from, a); }
  serve(date, who, a) { this.sales += a; this.svc += a; this.v('Sales', date, who, 'l_sale', a); }
  rec(date, who, a, to = 'l_bank') { this.v('Receipt', date, to, who, a); }
  pay(date, who, a, from = 'l_bank') { this.v('Payment', date, who, from, a); }
  lost(date, id, q) { const c = this.out(id, q); this.cogs += c; this.lostV += c; this.ops.push({ k: 'adj', a: { id: 'adj' + (++this.n), itemId: id, date, qty: -q, reason: 'Counted less' } }); }
  move(date, id, q, a, b) { const w = this.S[id].wh; w[a] = (w[a] || 0) - q; w[b] = (w[b] || 0) + q; this.ops.push({ k: 'xf', t: { id: 'xf' + (++this.n), date, itemId: id, qty: q, fromWarehouseId: a, toWarehouseId: b, status: 'received' } }); }
  // production: materials at cost, work and overhead into the goods, the goods out at everything that went in
  make(no, bom, qty, start, party) { this.wip[no] = { v: 0, qty, fg: bom.itemId }; this.ops.push({ k: 'order', no, bom: bom.id, qty, start, party }); }
  issue(no, date, L) { let t = 0; L.forEach(l => { t += c2(this.out(l.itemId, l.q, l.batch)); }); this.wip[no].v = c2(this.wip[no].v + t); this.ops.push({ k: 'step', no, op: { k: 'issue', d: date, L } }); }
  work(no, date, h, r) { const a = c2(h * r); this.abs += a; this.wip[no].v = c2(this.wip[no].v + a); this.ops.push({ k: 'step', no, op: { k: 'labour', d: date, L: [{ kind: 'work', h, r }] } }); }
  ovh(no, date, q, r) { const a = c2(q * r); this.abs += a; this.wip[no].v = c2(this.wip[no].v + a); this.ops.push({ k: 'step', no, op: { k: 'ovh', d: date, b: 'units', q, r } }); }
  charge(no, date, a, l) { this.led(l, -a); this.wip[no].v = c2(this.wip[no].v + a); this.ops.push({ k: 'step', no, op: { k: 'other', d: date, amt: a, led: l } }); }
  waste(no, date, a) { this.lossWip += a; this.wip[no].v = c2(this.wip[no].v - a); this.ops.push({ k: 'step', no, op: { k: 'loss', d: date, amt: a, note: 'Water damage' } }); }
  done(no, date, q, x) { const w = this.wip[no], v = q === w.qty ? w.v : c2(w.v * q / w.qty); w.v = c2(w.v - v); w.qty -= q; this.made = c2(this.made + v); this.into(w.fg, q, v, x && x.batch); this.ops.push({ k: 'step', no, op: { k: 'out', d: date, q, ...x } }); }
  get wipT() { return c2(Object.values(this.wip).reduce((s, w) => s + w.v, 0)); }
  get stock() { return Object.values(this.S).reduce((s, x) => s + x.v, 0); }
  // sales, less what the sold and lost goods cost, less the costs that did not go into goods
  get profit() { return this.sales - this.back - this.cogs - this.cost + this.abs - this.lossWip; }
}
// every company pays wages each month: booked on the last day, paid on the fifth of the next month
const wages = (B, a) => MON.forEach((m, i) => { B.exp(day(m, 28), 'l_wage', 'l_wpay', a); if (i < 11) B.pay(day(MON[i + 1], 5), 'l_wpay', a); }), rent = (B, a) => MON.forEach(m => B.exp(day(m, 3), 'l_rent', 'l_bank', a));
const LIST = (id, itemId, parts, x) => ({ id, itemId, name: 'List ' + itemId, makes: 1, items: Object.entries(parts).map(([i, q]) => ({ itemId: i, qty: q })), extras: [], active: true, st: 'ok', v: 1, ...x });

async function start(file) {
  const k = await acc(file), { page, eq } = k; await page.clock.setFixedTime(new Date('2027-03-31T12:00:00Z'));
  await page.evaluate(() => {
    window.near = (got, want, t = .05) => got !== null && want !== null && Math.abs(got - want) <= t ? 'right' : { got, want }; window.balo = id => ledgerBalanceAsOf(id, '2027-03-31');
    window.year = async (P) => { const L = (id, name, group) => ({ id, name, group, opening: 0 }); window.ONO = {};
      await put([], { items: P.items, warehouses: P.whs || [], mfg: { boms: P.boms || [], runs: [] }, led: [L('l_wage', 'Salaries', 'iexp'), L('l_wpay', 'Salary Payable', 'curl'), L('l_soft', 'Software', 'iexp'), ...(P.led || [])], ...(P.co || {}) }); if (P.set) await YX.set(P.set);
      for (const o of P.ops) { let r = 'ok'; if (o.k === 'v') state.vouchers.push(o.v); else if (window.YX && YX[o.k]) { r = await YX[o.k](o); if (r !== 'ok') return [o.k, o.d, r]; } else if (o.k === 'adj') state.stockAdjustments.push(o.a); else if (o.k === 'xf') state.stockTransfers.push(o.t);
        else if (o.k === 'order') { const m = o.party ? await mfjMake({ party: o.party, bomId: o.bom, qty: o.qty, start: o.start }) : await mfoMake({ bomId: o.bom, qty: o.qty, wh: defaultWarehouseId(), start: o.start }); if (!m || !m.id) return ['order', o.no, m]; ONO[o.no] = m.id; await mfoStep(m.id, 'ok'); await mfoStep(m.id, 'rel'); }
        else if (o.k === 'send') { const n = state.vouchers.length, q = o.L[0], i = state.items.find(x => x.id === q.itemId), a = stockValuation(i).closing; r = await mfjSend(ONO[o.no], o.L.map(l => ({ ...l, from: defaultWarehouseId() })), o.d); if (r !== true || iwState(i).sub !== q.q || stockValuation(i).closing !== a || state.vouchers.length !== n) return ['sent goods must stay ours and make no entry', o.no, r, iwState(i).sub]; } else { r = await mfoPost(ONO[o.no], o.op); if (typeof r === 'string' || !r) return [o.no, o.op.k, o.op.d, r]; } rbDataVersion++; }
      await rbSaveList(['vouchers', 'stockAdjustments', 'stockTransfers', 'mfg'], ''); return 'ok'; };
  });
  return k;
}
// one company: enter its year, then compare every book with the calculator
async function check(k, name, plan, more) { const { page, eq } = k;
  const B = new Books(); plan(B); B.ops.forEach((o, i) => { o.i = i; o.d = o.d || (o.v || o.a || o.t || o.op || {}).date || (o.op || {}).d || o.start; }); B.ops.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : a.i - b.i);
  console.log(`${name}: ${B.ops.length} operations in the year`);
  await eq('the whole year is entered', 'ok', P => year(P), { ops: B.ops, items: B.items, whs: B.whs, boms: B.boms, led: B.leds, co: B.co, set: B.set });
  await eq('trial balance: both sides equal', 0, () => r2(state.ledgers.reduce((s, l) => s + Math.round(balo(l.id) * 100), 0)));
  const want = {}; for (const l of ['l_cash', 'l_bank', 'l_cap', 'l_rent', 'c1', 'c2', 's1', 's2', 'l_wage', 'l_wpay', 'l_soft', ...(B.more || [])]) want[l] = c2(B.b[l] || 0);
  await eq('every ledger has the balance worked out separately', [], W => Object.entries(W).filter(([l, w]) => near(balo(l), w, .005) !== 'right').map(([l, w]) => [l, balo(l), w]), want);
  await eq('profit and loss', 'right', w => near(four()[0], w), B.profit);
  await eq('the Balance Sheet balances, in both layouts', [0, 0], () => four().slice(2));
  await eq('sales and purchases of the year', ['right', 'right'], w => [near(-balo('l_sale'), w[0], .005), near(balo('l_purc'), w[1], .005)], [B.sales - B.back, B.purch - B.pback]);
  await eq('the registers of sales, purchases and returns', [], w => ['Sales', 'Credit Note', 'Purchase', 'Debit Note'].map((t, i) => [t, r2(state.vouchers.filter(v => v.type === t && !v.cogsOf).reduce((s, v) => s + voucherAmount(v), 0)), w[i]]).filter(x => Math.abs(x[1] - x[2]) > .005), (B.reg || [B.sales, B.back, B.purch, B.pback]).map(c2));
  await eq('customers: open invoices agree with the ledger', ['right', 'right'], w => ['c1', 'c2'].map((c, i) => near(arpParty(ledgerOf(c), 'c').open.reduce((s, x) => s + x.amt, 0), Math.max(0, w[i]))), [B.b.c1 || 0, B.b.c2 || 0]);
  await eq('suppliers: open bills agree with the ledger', ['right', 'right'], w => ['s1', 's2'].map((c, i) => near(arpParty(ledgerOf(c), 's').open.reduce((s, x) => s + x.amt, 0), Math.max(0, -w[i]))), [B.b.s1 || 0, B.b.s2 || 0]);
  await eq('cash flow: opening money, change, closing money', ['right', 'right', 'right'], w => { const c = cashFlowData('2026-04-01', '2027-03-31'); return [near(c.openingCash, 550000), near(c.netChange, w), near(c.closingCash, c.actualCash)]; }, B.cash);
  // the bank statement: one line for every bank entry, three of March have not reached the bank yet
  const late = B.bank.filter(x => x.date >= '2027-03-25').slice(-3), seen = B.bank.filter(x => !late.includes(x)), end = c2(500000 + seen.reduce((s, x) => s + x.a, 0));
  await eq('bank: the statement and the books agree, with the entries still under way', [0, late.length], async ([S, end]) => { S.forEach(x => state.bankClears.push({ id: 'bc' + x.id, ledgerId: 'l_bank', voucherId: x.id, date: x.date, clearedDate: x.date })); const r = bankReconciliationSummary('l_bank', '2027-03-31', end); return [r.difference, r.outstandingDeposits.length + r.outstandingPayments.length]; }, [seen, end]);
  if (B.b.l_wage) await eq('wages: only March is still to be paid', 'right', w => near(-balo('l_wpay'), w), B.b.l_wage / 12);
  if (B.items.length) {
    await eq('every item: quantity and value', [], W => W.filter(([i, q, v]) => { const s = stockValuation(state.items.find(x => x.id === i), '2027-03-31'); return Math.abs(s.closing - q) > 1e-6 || Math.abs(s.value - v) > .05; }).map(([i, q, v]) => { const s = stockValuation(state.items.find(x => x.id === i)); return [i, s.closing, q, s.value, v]; }), Object.entries(B.S).map(([i, s]) => [i, s.q, s.v]));
    await eq('stock in the Balance Sheet: goods and work in progress, once', 'right', w => near(four()[1], w), B.stock + B.wipT);
    await eq('what the sold goods cost', 'right', w => near(mfoCogsRows('2026-04-01', '2027-03-31').reduce((s, x) => s + x.c, 0), w, .3), B.cogs - B.lostV);
  }
  if (B.boms) {
    await eq('work in progress: orders, ledger and calculator agree', ['right', 'right', 0], w => { const R = mfoWipRec('2026-04-01', '2027-03-31'), l = state.ledgers.find(x => x.name === 'Work in Progress'); return [near(R.T('close'), w), near(balo(l.id), w), R.gap]; }, B.wipT);
    await eq('finished goods: everything made went in at its cost', 'right', w => near(mfoS().ords.reduce((s, o) => s - mfoOps(o.id).filter(x => x.k === 'out').reduce((a, x) => a + x.amt, 0), 0), w), B.made);
    await eq('labour and overhead are taken out of the expenses once', 'right', w => near(-r2(state.ledgers.filter(l => /Absorbed$|Applied/.test(l.name)).reduce((s, l) => s + balo(l.id), 0)), w), B.abs);
  }
  if (B.whs) await eq('every warehouse has its goods, and together they are the stock', [], W => { const bad = []; for (const [i, w] of Object.entries(W)) { const R = stockByWarehouseForItem(state.items.find(x => x.id === i)); let t = 0; for (const [id, q] of Object.entries(w)) { const h = (R.find(r => r.warehouse.id === id) || { qty: 0 }).qty; t += h; if (Math.abs(h - q) > 1e-6) bad.push([i, id, h, q]); } if (Math.abs(t - stockValuation(state.items.find(x => x.id === i)).closing) > 1e-6) bad.push([i, 'all', t]); } return bad; }, Object.fromEntries(B.items.map(i => { const w = {}; ['w1', 'w2', 'w3'].forEach(x => w[x] = 0); B.ops.forEach(o => { if (o.k === 'v' && o.v.items) o.v.items.forEach(l => { if (l.itemId === i.id && l.warehouseId) w[l.warehouseId] += o.v.type === 'Purchase' ? l.qty : -l.qty; }); if (o.k === 'goods') { w.w1 -= o.q; w.w2 += o.q; } if (o.k === 'xf' && o.t.itemId === i.id) { w[o.t.fromWarehouseId] -= o.t.qty; w[o.t.toWarehouseId] += o.t.qty; } }); return [i.id, w]; })));
  await eq('opened again from the saved company: the same profit, stock and balance', true, async () => { const a = JSON.stringify(four()); await reopen(); return JSON.stringify(four()) === a; });
  if (more) await more(B);
}
module.exports = { Books, c2, day, MON, FROM, TO, wages, rent, LIST, start, check };
