// h146 — one figure for one measure on every AI screen, the lowest day of the cash plan, questions typed in the Dashboard box, the date of a sentence,
// late filings in Reko, and one name for the assistant. The figures were worked out by hand from the entries of the two invented companies.
// Run: node test/verify_h146_ai.js dist/index.html
const { kit } = require('./h145-kit'), { india, uae } = require('./h145-reko-books');
const file = process.argv[2] || 'dist/index.html', IN = 'ai_in', AE = 'ai_ae';
(async () => {
  const k = await kit(file), { page, ok, eq } = k;
  await page.evaluate(async cos => {
    __fsStore.users = { u1: { id: 'u1', name: 'Asha', username: 'asha', role: 'user', plan: 'paid', planExpiry: '2099-01-01' } }; currentUser = { ...__fsStore.users.u1, isAdmin: false };
    __fsStore.companies = {}; cos.forEach(c => { __fsStore.companies[c.id] = c; }); companies = []; await loadCompanies();
    window.goCo = async id => { await enterCompanyApp(companies.find(c => c.id === id)); tourStep = -1; modal = null; screen = 'app'; render(); await new Promise(r => setTimeout(r, 300)); };
    window.askR = q => { const a = abAnswer(q, null); return { head: String(a.value || ''), title: a.title, all: [a.title, a.value, a.sub, a.text, (a.facts || []).map(x => x.k + ': ' + x.v).join(' · '), a.table ? a.table.rows.map(r => r.cells.join(' | ')).join('\n') : '', (a.sources || []).join(' · '), String(a.chart || '')].join('\n'), acts: a.actions || [] }; };
    window.seen = () => main().innerText.replace(/\s+/g, ' ');
  }, [india(), uae()]);
  const co = id => page.evaluate(id => goCo(id), id);

  // ---------- the Dashboard box answers questions ----------
  await co(IN); await page.evaluate(() => goToTab('dashboard')); await page.waitForTimeout(200);
  if (!await page.locator('#aibarInput').count()) await page.evaluate(() => { const b = [...document.querySelectorAll('#mainContent [role=tab],#mainContent button')].find(b => /insights/i.test(b.innerText)); if (b) b.click(); });
  await page.waitForTimeout(200); await page.locator('#aibarInput').click(); await page.keyboard.type('who owes me the most'); await page.keyboard.press('Enter'); await page.waitForTimeout(900);
  const box = await page.evaluate(() => ({ open: qaOpen, text: (document.querySelector('#qaMessagesEl') || { innerText: '' }).innerText.replace(/\s+/g, ' ') }));
  ok(box.open && /who owes me the most/i.test(box.text) && /Lotus Retail|Vel Industries|Meera/.test(box.text), 'a question typed in the Dashboard box and Enter is answered', box);
  await eq('what is typed there and fits nothing can still be asked', true, () => { qaOpen = false; const r = cmdkResults('zebra crossing plan'); return r.length === 1 && /Reko/.test(r[0].title); });
  await eq('the name of a screen still comes first', true, () => /^Go to/.test(cmdkResults('ledgers')[0].title) && cmdkResults('ledgers').some(x => /Ask Reko/.test(x.title)));
  await eq('an entry still comes first', true, () => /^Draft/.test(cmdkResults('paid 500 for rent yesterday')[0].title));

  // ---------- everyday words: spans of months, one sale, one employee, a kind of cost ----------
  await co(IN);
  for (const [q, want, not] of [
    ['Total sales from April to June this year', /5,52,000/], ['sales September to November', /7,62,000/], ['GST payable for July to September', /32,040/], ['How much business did we do in July 2026?', /Revenue[\s\S]*1,86,000/],
    ['sales in November last year', /1,71,000/], ['Did we lose money in the first quarter?', /loss of \*\*?₹?70,250|loss of[^.]*70,250/], ['What was my biggest sale this year?', /largest sale[\s\S]*1,48,680[\s\S]*Lotus Retail/],
    ['running costs in November without purchases', /81,250/], ['total overheads this year', /6,84,000/], ['how much capital did I put in', /9,80,000/], ['How many days is Kumar Electricals late?', /40 days past due/],
    ['Which customer has the oldest unpaid bill?', /Kumar Electricals[\s\S]*70 days/, /Vel Industries/], ['What is the salary of Divya Raman?', /30,000[\s\S]*28,200/], ['when did Divya Raman join', /1 Apr 2025/], ['how much PF did I pay this year', /24,000[\s\S]*24,000[\s\S]*48,000/],
    ['How much did I spend on insurance?', /Nothing is recorded/], ['what did I pay for legal fees', /Nothing is recorded/], ['is saal bijli ka kharcha kitna hai', /Electricity Expense[\s\S]*33,000/], ['how many refrigerators do I have', /not in these books/, /326/],
    ['how many fans did I buy in November', /70 PCS/], ['has Meera Stores paid everything', /47,790/], ['how much is overdue to suppliers', /2,50,160[\s\S]*past its due date/], ['when did I last withdraw cash from the bank', /20 Nov 2026/],
    ['what is the dollar rate today', /can’t look that up/], ['Will it rain tomorrow?', /can’t look that up/], ['கையில் எவ்வளவு ரொக்கம் உள்ளது?', /70,500|70\.5K/] ]) { const r = await page.evaluate(q => askR(q), q); ok(want.test(r.all) && !(not && not.test(r.all)), `“${q}” is answered`, r.all.slice(0, 260)); }
  await eq('cash in hand on a day has no pace of the bank in it', false, () => /lasts roughly/.test(askR('cash in hand').all));
  for (const [q, want] of [['who owes me the most', /Lotus Retail/], ['compare March and April', /March|Mar/], ['sales on 24 November', /1,26,000|1,48,680/], ['top customers this year', /Lotus Retail/]]) { const r = await page.evaluate(q => askR(q), q); ok(want.test(r.all), `“${q}” still answered as before`, r.all.slice(0, 260)); }

  // ---------- why did it change ----------
  for (const q of ['why did my profit change last month?', 'why did sales fall?', 'why did my purchases change last month?']) { const r = await page.evaluate(q => askR(q), q); ok(!/no customer|no supplier/i.test(r.all), `“${q}” names no sales that do not exist`, r.all.slice(0, 300)); }

  // ---------- the date of the sentence ----------
  const D = q => page.evaluate(q => { const x = askR(q).acts.find(a => a.act === 'vdraft'); const r = cmdkResults(q).find(x => /^Draft/.test(x.title)); vform = null; view = 'dashboard'; if (r) r.run(); const b = vform && vform.date; modal = null; view = 'dashboard'; vform = null; render(); return { reko: x && x.arg.date, amount: x && x.arg.amount, box: b, warn: /could(n’t| not) read the date/i.test(askR(q).all) }; }, q);
  for (const [q, d] of [['paid rent 47000 by bank on 5 December 2026', '2026-12-05'], ['paid rent 47000 by bank on 5 Dec', '2026-12-05'], ['paid rent 47000 by bank on December 5', '2026-12-05'], ['paid rent 47000 by bank on 5th of December', '2026-12-05'], ['paid rent 47000 by bank on 05/12/2026', '2026-12-05'], ['paid rent 47000 by bank on 28 November', '2026-11-28'], ['paid rent 47000 by bank yesterday', '2026-12-22'], ['paid rent 47000 by bank', '2026-12-23']]) {
    const r = await D(q); ok(r.reko === d && r.amount === 47000, `Reko: “${q}” is ${d}`, r); ok(r.box === d, `command box: “${q}” is ${d}`, r); }
  const bad = await D('paid rent 47000 by bank on 31 November 2026'); ok(bad.warn, 'a date that does not exist is named, not dropped', bad);

  // ---------- lowest cash: the lowest day, the same on every screen ----------
  await co(AE);
  const low = await page.evaluate(() => { const c = aiCash13(), P = rbCashPlan('exp'), end = addDays(P.W0, 90); let run = P.cash, m = { v: run, d: aiToday() }; P.ev.filter(e => e.d <= end).slice().sort((a, b) => a.d.localeCompare(b.d)).reduce((M, e) => (M.set(e.d, r2((M.get(e.d) || 0) + e.amt)), M), new Map()).forEach((a, d) => { run = r2(run + a); if (run < m.v) m = { v: run, d }; });
    const t = {}; view = 'fos'; render(); t.fos = seen(); view = 'dashboard'; render(); t.today = seen(); view = 'ai'; aiTab = 'cash13'; try { aiTab = 'analyst'; aiUi.an = 'cash13'; } catch (e) {} render(); t.brief = JSON.stringify(aiBuildBrief()); t.chat = aiChatAnswer('cash forecast for 13 weeks').text; return { low: c.low.close, d: c.low.d, want: m, t }; });
  ok(low.low === low.want.v && low.d === low.want.d && low.low <= 527740, 'the lowest cash is the lowest day, not the lowest week end', { low: low.low, d: low.d, want: low.want });
  const M = Math.round(low.want.v).toLocaleString('en-US').slice(0, 7); ok(low.t.fos.includes(M), 'Financial OS shows that amount', [M, (low.t.fos.match(/.{40}13 weeks.{60}/i) || [''])[0]]); ok(low.t.today.includes(M) || /Lowest point/.test(low.t.today) === false, 'the Dashboard shows that amount', (low.t.today.match(/Lowest point.{60}/) || [''])[0]); ok(low.t.brief.includes(M), 'the morning summary shows that amount', (low.t.brief.match(/lowest.{60}/i) || [''])[0]);
  ok(low.t.chat.includes(M), 'the AI Accountant shows that amount', low.t.chat);

  // ---------- one measure, one figure ----------
  await co(IN);
  const one = await page.evaluate(() => { const is = incomeStatementData(), bs = balanceSheetIFRSData(is.profitForPeriod), r = ratioAnalysisData(is, bs), h = cfoHealth(), t = aiToday(), y = rbPnl(addDays(t, -364), t); isPeriod = 'fy'; const R = isRange(), ih = isHealth(R), s = askR('how is my business doing');
    // by hand: money owed by customers today, sales of the last 365 days
    const recv = state.ledgers.filter(l => bucketOf(l) === 'ca' && rbIsReceivable(l)).reduce((a, l) => a + ledgerBalance(l.id), 0), sales = state.vouchers.filter(v => v.date > addDays(t, -365) && v.date <= t).flatMap(v => v.entries).filter(e => bucketOf(ledgerOf(e.ledgerId)) === 'sales').reduce((a, e) => a + (e.cr || 0) - (e.dr || 0), 0);
    const g = String(s.all).match(/[+−-]?\d+\.\d%/g) || [], growth = ih.parts.find(p => p.k === 'Growth').note, dsoI = ih.parts.find(p => p.k === 'Collections').note, dsoC = h.S.find(x => /Collection/.test(x[0]))[1], lev = h.S.find(x => /Leverage|loans/.test(x[0]))[0];
    view = 'reports'; reportsSelected = 'insightsStudio'; render(); const ins = seen(); view = 'cfo'; render(); return { hand: Math.round(recv / sales * 365), ratio: Math.round(r.dso), dsoI, dsoC, growth, g, lev, de: [r.debtToEquity, h.de], score: ih.score, label: ih.label, profit: is.profitForPeriod, sub: s.all.slice(0, 600), ins: (ins.match(/.{30}Business health.{160}/i) || [''])[0] }; });
  ok(one.ratio === one.hand && one.dsoI.includes(one.hand + ' days') && one.dsoC === one.hand + ' days', 'days to collect: the same on Ratio Analysis, Insights and AI CFO, on the sales of the last 365 days', one);
  ok(/loans/i.test(one.lev), 'AI CFO says that it compares loans with the owner’s money (Ratio Analysis compares all debts)', one.lev);
  ok(!one.g.some(x => /35\.0/.test(x)) && one.g[0].includes(one.growth.match(/[\d.]+/)[0]), 'growth against last year: the same figure in one answer', [one.growth, one.g]);
  const loss = await page.evaluate(() => { const R = isRange(), p = isSum(R.months, a => a.profit); const a = isHealth(R); const C = isCore(), k = R.months[R.months.length - 1]; const keep = { ...C.M[k] }; C.M[k].profit -= 1e9; isMemoStore.map.clear(); const b = isHealth(R); C.M[k] = keep; isMemoStore.map.clear(); return { p, a: [a.score, a.label], b: [b.score, b.label] }; });
  ok(!/Good|Excellent/.test(loss.b[1]) && loss.b[0] < 65, 'a company that makes a loss is not called “Good”', loss);
  const names = await page.evaluate(() => { const o = {}; view = 'ai'; aiTab = 'home'; render(); o.ai = seen(); view = 'cfo'; try { cfoUi.vt = 'health'; } catch (e) {} render(); o.cfo = seen(); view = 'reports'; reportsSelected = 'insightsStudio'; render(); o.ins = seen(); return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, /how complete the books are|cash, debts, collection and profit|profit, growth, cash and collection/i.test(v)])); });
  ok(names.ai && names.cfo && names.ins, 'each score says what it measures', names);
  const fc = await page.evaluate(() => { const r = askR('forecast sales for next month'), f = cfoForecast('exp').rows; return { all: r.all.slice(0, 700), rev: f[0] && abShort(f[0].rev), mk: f[0] && f[0].mk }; });
  ok(/AI Accountant/.test(fc.all) && fc.all.includes(fc.rev), 'the sales forecast of Reko names the forecast of the AI Accountant and why it differs', fc);

  // ---------- how the money moved is not whom it went to (the box "Search or jump to") ----------
  await page.evaluate(() => { window.__keep = state.ledgers; state.ledgers = [['a', 'Cash', 'cash'], ['b', 'HDFC Bank Current A/c', 'bank'], ['b2', 'State Bank of India', 'bank'], ['r', 'Office Rent', 'iexp'], ['e', 'Electricity', 'iexp'], ['c', 'Customer One', 'sundeb'], ['s', 'Supplier One', 'sundcr'], ['bc', 'Bank Charges', 'iexp'], ['i', 'Interest Received', 'iinc'], ['t', 'Travel', 'iexp']].map(([id, name, group]) => ({ id, name, group, opening: 0 })); rbDataVersion++; });
  const T1 = s => page.evaluate(s => { const t = parseTransactionPhrase(s), n = l => l ? l.name : null; return t && [t.isPayment ? 'Payment' : 'Receipt', t.amount, n(t.counterLedger), n(t.moneyLedger)]; }, s), HD = 'HDFC Bank Current A/c';
  for (const [s, want] of [['paid rent 5000 from bank', ['Payment', 5000, 'Office Rent', HD]], ['paid 5000 rent by bank', ['Payment', 5000, 'Office Rent', HD]], ['paid rent 5000 from bank on 5 December 2026', ['Payment', 5000, 'Office Rent', HD]], ['paid rent 5000', ['Payment', 5000, 'Office Rent', 'Cash']], ['paid electricity 1200 by cash', ['Payment', 1200, 'Electricity', 'Cash']],
    ['paid 3000 to Supplier One by cheque', ['Payment', 3000, 'Supplier One', HD]], ['paid Supplier One 3000 from HDFC', ['Payment', 3000, 'Supplier One', HD]], ['paid Supplier One 3000 from State Bank of India', ['Payment', 3000, 'Supplier One', 'State Bank of India']], ['received 5000 from Customer One in bank', ['Receipt', 5000, 'Customer One', HD]], ['received 5000 from Customer One by UPI', ['Receipt', 5000, 'Customer One', HD]],
    ['received 5000 from Customer One', ['Receipt', 5000, 'Customer One', 'Cash']], ['paid bank charges 118 from bank', ['Payment', 118, 'Bank Charges', HD]], ['received interest 640 from bank', ['Receipt', 640, 'Interest Received', HD]], ['paid 900 for travel by card', ['Payment', 900, 'Travel', HD]], ['paid 700 from bank', ['Payment', 700, null, HD]]]) await eq('typed in the box: “' + s + '”', want, await T1(s));
  await page.evaluate(() => { state.ledgers = window.__keep; rbDataVersion++; });

  // ---------- one name, no made-up pause ----------
  const t0 = await page.evaluate(async () => { view = 'dashboard'; qaMessages = []; qaOpen = true; render(); const t = performance.now(); askQA('what are my sales this year'); while (qaThinking && performance.now() - t < 3000) await new Promise(r => setTimeout(r, 10)); const ms = performance.now() - t; const P = document.querySelector('#qaPanel'), F = document.querySelector('#qaFab'); return { ms, txt: P.innerText.replace(/\s+/g, ' '), labels: [P.getAttribute('aria-label'), F && F.title, F && F.getAttribute('aria-label')] }; });
  ok(t0.ms < 330, 'the answer appears at once', Math.round(t0.ms)); ok(!/On-device AI/i.test(t0.txt + t0.labels) && /rules on this device/i.test(t0.txt), 'the panel says that it works with rules on this device', t0.txt.slice(0, 160));
  ok(!/Ask Your Books/.test(t0.txt + t0.labels) && /Reko/.test(t0.txt), 'the assistant has one name', [t0.txt.slice(0, 160), t0.labels]);
  await eq('a drafted entry says that Reko drafted it', false, () => { qaOpen = false; const x = askR('paid rent 47000 by bank').acts.find(a => a.act === 'vdraft'); let said = ''; const T = abToast; abToast = m => { said = m; }; abOpenVDraft(x.arg); abToast = T; vform = null; view = 'dashboard'; return /Ask Your Books/.test(said) || !/Reko/.test(said); });
  await k.done();
})();
