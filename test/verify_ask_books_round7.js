// Ask Your Books, round 7: snap a bill → purchase draft, an invoice by voice or typing, the bank reconciliation agent,
// the chance of running low on cash (a seeded Monte Carlo simulation), the month-end close in one go, any report by
// asking (saved to “My reports”), the fraud & error radar, the books time machine, accounting lessons with quizzes,
// and the optional on-device Deep mode (tested with a stand-in engine — there is no WebGPU here).
// "Today" is pinned to 18 Dec 2026; the India demo books end on 30 Sep 2026, the others on 30 Nov 2026.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const TODAY = '2026-12-18';

const UAE = [
  ['Snap a bill', a => a.intent === 'snap' && /on your device/.test(a.text) && a.actsList.includes('snap'), 'snap a bill → instructions + camera button'],
  ['Scan this receipt', a => a.intent === 'snap', '“scan this receipt” → snap'],
  ['Invoice Al Noor 10 LED panels and 5 smart door locks at 450 due in 30 days', a => a.intent === 'invoice' && /Al Noor Supermarket LLC/.test(a.title) && /LED Panel 60x60/.test(a.cells) && /Smart Door Lock/.test(a.cells) && /AED 3,200\.00/.test(a.cells) && /AED 2,250\.00/.test(a.cells) && a.actsList.includes('invdraft'), 'invoice with two items, a stated rate and the item’s own rate'],
  ['Sold 3 CCTV cameras to Al Noor', a => a.intent === 'invoice' && /CCTV IP Camera/.test(a.cells), '“sold … to …” with a known item → invoice'],
  ['Create an invoice', a => a.intent === 'invoice' && /For example/.test(a.text), 'invoice with nothing to go on → shows how'],
  ['Reconcile my bank', a => a.intent === 'recon' && /Emirates NBD/.test(a.title) && a.actsList.includes('stmt') && /not uploaded/.test(a.sources), 'bank reconciliation asks for the statement'],
  ['What are the chances I run out of cash in 90 days?', a => a.intent === 'cashrisk' && /1,000 possible futures/.test(a.text) && /%$/.test(a.value) && a.rows === 13 && /<svg/.test(a.chart), 'cash risk: 1,000 futures, 13 weeks, fan chart'],
  ['What if Al Noor pays 30 days late?', a => a.intent === 'cashrisk' && /Al Noor Supermarket LLC pay 30 days late/.test(a.text) && /Compared with today’s pattern/.test(a.text), 'what if one customer pays late'],
  ['Chance of running out of cash if costs rise 300%', a => a.intent === 'cashrisk' && /costs \+300%/.test(a.text) && /raises the risk/.test(a.text), 'a cost shock raises the risk'],
  ['Close my month', a => a.intent === 'close' && a.title === 'Close November 2026' && /of \d done/.test(a.value) && /Books health check/.test(a.cells) && /Month locked/.test(a.cells) && a.fixes >= 1, 'month-end close in one go'],
  ['Close October', a => a.intent === 'close' && a.title === 'Close October 2026', 'close a named month'],
  ['Expenses by category as a pie chart', a => a.intent === 'report' && a.title === 'Expenses by category' && /<path/.test(a.chart) && a.actsList.includes('savereport'), 'pie chart report'],
  ['Sales by month as a line chart', a => a.intent === 'report' && a.title === 'Sales by month' && /<polyline/.test(a.chart) && a.rows === 12, 'line chart over 12 months'],
  ['Top 5 customers by sales as a bar chart', a => a.intent === 'report' && a.title === 'Sales by customer' && /Al Noor Supermarket LLC/.test(a.cells) && a.rows <= 6, 'top 5 customers'],
  ['Profit by quarter as a bar chart', a => a.intent === 'report' && a.title === 'Profit by quarter' && a.rows === 8, 'profit by quarter'],
  ['Sales by weekday', a => a.intent === 'report' && /Monday/.test(a.cells) && /Sunday/.test(a.cells), 'sales by day of the week'],
  ['Run the fraud radar', a => a.intent === 'fraud' && /11 checks/.test(a.text) && /patterns to check, not proof|found nothing/.test(a.text), 'fraud radar'],
  ['Is anyone stealing from me?', a => a.intent === 'fraud', '“stealing” → fraud radar'],
  ['Show my books 6 months ago', a => a.intent === 'timemachine' && /Your books on/.test(a.title) && /Cash & bank/.test(a.cells), 'time machine 6 months back'],
  ['What did my books look like on 31 March 2026?', a => a.intent === 'timemachine' && a.title === 'Your books on 31 Mar 2026', 'time machine on a date'],
  ['Teach me cash vs profit', a => a.intent === 'tutor' && /Cash is not profit/.test(a.title) && /AED/.test(a.text) && a.quiz === 3, 'lesson with own figures and a 3-question quiz'],
  ['Teach me', a => a.intent === 'tutor' && a.rows === 13, 'list of lessons'],
  ['Quiz me', a => a.intent === 'tutor' && a.quiz === 3, 'quiz me'],
  ['What is Deep mode?', a => a.intent === 'deep' && /never leave your device/.test(a.text) && /off by default/.test(a.text) && /WebGPU/.test(a.text), 'Deep mode explained, off by default'],
  ['Show my saved reports', a => a.intent === 'myreports', 'my reports'],
  // routing that must not change
  ['Will I run out of cash?', a => a.intent === 'forecast', '“will I run out of cash” stays the forecast'],
  ['What if sales drop 20%?', a => a.intent === 'whatif', 'what-if stays what-if'],
  ['Are my books ready to close?', a => a.intent === 'bookscheck', 'books check unchanged'],
  ['Prepare my month-end pack', a => a.intent === 'pack', 'month-end pack unchanged'],
  ['Profit by customer this year', a => a.intent === 'custprofit', 'profit by customer unchanged'],
  ['Who should I stop giving credit to?', a => a.intent === 'creditrisk', 'credit risk unchanged'],
  ['Received 25,000 from Al Noor', a => a.intent === 'draft', 'receipt draft unchanged'],
  ['Paid 5000 rent by bank', a => a.intent === 'draft', 'payment draft unchanged'],
  ['Anything unusual this month?', a => a.intent === 'anomaly', 'unusual entries unchanged'],
  ['How do I reconcile my bank?', a => a.intent === 'kb', 'how-to about reconciliation stays help'],
  ['How do I close my books?', a => a.intent === 'kb', 'how-to about closing stays help'],
  ['When I say GP I mean gross profit', a => a.intent === 'teach', 'teaching a word unchanged'],
  ['Revenue this year vs last year', a => a.intent === 'metric', 'metric unchanged'],
];
const INDIA = [
  ['Invoice Rahul Enterprises 20 Widget A', a => a.intent === 'invoice' && /Widget A/.test(a.cells) && /₹16,000\.00/.test(a.cells) && /18\.0%/.test(a.cells), 'India invoice: item rate and 18% GST'],
  ['Invoice Rahul Enterprises 2 mystery gadgets at 500', a => a.intent === 'invoice' && /18\.0%/.test(a.cells), 'an unknown item uses 18%, not the top GST rate'],
  ['Close my month', a => a.intent === 'close' && a.title === 'Close September 2026', 'India close defaults to the last month with entries'],
  ['Reconcile my bank', a => a.intent === 'recon' && /HDFC/.test(a.title), 'India bank'],
  ['Teach me working capital', a => a.intent === 'tutor' && /₹/.test(a.text), 'lesson in rupees'],
  ['Expenses by category as a pie chart', a => a.intent === 'report' && /₹/.test(a.value), 'India report'],
  ['Run the fraud radar', a => a.intent === 'fraud', 'India fraud radar'],
  ['What are the chances I run out of cash in 90 days?', a => a.intent === 'cashrisk' && /₹/.test(a.cells), 'India cash risk'],
];
const US = [
  ['Close my month', a => a.intent === 'close' && /Bank reconciled/.test(a.cells), 'US close includes the bank step'],
  ['Show my books at the last year end', a => a.intent === 'timemachine' && /\$/.test(a.value), 'US time machine'],
  ['Teach me tax in and tax out', a => a.intent === 'tutor' && /Sales tax in and out/.test(a.text) && /not tax advice/.test(a.text), 'US tax lesson says sales tax, general guidance'],
];

