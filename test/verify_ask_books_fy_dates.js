// Financial-year dates east of UTC, and Ask Your Books reading everyday questions correctly.
// 1. In India / the Gulf, dates built from local parts were formatted with toISOString() (UTC), which moved
//    them back a day: FY 2026-27 became 31 Mar 2026 – 30 Mar 2027, addDays(x, 1) returned x, payroll for
//    March was dated 30 March. Checked in four time zones.
// 2. Ask Your Books: 40+ questions that it used to misread (wrong autocorrect, wrong intent, percentages
//    read as rupees, negative revenue forecasts, Arabic / Russian not understood, what-ifs answered as if
//    they were facts…). "Today" is pinned to 18 Dec 2026; the India demo books end on 30 Sep 2026.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const TODAY = '2026-12-18';

async function boot(tz){
  const r = await open(FILE, { viewport:{ width:1366, height:900 }, ctx:{ timezoneId: tz } });
  await r.page.clock.setFixedTime(new Date(TODAY + 'T10:00:00Z'));
  await r.page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Priya Sharma', username:'priya', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); await loadCompanies();
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_skdemo')))); tourStep = -1; modal = null; });
  return r;
}

(async () => {
  // ---------- 1. dates in four time zones ----------
  for (const tz of ['Asia/Kolkata', 'Asia/Dubai', 'UTC', 'America/New_York']) {
    const { browser, page, errors } = await boot(tz);
    const d = await page.evaluate(() => {
      const fy = fyBoundsForLabel('2026-27'), q1 = abFYQuarter(0, 2026), q3 = abFYQuarter(2, 2026);
      const wk = calWeekRange('2026-12-18'), months = unlockedMonthOptions();
      const payDates = (state.salaryVouchers || []).map(sv => (state.vouchers.find(v => v.id === sv.voucherId) || {}).date).filter(Boolean);
      return { fy, q1, q3, wk, today: abToday(), local: (() => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`; })(),
        add1: addDays('2026-04-01', 1), sub1: addDays('2026-04-01', -1), feb: lastDateOfMonth('2026-02'), mar: lastDateOfMonth('2027-03'),
        next: advanceDate('2026-01-31', 'monthly'), wkly: advanceDate('2026-03-29', 'weekly'),
        monthsOk: months.every((m, i) => i === 0 || m > months[i - 1]) && new Set(months).size === months.length,
        payEnds: payDates.length > 0 && payDates.every(x => x === lastDateOfMonth(x.slice(0, 7))), payN: payDates.length,
        label: fyLabelForDate('2027-03-31') + '|' + fyLabelForDate('2026-04-01') + '|' + fyLabelForDate('2026-03-31') };
    });
    ok(d.fy.start === '2026-04-01' && d.fy.end === '2027-03-31', `${tz}: FY 2026-27 is 1 Apr 2026 – 31 Mar 2027 (got ${d.fy.start} – ${d.fy.end})`);
    ok(d.label === '2026-27|2026-27|2025-26', `${tz}: 31 Mar 2027 and 1 Apr 2026 are in FY 2026-27, 31 Mar 2026 is not (${d.label})`);
    ok(d.q1.from === '2026-04-01' && d.q1.to === '2026-06-30' && d.q3.from === '2026-10-01' && d.q3.to === '2026-12-31', `${tz}: Ask Your Books quarters — Q1 Apr–Jun, Q3 Oct–Dec (${d.q1.from}–${d.q1.to}, ${d.q3.from}–${d.q3.to})`);
    ok(d.add1 === '2026-04-02' && d.sub1 === '2026-03-31', `${tz}: addDays moves exactly one day (${d.add1}, ${d.sub1})`);
    ok(d.feb === '2026-02-28' && d.mar === '2027-03-31', `${tz}: last day of the month (${d.feb}, ${d.mar})`);
    ok(d.next === '2026-02-28' && d.wkly === '2026-04-05', `${tz}: recurring entries advance to the right date (${d.next}, ${d.wkly})`);
    ok(d.wk.start === '2026-12-13' && d.wk.end === '2026-12-19', `${tz}: calendar week Sunday–Saturday (${d.wk.start} – ${d.wk.end})`);
    ok(d.monthsOk, `${tz}: book-close month list has no repeated or backwards months`);
    ok(d.payEnds, `${tz}: payroll vouchers are dated on the last day of their month (${d.payN} checked)`);
    ok(d.today === d.local, `${tz}: Ask Your Books uses the local calendar day as today (${d.today})`);
    ok(clean(errors).length === 0, `${tz}: no page errors ` + clean(errors).slice(0, 3).join(' | '));
    await browser.close();
  }

  // ---------- 2. Ask Your Books, India time ----------
  const { browser, page, errors } = await boot('Asia/Kolkata');
  // [question, check, label]; a question starting with '>' is a follow-up to the one before
  const CASES = [
    ['Which items are low on stock?', a => a.intent === 'lowstock', 'low stock is not "top items by sales"'],
    ['Which customer pays the slowest?', a => a.intent === 'receivables' && !a.fixes.length, '"slowest" is not autocorrected to "lowest"'],
    ['How do I reverse a wrong entry?', a => a.kind === 'kb' && /wrong entry/i.test(a.title) && !a.fixes.length, '"reverse" is not autocorrected to "revenue"; help explains fixing an entry'],
    ['How many days of cash do I have left?', a => a.intent === 'forecast' && a.title === 'Cash runway', 'days of cash = runway, not a voucher count'],
    ['How long will my cash last?', a => a.title === 'Cash runway', 'cash runway'],
    ['Which month had the highest sales?', a => a.intent === 'trend' && /^Highest revenue month/.test(a.title) && /^[A-Z][a-z]+ \d{4}$/.test(a.value), 'best month, not top customers'],
    ['Which month had the lowest profit?', a => /^Lowest profit month/.test(a.title), 'worst month'],
    ['Did any expense grow more than 50% vs last quarter?', a => a.intent === 'explain' && a.metric === 'expense' && a.min == null && /this quarter/.test(a.period), '50% is a percentage, not ₹50; explained head by head, this quarter vs last'],
    ['Explain my balance sheet in simple words', a => a.intent === 'bs', 'balance sheet, not profit'],
    ['Why is my bank balance lower than my profit?', a => a.title === 'Profit vs cash', 'cash vs profit is explained'],
    ['Forecast revenue for the next 3 months', a => a.intent === 'forecast' && !/−/.test(a.value) && /latest entry is dated/.test(a.text), 'revenue forecast never negative; warns the books stop early'],
    ['Compare Q1 and Q2 sales', a => /Q2 FY 2026-27/.test(a.period) && /Q1 FY 2026-27/.test(a.cmp), 'two named quarters compared with each other'],
    ['march and april expenses', a => /April 2026/.test(a.period) && /March 2026/.test(a.cmp), 'two named months compared'],
    ['top 5 expenses this quarter', a => /Q3 FY 2026-27/.test(a.period), 'December is in Q3 of the Indian FY'],
    ['sales last month', a => /no entries after \*\*30 Sep 2026\*\*/.test(a.text), 'empty period after the last entry is explained'],
    ['why did profit drop last month?', a => a.title === 'Profit did not change', 'no change is not "went up +₹0"'],
    ['profit last year', a => /FY 2025-26/.test(a.period), 'profit last year'],
    ['>what about the year before?', a => /FY 2024-25/.test(a.period), 'follow-up "the year before" moves back one year'],
    ['sales last month', a => /November 2026/.test(a.period), 'sales last month'],
    ['>what about the month before?', a => /October 2026/.test(a.period), 'follow-up "the month before" moves back one month'],
    ['Can I afford to hire one more person at 40,000 a month?', a => a.intent === 'notyet' && a.actions.includes('scenarios'), 'what-if: says so honestly, offers What-If Scenarios'],
    ['Should I take a loan of 10 lakh?', a => a.intent === 'notyet', 'advice question is not answered with the balance sheet'],
    ['Profit if I raise prices by 5%', a => a.intent === 'notyet' && !a.fixes.length, 'price what-if'],
    ['What is my break-even revenue?', a => a.intent === 'notyet', 'break-even'],
    ['Draft a reminder to the customer who owes the most', a => a.intent === 'notyet' && a.actions.includes('collectionsPayRun'), 'reminder drafting points to the Collections agent'],
    ['What were my sales on Diwali week?', a => a.intent === 'periodask', 'unknown festival dates: asks for dates instead of answering for the whole year'],
    ['what should i focus on', a => a.intent === 'summary', '"what should I focus on" is still the business summary'],
    ['مبيعات الشهر الماضي', a => a.intent === 'metric' && a.metric === 'revenue' && /November 2026/.test(a.period), 'Arabic: sales last month'],
    ['المصروفات هذا العام', a => a.metric === 'expense' && /FY 2026-27/.test(a.period), 'Arabic: expenses this year'],
    ['Сколько продаж в прошлом месяце?', a => a.metric === 'revenue' && /November 2026/.test(a.period), 'Russian: sales last month'],
    ['прибыль в этом году', a => a.metric === 'profit' && /FY 2026-27/.test(a.period), 'Russian: profit this year'],
    ['кто мне должен', a => a.intent === 'receivables', 'Russian: who owes me'],
    // still answered as before
    ['How is my business doing?', a => a.intent === 'summary', 'summary'],
    ['How much rent did I pay this year?', a => a.intent === 'ledgerflow', 'rent this year'],
    ['What is my GST payable this month?', a => a.intent === 'gst' && !/no entries after/.test(a.text), 'GST position (no empty-period note)'],
    ['Will I run out of cash?', a => a.title === 'Cash outlook', 'cash outlook'],
    ['salse this yr vs lst yr', a => a.metric === 'revenue' && a.fixes.some(f => f[0] === 'salse'), 'typos still corrected'],
    ['what is my working capital', a => a.intent === 'ratio', 'working capital'],
    ['sales over 50000 last year', a => a.intent === 'txns' && a.min === 50000, 'amount filter still works'],
    ['Who paid last week?', a => a.intent !== 'receivables', '"paid last week" is not a slow-payer question'],
    ['What is a balance sheet?', a => a.kind === 'kb', 'glossary'],
  ];
  const res = await page.evaluate(QS => { let ctx = null; return QS.map(q0 => {
    const fu = q0.startsWith('>'), q = fu ? q0.slice(1) : q0; if (!fu) ctx = null;
    const S = abResolve(q, ctx), a = abAnswer(q, ctx); ctx = a.ctx || ctx;
    return { q: q0, intent: S.intent, metric: S.metric, min: S.min, fixes: S.fixes || [], period: (a.period || S.period || {}).label || '', cmp: (S.cmp || {}).label || '',
      kind: a.kind || '', title: a.title || '', value: a.value || '', text: a.text || '', actions: (a.actions || []).map(x => x.arg) };
  }); }, CASES.map(c => c[0]));
  res.forEach((a, i) => { let good = false; try { good = CASES[i][1](a); } catch (e) {} ok(good, `Ask Your Books — ${CASES[i][2]}: “${a.q}” → [${a.intent}] ${a.title} ${a.value} · ${a.period}${a.cmp ? ' vs ' + a.cmp : ''}${a.fixes.length ? ' · fixed ' + JSON.stringify(a.fixes) : ''}`); });

  // the panel renders the new answers without errors
  await page.evaluate(() => { qaOpen = true; qaMessages = []; render(); });
  for (const q of ['How many days of cash do I have left?', 'Can I afford to hire one more person?', 'مبيعات الشهر الماضي']) { await page.evaluate(q => askQA(q), q); await page.waitForTimeout(1200); }
  ok(await page.evaluate(() => document.querySelectorAll('#qaPanel .ab-card').length >= 3 && /Cash runway/.test(document.getElementById('qaPanel').textContent) && /What-If Scenarios/.test(document.getElementById('qaPanel').textContent)), 'Ask Your Books panel shows the runway and what-if answers');
  ok(clean(errors).length === 0, 'No page errors ' + clean(errors).slice(0, 3).join(' | '));
  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
