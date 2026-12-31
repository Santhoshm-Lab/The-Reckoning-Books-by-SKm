// h59 — AI bank reconciliation, GST & tax copilot, AI financial analyst, year-end close & audit.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out59'; fs.mkdirSync(OUT, { recursive:true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
async function books(o){
  const h = await open((process.env.RB_FILE || '/home/claude/rb/index.html'), { viewport:{ width:1366, height:900 }, ...(o||{}) });
  h.page.on('dialog', d => d.accept().catch(()=>{}));
  await h.page.evaluate(async () => {
    __fsStore.users = { u1:{ id:'u1', name:'Santhosh Kumar', username:'santhosh', role:'user', plan:'paid', planExpiry:'2027-12-01' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); const c = JSON.parse(JSON.stringify(__fsStore.companies.co_skdemo)); c.id='c1'; c.name='Sri Lakshmi Traders'; c.gstin='33AAACL9999K1Z2'; // Match the recipient of the synthetic GSTR-2B file below.
     c.ownerId='u1'; c.groupId=null; __fsStore.companies.c1 = c; delete __fsStore.companies.co_skdemo;
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    await loadFeatureFlags(); await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(__fsStore.companies.c1))); tourStep=-1; modal=null;
    aiBook().introSeen = true; render(); });
  await h.page.waitForTimeout(400); return h;
}
(async () => {
  const { browser, page, errors } = await books();
  const tab = async t => { await page.evaluate(t => { view='ai'; aiTab=t; render(); }, t); await page.waitForTimeout(250); };

  // ---- module shell
  await tab('home');
  const sh = await page.evaluate(() => ({ tabs:document.querySelectorAll('.ai-tabs2 [role="tab"],.ai-tabs2 ~ .rb-menu [role="tab"]').length, cards:document.querySelectorAll('.ai-card').length, adv:['recon','tax','analyst','yearend'].every(k => document.querySelector(`.ai-card[data-ai-tab="${k}"]`)), stats:['recon','tax','analyst','yearend'].map(k => document.querySelector(`.ai-card[data-ai-tab="${k}"] .ai-card-s`).textContent) }));
  ok(sh.tabs === 16 && sh.cards === 12 && sh.adv && sh.stats.every(s => s.length > 3), 'four new tools: tabs + home cards with a live status line: ' + JSON.stringify(sh));
  await tab('centre'); ok(await page.evaluate(() => document.querySelectorAll('.gv-pg').length === 1 && aiTab === 'centre'), 'the sixteenth tab opens the AI Accounting Centre'); await tab('home');
  await page.evaluate(() => document.querySelector('.ai-card[data-ai-tab="analyst"]').click()); await page.waitForTimeout(250);
  ok(await page.evaluate(() => aiTab==='analyst' && !!document.querySelector('#aiAnForm')), 'a home card opens its tool');

  // ---- bank reconciliation
  await page.evaluate(() => {
    const P = (id, date, type, entries, narration) => state.vouchers.push({ id, date, type, narration, entries, createdAt:'2026-10-01T10:00:00Z' });
    P('r_ref', '2026-10-02', 'Receipt', [{ ledgerId:'l_bank', dr:25317, cr:0 }, { ledgerId:'sk_sundeb1', dr:0, cr:25317 }], 'NEFT from Rahul Enterprises UTR 88812345');
    P('r_c1', '2026-10-05', 'Receipt', [{ ledgerId:'l_bank', dr:12345.5, cr:0 }, { ledgerId:'sk_sundeb2', dr:0, cr:12345.5 }], 'Cheque 401122 Nova Corp');
    P('r_c2', '2026-10-05', 'Receipt', [{ ledgerId:'l_bank', dr:7610.25, cr:0 }, { ledgerId:'sk_sundeb2', dr:0, cr:7610.25 }], 'Cheque 401123 Nova Corp');
    P('r_pay', '2026-10-08', 'Payment', [{ ledgerId:'sk_sundcr1', dr:15432, cr:0 }, { ledgerId:'l_bank', dr:0, cr:15432 }], 'NEFT to Om Traders');
    P('r_tr', '2026-10-09', 'Payment', [{ ledgerId:'sk_sundcr2', dr:9876, cr:0 }, { ledgerId:'l_bank', dr:0, cr:9876 }], 'Cheque 000555 Prime Vendors');
    saveVouchers(); aiCache.m = {}; });
  const csv = 'Date,Narration,Ref No,Withdrawal Amt,Deposit Amt,Balance\n'
    + '03/10/2026,NEFT CR RAHUL ENTERPRISES,88812345,,25317.00,525317.00\n'
    + '06/10/2026,CLEARING DEPOSIT,,,19955.75,545272.75\n'
    + '08/10/2026,NEFT DR OM TRADERS,,15442.00,,529830.75\n'
    + '10/10/2026,SMS ALERT CHARGES,,35.40,,529795.35\n'
    + '11/10/2026,INTEREST CREDITED,,,1250.00,531045.35\n';
  fs.writeFileSync(OUT + '/stmt.csv', csv);
  await tab('recon');
  await page.evaluate(() => { aiUi.rc.bankId = 'l_bank'; render(); });
  await page.setInputFiles('#aiRcFile', OUT + '/stmt.csv'); await page.waitForTimeout(900);
  const rc = await page.evaluate(() => { const r = aiUi.rc.res; return r && { lines:aiUi.rc.lines.length, m:r.matched.map(x => x.b.voucherId + '|' + x.conf + '|' + x.why), g:r.groups.map(x => x.bs.map(b => b.voucherId).sort().join('+')), n:r.near.map(x => x.b.voucherId + '|' + x.diff), f:r.fresh.map(x => x.l.amount), tr:r.transit.some(b => b.voucherId==='r_tr'), bal:aiUi.rc.stmtBal }; });
  ok(rc && rc.lines === 5 && rc.bal === '531045.35', 'reads a CSV statement and picks the closing balance from the last line: ' + JSON.stringify(rc && { lines:rc.lines, bal:rc.bal }));
  ok(rc && rc.m.some(x => x.startsWith('r_ref|100|Reference 88812345 and amount match')), 'exact amount + reference number → matched at 100%: ' + JSON.stringify(rc && rc.m));
  ok(rc && rc.g.includes('r_c1+r_c2'), 'one deposit covering two cheques → grouped match');
  ok(rc && rc.n.includes('r_pay|10'), 'amount off by ₹10 → flagged as a bank charge');
  ok(rc && rc.f.includes(35.4) && rc.f.includes(1250), 'lines not in the books are listed to post');
  ok(rc && rc.tr, 'an uncleared cheque shows as “in books, not in bank”');
  await page.screenshot({ path: OUT + '/t_recon_first.png' });
  ok(await page.evaluate(() => !!document.getElementById('aiRcOld')), 'years of never-ticked entries → offer to mark the ones before the statement as cleared');
  await page.evaluate(() => document.getElementById('aiRcOld').click()); await page.waitForTimeout(500);
  ok(await page.evaluate(() => aiUi.rc.res.transit.length <= 5 && aiUi.rc.res.transit.some(b => b.voucherId==='r_tr') && aiUi.rc.res.matched.length === 1), 'after that only this period is left to reconcile: ' + await page.evaluate(() => aiUi.rc.res.transit.length));
  const brs = await page.evaluate(() => { const b = aiReconBrs('l_bank', aiUi.rc.res, aiUi.rc.stmtBal); return { ...b, calc: r2(b.books - b.depNot + b.chqNot + b.bankIn - b.bankOut + b.nearAdj), rows:document.querySelectorAll('.ai-brs-t tr').length }; });
  ok(brs.expected === brs.calc && brs.nearAdj === -10 && brs.bankIn === 1250 && brs.bankOut === 35.4 && brs.rows >= 7, 'bank reconciliation statement adds up: ' + JSON.stringify(brs));
  await page.screenshot({ path: OUT + '/t_recon.png', fullPage:false });
  // the deposit names nobody, so the two cheques are only a suggestion: the user ticks it
  ok(await page.evaluate(() => { const g = aiUi.rc.res.groups.find(x => x.bs.length === 2); const w = g && !g.sel && /^Check first/.test(g.why); if(g) g.sel = true; return w; }), 'a grouped match without a name on the line is not ticked by itself');
  // make sure every new line has a ledger, then apply
  await page.evaluate(() => { aiUi.rc.res.fresh.forEach(f => { f.sel = true; if(!f.ledgerId){ f.ledgerId = f.l.side==='in' ? (state.ledgers.find(l => bucketOf(l)==='dinc') || {}).id : 'sk_iexp_tel'; } }); aiUi.rc.stmtBal = String(aiReconBrs('l_bank', aiUi.rc.res, '').expected); render(); });
  const before = await page.evaluate(() => ({ v:state.vouchers.length, rec:(state.reconciliations||[]).length }));
  await page.evaluate(() => document.getElementById('aiRcApply').click()); await page.waitForFunction(n => (state.reconciliations||[]).length > n, before.rec, { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(300);
  const after = await page.evaluate(() => { const cl = id => state.bankClears.some(c => c.ledgerId==='l_bank' && c.voucherId===id); const ch = state.vouchers.find(v => /Bank charge on NEFT DR OM/.test(v.narration||'')); return { v:state.vouchers.length, rec:(state.reconciliations||[]).length, ref:cl('r_ref'), c1:cl('r_c1'), c2:cl('r_c2'), pay:cl('r_pay'), tr:cl('r_tr'), charge: ch ? ch.entries.find(e => e.dr).dr : 0, chargeCleared: ch ? cl(ch.id) : false, saved: (__fsStore.companies.c1.bankClears||[]).length }; });
  ok(after.ref && after.c1 && after.c2 && after.pay && !after.tr, 'apply ticks the matched entries in Reconcile (not the cheque still in transit)');
  ok(after.charge === 10 && after.chargeCleared && after.v === before.v + 3, 'posts the ₹10 bank charge and the 2 new lines: ' + JSON.stringify(after));
  ok(after.rec === before.rec + 1, 'statement agrees → reconciliation saved to the history');
  const undoId = await page.evaluate(() => state.automationLog.find(a => /AI reconciliation/.test(a.text)).id);
  await page.evaluate(async id => { await automationUndoHandlers[id](); }, undoId); await page.waitForTimeout(500);
  ok(await page.evaluate(() => !state.bankClears.some(c => c.voucherId==='r_ref') && !state.vouchers.some(v => /Bank charge on NEFT DR OM/.test(v.narration||''))), 'undo removes the ticks and the posted entries');
  // autopilot: only 95%+
  await page.evaluate(() => { aiUi.rc.res = aiReconMatch('l_bank', aiUi.rc.lines); aiUi.rc.auto = true; render(); });
  await page.evaluate(() => document.getElementById('aiRcApply').click()); await page.waitForTimeout(800);
  ok(await page.evaluate(() => state.bankClears.some(c => c.voucherId==='r_ref') && !state.bankClears.some(c => c.voucherId==='r_c1') && !state.bankClears.some(c => c.voucherId==='r_pay')), 'autopilot ticks only what the AI is 95%+ sure of');
  await page.evaluate(() => { aiUi.rc.auto = false; });
  // PDF statement parsing (text PDF)
  const pdf = await page.evaluate(async () => {
    const orig = aiPdfText; aiPdfText = async () => ['Statement of account', '01/10/2026 Opening Balance 5,00,000.00', '02-10-2026 NEFT CR RAHUL 88812345 25,317.00 5,25,317.00', '03-Oct-2026 ATM WDL 5,000.00 5,20,317.00', 'Page 1 of 1'].join('\n');
    try{ return await aiReadStatementPdf({ name:'s.pdf', type:'application/pdf' }); } finally { aiPdfText = orig; } });
  ok(pdf.length === 2 && pdf[0].side==='in' && pdf[0].amount===25317 && pdf[1].side==='out' && pdf[1].date==='2026-10-03' && pdf[1].balance===520317, 'reads a text PDF statement (dates, amounts, in/out from the running balance): ' + JSON.stringify(pdf));

  // ---- GST & tax copilot
  await page.evaluate(() => {
    const sup = state.ledgers.find(l => l.id==='sk_sundcr1'); sup.gstin = '33ABCDE1234F1Z5'; sup.isMSME = true; sup.creditDays = 30;
    const P = (id, date, type, entries, narration) => state.vouchers.push({ id, date, type, narration, entries, createdAt:'2026-10-01T10:00:00Z' });
    P('g_p1', '2026-10-04', 'Purchase', [{ ledgerId:'sk_purch', dr:10000, cr:0 }, { ledgerId:'l_icgst', dr:900, cr:0 }, { ledgerId:'l_isgst', dr:900, cr:0 }, { ledgerId:'sk_sundcr1', dr:0, cr:11800 }], 'Bill OT-101');
    P('g_p2', '2026-10-12', 'Purchase', [{ ledgerId:'sk_purch', dr:20000, cr:0 }, { ledgerId:'l_icgst', dr:1800, cr:0 }, { ledgerId:'l_isgst', dr:1800, cr:0 }, { ledgerId:'sk_sundcr1', dr:0, cr:23600 }], 'Bill OT-102');
    P('g_s1', '2026-10-15', 'Sales', [{ ledgerId:'sk_sundeb1', dr:59000, cr:0 }, { ledgerId:'sk_sales', dr:0, cr:50000 }, { ledgerId:'l_ocgst', dr:0, cr:4500 }, { ledgerId:'l_osgst', dr:0, cr:4500 }], 'Inv 9001');
    saveVouchers(); aiCache.m = {}; });
  await tab('tax');
  const g = await page.evaluate(() => { const x = aiGstCheck('2026-10'); return { out:x.out, itc:x.itc, pay:x.payable, label:x.per && x.per.label, err:x.error||'' }; });
  ok(!g.err && g.out >= 9000 && g.itc >= 5400 && g.pay === Math.max(0, +(g.out - g.itc).toFixed(2)), 'pre-filing check: output GST, input credit and net payable: ' + JSON.stringify(g));
  ok(await page.evaluate(() => document.querySelectorAll('.ai-tax-grid > .panel').length === 5), 'tax copilot shows 5 checks (GST, 2B, TDS, advance tax, MSME)');
  const j2b = { data:{ gstin:'33AAACL9999K1Z2', rtnprd:'102026', docdata:{ b2b:[
    { ctin:'33ABCDE1234F1Z5', trdnm:'Om Traders', inv:[{ inum:'OT-101', dt:'04-10-2026', val:11800, itcavl:'Y', rev:'N', items:[{ txval:10000, cgst:900, sgst:900, igst:0 }] }] },
    { ctin:'33AAACL1234K1Z2', trdnm:'Lakshmi Steels', inv:[{ inum:'LS-55', dt:'20-10-2026', val:3540, itcavl:'Y', rev:'N', items:[{ txval:3000, cgst:270, sgst:270, igst:0 }] }] } ] } } };
  fs.writeFileSync(OUT + '/2b.json', JSON.stringify(j2b));
  await page.setInputFiles('#aiTx2b', OUT + '/2b.json'); await page.waitForTimeout(800);
  const r2b = await page.evaluate(() => { const r = gst2bReconcile(gst2b); return { c:r.counts, cards:document.querySelectorAll('.ai-2b').length, msg:document.querySelectorAll('[data-ai-2bmsg]').length, draft:document.querySelectorAll('[data-ai-2bdraft]').length }; });
  ok(r2b.c.matched >= 1 && r2b.c.onlybooks >= 1 && r2b.c.only2b >= 1, 'GSTR-2B: matched, not-filed-by-supplier and missing-in-books found: ' + JSON.stringify(r2b));
  ok(r2b.cards >= 2 && r2b.msg >= 1 && r2b.draft >= 1, 'each problem has an action (ask supplier / create purchase)');
  const msg = await page.evaluate(() => aiSupplierMsg(gst2bReconcile(gst2b).rows.find(r => r.status==='onlybooks')));
  ok(/OT-102/.test(msg) && /GSTR-1/.test(msg) && /Sri Lakshmi Traders/.test(msg), 'supplier message names the invoice and asks them to file: ' + msg.slice(0, 90));
  await page.evaluate(() => document.querySelector('[data-ai-2bdraft]').click()); await page.waitForTimeout(400);
  ok(await page.evaluate(() => view==='voucher' && vform && vform.type==='Purchase' && /LS-55/.test(vform.narration||'')), '“Create purchase” opens a Purchase voucher filled from GSTR-2B');
  await page.evaluate(() => { vform = null; });
  const ms = await page.evaluate(() => aiMsme43b('2026-12-01').map(x => x.inv.voucherId || x.l.id));
  ok(ms.length >= 1, 'MSME supplier bill older than 45 days is flagged for Sec 43B(h)');
  await tab('tax'); await page.screenshot({ path: OUT + '/t_tax.png' });

  // ---- financial analyst
  const an = await page.evaluate(() => {
    const a = aiAnalyze('Monthly sales this year'), b = aiAnalyze('Top 5 customers by sales last year'), c = aiAnalyze('Expenses by head last quarter as a pie'), d = aiAnalyze('Receipts vs payments by month');
    const fy = fyLabelForDate('2025-06-01'), fb = fyBoundsForLabel(fy), e = aiAnalyze('sales by month fy ' + fy.slice(0,4) + '-' + fy.slice(5));
    const salesFy = r2(state.ledgers.filter(l => bucketOf(l)==='sales').reduce((s, l) => s + aiSum(l.id, fb.start, fb.end), 0));
    return { a:[a.dim, a.chart, a.measure, a.rows.length], b:[b.dim, b.rows.length, b.P.label], c:[c.dim, c.chart], d:[d.measure, d.rows.every(r => r.value2!=null)], e:r2(e.rows.reduce((s, r) => s + r.value, 0)), salesFy };
  });
  ok(an.a[0]==='month' && an.a[1]==='line' && an.a[2]==='sales' && an.a[3] >= 1, 'plain words → monthly sales trend: ' + JSON.stringify(an.a));
  ok(an.b[0]==='customer' && an.b[1] >= 1 && an.b[1] <= 5 && /FY/.test(an.b[2]), 'top 5 customers last year: ' + JSON.stringify(an.b));
  ok(an.c[0]==='ledger' && an.c[1]==='pie', 'expenses by head as a pie');
  ok(an.d[0]==='rvp' && an.d[1], 'receipts vs payments side by side');
  ok(Math.abs(an.e - an.salesFy) < 1 && an.e > 0, 'report totals agree with the ledgers: ' + an.e + ' vs ' + an.salesFy);
  await tab('analyst');
  await page.fill('#aiAnText', 'Top 5 customers by sales this year'); await page.evaluate(() => document.getElementById('aiAnForm').requestSubmit()); await page.waitForTimeout(300);
  ok(await page.evaluate(() => !!document.querySelector('.ai-an-res') && (document.querySelectorAll('.ai-hbar').length >= 1 || !!document.querySelector('.ai-svg'))), 'builds the chart and table on screen');
  await page.evaluate(() => document.getElementById('aiAnSave').click()); await page.waitForTimeout(400);
  ok(await page.evaluate(() => (__fsStore.companies.c1.aiBook.reports||[]).length === 1 && !!document.querySelector('.ai-saved')), 'save report keeps it for the company');
  const dl = page.waitForEvent('download', { timeout:3000 }).catch(() => null);
  await page.evaluate(() => document.getElementById('aiAnCsv').click());
  ok(!!(await dl), 'CSV export downloads');
  await page.evaluate(() => { aiUi.an.q = 'Expenses by head last quarter as a pie'; aiUi.an.res = aiAnalyze(aiUi.an.q); render(); });
  ok(await page.evaluate(() => document.querySelectorAll('.ai-pie circle').length >= 2), 'pie chart draws segments');
  await page.screenshot({ path: OUT + '/t_analyst.png' });
  const wi = await page.evaluate(() => { const b = aiWhatIf({ price:0, volume:0, cost:0, fixed:0, days:0 }), s = aiWhatIf({ price:10, volume:0, cost:0, fixed:0, days:15 }); return { b:b.base.rev, s:s.scen.rev, p:s.scen.profit - s.base.profit, cash:s.cash, be:b.be }; });
  ok(Math.abs(wi.s - wi.b*1.1) < 1 && Math.abs(wi.p - wi.b*0.1) < 1 && wi.cash < 0, 'what-if: +10% price adds 10% of revenue to profit; slower collections tie up cash: ' + JSON.stringify(wi));
  await page.evaluate(() => { aiUi.an.sub = 'whatif'; render(); });
  await page.evaluate(() => { const s = document.querySelector('[data-ai-wi="price"]'); s.value = '5'; s.dispatchEvent(new Event('input', { bubbles:true })); }); await page.waitForTimeout(200);
  ok(await page.evaluate(() => aiUi.an.wi.price === 5 && /Profit goes up/.test(document.querySelector('.ai-wi-out').innerText)), 'slider updates the scenario live');
  const c13 = await page.evaluate(() => { aiCache.m = {}; const c = aiCash13(); let chain = Math.abs(c.weeks[0].open - c.cash) < 0.01; c.weeks.forEach((w, i) => { if(Math.abs(w.close - r2(w.open + w.inn - w.out)) > 0.01) chain = false; if(i && Math.abs(w.open - c.weeks[i-1].close) > 0.01) chain = false; }); return { n:c.weeks.length, chain, inn:c.weeks.reduce((s, w) => s + w.inn, 0), out:c.weeks.reduce((s, w) => s + w.out, 0), items:c.weeks.reduce((s, w) => s + w.items.length, 0) }; });
  ok(c13.n === 13 && c13.chain && c13.inn > 0 && c13.out > 0, '13-week cash: week-by-week roll-forward with expected receipts and payments: ' + JSON.stringify(c13));
  await page.evaluate(() => { aiUi.an.sub = 'cash13'; render(); });
  ok(await page.evaluate(() => document.querySelectorAll('.ai-c13-w').length === 13), '13-week chart renders');
  await page.screenshot({ path: OUT + '/t_cash13.png' });

  // ---- year-end
  const fy = await page.evaluate(() => fyLabelForDate('2026-01-15'));
  await page.evaluate(fy => { currentCompany.constitution = 'Private Limited Company'; aiUi.ye.fy = fy; aiUi.ye.sub = 'check'; aiUi.ye.rate = null; }, fy);
  await tab('yearend');
  const ye = await page.evaluate(() => ({ n:document.querySelectorAll('.ai-ye-i').length, keys:[...document.querySelectorAll('.ai-ye-i')].map(li => li.dataset.yeKey + ':' + li.className.match(/is-(\w+)/)[1]) }));
  ok(ye.n === 12, 'year-end checklist has 12 steps: ' + ye.keys.join(' '));
  if(ye.keys.includes('dep:todo')){
    await page.evaluate(() => document.querySelector('[data-ai-yeact="dep"]').click()); await page.waitForTimeout(700);
    ok(await page.evaluate(fy => state.fixedAssets.filter(a => assetDepreciationForFY(a, fy) > 0).every(a => (a.postedFYs||[]).includes(fy)) && document.querySelector('[data-ye-key="dep"]').classList.contains('is-ok'), fy), 'one click posts the year\'s depreciation');
  } else ok(false, 'depreciation step should be open at first: ' + ye.keys.join(' '));
  const tx = await page.evaluate(fy => aiYeTax(fy), fy);
  ok(tx.rate === 25.168 && Math.abs(tx.est - Math.max(0, tx.pbt)*0.25168) < 0.02, 'tax provision estimate at the company rate (25.168%): ' + JSON.stringify(tx));
  if(Math.abs(tx.delta) >= 1){
    await page.evaluate(() => document.querySelector('[data-ai-yeact="tax"]').click()); await page.waitForTimeout(700);
    const tv = await page.evaluate(fy => { const v = state.vouchers.find(x => x.aiTaxProv===fy); const exp = state.ledgers.find(l => l.name==='Income Tax Expense'); return v && { dr:v.entries.find(e => e.dr).dr, expDr: v.entries.find(e => e.dr).ledgerId===exp.id, date:v.date, after:aiYeTax(fy).delta, want:(() => { const e = fyBoundsForLabel(fy).end; return e > aiToday() ? aiToday() : e; })(), ok:document.querySelector('[data-ye-key="tax"]').classList.contains('is-ok') }; }, fy);
    ok(tv && Math.abs(tv.dr - Math.abs(tx.delta)) < 0.01 && tv.expDr && tv.date === tv.want && Math.abs(tv.after) < 1 && tv.ok, 'books the tax provision on the last day of the year; step turns green: ' + JSON.stringify(tv));
  } else ok(true, 'tax already booked');
  await page.screenshot({ path: OUT + '/t_yearend.png' });
  await page.evaluate(() => { aiUi.ye.sub = 'notes'; render(); });
  const nt = await page.evaluate(() => { const d = document.getElementById('aiYeNotesDoc'); const t = d.innerText; return { h:[...d.querySelectorAll('h3')].map(h => h.innerText), tables:d.querySelectorAll('table').length, ppeTotal: /Total/.test(t), co:/Sri Lakshmi Traders/.test(t), sch3:/Schedule III/.test(t) }; });
  ok(nt.h.length >= 9 && ['Corporate information','Significant accounting policies','Property, plant','Trade receivables','Trade payables','Cash and bank','Borrowings','Related party','Contingent'].every(k => nt.h.some(h => h.includes(k))), 'notes to accounts: all standard sections: ' + nt.h.join(' | '));
  ok(nt.tables >= 4 && nt.ppeTotal && nt.co && nt.sch3, 'notes have the PPE schedule, ageing tables and Schedule III wording for a company');
  const dl2 = page.waitForEvent('download', { timeout:3000 }).catch(() => null);
  await page.evaluate(() => document.getElementById('aiYeDoc').click());
  const d2 = await dl2; ok(!!d2 && /\.doc$/.test(d2.suggestedFilename()), 'notes download as a Word file');
  await page.screenshot({ path: OUT + '/t_notes.png' });
  await page.evaluate(() => { aiUi.ye.sub = 'audit'; render(); });
  const au = await page.evaluate(() => {
    let printed = ''; const ow = window.open; window.open = () => ({ document:{ write:h => { printed += h; }, close(){} } });
    document.getElementById('aiYeLetters').click(); window.open = ow;
    const sheets = window.__sheets = []; window.XLSX = { utils:{ book_new:() => ({}), aoa_to_sheet:a => ({ rows:a.length }), book_append_sheet:(wb, ws, n) => sheets.push(n + ':' + ws.rows) }, writeFile:(wb, f) => sheets.push('file:' + f) };
    document.getElementById('aiYeXlsx').click();
    return { letters:(printed.match(/Confirmation of balance/g)||[]).length, parties:document.querySelectorAll('[data-ai-yewa]').length, kpis:document.querySelectorAll('.ai-kpis div').length, sheets };
  });
  await page.waitForTimeout(300); au.sheets = await page.evaluate(() => window.__sheets);
  ok(au.letters >= 1 && au.letters === au.parties && au.kpis === 4, 'auditor pack: one confirmation letter per party with a balance: ' + JSON.stringify({ l:au.letters, p:au.parties }));
  ok(['Debtors','Creditors','Fixed Assets','Loans','Bank'].every(n => au.sheets.some(s => s.startsWith(n + ':'))) && au.sheets.some(s => /^file:.*_Audit_Pack_FY_/.test(s)), 'schedules workbook has Debtors, Creditors, Fixed Assets, Loans and Bank sheets: ' + JSON.stringify(au.sheets));
  await page.screenshot({ path: OUT + '/t_audit.png' });

  // ---- chat routes + inbox
  await page.evaluate(() => { aiTab = 'chat'; render(); });
  const send = async (t) => { await page.evaluate(t => aiChatSend(t), t); await page.waitForTimeout(250); return page.evaluate(() => { const m = aiUi.chat.msgs[aiUi.chat.msgs.length-1]; return { text:m.text, list:m.list||[], actions:(m.actions||[]).map(a => a.act) }; }); };
  let r = await send('Top 5 customers by sales this year');
  ok(/Sales by customer/.test(r.text) && r.actions.includes('an:report'), 'chat: report in plain words → answer + open chart: ' + r.text.slice(0, 80));
  r = await send('How will cash look for the next 13 weeks?');
  ok(/in 13 weeks/.test(r.text) && r.actions.includes('an:cash13'), 'chat: 13-week cash');
  r = await send('Is my GST ready to file?');
  ok(/output GST/.test(r.text) && r.actions.includes('tab:tax'), 'chat: GST ready to file → pre-filing check: ' + r.text.slice(0, 80));
  r = await send('year end checklist');
  ok(/Year-end FY/.test(r.text) && r.actions.includes('tab:yearend'), 'chat: year-end status');
  r = await send('reconcile my bank statement');
  ok(/HDFC|bank/i.test(r.list.join(' ') + r.text) && r.actions.includes('tab:recon'), 'chat: reconcile → last reconciled status');
  r = await send('what if I raise prices by 10%');
  ok(/profit was/.test(r.text) && r.actions.includes('an:whatif'), 'chat: what-if');
  r = await send('paid 2500 for electricity by bank');
  ok(/Payment/.test(r.text) && r.actions[0].startsWith('post:'), 'chat: entries still go to the posting card');
  await page.evaluate(() => aiChatAct('an:cash13')); await page.waitForTimeout(250);
  ok(await page.evaluate(() => aiTab==='analyst' && aiUi.an.sub==='cash13'), 'chat buttons open the right tool');
  ok(await page.evaluate(() => Array.isArray(aiInbox()) && aiInbox().every(i => i.act && i.key)), 'inbox still builds with the new checks');

  // ---- phone
  await page.setViewportSize({ width:390, height:844 });
  const wide = [];
  for(const t of ['recon','tax','analyst','yearend']){ await page.evaluate(t => { aiTab = t; render(); }, t); await page.waitForTimeout(250); const w = await page.evaluate(() => document.documentElement.scrollWidth); if(w > 392) wide.push(t + ':' + w); await page.screenshot({ path: OUT + `/p_${t}.png` }); }
  ok(!wide.length, 'phone width: no sideways scroll on the four new tools ' + wide.join(' '));
  await page.evaluate(() => { aiUi.ye.sub = 'check'; aiTab = 'yearend'; render(); }); await page.screenshot({ path: OUT + '/p_yearend_check.png' });

  ok(!errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e)).length, 'no page errors: ' + errors.slice(0, 3).join(' | '));
  console.log(`h59 advanced AI: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
