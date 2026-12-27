// Ask Your Books, round 4: what-if / "can I afford", payment-reminder drafts, "are my books ready?",
// Hindi and Tamil questions and answers, words you teach it, goals (also on the Dashboard), what changed
// since your last visit, two parties / items / branches side by side, several figures in one question,
// festival periods, and reading an answer aloud with a voice installed on the device.
// "Today" is pinned to 18 Dec 2026; the India demo books end on 30 Sep 2026, the others on 30 Nov 2026.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const TODAY = '2026-12-18';
const VERDICT = /^(✅ Affordable|⚠ Tight|❌ Not yet)$/;

const INDIA = [
  ['Can I afford to hire someone at 30,000 a month?', a => a.intent === 'whatif' && /hiring someone at ₹30\.0K a month/.test(a.title) && VERDICT.test(a.value) && a.chart && /Monthly profit goes from/.test(a.text), 'what if: hire at 30,000 a month'],
  ['Should I hire 2 people at 25k each?', a => a.intent === 'whatif' && /hiring 2 people at ₹25\.0K a month/.test(a.title), 'what if: two hires'],
  ['What if I raise prices by 5%?', a => a.intent === 'whatif' && /raising prices by 5\.0%/.test(a.title) && /customers buy the same amount/.test(a.text), 'what if: price rise'],
  ['What if sales drop 20%?', a => a.intent === 'whatif' && /sales dropping 20\.0%/.test(a.title) && /overheads don’t/.test(a.text), 'what if: sales drop'],
  ['What if I cut costs by 10%?', a => a.intent === 'whatif' && /cutting costs by 10\.0%/.test(a.title), 'what if: cost cut'],
  ['Can I afford to buy a delivery van for 8 lakh?', a => a.intent === 'whatif' && /spending ₹8\.00 L on delivery van once/.test(a.title), 'what if: one-off purchase'],
  ['What if I take a shop on rent of 50000 a month?', a => a.intent === 'whatif' && /cost of ₹50\.0K a month/.test(a.title) && !/corrected/.test(a.understood), 'what if: new monthly cost (“shop” is not a typo)'],
  ['What is my break-even point?', a => a.intent === 'whatif' && a.title === 'Break-even point' && /\/month$/.test(a.value), 'break-even'],
  ['What if?', a => a.intent === 'whatif' && a.title === 'What if…' && /Tell me the change/.test(a.text), 'what if with nothing to change → examples'],
  ['What should I reorder?', a => a.intent === 'lowstock', '“should I reorder” is still low stock'],
  ['Draft a payment reminder', a => a.intent === 'remind' && a.value === '2' && /overdue invoices/.test(a.text), 'reminder: the two late customers'],
  ['Are my books ready to close?', a => a.intent === 'bookscheck' && /^\d+\/100 · [ABCD]$/.test(a.value) && a.rows >= 11 && /GSTIN/.test(a.rowsText), 'books check (India asks for GSTIN)'],
  ['How do I close my books?', a => a.intent === 'kb', '“how do I close my books” stays help'],
  ['Widget A vs Widget B', a => a.intent === 'compare2' && a.title === 'Widget A vs Widget B' && a.rows >= 6 && /margin/.test(a.text), 'two items side by side'],
  ['Sales and expenses last month', a => a.intent === 'multi' && /Revenue/.test(a.text) && /Expenses/.test(a.text) && /last month/.test(a.period) && /leaves a (profit|loss)/.test(a.text), 'two figures in one question'],
  ['Revenue, expenses and profit this year', a => a.intent === 'multi' && a.facts === 3 && /FY 2026-27 to date/.test(a.period) && a.rows === 3, 'three figures, compared with last year'],
  ['Profit and loss this year', a => a.intent === 'metric' && a.metric === 'profit', '“profit and loss” is one figure'],
  ['Diwali sales', a => a.intent === 'festival' && /Diwali 2026/.test(a.title) && /25 Oct – 10 Nov 2026/.test(a.period) && /no entries after/.test(a.text), 'Diwali (latest, books end before it)'],
  ['Diwali sales 2025', a => a.intent === 'festival' && /Diwali 2025/.test(a.title) && /Diwali 2024/.test(a.text) && a.chart, 'Diwali 2025 vs Diwali 2024'],
  ['Onam sales', a => a.intent === 'festival' && /12 Aug – 28 Aug 2026/.test(a.period), 'Onam window'],
  ['Sales during Navratri 2025', a => a.intent === 'festival' && /22 Sept? – 2 Oct 2025/.test(a.period), 'Navratri runs to Dussehra'],
  ['Expenses during Diwali 2024', a => a.intent === 'festival' && a.metric === 'expense' && /Expenses around Diwali 2024/.test(a.title), 'festival with another figure'],
  ['पिछले महीने की बिक्री कितनी थी', a => a.metric === 'revenue' && /last month/.test(a.period) && a.lang === 'hi' && /बिक्री/.test(a.locTitle), 'Hindi: last month’s sales, answered in Hindi'],
  ['मेरा व्यापार कैसा चल रहा है', a => a.intent === 'summary' && a.lang === 'hi', 'Hindi: how is my business'],
  ['इस साल का खर्च', a => a.metric === 'expense' && /FY 2026-27/.test(a.period), 'Hindi: this year’s expenses'],
  ['क्या होगा अगर बिक्री 20% गिर जाए', a => a.intent === 'whatif' && /sales dropping 20\.0%/.test(a.title), 'Hindi: what if sales drop 20%'],
  ['கடந்த மாத விற்பனை எவ்வளவு', a => a.metric === 'revenue' && /last month/.test(a.period) && a.lang === 'ta' && /விற்பனை/.test(a.locTitle), 'Tamil: last month’s sales, answered in Tamil'],
  ['இந்த ஆண்டு லாபம்', a => a.metric === 'profit' && /FY 2026-27/.test(a.period) && a.lang === 'ta', 'Tamil: this year’s profit'],
  ['விற்பனை 20% குறைந்தால் என்ன ஆகும்', a => a.intent === 'whatif' && /sales dropping 20\.0%/.test(a.title), 'Tamil: what if sales drop 20%'],
  ['३ महीने पहले की बिक्री', a => true, 'Devanagari digits do not break anything'],
];
const UAE = [
  ['Draft a payment reminder', a => a.intent === 'remind' && a.rows > 0 && /Who should I write to/.test(a.text), 'reminder: pick a customer from the overdue list'],
  ['Draft a reminder to Al Noor Supermarket', a => a.intent === 'remind' && a.title === 'Polite reminder to Al Noor Supermarket LLC' && /^Dear Al Noor Supermarket LLC,/.test(a.draft) && /Total outstanding: AED 198,355\.50/.test(a.draft) && /Greetings from/.test(a.draft), 'polite reminder with the open invoice'],
  ['Write a firm reminder to Gulf Build', a => a.intent === 'remind' && /^Firm reminder to Gulf Build/.test(a.title) && /within 7 days/.test(a.draft) && /days overdue/.test(a.draft), 'firm reminder'],
  ['>make it polite', a => a.intent === 'remind' && /^Polite reminder to Gulf Build/.test(a.title), 'follow-up: make it polite'],
  ['Draft a reminder to Emirates Trading Supplies', a => a.intent === 'remind' && (/is a supplier/.test(a.text) || /reminder to Emirates/.test(a.title)), 'reminder to a supplier is explained'],
  ['What if Al Noor pays 2 months late?', a => a.intent === 'whatif' && /Al Noor Supermarket LLC paying 2 months late/.test(a.title), 'what if: a customer pays late'],
  ['Compare Al Noor and Ajman Retail', a => a.intent === 'compare2' && a.title === 'Al Noor Supermarket LLC vs Ajman Retail Trading LLC' && a.rows >= 6 && /FY 2026 to date/.test(a.period), 'two customers side by side'],
  ['>and last year?', a => a.intent === 'compare2' && a.period === 'FY 2025' && /Al Noor/.test(a.title), 'side by side follow-up: last year'],
  ['Smart Door Lock vs CCTV IP Camera', a => a.intent === 'compare2' && a.title === 'Smart Door Lock vs CCTV IP Camera', 'two items'],
  ['Dubai vs Abu Dhabi branch', a => a.intent === 'compare2' && /Dubai/.test(a.title) && /Abu Dhabi/.test(a.title), 'two branches (cost centres)'],
  ['Revenue this year vs last year', a => a.intent === 'metric' && /same period last year/.test(a.cmp), 'a period comparison is not two parties'],
  ['Revenue and profit last quarter', a => a.intent === 'multi' && /Q3 FY 2026/.test(a.period) && a.facts === 2, 'two figures, last quarter'],
  ['Sales during Ramadan', a => a.intent === 'festival' && /Ramadan 2026/.test(a.title) && /18 Feb – 20 Mar 2026/.test(a.period) && /Ramadan 2025/.test(a.text), 'Ramadan runs to Eid al-Fitr'],
  ['Eid al-Adha sales', a => a.intent === 'festival' && /Eid al-Adha 2026/.test(a.title), 'Eid al-Adha'],
  ['Eid sales 2025', a => a.intent === 'festival' && /Eid al-Fitr 2025/.test(a.title), '“Eid” means Eid al-Fitr'],
  ['festival sales', a => a.intent === 'festival' && /Ramadan/.test(a.title), 'Gulf festival season → Ramadan'],
  ['Are my books ready?', a => a.intent === 'bookscheck' && /TRN/.test(a.rowsText) && /Month-end checklist done/.test(a.rowsText), 'books check (UAE asks for TRN)'],
  ['ماذا لو انخفضت المبيعات 20%', a => a.intent === 'whatif' && /sales dropping 20\.0%/.test(a.title) && a.lang === 'ar' && a.locTitle === 'ماذا لو', 'Arabic: what if sales drop 20%'],
  ['что если продажи упадут на 20%', a => a.intent === 'whatif' && a.lang === 'ru' && a.locTitle === 'Что если', 'Russian: what if sales drop 20%'],
  ['What’s new?', a => a.intent === 'sincelast', '“what’s new” → since your last visit'],
];
const US = [
  ['Christmas sales', a => a.intent === 'festival' && /Christmas 2025/.test(a.title) && /Dec 11 – Dec 27, 2025/.test(a.period), 'Christmas'],
  ['Black Friday sales 2025', a => a.intent === 'festival' && /Black Friday 2025/.test(a.title), 'Black Friday'],
  ['Can I afford to hire 2 engineers at 9000 a month?', a => a.intent === 'whatif' && /hiring 2 people at \$9\.0K a month/.test(a.title), 'US hire'],
  ['What if my biggest customer pays late?', a => a.intent === 'whatif' && /paying 2 months late/.test(a.title), 'late payer = biggest customer'],
  ['Are my books ready?', a => a.intent === 'bookscheck' && !/TRN|GSTIN|tax ID/.test(a.rowsText), 'US books check has no tax-ID row'],
];

