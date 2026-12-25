// h130 — dates typed as text in bank statements and voucher files: dots, short years, month first in the USA.
const path = require('path'); const { open } = require('./harness');
const FILE = process.env.RB_FILE || process.argv[2] || path.join(__dirname, '..', 'index.html');
let pass = 0, fail = 0; const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 900)); } };
const T = { // typed: [everywhere else, in a US company]
  '01/12/2026':['2026-12-01', '2026-01-12'], '01.12.2026':['2026-12-01', '2026-01-12'], '01-12-2026':['2026-12-01', '2026-01-12'], '1/12/26':['2026-12-01', '2026-01-12'], '01-12-26':['2026-12-01', '2026-01-12'], '01.12.26':['2026-12-01', '2026-01-12'],
  '25/12/2026':['2026-12-25', '2026-12-25'], '12/25/2026':['2026-12-25', '2026-12-25'], '25/12/26':['2026-12-25', '2026-12-25'], '12/25/26':['2026-12-25', '2026-12-25'], '25.12.2026':['2026-12-25', '2026-12-25'], '01/12/2026 14:30:05':['2026-12-01', '2026-01-12'], '01.12.2026 09:15':['2026-12-01', '2026-01-12'] };
const S = { '2026-12-01':'2026-12-01', '2026/12/1':'2026-12-01', '2026.12.01':'2026-12-01', '2026-12-01T23:50:00':'2026-12-01', '1 Dec 2026':'2026-12-01', '01-Dec-2026':'2026-12-01', '01-Dec-26':'2026-12-01', '01/Dec/2026':'2026-12-01', '1 December 2026':'2026-12-01', 'Dec 1, 2026':'2026-12-01', 'December 1 2026':'2026-12-01', 'Tue Dec 01 2026':'2026-12-01', '29/02/2028':'2028-02-29',
  '31/02/2026':'', '31.13.2026':'', '45/45/2026':'', 'Total':'', 'Opening balance':'', '123456':'', '1,250.00':'', '-':'', '':'' };
(async () => {
  const { browser, page, errors } = await open(FILE, { ctx:{ timezoneId:'Asia/Kolkata' }, secure:true });
  for (const [c, us] of [['India', 0], ['United Arab Emirates', 0], ['Russia', 0], ['United Kingdom', 0], ['Kenya', 0], ['Nigeria', 0], ['United States', 1]]) {
    const r = await page.evaluate(([c, T, S]) => {
      currentCompany = { id:'x', name:'Demo Trading Co.', country:c }; state = Object.assign(state || {}, { ledgers:[], vouchers:[] });
      const o = { t:{}, s:{}, v:{}, us:rbIsUs() }; T.forEach(x => { o.t[x] = parseImportDate(x); if (!/:/.test(x)) o.v[x] = vxParseDate(x); }); S.forEach(x => { o.s[x] = parseImportDate(x); });
      const H = ['Date', 'Narration', 'Debit', 'Credit'], rows = [['01.12.2026', 'Rent', '500', ''], ['05/11/26', 'Sale', '', '900'], ['Total', '', '500', '900']];
      o.recon = reconStmtLines({ headers:H, rows }).map(x => x.date).join(); o.arp = arpReadStatement(H, rows).L.map(x => x.date).join();
      importState = { headers:H, rows:rows.slice(0, 2), dateCol:'Date', descCol:'Narration', debitCol:'Debit', creditCol:'Credit', amountCol:'', typeCol:'', colMode:'split' }; const t = importRowsToTransactions(); o.smart = (Array.isArray(t) ? t : t.txns || []).map(x => x.date).join(); importState = null; return o;
    }, [c, Object.keys(T), Object.keys(S)]);
    ok(r.us === !!us, c + ': country', r.us);
    const bad = Object.keys(T).filter(k => r.t[k] !== T[k][us]).map(k => [k, r.t[k]]), bs = Object.keys(S).filter(k => r.s[k] !== S[k]).map(k => [k, r.s[k]]), bv = Object.keys(r.v).filter(k => r.v[k] !== T[k][us]).map(k => [k, r.v[k]]);
    ok(!bad.length, c + ': number dates', bad); ok(!bs.length, c + ': other dates, and text that is not a date', bs); ok(!bv.length, c + ': voucher import', bv);
    const w = us ? '2026-01-12,2026-05-11' : '2026-12-01,2026-11-05'; ok(r.recon === w && r.arp === w && r.smart === w, c + ': Reconcile, supplier statement, Smart Import', [r.recon, r.arp, r.smart]);
  }
  const f = await page.evaluate(async () => { currentCompany.country = 'India'; const f = new File(['Date,Narration,Withdrawal,Deposit\n01/12/26,NEFT RENT,500,\n25.12.2026,UPI SALE,,900\n'], 'bank.csv', { type:'text/csv' }), l = await aiReadStatementFile(f); return (l.lines || l).map(x => x.date).join(); });
  ok(f === '2026-12-01,2026-12-25', 'AI statement reader with a CSV file', f);
  ok(!errors.length, 'no errors', errors.slice(0, 3)); await browser.close(); console.log(`h130 date styles: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(1); });
