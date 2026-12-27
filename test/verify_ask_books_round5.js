// Ask Your Books, round 5: unusual entries, when you'll get paid, tax due, drafting an entry from a sentence,
// tapping a chart column for its entries, fix-it buttons in the books check, reorder by sales rate and dead stock,
// items that lose money and the lowest price, the weekly brief, sharing an answer as an image, hands-free mode,
// and more languages (Malayalam, Telugu, Kannada, Bengali, Urdu, French, Spanish) plus party names typed in
// Hindi or Tamil script.
// "Today" is pinned to 18 Dec 2026; the India demo books end on 30 Sep 2026, the others on 30 Nov 2026.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const TODAY = '2026-12-18';

const INDIA = [
  ['Anything odd in my books this year?', a => a.intent === 'anomaly' && a.title === 'Unusual items' && /FY 2026-27/.test(a.period), 'unusual entries this year'],
  ['Any duplicate bills this year?', a => a.intent === 'anomaly' && a.title === 'Possible duplicate check', 'focus: duplicates'],
  ['Round figure cash payments this year', a => a.intent === 'anomaly' && a.title === 'Round cash check', 'focus: round cash'],
  ['How much GST do I owe this month?', a => a.intent === 'taxdue' && /^GST due$/.test(a.title) && /GSTR-3B is due by 20 Dec 2026/.test(a.text) && /estimate/i.test(a.text + a.sources), 'tax due: GSTR-3B by the 20th'],
  ['What is the due date for GST?', a => a.intent === 'taxdue', '“due date for GST” → tax due'],
  ['What is my GST position?', a => a.intent === 'gst', 'GST position is unchanged'],
  ['How do I file a GST return?', a => a.intent === 'kb', 'how-to stays help'],
  ['Record 25,000 received from Sharma Traders', a => a.kind === 'draft' && /^Ready to record: Receipt$/.test(a.title) && /25\.0K/.test(a.value) && /nothing is saved/.test(a.text), 'draft a receipt'],
  ['paid 2000 to rent yesterday', a => a.kind === 'draft' && /Payment/.test(a.title) && /2\.0K/.test(a.value), 'draft a payment'],
  ['Draft a payment reminder', a => a.intent === 'remind', '“draft a payment reminder” is still a reminder'],
  ['What should I reorder?', a => a.intent === 'lowstock' && a.title === 'What to reorder', 'reorder by sales rate'],
  ['What stock has not moved in 90 days?', a => a.intent === 'deadstock' && /90 days/.test(a.title), 'dead stock, not the cash forecast'],
  ['Which items lose money?', a => a.intent === 'pricefloor' && !/corrected/.test(a.understood), 'items that lose money (“lose” is not a typo)'],
  ['Which items have thin margins?', a => a.intent === 'pricefloor', 'thin margins → price floor'],
  ['Show my weekly brief', a => a.intent === 'brief' && a.title === 'Your weekly brief' && /last 7 days/.test(a.text), 'weekly brief'],
  ['How was my week?', a => a.intent === 'brief', '“how was my week” → weekly brief'],
  ['Are my books ready to close?', a => a.intent === 'bookscheck' && a.fixes > 0, 'books check has fix-it buttons'],
  ['Can I afford a 50000 purchase?', a => a.intent === 'whatif', 'what-if unchanged'],
];
const UAE = [
  ['When will I get paid?', a => a.intent === 'collect' && /^AED/.test(a.value) && a.rows > 0 && /next 30 days/.test(a.text) && /already late/.test(a.text), 'when will I get paid'],
  ['When will Al Noor Supermarket pay?', a => a.intent === 'collect' && /Al Noor Supermarket LLC/.test(a.title + a.text), 'one customer'],
  ['How much VAT do I owe?', a => a.intent === 'gst' && a.title === 'VAT position', '“how much VAT do I owe” stays the VAT position'],
  ['How much VAT do I owe this period?', a => a.intent === 'taxdue' && /Oct–Dec 2026/.test(a.period), 'VAT this period → tax due'],
  ['When is my VAT due?', a => a.intent === 'taxdue' && /28 Jan 2027/.test(a.text) && /VAT due/.test(a.title), 'UAE VAT due on the 28th'],
  ['Dead stock', a => a.intent === 'deadstock' && a.value === '1', 'dead stock'],
  ['Minimum price for LED Panel 60x60', a => a.intent === 'pricefloor' && /LED Panel 60x60/.test(a.title + a.text), 'lowest price for one item'],
  ['Anything odd in my books this month?', a => a.intent === 'anomaly' && a.value === '0' && /December 2026/.test(a.period), 'nothing odd this month (books end in November)'],
  ['Revenue by month this year', a => a.intent === 'trend' && a.share, 'trend answer keeps its chart for sharing'],
  ['കഴിഞ്ഞ മാസത്തെ വിൽപ്പന', a => a.metric === 'revenue' && /last month|November 2026/.test(a.period) && a.lang === 'ml' && /വിൽപ്പന/.test(a.locTitle), 'Malayalam: last month’s sales'],
  ['గత నెల అమ్మకాలు', a => a.metric === 'revenue' && a.lang === 'te' && a.locTitle, 'Telugu: last month’s sales'],
  ['ಕಳೆದ ತಿಂಗಳ ಮಾರಾಟ', a => a.metric === 'revenue' && a.lang === 'kn' && a.locTitle, 'Kannada: last month’s sales'],
  ['গত মাসের বিক্রি', a => a.metric === 'revenue' && a.lang === 'bn' && a.locTitle, 'Bengali: last month’s sales'],
  ['پچھلے مہینے کی فروخت', a => a.metric === 'revenue' && a.lang === 'ur' && a.locTitle, 'Urdu: last month’s sales'],
  ['Quelles étaient mes ventes le mois dernier ?', a => a.metric === 'revenue' && /November 2026|last month/.test(a.period) && a.lang === 'fr' && a.locTitle === 'Chiffre d’affaires', 'French: last month’s sales'],
  ['¿Cuáles fueron mis ventas el mes pasado?', a => a.metric === 'revenue' && a.lang === 'es' && a.locTitle === 'Ingresos', 'Spanish: last month’s sales'],
  ['Combien me doivent mes clients ?', a => a.intent === 'receivables' && a.lang === 'fr', 'French: who owes me'],
  ['¿Quién me debe dinero?', a => a.intent === 'receivables' && a.lang === 'es', 'Spanish: who owes me'],
  ['Est-ce que je peux me permettre 50000 ?', a => a.intent === 'whatif', 'French: can I afford'],
  ['Quelles sont mes dépenses ce mois-ci ?', a => a.metric === 'expense' && /December 2026/.test(a.period), 'French: this month’s expenses'],
  ['अल नूर सुपरमार्केट का बकाया कितना है?', a => /Al Noor Supermarket LLC/.test(a.title), 'Hindi-script customer name → Al Noor Supermarket LLC'],
  ['அல் நூர் சூப்பர்மார்க்கெட் எவ்வளவு செலுத்தினார்?', a => /Al Noor Supermarket LLC/.test(a.title), 'Tamil-script customer name → Al Noor Supermarket LLC'],
  ['What is my cash position?', a => a.intent === 'cash' && a.lang === 'en', 'English stays English'],
  ['Who are my top customers?', a => a.intent === 'top' && a.lang === 'en', 'English ranking stays English'],
];
const US = [
  ['How much sales tax is due?', a => a.intent === 'taxdue' && /Sales tax due/.test(a.title) && /Jan 20, 2027/.test(a.text) && /each state/.test(a.text + a.sources), 'US sales tax due'],
  ['Anything odd in my books this month?', a => a.intent === 'anomaly' && a.value === '0', 'older outliers stay out of “this month”'],
  ['Anything unusual this year?', a => a.intent === 'anomaly' && Number(a.value) > 0, 'outliers this year'],
  ['What is my VAT position?', a => a.title === 'Sales tax position', 'sales tax position unchanged'],
];

