// Ask Your Books, round 6: which bills to pay this week, who to stop giving credit to, watched figures (alerts on the
// Dashboard and the welcome screen), expenses creeping up, recurring payments, how this year could end, profit by
// customer, supplier price rises, “is my return ready?”, the month-end pack PDF, ✨ Ask buttons on Dashboard tiles and
// reports, asking back when a name matches two parties (and financial vs calendar year), and fuller answers in
// every supported language.
// "Today" is pinned to 18 Dec 2026; the India demo books end on 30 Sep 2026, the others on 30 Nov 2026.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const TODAY = '2026-12-18';

const UAE = [
  ['Which bills should I pay this week?', a => a.intent === 'payplan' && /^Bills to pay this week$/.test(a.title) && /Emirates Trading Supplies LLC/.test(a.cells) && /cash and bank/.test(a.text), 'payment plan for this week'],
  ['What should I pay first?', a => a.intent === 'payplan', '“what should I pay first” → payment plan'],
  ['Who should I stop giving credit to?', a => a.intent === 'creditrisk' && Number(a.value) >= 1 && /Ajman Retail Trading LLC/.test(a.text), 'credit risk names the late payer'],
  ['Which customers are risky?', a => a.intent === 'creditrisk', '“risky customers” → credit risk'],
  ['Which expenses are creeping up?', a => a.intent === 'creep' && /up the most/.test(a.text) && /same days last year/.test(a.text), 'expenses creeping up'],
  ['Which expenses are growing fastest?', a => a.intent === 'creep' && !/owing/.test(a.understood), '“growing” is not corrected to “owing”'],
  ['Any recurring payments I may have forgotten?', a => a.intent === 'recurring' && Number(a.rows) > 0 && /a year/.test(a.text), 'recurring payments'],
  ['Any subscriptions?', a => a.intent === 'recurring', 'subscriptions → recurring'],
  ['How will this year end?', a => a.intent === 'yearend' && /could end with sales/.test(a.text) && /last year/.test(a.text) && a.rows === 12, 'year-end projection: 12 months'],
  ['Projected profit for the year', a => a.intent === 'yearend' && a.title === 'Projected profit for the year', 'projected profit'],
  ['What sales do I need to beat last year?', a => a.intent === 'yearend' && !/best/.test(a.understood), '“beat last year” (not “best”)'],
  ['Profit by customer this year', a => a.intent === 'custprofit' && a.title === 'Profit by customer' && /Al Noor Supermarket LLC/.test(a.text) && /margin/.test(a.text), 'profit by customer'],
  ['Which customers are least profitable?', a => a.intent === 'custprofit' && /least/.test(a.text), 'least profitable customers'],
  ['How much profit from Al Noor Supermarket?', a => a.intent === 'custprofit' && /Profit from Al Noor Supermarket LLC/.test(a.title), 'profit from one customer'],
  ['Has any supplier raised prices?', a => a.intent === 'supprice', 'supplier prices'],
  ['Purchase price changes by item', a => a.intent === 'supprice', 'purchase price changes → supplier prices'],
  ['Is my return ready?', a => a.intent === 'returncheck' && /VAT return/.test(a.title) && /Oct–Dec 2026/.test(a.period) && /28 Jan 2027/.test(a.text) && /not tax advice/.test(a.text), 'return check for the open VAT period'],
  ['Is my VAT return ready to file?', a => a.intent === 'returncheck', '“ready to file” → return check'],
  ['Prepare my month-end pack', a => a.intent === 'pack' && a.value === 'November 2026' && /7 sections/.test(a.text), 'month-end pack for November'],
  ['Audit pack', a => a.intent === 'pack' && a.title === 'Your audit pack', 'audit pack'],
  ['Emirates balance', a => a.intent === 'clarify' && a.acts >= 2 && /Emirates/.test(a.text), '“Emirates” matches two parties → asks which one'],
  ['Emirates Trading Supplies LLC balance', a => a.intent !== 'clarify', 'the full name does not ask back'],
  ['Tell me when cash drops below 5 lakh', a => a.intent === 'watch' && /Cash & bank below AED 500\.0K/.test(a.value) && /not a phone notification/.test(a.text), 'watch: cash below 5 lakh'],
  ['Warn me if any customer passes 90 days', a => a.intent === 'watch' && /90 days/.test(a.value) && /already true/.test(a.text), 'watch: any customer past 90 days'],
  ['Show my watches', a => a.intent === 'watch' && a.value === '2', 'list watches'],
  ['Stop watching cash', a => a.intent === 'watch' && a.value === '1', 'remove one watch'],
  ['Remove all watches', a => a.intent === 'watch' && a.value === '0', 'remove all watches'],
  // routing that must not change
  ['What bills are due this week?', a => a.intent === 'payables', '“bills due this week” stays payables'],
  ['Why did expenses increase?', a => a.intent === 'explain', '“why” stays an explanation'],
  ['What if my supplier raises prices by 10%?', a => a.intent === 'whatif', 'what-if stays what-if'],
  ['Forecast revenue for the next 3 months', a => a.intent === 'forecast', 'forecast stays forecast'],
  ['Top 5 expenses this quarter', a => a.intent === 'top', 'top expenses unchanged'],
  ['Are my books ready to close?', a => a.intent === 'bookscheck', 'books check unchanged'],
  ['How do I file a VAT return?', a => a.intent === 'kb', 'how-to stays help'],
  ['Who owes me the most?', a => a.intent === 'receivables', 'receivables unchanged'],
  ['What is my VAT position?', a => a.intent === 'gst', 'VAT position unchanged'],
  ['When will I get paid?', a => a.intent === 'collect', 'collections unchanged'],
];
const INDIA = [
  ['Which bills should I pay this week?', a => a.intent === 'payplan' && /2 bills\W+worth\W+₹12,81,200\.00/.test(a.text), 'the bills of suppliers under Sundry Creditors, the same amount as in AR / AP'],
  ['How will this year end?', a => a.intent === 'yearend' && /books end on 30 Sep 2026/.test(a.text), 'year-end notes the books end in September'],
  ['Which expenses are creeping up?', a => a.intent === 'creep' && /Salaries/.test(a.text), 'creeping expenses compare like with like (books end in September)'],
  ['Any recurring payments?', a => a.intent === 'recurring' && Number(a.rows) > 0, 'recurring payments in the India books'],
  ['Is my GST return ready?', a => a.intent === 'returncheck' && a.value === 'No entries' && /30 Sep 2026/.test(a.text), 'no entries in the open GST month'],
  ['Is my GST return for September 2026 ready?', a => a.intent === 'returncheck' && /September 2026/.test(a.period) && /20 Oct 2026/.test(a.text), 'September GST return check'],
  ['Prepare my month-end pack', a => a.intent === 'pack' && a.value === 'September 2026', 'pack defaults to the last month with entries'],
  ['Revenue this year', a => a.intent === 'metric' && a.askBack === 'Same for this calendar year', 'this year → asks back about the calendar year'],
  ['Revenue this calendar year', a => a.intent === 'metric' && !a.askBack, 'calendar year said → no ask-back'],
];
const US = [
  ['Has any supplier raised prices?', a => a.intent === 'supprice' && /don’t list items/.test(a.text), 'no item lines on US purchases → says so'],
  ['Profit by customer this year', a => a.intent === 'custprofit' && /can’t work out the profit/.test(a.text) && /net sales/.test(a.text), 'no item costs → net sales instead of a 100% margin'],
  ['Is my return ready?', a => a.intent === 'returncheck' && /sales tax return/.test(a.title), 'US sales tax return check'],
  ['How will this year end?', a => a.intent === 'yearend' && /\$/.test(a.value), 'US year-end projection'],
];

