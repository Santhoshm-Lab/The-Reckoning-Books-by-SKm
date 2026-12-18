// Ask Your Books, round 3: new skills, tap-to-change chips, pins on the Dashboard, smart suggestions,
// the conversation as one PDF, Hinglish, answers in Arabic and Russian, and optional voice questions.
//  · a January–December year reads "FY 2026" (UAE, USA), an April–March year still reads "FY 2026-27" (India)
//  · "Who is my biggest supplier?" never shows a share above 100%
//  · budgets, cost centres / branches, payroll and headcount, customers buying less / gone quiet,
//    profit by item, what should I reorder, what's due this week, YTD / MTD / H1 / H2 / last 90 days / since April
// "Today" is pinned to 18 Dec 2026; the India demo books end on 30 Sep 2026, the others on 30 Nov 2026.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const TODAY = '2026-12-18';
const share = t => Math.max(0, ...[...(t.matchAll(/\(([\d.]+)% of the total\)/g))].map(m => Number(m[1])));

const INDIA = [
  ['What is my revenue this year?', a => /FY 2026-27 to date/.test(a.period), 'India keeps “FY 2026-27”'],
  ['expenses in Q1', a => /Q1 FY 2026-27/.test(a.period), 'India quarter label'],
  ['Am I over budget on salaries?', a => a.intent === 'budget' && /Salaries/.test(a.title) && a.tone === 'neg' && /over budget by/.test(a.text), 'budget: one head, over'],
  ['Which heads are over budget?', a => a.intent === 'budget' && a.value === '1 over' && /Salaries/.test(a.text) && a.rows >= 4, 'budget: which heads are over'],
  ['Am I over budget on marketing?', a => a.intent === 'budget' && /couldn’t find a budget for “marketing”/.test(a.text), 'budget: no budget for that head'],
  ['What did I pay in salaries last month?', a => a.intent === 'payroll' && /No payroll was run for last month/.test(a.text) && /September 2026/.test(a.period), 'payroll: last month not run → latest run'],
  ['How many employees are on payroll?', a => a.intent === 'payroll' && /^\d+$/.test(a.value) && /active employee/.test(a.text), 'payroll: headcount'],
  ['Profit of the Chennai branch', a => a.intent === 'costcentre' && /Chennai/.test(a.title) && /tagged to a cost centre/.test(a.text), 'cost centre named, nothing tagged yet'],
  ['Which item earns the most profit?', a => a.intent === 'itemprofit' && a.rows > 0 && !/100\.0% margin/.test(a.text), 'item profit uses a cost (opening rate when no average cost)'],
  ['What should I reorder?', a => a.intent === 'lowstock', 'reorder → low stock'],
  ['Profit in H1', a => a.metric === 'profit' && a.period === 'H1 FY 2026-27' && /previous half-year/.test(a.cmp), 'H1'],
  ['Revenue for H2 last year', a => a.metric === 'revenue' && a.period === 'H2 FY 2025-26', 'H2 last year'],
  ['Sales YTD', a => a.metric === 'revenue' && /FY 2026-27 to date/.test(a.period), 'YTD'],
  ['Expenses MTD', a => a.metric === 'expense' && /this month/.test(a.period), 'MTD'],
  ['Expenses last 90 days', a => a.metric === 'expense' && a.period === 'last 90 days', 'last 90 days'],
  ['Sales since April', a => a.metric === 'revenue' && a.period === 'since April 2026', 'since April'],
  ['Revenue this calendar year', a => a.metric === 'revenue' && /calendar year 2026 to date/.test(a.period), 'this calendar year'],
  ['Salaries last month', a => a.intent === 'ledgerflow' && /Salaries/.test(a.understood), 'a named ledger still answers as that ledger'],
  ['What is payroll?', a => a.kind === 'kb', 'help question stays help'],
  ['is mahine ki sales', a => a.metric === 'revenue' && /this month/.test(a.period), 'Hinglish: is mahine ki sales'],
  ['pichle mahine ka kharcha kitna hai', a => a.metric === 'expense' && /last month/.test(a.period), 'Hinglish: pichle mahine ka kharcha'],
  ['business kaisa chal raha hai', a => a.intent === 'summary', 'Hinglish: business kaisa chal raha hai'],
  ['aaj ki sales', a => a.metric === 'revenue' && a.period === 'today', 'Hinglish: aaj ki sales'],
];
const UAE = [
  ['What is my revenue this year?', a => a.metric === 'revenue' && /^FY 2026 to date/.test(a.period), 'UAE: “FY 2026”, not “FY 2026-27”'],
  ['revenue last year', a => a.period === 'FY 2025', 'UAE: last year is “FY 2025”'],
  ['expenses in Q3', a => a.period === 'Q3 FY 2026', 'UAE: quarter label'],
  ['Profit in H1', a => a.period === 'H1 FY 2026', 'UAE: H1 is Jan–Jun'],
  ['Who is my biggest supplier?', a => a.intent === 'top' && share(a.text) > 0 && share(a.text) <= 100 && !/Together these \d+ make up 1\d\d\.\d%/.test(a.text.replace('100.0%', '')), 'supplier share is never above 100%'],
  ['Top customers this year', a => a.intent === 'top' && share(a.text) <= 100, 'customer share ≤ 100%'],
  ['Am I over budget on marketing?', a => a.intent === 'budget' && /Marketing/.test(a.title) && /Within budget/.test(a.text), 'budget: marketing within budget'],
  ['Am I over budget on salaries?', a => a.intent === 'budget' && /Employee Salary/.test(a.title), 'budget: “salaries” finds “Employee Salary”'],
  ['Which heads are over budget?', a => a.intent === 'budget' && a.value === '1 over' && /Office & Warehouse Rent/.test(a.text) && a.rows === 5, 'budget: overview'],
  ['What did I pay in salaries last month?', a => a.intent === 'payroll' && /November 2026/.test(a.period) && /net pay was/.test(a.text) && /Employer contributions/.test(a.text), 'payroll: last month'],
  ['Salaries by month this year', a => a.intent === 'payroll' && /FY 2026 to date/.test(a.period) && a.chart, 'payroll by month'],
  ['>and last year?', a => a.intent === 'payroll' && a.period === 'FY 2025', 'payroll follow-up: last year'],
  ['How many employees are on payroll?', a => a.intent === 'payroll' && Number(a.value) > 0, 'headcount'],
  ['Which customers bought less this year than last?', a => a.intent === 'custtrend' && Number(a.value) > 0 && /bought less/.test(a.text) && a.rows > 0, 'customers buying less'],
  ['Who hasn’t bought in 90 days?', a => a.intent === 'custtrend' && /90 days/.test(a.title), 'customers gone quiet (90 days)'],
  ['Which customers have not bought anything in 30 days?', a => a.intent === 'custtrend' && /30 days/.test(a.title), 'customers gone quiet (30 days)'],
  ['Which item earns the most profit?', a => a.intent === 'itemprofit' && /margin/.test(a.text) && a.rows > 0, 'item profit'],
  ['Least profitable products', a => a.intent === 'itemprofit' && /Least profitable/.test(a.text), 'least profitable items'],
  ["What's due this week?", a => a.intent === 'due' && a.title === 'Due this week' && /overdue/.test(a.text), 'what’s due this week (plus overdue)'],
  ['What is due next week?', a => a.intent === 'due' && a.title === 'Due next week', 'what’s due next week'],
  ['Any deadlines in the next 30 days?', a => a.intent === 'due' && /next 30 days/.test(a.title) && a.rows > 0, 'deadlines in the next 30 days'],
  ['What bills are due this week?', a => a.intent === 'payables', 'bills due still means supplier bills'],
  ['Which cost centre spends the most?', a => a.intent === 'costcentre', 'cost centre ranking (before tagging)'],
  ['kisne paise diye', a => a.intent === 'payers' && /Who paid you/.test(a.title), 'Hinglish: kisne paise diye'],
  ['kitna baaki hai', a => a.intent === 'receivables', 'Hinglish: kitna baaki hai'],
  ['maine kisko paise diye pichle mahine', a => a.intent === 'payers' && /Who you paid/.test(a.title) && /last month/.test(a.period), 'Hinglish: maine kisko paise diye'],
  ['kaun paise dena hai', a => a.intent === 'receivables', 'Hinglish: kaun paise dena hai'],
];
const US = [
  ['revenue last year', a => a.period === 'FY 2025', 'US: last year is “FY 2025”'],
  ['Who is my biggest supplier?', a => a.intent === 'top' && share(a.text) <= 100, 'US supplier share ≤ 100%'],
  ['What did I pay in salaries last month?', a => a.intent === 'payroll' && /\$/.test(a.value), 'US payroll in dollars'],
];