async function ask(page, cases){
  return page.evaluate(QS => QS.map(q => {
    const S = abResolve(q, null), a = abAnswer(q, null);
    return { q, intent: S.intent, kind: a.kind || '', title: a.title || '', value: a.value || '', text: (a.text || '').replace(/\*\*/g, ''), rows: a.table ? a.table.rows.length : 0,
      cells: a.table ? a.table.rows.map(r => r.cells.join(' ')).join(' | ') : '', chart: a.chart || '', actsList: (a.actions || []).map(x => x.act).join(','), fixes: (a.fixes || []).length,
      sources: (a.sources || []).join(' | '), quiz: a.quiz ? a.quiz.qs.length : 0 };
  }), cases.map(c => c[0]));
}
function check(country, cases, res){
  res.forEach((a, i) => { let good = false; try { good = cases[i][1](a); } catch (e) {}
    ok(good, `${country} — ${cases[i][2]}: “${a.q}” → [${a.intent}/${a.kind}] ${a.title} ${a.value} · ${a.text.slice(0, 160)} · ${a.cells.slice(0, 160)}`); });
}
async function enter(page, id){
  await page.evaluate(async id => { const c = companies.find(x => x.id === id); if(!c) throw new Error('no company ' + id); qaMessages = []; qaCtx = null; qaRestoredFor = null; await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null; }, id);
  await page.waitForTimeout(400);
}

