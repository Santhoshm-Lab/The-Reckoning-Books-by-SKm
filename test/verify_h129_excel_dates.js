// h129 — dates from Excel files keep their day in every time zone (they came in one day early east of Greenwich).
// The Excel reader itself is not part of the tests, so date cells are made the way it hands them over: midnight on the
// device's clock less the seconds it loses in that zone (in browsers that count old time zones in whole minutes, so that is
// switched on here; h131 gives back exactly those seconds and tests both kinds of browser with real files). With XLSX_LIB=<xlsx.full.min.js> real files are read as well.
const fs = require('fs'), path = require('path'); const { open } = require('./harness');
const FILE = process.env.RB_FILE || process.argv[2] || path.join(__dirname, '..', 'index.html'), LIB = process.env.XLSX_LIB || '';
let pass = 0, fail = 0; const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } };
const zone = async ([tz]) => {
  const { browser, page, errors } = await open(FILE, { ctx:{ timezoneId:tz }, secure:true, ...(LIB ? { realJs:[[/xlsx/, LIB]] } : {}) });
  const r = await page.evaluate(() => {
    const g = Date.prototype.getTimezoneOffset; Date.prototype.getTimezoneOffset = function () { return Math.trunc(g.call(this)); };
    const lost = importLostMs() / 1000;
    const cell = (y, m, d, h, i) => new Date(new Date(y, m - 1, d, h || 0, i || 0).getTime() - lost * 1000), D = [cell(2026, 12, 1), cell(2026, 3, 31), cell(2027, 1, 1), cell(2024, 2, 29), cell(2026, 12, 1, 14, 30), cell(2026, 12, 1, 23, 30)], out = {};
    out.day = D.map(parseImportDate).join(); out.arp = D.map(d => arpReadStatement(['Date', 'Bill No', 'Debit'], [[d, '7', 5]]).L[0].date).join();
    out.text = ['Dec 1, 2026', '1 Dec 2026', '01/12/2026', '2026-12-01', 46357, 46357.6, '', 'n/a', new Date(NaN)].map(parseImportDate).join();
    out.recon = reconStmtLines({ headers:['Date', 'Narration', 'Debit', 'Credit'], rows:[[D[0], 'NEFT', 500, ''], [D[2], 'UPI', '', 900]] }).map(x => x.date).join();
    importState = { headers:['Date', 'Narration', 'Amount'], rows:[[D[0], 'Rent', 500]], dateCol:'Date', descCol:'Narration', amountCol:'Amount', typeCol:'', debitCol:'', creditCol:'', colMode:'single' };
    try{ const t = importRowsToTransactions(); out.smart = (Array.isArray(t) ? t : t.txns || []).map(x => x.date).join(); }catch(e){ out.smart = e.message; } importState = null;
    out.lost = lost; return out;
  });
  const six = '2026-12-01,2026-03-31,2027-01-01,2024-02-29,2026-12-01,2026-12-01';
  ok(tz !== 'Asia/Kolkata' || r.lost === 10, tz + ': seconds lost', r.lost); ok(r.day === six, tz + ': date cells, with and without a time', r.day); ok(r.arp === six, tz + ': supplier statement', r.arp);
  ok(r.text === '2026-12-01,2026-12-01,2026-12-01,2026-12-01,2026-12-01,2026-12-01,,,', tz + ': dates written as text or numbers', r.text);
  ok(r.recon === '2026-12-01,2027-01-01', tz + ': Reconcile', r.recon); ok(r.smart === '2026-12-01', tz + ': Smart Import', r.smart);
  if (LIB) {
    const x = await page.evaluate(async () => {
      const ws = XLSX.utils.aoa_to_sheet([['Date', 'Narration', 'Debit', 'Credit'], [{ t:'n', v:46357, z:'dd/mm/yyyy' }, 'NEFT', 500, ''], [{ t:'n', v:46388.5, z:'dd/mm/yyyy hh:mm' }, 'UPI', '', 900]]), wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'a');
      const f = new File([XLSX.write(wb, { type:'array', bookType:'xlsx' })], 'bank.xlsx'), p = await parseImportFile(f), out = { recon:reconStmtLines(p).map(x => x.date).join(), ai:(l => (l.lines || l).map(x => x.date).join())(await aiReadStatementFile(f)) };
      let got; const keep = vxImpLoadRows; vxImpLoadRows = rows => { got = rows.slice(1).map(r => r[0] instanceof Date ? importDay(r[0]) : r[0]).join(); }; vxPaint = () => {}; await vxImpReadFile(f); vxImpLoadRows = keep; out.vx = got; return out;
    });
    ok(x.recon === '2026-12-01,2027-01-01' && x.ai === '2026-12-01,2027-01-01' && x.vx === '2026-12-01,2027-01-01', tz + ': real Excel file', x);
  }
  ok(!errors.length, tz + ': no errors', errors.slice(0, 3)); await browser.close();
};
(async () => {
  const Z = [['Asia/Kolkata'], ['Asia/Dubai'], ['Asia/Riyadh'], ['Africa/Lagos'], ['Africa/Nairobi'], ['Europe/Moscow'], ['Europe/London'], ['America/New_York'], ['America/Los_Angeles'], ['UTC']];
  for (let i = 0; i < Z.length; i += 2) await Promise.all(Z.slice(i, i + 2).map(zone));
  const src = require('./harness').sourceOf ? require('./harness').sourceOf(FILE) : fs.readFileSync(FILE, 'utf8'); ok(/c instanceof Date \? importDay\(c\)/.test(src), 'voucher import reads the day the same way');
  console.log(`h129 excel dates: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(1); });
