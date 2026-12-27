// Small builders for the verify_h145_*.js files: a company with purchases, sales and returns, and the statements read back.
const { books, counter } = require('./voucher-books');
const DAY = '2026-12-23T09:00:00Z';
async function kit(file, o = {}) {
  const r = await books(file, { asks: true, ...o }); if (!o.realClock) await r.page.clock.setFixedTime(new Date(DAY)); r.page.setDefaultTimeout(8000);
  await r.page.evaluate(() => {
    const E = (d, c, a) => [{ ledgerId: d, dr: a, cr: 0 }, { ledgerId: c, dr: 0, cr: a }]; let n = 0;
    // a company that is made again under the same name gets the standard tax ledgers as well
    window.fresh = (o => async function () { await o.apply(this, arguments); if (ensureCoreLedgers()) await saveLedgers(); said.length = 0; })(window.fresh);
    window.LL = (o = {}) => LED().map(l => o[l.id] !== undefined ? { ...l, opening: o[l.id] } : l);
    window.JV = (date, d, c, a, x) => ({ id: 'j' + (++n), date, type: 'Journal', narration: 'Journal', entries: E(d, c, a), createdAt: date + 'T08:00:00Z', ...x });
    window.PAY = (date, d, c, a, x) => JV(date, d, c, a, { type: 'Payment', ...x }); window.REC = (date, d, c, a, x) => JV(date, d, c, a, { type: 'Receipt', ...x });
    window.IT = (id, x) => ({ id, name: 'Item ' + id, unit: 'Nos', openingQty: 0, openingRate: 0, rate: 0, ...x });
    const goods = (type, d, c, sign) => (date, item, qty, rate, x = {}) => { const { disc, ...v } = x; return { id: type[0].toLowerCase() + (++n), date, type, narration: type, entries: E(d, c, Math.round(qty * rate * (100 - (disc || 0))) / 100), items: [{ itemId: item, qty, rate, ...(disc ? { disc } : {}) }], createdAt: date + 'T0' + sign + ':00:00Z', ...v }; };
    window.BUY = goods('Purchase', 'l_purc', 'l_supp', 5); window.SELL = goods('Sales', 'l_cust', 'l_sale', 6); window.CN = goods('Credit Note', 'l_sale', 'l_cust', 7); window.DN = goods('Debit Note', 'l_supp', 'l_purc', 7);
    // a company with these items and vouchers
    window.shop = async (items, vouchers, o = {}) => { rbDataVersion++; await fresh({ co: { items, vouchers, ledgers: LL(o.op).concat(o.led || []), ...(o.co || {}) } }); };
    // [profit, stock in the Balance Sheet, difference of the two Balance Sheets]
    window.four = () => { const is = incomeStatementData(), p = scheduleIIIProfitLossData(), b = scheduleIIIBalanceSheetData(p.profitForPeriod), c = balanceSheetIFRSData(is.profitForPeriod); return [r2(is.profitForPeriod), r2(b.inventoriesTotal), r2(b.totalAssets - b.totalEquityAndLiab), r2(c.totalAssets - c.totalEquityAndLiab)]; };
    window.main = () => (document.querySelector('#mainContent') || document.querySelector('main') || document.body);
    window.show = (v, rep) => { view = v; if (rep !== undefined) reportsSelected = rep; render(); return main().innerText.replace(/[ \t]+/g, ' '); };
    window.num = s => { const neg = /[−-]\s*[^\d\s]{0,4}\s?\d|\(/.test(s), x = parseFloat(String(s).replace(/[^\d.]/g, '')); return isNaN(x) ? null : neg ? -x : x; };
  });
  const c = counter(); let cur = '';
  // one check: what the page gives against what was worked out by hand
  const eq = async (m, want, f, a) => { let got; try { got = typeof f === 'function' ? await r.page.evaluate(f, a) : f; } catch (e) { got = 'error: ' + String(e.message).slice(0, 130); } c.ok(JSON.stringify(got) === JSON.stringify(want), m, { want, got }); return got; };
  return { ...r, ...c, eq, done: async () => { await r.browser.close(); c.end(r.errors.filter(e => !/Blocked script execution in 'about:(blank|srcdoc)'/.test(e))); } };
}
module.exports = { kit };