async function ask(page, cases){
  return page.evaluate(QS => { let ctx = null; return QS.map(q0 => {
    const fu = q0.startsWith('>'), q = fu ? q0.slice(1) : q0; if (!fu) ctx = null;
    const S = abResolve(q, ctx), a = abAnswer(q, ctx); ctx = a.ctx || ctx;
    return { q: q0, intent: S.intent, metric: (a.ctx && a.ctx.metric) || S.metric, period: (a.period || S.period || {}).label || '',
      kind: a.kind || '', title: a.title || '', value: a.value || '', text: (a.text || '').replace(/\*\*/g, ''), understood: a.understood || '', rows: a.table ? a.table.rows.length : 0,
      cells: a.table ? a.table.rows.map(r => r.cells.join(' ')).join(' | ') : '', acts: (a.actions || []).length, fixes: (a.fixes || []).length, askBack: a.askBack ? a.askBack.q : '' };
  }); }, cases.map(c => c[0]));
}
function check(country, cases, res){
  res.forEach((a, i) => { let good = false; try { good = cases[i][1](a); } catch (e) {}
    ok(good, `${country} — ${cases[i][2]}: “${a.q}” → [${a.intent}/${a.kind}] ${a.title} ${a.value} · ${a.period} · ${a.text.slice(0, 160)}`); });
}
async function enter(page, id){
  await page.evaluate(async id => { const c = companies.find(x => x.id === id); if(!c) throw new Error('no company ' + id); qaMessages = []; qaCtx = null; qaRestoredFor = null; await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null; }, id);
  await page.waitForTimeout(400);
}
const lastCard = page => page.evaluate(() => { const c = [...document.querySelectorAll('#qaPanel .ab-card')].pop(); return c ? c.textContent : ''; });

