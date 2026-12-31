// h168: Business Intelligence, the figures. Every expected value below was worked out by hand from the entries, not read from the app.
const { kit } = require('./h145-kit');
(async () => {
  const { page, done, eq, ok } = await kit(process.argv[2]);
  await page.evaluate(() => {
    window.R2 = x => x == null ? null : Math.round(x * 100) / 100; window.B = f => bixRun(f);
    window.V = (id, k, a, b) => B(() => { const v = bixVal(id, bixPer(k || 'fy', a, b)); return v == null ? null : Math.round(v * 10000) / 10000; });
    window.X = (id, name, group, x) => ({ id, name, group, opening: 0, ...x }); window.set = (v, i, id) => { v.entries[i].ledgerId = id; return v; };
    window.EXTRA = () => [X('c2', 'Customer Two', 'sundeb', { partyType: 'customer' }), X('s2', 'Supplier Two', 'sundcr', { partyType: 'supplier' }), X('xl', 'Bank loan', 'loan'), X('fa', 'Machinery', 'fa'), X('dep', 'Depreciation', 'iexp'), X('int', 'Interest on loan', 'iexp'), X('sal', 'Salaries', 'iexp'), X('fr', 'Freight outward', 'dexp'), X('com', 'Commission received', 'dinc')];
    // one small company, used for most checks
    window.ONE = () => [REC('2026-04-02', 'l_bank', 'xl', 20000), PAY('2026-04-02', 'fa', 'l_bank', 8000), BUY('2026-04-05', 'a', 100, 100), set(BUY('2026-04-06', 'b', 50, 200), 1, 's2'), BUY('2026-04-07', 'c', 20, 50), PAY('2026-04-30', 'l_rent', 'l_bank', 1000), PAY('2026-05-05', 'l_supp', 'l_bank', 11000),
      SELL('2026-05-10', 'a', 40, 150), set(SELL('2026-05-12', 'b', 10, 180), 0, 'c2'), BUY('2026-06-05', 'a', 100, 110), REC('2026-06-09', 'l_bank', 'l_cust', 6000), PAY('2026-07-05', 's2', 'l_bank', 4000), SELL('2026-07-10', 'a', 80, 160, { disc: 10 }), set(CN('2026-07-20', 'b', 2, 180), 1, 'c2'),
      PAY('2026-08-31', 'sal', 'l_bank', 2000), PAY('2026-09-10', 'fr', 'l_bank', 300), PAY('2026-09-30', 'int', 'l_bank', 200), JV('2026-09-30', 'dep', 'fa', 400), PAY('2026-10-01', 'xl', 'l_bank', 5000), REC('2026-10-05', 'l_bank', 'com', 500), REC('2026-11-01', 'l_bank', 'l_cust', 5000)];
    window.one = (more, o = {}) => shop([IT('a', { name: 'Alpha', group: 'G1', costingMethod: o.avg ? undefined : 'fifo' }), IT('b', { name: 'Beta', group: 'G1' }), IT('c', { name: 'Gamma', group: 'G2' })], ONE().concat(more || []), { ...o, led: EXTRA().concat(o.led || []) });
  });
  await page.evaluate(() => one());

  // ---------- 1. the metric engine: profit, position, ratios ----------
  const M = [
    ['Revenue: 6,000 + 1,800 + 11,520 − 360 returned', 'rev', 18960], ['Cost of sales: 4,000 + 2,000 + 8,200 − 400 returned', 'cos', 13800], ['Gross profit: 18,960 − 13,800', 'gp', 5160], ['Operating expenses: 1,000 + 2,000 + 300 + 400', 'opex', 3700], ['Other income stays apart from revenue', 'oth', 500],
    ['Operating profit: 5,160 + 500 − 3,700', 'op', 1960], ['Interest', 'fin', 200], ['Net profit: 1,960 − 200', 'np', 1760], ['EBITDA: 1,960 + 400 depreciation', 'ebitda', 2360], ['Gross margin: 5,160 ÷ 18,960', 'gm', 27.2152], ['Operating margin: 1,960 ÷ 18,960', 'opm', 10.3376], ['Net margin: 1,760 ÷ 18,960', 'nm', 9.2827], ['EBITDA margin: 2,360 ÷ 18,960', 'em', 12.4473],
    ['Cash and bank: 550,000 + 31,500 − 31,500', 'cash', 550000], ['Customers owe 6,520 + 1,440', 'rec', 7960], ['Suppliers are owed 11,000 + 6,000', 'pay', 17000], ['Stock: 80 × 110 + 42 × 200 + 20 × 50', 'inv', 18200], ['Current assets: 550,000 + 18,200 + 7,960', 'ca', 576160], ['Current liabilities', 'cl', 17000], ['Working capital: 576,160 − 17,000', 'wc', 559160],
    ['Total assets with machinery 7,600', 'ta', 583760], ['Owner’s money: 550,000 + 1,760', 'eq', 551760], ['Loan: 20,000 − 5,000', 'loan', 15000], ['Current ratio: 576,160 ÷ 17,000', 'cr', 33.8918], ['Quick ratio: 557,960 ÷ 17,000', 'qr', 32.8212], ['Cash ratio: 550,000 ÷ 17,000', 'car', 32.3529],
    ['All debts to equity: 32,000 ÷ 551,760', 'de', 0.058], ['Loans to equity: 15,000 ÷ 551,760', 'le', 0.0272], ['Debt to assets: 32,000 ÷ 583,760', 'da', 5.4817], ['Interest coverage: 1,960 ÷ 200', 'ic', 9.8], ['Debt service: 2,360 ÷ (200 + 5,000)', 'ds', 0.4538],
    ['Return on assets: 1,760 ÷ 583,760', 'roa', 0.3015], ['Return on equity: 1,760 ÷ 551,760', 'roe', 0.319], ['Return on capital employed: 1,960 ÷ 566,760', 'roce', 0.3458], ['Asset turnover: 18,960 ÷ 583,760', 'at', 0.0325],
    ['Contribution margin', 'cm', 5160], ['Break-even: 3,900 fixed costs ÷ 0.272152', 'be', 14330.23], ['Margin of safety: (18,960 − 14,330.23) ÷ 18,960', 'mos', 24.4186],
    // a year from the 266 days since the first entry on 2 April: revenue 26,016.54, cost of sales 18,936.09
    ['Stock turnover: 18,936.09 ÷ 18,200', 'it', 1.0404], ['Customer turnover: 26,016.54 ÷ 7,960', 'rt', 3.2684], ['Supplier turnover: 18,936.09 ÷ 17,000', 'pt', 1.1139] ];
  for (const [n, id, want] of M) await eq(`${n} = ${want}`, want, ([i]) => V(i), [id]);
  await eq('Days: stock lies 351, customers pay after 112, suppliers are paid after 328, cycle 135', [351, 112, 328, 135], () => ['dio', 'dso', 'dpo', 'ccc'].map(k => Math.round(V(k))));
  await eq('The parts of every figure of money add up to the figure itself', [], () => B(() => { const P = bixPer('fy'), bad = []; ['rev', 'cos', 'gp', 'opex', 'op', 'oth', 'fin', 'np', 'ebitda', 'cash', 'rec', 'pay', 'inv', 'wc', 'ca', 'ta', 'eq', 'loan', 'cm'].forEach(k => { const s = R2(BIX_M[k][9](P).reduce((a, x) => a + (x.v || 0), 0)), v = bixVal(k, P); if (Math.abs(s - v) > 0.01) bad.push([k, s, v]); }); return bad; }));
  await eq('The same figures stand in the Profit and Loss, the Balance Sheet and the Ratio Analysis', [true, true, true], () => { const is = incomeStatementDataForPeriod('2026-04-01', '2026-12-23'), b = balanceSheetIFRSDataAsOf(is.profitForPeriod, '2026-12-23'); return [R2(is.revenue) === V('rev') && R2(is.profitForPeriod) === V('np'), R2(b.totalAssets) === V('ta') && R2(b.totalEquity) === V('eq'), Math.abs(ratioAnalysisData(is, b, '2026-12-23', rbYearPace()).currentRatio - V('cr')) < 0.0001]; });
  await eq('Every figure names its formula, meaning, source and unit', [], () => Object.keys(BIX_M).filter(k => { const m = BIX_M[k]; return !m[0] || !m[4] || !m[5] || !m[7] || !['money', '%', 'x', 'd', '/100'].includes(m[2]); }));
  await eq('The details of a figure name the period, basis, currency and limits', ['Accrual basis', 'INR', true, true], () => B(() => { const m = bixMeta('gp', bixPer('fy')); return [m.basis, m.currency, m.period.includes('2026'), m.limits.length > 5]; }));

  // ---------- 2. periods and comparisons ----------
  const PER = [['today', '2026-12-23', '2026-12-23', '2026-12-22', '2026-12-22'], ['yday', '2026-12-22', '2026-12-22', '2026-12-21', '2026-12-21'], ['week', '2026-12-21', '2026-12-23', '2026-12-14', '2026-12-16'], ['month', '2026-12-01', '2026-12-23', '2026-11-01', '2026-11-23'], ['pmonth', '2026-11-01', '2026-11-30', '2026-10-01', '2026-10-31'], ['qtr', '2026-10-01', '2026-12-23', '2026-07-01', '2026-09-22'], ['pqtr', '2026-07-01', '2026-09-30', '2026-04-01', '2026-06-30'], ['fy', '2026-04-01', '2026-12-23', '2025-04-01', '2025-12-23'], ['pfy', '2025-04-01', '2026-03-31', '2024-04-01', '2025-03-31']];
  for (const [k, ...want] of PER) await eq(`Period ${k} and the same length before it`, want, k => B(() => { const P = bixPer(k), C = bixCmp(P, 'prev'); return [P.from, P.to, C.from, C.to]; }), k);
  await eq('Own dates in the wrong order are put right, a day that does not exist falls back to the year', [['2026-05-01', '2026-05-31', '2026-03-31', '2026-04-30'], '2026-04-01'], () => B(() => { const P = bixPer('cust', '2026-05-31', '2026-05-01'), C = bixCmp(P, 'prev'); return [[P.from, P.to, C.from, C.to], bixPer('cust', '2026-02-30', '2026-03-31').from]; }));
  await eq('The same days one year earlier, also from 29 February', ['2025-04-01', '2025-12-23', '2027-02-28'], () => B(() => { const C = bixCmp(bixPer('fy'), 'year'); return [C.from, C.to, bixYearBack('2028-02-29')]; }));
  await eq('July alone: sales 11,520 − 360, cost 8,200 − 400, profit 3,360', [11160, 7800, 3360], () => ['rev', 'cos', 'gp'].map(k => V(k, 'cust', '2026-07-01', '2026-07-31')));
  await eq('A month without sales has zero revenue and no margin: zero and “not available” are not the same', [0, null, 0], () => [V('rev', 'cust', '2026-11-01', '2026-11-30'), V('gm', 'cust', '2026-11-01', '2026-11-30'), V('np', 'cust', '2026-11-01', '2026-11-30')]);
  await eq('Before the first entry there is no figure at all', [null, null], () => [V('rev', 'pfy'), V('np', 'cust', '2025-05-01', '2025-05-31')]);
  await eq('A percentage only from a base above zero: 100 → 150 is 50%, from 0, from −50 and into a loss there is none', [[50, 50], [100, null], [150, null], [-150, null], [null, null]], () => [[150, 100], [100, 0], [100, -50], [-50, 100], [5, null]].map(([a, b]) => { const d = bixDelta(a, b); return [d.d, d.p]; }));
  await eq('The balance on an earlier day: 31 May', [6000 + 1800, 10000 + 11000 - 11000, 550000 + 20000 - 8000 - 1000 - 11000], () => ['rec', 'pay', 'cash'].map(k => V(k, 'cust', '2026-05-01', '2026-05-31')));

  // ---------- 3. what must not be counted, and what must not be counted twice ----------
  const base = await page.evaluate(() => ['rev', 'np', 'cash', 'inv', 'rec', 'pay'].map(k => V(k)));
  await eq('Vouchers that wait for approval change nothing', base, async () => { await one([], { co: { pendingVouchers: [SELL('2026-12-01', 'a', 5, 1000)] } }); return ['rev', 'np', 'cash', 'inv', 'rec', 'pay'].map(k => V(k)); });
  await eq('A move from bank to cash is no income, no cost and no change of cash', [base, 0], async () => { await one([JV('2026-12-02', 'l_cash', 'l_bank', 25000, { type: 'Contra' })]); return [['rev', 'np', 'cash', 'inv', 'rec', 'pay'].map(k => V(k)), B(() => Object.values(bixCashWhy('2026-12-01', '2026-12-23')).reduce((a, x) => a + Math.abs(x), 0))]; });
  await eq('An entry and its reversal add up to nothing', base, async () => { await one([JV('2026-12-02', 'l_rent', 'l_bank', 7000), JV('2026-12-03', 'l_bank', 'l_rent', 7000)]); return ['rev', 'np', 'cash', 'inv', 'rec', 'pay'].map(k => V(k)); });
  await eq('An advance of a customer is not taken off what others owe: 7,960 stays, 900 is shown apart', [7960, 900], async () => { await one([REC('2026-12-01', 'l_bank', 'c9', 900)], { led: [X('c9', 'Customer Nine', 'sundeb')] }); return [V('rec'), B(() => bixOwed('c', '2026-12-23').adv)]; });
  await eq('An entry of next month is not in this year to date', base, async () => { await one([SELL('2027-01-10', 'a', 1, 500), PAY('2027-01-11', 'l_rent', 'l_bank', 400)]); return ['rev', 'np', 'cash', 'inv', 'rec', 'pay'].map(k => V(k)); });

  // ---------- 4. why the cash moved ----------
  await one1(); async function one1() { await page.evaluate(() => one()); }
  await eq('Cash by reason, whole year: customers 11,000, suppliers −15,000, loan 15,000, machinery −8,000, salaries −2,000, other costs −1,500, income 500', { cust: 11000, sup: -15000, loan: 15000, asset: -8000, sal: -2000, cost: -1500, inc: 500, all: 0 }, () => B(() => { const k = bixCashWhy('2026-04-01', '2026-12-23'); return { cust: k.cust, sup: k.sup, loan: k.loan, asset: k.asset, sal: k.sal, cost: k.cost, inc: k.inc, all: R2(Object.values(k).reduce((a, x) => a + x, 0)) }; }));

  // ---------- 5. profitability ----------
  const prof = (d, s) => page.evaluate(([d, s]) => B(() => { const A = bixProf(d, '2026-04-01', '2026-12-23', s); return { rows: A.rows.map(r => [r.n, r.rev, r.cost, r.con, r.m == null ? null : R2(r.m), r.sh]), un: A.un, tot: [A.rev, A.cost, A.np], pool: A.pool }; }), [d, s || '']);
  let p = await prof('item');
  await eq('Product Alpha: 17,520 − 12,200 = 5,320 (30.37%), Beta: 1,440 − 1,600 = −160 (−11.11%)', [['Alpha', 17520, 12200, 5320, 30.37, 0], ['Beta', 1440, 1600, -160, -11.11, 0]], p.rows);
  await eq('What no product carries stays visible: running costs and interest 3,900', [0, 0, 3900], [p.un.rev, p.un.cost, p.un.opex]);
  ok(p.rows.reduce((a, r) => a + r[3], 0) + 500 - p.pool === 1760, 'All products + other income − costs without a product = net profit 1,760', p);
  p = await prof('cust');
  await eq('Customer One: 17,520 − 12,200, Customer Two: 1,440 − 1,600', [['Customer One', 5320], ['Customer Two', -160]], p.rows.map(r => [r[0], r[3]]));
  p = await prof('cat'); await eq('Both products are in group G1: 18,960 − 13,800', [['G1', 18960, 13800, 5160]], p.rows.map(r => r.slice(0, 4)));
  await eq('Shared by revenue, 3,900 falls 3,603.80 on Alpha and 296.20 on Beta', [3603.8, 296.2], async () => B(() => bixProf('item', '2026-04-01', '2026-12-23', 'rev').rows.map(r => r.sh)));
  await eq('Shared by cost: 3,447.83 and 452.17. In equal parts: 1,950 each. Without a choice nothing is shared', [[3447.83, 452.17], [1950, 1950], [0, 0]], () => ['cost', 'same', ''].map(s => B(() => bixProf('item', '2026-04-01', '2026-12-23', s).rows.map(r => r.sh))));
  await eq('Product Beta is named as a product that is sold below its cost', ['Beta'], () => B(() => bixProfSay(bixProfWith('item', bixPer('fy'), null)).loss.map(r => r.n)));
  await eq('A sale without any purchase price is marked, not shown as pure profit', true, async () => { await one([SELL('2026-12-01', 'd', 3, 100)], { }); state.items.push(IT('d', { name: 'Delta' })); rbDataVersion++; return B(() => { const r = bixProf('item', '2026-04-01', '2026-12-23', '').rows.find(x => x.n === 'Delta'); return !!r && r.miss === 300; }); });
  await eq('Branches need a cost category; without one the app says so', ['Branch', 'Department', 'Business division', 'Salesperson'].sort(), () => B(() => bixDims().off.map(x => x[0]).filter(x => ['Branch', 'Department', 'Business division', 'Salesperson'].includes(x)).sort()));
  await eq('A cost split 60 : 40 over two cost centres: 600 and 400, and the rest stays without a place', [[['North', -600], ['South', -400]], 2900], async () => { await one([], { co: { costCategories: [{ id: 'k1', name: 'Branch' }], costCenters: [{ id: 'n', name: 'North', categoryId: 'k1' }, { id: 's', name: 'South', categoryId: 'k1' }] } }); const v = state.vouchers.find(v => v.entries[0].ledgerId === 'l_rent'); v.costAllocations = [{ costCenterId: 'n', amount: 600 }, { costCenterId: 's', amount: 400 }]; rbDataVersion++; return B(() => { const A = bixProf('cc:k1', '2026-04-01', '2026-12-23', ''); return [A.rows.map(r => [r.n, r.con]).sort((a, b) => a[0] < b[0] ? -1 : 1), A.pool]; }); });

  await eq('With average cost Alpha leaves at 100 and then at 106.25: cost 13,800 + 300, stock 17,900, profit 1,460', [14100, 17900, 1460], async () => { await one([], { avg: 1 }); return ['cos', 'inv', 'np'].map(k => V(k)); });

  // ---------- 6. customers ----------
  await page.evaluate(() => one());
  const C = await page.evaluate(() => B(() => { const c = bixCusts(bixPer('fy'), null), g = n => { const x = c.L.find(q => q.n === n); return { rev: x.rev, bal: x.bal, late: x.late, age: x.age, worst: x.worst, share: R2(x.share), n: x.n1, days: x.pay.avgDaysToPay, k: x.pay.sampleSize, why: x.why.map(w => w[1]), lvl: x.lvl }; }; return { a: g('Customer One'), b: g('Customer Two'), top1: R2(c.top1), top5: R2(c.top5), rep: c.rep, act: c.act, keep: c.keep, bal: c.bal, late: c.late }; }));
  await eq('Customer One: 17,520 sold (92.41%), 6,520 open, all of it more than 90 days late', { rev: 17520, share: 92.41, bal: 6520, late: 6520, age: [0, 0, 0, 0, 6520] }, { rev: C.a.rev, share: C.a.share, bal: C.a.bal, late: C.a.late, age: C.a.age });
  await eq('Due 9 August (10 July + 30 days): 136 days late on 23 December', 136, C.a.worst);
  await eq('The first invoice was paid after 30 days', 30, C.a.days);
  await eq('Together 7,960 open; the largest customer is 92.41% of sales, the first five 100%', [7960, 92.41, 100], [C.bal, C.top1, C.top5]);
  ok(C.a.lvl === 'high' && C.a.why.includes('old') && C.a.why.includes('part'), 'The risk names its reasons: very late, and a large part of all sales', C.a);
  ok(C.keep === null, 'Without earlier sales there is no share of customers who stayed', C.keep);

  // ---------- 7. suppliers ----------
  const Q = await page.evaluate(() => B(() => { const c = bixSups(bixPer('fy'), null), g = n => { const x = c.L.find(q => q.n === n); return { a: x.a, bal: x.bal, share: R2(x.share), pay: x.pay, ups: x.ups.map(u => [u.it.name, u.avg, u.last, R2(u.p), u.extra]), full: x.full, lead: x.lead }; }; return { a: g('Supplier One'), b: g('Supplier Two'), tot: c.tot, top1: R2(c.top1) }; }));
  await eq('Supplier One: 22,000 of 32,000 bought (68.75%), 11,000 open', [22000, 68.75, 11000, 32000, 68.75], [Q.a.a, Q.a.share, Q.a.bal, Q.tot, Q.top1]);
  await eq('Bills of 5 and 7 April paid on 5 May: 30 and 28 days, on average 29', { avg: 29, n: 2 }, Q.a.pay);
  await eq('Alpha went from 100 to 110: +10%, 1,000 more for the 100 pieces', [['Alpha', 100, 110, 10, 1000]], Q.a.ups);
  await eq('Without orders and deliveries there is no delivery figure, not a zero', [null, null], [Q.a.full, Q.a.lead]);
  await eq('A bill in another currency is never compared with one in rupees', [], async () => { await one([BUY('2026-12-01', 'c', 5, 5000, { fx: { cur: 'USD', rate: 85, amt: 294.12 }, currency: 'USD', fxCurrency: 'USD' })]); return B(() => bixPrices(null, '2026-12-23').filter(q => q.it.id === 'c' && q.p != null && acxFx({}) !== q.cur).map(q => q.p)); });

  // ---------- 8. stock ----------
  await page.evaluate(() => shop([IT('f', { name: 'Fast', reorderLevel: 20 }), IT('o', { name: 'Steady' }), IT('s', { name: 'Slow' }), IT('d', { name: 'Dead' }), IT('n', { name: 'New' }), IT('m', { name: 'Minus' }), IT('z', { name: 'Gone' })],
    [BUY('2026-03-01', 'f', 100, 10), BUY('2026-03-01', 'o', 100, 10), BUY('2026-03-01', 's', 60, 10), BUY('2026-11-23', 's', 40, 10), BUY('2026-03-01', 'd', 10, 10), BUY('2026-12-10', 'n', 5, 10), BUY('2026-03-01', 'm', 2, 10), BUY('2026-03-01', 'z', 3, 10), SELL('2026-05-01', 'd', 1, 15), SELL('2026-11-01', 'f', 90, 15), SELL('2026-11-02', 'o', 45, 15), SELL('2026-11-03', 's', 9, 15), SELL('2026-11-04', 'm', 5, 15), SELL('2026-11-05', 'z', 3, 15)], { co: { booksFrom: '2026-01-01' } }));
  const T = await page.evaluate(() => B(() => { const s = bixStock(90), o = {}; s.L.forEach(x => { o[x.n] = { q: x.q, cls: x.cls, day: R2(x.day), cover: x.cover == null ? null : R2(x.cover), out: x.out, need: x.need, sug: x.sug, over: x.over, age: x.age }; }); o.age = s.age; o.val = s.val; return o; }));
  await eq('Fast: 90 sold in 90 days, 10 left last 10 days, until 2 January', { q: 10, cls: 'fast', day: 1, cover: 10, out: '2027-01-02' }, { q: T.Fast.q, cls: T.Fast.cls, day: T.Fast.day, cover: T.Fast.cover, out: T.Fast.out });
  await eq('Fast is below its level of 20: order 20 + 30 days × 1 − 10 = 40', [true, 40], [T.Fast.need, T.Fast.sug]);
  await eq('Steady: 45 sold, 55 left last 110 days', ['ok', 0.5, 110, false], [T.Steady.cls, T.Steady.day, T.Steady.cover, T.Steady.need]);
  await eq('Slow: 9 sold, 91 left last 910 days; more than 180 days of sales: 73 pieces, 730', ['slow', 0.1, 910, 730], [T.Slow.cls, T.Slow.day, T.Slow.cover, T.Slow.over]);
  await eq('Slow by age: the 40 of the last 30 days came in last, the other 51 are older than 180 days', [40, 0, 0, 51], T.Slow.age);
  await eq('Dead: last sold 236 days ago. New: no sale yet. Minus: below zero. Gone: sold out', ['dead', 'new', 'neg', 'zero'], ['Dead', 'New', 'Minus', 'Gone'].map(k => T[k].cls));
  await eq('A missing cost of holding stock is not invented', null, () => B(() => bixStock(90).hold || null));

  // ---------- 9. a year before: growth, customers who stayed ----------
  await page.evaluate(() => shop([IT('a', { name: 'Alpha' })], [BUY('2025-04-02', 'a', 1000, 10), SELL('2025-06-01', 'a', 100, 20), set(SELL('2025-07-01', 'a', 50, 20), 0, 'c2'), SELL('2026-06-01', 'a', 150, 20), PAY('2025-08-01', 'l_rent', 'l_bank', 500), PAY('2026-08-01', 'l_rent', 'l_bank', 800)], { co: { booksFrom: '2025-04-01', fyStart: '2025-04-01' }, led: EXTRA() }));
  await eq('Sales 3,000 before and 3,000 now: no change. Rent 500 → 800: +300, +60%', [[0, 0], [300, 60]], () => B(() => { const P = bixPer('fy'), C = bixCmp(P, 'prev'); return ['rev', 'opex'].map(k => { const d = bixDelta(bixVal(k, P), bixVal(k, C)); return [d.d, d.p]; }); }));
  await eq('One of two customers bought again: 50%', [50, 2], () => B(() => { const P = bixPer('fy'), c = bixCusts(P, bixCmp(P, 'prev')); return [c.keep, c.keepN]; }));
  await eq('The yearly result does not depend on the year chosen elsewhere in the app', [3000, 700], () => { const y = activeFY; activeFY = '2025-26'; rbDataVersion++; const r = [V('rev'), V('np')]; activeFY = y; rbDataVersion++; return r; });
  await done();
})();