(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 }, ctx:{ timezoneId: 'Asia/Dubai' } });
  await page.clock.setFixedTime(new Date(TODAY + 'T10:00:00Z'));
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); localStorage.removeItem('rb_ask_deep'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Priya Sharma', username:'priya', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); await loadCompanies(); });
  const ids = await page.evaluate(() => ({ uae: UAE_DEMO_COMPANY_ID, us: US_DEMO.id }));

  await enter(page, 'co_skdemo'); check('India', INDIA, await ask(page, INDIA));
  await enter(page, ids.us);     check('USA', US, await ask(page, US));
  await enter(page, ids.uae);    await page.evaluate(() => localStorage.removeItem(abCoKey('rb_ask_reports_'))); check('UAE', UAE, await ask(page, UAE));

  // ---------- 1. snap a bill: text read from a photo → a purchase draft (nothing saved) ----------
  await page.evaluate(() => { window.__ro = window.isReadOnlyMode; window.isReadOnlyMode = () => false; }); // the shared demo books are read-only
  const sn = await page.evaluate(() => {
    const sup = state.ledgers.find(l => abR7IsSupp(l) && l.gstin) || state.ledgers.find(abR7IsSupp);
    const text = `${sup.name}\nTRN: ${sup.gstin || '100123456700003'}\nTAX INVOICE\nInvoice No: INV-7781\nDate: 12/11/2026\nLED fittings 4 x 500.00 2,000.00\nSubtotal 2,000.00\nVAT 5% 100.00\nTotal AED 2,100.00\nThank you`;
    const before = state.vouchers.length, a = abR7BillFromText(text, 'bill.jpg'), f = k => ((a.facts || []).find(x => x.k === k) || {}).v || '';
    const act = (a.actions || []).find(x => x.act === 'billdraft'); if(act) abRunAction(a, act);
    const dr = vform ? vform.entries.reduce((s, e) => s + (e.dr || 0), 0) : 0, cr = vform ? vform.entries.reduce((s, e) => s + (e.cr || 0), 0) : 0;
    const r = { sup: sup.name, supplier: f('Supplier'), total: f('Total'), billNo: f('Bill no.'), date: f('Date'), view, type: vform && vform.type, dr, cr, supLine: vform && vform.entries.some(e => e.ledgerId === sup.id && e.cr > 0), saved: state.vouchers.length !== before, text: a.text };
    modal = null; vform = null; view = 'dashboard'; render(); return r;
  });
  ok(sn.supplier === sn.sup && /2,100/.test(sn.total) && sn.billNo === 'INV-7781' && /12 Nov 2026/.test(sn.date), `Snap: supplier, bill number, date and total read from the text (${sn.supplier} · ${sn.total} · ${sn.billNo} · ${sn.date})`);
  ok(sn.view === 'voucher' && sn.type === 'Purchase' && Math.abs(sn.dr - 2100) < 0.01 && Math.abs(sn.cr - 2100) < 0.01 && sn.supLine, `Snap: “Open the purchase entry” fills a balanced Purchase form (${sn.type} Dr ${sn.dr} Cr ${sn.cr})`);
  ok(!sn.saved, 'Snap: nothing is saved by Ask Your Books');
  const snf = await page.evaluate(async () => { qaOpen = true; qaMessages = []; render(); const f = new File([new Uint8Array([137, 80, 78, 71])], 'bill.png', { type: 'image/png' }); await abR7File(f, ''); const m = qaMessages[qaMessages.length - 1]; return { title: m.ans.title, user: qaMessages[0].content, file: !!qaMessages[0].file, thinking: qaThinking }; });
  ok(/couldn’t read that bill/.test(snf.title) && /📷 bill\.png/.test(snf.user) && snf.file && !snf.thinking, `Snap: a photo that can’t be read gives a clear answer, not a crash (${snf.title})`);
  ok(await page.evaluate(() => { abSaveQs(); return !abLoadQs().some(q => /bill\.png/.test(q)); }), 'Snap: file messages are not replayed as questions later');

  // ---------- 2. invoice draft opens the Sales form ----------
  const inv = await page.evaluate(() => {
    const before = state.vouchers.length, q = 'Invoice Al Noor 10 LED panels and 5 smart door locks at 450 due in 30 days', a = abAnswer(q, null), act = (a.actions || []).find(x => x.act === 'invdraft');
    abRunAction(a, act);
    const r = { view, type: vform && vform.type, dr: vform.entries.reduce((s, e) => s + (e.dr || 0), 0), cr: vform.entries.reduce((s, e) => s + (e.cr || 0), 0), items: (vform.appliedItems || []).length, saved: state.vouchers.length !== before };
    vform = null; view = 'dashboard'; render(); return r;
  });
  ok(inv.view === 'voucher' && inv.type === 'Sales' && Math.abs(inv.dr - 5722.5) < 0.01 && Math.abs(inv.cr - 5722.5) < 0.01 && inv.items === 2 && !inv.saved, `Invoice: opens a balanced Sales form with 2 items, nothing saved (${JSON.stringify(inv)})`);

  await page.evaluate(() => { window.isReadOnlyMode = window.__ro; });
  ok(await page.evaluate(() => { let t = ''; const o = abToast; abToast = m => { t = m; }; abOpenBillDraft({ date: '2026-12-18', taxable: 10, total: 10, taxes: [] }); abToast = o; return /read-only/.test(t) && view !== 'voucher'; }), 'Read-only books: the bill draft is not opened, with a clear message');
  // ---------- 3. bank reconciliation from a statement ----------
  const rc = await page.evaluate(async () => {
    const bank = abR7Bank(null), rows = bankReconcileEntries(bank.id, null).filter(r => !r.cleared).slice(-12);
    const lines = rows.map((r, i) => ({ date: r.date, amount: Math.abs((r.dr || 0) - (r.cr || 0)), side: (r.dr || 0) > 0 ? 'in' : 'out', desc: (r.narration || 'Txn') + ' ' + i, ref: '', balance: null }));
    lines.push({ date: '2026-11-29', amount: 37.5, side: 'out', desc: 'MONTHLY ACCOUNT FEE', ref: '', balance: null });
    lines.push({ date: '2026-11-30', amount: 1234.56, side: 'in', desc: 'INWARD REMITTANCE UNKNOWN PAYER', ref: '', balance: null });
    const a = abR7ReconFromLines(lines, bank.id, 'nov.csv');
    const csv = 'Date,Description,Debit,Credit,Balance\n' + lines.map(l => `${l.date},${l.desc.replace(/,/g, ' ')},${l.side === 'out' ? l.amount.toFixed(2) : ''},${l.side === 'in' ? l.amount.toFixed(2) : ''},`).join('\n');
    let b = null, err = ''; try{ abR7BankId = bank.id; b = await abR7StmtAnswer(new File([csv], 'statement.csv', { type: 'text/csv' })); }catch(e){ err = e.message; }
    abRunAction(a, (a.actions || []).find(x => x.act === 'recongo'));
    const r = { n: lines.length, value: a.value, text: a.text.replace(/\*\*/g, ''), rows: a.table ? a.table.rows.length : 0, csvValue: b && b.value, err, view, tab: aiTab, rcLines: aiUi.rc && aiUi.rc.lines ? aiUi.rc.lines.length : 0, rcBank: aiUi.rc && aiUi.rc.bankId === bank.id };
    view = 'dashboard'; render(); return r;
  });
  ok(new RegExp(`of ${rc.n} matched`).test(rc.value) && /new to your books/.test(rc.text) && rc.rows >= 1, `Recon: statement lines matched and the new ones listed (${rc.value} · ${rc.text.slice(0, 140)})`);
  ok(rc.csvValue && new RegExp(`of ${rc.n} matched`).test(rc.csvValue), `Recon: a CSV statement file is read on this device (${rc.csvValue || rc.err})`);
  ok(rc.view === 'ai' && rc.tab === 'recon' && rc.rcLines === rc.n && rc.rcBank, `Recon: “Review & tick off” opens AI Bank Reconciliation with the statement loaded (${rc.view}/${rc.tab}/${rc.rcLines})`);

  // ---------- 4. cash risk is repeatable and reacts to scenarios ----------
  const cr = await page.evaluate(() => { const a = abAnswer('What are the chances I run out of cash in 90 days?', null), b = abAnswer('What are the chances I run out of cash in 90 days?', null), c = abAnswer('Chance of running out of cash if costs rise 300%', null), d = abAnswer('Chance of running out of cash in the next 60 days', null); return { a: a.value, b: b.value, c: c.value, aEnd: a.facts.find(f => f.k === 'Likely end cash').v, bEnd: b.facts.find(f => f.k === 'Likely end cash').v, d: d.title }; });
  ok(cr.a === cr.b && cr.aEnd === cr.bEnd, `Cash risk: the same answer every time today (${cr.a}/${cr.b} · ${cr.aEnd})`);
  ok(parseInt(cr.c) > parseInt(cr.a), `Cash risk: costs +300% raise the chance (${cr.a} → ${cr.c})`);
  ok(/next 63 days/.test(cr.d), `Cash risk: “next 60 days” sets the horizon (${cr.d})`);

  // ---------- 5. close: buttons open the right screens ----------
  const cl = await page.evaluate(() => { const a = abAnswer('Close my month', null), go = (a.fixes || []).find(x => x.act === 'closego') || { act: 'closego', arg: '2026-11' }; abRunAction(a, go); const r1 = { view, tab: aiTab, month: aiUi.close && aiUi.close.month }; abRunAction(a, { act: 'closelist', arg: '2026-11' }); const r2 = { modal, month: bookCloseMonth }; modal = null; bookCloseMonth = null; view = 'dashboard'; render(); return { r1, r2, nVouchers: state.vouchers.length }; });
  ok(cl.r1.view === 'ai' && cl.r1.tab === 'close' && cl.r1.month === '2026-11', `Close: missing regular costs open the Month-End Copilot for November (${JSON.stringify(cl.r1)})`);
  ok(cl.r2.modal === 'closeChecklist' && cl.r2.month === '2026-11', `Close: the checklist opens for that month (${JSON.stringify(cl.r2)})`);

  // ---------- 6. reports: save and run again ----------
  const rp = await page.evaluate(() => { const a = abAnswer('Expenses by category as a pie chart', null); abRunAction(a, a.actions.find(x => x.act === 'savereport')); const m = abAnswer('Show my saved reports', null); return { v: m.value, cells: m.table ? m.table.rows.map(r => r.cells.join(' ')).join('|') : '', attr: m.table ? m.table.rows[0].attr : '' }; });
  ok(rp.v === '1' && /Expenses by category \(pie\)/.test(rp.cells) && /data-ab-ask="Expenses by category as a pie chart"/.test(rp.attr), `Reports: saved and listed with a tap to run again (${rp.v} · ${rp.cells})`);

  // ---------- 7. fraud radar finds planted patterns ----------
  const fr = await page.evaluate(() => {
    const sup = state.ledgers.filter(abR7IsSupp), bank = abR7Bank(null), keep = state.vouchers.slice(), acct = sup.map(l => l.bankAccountNumber);
    state.vouchers = state.vouchers.concat([{ id: 'tz1', type: 'Payment', date: '2026-11-20', narration: 'part 1', entries: [{ ledgerId: sup[0].id, dr: 900, cr: 0 }, { ledgerId: bank.id, dr: 0, cr: 900 }] }, { id: 'tz2', type: 'Payment', date: '2026-11-20', narration: 'part 2', entries: [{ ledgerId: sup[0].id, dr: 800, cr: 0 }, { ledgerId: bank.id, dr: 0, cr: 800 }] }]);
    sup[0].bankAccountNumber = '0011223344556'; sup[1].bankAccountNumber = '0011 2233 44556';
    abCacheKey = ''; const a = abAnswer('Run the fraud radar', null);
    state.vouchers = keep; sup.forEach((l, i) => { l.bankAccountNumber = acct[i]; }); abCacheKey = '';
    return { cells: a.table ? a.table.rows.map(r => r.cells.join(' ')).join(' | ') : '', fixes: (a.fixes || []).map(f => f.sub).join(','), names: [sup[0].name, sup[1].name] };
  });
  ok(/Split payment/.test(fr.cells) && new RegExp(fr.names[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' was paid 2 times').test(fr.cells), `Fraud: split payment found (${fr.cells.slice(0, 200)})`);
  ok(/Shared bank account/.test(fr.cells) && /ending 4556/.test(fr.cells), 'Fraud: two suppliers sharing a bank account found');

  // ---------- 8. time machine: an entry added later ----------
  const tm = await page.evaluate(() => {
    const keep = state.vouchers.slice(), bank = abR7Bank(null), rent = state.ledgers.find(l => bucketOf(l) === 'iexp');
    state.vouchers = state.vouchers.concat([{ id: 'tml1', type: 'Payment', date: '2026-03-10', createdAt: '2026-12-01T09:00:00.000Z', narration: 'late entry', entries: [{ ledgerId: rent.id, dr: 7777, cr: 0 }, { ledgerId: bank.id, dr: 0, cr: 7777 }] }]);
    abCacheKey = ''; const a = abAnswer('Show my books on 31 March 2026', null);
    state.vouchers = keep; abCacheKey = '';
    return { text: a.text.replace(/\*\*/g, ''), head: a.table.head.join('|'), added: (a.facts.find(f => f.k === 'Added later') || {}).v, fixes: (a.fixes || []).map(f => f.label).join(',') };
  });
  ok(/added later/.test(tm.text) && /As you saw it then/.test(tm.head) && Number(tm.added) >= 1 && /added later/.test(tm.fixes), `Time machine: an entry backdated later is shown (${tm.added} · ${tm.text.slice(0, 160)})`);

  // ---------- 9. tutor: quiz in the panel ----------
  await page.evaluate(() => { qaOpen = true; qaRestoredFor = currentCompany.id; qaMessages = []; localStorage.removeItem(abCoKey('rb_ask_tutor_')); render(); askQA('Teach me double entry'); });
  await page.waitForFunction(() => document.querySelector('#qaPanel .ab-quiz'), null, { timeout: 8000 });
  for (let qi = 0; qi < 3; qi++) await page.click(`#qaPanel [data-ab-quiz$=":${qi}:0"]`);
  const qz = await page.evaluate(() => ({ head: document.querySelector('#qaPanel .ab-quiz-h').textContent, right: document.querySelectorAll('#qaPanel .ab-qopt.right').length, why: document.querySelectorAll('#qaPanel .ab-qq-why').length, saved: abLsGet(abCoKey('rb_ask_tutor_'), {}) }));
  ok(qz.right === 3 && qz.why === 3 && /\d\/3/.test(qz.head) && qz.saved.double != null, `Tutor: answering shows right/wrong with a reason and keeps the score on this device (${qz.head} · ${JSON.stringify(qz.saved)})`);

  // ---------- 10. Deep mode with a stand-in engine ----------
  const noGpu = await page.evaluate(() => { const a = abAnswer('What is Deep mode?', null); return { acts: a.actions.length, text: a.text }; });
  ok(noGpu.acts === 0 && /doesn’t support WebGPU/.test(noGpu.text), 'Deep mode: without WebGPU it says so and offers no download');
  await page.evaluate(() => {
    window.__abDeepSeen = null;
    window.__abDeepEngine = async (id, onP) => { window.__abDeepModel = id; onP({ progress: 0.5, text: 'Fetching' }); onP({ progress: 1, text: 'done' }); return { chat: { completions: { create: async (req) => { window.__abDeepSeen = req; const parts = ['Dear ', 'Al Noor, ', 'a friendly reminder.']; return (async function*(){ for (const p of parts) yield { choices: [{ delta: { content: p } }] }; })(); } } } }; };
  });
  const on = await page.evaluate(async () => { const a = abAnswer('What is Deep mode?', null); const act = a.actions.find(x => x.arg === 'standard'); abRunAction(a, act); await abR7Deep.loading; return { pref: abR7DeepPref(), status: abR7Deep.status, model: window.__abDeepModel }; });
  ok(on.pref.on && on.status === 'ready' && on.model === 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC', `Deep mode: turned on only by the button, loads the model (${JSON.stringify(on)})`);
  await page.evaluate(() => { qaMessages = []; render(); askQA('Deep: write a polite reminder to Al Noor'); });
  await page.waitForFunction(() => { const d = document.querySelector('#qaPanel .ab-deep'); return d && /friendly reminder/.test(d.textContent) && /check figures/.test(d.textContent); }, null, { timeout: 8000 });
  const dp = await page.evaluate(() => ({ label: document.querySelector('#qaPanel .ab-deep-h').textContent, sys: window.__abDeepSeen.messages[0].content, user: window.__abDeepSeen.messages[1].content }));
  ok(/runs on this device/.test(dp.label) && /AED/.test(dp.sys) && /Al Noor Supermarket LLC|Ajman/.test(dp.sys) && dp.user === 'write a polite reminder to Al Noor', `Deep mode: answer streams in, labelled on-device, with a figures summary (${dp.label})`);
  ok(!/@|priya/i.test(dp.sys), 'Deep mode: no user name or email in the model prompt');
  const normal = await page.evaluate(async () => { window.__abDeepSeen = null; qaMessages = []; render(); askQA('Who owes me the most?'); await new Promise(r => setTimeout(r, 1500)); return { seen: window.__abDeepSeen, deep: !!document.querySelector('#qaPanel .ab-deep') }; });
  ok(!normal.seen && !normal.deep, 'Deep mode: normal questions are still answered exactly from the books, without the model');
  await page.evaluate(() => { const a = abAnswer('Turn Deep mode off', null); });
  ok(await page.evaluate(() => !abR7DeepPref().on && abR7Deep.status === 'off'), 'Deep mode: “Turn Deep mode off” turns it off');
  await page.evaluate(() => { delete window.__abDeepEngine; localStorage.removeItem('rb_ask_deep'); });

  // ---------- UI, privacy and languages ----------
  const ui = await page.evaluate(() => { qaOpen = true; qaMessages = []; render(); const p = document.getElementById('qaPanel').textContent; return { snap: !!document.getElementById('qaSnapBtn'), wel: p, foot: document.querySelector('#qaPanel .ab-foot').textContent }; });
  ok(ui.snap, 'The 📷 button sits next to the question box');
  ok(/Do it for me/.test(ui.wel) && /See further/.test(ui.wel) && /Snap a bill/.test(ui.wel), 'Welcome has the round-7 chip groups');
  ok(/no data leaves your browser/.test(ui.foot), 'Footer still says no data leaves your browser');
  ok(await page.evaluate(() => /New ✨/.test(abAnswer('What can you do?', null).text) && /Deep mode/.test(abAnswer('What can you do?', null).text)), '“What can you do?” lists the round-7 skills');
  ok(await page.evaluate(() => AB_R7_INTENTS.every(k => AB_R6_INTENT_L10N[k] && AB_R6_INTENT_L10N[k].length === 11 && AB_INTENT_LABEL[k] && AB_H[k])), 'Every new skill has a handler, a label and 11 translated labels');
  ok(await page.evaluate(() => /huggingface\.co/.test(document.querySelector('meta[http-equiv="Content-Security-Policy"]').content)), 'Security policy allows the Deep mode model download');
  const drop = await page.evaluate(async () => { const panel = document.getElementById('qaPanel'), dt = new DataTransfer(); dt.items.add(new File(['Date,Description,Debit,Credit\n2026-11-30,FEE,10.00,\n'], 'stmt.csv', { type: 'text/csv' })); panel.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); await new Promise(r => setTimeout(r, 800)); const m = qaMessages[qaMessages.length - 1]; return m && m.ans ? m.ans.title : ''; });
  ok(/Bank reconciliation|couldn’t read that statement/.test(drop) && /📎 stmt\.csv/.test(await page.evaluate(() => qaMessages[0] && qaMessages[0].content)), `Dropping a CSV on the panel reads it as a bank statement (${drop})`);

  // follow-up: "compare with last year" compares like for like
  await enter(page, ids.uae);
  const ly = await page.evaluate(() => [['Sales this year', 'compare with last year'], ['Profit this year', 'how does it compare with last year'], ['What were my sales in November?', 'compare with last year'], ['Expenses in November', 'same month last year']]
    .map(([q1, q2]) => { const a1 = abAnswer(q1, null); return abAnswer(q2, a1.ctx).text; }));
  ok(/^Revenue for \*\*FY 2026 to date\*\*.* on same period last year/.test(ly[0]), 'After “sales this year”, “compare with last year” compares this year to date with the same days last year: ' + ly[0].slice(0, 120));
  ok(/^Profit for \*\*FY 2026 to date\*\*.* on same period last year/.test(ly[1]), '“How does it compare with last year” is understood as a follow-up: ' + ly[1].slice(0, 120));
  ok(/^Revenue for \*\*November 2026\*\*.* on November 2025/.test(ly[2]), 'After a month, it compares the same month last year: ' + ly[2].slice(0, 120));
  ok(/^Expenses for \*\*November 2026\*\*.* on November 2025/.test(ly[3]), '“Same month last year” after a month: ' + ly[3].slice(0, 120));

  ok(clean(errors).length === 0, 'No page errors ' + clean(errors).slice(0, 3).join(' | '));
  const total = INDIA.length + UAE.length + US.length;
  await browser.close();
  console.log(`\nQuestion bank: ${total} questions\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