async function ask(page, cases){
  return page.evaluate(QS => { let ctx = null; return QS.map(q0 => {
    const fu = q0.startsWith('>'), q = fu ? q0.slice(1) : q0; if (!fu) ctx = null;
    const S = abResolve(q, ctx), a = abAnswer(q, ctx); ctx = a.ctx || ctx;
    return { q: q0, intent: (a.ctx && a.ctx.intent) || S.intent, metric: (a.ctx && a.ctx.metric) || S.metric, period: (a.period || S.period || {}).label || '',
      kind: a.kind || '', title: a.title || '', value: a.value || '', text: (a.text || '').replace(/\*\*/g, ''), understood: a.understood || '', rows: a.table ? a.table.rows.length : 0,
      sources: (a.sources || []).join(' '), fixes: (a.fixes || []).length, share: !!a.share, lang: a.loc ? a.loc.lang : 'en', locTitle: a.loc ? a.loc.title : '' };
  }); }, cases.map(c => c[0]));
}
function check(country, cases, res){
  res.forEach((a, i) => { let good = false; try { good = cases[i][1](a); } catch (e) {}
    ok(good, `${country} — ${cases[i][2]}: “${a.q}” → [${a.intent}/${a.kind}] ${a.title} ${a.value} · ${a.period} · ${a.lang} ${a.locTitle} · ${a.text.slice(0, 140)}`); });
}
async function enter(page, id){
  await page.evaluate(async id => { const c = companies.find(x => x.id === id); if(!c) throw new Error('no company ' + id); qaMessages = []; qaCtx = null; qaRestoredFor = null; await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null; }, id);
  await page.waitForTimeout(400);
}
const last = (page, sel) => page.evaluate(s => { const l = [...document.querySelectorAll(s)].pop(); return l ? l.textContent : ''; }, sel);

