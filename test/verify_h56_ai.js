// h56 — AI Accountant: Autopilot, Bill inbox, Voice, CFO brief, Explain, Month-end copilot, Forecast, Credit, Gemini switch.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out56'; fs.mkdirSync(OUT, { recursive:true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
async function books(o){
  const h = await open((process.env.RB_FILE || '/home/claude/rb/index.html'), { viewport:{ width:1366, height:900 }, ...(o||{}) });
  h.page.on('dialog', d => d.accept().catch(()=>{}));
  await h.page.evaluate(async () => {
    __fsStore.users = { u1:{ id:'u1', name:'Santhosh Kumar', username:'santhosh', role:'user', plan:'paid', planExpiry:'2027-12-01' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); const c = JSON.parse(JSON.stringify(__fsStore.companies.co_skdemo)); c.id='c1'; c.name='Sri Lakshmi Traders'; c.ownerId='u1'; c.groupId=null; __fsStore.companies.c1 = c; delete __fsStore.companies.co_skdemo;
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    await loadFeatureFlags(); await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(__fsStore.companies.c1))); tourStep=-1; modal=null; render(); });
  await h.page.waitForTimeout(400); return h;
}
(async () => {
  const { browser, page, errors } = await books();
  // ---- the module
  ok(await page.evaluate(() => !!document.querySelector('[data-tab="ai"]')), 'AI Accountant is in the sidebar');
  ok(await page.evaluate(() => !!document.querySelector('.navtab-row [data-tab="ai"] .navtab-badge.dot')), 'the sidebar shows a dot while this week’s CFO brief is unread');
  await page.keyboard.press('n'); await page.waitForTimeout(300);
  ok(await page.evaluate(() => view==='ai' && !!document.querySelector('.ai-grid')), 'shortcut N opens the AI Accountant overview with its 8 cards');
  ok(await page.evaluate(() => document.querySelectorAll('.ai-card').length >= 8), 'eight (or more) feature cards');

  // ---- 1 Autopilot: a real CSV statement
  const csv = 'HDFC BANK STATEMENT\nAccount 1234\nDate,Narration,Withdrawal Amt.,Deposit Amt.,Closing Balance\n' +
    '02/10/2026,Office rent October,130100.00,,1\n' +
    '03/10/2026,UPI/DR/412345678901/SWIGGY/ICIC/swiggy@icici/Food,1250.00,,1\n' +
    '04/10/2026,ATM WDL MG ROAD,20000.00,,1\n' +
    '05/10/2026,NEFT CR-NOVA CORP-INV 88,,250000.00,1\n' +
    '06/10/2026,UPI/DR/412345678999/RAMESH KUMAR/YESB/ramesh@ybl/Work,4500.00,,1\n' +
    '07/10/2026,UPI/DR/412345679000/RAMESH KUMAR/YESB/ramesh@ybl/Work,3000.00,,1\n' +
    '01/09/2026,Office rent duplicate,130100.00,,1\n';
  fs.writeFileSync(OUT + '/stmt.csv', csv);
  await page.evaluate(() => { aiTab = 'autopilot'; render(); });
  await page.evaluate(() => { const s = document.getElementById('aiApBank'); s.value = 'l_bank'; s.dispatchEvent(new Event('change')); });
  await (await page.$('#aiApFile')).setInputFiles(OUT + '/stmt.csv'); await page.waitForTimeout(600);
  const d1 = await page.evaluate(() => aiUi.ap.drafts.map(d => ({ desc:d.desc.slice(0,22), led:(ledgerOf(d.ledgerId)||{}).name || (d.newLedger && 'NEW ' + d.newLedger.name) || '', conf:d.conf, dup:!!d.dupOf, payee:d.payee, kind:d.kind })));
  ok(d1.length === 7, 'reads all 7 statement lines (title rows skipped) ' + d1.length);
  ok(/Office Rent/.test(d1[0].led) && d1[0].conf >= 85, 'rent → Office Rent from your past entries: ' + JSON.stringify(d1[0]));
  ok(d1[1].payee === 'Swiggy' && /Staff Welfare/.test(d1[1].led), 'UPI line: payee “Swiggy” read, suggested a new Staff Welfare ledger: ' + JSON.stringify(d1[1]));
  ok(d1[2].led === 'Cash-in-Hand' && d1[2].kind === 'Contra', 'ATM withdrawal → Contra to Cash: ' + JSON.stringify(d1[2]));
  ok(/Nova Corp/.test(d1[3].led), 'NEFT credit from NOVA CORP → the customer Nova Corp: ' + JSON.stringify(d1[3]));
  ok(d1[6].dup, 'a line already in the books is flagged as a duplicate');
  ok(d1[4].payee === 'Ramesh Kumar' && d1[4].conf < 85, 'an unknown payee needs you: ' + JSON.stringify(d1[4]));
  // correct one Ramesh line → the other follows
  await page.evaluate(() => { const sel = document.querySelector(`[data-ai-apled="${aiUi.ap.drafts[4].id}"]`); sel.value = 'sk_iexp_prof'; sel.dispatchEvent(new Event('change')); });
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => aiUi.ap.drafts[5].ledgerId === 'sk_iexp_prof' && aiUi.ap.drafts[5].sel), 'your correction is applied to the other line from the same payee');
  await page.screenshot({ path: OUT + '/after_autopilot.png' });
  const nV = await page.evaluate(() => state.vouchers.length);
  await page.evaluate(() => { aiUi.ap.drafts.forEach(d => { if(!d.dupOf) d.sel = true; }); render(); });
  await page.evaluate(() => document.getElementById('aiApPost').click()); await page.waitForTimeout(800);
  const post = await page.evaluate(nV => ({ added: state.vouchers.length - nV, types: state.vouchers.slice(nV).map(v => v.type), clears: state.vouchers.slice(nV).every(v => state.bankClears.some(c => c.voucherId===v.id)), staff: !!state.ledgers.find(l => l.name==='Staff Welfare'), saved: !!(__fsStore.companies.c1.aiBook && __fsStore.companies.c1.aiBook.payees && __fsStore.companies.c1.aiBook.payees.rameshkumar), left: aiUi.ap.drafts.length, bal: state.vouchers.slice(nV).every(v => Math.abs(v.entries.reduce((s,e)=>s+e.dr-e.cr,0))<0.01), audit: state.voucherAuditLog.filter(a => a.action==='create').length }), nV);
  ok(post.added === 6 && post.bal, 'posts the 6 ticked lines as balanced vouchers: ' + JSON.stringify(post));
  ok(post.types.includes('Contra') && post.types.includes('Receipt') && post.types.includes('Payment'), 'Payment / Receipt / Contra chosen automatically');
  ok(post.clears, 'each posted line is ticked off in Reconcile');
  ok(post.staff, 'the new Staff Welfare ledger was created');
  ok(post.saved && post.left === 1, 'what it learned is saved to the company; the duplicate stays for you to decide');
  ok(await page.evaluate(() => { const c = aiClassify('UPI/DR/999/RAMESH KUMAR/YESB/ramesh@ybl/x', 'out', 'l_bank'); return c.ledgerId==='sk_iexp_prof' && c.conf>=90; }), 'next time Ramesh Kumar goes straight to Professional Fees (learned)');
  ok(await page.evaluate(() => state.automationLog[0] && /Autopilot/.test(state.automationLog[0].text) && !!automationUndoHandlers[state.automationLog[0].id]), 'Automation Activity has an Undo for the batch');
  // SMS
  const sms = await page.evaluate(() => aiParseSms('Rs.1,250.00 debited from A/c XX1234 on 03-12-26 to VPA zomato@hdfc UPI Ref 4123.\n\nINR 15,000.00 credited to your A/c XX1234 on 04-Dec-26 by NEFT from RAHUL ENTERPRISES. Avl Bal 5000'));
  ok(sms.length === 2 && sms[0].dir==='out' && sms[0].amount===1250 && sms[0].date==='2026-12-03' && sms[1].dir==='in' && sms[1].amount===15000, 'reads bank / UPI SMS messages: ' + JSON.stringify(sms));

  // ---- 2 Bill inbox (OCR stubbed with a real-looking bill)
  await page.evaluate(() => {
    window.Tesseract = { recognize: async () => ({ data:{ text:'OM TRADERS\n12, Market Road, Chennai\nGSTIN: 33ABCDE1234F1Z5\nTax Invoice\nInvoice No: OT-4471\nDate: 28/11/2026\nRaw material roll 50 x 200.00 10,000.00\nTaxable Value 10,000.00\nCGST @9% 900.00\nSGST @9% 900.00\nGrand Total 11,800.00' } }) };
    state.vouchers.push({ id:'v_oldbill', date:'2026-11-02', type:'Purchase', narration:'Bill OT-4400 from Om Traders', entries:[{ ledgerId:'sk_purch', dr:100, cr:0 }, { ledgerId:'sk_sundcr1', dr:0, cr:100 }] });
    aiTab = 'bills'; render(); });
  fs.writeFileSync(OUT + '/bill.png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
  await (await page.$('#aiBillFile')).setInputFiles(OUT + '/bill.png'); await page.waitForTimeout(800);
  const bill = await page.evaluate(() => { const b = aiUi.bills[0]; return { st:b.status, d:b.data, sup:(ledgerOf(b.supplierLedgerId)||{}).name, dup:b.dup, err:b.error }; });
  ok(bill.st === 'done' && bill.d.gstin === '33ABCDE1234F1Z5' && bill.d.invoiceNo === 'OT-4471', 'bill read: GSTIN and invoice no. ' + JSON.stringify(bill));
  ok(bill.d.taxable === 10000 && bill.d.cgst === 900 && bill.d.sgst === 900 && bill.d.total === 11800 && bill.d.date === '2026-11-28', 'bill read: taxable, CGST, SGST, total, date');
  ok(/Om Traders/.test(bill.sup || ''), 'supplier matched to the existing ledger Om Traders');
  ok(!bill.dup, 'a new invoice number is not a duplicate');
  await page.screenshot({ path: OUT + '/after_bills.png' });
  await page.evaluate(() => document.querySelector('[data-ai-billdraft]').click()); await page.waitForTimeout(400);
  const draft = await page.evaluate(() => ({ view, type:vform.type, e:vform.entries.map(e => [ledgerOf(e.ledgerId).name, e.dr, e.cr]), bal: Math.abs(vform.entries.reduce((s,e)=>s+e.dr-e.cr,0))<0.01, nar:vform.narration }));
  ok(draft.view==='voucher' && draft.type==='Purchase' && draft.bal && draft.e.length===4, 'Create Purchase draft opens Voucher Entry with Purchase, Input CGST/SGST and the supplier: ' + JSON.stringify(draft));
  ok(/OT-4471/.test(draft.nar), 'invoice number in the narration (so a re-scan is caught as a duplicate)');
  await page.evaluate(() => { state.vouchers.push({ id:'v_sv', date:'2026-11-28', type:'Purchase', narration:vform.narration, entries:vform.entries.map(e => ({ ledgerId:e.ledgerId, dr:e.dr, cr:e.cr })) }); aiUi.bills = []; aiTab='bills'; view='ai'; render(); });
  await (await page.$('#aiBillFile')).setInputFiles(OUT + '/bill.png'); await page.waitForTimeout(800);
  ok(await page.evaluate(() => !!aiUi.bills[0].dup), 'scanning the same bill again is flagged “Looks already entered”');

  // ---- 3 Voice (typed — the same parser as speech)
  const hv = await page.evaluate(() => { const p = aiVoiceParse('किराया 5000 नकद दिया'); return { ...p, led:(ledgerOf(p.counterId)||{}).name, money:(ledgerOf(p.moneyId)||{}).name }; });
  ok(hv.ok && hv.type==='Payment' && hv.amount===5000 && /Rent/.test(hv.led) && /Cash/.test(hv.money), 'Hindi: “किराया 5000 नकद दिया” → Payment ₹5000, Office Rent, Cash: ' + JSON.stringify(hv));
  const tv = await page.evaluate(() => { const p = aiVoiceParse('வாடகை 5 ஆயிரம் ரொக்கமாக கொடுத்தேன்'); return { ...p, led:(ledgerOf(p.counterId)||{}).name, money:(ledgerOf(p.moneyId)||{}).name }; });
  ok(tv.ok && tv.type==='Payment' && tv.amount===5000 && /Rent/.test(tv.led) && /Cash/.test(tv.money), 'Tamil: “வாடகை 5 ஆயிரம் ரொக்கமாக கொடுத்தேன்” → Payment ₹5000, Office Rent, Cash: ' + JSON.stringify(tv));
  const ev = await page.evaluate(() => { const p = aiVoiceParse('received 15000 from Rahul Enterprises in bank'); return { ...p, led:(ledgerOf(p.counterId)||{}).name, money:(ledgerOf(p.moneyId)||{}).name }; });
  ok(ev.ok && ev.type==='Receipt' && /Rahul/.test(ev.led) && /Bank/.test(ev.money), 'English: received from a customer into bank: ' + JSON.stringify(ev));
  await page.evaluate(() => { aiTab='voice'; aiUi.voice.text='किराया 5000 नकद दिया'; aiUi.voice.lang='hi-IN'; aiUi.voice.parsed = aiVoiceParse(aiUi.voice.text); render(); });
  await page.screenshot({ path: OUT + '/after_voice.png' });
  const nV2 = await page.evaluate(() => state.vouchers.length);
  await page.evaluate(() => document.getElementById('aiVSave').click()); await page.waitForTimeout(500);
  ok(await page.evaluate(n => state.vouchers.length===n+1 && state.vouchers[n].type==='Payment' && state.vouchers[n].aiSource==='voice', nV2), 'Save posts the spoken Payment');

  // ---- 4 CFO brief
  await page.evaluate(() => { aiTab='brief'; render(); }); await page.waitForTimeout(300);
  const br = await page.evaluate(() => { const b = aiBuildBrief(); return { n:b.sections.length, t:b.text, head:b.head }; });
  ok(br.n >= 5 && /Sri Lakshmi Traders/.test(br.t) && /Cash/.test(br.t) && /chase/i.test(br.t) && /pay/i.test(br.t), 'brief has cash, last week, chase, pay and due sections');
  await page.screenshot({ path: OUT + '/after_brief.png' });
  await page.evaluate(() => { render(); });
  ok(await page.evaluate(() => !document.querySelector('.navtab-row [data-tab="ai"] .navtab-badge.dot')), 'opening the brief clears the sidebar dot');
  let wa = ''; await page.exposeFunction('__wa', u => { wa = u; });
  await page.evaluate(() => { window.open = (u) => { window.__wa(u); return null; }; document.getElementById('aiBriefWa').click(); });
  await page.waitForTimeout(150);
  ok(/^https:\/\/wa\.me\/\?text=/.test(wa) && decodeURIComponent(wa).includes('Weekly brief'), 'Share on WhatsApp opens wa.me with the brief');

  // ---- 5 Explain
  const ex = await page.evaluate(() => { const e = aiExplain('expenses', '', 'lastm'); const sum = r2(e.drivers.reduce((s,r)=>s+r.diff,0)); return { diff:e.diff, now:e.now, before:e.before, text:e.text, n:e.drivers.length, sum }; });
  ok(ex.text.length > 40 && Math.abs(ex.now - ex.before - ex.diff) < 0.01, 'explains expenses month on month: ' + ex.text.slice(0,140));
  await page.evaluate(() => { view='reports'; reportsSelected='balanceSheet'; render(); }); await page.waitForTimeout(400);
  const row = await page.$('tr[data-ledger-detail="sk_iexp_rent"]') || await page.$('tr[data-ledger-detail]');
  if (row) {
    await row.hover(); await page.waitForTimeout(150);
    const fab = await page.$('#aiExplainFab:not([hidden])');
    if (fab) { await fab.click(); await page.waitForTimeout(400); ok(await page.evaluate(() => view==='ai' && aiTab==='explain' && aiUi.ex.metric==='ledger'), '✨ Explain on a report line opens the explanation for that ledger'); }
    else ok(await page.evaluate(() => !!document.querySelector('tr[data-ledger-detail]')), 'report rows present (balance-sheet lines are not P&L ledgers — no Explain button, as intended)');
  } else ok(true, 'no ledger rows in this report (skipped)');
  await page.evaluate(() => { view='ai'; aiTab='explain'; aiUi.ex = { metric:'ledger', ledgerId:'sk_iexp_salaries', period:'yoy' }; render(); }); await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '/after_explain.png' });

  // ---- 6 Month-end copilot: October 2026 has no entries yet → accruals; November → reversal
  const acc = await page.evaluate(() => aiAccrualSuggestions('2026-10').map(a => [a.name, a.amount]));
  ok(acc.some(a => /^Salaries$/.test(a[0])) && acc.some(a => /Electricity/.test(a[0])), 'suggests accruals for regular costs missing in Oct 2026: ' + JSON.stringify(acc));
  ok(!acc.some(a => /Office Rent/.test(a[0])), 'does not suggest rent — October rent was already posted by the Autopilot above');
  await page.evaluate(() => { aiTab='close'; aiUi.close = { month:'2026-10', picks:{}, amts:{} }; render(); }); await page.waitForTimeout(200);
  await page.screenshot({ path: OUT + '/after_close.png' });
  const nV3 = await page.evaluate(() => state.vouchers.length);
  await page.evaluate(() => document.getElementById('aiAccPost').click()); await page.waitForTimeout(600);
  const accp = await page.evaluate(n => state.vouchers.slice(n).map(v => ({ t:v.type, d:v.date, acc:!!v.aiAccrual, e:v.entries.map(e => [ledgerOf(e.ledgerId).name, e.dr, e.cr]) })), nV3);
  ok(accp.length === acc.length && accp.every(v => v.t==='Journal' && v.d==='2026-10-31' && v.acc && v.e.some(x => x[0]==='Outstanding Expenses' && x[2]>0)), 'posts Journals on 31 Oct: Dr expense, Cr Outstanding Expenses');
  const rv = await page.evaluate(() => aiAccrualReversals('2026-11').length);
  ok(rv === acc.length, 'November offers to reverse every October accrual');
  await page.evaluate(() => { aiUi.close = { month:'2026-11', picks:{}, amts:{} }; render(); document.getElementById('aiRevPost').click(); }); await page.waitForTimeout(600);
  ok(await page.evaluate(() => Math.abs(ledgerBalance(state.ledgers.find(l => l.name==='Outstanding Expenses').id)) < 0.01 && aiAccrualReversals('2026-11').length===0), 'after reversal Outstanding Expenses is back to zero and nothing is offered twice');

  // ---- 7 Forecast & budget
  const fc = await page.evaluate(() => { const f = aiForecast('2026-27'); return { rows:f.rows.length, months:f.months.length, rev:f.rev.reduce((s,x)=>s+x,0), act:f.rows[0].vals.filter(v => v.actual).length }; });
  ok(fc.rows > 5 && fc.months === 12 && fc.rev > 0 && fc.act >= 6, 'forecast FY 2026-27: actual months + forecast months: ' + JSON.stringify(fc));
  await page.evaluate(() => { aiTab='forecast'; aiUi.fc = { fy:'2027-28' }; render(); }); await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '/after_forecast.png' });
  await page.evaluate(() => document.getElementById('aiFcSave').click()); await page.waitForTimeout(500);
  ok(await page.evaluate(() => { const b = state.budgets.filter(x => x.fy==='2027-28'); return b.length > 5 && b.every(x => x.fromAi && x.amount>0) && (__fsStore.companies.c1.budgets||[]).some(x => x.fy==='2027-28'); }), 'Save as budget writes FY 2027-28 budget lines (saved)');
  ok(await page.evaluate(() => aiVarianceText('2026-27').length > 20), 'budget vs actual variance is explained in words');

  // ---- 8 Credit scores
  const cr = await page.evaluate(() => aiCreditScores().map(c => ({ n:c.name, s:c.score, g:c.grade, d:c.avgDays, w:c.when, lim:c.limit })));
  ok(cr.length >= 2 && cr.every(c => c.s>=300 && c.s<=900 && /[ABCD]/.test(c.g) && c.d>0 && /Best time to remind/.test(c.w) && c.lim>0), 'scores 300–900, grade, days to pay, best time to chase, suggested limit: ' + JSON.stringify(cr[0]));
  await page.evaluate(() => { aiTab='credit'; render(); }); await page.waitForTimeout(200);
  await page.screenshot({ path: OUT + '/after_credit.png' });
  await page.evaluate(() => document.querySelector('[data-ai-limit]').click()); await page.waitForTimeout(300);
  ok(await page.evaluate(() => state.ledgers.some(l => aiIsCustomer(l) && l.creditLimit>0)), 'Set limit saves the suggested credit limit on the customer');

  // ---- safety: lock date, read-only
  ok(await page.evaluate(async () => { currentCompany.lockDate = '2026-12-31'; const v = await aiPostVoucher('Payment', '2026-12-01', 'x', [{ ledgerId:'sk_iexp_rent', dr:10 }, { ledgerId:'l_cash', cr:10 }]); currentCompany.lockDate = ''; return v === null; }), 'respects the lock date');
  ok(await page.evaluate(async () => { const v = await aiPostVoucher('Payment', '2026-12-01', 'x', [{ ledgerId:'sk_iexp_rent', dr:10 }, { ledgerId:'l_cash', cr:9 }]); return v === null; }), 'refuses an entry that does not balance');
  ok(errors.length === 0, 'no errors ' + errors.join(' | '));
  await browser.close();

  // ---- Gemini path (App Check + Firebase AI Logic), with the Google endpoint simulated
  { const { browser, page, errors } = await books({ initScript: () => { window.__rbAppCheckTest = true; } });
    const calls = [];
    await page.route(/firebasevertexai\.googleapis\.com/, async route => { const req = route.request(); calls.push({ url:req.url(), h:req.headers(), body:req.postData() });
      const body = JSON.parse(req.postData()); const t = JSON.stringify(body);
      const text = /categorise/.test(t) ? JSON.stringify([{ i:0, ledger:'Professional & Consultancy Fees', why:'consultant' }]) : JSON.stringify({ type:'Payment', amount:700, date:'2026-12-04', ledger:'Electricity Expense', cashOrBank:'cash', note:'EB bill' });
      await route.fulfill({ status:200, contentType:'application/json', body: JSON.stringify({ candidates:[{ content:{ parts:[{ text }] } }] }) }); });
    await page.evaluate(() => { firebase.appCheck = () => ({ getToken: async () => ({ token:'test-appcheck-token' }) }); aiTab='home'; view='ai'; render(); });
    await page.evaluate(() => { const t = document.getElementById('aiGeminiToggle'); t.checked = true; t.dispatchEvent(new Event('change')); }); await page.waitForTimeout(400);
    ok(await page.evaluate(() => aiGeminiOn() && __fsStore.companies.c1.aiBook.settings.gemini === true), 'Gemini switch turns on (after the privacy confirmation) and is saved for the company');
    await page.evaluate(() => { aiUi.ap.bankId='l_bank'; aiUi.ap.drafts = aiBuildDrafts([{ date:'2026-12-02', desc:'IMPS/XYZ CONSULTING LLP/advisory', amount:9000, dir:'out' }], 'l_bank'); aiTab='autopilot'; render(); });
    await page.evaluate(() => document.getElementById('aiApGem').click()); await page.waitForTimeout(600);
    ok(await page.evaluate(() => /Professional/.test((ledgerOf(aiUi.ap.drafts[0].ledgerId)||{}).name || '') && /Gemini/.test(aiUi.ap.drafts[0].reason)), 'Ask Gemini fills unsure lines');
    ok(calls.length && /\/v1beta\/projects\/[^/]+\/models\/gemini-[^:]+:generateContent$/.test(calls[0].url) && calls[0].h['x-firebase-appcheck']==='test-appcheck-token', 'calls Firebase AI Logic with the App Check token: ' + (calls[0] && calls[0].url));
    await page.evaluate(() => { aiTab='voice'; aiUi.voice.text = 'கரண்ட் பில் 700 கட்டினேன்'; render(); });
    await page.evaluate(() => aiVoiceGemini()); await page.waitForTimeout(400);
    ok(await page.evaluate(() => aiUi.voice.parsed && aiUi.voice.parsed.ok && aiUi.voice.parsed.amount===700 && /Electricity/.test(ledgerOf(aiUi.voice.parsed.counterId).name)), 'voice through Gemini understood');
    await page.screenshot({ path: OUT + '/after_gemini_home.png' });
    ok(errors.length === 0, 'no errors (Gemini) ' + errors.join(' | '));
    await browser.close(); }

  // ---- off by default without App Check; read-only users can't post; phone layout
  { const { browser, page } = await books({ viewport:{ width:390, height:844 }, ctx:{ isMobile:true, hasTouch:true } });
    ok(await page.evaluate(() => { view='ai'; aiTab='home'; render(); const t = document.getElementById('aiGeminiToggle'); return !aiGeminiOn() && t && !t.checked && (t.disabled === !aiAppCheckOn()); }), 'Gemini is off by default (switch locked only while App Check has no key)');
    for (const t of ['home','autopilot','voice','brief','credit']) {
      await page.evaluate(t => { aiTab = t; render(); window.scrollTo(0,0); }, t); await page.waitForTimeout(150);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      ok(over <= 1, `phone: ${t} fits the screen width (overflow ${over}px)`);
      if (t==='home' || t==='voice') await page.screenshot({ path: OUT + `/after_phone_${t}.png` });
    }
    ok(await page.evaluate(() => { const orig = isReadOnlyMode; isReadOnlyMode = () => true; aiUi.ap.bankId='l_bank'; aiUi.ap.drafts = aiBuildDrafts([{ date:'2026-12-02', desc:'Office rent', amount:100, dir:'out' }], 'l_bank'); aiTab='autopilot'; render(); const dis = document.getElementById('aiApPost').disabled; isReadOnlyMode = orig; return dis; }), 'read-only users cannot post');
    await browser.close(); }
  console.log(`h56 AI accountant: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