(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 }, ctx:{ timezoneId: 'Asia/Kolkata' } });
  await page.clock.setFixedTime(new Date(TODAY + 'T10:00:00Z'));
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Priya Sharma', username:'priya', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); await loadCompanies(); });
  const ids = await page.evaluate(() => ({ uae: UAE_DEMO_COMPANY_ID, us: US_DEMO.id }));

  await enter(page, 'co_skdemo'); await page.evaluate(() => localStorage.removeItem(abCoKey('rb_ask_watch_'))); check('India', INDIA, await ask(page, INDIA));
  await enter(page, ids.us);     check('USA', US, await ask(page, US));
  await enter(page, ids.uae);    await page.evaluate(() => localStorage.removeItem(abCoKey('rb_ask_watch_'))); check('UAE', UAE, await ask(page, UAE));

  // ---------- watched figures: alerts on the welcome screen and the Dashboard ----------
  const w = await page.evaluate(async () => {
    localStorage.removeItem(abCoKey('rb_ask_watch_'));
    abAnswer('Tell me when cash drops below 50 lakh', null); // AED 2.33M is below 5,000,000 → an alert
    abAnswer('Alert me when receivables go above 50 lakh', null); // not true → no alert
    qaOpen = true; qaMessages = []; qaCtx = null; qaRestoredFor = currentCompany.id; render();
    const wel = (document.querySelector('#qaPanel .ab-watch') || {}).textContent || '';
    qaOpen = false; goToTab('dashboard'); render(); await new Promise(r => setTimeout(r, 300));
    const sec = document.querySelector('.ab-watch-sec'), dash = sec ? sec.textContent : '', n = sec ? sec.querySelectorAll('.ab-walert').length : 0;
    const btn = sec && sec.querySelector('.ab-walert'); if(btn) btn.click(); await new Promise(r => setTimeout(r, 1500));
    const asked = qaOpen && /cash position/i.test((qaMessages.filter(m => m.role === 'user').pop() || {}).content || '');
    return { wel, dash, n, asked, stored: abWatchLoad().length };
  });
  ok(/Watched figures/.test(w.wel) && /Cash & bank below AED 5\.00M/.test(w.wel) && !/Customers owe you above/.test(w.wel), `Welcome screen shows only the watch that is true (${w.wel.slice(0, 120)})`);
  ok(/Watched figures need a look/.test(w.dash) && w.n === 1, `Dashboard shows the watch alert (${w.n})`);
  ok(w.asked, 'Tapping the Dashboard alert opens Ask Your Books with that question');
  ok(w.stored === 2, 'Watches are kept on this device');
  await page.evaluate(() => { abAnswer('Remove all watches', null); qaOpen = false; qaMessages = []; render(); });
  ok(await page.evaluate(() => !document.querySelector('.ab-watch-sec')), 'No alert once the watches are removed');

  // ---------- ✨ Ask on the Dashboard tiles ----------
  const t = await page.evaluate(async () => {
    goToTab('dashboard'); qaOpen = false; qaMessages = []; modal = null; rbUi.dash = 'ins'; render(); await new Promise(r => setTimeout(r, 300));
    const bs = [...document.querySelectorAll('.stat [data-ab-askq]')]; const cash = bs.find(b => /cash position/.test(b.getAttribute('data-ab-askq')));
    if(cash) cash.click(); await new Promise(r => setTimeout(r, 1500));
    return { n: bs.length, open: qaOpen, q: (qaMessages.filter(m => m.role === 'user').pop() || {}).content || '', modal, card: ((qaMessages.filter(m => m.ans).pop() || {}).ans || {}).title || '' };
  });
  ok(t.n >= 4, `Dashboard tiles have ✨ Ask buttons (${t.n})`);
  ok(t.open && t.q === 'What is my cash position?' && /Cash/.test(t.card), `Tile Ask opens Ask Your Books with that figure (${t.q} → ${t.card})`);
  ok(!t.modal || !/kpi/i.test(String(t.modal)), `The tile’s own detail popup does not open too (${t.modal})`);

  // ---------- ✨ Ask about this on a report ----------
  const rp = await page.evaluate(async () => {
    qaOpen = false; qaMessages = []; modal = null; goToTab('reports'); reportsSelected = 'incomeStatement'; render(); await new Promise(r => setTimeout(r, 400));
    const b = document.querySelector('[data-ab-askq].ab-askr'); if(!b) return { none: true };
    const q = b.getAttribute('data-ab-askq'); b.click(); await new Promise(r => setTimeout(r, 1500));
    const r = { q, asked: (qaMessages.filter(m => m.role === 'user').pop() || {}).content || '', open: qaOpen };
    reportsSelected = null; goToTab('dashboard'); render(); return r;
  });
  ok(!rp.none && rp.open && rp.asked === rp.q && /profit/i.test(rp.q), `Report header has ✨ Ask about this (${rp.q})`);

  // ---------- asking back: which “Emirates”? ----------
  const cl = await page.evaluate(async () => {
    qaOpen = true; qaMessages = []; qaCtx = null; render(); askQA('Emirates balance'); await new Promise(r => setTimeout(r, 1400));
    const c = [...document.querySelectorAll('#qaPanel .ab-card')].pop(), bs = [...c.querySelectorAll('[data-ab-act]')].map(b => b.textContent);
    const i = bs.findIndex(x => /Emirates Trading Supplies LLC/.test(x)); [...c.querySelectorAll('[data-ab-act]')][i].click(); await new Promise(r => setTimeout(r, 1400));
    const a = qaMessages.filter(m => m.ans).pop().ans;
    return { bs, title: a.title, text: a.text || '' };
  });
  ok(cl.bs.length >= 2 && cl.bs.some(x => /Emirates Integrated Telecom/.test(x)), `Ask-back offers each matching name (${cl.bs.join(' / ')})`);
  ok(/Emirates Trading Supplies LLC/.test(cl.title + cl.text), `Tapping a name answers for it (${cl.title})`);

  // ---------- return check finds real problems, with fix-it buttons ----------
  const rc = await page.evaluate(async () => {
    const sup = JSON.parse(JSON.stringify(ledgerOf('ae_s1'))); sup.id = 't_sup'; sup.name = 'Test Local Trader LLC'; sup.gstin = ''; state.ledgers.push(sup);
    const cus = JSON.parse(JSON.stringify(ledgerOf('ae_c3'))); cus.id = 't_cus'; cus.name = 'Test New Customer LLC'; state.ledgers.push(cus);
    const V = (id, type, date, entries, extra) => state.vouchers.push(Object.assign({ id, type, date, narration: 'test ' + id, entries }, extra || {}));
    V('t1', 'Purchase', '2026-12-05', [{ ledgerId: 'ae_purch', dr: 1000, cr: 0 }, { ledgerId: 'l_vat_in', dr: 50, cr: 0 }, { ledgerId: 't_sup', dr: 0, cr: 1050 }], { vat: { t: 'std', em: 'Dubai' } });
    V('t2', 'Sales', '2026-12-06', [{ ledgerId: 'ae_c1', dr: 2000, cr: 0 }, { ledgerId: 'ae_sales', dr: 0, cr: 2000 }], { vat: { t: 'std', em: 'Dubai' } });
    V('t3', 'Sales', '2026-12-07', [{ ledgerId: 'ae_c3', dr: 1300, cr: 0 }, { ledgerId: 'ae_sales', dr: 0, cr: 1000 }, { ledgerId: 'l_vat_out', dr: 0, cr: 300 }], { vat: { t: 'std', em: 'Dubai' } });
    V('t4', 'Credit Note', '2026-12-08', [{ ledgerId: 'ae_sales', dr: 500, cr: 0 }, { ledgerId: 't_cus', dr: 0, cr: 500 }]);
    V('t5', 'Journal', '2026-12-09', [{ ledgerId: 'l_vat_in', dr: 400, cr: 0 }, { ledgerId: 'ae_rent', dr: 0, cr: 400 }]);
    V('t6', 'Purchase', '2026-12-10', [{ ledgerId: 'ae_purch', dr: 2070, cr: 0 }, { ledgerId: 'l_vat_in', dr: 103.5, cr: 0 }, { ledgerId: 'ae_s1', dr: 0, cr: 2173.5 }], { vat: { t: 'std', em: 'Dubai' }, items: [{ itemId: 'ai_led', name: 'LED Panel 60x60', qty: 10, rate: 207 }] });
    const a = abAnswer('Is my return ready?', null), sp = abAnswer('Has any supplier raised prices?', null);
    qaOpen = true; qaMessages = [{ role: 'user', content: 'Is my VAT return ready?' }, { role: 'assistant', ans: a, content: abPlain(a) }]; qaCtx = null; render();
    const mi = qaMessages.length - 1, fx = qaMessages[mi].ans.fixes, i = fx.findIndex(f => f.act === 'vids'), n0 = qaMessages.length;
    const btn = [...document.querySelectorAll(`#qaPanel [data-ab-fix="${mi}:${i}"]`)].pop(); if(btn) btn.click(); await new Promise(r => setTimeout(r, 1400));
    const out = { value: a.value, rows: a.table.rows.map(r => r.cells.join(' ')), fixes: a.fixes.map(f => f.label), grew: qaMessages.length > n0,
      sp: { intent: sp.kind, value: sp.value, text: (sp.text || '').replace(/\*\*/g, '') } };
    state.vouchers = state.vouchers.filter(v => !/^t\d$/.test(v.id)); state.ledgers = state.ledgers.filter(l => !/^t_/.test(l.id));
    return out;
  });
  ok(/to fix/.test(rc.value), `Return check is not ready with bad entries (${rc.value})`);
  ok(rc.rows.some(r => /Test|1 bill/.test(r) && /❌/.test(r) && /TRN/.test(r)), 'Flags a purchase whose supplier has no TRN');
  ok(rc.rows.some(r => /Sales carry output VAT/.test(r) && /1 sale/.test(r)), 'Flags a sale with no VAT');
  ok(rc.rows.some(r => /valid rate/.test(r) && /⚠/.test(r)), 'Flags tax that is not 5%');
  ok(rc.rows.some(r => /Credit notes match/.test(r) && /1 credit note/.test(r)), 'Flags a credit note with no matching invoice');
  ok(rc.rows.some(r => /ledgers agree/.test(r) && /manual journal/.test(r)), 'Flags a manual journal in the VAT ledgers');
  ok(rc.fixes.length >= 5 && rc.fixes.some(f => /Add the TRN for Test Local Trader LLC/.test(f)), `Fix-it buttons for each problem (${rc.fixes.join(' / ')})`);
  ok(rc.grew, 'A fix-it button lists the vouchers to fix');
  ok(rc.sp.value === '1' && /LED Panel 60x60/.test(rc.sp.text) && /\+15\.0%/.test(rc.sp.text), `Supplier price rise found (${rc.sp.text.slice(0, 140)})`);

  // ---------- month-end pack: one PDF ----------
  const pk = await page.evaluate(async () => {
    let html = ''; const orig = window.printHTMLDocument; window.printHTMLDocument = h => { html = h; };
    qaMessages = []; qaCtx = null; render(); askQA('Prepare my month-end pack'); await new Promise(r => setTimeout(r, 1400));
    const c = [...document.querySelectorAll('#qaPanel .ab-card')].pop(), b = [...c.querySelectorAll('[data-ab-act]')].find(x => /Build the pack/.test(x.textContent));
    if(b) b.click(); await new Promise(r => setTimeout(r, 800)); window.printHTMLDocument = orig;
    return { btn: !!b, html, msgs: qaMessages.length };
  });
  ok(pk.btn, 'Pack answer has “📄 Build the pack (PDF)”');
  ok(['Trial balance as of 30 Nov 2026', 'Customers owe you', 'You owe suppliers', 'Bank &amp; cash balances', 'VAT summary', 'Unusual entries', 'Books check'].every(x => pk.html.includes(x)), 'The PDF has all seven sections');
  ok(/Prepared with The Reckoning Books/.test(pk.html) && !/SKm/.test(pk.html.replace(/Demo Trading Co.[^<]*/g, '')) && /page-break-before/.test(pk.html), 'PDF footer, no “SKm”, one section per page ' + JSON.stringify([/Prepared with The Reckoning Books/.test(pk.html), (pk.html.match(/[^\n]{0,60}SKm[^\n]{0,30}/) || [''])[0], /page-break-before/.test(pk.html)]));
  ok(pk.msgs === 2, 'Building the pack does not add messages to the conversation');

  // ---------- fuller answers in every language ----------
  const lx = await page.evaluate(() => {
    const L = ['hi','ta','ar','ru','ml','te','kn','bn','ur','fr','es'], I = ['payplan','creditrisk','watch','creep','recurring','yearend','custprofit','supprice','returncheck','pack','clarify'];
    const missing = []; L.forEach(l => I.forEach(i => { if(!AB_L10N[l].intent[i]) missing.push(l + ':' + i); }));
    const out = {};
    ['fr','hi','ar','es'].forEach(l => { const q = 'Which bills should I pay this week?', S = abResolve(q, null), a = abAnswer(q, null); abLocalize(a, S, l); out[l] = { title: a.loc.title, text: a.loc.text, html: abCardHtml(a, 0, true) }; });
    const q2 = 'Who owes me money?', S2 = abResolve(q2, null), a2 = abAnswer(q2, null); abLocalize(a2, S2, 'ta');
    return { missing, out, ta: a2.loc.text };
  });
  ok(lx.missing.length === 0, `Every new answer has a title in all 11 languages (${lx.missing.slice(0, 5).join(', ')})`);
  ok(lx.out.fr.title === 'Plan de paiement' && /Payez 1 factures|Payez \*\*1\*\* factures/.test(lx.out.fr.text) && /trésorerie restante/.test(lx.out.fr.text), `French: the key figures in a full sentence (${lx.out.fr.text})`);
  ok(/बिल चुकाएँ/.test(lx.out.hi.text) && /भुगतान योजना/.test(lx.out.hi.title), 'Hindi: full sentence');
  ok(/ادفع/.test(lx.out.ar.text), 'Arabic: full sentence');
  ok(/Proveedor/.test(lx.out.es.html) && /Importe/.test(lx.out.es.html), 'Spanish: table headings translated');
  ok(/அதிக நிலுவை/.test(lx.ta) && /Ajman Retail Trading LLC/.test(lx.ta), `Tamil “who owes me” names the top customer (${lx.ta.slice(0, 120)})`);
  ok(await page.evaluate(() => { const q = 'Quelles étaient mes ventes le mois dernier ?', a = abAnswer(q, null); return a.loc && /période précédente/.test(a.loc.text); }), 'French sales question gets the change in a sentence');

  // ---------- asking back: financial or calendar year ----------
  await enter(page, 'co_skdemo');
  const fy = await page.evaluate(async () => {
    qaOpen = true; qaRestoredFor = currentCompany.id;
    qaMessages = []; qaCtx = null; render(); askQA('Revenue this year'); await new Promise(r => setTimeout(r, 1400));
    const ab = document.querySelector('#qaPanel .ab-askback'); const txt = ab ? ab.textContent : '';
    if(ab) ab.querySelector('button').click(); await new Promise(r => setTimeout(r, 1400));
    const a = qaMessages.filter(m => m.ans).pop().ans;
    return { txt, period: (a.period || (a.ctx || {}).period || {}).label || '', q: (qaMessages.filter(m => m.role === 'user').pop() || {}).content };
  });
  ok(/financial year 2026-27/.test(fy.txt) && /calendar year/.test(fy.txt), `“This year” asks back: financial or calendar (${fy.txt.slice(0, 110)})`);
  ok(/calendar year 2026/.test(fy.period), `Tapping it answers for the calendar year (${fy.q} → ${fy.period})`);

  await enter(page, ids.uae);
  await page.evaluate(() => { qaOpen = true; qaRestoredFor = currentCompany.id; });
  // ---------- welcome, capabilities, privacy ----------
  const wel = await page.evaluate(() => { qaMessages = []; render(); return document.getElementById('qaPanel').textContent; });
  ok(/Pay & protect/.test(wel) && /Costs & the year ahead/.test(wel) && /Profit & close/.test(wel), 'Welcome has the round-6 chip groups');
  ok(/below 500,000/.test(wel) && !/5,00,000/.test(wel), 'Outside India the watch chip uses 500,000');
  ok(await page.evaluate(() => /no data leaves your browser/.test(document.querySelector('#qaPanel .ab-foot').textContent)), 'Footer still says no data leaves your browser');
  ok(await page.evaluate(() => { const t = abAnswer('What can you do?', null).text; return /Pay & protect/.test(t) && /month-end pack/.test(t) && /Ask on a Dashboard tile/.test(t) && !/push notification/i.test(t); }), '“What can you do?” lists the round-6 skills');

  ok(clean(errors).length === 0, 'No page errors ' + clean(errors).slice(0, 3).join(' | '));
  const total = INDIA.length + UAE.length + US.length;
  await browser.close();
  console.log(`\nQuestion bank: ${total} questions\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