async function ask(page, cases){
  return page.evaluate(QS => { let ctx = null; return QS.map(q0 => {
    const fu = q0.startsWith('>'), q = fu ? q0.slice(1) : q0; if (!fu) ctx = null;
    const S = abResolve(q, ctx), a = abAnswer(q, ctx); ctx = a.ctx || ctx;
    return { q: q0, intent: (a.ctx && a.ctx.intent) || S.intent, metric: (a.ctx && a.ctx.metric) || S.metric, period: (a.period || S.period || {}).label || '', cmp: (S.cmp || (a.period || S.period) && abCmpFor(a.period || S.period) || {}).label || '',
      kind: a.kind || '', title: a.title || '', value: a.value || '', tone: a.tone || '', text: a.text || '', understood: a.understood || '', chart: !!a.chart, rows: a.table ? a.table.rows.length : 0 };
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
const lastCard = page => page.evaluate(() => { const c = [...document.querySelectorAll('#qaPanel .ab-card')].pop(); return c ? { text: c.textContent, dir: c.getAttribute('dir') || '', lang: c.getAttribute('lang') || '', html: c.innerHTML } : null; });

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

  // ---------- cost centres once vouchers are tagged (an edit, so the number of vouchers does not change) ----------
  const cc = await page.evaluate(() => {
    const ccs = state.costCenters; let i = 0;
    state.vouchers.forEach(v => { if(v.date >= '2026-01-01'){ v.costCenterId = ccs[i % 2].id; i++; } });
    const one = abAnswer('Which cost centre spends the most?', null), two = abAnswer('Profit of the Dubai branch', null), three = abAnswer('Which branch is most profitable?', null);
    return { ccs: ccs.map(c => c.name), one: { t: one.title, v: one.value, x: one.text, rows: one.table ? one.table.rows.length : 0 }, two: { t: two.title, v: two.value, x: two.text }, three: { t: three.title, x: three.text } };
  });
  ok(cc.one.t === 'Cost centres by expenses' && cc.ccs.slice(0, 2).includes(cc.one.v) && cc.one.rows === 2, `cost centre that spends the most, after tagging (${cc.one.t} · ${cc.one.v})`);
  ok(/Dubai/.test(cc.two.t) && /made a (profit|loss) of/.test(cc.two.x) && /income/.test(cc.two.x), `profit of one branch (${cc.two.t}: ${cc.two.x.slice(0, 90)})`);
  ok(cc.three.t === 'Cost centres by profit', 'most profitable branch ranks by profit');

  // ---------- Arabic and Russian answers ----------
  const loc = await page.evaluate(() => {
    const a = abAnswer('المبيعات الشهر الماضي', null), r = abAnswer('прибыль в этом году', null), e = abAnswer('Profit last month', null);
    rbLang = 'ar'; const g = abAnswer('Profit last month', null); rbLang = 'en';
    return { a: a.loc, r: r.loc, e: !!e.loc, g: g.loc && g.loc.lang };
  });
  ok(loc.a && loc.a.lang === 'ar' && loc.a.dir === 'rtl' && loc.a.title === 'الإيرادات' && /نوفمبر 2026/.test(loc.a.text) && /الشهر الماضي/.test(loc.a.understood), 'Arabic question → Arabic headline, period and labels');
  ok(loc.a && loc.a.acts.some(x => /عرض القيود/.test(x)) && loc.a.how === 'كيف توصلت إلى هذا', 'Arabic buttons and “How I worked this out”');
  ok(loc.r && loc.r.lang === 'ru' && loc.r.title === 'Прибыль' && /ФГ 2026 по сегодня/.test(loc.r.text) && loc.r.facts.some(f => f.k === 'Чистая маржа'), 'Russian question → Russian headline and fact labels');
  ok(!loc.e, 'English question in an English app stays English');
  ok(loc.g === 'ar', 'App set to Arabic → the answer comes in Arabic');

  // ---------- the panel ----------
  await page.evaluate(() => { qaOpen = true; qaMessages = []; qaCtx = null; render(); window.__printed = ''; printHTMLDocument = html => { window.__printed = html; }; });
  const welcome = await page.evaluate(() => document.getElementById('qaPanel').textContent);
  ok(/Suggested for you/.test(welcome) && /invoices? (is|are) overdue — ask who owes you/.test(welcome), 'Welcome shows smart suggestions from the books (overdue invoices)');
  ok(/no data leaves your browser/.test(welcome), 'Footer still says no data leaves your browser');
  await page.evaluate(() => { const b = [...document.querySelectorAll('#qaPanel .ab-schip')].find(x => /overdue/.test(x.textContent)); b.click(); });
  await page.waitForTimeout(1300);
  ok(/Overdue|owe/i.test((await lastCard(page)).text), 'Tapping a smart suggestion asks it');

  await page.evaluate(() => { qaMessages = []; qaCtx = null; render(); askQA('Revenue this year'); }); await page.waitForTimeout(1300);
  let card = await lastCard(page);
  ok(/Change:/.test(card.text) && /Last month/.test(card.text) && /Profit/.test(card.html) && !/data-ab-ask="and this year\?"/.test(card.html), 'Answer shows tap-to-change chips (period and figure, not the current one)');
  await page.evaluate(() => [...document.querySelectorAll('#qaPanel .ab-tchip')].find(x => x.textContent === 'Last month').click()); await page.waitForTimeout(1300);
  let st = await page.evaluate(() => ({ ctx: qaCtx, user: [...document.querySelectorAll('#qaPanel .ab-u')].pop().textContent }));
  ok(st.ctx.metric === 'revenue' && /last month/.test(st.ctx.period.label) && /and last month\?/.test(st.user), 'Tapping “Last month” re-asks for last month');
  await page.evaluate(() => [...document.querySelectorAll('#qaPanel .ab-tchip')].find(x => x.textContent === 'Profit').click()); await page.waitForTimeout(1300);
  st = await page.evaluate(() => ({ ctx: qaCtx }));
  ok(st.ctx.metric === 'profit' && /last month/.test(st.ctx.period.label), 'Tapping “Profit” switches the figure and keeps the period');

  // pin to the Dashboard
  await page.evaluate(() => { localStorage.removeItem(abPinKey()); qaMessages = []; qaCtx = null; render(); askQA('Who owes me the most?'); }); await page.waitForTimeout(1300);
  ok(await page.evaluate(() => !!document.querySelector('#qaPanel .ab-card [data-ab-pin]')), 'Answer offers “📌 Pin to Dashboard”');
  await page.evaluate(() => document.querySelector('#qaPanel .ab-card [data-ab-pin]').click()); await page.waitForTimeout(300);
  const pins = await page.evaluate(() => abPinsLoad());
  ok(pins.length === 1 && pins[0].q === 'Who owes me the most?', 'Pin is kept (on this device)');
  ok(await page.evaluate(() => /Pinned/.test(document.querySelector('#qaPanel .ab-card [data-ab-pin]').textContent)), 'Pin button shows “Pinned”');
  await page.evaluate(() => { qaOpen = false; goToTab('dashboard'); render(); }); await page.waitForTimeout(500);
  const dash = await page.evaluate(() => { const s = document.querySelector('.ab-pins-sec'); return s ? s.textContent : ''; });
  ok(/Pinned from Ask Your Books/.test(dash) && /Who owes me the most\?/.test(dash) && /Customers owe you/.test(dash), 'Dashboard shows the pinned answer, worked out live');
  // a voucher edit shows up in the pinned card (live, not a snapshot)
  const live = await page.evaluate(() => { const val = () => (abPinsHtml().match(/ab-pin-v[^>]*>([^<]+)</) || [])[1]; const before = val(); const c = state.ledgers.find(l => l.partyType === 'customer'); state.vouchers.push({ id: 'v_pin_test', date: '2026-12-10', type: 'Sales', entries: [{ ledgerId: c.id, dr: 1000000, cr: 0 }, { ledgerId: state.ledgers.find(l => bucketOf(l) === 'sales').id, dr: 0, cr: 1000000 }] }); const after = val(); state.vouchers = state.vouchers.filter(v => v.id !== 'v_pin_test'); return { before, after }; });
  ok(live.before !== live.after, `Pinned card is live (${live.before} → ${live.after})`);
  await page.evaluate(() => document.querySelector('[data-ab-pin-open="0"]').click()); await page.waitForTimeout(1400);
  st = await page.evaluate(() => ({ open: qaOpen, user: ([...document.querySelectorAll('#qaPanel .ab-u')].pop() || {}).textContent || '' }));
  ok(st.open && /Who owes me the most\?/.test(st.user), '“Open in Ask Your Books” opens the panel and asks it');
  await page.evaluate(() => { qaOpen = false; render(); document.querySelector('[data-ab-pin-del="0"]').click(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => abPinsLoad().length === 0 && !document.querySelector('.ab-pins-sec')), 'Unpin removes it from the Dashboard');

  // the whole conversation as one PDF
  await page.evaluate(() => { qaOpen = true; qaMessages = []; qaCtx = null; render(); askQA('Profit last month'); }); await page.waitForTimeout(1300);
  await page.evaluate(() => askQA('and expenses?')); await page.waitForTimeout(1300);
  ok(await page.evaluate(() => !!document.querySelector('#qaPanel [data-ab-pdfall]')), 'Header offers “Save this conversation as a PDF”');
  await page.evaluate(() => { window.__printed = ''; document.querySelector('#qaPanel [data-ab-pdfall]').click(); });
  const conv = await page.evaluate(() => window.__printed);
  ok(/Profit last month/.test(conv) && /and expenses\?/.test(conv) && /2 questions/.test(conv) && /Prepared with The Reckoning Books/.test(conv), 'Conversation PDF has every question, its answer and the footer');

  // an Arabic answer on screen
  await page.evaluate(() => askQA('المصروفات هذا العام')); await page.waitForTimeout(1300);
  card = await lastCard(page);
  ok(card.dir === 'rtl' && card.lang === 'ar' && /المصروفات/.test(card.text) && /التفاصيل \(بالإنجليزية\)/.test(card.text), 'Arabic answer card is right-to-left with English details below');

  // voice: optional, explained first, and the question is asked when speech ends
  const hasMic = await page.evaluate(() => !!document.getElementById('qaMicBtn'));
  ok(hasMic, 'Microphone button is shown where the browser supports speech');
  if (hasMic) {
    await page.evaluate(() => { localStorage.removeItem('rb_ask_voice_ok'); document.getElementById('qaMicBtn').click(); });
    const ask1 = await page.evaluate(() => (document.querySelector('#qaPanel .ab-voiceask') || {}).textContent || '');
    ok(/optional/.test(ask1) && /Google/.test(ask1) && /never leave this device/.test(ask1), 'First tap explains that speech goes to the browser’s speech service');
    await page.evaluate(() => document.querySelector('[data-ab-voice-no]').click());
    ok(await page.evaluate(() => !document.querySelector('#qaPanel .ab-voiceask') && localStorage.getItem('rb_ask_voice_ok') !== '1'), '“Not now” closes it and remembers nothing');
    await page.evaluate(() => {
      window.webkitSpeechRecognition = window.SpeechRecognition = class { start(){ setTimeout(() => { this.onresult && this.onresult({ results: [Object.assign([{ transcript: 'sales last month' }], { isFinal: true })] }); this.onend && this.onend(); }, 50); } stop(){} };
      document.getElementById('qaMicBtn').click();
    });
    await page.evaluate(() => document.querySelector('[data-ab-voice-yes]').click());
    await page.waitForTimeout(1500);
    st = await page.evaluate(() => ({ user: [...document.querySelectorAll('#qaPanel .ab-u')].pop().textContent, ok: localStorage.getItem('rb_ask_voice_ok'), foot: document.querySelector('#qaPanel .ab-foot').textContent }));
    ok(/sales last month/.test(st.user) && st.ok === '1', 'Spoken question is asked');
    ok(/no data leaves your browser · voice uses your browser’s speech service/.test(st.foot), 'Footer says voice uses the browser’s speech service once voice is on');
  }

  ok(clean(errors).length === 0, 'No page errors ' + clean(errors).slice(0, 3).join(' | '));
  const total = INDIA.length + UAE.length + US.length;
  await browser.close();
  console.log(`\nQuestion bank: ${total} questions\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