(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 }, ctx:{ timezoneId: 'Asia/Kolkata' } });
  await page.clock.setFixedTime(new Date(TODAY + 'T10:00:00Z'));
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Priya Sharma', username:'priya', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); await loadCompanies(); });
  const ids = await page.evaluate(() => ({ uae: UAE_DEMO_COMPANY_ID, us: US_DEMO.id }));

  await enter(page, 'co_skdemo'); check('India', INDIA, await ask(page, INDIA));
  await enter(page, ids.us);     check('USA', US, await ask(page, US));
  await enter(page, ids.uae);    check('UAE', UAE, await ask(page, UAE));

  // ---------- the anomaly count in the books check is a number ----------
  ok(await page.evaluate(() => { const v = abHAnomaly().value; return /^\d+$/.test(v); }), 'abHAnomaly() with no question still returns a count (used by the books check)');

  // ---------- weekly brief on the welcome screen, once a week ----------
  const br = await page.evaluate(() => {
    const id = currentCompany.id; localStorage.removeItem(abCoKey('rb_ask_brief_')); delete abBriefSeen[id];
    qaOpen = true; qaMessages = []; qaCtx = null; qaRestoredFor = id; render();
    const w1 = (document.querySelector('#qaPanel .ab-weekly') || {}).textContent || '';
    delete abBriefSeen[id]; render(); // same week, a fresh session → not shown again
    const w2 = !!document.querySelector('#qaPanel .ab-weekly');
    return { w1, w2, since: document.querySelectorAll('#qaPanel .ab-weekly.ab-since').length };
  });
  ok(/Your weekly brief/.test(br.w1) && /12 Dec – 18 Dec 2026/.test(br.w1) && /Overdue/.test(br.w1), `Welcome shows “🗓️ Your weekly brief” (${br.w1.slice(0, 100)})`);
  ok(!br.w2 && br.since === 0, 'The brief shows once a week, and is separate from “since your last visit”');

  // ---------- tap a chart column → its entries ----------
  await page.evaluate(() => { qaMessages = []; render(); askQA('Revenue by month this year'); }); await page.waitForTimeout(1400);
  const dc = await page.evaluate(() => { const c = [...document.querySelectorAll('#qaPanel .ab-card')].pop(), cols = c.querySelectorAll('.ab-colhit[data-ab-drill]'); return { n: cols.length, note: (c.querySelector('.ab-drillnote') || {}).textContent || '', tab: cols[0] && cols[0].getAttribute('tabindex'), arg: ([...cols].map(c => c.getAttribute('data-ab-drill')).find(x => /"from":"2026-11/.test(x)) || '') }; });
  ok(dc.n >= 6 && /Tap a column/.test(dc.note) && dc.tab === '0', `Trend chart columns can be tapped (${dc.n} columns)`);
  const darg = JSON.parse(dc.arg || '{}');
  ok(/^2026-11/.test(darg.from || '') && darg.to === '2026-11-30', `Last column covers November 2026 (${dc.arg})`);
  const before = await page.evaluate(() => qaMessages.length);
  await page.evaluate(() => { const c = [...document.querySelectorAll('#qaPanel .ab-card')].pop(), cols = c.querySelectorAll('.ab-colhit[data-ab-drill]'); [...cols].find(c => /"from":"2026-11/.test(c.getAttribute('data-ab-drill'))).dispatchEvent(new MouseEvent('click', { bubbles: true })); }); await page.waitForTimeout(1400);
  const du = await page.evaluate(() => ({ n: qaMessages.length, user: ([...document.querySelectorAll('#qaPanel .ab-u')].pop() || {}).textContent || '', rows: (([...document.querySelectorAll('#qaPanel .ab-card')].pop() || document).querySelectorAll('tbody tr')).length }));
  ok(du.n > before && /Entries behind/.test(du.user) && /Nov/.test(du.user) && du.rows > 0, `Tapping a column lists its entries (${du.user}, ${du.rows} rows)`);
  ok(await page.evaluate(() => { const a = abAnswer('Cash forecast for the next 3 months', null); return !/data-ab-drill/.test(JSON.stringify(a.chart || '')); }), 'Forecast columns are not tappable');

  // ---------- fix-it buttons in the books check ----------
  await page.evaluate(() => askQA('Are my books ready to close?')); await page.waitForTimeout(1400);
  const fx = await page.evaluate(() => { const c = [...document.querySelectorAll('#qaPanel .ab-card')].pop(); return [...c.querySelectorAll('.ab-fix')].map(b => b.textContent); });
  ok(fx.length > 0 && /Fix it/.test(await last(page, '#qaPanel .ab-fixes')), `Books check shows 🔧 Fix it buttons (${fx.slice(0, 3).join(' / ')})`);
  const fr = await page.evaluate(async () => {
    const mi = qaMessages.length - 1, a = qaMessages[mi].ans, i = a.fixes.findIndex(f => f.act === 'ask' || f.act === 'vids'); if(i < 0) return { skip: true, acts: a.fixes.map(f => f.act) };
    const n = qaMessages.length; [...document.querySelectorAll(`#qaPanel [data-ab-fix="${mi}:${i}"]`)].pop().click(); await new Promise(r => setTimeout(r, 1400));
    return { grew: qaMessages.length > n, act: a.fixes[i].act };
  });
  ok(fr.skip ? fr.acts.length > 0 : fr.grew, `A fix-it button opens the entries to fix (${fr.act || fr.acts})`);

  // ---------- draft an entry → filled-in voucher form, nothing saved ----------
  const vd = await page.evaluate(async () => {
    const n0 = state.vouchers.length; qaMessages = []; render(); askQA('Record 1500 paid for rent by cash'); await new Promise(r => setTimeout(r, 1400));
    const c = [...document.querySelectorAll('#qaPanel .ab-card')].pop(), btn = [...c.querySelectorAll('[data-ab-act]')].find(b => /Open filled-in payment/.test(b.textContent));
    const share = !!c.querySelector('[data-ab-share]'); if(!btn) return { none: true, share };
    const ro = window.isReadOnlyMode; window.isReadOnlyMode = () => false; btn.click(); await new Promise(r => setTimeout(r, 600)); window.isReadOnlyMode = ro;
    const f = vform || {}, dr = (f.entries || []).reduce((s, e) => s + (Number(e.dr) || 0), 0), led = (f.entries || []).map(e => e.ledgerId).join(',');
    const res = { view, type: f.type, dr, led, saved: state.vouchers.length - n0, share };
    view = 'dashboard'; vform = null; render(); return res;
  });
  ok(!vd.none && vd.view === 'voucher' && vd.type === 'Payment' && Math.abs(vd.dr - 1500) < 0.01 && vd.led === 'ae_rent,l_cash', `“Open filled-in payment” opens the voucher form (${JSON.stringify(vd)})`);
  ok(vd.saved === 0 && !vd.share, 'Nothing is saved; draft cards have no Share button');
  ok(await page.evaluate(() => { let t = ''; const o = abToast; abToast = m => { t = m; }; const ro = window.isReadOnlyMode; window.isReadOnlyMode = () => true; abOpenVDraft({ type: 'Payment', amount: 10, date: '2026-12-18' }); window.isReadOnlyMode = ro; abToast = o; return /read-only/.test(t) && view !== 'voucher'; }), 'Read-only books: the draft is not opened, with a clear message');

  // ---------- share an answer as an image ----------
  const sh = await page.evaluate(async () => {
    qaOpen = true; qaMessages = []; render(); askQA('Revenue by month this year'); await new Promise(r => setTimeout(r, 1400));
    const mi = qaMessages.length - 1, cv = abShareCanvas(qaMessages[mi].ans, 'Revenue by month this year');
    window.__shared = null; navigator.canShare = () => true; navigator.share = d => { window.__shared = { n: d.files.length, type: d.files[0].type, name: d.files[0].name, text: d.text }; return Promise.resolve(); };
    [...document.querySelectorAll('#qaPanel [data-ab-share]')].pop().click(); await new Promise(r => setTimeout(r, 900));
    return { w: cv.width, h: cv.height, shared: window.__shared, label: ([...document.querySelectorAll('#qaPanel [data-ab-share]')].pop() || {}).textContent };
  });
  ok(sh.w === 1080 && sh.h > 600, `The share image is drawn on this device (${sh.w}×${sh.h})`);
  ok(sh.shared && sh.shared.n === 1 && sh.shared.type === 'image/png' && /^ask-your-books-/.test(sh.shared.name) && sh.shared.text === 'Prepared with The Reckoning Books', `📤 Share opens the share sheet with a PNG (${JSON.stringify(sh.shared)})`);
  ok(/Share/.test(sh.label || ''), 'Share button is on the card');

  // ---------- hands-free: listen → answer → read aloud → listen; “stop” ends it ----------
  const hf = await page.evaluate(async () => {
    window.__toast = ''; abToast = m => { window.__toast = m; };
    const recs = []; window.SpeechRecognition = function(){ recs.push(this); this.start = () => {}; this.stop = () => { this.onend && this.onend(); }; this.abort = () => {}; };
    const ss = window.speechSynthesis; ss.getVoices = () => [{ lang: 'en-US', localService: true, name: 'Local English' }]; ss.cancel = () => {};
    let spoke = []; ss.speak = u => { spoke.push(u.text); setTimeout(() => u.onend && u.onend(), 30); };
    window.SpeechSynthesisUtterance = function(t){ this.text = t; };
    localStorage.setItem('rb_ask_voice_ok', '1');
    qaOpen = true; qaMessages = []; render();
    const btn = document.getElementById('qaHandsBtn'); if(!btn) return { nobtn: true };
    btn.click(); await new Promise(r => setTimeout(r, 400));
    const bar1 = (document.querySelector('#qaPanel .ab-handsbar') || {}).textContent || '', r1 = recs.length;
    // say a question
    const R = recs[recs.length - 1]; R.onresult({ results: [Object.assign([{ transcript: 'What is my cash position' }], { isFinal: true })] }); R.onend();
    await new Promise(r => setTimeout(r, 2200));
    const asked = ([...document.querySelectorAll('#qaPanel .ab-u')].pop() || {}).textContent || '', r2 = recs.length;
    // say "stop"
    const R2 = recs[recs.length - 1]; R2.onresult({ results: [Object.assign([{ transcript: 'stop' }], { isFinal: true })] }); R2.onend();
    await new Promise(r => setTimeout(r, 200));
    return { bar1, r1, asked, spoke: spoke.length, spokeCash: /Cash/.test(spoke[0] || ''), r2, on: abHands, bar2: !!document.querySelector('#qaPanel .ab-handsbar'), toast: window.__toast };
  });
  ok(!hf.nobtn && /Hands-free/.test(hf.bar1) && hf.r1 === 1, `🎧 Hands-free starts listening (${hf.bar1.slice(0, 60)})`);
  ok(hf.asked === 'What is my cash position' && hf.spoke === 1 && hf.spokeCash, 'A spoken question is answered and read aloud');
  ok(hf.r2 >= 2, 'After reading the answer it listens again');
  ok(!hf.on && !hf.bar2 && /Hands-free is off/.test(hf.toast), 'Saying “stop” turns hands-free off');

  // ---------- welcome tips, capabilities, privacy ----------
  const wel = await page.evaluate(() => { qaMessages = []; render(); return document.getElementById('qaPanel').textContent; });
  ok(/Collect & tax/.test(wel) && /Stock & pricing/.test(wel), 'Welcome has the new “Collect & tax” and “Stock & pricing” chips');
  ok(await page.evaluate(() => /no data leaves your browser/.test(document.querySelector('#qaPanel .ab-foot').textContent)), 'Footer still says no data leaves your browser');
  ok(await page.evaluate(() => { const t = abAnswer('What can you do?', null).text; return /likely to pay/i.test(t) && /Malayalam/.test(t) && /share any answer/.test(t); }), '“What can you do?” lists the round-5 skills and languages');

  ok(clean(errors).length === 0, 'No page errors ' + clean(errors).slice(0, 3).join(' | '));
  const total = INDIA.length + UAE.length + US.length;
  await browser.close();
  console.log(`\nQuestion bank: ${total} questions\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
