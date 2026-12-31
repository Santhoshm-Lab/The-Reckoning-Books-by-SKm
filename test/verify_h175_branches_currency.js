// h175 — invoices, payments and bank lines in another currency; money, costs and goods between branches of one company;
// the way of paying; costs of a whole year; free questions in more languages. Every figure was worked out by hand.
const { kit } = require('./h145-kit');
(async () => {
  const k = await kit(process.argv[2]), { page, eq } = k;
  await page.evaluate(() => {
    window.D = (m, d) => `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; window.bal = id => r2(ledgerBalance(id)); window.nV = () => state.vouchers.length; window.byN = n => (state.ledgers.find(l => l.name === n) || {}).id; window.balN = n => byN(n) ? bal(byN(n)) : 0;
    window.ME = null; window.as = (id, role) => { ME = ME || currentUser; currentUser = id ? { ...ME, id, name: 'Person ' + id, username: id, role } : ME; gvMemo.k = ''; };
    window.INV = (d, no, usd, rate, x) => JV(d, 'x_us', 'l_sale', usd * rate, { type: 'Sales', id: 'i' + no, invNo: no, currency: 'usd', fxRate: rate, foreignAmount: usd, narration: 'Invoice ' + no, ...x });
    window.fx = async (V, items) => { as(); await shop(items || [], V || []); [['x_us', 'Harbor Foods Inc', 'sundeb'], ['x_sp', 'Lakeside Parts LLC', 'sundcr'], ['x_eur', 'Rhein Handel', 'sundeb']].forEach(([id, name, group]) => { if (!ledgerOf(id)) state.ledgers.push({ id, name, group, opening: 0, currency: id === 'x_eur' ? 'eur' : 'usd' }); }); if (!ledgerOf('x_bk')) state.ledgers.push({ id: 'x_bk', name: 'Dollar Account', group: 'bank', opening: 0, currency: 'usd' }); if (!ledgerOf('x_in')) state.ledgers.push({ id: 'x_in', name: 'Main Bank', group: 'bank', opening: 0 }); await saveLedgers(); state.costCategories = [{ id: 'cat', name: 'Branch' }]; state.costCenters = [{ id: 'cA', name: 'Chennai', categoryId: 'cat' }, { id: 'cB', name: 'Madurai', categoryId: 'cat' }, { id: 'cC', name: 'Salem', categoryId: 'cat' }]; await rbSaveList(['costCategories', 'costCenters']); enS().fxr = []; enS().ibx = []; acxS().open = {}; state.bankClears = []; await gvSave(); rbDataVersion++; gvMemo.k = ''; };
    window.line = (bank, L) => { acxS().open[bank] = { at: String(Math.random()), L: L.map(([d, t, s, a, b, r]) => acxPack({ date: d, desc: t, side: s, amount: a, ref: r || '', balance: b == null ? null : b })) }; gvMemo.k = ''; };
    window.key = (bank, i) => acxLineKey(acxLine(acxOpenOf(bank)[i])); window.st = bank => fxLines(bank).map(r => r.st);
  });

  console.log('An invoice in another currency, paid at another rate');
  await page.evaluate(async () => { await fx([INV(D(10, 1), 'US-1', 1000, 83)]); });
  await eq('the receivable is 83,000', 83000, () => bal('x_us'));
  await eq('it is open with 1,000 in its own currency', [['US-1', 1000, 83, false]], () => fxOpen().map(o => [o.no, o.fa, o.rate, o.adv]));
  await eq('before posting the plan names the invoice, the rate and the difference', [84, 1000, [['US-1', 1000, 0]], 0], () => { const P = fxPlan({ bank: 'x_in', l: 'x_us', fa: '1,000', base: '84000', dir: 'in' }); return [P.rate, P.gain, P.inv.map(o => [o.no, o.take, o.rest]), P.adv]; });
  await eq('payment: bank 84,000, customer at zero, gain 1,000', [84000, 0, -1000], async () => { window.r1 = await fxSettle({ bank: 'x_in', l: 'x_us', fa: 1000, base: 84000, dir: 'in', date: D(12, 1) }); return [bal('x_in'), bal('x_us'), balN('Foreign Exchange Gain/Loss (Realized)')]; });
  await eq('the exchange report of the app has nothing left to book', 0, () => realizedForexGainLossReport().rows.length);
  await eq('a second booking of the same difference is refused', [false, -1000], async () => [await fxGainPost('x_us'), balN('Foreign Exchange Gain/Loss (Realized)')]);
  await eq('nothing is open any more', 0, () => fxOpen().length);
  await eq('trial balance is zero', 0, () => r2(state.ledgers.reduce((s, l) => s + ledgerBalance(l.id), 0)));

  console.log('Parts, several invoices, advances, charges, losses, refunds');
  await page.evaluate(async () => { await fx([INV(D(9, 1), 'US-1', 1000, 80), INV(D(10, 1), 'US-2', 500, 82)]); });
  await eq('400 of 1,000: 600 stays open, gain 400 × 4 = 1,600', [600, 500, -1600], async () => { await fxSettle({ bank: 'x_in', l: 'x_us', fa: 400, base: 33600, dir: 'in', date: D(11, 1) }); const O = fxOpen(); return [O[0].fa, O[1].fa, balN('Foreign Exchange Gain/Loss (Realized)')]; });
  await eq('800 at 81 settles the first and 200 of the second: 600 − 200 = 400 more', [[['US-2', 300]], -2000], async () => { await fxSettle({ bank: 'x_in', l: 'x_us', fa: 800, base: 64800, dir: 'in', date: D(11, 5) }); return [fxOpen().map(o => [o.no, o.fa]), balN('Foreign Exchange Gain/Loss (Realized)')]; });
  await eq('500 for an open 300: 200 is an advance', [[['', 200, true]], 200], async () => { const P = fxPlan({ bank: 'x_in', l: 'x_us', fa: 500, base: 42000, dir: 'in' }); await fxSettle({ bank: 'x_in', l: 'x_us', fa: 500, base: 42000, dir: 'in', date: D(11, 9) }); return [fxOpen().map(o => [o.no, o.fa, o.adv]), P.adv]; });
  await eq('the next invoice uses the advance', [[['US-3', 100]]], async () => { state.vouchers.push(INV(D(12, 1), 'US-3', 300, 85)); await saveVouchers(); gvMemo.k = ''; return [fxOpen().map(o => [o.no, o.fa])]; });
  await page.evaluate(async () => { await fx([INV(D(10, 1), 'US-1', 1000, 83)]); });
  await eq('charges stand alone: bank 83,500, charges 500, gain 1,000', [83500, 500, -1000, 0], async () => { await fxSettle({ bank: 'x_in', l: 'x_us', fa: 1000, base: 83500, ch: 500, dir: 'in', date: D(12, 1) }); return [bal('x_in'), balN('Bank Charges'), balN('Foreign Exchange Gain/Loss (Realized)'), bal('x_us')]; });
  await page.evaluate(async () => { await fx([JV(D(10, 1), 'l_rent', 'x_sp', 41000, { type: 'Purchase', id: 'b1', narration: 'Bill LP-9', invNo: 'LP-9', currency: 'usd', fxRate: 82, foreignAmount: 500 })]); });
  await eq('a bill of 500 at 82, paid at 85: loss 1,500', [1500, 0, -42500], async () => { await fxSettle({ bank: 'x_in', l: 'x_sp', fa: 500, base: 42500, dir: 'out', date: D(12, 1) }); return [balN('Foreign Exchange Gain/Loss (Realized)'), bal('x_sp'), bal('x_in')]; });
  await page.evaluate(async () => { await fx([INV(D(10, 1), 'US-1', 1000, 83)]); });
  await eq('money back to the customer opens the invoice amount again', [[['', 250]], 21000], async () => { await fxSettle({ bank: 'x_in', l: 'x_us', fa: 1000, base: 84000, dir: 'in', date: D(11, 1) }); await fxSettle({ bank: 'x_in', l: 'x_us', fa: 250, base: 21000, dir: 'out', date: D(11, 20) }); return [fxOpen().map(o => [o.no, o.fa]), bal('x_us')]; });

  console.log('What is refused');
  await page.evaluate(async () => { await fx([INV(D(10, 1), 'US-1', 1000, 83)]); });
  for (const [t, v, w] of [['no amount', { fa: 0, base: 1 }, 'Enter the amount in the currency of the invoice'], ['no bank amount', { fa: 5, base: 0 }, 'Enter the amount at the bank'], ['letters', { fa: 'abc', base: 5 }, 'Enter the amount in the currency of the invoice'], ['negative charges', { fa: 5, base: 400, ch: -1 }, 'Enter the charges'], ['a customer without a currency', { l: 'l_cust', fa: 5, base: 400 }, 'Choose a customer or supplier with another currency'], ['a bank with another currency', { l: 'x_eur', bank: 'x_bk', fa: 5, rate: 90 }, 'The bank account has another currency than the invoice'], ['no rate at a currency account', { bank: 'x_bk', fa: 5 }, 'Enter the rate']])
    await eq(t, w, v => fxPlan({ bank: 'x_in', l: 'x_us', dir: 'in', ...v }).bad, v);
  await eq('a locked month', [true, 1], async () => { currentCompany.lockDate = D(10, 31); const r = await fxSettle({ bank: 'x_in', l: 'x_us', fa: 1000, base: 84000, dir: 'in', date: D(10, 20) }); currentCompany.lockDate = ''; return [/locked/i.test(r), nV()]; });
  await eq('a write that fails leaves payment, difference and ledger out', [true, 1, 83000, 0], async () => { __fsDeny = true; const r = await fxSettle({ bank: 'x_in', l: 'x_us', fa: 1000, base: 84000, dir: 'in', date: D(12, 1) }); __fsDeny = false; return [typeof r === 'string', nV(), bal('x_us'), bal('x_in')]; });

  console.log('Rates with a source');
  await eq('a rate needs a source', 'Say where the rate comes from', () => fxRateAdd({ cur: 'usd', r: 84, d: D(12, 1) }));
  await eq('a rate of a future day is refused', 'A rate of a day that has not come cannot be entered', () => fxRateAdd({ cur: 'usd', r: 84, d: '2027-01-05', src: 'cb' }));
  await eq('stored with who and where from', [84, 'cb', 'ok', true], async () => { await fxRateAdd({ cur: 'usd', r: '84', d: D(12, 1), src: 'cb' }); const r = fxRate('usd', D(12, 3)); return [r.r, r.src, r.st, !!r.by]; });
  await eq('it counts for 7 days and not before its day', [true, false, false], () => [!!fxRate('usd', D(12, 8)), !!fxRate('usd', D(12, 9)), !!fxRate('usd', D(11, 30))]);
  await eq('a rate far away has to be confirmed', [true, true], async () => [/away from the rate/.test(await fxRateAdd({ cur: 'usd', r: 8.4, d: D(12, 2), src: 'bank' })), !!(await fxRateAdd({ cur: 'usd', r: 95, d: D(12, 2), src: 'bank', far: 1 })).id]);
  await eq('a payment far from the approved rate has to be confirmed', true, async () => /away from the approved rate/.test(await fxSettle({ bank: 'x_in', l: 'x_us', fa: 1000, base: 70000, dir: 'in', date: D(12, 1) })));
  await eq('with two people a rate waits for the other person', ['wait', false, 'ok'], async () => { gvB().pol.push({ id: 'p9', v: 9, from: D(1, 1), maker: 'yes', levels: {}, at: gvNow() }); gvMemo.k = ''; const r = await fxRateAdd({ cur: 'eur', r: 91, d: D(12, 1), src: 'cb' }); const own = await fxRateOk(r.id, true); as('u2', 'admin'); await fxRateOk(r.id, true); as(); return [r.st === 'ok' ? 'wait' : r.st, own, enS().fxr.find(x => x.id === r.id).st]; });

  console.log('Lines of a dollar account');
  await page.evaluate(async () => { const P = (d, usd, rate, id, l) => JV(d, 'x_bk', l || 'x_us', usd * rate, { type: 'Receipt', id, currency: 'usd', fxRate: rate, foreignAmount: usd, narration: 'Receipt ' + id }); await fx([INV(D(10, 1), 'US-1', 1000, 83), INV(D(10, 2), 'US-2', 700, 83), P(D(11, 3), 250, 84, 'r1'), P(D(11, 10), 90, 84, 'r2'), P(D(11, 11), 90, 84, 'r3'), P(D(11, 18), 30, 84, 'r4'), P(D(11, 19), 45, 84, 'r5')]);
    line('x_bk', [[D(11, 4), 'WIRE HARBOR FOODS', 'in', 250, 250], [D(11, 11), 'WIRE', 'in', 90, 340], [D(11, 20), 'WIRE HARBOR FOODS INC', 'in', 75, 415], [D(11, 25), 'HARBOR FOODS INC INV US-2', 'in', 700, 1115], [D(11, 26), 'ACCOUNT FEE', 'out', 5, 1110], [D(11, 26), 'ACCOUNT FEE', 'out', 5, 1110]]); });
  await eq('one entry, more than one, a set, an invoice, nothing, twice', ['one', 'many', 'set', 'inv', 'new', 'dup'], () => st('x_bk'));
  await eq('a line with two possible entries is not joined', [false, 0], async () => [await fxTake('x_bk', key('x_bk', 1)), state.bankClears.length]);
  await eq('an equal amount in dollars is ticked once', [true, 1, 'usd'], async () => [await fxTake('x_bk', key('x_bk', 0)), state.bankClears.length, state.bankClears[0].fx]);
  await eq('worksheet: 505 in the books, less 255 not at the bank, plus 860 not in the books = 1,110', [505, 255, 860, 1110, 1110, 0], () => { const X = fxSheet('x_bk'); return [X.book, X.a, X.b, X.exp, X.st, X.diff]; });
  await eq('two entries together make one line', [true, 3], async () => [await fxTake('x_bk', key('x_bk', 1)), state.bankClears.length]);
  await eq('the invoice named in the line is settled and the line is gone', [[['US-1', 495]], 4, 3], async () => { const n = nV(), r = await fxSettle({ bank: 'x_bk', key: key('x_bk', 1), l: 'x_us', inv: ['iUS-2'], fa: 700, rate: 85, dir: 'in', date: D(11, 25) }); return [r.id ? fxOpen().filter(o => o.d === D(10, 1)).map(o => [o.no, o.fa]).concat() : r, state.bankClears.length, acxOpenOf('x_bk').length]; });
  await eq('an amount that is not the amount of the line is refused', true, async () => { line('x_bk', [[D(11, 27), 'HARBOR FOODS INC', 'in', 100, null, 'A77']]); return /not the amount of the line/.test(await fxSettle({ bank: 'x_bk', key: key('x_bk', 0), l: 'x_us', fa: 101, rate: 85, dir: 'in', date: D(11, 27) })); });
  await eq('the same line read again is known', ['used'], async () => { await fxSettle({ bank: 'x_bk', key: key('x_bk', 0), l: 'x_us', fa: 100, rate: 85, dir: 'in', date: D(11, 27) }); line('x_bk', [[D(11, 27), 'HARBOR FOODS INC', 'in', 100, null, 'A77']]); return st('x_bk'); });

  console.log('A payment for one certain invoice');
  await page.evaluate(async () => { await fx([INV(D(9, 1), 'US-1', 1000, 80), INV(D(10, 1), 'US-2', 500, 82)]); });
  await eq('US-2 is settled at 85: gain 500 × 3 = 1,500, not 500 × 5; US-1 stays open', [[['US-1', 1000]], -1500, 80000], async () => { await fxSettle({ bank: 'x_in', l: 'x_us', inv: 'iUS-2', fa: 500, base: 42500, dir: 'in', date: D(11, 1) }); return [fxOpen().map(o => [o.no, o.fa]), balN('Foreign Exchange Gain/Loss (Realized)'), bal('x_us')]; });
  await eq('the list of open bills says the same', [['iUS-1', 80000]], () => partyOutstandingInvoices('x_us').filter(i => i.remaining > 0.004).map(i => [i.voucherId, i.remaining]));
  await page.evaluate(async () => { await fx([INV(D(9, 1), 'US-1', 1000, 80), INV(D(10, 1), 'US-2', 500, 82)]); });
  await eq('at a loss: 500 × (81 − 82) = −500, and the bills agree', [500, [['iUS-1', 80000]]], async () => { await fxSettle({ bank: 'x_in', l: 'x_us', inv: 'iUS-2', fa: 500, base: 40500, dir: 'in', date: D(11, 1) }); return [balN('Foreign Exchange Gain/Loss (Realized)'), partyOutstandingInvoices('x_us').filter(i => i.remaining > 0.004).map(i => [i.voucherId, i.remaining])]; });
  await eq('an invoice of somebody else is refused', 'This invoice is not open for this customer or supplier', () => fxPlan({ bank: 'x_in', l: 'x_eur', inv: 'iUS-1', fa: 5, base: 400, dir: 'in' }).bad);

  console.log('Between branches: money');
  await page.evaluate(async () => { await fx([JV(D(4, 1), 'x_in', 'l_cap', 200000)]); window.PL = () => r2(state.ledgers.filter(l => ['sales', 'dinc', 'iinc', 'purch', 'dexp', 'iexp'].includes(bucketOf(l))).reduce((s, l) => s + ledgerBalance(l.id), 0)); window.S0 = v => ibNew({ k: 'money', a: 'cA', b: 'cB', d: D(12, 1), amt: 50000, la: 'x_in', lb: 'l_cash', ...v }); gvMemo.k = ''; });
  await eq('50,000 leaves Chennai: on the way, no income', [150000, 50000, 0, 'sent'], async () => { window.x = await S0(); return [bal('x_in'), balN('Inter-branch Transfers'), PL(), ibGet(x.id).st]; });
  await eq('nobody owes anything before it arrives', [], () => ibNet());
  await eq('it arrives in Madurai: transfer ledger at zero, no income', [100000, 0, 0, 'done'], async () => { await ibGot(x.id, { amt: 50000, d: D(12, 2) }); return [bal('l_cash'), balN('Inter-branch Transfers'), PL(), ibGet(x.id).st]; });
  await eq('the balances are each other’s mirror', [['Chennai', 50000, 0, 50000], ['Madurai', 0, 50000, -50000], ['Salem', 0, 0, 0]], () => ibBals().map(r => [r.b.name, r.rec, r.pay, r.net]));
  await eq('each side carries its branch', ['cA', 'cB'], () => state.vouchers.filter(v => v.ib === x.id).map(v => v.costCenterId));
  await eq('nothing disagrees', [], () => ibCheck());
  await eq('money back lowers the balance: 50,000 − 20,000', [30000, 'cA'], async () => { const y = await S0({ a: 'cB', b: 'cA', amt: 20000, la: 'l_cash', lb: 'x_in', d: D(12, 3) }); await ibGot(y.id, { amt: 20000, d: D(12, 3) }); const n = ibNet(); return [n[0].a, n[0].t]; });

  console.log('Between branches: parts, differences, reversals');
  await eq('30,000 first, then more than the rest is refused', [30000, true, 'sent'], async () => { window.y = await S0({ doc: 'BT-7' }); await ibGot(y.id, { amt: 30000, d: D(12, 4) }); const r = await ibGot(y.id, { amt: 20001, d: D(12, 5) }); return [ibGet(y.id).got, /More than what is on the way/.test(r), ibGet(y.id).st]; });
  await eq('the same document again is refused', 'This document number was used already for these branches', () => S0({ doc: 'bt-7' }));
  await eq('19,900 and nothing more: a difference of 100', ['diff', 100, true], async () => { await ibGot(y.id, { amt: 19900, d: D(12, 5), last: 1 }); return [ibGet(y.id).st, balN('Inter-branch Transfers'), ibCheck().some(c => /amounts differ/.test(c.t))]; });
  await eq('settling needs a reason', 'Write a reason first', () => ibFix(y.id, { how: 'led', l: 'l_rent', d: D(12, 6) }));
  await eq('settled as a cost: ledger at zero, cost 100', ['done', 0, 100], async () => { const p = PL(); await ibFix(y.id, { how: 'led', l: 'l_rent', d: D(12, 6), why: 'bank fee' }); return [ibGet(y.id).st, balN('Inter-branch Transfers'), r2(PL() - p)]; });
  await eq('taken back: every ledger as before, the entries stay', [true, true, 'gone'], async () => { const b = () => state.ledgers.map(l => [l.id, bal(l.id)]).filter(q => q[1]); const was = JSON.stringify(b()), n = nV(), z = await S0({ amt: 7000 }); await ibGot(z.id, { amt: 7000, d: D(12, 7) }); await ibUndo(z.id, 'typed twice'); return [JSON.stringify(b()) === was, nV() === n + 4, ibGet(z.id).st]; });
  await eq('a second press saves nothing', ['This transfer is saved already', 1], async () => { const n = enS().ibx.length; await S0({ op: 'same', amt: 5 }); const r = await S0({ op: 'same', amt: 5 }); return [r, enS().ibx.length - n]; });
  await eq('a write that fails leaves no transfer and no entry', [true, 0, 0], async () => { const n = enS().ibx.length, m = nV(); __fsDeny = true; const r = await S0({ amt: 11 }); __fsDeny = false; return [typeof r === 'string', enS().ibx.length - n, nV() - m]; });
  for (const [t, v, w] of [['the same branch twice', { b: 'cA' }, 'Choose two different branches'], ['a cost centre that is no branch', { b: 'zz' }, 'Choose both branches'], ['zero', { amt: 0 }, 'Enter the amount'], ['a cost ledger for money', { la: 'l_rent' }, 'The sender needs a bank or cash ledger'], ['a tomorrow date', { d: '2027-01-02' }, 'The date has not come yet']]) await eq(t, w, v => S0(v), v);

  console.log('Between branches: costs, currency, goods');
  await eq('a shared cost moves; the total stays', [0, -4000, 4000], async () => { state.vouchers.push(PAY(D(12, 8), 'l_rent', 'l_cash', 10000, { costCenterId: 'cA' })); await saveVouchers(); gvMemo.k = ''; const p = PL(), f = id => ibFig({ from: D(4, 1), to: D(12, 31) }).find(r => r.b.id === id).exp, a = f('cA'), b = f('cB'); const s = await S0({ k: 'share', la: 'l_rent', lb: 'l_rent', amt: 4000, d: D(12, 8) }); await ibGot(s.id, { amt: 4000, d: D(12, 8) }); return [r2(PL() - p), r2(f('cA') - a), r2(f('cB') - b)]; });
  await eq('200 dollars at 84 = 16,800', [16800, 200], async () => { const s = await S0({ cur: 'usd', fa: 200, rate: 84, amt: '' }); return [s.amt, state.vouchers.find(v => v.ib === s.id).foreignAmount]; });
  await eq('goods at cost: 10 × 10 = 100, no entry in the books', [100, 100, 'cC'], async () => { await fx([], [IT('w', { openingQty: 100, openingRate: 10 })]); state.warehouses = [{ id: 'wh_main', name: 'Main', active: true, branch: 'Chennai' }, { id: 'w2', name: 'Second', active: true, branch: 'Salem' }]; await rbSaveList(['warehouses']); const n = nV(), t = await iwXfAsk({ itemId: 'w', q: 10, from: 'wh_main', to: 'w2', d: D(12, 9) }); await iwXfSend(t.id, D(12, 9)); await iwXfGet(t.id, { q: 10, d: D(12, 10) }); gvMemo.k = ''; const G = ibGoods(), N = ibNet(); return [G[0].v, nV() === n ? N[0].a : -1, N[0].o]; });
  await eq('an approval by another person comes first', ['ask', 0, true, 'sent'], async () => { await fx([JV(D(4, 1), 'x_in', 'l_cap', 9000)]); gvB().pol.push({ id: 'p10', v: 10, from: D(1, 1), maker: 'yes', apprAbove: 1000, levels: {}, at: gvNow() }); gvMemo.k = ''; const s = await S0({ amt: 5000 }), st = s.st, b = balN('Inter-branch Transfers'), own = await ibOk(s.id, true); as('u2', 'admin'); await ibOk(s.id, true); as(); return [st, b, /Someone else/.test(own), ibGet(s.id).st]; });

  console.log('The way of paying');
  await page.evaluate(async () => { gvB().pol = []; await fx([PAY(D(9, 1), 'l_rent', 'x_in', 900, { narration: 'Rent by cheque 551' }), PAY(D(10, 1), 'l_rent', 'x_in', 900, { narration: 'Rent by cheque 552' }), PAY(D(11, 1), 'l_rent', 'x_in', 900, { narration: 'Rent by cheque 553' })]); });
  for (const [t, w] of [['Paid rent 900 by cheque', 'chq'], ['Paid rent 900 with gpay', 'upi'], ['Paid rent 900 by credit card', 'card'], ['Paid rent 900 cash', 'cash'], ['Paid rent 900 by neft', 'bank']]) await eq(t, [w, 'said'], t => { const r = gvFrom(t); return [r.sg.pm.m, r.sg.pm.by]; }, t);
  await eq('not said: the last three were cheques', ['chq', 'past', 3, true], () => { const r = gvFrom('Paid rent 900'); return [r.sg.pm.m, r.sg.pm.by, r.sg.pm.n, r.sg.asm.length > 0]; });
  await eq('said cash: the cash ledger is used', 'l_cash', () => gvFrom('Paid rent 900 cash').sg.act.lines[1][0]);
  await eq('cash above 10,000 in India: a warning and another way', [true, true], () => { const s = gvFrom('Paid rent 12000 cash').sg; return [s.miss.some(m => /10,000/.test(m)), s.alt.some(a => a.mon)]; });

  console.log('Costs of a whole year');
  await page.evaluate(async () => { await fx([PAY(D(11, 1), 'l_rent', 'x_in', 12000, { id: 'ins', narration: 'Annual insurance of the shop' }), PAY(D(11, 2), 'l_rent', 'x_in', 12000, { id: 'no', narration: 'Rent November' })]); });
  await eq('only the yearly cost is suggested', ['ins'], () => enIdeas().map(s => s.vid0));
  await eq('12 months: 11,000 moves to prepaid costs', [11000, 13000, 0], async () => { await markVoucherPrepaid('ins', 12); gvMemo.k = ''; return [balN('Prepaid Expenses'), bal('l_rent'), enIdeas().length]; });

  console.log('Hints for the review');
  await eq('one entry without the cost centre that all others have', [1, ['z']], async () => { await fx([1, 2, 3, 4, 5].map(m => PAY(D(m + 4, 3), 'l_rent', 'x_in', 100, { costCenterId: 'cA' })).concat(PAY(D(12, 3), 'l_rent', 'x_in', 100, { id: 'z' }))); const F = gvMore().filter(f => f.id.startsWith('cc:')); return [F.length, F[0].vs]; });
  await eq('a large journal without a note', 1, async () => { await fx([1, 2, 3].map(n => PAY(D(12, n), 'l_rent', 'x_in', 100)).concat(JV(D(12, 3), 'x_in', 'l_cap', 90000, { narration: '' }))); return gvMore().filter(f => f.id.startsWith('mov:')).length; });

  console.log('Questions in more languages');
  await page.evaluate(async () => { await fx([JV(D(12, 3), 'l_cash', 'l_sale', 700, { type: 'Sales' }), JV(D(11, 3), 'l_cash', 'l_sale', 300, { type: 'Sales' }), PAY(D(11, 4), 'l_rent', 'l_cash', 120), INV(D(10, 1), 'US-1', 1000, 83)]); await fxSettle({ bank: 'x_in', l: 'x_us', fa: 1000, base: 84000, dir: 'in', date: D(12, 1) }); });
  for (const [l, q, w] of [['ta', 'இந்த மாதம் விற்பனை எவ்வளவு', '700'], ['hi', 'पिछले महीने का खर्च', '120'], ['ar', 'مصروفات الشهر الماضي', '120'], ['ru', 'расходы за прошлый месяц', '120'], ['en', 'pona maasam selavu evlo', '120'], ['hi', 'नवंबर की बिक्री', '300'], ['ru', 'продажи в ноябре', '300'], ['ta', 'நவம்பர் விற்பனை', '300'], ['ar', 'مبيعات نوفمبر', '300'], ['ru', 'курсовая разница в этом месяце', '1,000'], ['en', 'exchange gain this month', '1,000']])
    await eq(`${l}: ${q}`, true, ([l, q, w]) => { rbLang = l; const a = abAnswer(q); rbLang = 'en'; return new RegExp('(^|[^\\d,])' + w + '(\\.00)?([^\\d]|$)').test(String(a.text)) ? true : a.text; }, [l, q, w]);
  await eq('a follow-up keeps the subject in Russian', true, () => { rbLang = 'ru'; const a = abAnswer('продажи в этом месяце'), b = abAnswer('а в прошлом месяце', a.ctx); rbLang = 'en'; return /300/.test(b.text) ? true : b.text; });
  await eq('salaries are not told to a person without the right', [false, false, false], async () => { state.employees = [{ id: 'e1', name: 'Divya Raman', basic: 48765 }]; state.salaryVouchers = [{ id: 's1', employeeId: 'e1', month: '2026-12', gross: 48765, netPay: 48765, unpaid: true }]; rbDataVersion++; as('u3', 'user'); currentCompany.teamMembers = { u3: { permissions: { payroll: 'hidden', reports: 'view' } } }; const out = []; for (const q of ['salary this month', 'வேதனம் இந்த மாதம்', 'वेतन इस महीने']) { const a = await abAnswer(q); out.push(/48,?765/.test(JSON.stringify(a))); } delete currentCompany.teamMembers; as(); state.employees = []; state.salaryVouchers = []; rbDataVersion++; return out; });
  await eq('a plain question about salaries gets the pay slips', true, async () => { state.salaryVouchers = [{ id: 's1', employeeId: 'e1', month: '2026-12', gross: 48765, netPay: 48765, unpaid: true }]; rbDataVersion++; const a = await abAnswer('salary this month'); state.salaryVouchers = []; rbDataVersion++; return /48,765/.test(JSON.stringify(a)); });
  await eq('questions the books answered before keep their answer', [null, null, null, null], () => ['Am I over budget on salaries?', 'rent plus salaries this year', 'What is payroll?', 'How many employees are on payroll?'].map(q => enReply(q)));
  await eq('a question never posts anything', 0, () => { const n = nV(); ['वेतन इस महीने', 'work in progress', 'exchange gain', 'which branch owes'].forEach(q => abAnswer(q)); return nV() - n; });

  console.log('The policy');
  await eq('trying a rule changes nothing', [true, 0], () => { const n = gvB().pol.length, s = enPolSim({ apprAbove: 1000 }); return [s.ap >= 1, gvB().pol.length - n]; });
  await eq('no assistant can be set to post without a person', [true, true], async () => { await gvPolSave({ levels: { book: 4 }, why: 'try' }); gvMemo.k = ''; return [gvLv('book') < 4, enL4().on === false]; });
  await eq('the governance report holds the version, the ban list and the history', [true, true, true], () => { const R = enGovRows(), h = p => R.filter(r => r[0] === p).length; return [h('Policy version') >= 1, h('Never allowed') === 6, h('History') === gvB().log.length]; });
  await eq('the check of the books names a transfer entry that was taken out', ['ok', 'bad'], async () => { await fx([JV(D(4, 1), 'x_in', 'l_cap', 90000)]); const x = await ibNew({ k: 'money', a: 'cA', b: 'cB', d: D(12, 20), amt: 100, la: 'x_in', lb: 'l_cash' }), st = () => { gvMemo.k = ''; return enCheckAll().find(r => r.k === 'ib').st; }, a = st(); state.vouchers = state.vouchers.filter(v => v.id !== x.va); rbDataVersion++; return [a, st()]; });
  await k.done();
})().catch(e => { console.log('CRASH', e.stack || e); process.exit(1); });
