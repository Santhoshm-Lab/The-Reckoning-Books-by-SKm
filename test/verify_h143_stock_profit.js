// h143 (RB-03): stock counts in the profit and in the Balance Sheet, in the same way everywhere, and never twice.
const { books, counter } = require('./voucher-books'), { demos } = require('./demos'); const FILE = process.env.RB_FILE || process.argv[2];
const { ok, end } = counter(), errs = [], J = JSON.stringify;
const see = (page, f, a) => page.evaluate(f, a).catch(e => ({ error: e.message.split('\n')[0] }));
const kit = () => {
  window.IT = (id, x) => ({ id, name: 'Item ' + id, unit: 'Nos', openingQty: 0, openingRate: 0, rate: 0, ...x });
  const E = (d, c, a) => [{ ledgerId: d, dr: a, cr: 0 }, { ledgerId: c, dr: 0, cr: a }]; let n = 0;
  window.BUY = (date, item, qty, rate, dr) => ({ id: 'b' + (++n), date, type: 'Purchase', narration: 'Bought', entries: E(dr || 'l_purc', 'l_supp', qty * rate), items: [{ itemId: item, qty, rate }], createdAt: date + 'T05:00:00Z' });
  window.SELL = (date, item, qty, rate) => ({ id: 's' + (++n), date, type: 'Sales', narration: 'Sold', entries: E('l_cust', 'l_sale', qty * rate), items: [{ itemId: item, qty, rate }], createdAt: date + 'T06:00:00Z' });
  window.BACK = (type, date, item, qty, rate) => ({ id: 'r' + (++n), date, type, narration: type, entries: type === 'Credit Note' ? E('l_sale', 'l_cust', qty * rate) : E('l_supp', 'l_purc', qty * rate), items: [{ itemId: item, qty, rate }], createdAt: date + 'T07:00:00Z' });
  window.JV = (date, d, c, a) => ({ id: 'j' + (++n), date, type: 'Journal', narration: 'Journal', entries: E(d, c, a), createdAt: date + 'T08:00:00Z' });
  window.stk = (opening, name = 'Stock-in-Hand', x) => ({ id: 'l_stk', name, group: 'stock', opening, ...x });
  window.shop = (items, v, o = {}) => { rbDataVersion++; return fresh({ co: { ledgers: [...LED().map(l => o.cap && l.id === 'l_cap' ? { ...l, opening: o.cap } : l), ...(o.led || [])], items, vouchers: v, ...(o.co || {}) } }); };
  // every place that works out a profit or the stock, for all entries and for the year
  window.look = () => {
    const F = fyBoundsForLabel(fyLabelForDate('2026-12-20')), t = '2026-12-27', is = incomeStatementData(), bs = balanceSheetIFRSData(is.profitForPeriod), pl = scheduleIIIProfitLossData(), b3 = scheduleIIIBalanceSheetData(pl.profitForPeriod), y = incomeStatementDataForPeriod(F.start, t), y3 = scheduleIIIProfitLossData(F.start, t), T = r => Math.round(r * 100) / 100;
    const cum = incomeStatementDataForPeriod(null, t).profitForPeriod, bA = balanceSheetIFRSDataAsOf(cum, t), c3 = scheduleIIIBalanceSheetData(scheduleIIIProfitLossData(null, t).profitForPeriod, t), ra = ratioAnalysisData(is, bs);
    const all = { ifrs: is.profitForPeriod, year: y.profitForPeriod, sched: pl.profitForPeriod, schedY: y3.profitForPeriod, net: netProfit(), rbPnl: rbPnl(F.start, t).np, yearEnd: aiYeProfit(fyLabelForDate('2026-12-20')), ask: abFlows(F.start, t).profit, period: qaPeriodTotals(d => d >= F.start && d <= t, F.start, t).profit, explain: aiExplain('profit', null, 'yoy').now };
    const reg = T(state.items.reduce((s, i) => s + stockSummaryForItem(i).value, 0)), tb = T(state.ledgers.reduce((s, l) => s + ledgerBalance(l.id), 0));
    return { cogs: T(is.costOfSales), gross: T(is.grossProfit), net: T(is.profitForPeriod), profits: Object.fromEntries(Object.entries(all).map(([k, v]) => [k, T(v)])), stock: T(b3.inventoriesTotal), stockA: T(c3.inventoriesTotal), change: T(pl.changesInInventories), gaps: [bs.totalAssets - bs.totalEquityAndLiab, b3.totalAssets - b3.totalEquityAndLiab, bA.totalAssets - bA.totalEquityAndLiab, c3.totalAssets - c3.totalEquityAndLiab].map(T), assets: T(bs.totalAssets), reg, tb, turn: ra.inventoryTurnover, n: state.ledgers.filter(l => l.virtual || /^rb_stock/.test(l.id)).length };
  };
  window.same = r => new Set(Object.values(r.profits)).size === 1 && r.gaps.every(g => Math.abs(g) < 0.02);
  window.txt = v => { view = v; render(); return (document.querySelector('#main, main, .content') || document.body).innerText.replace(/\s+/g, ' '); };
};
(async () => {
  const { browser, page, errors } = await books(FILE); let r; await page.evaluate(kit);
  const basic = `shop([IT('i1')], [BUY('2026-05-01','i1',100,140), SELL('2026-06-01','i1',50,200)])`;
  r = await see(page, async () => { await shop([IT('i1')], [BUY('2026-05-01', 'i1', 100, 140), SELL('2026-06-01', 'i1', 50, 200)]); const x = look(); return { ...x, eq: same(x) }; });
  ok(() => r.cogs === 7000 && r.gross === 3000 && r.net === 3000, 'bought 14,000, sold 10,000, left 7,000: cost 7,000, gross profit 3,000, net profit 3,000', r);
  ok(() => r.stock === 7000 && r.stockA === 7000 && r.reg === 7000 && r.change === -7000, 'the Balance Sheet shows 7,000 of stock, as the stock list does', r);
  ok(() => r.eq, 'every profit in the app is the same and the Balance Sheet balances', r.profits || r);
  ok(() => r.tb === 0 && r.n === 0, 'the Trial Balance still holds only the entries: no ledger was added', r);
  // screens and files
  r = await see(page, async () => { reportTab = 'pl'; const o = {}; for (const [k, f] of [["pl", reportIncomeStatement], ['bs', reportBalanceSheet]]) { const d = document.createElement('div'); d.innerHTML = f(); o[k] = [...d.querySelectorAll('tr')].map(t => [...t.children].map(c => c.textContent.trim()).join('|')).filter(t => /Inventor|stock|Profit for the Period|TOTAL ASSETS/i.test(t)); o[k + 'n'] = !!d.querySelector('#rbStockNote') && d.querySelector('#rbStockNote').textContent.replace(/\s+/g, ' '); }
    const fy = currentAndPriorFYData(activeFY), S = s => XLSX.utils.sheet_to_json(s, { header: 1 }); try { await aiYeLoadXlsx(); o.x = [...S(buildScheduleIIIPLSheet(fy.pl, 'A', 'B', fy.prevPl, 'C')), ...S(buildScheduleIIIBalanceSheetSheet(fy.bs, 'A', 'B', fy.prevBs, 'C')), ...S(buildIncomeStatementSheet(incomeStatementData()))].map(a => a.join('|')).filter(t => /Inventor|Cost of Sales|Profit for the Period|Gross|stock/i.test(t)); } catch (e) { o.x = [String(e.message)]; }
    return o; });
  ok(() => r.pl.some(t => /Changes in Inventories/.test(t) && /7,000/.test(t)) && r.pl.some(t => /Profit for the Period/.test(t) && /3,000/.test(t)) && /7,000/.test(r.pln), 'the Profit and Loss screen shows the change in stock and how it was worked out', r);
  ok(() => r.bs.some(t => /Inventories/.test(t) && /7,000/.test(t)) && /7,000/.test(r.bsn), 'the Balance Sheet screen shows the stock and where it comes from', r);
  r = await see(page, async () => { const fy = rbxFyCtx(), bk = RBX.book ? RBX.book({}) : new RBX.Book({}); const n = rbxNotesSheet(bk, fy), p = rbxSheetProfitLoss(bk, fy, n), b = rbxSheetBalanceSheet(bk, fy, n); return { p: p.profit, keys: Object.keys(b), b: b.totalAssets !== undefined ? b.totalAssets : b.assets, l: b.totalEL !== undefined ? b.totalEL : b.liab }; });
  ok(() => r.p === 3000, 'the formatted Excel workbook has the same profit', r);
  r = await see(page, async () => { const a = answerQuestionLocally('what is my profit'), D = document.createElement('div'); D.innerHTML = a; view = 'dashboard'; render(); await wait(300); const c = isCore(); return { a: D.textContent, dash: qaMonthlyTrend(12), core: c.months.reduce((s, k) => s + c.M[k].profit, 0), d: rbxDeckData().pl.profitForPeriod, mon: Object.values(rbxDeckData().mon).reduce((s, m) => s + m.inc - m.exp, 0) }; });
  ok(() => /3,000/.test(r.a) && Math.round(r.core) === 3000 && r.dash.reduce((s, m) => s + m.profit, 0) === 3000 && r.d === 3000 && Math.round(r.mon) === 3000, 'Reko, Insights, the month chart and the slides say 3,000 too', r);
  // no items: exactly the entries, as before
  r = await see(page, async () => { await shop([], [JV('2026-05-01', 'l_purc', 'l_supp', 14000), JV('2026-06-01', 'l_cust', 'l_sale', 10000)]); const x = look(), d = document.createElement('div'); d.innerHTML = reportIncomeStatement(); return { ...x, eq: same(x), note: !!d.querySelector('#rbStockNote') }; });
  ok(() => r.net === -4000 && r.stock === 0 && r.eq && !r.note, 'a company without items: nothing changes', r);
  // stock already in the ledgers
  r = await see(page, async () => { await shop([IT('i1')], [BUY('2026-05-01', 'i1', 100, 140), SELL('2026-06-01', 'i1', 50, 200), JV('2026-11-30', 'l_stk', 'l_purc', 7000)], { led: [stk(0)] }); const x = look(); return { ...x, eq: same(x) }; });
  ok(() => r.net === 3000 && r.stock === 7000 && r.eq, 'closing stock already posted with a journal is not counted again', r);
  r = await see(page, async () => { await shop([IT('i1')], [BUY('2026-05-01', 'i1', 100, 140), JV('2026-11-30', 'l_stk', 'l_purc', 14000), SELL('2026-12-05', 'i1', 50, 200)], { led: [stk(0)] }); const x = look(); return { ...x, eq: same(x) }; });
  ok(() => r.net === 3000 && r.stock === 7000 && r.eq, 'goods sold after that journal lower the stock', r);
  r = await see(page, async () => { await shop([IT('i1')], [BUY('2026-05-01', 'i1', 100, 140, 'l_stk'), SELL('2026-06-01', 'i1', 50, 200)], { led: [stk(0)] }); const x = look(); return { ...x, eq: same(x) }; });
  ok(() => r.net === 3000 && r.stock === 7000 && r.eq, 'purchases posted straight to a stock ledger: the cost of what was sold is counted', r);
  r = await see(page, async () => { await shop([IT('i1')], [BUY('2026-05-01', 'i1', 100, 140, 'l_stk'), SELL('2026-06-01', 'i1', 50, 200), JV('2026-06-01', 'l_purc', 'l_stk', 7000)], { led: [stk(0)] }); const x = look(); return { ...x, eq: same(x) }; });
  ok(() => r.net === 3000 && r.stock === 7000 && r.eq, 'cost of sales posted with every sale is not counted again', r);
  r = await see(page, async () => { await shop([IT('i1', { openingQty: 10, openingRate: 100 })], [JV('2026-05-01', 'l_stk', 'l_supp', 5000), JV('2026-06-01', 'l_purc', 'l_stk', 2000)], { led: [stk(0)] }); const x = look(); return { ...x, eq: same(x) }; });
  ok(() => r.net === -2000 && r.stock === 3000 && r.eq, 'items that never move, stock kept in a ledger: the ledger counts', r);
  r = await see(page, async () => { await shop([IT('i1')], [BUY('2026-05-01', 'i1', 100, 140), SELL('2026-06-01', 'i1', 50, 200), JV('2026-07-01', 'l_job', 'l_supp', 900)], { led: [{ id: 'l_job', name: 'Job Work Material in Hand', group: 'unsold', opening: 0 }] }); const x = look(); return { ...x, eq: same(x) }; });
  ok(() => r.net === 3000 && r.stock === 7900 && r.eq, 'goods with a job worker, which are not in the item list, stay on top', r);
  // opening stock
  r = await see(page, async () => { const go = async (o, x) => { await shop([IT('i1', { openingQty: 50, openingRate: 100 })], [SELL('2026-06-01', 'i1', 20, 150)], { ...o, ...x }); const l = look(); return [l.net, l.stock, l.gaps, same(l), l.tb]; }; return { inLed: await go({ led: [stk(5000)], cap: -555000 }), out: await go({}), cap: await go({ cap: -555000 }), other: await go({ cap: -551234 }) }; });
  ok(() => J(r.inLed.slice(0, 2)) === '[1000,3000]' && r.inLed[3], 'opening stock in the stock ledger: 3,000 sold for a cost of 2,000 leaves 1,000 profit', r);
  ok(() => J(r.out.slice(0, 2)) === '[1000,3000]' && r.out[3], 'opening stock only in the item list is shown as opening stock, not as profit', r);
  ok(() => J(r.cap.slice(0, 2)) === '[1000,3000]' && r.cap[3] && r.cap[4] === -5000, 'capital that already includes the opening stock: the stock closes that gap', r);
  ok(() => r.other[0] === 1000 && Math.abs(r.other[2][0] + 1234) < 0.02, 'another difference in the opening balances stays visible', r);
  // returns, adjustments, valuation, order of entries
  r = await see(page, async () => { const o = {}; const go = async (it, v, co) => { await shop(it, v, { co }); const l = look(); return [l.net, l.stock, same(l), l.reg]; };
    o.ret = await go([IT('i1')], [BUY('2026-05-01', 'i1', 100, 140), SELL('2026-06-01', 'i1', 50, 200), BACK('Debit Note', '2026-06-02', 'i1', 10, 140)]);
    o.sret = await go([IT('i1', { rate: 140 })], [BUY('2026-05-01', 'i1', 100, 140), SELL('2026-06-01', 'i1', 50, 200), BACK('Credit Note', '2026-06-02', 'i1', 5, 140)]);
    o.adj = await go([IT('i1')], [BUY('2026-05-01', 'i1', 100, 140), SELL('2026-06-01', 'i1', 50, 200)], { stockAdjustments: [{ id: 'a1', itemId: 'i1', date: '2026-07-01', qty: -5, reason: 'Broken' }] });
    o.fifo = await go([IT('i1', { costingMethod: 'fifo' })], [BUY('2026-05-01', 'i1', 10, 100), BUY('2026-05-02', 'i1', 10, 200), SELL('2026-06-01', 'i1', 10, 300)]); o.avg = await go([IT('i1')], [BUY('2026-05-01', 'i1', 10, 100), BUY('2026-05-02', 'i1', 10, 200), SELL('2026-06-01', 'i1', 10, 300)]);
    o.early = await go([IT('i1')], [SELL('2026-05-01', 'i1', 10, 80), BUY('2026-05-05', 'i1', 10, 50)]); o.early2 = await go([IT('i1', { costingMethod: 'fifo' })], [SELL('2026-05-01', 'i1', 10, 80), BUY('2026-05-05', 'i1', 15, 50)]); return o; });
  ok(() => J(r.ret) === '[3000,5600,true,5600]', 'goods returned to the supplier leave the stock', r.ret); ok(() => r.sret[2] && r.sret[1] === 7700, 'goods returned by a customer come back into the stock', r.sret);
  ok(() => J(r.adj) === '[2300,6300,true,6300]', 'broken goods taken off the stock lower the profit', r.adj); ok(() => J(r.fifo) === '[2000,2000,true,2000]' && J(r.avg) === '[1500,1500,true,1500]', 'first in first out and average cost are both respected', r);
  ok(() => J(r.early) === '[300,0,true,0]' && J(r.early2) === '[300,250,true,250]', 'a sale entered before its purchase leaves no stock that is not there', r);
  // years: each has its own change, together they are the whole; a year put in the archive keeps the totals
  r = await see(page, async () => { await shop([IT('i1')], [BUY('2025-05-01', 'i1', 100, 140), SELL('2025-06-01', 'i1', 50, 200), SELL('2026-06-01', 'i1', 30, 200), BUY('2026-08-01', 'i1', 10, 140)], { co: { fyStart: '2025-04-01', booksFrom: '2025-04-01' } }); const p = (a, b) => scheduleIIIProfitLossData(a, b), a = p('2025-04-01', '2026-03-31'), b = p('2026-04-01', '2027-03-31'), at = d => { const c = scheduleIIIBalanceSheetData(p(null, d).profitForPeriod, d); return [c.inventoriesTotal, r2(c.totalAssets - c.totalEquityAndLiab)]; }, S = dashboardIncomeFYSeries(3).map(x => x.netProfit ?? x.profit ?? x.net); return { a: [a.profitForPeriod, a.changesInInventories], b: [b.profitForPeriod, b.changesInInventories], all: p().profitForPeriod, m1: at('2026-03-31'), mid: at('2025-05-15'), now: at('2026-12-27'), S, keys: Object.keys(dashboardIncomeFYSeries(3)[0]) }; });
  ok(() => J(r.a) === '[3000,-7000]' && J(r.b) === '[1800,2800]' && r.all === 4800, 'two years: 3,000 and 1,800, together 4,800', r); ok(() => J([r.m1, r.mid, r.now]) === '[[7000,0],[14000,0],[4200,0]]', 'the Balance Sheet is right on any date', r);
  r = await see(page, async () => { currentCompany.closedFYs = ['2025-26']; currentCompany.lockDate = '2026-03-31'; const a = look(); window.nextArchivableFY = () => '2025-26'; const fy = '2025-26'; try { nextArchivableFY = () => fy; } catch (e) { } await archiveFY(fy); await wait(300); const b = look(); await reopen(); const c = look(); return { left: state.vouchers.length, a: [a.net, a.stock, a.gaps, same(a) || a.profits], b: [b.net, b.stock, b.gaps], c: [c.net, c.stock, c.gaps] }; });
  ok(() => r.left === 2 && r.b[1] === 4200 && r.b[0] === 4800 && r.b[2].every(g => !g) && J(r.b) === J(r.c), 'after the old year goes into the archive the profit, the stock and the balance are the same', r);
  // the owner decides
  r = await see(page, async () => { await shop([IT('i1')], [BUY('2026-05-01', 'i1', 100, 140), SELL('2026-06-01', 'i1', 50, 200)], { led: [stk(0)] }); const a = look(); await rbStockSave({ mode: 'ledger' }); const b = look(); await reopen(); const c = look(); __fsDeny = (o, p) => o === 'write' && p === 'companies/co1'; said.length = 0; try { await rbStockSave({ mode: 'items' }); } catch (e) { } const d = look(); __fsDeny = null; return [a.net, b.net, c.net, d.net, same(b), said.join()]; });
  ok(() => J(r.slice(0, 5)) === '[3000,-4000,-4000,-4000,true]' && /not saved/i.test(r[5]), 'a company that posts its own stock can switch this off; a refused save changes nothing', r);
  // the panel under the statement and its window, by hand
  r = await see(page, async () => { const o = {}, $ = q => document.querySelector(q); await shop([IT('i1')], [BUY('2026-05-01', 'i1', 100, 140), SELL('2026-06-01', 'i1', 50, 200)], { led: [stk(0)] }); view = 'reports'; reportsSelected = 'incomeStatement'; render(); o.panel = !!$('#rbStockNote'); reportsSelected = 'balanceSheet'; render(); const row = $('tr[data-ledger-detail="rb_stock_reg"]'); o.row = !!row; row.click(); o.byRow = !!$('#stockBooksSave'); $('#stockBooksCancel').click(); $('[data-stock-books]').click(); o.led = [...document.querySelectorAll('[data-stock-in]')].map(i => i.checked); $('input[name="stockMode"][value="ledger"]').click(); $('#stockBooksSave').click(); await new Promise(z => setTimeout(z, 300)); o.closed = !$('#stockBooksSave'); o.after = [look().stock, $('#rbStockNote').textContent.includes('The item list is not added')]; return o; });
  ok(() => r.panel && r.row && r.byRow && J(r.led) === '[true]' && r.closed && J(r.after) === '[0,true]', 'the window opens from the panel and from the row, and its choice is used at once', r);
  errs.push(...errors); await browser.close();
  // the sample companies: all balance as before, one profit everywhere
  const D = await demos(FILE); await D.page.evaluate(kit); const bad = [], seen = [];
  for (const [id] of D.ids) { const x = await see(D.page, async id => { await demo(id); const l = look(), on = typeof rbStockOn === 'function' && rbStockOn(); const op = Math.round(-state.ledgers.reduce((s, l) => s + (l.opening || 0), 0) * 100) / 100; const c = cfoPnl('2026-11'); const w = rbPnl('2026-11-01', '2026-11-30'); return { on, net: l.net, gaps: l.gaps, op, p: l.profits, stock: l.stock, reg: l.reg, cfo: [c.np, w.np, incomeStatementDataForPeriod('2026-11-01', '2026-11-30').profitForPeriod].map(Math.round) }; }, id); seen.push([id, x]);
    const y = ['ifrs', 'sched', 'net'].map(k => x.p && Math.round(x.p[k])), z = ['year', 'schedY', 'rbPnl', 'ask', 'period'].map(k => x.p && Math.round(x.p[k])); if (x.error || new Set(y).size > 1 || new Set(z).size > 1 || new Set(x.cfo).size > 1 || x.gaps.some(g => Math.abs(g) > 1)) bad.push([id, x]); }
  ok(() => D.ids.length === 13 && !bad.length, 'the 13 sample companies: one profit everywhere and every Balance Sheet balances', bad.slice(0, 3));
  // goods that are bought and never used up: no ratio of a cost that is not there. And the Indian sample uses its material.
  let q = await see(D.page, async () => { const words = () => { const o = document.createElement('div'); view = 'reports'; reportsSelected = 'financialPerformance'; render(); return document.querySelector('#mainContent').innerText; }, bad = t => (t.match(/-?\d[\d,]*(?:\.\d+)?× a year[^.]*|consumes -[\d.]+%|-[\d,]{2,} days/g) || []);
    await demo('co_skdemo'); const F = fyBoundsForLabel(fyLabelForDate('2026-09-30')), is = incomeStatementDataForPeriod(F.start, '2026-09-30'), b = state.items.map(i => { const s = stockValuation(i, null); return [i.name, s.value]; }), t = words();
    state.stockAdjustments = []; state.vouchers = state.vouchers.filter(v => v.type !== 'Sales' || !(v.items || []).length); rbDataVersion++; const u = words(); return { share: is.costOfSales / is.revenue, b, t: bad(t).filter(x => /-/.test(x)), u: bad(u).filter(x => /-|^0/.test(x)), days: /Inventory turns over/.test(t) }; });
  ok(() => q.share > 0.25 && q.share < 0.5 && q.b.slice(0, 3).every(x => x[1] > 0) && q.b.reduce((s, x) => s + x[1], 0) < 6e6 && !q.t.length && q.days, 'the Indian sample turns its material into goods: a normal cost of sales and a normal stock', q);
  ok(() => !q.u.length, 'without a cost of sales the report does not work out a turnover or a number of days', q);
  if (process.env.SHOW) seen.forEach(s => console.log(J(s))); errs.push(...D.errors); await D.browser.close(); end(errs);
})();
