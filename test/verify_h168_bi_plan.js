// h168: Business Intelligence, looking ahead: cash forecast, budget, "what if", briefing and risks. Expected values are worked out by hand.
const { kit } = require('./h145-kit');
(async () => {
  const { page, done, eq, ok } = await kit(process.argv[2]);
  await page.evaluate(() => {
    window.R2 = x => x == null ? null : Math.round(x * 100) / 100; window.B = f => bixRun(f); window.X = (id, name, group, x) => ({ id, name, group, opening: 0, ...x }); window.set = (v, i, id) => { v.entries[i].ledgerId = id; return v; };
    window.S2 = () => [X('s2', 'Supplier Two', 'sundcr', { partyType: 'supplier' })];
    window.REPT = { id: 'r1', active: true, name: 'Shop rent', type: 'Payment', amount: 2000, freq: 'monthly', frequency: 'monthly', nextDueDate: '2027-01-01', entries: [{ ledgerId: 'l_rent', dr: 2000, cr: 0 }, { ledgerId: 'l_bank', dr: 0, cr: 2000 }] };
    // 10,000 in the bank, bills of 8,000 (due 9 January) and 12,000 (due 14 January), rent of 2,000 on the first of each month
    window.CASH = o => shop([IT('a', { name: 'Alpha' })], [BUY('2026-12-10', 'a', 80, 100), set(BUY('2026-12-15', 'a', 120, 100), 1, 's2')], { op: { l_bank: 10000, l_cash: 0, l_cap: -10000 }, led: S2(), co: { recurringTemplates: [REPT], ...o } });
    window.F = (sc, d, x) => B(() => { const f = bixFc(sc, d, x); return { open: f.open, inn: f.inn, out: f.out, close: f.close, low: [f.low.d, f.low.v], short: f.short ? f.short.d : null, need: f.need }; });
  });

  // ---------- 1. cash forecast ----------
  await page.evaluate(() => CASH());
  await eq('30 days: 10,000 − 2,000 − 8,000 − 12,000 = −12,000, short on 14 January, 12,000 missing', { open: 10000, inn: 0, out: 22000, close: -12000, low: ['2027-01-14', -12000], short: '2027-01-14', need: 12000 }, () => F('exp', 30));
  await eq('7 days: nothing is due yet, the cash stays 10,000', { open: 10000, inn: 0, out: 0, close: 10000, low: ['2026-12-23', 10000], short: null, need: 0 }, () => F('exp', 7));
  await eq('90 days: rent of February and March as well, −16,000', [-16000, 26000], () => { const f = F('exp', 90); return [f.close, f.out]; });
  await eq('The kinds stay apart: bills 20,000 are confirmed, rent 2,000 is scheduled, nothing else', { conf: 20000, sched: 2000 }, () => B(() => Object.fromEntries(Object.entries(bixFc('exp', 30).kinds).map(([k, o]) => [k, o.out]).sort())));
  await eq('A wished safety of 5,000 makes the need 17,000', 17000, () => { bixS().cash.buf = 5000; rbDataVersion++; const n = F('exp', 30).need; bixS().cash.buf = 0; rbDataVersion++; return n; });
  await eq('An own payment in of 15,000 on 10 January moves the gap to 1 March', ['2027-03-01', -1000, 15000], () => { const f = F('own', 90, { late: 0, sales: 0, cost: 0, extra: [{ d: '2027-01-10', a: 15000, n: 'New loan' }] }); return [f.short, f.close, f.inn]; });
  await eq('An own entry with a day that does not exist or in the past is left out', -12000, () => F('own', 30, { extra: [{ d: '2027-02-31', a: 9000 }, { d: '2026-12-01', a: 9000 }] }).close);
  await eq('Open and close of every step fit together, for all six lengths', [], () => B(() => BIX_HZ.filter(([, , d]) => { const f = bixFc('exp', d), s = bixFcSteps(f); return s[0].open !== f.open || s[s.length - 1].close !== f.close || s.some((x, i) => i && x.open !== s[i - 1].close) || s.some(x => R2(x.open + x.inn - x.out) !== x.close); }).map(x => x[0])));
  await eq('The forecast writes nothing: vouchers and balances are the same', true, () => { const a = JSON.stringify([state.vouchers, state.ledgers, state.items]); ['exp', 'best', 'worst', 'stress'].forEach(k => F(k, 365)); return a === JSON.stringify([state.vouchers, state.ledgers, state.items]); });
  await eq('The forecast of the page is the cash plan the app already had', true, () => B(() => BIX_HZ.every(([, , d]) => Math.abs(bixFc('exp', d).close - rbCashOn(addDays(aiToday(), d))) < 0.02)));
  await page.evaluate(() => shop([IT('a', { name: 'Alpha' })], [BUY('2026-12-01', 'a', 100, 10), SELL('2026-12-10', 'a', 50, 200)], { op: { l_bank: 10000, l_cash: 0, l_cap: -10000 } }));
  await eq('An open invoice of 10,000 comes in once: the likely part on the due day, the rest 120 days later', [10000, 2], () => B(() => { const L = bixFc('exp', 365).ev.filter(e => e.src === 'open'); return [R2(L.reduce((s, e) => s + e.amt, 0)), new Set(L.map(e => e.d)).size]; }));
  await eq('The stress case brings the money of customers 30 days later', 30, () => B(() => { const d = sc => bixFc(sc, 365).ev.find(e => e.src === 'open').d; return Math.round((new Date(d('stress')) - new Date(d('exp'))) / 864e5); }));
  await page.evaluate(() => shop([IT('a')], [BUY('2026-04-02', 'a', 10, 100), PAY('2026-10-01', 'l_supp', 'l_bank', 600), REC('2026-10-20', 'l_bank', 'l_cap', 900), PAY('2026-11-01', 'l_supp', 'l_bank', 100)], { op: { l_bank: 5000, l_cash: 0, l_cap: -5000 } }));
  await eq('Was the plan right? From 2 October (4,400) to 1 November the books show 5,200, the difference to the plan is given', [['2026-10-02', 4400, 5200, true]], () => B(() => bixBack(30, 1).map(x => [x.cut, x.open, x.real, Math.abs(x.plan - x.real - x.err) < 0.01])));

  // ---------- 2. budgets ----------
  const BUD = b => page.evaluate(b => shop([], [PAY('2026-04-30', 'l_rent', 'l_bank', 6000), PAY('2026-12-05', 'l_rent', 'l_bank', 4000)], { co: { budgets: b, costCenters: [{ id: 'n', name: 'North' }, { id: 's', name: 'South' }] } }), b);
  await BUD([{ id: 'b1', fy: '2026-27', ledgerId: 'l_rent', amount: 12000 }]);
  await eq('Rent budget 12,000: until 23 December 8 × 1,000 + 1,000 × 23 ÷ 31 = 8,741.94; spent 10,000 = 1,258.06 or 14.39% too much', { a: 10000, y: 12000, to: 8741.94, dv: 1258.06, dp: 14.39, bad: true }, () => B(() => { const x = bixBudget('2026-27').L[0]; return { a: x.a, y: x.y, to: x.to, dv: x.dv, dp: R2(x.dp), bad: x.bad }; }));
  await eq('10,000 of 12,000 used = 83.33%', 83.33, () => B(() => R2(bixVal('bud', bixPer('fy')))));
  await BUD([{ id: 'b1', fy: '2026-27', ledgerId: 'l_rent', amount: 12000, m: [6000, 0, 0, 0, 0, 0, 0, 0, 6000, 0, 0, 0] }]);
  await eq('With own months: April 6,000 + December 6,000 × 23 ÷ 31 = 10,451.61; 10,000 is inside the plan', [10451.61, -451.61, false], () => B(() => { const x = bixBudget('2026-27').L[0]; return [x.to, x.dv, x.bad]; }));
  await eq('A yearly amount is split into 12 months that add up to it to the last paisa', [10000, 833.33, 833.37], () => { const m = bixBudM({ amount: 10000 }); return [R2(m.reduce((a, x) => a + x, 0)), m[0], m[11]]; });
  await BUD([{ id: 'b1', fy: '2026-27', ledgerId: 'l_rent', amount: 6000, costCenterId: 'n' }]);
  await eq('A payment of 6,000 split 75 : 25 gives the cost centre North 4,500, also in the old report', [4500, 4500], () => { const v = state.vouchers[0]; v.costAllocations = [{ costCenterId: 'n', amount: 4500 }, { costCenterId: 's', amount: 1500 }]; rbDataVersion++; return [B(() => bixBudget('2026-27').L[0].a), budgetVsActualData('2026-27')[0].actual]; });
  await eq('Without a budget there is no percentage', null, async () => { await shop([], [PAY('2026-04-30', 'l_rent', 'l_bank', 6000)]); return B(() => bixVal('bud', bixPer('fy'))); });
  await eq('Cash in and out by month: April −6,000, December −4,000; a move to cash does not count', [[0, 6000], [0, 4000]], async () => { await shop([], [PAY('2026-04-30', 'l_rent', 'l_bank', 6000), PAY('2026-12-05', 'l_rent', 'l_bank', 4000), JV('2026-12-06', 'l_cash', 'l_bank', 900, { type: 'Contra' })]); return B(() => { const r = bixCashBud('2026-27').real; return [[r[0].i, r[0].o], [r[8].i, r[8].o]]; }); });

  // ---------- 3. what if. The base: sales 365,000, goods 182,500, salaries 50,000, rent 20,000, other 30,000, interest 10,000 → profit 72,500 ----------
  const SIM = a => page.evaluate(a => { const b = { n: 12, rev: 365000, cos: 182500, sal: 50000, rent: 20000, rest: 30000, dep: 0, oth: 0, fin: 10000, dso: 30, dpo: 40, dio: 60, wc: 100000, cash: 50000, plan: Array(12).fill(50000) }, r = bixSim(b, a); return { rev: r.rev, gp: r.gp, np: r.np, dcash: r.dcash, wc: r.wc, be: r.be, tied: r.tied, short: r.short, need: r.need, gm: r.gm, tax: r.tax, first: r.path[0] }; }, a);
  const has = async (m, a, want) => { const r = await SIM(a), g = Object.fromEntries(Object.keys(want).map(k => [k, r[k]])); await eq(m, want, g); };
  await has('No change: profit 72,500, cash as planned, break-even 110,000 ÷ 0.5 = 220,000', {}, { np: 72500, dcash: 0, be: 220000, tied: 0, short: null });
  await has('Sales +20%: gross profit 219,000, profit 109,000; 6,000 + 6,000 − 4,000 more is tied up, cash +28,500', { sales: 20 }, { rev: 438000, gp: 219000, np: 109000, tied: 8000, dcash: 28500 });
  await has('Prices +5%: revenue 383,250, the goods cost the same, profit 90,750', { price: 5 }, { rev: 383250, gp: 200750, np: 90750, tied: 1500, dcash: 16750 });
  await has('Volume −10%: revenue 328,500, goods 164,250, profit 54,250', { vol: -10 }, { rev: 328500, gp: 164250, np: 54250, tied: -4000 });
  await has('Purchase costs +10%: gross profit 164,250, profit 54,250', { buy: 10 }, { gp: 164250, np: 54250 });
  await has('Salaries +10%: profit 67,500, break-even 230,000... (115,000 ÷ 0.5)', { sal: 10 }, { np: 67500, be: 230000, dcash: -5000 });
  await has('Rent +50%: profit 62,500', { rent: 50 }, { np: 62500 });
  await has('Customers pay 30 days later: 30 × 1,000 is missing in the cash, the profit stays', { cd: 30 }, { np: 72500, tied: 30000, dcash: -30000, first: 40000 });
  await has('Suppliers are paid 10 days later: 10 × 500 stays longer', { sd: 10 }, { np: 72500, dcash: 5000 });
  await has('Stock lies 20 days longer: 10,000 more is tied up', { id: 20 }, { np: 72500, dcash: -10000 });
  await has('Repaying 1,000 a month: cash −12,000, the profit stays', { loan: 1000 }, { np: 72500, dcash: -12000, wc: 88000 });
  await has('New assets for 60,000: short in the first month, 10,000 is missing', { capex: 60000 }, { np: 72500, short: 1, need: 10000 });
  await has('2,000 more costs a month: profit 48,500, break-even 268,000', { opex: 2000 }, { np: 48500, be: 268000, dcash: -24000 });
  await has('25% tax on the profit: 18,125', { tax: 25 }, { np: 54375, tax: 18125 });
  await has('Several at once: prices +5%, salaries +10%, tax 20% → (90,750 − 5,000) × 0.8 = 68,600', { price: 5, sal: 10, tax: 20 }, { np: 68600, tax: 17150 });
  await has('No sales at all: no margin and no break-even, never a made-up figure', { sales: -100 }, { rev: 0, gm: null, be: null, np: -110000 });
  await eq('Numbers out of range and unknown words are cut or dropped', { sales: 500, vol: -100, tax: 100 }, () => bixSimClean({ sales: 9999, vol: -500, tax: 400, price: 'x', hack: 5 }));
  await eq('A scenario changes no voucher, ledger, item or budget', true, async () => { await CASH(); const s = () => JSON.stringify([state.vouchers, state.ledgers, state.items, state.budgets, state.purchaseOrders]), a = s(); B(() => { const b = bixSimBase(); if (b) BIX_SIM.forEach(x => bixSim(b, { [x[0]]: 10 })); }); return a === s(); });
  await eq('Without one whole month there is no base and no scenario', true, async () => { await shop([], []); return B(() => { const b = bixSimBase(); return !b || b.rev === 0; }); });

  // ---------- 4. briefing and risks ----------
  await page.evaluate(() => CASH());
  const br = await page.evaluate(() => B(() => { const P = bixPer('fy'), b = bixBrief(P, bixCmp(P, 'prev')); return { k: b.act.map(a => a.k), short: b.act.find(a => a.k === 'short'), miss: b.act.filter(a => !a.t || !a.data || !a.how || !a.why || !a.asm || !a.next || !a.per).length, say: b.say.map(s => s.t).join(' | ') }; }));
  ok(br.k.includes('short') && /14 Jan|14-01|14\/01/.test(br.short.t + br.short.data), 'The briefing says that the cash gap opens on 14 January', br.short);
  ok(/12,000/.test(br.short.imp), 'It names the missing 12,000', br.short.imp);
  ok(br.miss === 0, 'Every advice gives its figures, period, calculation, reason, assumption and next step', br.k);
  ok(!/guarantee|certain|will definitely/i.test(br.say), 'The briefing promises nothing', br.say);
  await page.evaluate(() => shop([], [])); ok((await page.evaluate(() => B(() => { const P = bixPer('fy'), b = bixBrief(P, null); return b.act.length; }))) === 0, 'An empty company gets no advice');
  await page.evaluate(() => shop([IT('a', { name: 'Alpha' })], [BUY('2026-08-01', 'a', 10, 100), SELL('2026-08-10', 'a', 5, 200), PAY('2026-09-05', 'l_supp', 'l_bank', 700), PAY('2026-09-05', 'l_supp', 'l_bank', 700)]));
  const rk = await page.evaluate(() => B(() => bixRisks().map(r => ({ id: r.id, sev: r.sev, n: r.n, why: r.why, todo: r.todo })))); ok(rk.some(r => /twice|double|same|duplicate/i.test(r.n + r.why)), 'Two equal payments of 700 on one day are found', rk);
  ok(rk.every(r => ['critical', 'high', 'medium', 'low', 'info'].includes(r.sev) && r.why && r.todo), 'Every finding has a level, a reason and a next step', rk);
  ok(!rk.some(r => /fraud|criminal|theft/i.test([r.n, r.why, r.todo].join(' '))), 'No finding is called fraud', rk);
  await eq('A mark of the reviewer is kept with its history, and the vouchers stay as they are', ['false', 'seen', true], async () => { const id = bixRisks()[0].id, a = JSON.stringify(state.vouchers), st = BIX_RV.map(x => x[0]); await bixReview(id, st[1], 'looked at'); await bixReview(id, 'false', 'two real payments'); const r = bixRv(id); return [r.s, r.h.length === 1 ? 'seen' : r.h.length, a === JSON.stringify(state.vouchers)]; });
  await eq('A mark that does not exist is refused', false, () => bixReview(bixRisks()[0].id, 'deleted', ''));
  await eq('The health score needs at least three known parts; an empty company has none', null, async () => { await shop([], []); return B(() => bixVal('hs', bixPer('fy'))); });
  await done();
})();