async function ask(page, cases){
  return page.evaluate(QS => { let ctx = null; return QS.map(q0 => {
    const fu = q0.startsWith('>'), q = fu ? q0.slice(1) : q0; if (!fu) ctx = null;
    const S = abResolve(q, ctx), a = abAnswer(q, ctx); ctx = a.ctx || ctx;
    return { q: q0, intent: (a.ctx && a.ctx.intent) || S.intent, metric: (a.ctx && a.ctx.metric) || S.metric, period: (a.period || S.period || {}).label || '', cmp: (S.cmp || (a.period || S.period) && abCmpFor(a.period || S.period) || {}).label || '',
      kind: a.kind || '', title: a.title || '', value: a.value || '', tone: a.tone || '', text: a.text || '', understood: a.understood || '', chart: !!a.chart, rows: a.table ? a.table.rows.length : 0,
      rowsText: a.table ? a.table.rows.map(r => r.cells.join(' | ')).join('\n') : '', facts: (a.facts || []).length, draft: a.draft ? a.draft.text : '', lang: a.loc ? a.loc.lang : 'en', locTitle: a.loc ? a.loc.title : '' };
  }); }, cases.map(c => c[0]));
}
function check(country, cases, res){
  res.forEach((a, i) => { let good = false; try { good = cases[i][1](a); } catch (e) {}
    ok(good, `${country} — ${cases[i][2]}: “${a.q}” → [${a.intent}] ${a.title} ${a.value} · ${a.period} · ${a.text.slice(0, 140)}`); });
}
async function enter(page, id){
  await page.evaluate(async id => { const c = companies.find(x => x.id === id); if(!c) throw new Error('no company ' + id); qaMessages = []; qaCtx = null; qaRestoredFor = null; await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null; }, id);
  await page.waitForTimeout(400);
}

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

  // ---------- words you teach me (per company, on this device) ----------
  const tw = await page.evaluate(() => {
    localStorage.removeItem(abCoKey('rb_ask_words_'));
    const A = q => abAnswer(q, null), add = A('When I say GP I mean gross profit'), gp = A('GP this year'), S = abResolve('GP this year', null);
    const noor = A('Noor means Al Noor Supermarket LLC'), about = A('Tell me about Noor'), list = A('Show my words'), bad = A('the means profit'), forget = A('Forget GP'), after = abWordsLoad().map(w => w.w);
    const teachQ = abNorm('forget noor'); // a "teach me" sentence is never rewritten by the words themselves
    return { add: add.kind + '|' + add.text.replace(/\*\*/g, ''), gpU: gp.understood, gpI: S.intent, noor: noor.text, about: about.title, rows: list.table ? list.table.rows.length : 0, bad: bad.title, forget: forget.text, after, teachQ };
  });
  ok(/^teach\|When you say “gp” I’ll read it as “gross profit”/.test(tw.add), 'Teach: “when I say GP I mean gross profit” is saved');
  ok(tw.gpI === 'ratio' && /your word “gp”→“gross profit”/.test(tw.gpU), `Teach: “GP this year” is read as gross profit (${tw.gpU})`);
  ok(/that’s your customer \*\*Al Noor Supermarket LLC\*\*/.test(tw.noor) && tw.about === 'Al Noor Supermarket LLC', 'Teach: a nickname for a customer works');
  ok(tw.rows === 2, '“Show my words” lists both');
  ok(tw.bad === 'Teach me a word', 'Common words like “the” cannot be taught');
  ok(/Forgotten/.test(tw.forget) && tw.after.join() === 'noor', '“Forget GP” removes only GP');
  ok(tw.teachQ === 'forget noor', '“forget noor” is not rewritten by the word itself');

  // ---------- goals, and goals on the Dashboard ----------
  const gl = await page.evaluate(() => {
    localStorage.removeItem(abCoKey('rb_ask_goals_')); localStorage.removeItem(abPinKey());
    const A = q => abAnswer(q, null), set1 = A('Set a goal of 50 lakh sales this quarter'), set2 = A('Keep expenses under 300000 this month'), how = A('How am I doing on my goals?');
    return { set1: set1.title + ' · ' + set1.sub, set1t: set1.text, goals: abGoalsLoad().map(g => `${g.metric}|${g.kind}|${g.target}|${g.from}|${g.to}|${g.label}`), howRows: how.table ? how.table.rows.length : 0, howV: how.value };
  });
  ok(gl.goals[0] === 'revenue|min|5000000|2026-10-01|2026-12-31|Q4 FY 2026' && /Goal set: Revenue AED 5\.00M/.test(gl.set1), `Goal: 50 lakh sales this quarter (${gl.goals[0]})`);
  ok(gl.goals[1] === 'expense|max|300000|2026-12-01|2026-12-31|December 2026', `Goal: keep expenses under 300000 this month (${gl.goals[1]})`);
  ok(/needs AED [\d.]+K a (day|week)/.test(gl.set1t) || /Reached/.test(gl.set1t), 'Goal answer says what is needed per day/week');
  ok(gl.howRows === 2 && /on track/.test(gl.howV), `“How am I doing on my goals?” shows both (${gl.howV})`);
  await page.evaluate(() => { qaOpen = false; goToTab('dashboard'); render(); }); await page.waitForTimeout(500);
  const gd = await page.evaluate(() => { const s = document.querySelector('.ab-pins-sec'); return s ? { title: s.querySelector('.section-title').textContent, n: s.querySelectorAll('.ab-goal').length, bar: !!s.querySelector('.ab-goal-bar[role=progressbar]'), pins: !!s.querySelector('.ab-pins') } : null; });
  ok(gd && gd.title === '🎯 Goals from Ask Your Books' && gd.n === 2 && gd.bar && !gd.pins, 'Dashboard shows the goals with progress bars (no pins yet)');
  await page.evaluate(() => document.querySelector('[data-ab-goal-open]').click()); await page.waitForTimeout(1400);
  let st = await page.evaluate(() => ({ open: qaOpen, user: ([...document.querySelectorAll('#qaPanel .ab-u')].pop() || {}).textContent || '' }));
  ok(st.open && st.user === 'How am I doing on my goals?', '“Ask about my goals” opens Ask Your Books with the question');
  const gr = await page.evaluate(() => { const one = abAnswer('Remove the expense goal', null).text, n1 = abGoalsLoad().length; abAnswer('Remove all goals', null); qaOpen = false; goToTab('dashboard'); render(); return { one, n1, n2: abGoalsLoad().length, sec: !!document.querySelector('.ab-pins-sec') }; });
  ok(gr.n1 === 1 && /Removed 1 goal/.test(gr.one), 'Remove the expense goal');
  ok(gr.n2 === 0 && !gr.sec, 'Remove all goals → the Dashboard section disappears');

  // ---------- what changed since my last visit ----------
  const sl = await page.evaluate(() => {
    const id = currentCompany.id, k = abCoKey('rb_ask_seen_'); localStorage.removeItem(k); delete abSinceSeen[id];
    const first = abAnswer('What changed since my last visit?', null).text;
    const now = abSnapNow(); localStorage.setItem(k, JSON.stringify({ ...now, at: new Date(Date.now() - 3 * 864e5).toISOString(), n: now.n - 3, cash: now.cash - 5000, odN: now.odN + 1 })); delete abSinceSeen[id];
    qaOpen = true; qaMessages = []; qaCtx = null; qaRestoredFor = id; render();
    const welcome = (document.querySelector('#qaPanel .ab-since') || {}).textContent || '';
    const a = abAnswer('What changed since my last visit?', null), saved = JSON.parse(localStorage.getItem(k));
    return { first, welcome, v: a.value, sub: a.sub, rows: a.table ? a.table.rows.map(r => r.cells.join(' ')).join(' / ') : '', savedN: saved.n, n: now.n };
  });
  ok(/first time I’ve looked at these books/.test(sl.first), 'Since last visit: first time → explains');
  ok(/Since your last visit/.test(sl.welcome) && /3 days ago/.test(sl.welcome) && /\+3 new/.test(sl.welcome) && /Cash & bank/.test(sl.welcome), `Welcome shows “🕑 Since your last visit” (${sl.welcome.slice(0, 120)})`);
  ok(/change/.test(sl.v) && /3 days ago/.test(sl.sub) && /Overdue invoices/.test(sl.rows), `“What changed since my last visit?” (${sl.v}: ${sl.rows.slice(0, 100)})`);
  ok(sl.savedN === sl.n, 'A fresh snapshot is saved for next time');

  // ---------- the panel: welcome, reminder draft, read aloud, Hindi card ----------
  const welcome = await page.evaluate(() => { qaMessages = []; render(); return document.getElementById('qaPanel').textContent; });
  ok(/Plan & do/.test(welcome) && /Are my books ready to close\?/.test(welcome) && /Hindi, Tamil/.test(welcome) && /when I say GP I mean gross profit/.test(welcome), 'Welcome: “Plan & do” chips and the Hindi/Tamil/teach tip');
  ok(/at 5,000 a month/.test(welcome), 'Welcome: the hire example uses a local amount outside India');
  await page.evaluate(() => { window.__clip = ''; try{ Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { window.__clip = t; return Promise.resolve(); } } }); }catch(e){} askQA('Draft a reminder to Al Noor Supermarket'); }); await page.waitForTimeout(1400);
  const dr = await page.evaluate(() => { const c = [...document.querySelectorAll('#qaPanel .ab-card')].pop(), d = c.querySelector('.ab-draft'); if(!d) return null; const links = [...d.querySelectorAll('a')].map(a => ({ href: a.getAttribute('href'), target: a.getAttribute('target') || '' })); return { pre: d.querySelector('pre').textContent, links, note: d.querySelector('.ab-draft-n').textContent, pin: !!c.querySelector('[data-ab-pin]') }; });
  ok(dr && /^Dear Al Noor Supermarket LLC,/.test(dr.pre), 'Reminder card shows the draft message');
  ok(dr && dr.links[0].href.startsWith('https://wa.me/?text=Dear%20Al%20Noor') && dr.links[0].target === '_blank' && dr.links[1].href.startsWith('mailto:?subject=Payment%20reminder'), 'WhatsApp and email links carry the message (opened only by the user)');
  ok(dr && /never sends anything/.test(dr.note) && !dr.pin, 'Draft note: nothing is sent; drafts are not pinned');
  await page.evaluate(() => [...document.querySelectorAll('#qaPanel [data-ab-dcopy]')].pop().click()); await page.waitForTimeout(200);
  ok(await page.evaluate(() => /^Dear Al Noor Supermarket LLC,/.test(window.__clip)), '“Copy message” copies the draft');
  // read aloud: only voices on this device; none installed → a clear message
  const sp = await page.evaluate(async () => {
    window.__toast = ''; toast = m => { window.__toast = m; }; window.__spoken = null;
    const ss = window.speechSynthesis; if(!ss) return { none: true };
    ss.getVoices = () => [{ lang: 'ta-IN', localService: false, name: 'Cloud Tamil' }, { lang: 'en-IN', localService: true, name: 'Local English' }];
    ss.speak = u => { window.__spoken = { text: u.text, voice: u.voice && u.voice.name }; }; ss.cancel = () => {};
    window.SpeechSynthesisUtterance = function(t){ this.text = t; };
    askQA('Revenue last month'); await new Promise(r => setTimeout(r, 1300));
    const btn = [...document.querySelectorAll('#qaPanel [data-ab-speak]')].pop(), label = btn ? btn.textContent : '';
    btn.click(); const spoken = window.__spoken, stopLabel = ([...document.querySelectorAll('#qaPanel [data-ab-speak]')].pop() || {}).textContent;
    [...document.querySelectorAll('#qaPanel [data-ab-speak]')].pop().click(); const after = ([...document.querySelectorAll('#qaPanel [data-ab-speak]')].pop() || {}).textContent;
    askQA('கடந்த மாத விற்பனை எவ்வளவு'); await new Promise(r => setTimeout(r, 1300));
    const card = [...document.querySelectorAll('#qaPanel .ab-card')].pop(), taBtn = card.querySelector('[data-ab-speak]');
    window.__spoken = null; taBtn.click(); await new Promise(r => setTimeout(r, 100));
    return { label, spoken, stopLabel, after, taLabel: taBtn.textContent, taLang: card.getAttribute('lang'), taToast: window.__toast, taSpoken: window.__spoken };
  });
  if(!sp.none){
    ok(sp.label === '🔊 Listen' && sp.spoken && sp.spoken.voice === 'Local English' && /Revenue/.test(sp.spoken.text), `🔊 Listen reads the answer with an on-device voice (${sp.spoken && sp.spoken.voice})`);
    ok(sp.stopLabel === '⏹ Stop' && sp.after === '🔊 Listen', 'Tap again to stop');
    ok(sp.taLang === 'ta' && sp.taLabel === '🔊 கேளுங்கள்' && sp.taToast === 'No voice for this language is installed on this device' && !sp.taSpoken, 'Tamil answer: a cloud-only Tamil voice is not used → clear message');
  }
  const hi = await page.evaluate(async () => { askQA('पिछले महीने की बिक्री कितनी थी'); await new Promise(r => setTimeout(r, 1300)); const c = [...document.querySelectorAll('#qaPanel .ab-card')].pop(); rbLang = 'hi'; const g = abAnswer('Profit last month', null); rbLang = 'en'; return { lang: c.getAttribute('lang'), noTr: c.hasAttribute('data-no-tr'), text: c.textContent, g: g.loc && g.loc.lang }; });
  ok(hi.lang === 'hi' && hi.noTr && /बिक्री/.test(hi.text) && /पिछले महीने/.test(hi.text) && /विवरण \(अंग्रेज़ी में\)/.test(hi.text), 'Hindi card: Hindi headline, period and “details in English”');
  ok(hi.g === 'hi', 'App set to Hindi → answers in Hindi');
  ok(await page.evaluate(() => /no data leaves your browser/.test(document.querySelector('#qaPanel .ab-foot').textContent)), 'Footer still says no data leaves your browser');
  ok(await page.evaluate(() => /Plan/.test(abAnswer('What can you do?', null).text) && /teach me shortcuts/.test(abAnswer('What can you do?', null).text)), '“What can you do?” lists the new skills');
  ok(await page.evaluate(() => /teach me/.test(abAnswer('blorf wizzle', null).text)), 'Unknown answer suggests teaching a word');

  ok(clean(errors).length === 0, 'No page errors ' + clean(errors).slice(0, 3).join(' | '));
  const total = INDIA.length + UAE.length + US.length;
  await browser.close();
  console.log(`\nQuestion bank: ${total} questions\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
