// h114 — reminders when the app is closed: the calendar file, the window, and the background check of the service worker.
const { open, press } = require('./harness'); const fs = require('fs'), path = require('path'), vm = require('vm');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out114'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || process.argv[2] || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } };
const unfold = t => t.replace(/\r\n /g, '');
const events = t => unfold(t).split('BEGIN:VEVENT').slice(1).map(b => ({ uid:/UID:(.*)/.exec(b)[1].trim(), start:/DTSTART:(.*)/.exec(b)[1].trim(), sum:/SUMMARY:(.*)/.exec(b)[1].trim(), alarm:/BEGIN:VALARM[\s\S]*TRIGGER:PT0M/.test(b) }));
async function app(){
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 }, secure:true });
  await page.clock.setFixedTime(new Date('2026-12-23T09:00:00Z'));
  await page.evaluate(async () => {
    __fsStore.users = { a1:{ id:'a1', name:'Asha', username:'asha', role:'admin', plan:'paid', planExpiry:'2099-01-01' } }; currentUser = { ...__fsStore.users.a1, isAdmin:true }; try{ localStorage.setItem('reckoningBooksBySKm:tourDone', '1'); }catch(e){}
    await ensureSkDemoCompany(); await loadFeatureFlags(); await loadCompanies();
    const L = [{ id:'b', name:'Bank', group:'bank', opening:0 }, { id:'s', name:'Sales', group:'sales', opening:0 }], base = { ownerId:'a1', fyStart:'2026-04-01', booksFrom:'2026-04-01', ledgers:L, items:[] }, V = d => ({ id:'v' + d, date:d, type:'Receipt', narration:'x', entries:[{ ledgerId:'b', dr:100, cr:0 }, { ledgerId:'s', dr:0, cr:100 }] });
    const put = (id, o) => { __fsStore.companies[id] = JSON.parse(JSON.stringify({ ...base, id, ...o })); };
    put('co_in', { name:'Demo Trading Co.', country:'India', constitution:'Private Limited Company', gstin:'33ABCDE1234F1Z5', vouchers:[V('2026-10-10'), V('2026-12-10')], taxDeductions:[{ id:'t1', kind:'TDS', date:'2026-12-05', taxAmount:500 }],
      employees:[{ id:'e', name:'Ravi' }], salaryVouchers:[{ id:'sv', employeeId:'e', month:'2026-11', pf:1800, esi:100, tds:0, voided:false }] });
    put('c_ae', { name:'Client c_ae', country:'United Arab Emirates', trn:'100000000000003', fyStart:'2026-01-01', booksFrom:'2026-01-01', vouchers:[V('2026-12-10')] });
    put('co_none', { name:'Plain Shop', country:'India', vouchers:[] });
    for(const [d, n] of [['co_kedemo', 'c_ke'], ['co_ghdemo', 'c_gh'], ['co_sademo', 'c_sa'], ['co_rudemo', 'c_ru'], ['co_ngdemo', 'c_ng'], ['co_usdemo', 'c_us'], ['co_ukdemo', 'c_uk']]){ const x = companies.find(c => c.id===d); if(!x) continue; const s = JSON.parse(JSON.stringify(x)); delete s.sharedDemo; s.id = n; s.name = 'Client ' + n; s.ownerId = 'a1'; __fsStore.companies[n] = s; }
    await loadCompanies(); window.__in = async id => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id===id)))); tourStep = -1; modal = null; };
  });
  // 1. India: a year of dates
  let r = await page.evaluate(async () => { await __in('co_in'); const D = remDues(); window.__d = D; return D.map(o => [o.d, o.c, o.t]); });
  const has = (d, re) => r.some(x => x[0]===d && re.test(x[2]));
  ok(has('2027-01-11', /GSTR-1 .*Dec/) && has('2027-01-20', /GSTR-3B .*Dec/) && has('2027-08-20', /GSTR-3B .*Jul/), 'India: GST dates for the coming months', r.filter(x => x[1]==='GST').slice(0, 6));
  ok(has('2027-01-15', /^PF .*December 2026/) && has('2027-06-15', /^PF .*May 2027/) && has('2027-01-15', /^ESI/), 'India: PF and ESI dates', r.filter(x => x[1]==='Payroll').slice(0, 4));
  ok(has('2027-01-07', /TDS payment.*December 2026/) && has('2027-04-30', /TDS payment.*March 2027/) && has('2027-05-31', /TDS return.*quarter to March 2027/) && has('2027-03-15', /Advance tax/) && has('2027-06-15', /Advance tax/), 'India: TDS with the March exception, quarterly returns, advance tax', r.filter(x => /TDS|Income/.test(x[1])).slice(0, 12));
  ok(r.every(x => x[0] >= '2026-12-23' && x[0] <= '2027-12-24') && new Set(r.map(x => x.join())).size===r.length, 'only the coming year, nothing twice', r.length);
  // 2. the ordinary lists are unchanged by looking ahead
  r = await page.evaluate(() => [gstccReturns().some(o => o.due > '2027-01-31'), cosObligations().filter(o => /^PF/.test(o.title)).length]); ok(!r[0] && r[1]===1, 'the Compliance OS list itself does not grow', r);
  // 3. the calendar file
  const ics = await page.evaluate(() => remIcs(remPicked(), remSet())), ev = events(ics);
  ok(ics.split('\r\n').every(l => Buffer.byteLength(l) <= 75) && ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n') && (ics.match(/BEGIN:VEVENT/g) || []).length===(ics.match(/END:VEVENT/g) || []).length, 'calendar file: right line length and structure');
  ok(ev.length > 30 && ev.every(e => e.alarm && /^\d{8}T090000$/.test(e.start)) && new Set(ev.map(e => e.uid)).size===ev.length, 'every entry has an alert at 09:00 and its own id', ev.slice(0, 2));
  const j = ev.filter(e => e.start.startsWith('20270120') || e.start.startsWith('20270117')); ok(j.some(e => /^Due today: GSTR-3B/.test(e.sum)) && j.some(e => /^Due in 3 days: GSTR-3B/.test(e.sum)), 'GSTR-3B: three days before and on the day', j);
  ok(ev.some(e => e.start.startsWith('20270115') && /Due today: \d filings: .*PF/.test(e.sum)), 'filings due the same day come as one alert');
  const again = events(await page.evaluate(() => remIcs(remPicked(), remSet()))); ok(again.map(e => e.uid).join()===ev.map(e => e.uid).join(), 'a second file has the same ids, so dates are updated and not repeated');
  // 4. marking one done takes it out
  r = await page.evaluate(async () => { const S = cosS(), k = remDues().find(o => /GSTR-3B .*Dec/.test(o.t)).k; S.done[k] = '2026-12-23'; await cosSave(); return remDues().some(o => /GSTR-3B .*Dec/.test(o.t) && o.d==='2027-01-20'); }); ok(!r, 'a filing marked done is not in the file');
  // 5. the window, from Compliance OS and from the Calendar
  await page.evaluate(() => { view = 'cos'; cosUi.tab = 'cc'; render(); }); await press(page, '.rem-strip [data-rem-open]'); await page.waitForSelector('.rem-card'); await page.screenshot({ path:OUT + '/window.png' });
  const n1 = await page.evaluate(() => +/Add (\d+)/.exec(document.querySelector('[data-rem-get]').textContent)[1]); await page.uncheck('[data-rem-cat="GST"]'); const n2 = await page.evaluate(() => +/Add (\d+)/.exec(document.querySelector('[data-rem-get]').textContent)[1]);
  await page.check('[data-rem-day="7"]'); await page.fill('[data-rem-time]', '18:30'); await page.evaluate(() => document.querySelector('[data-rem-time]').dispatchEvent(new Event('change', { bubbles:true })));
  const [dl] = await Promise.all([page.waitForEvent('download'), press(page, '[data-rem-get]')]); const file = events(fs.readFileSync(await dl.path(), 'utf8'));
  ok(n2 < n1 && n2 > 0 && !file.some(e => /GSTR/.test(e.sum)) && file.every(e => /T183000$/.test(e.start)) && file.some(e => /^Due in 7 days/.test(e.sum)) && /\.ics$/.test(dl.suggestedFilename()), 'choices for area, days and time are followed in the file', [n1, n2, file.slice(0, 2)]);
  await press(page, '#modalClose'); await page.evaluate(() => { view = 'calendar'; render(); }); await press(page, '.cal-toolbar-utility [data-rem-open]'); ok(await page.$('.rem-card') !== null, 'opens from the Calendar too');
  await page.evaluate(() => { modal = null; render(); });
  // 6. a company with nothing registered, and every other country
  r = await page.evaluate(async () => { await __in('co_none'); modal = 'notificationsSettings'; render(); const t = document.querySelector('.rem-card').innerText; modal = null; const o = {}; for(const id of ['c_ae', 'c_ke', 'c_gh', 'c_sa', 'c_ru', 'c_ng', 'c_us', 'c_uk']){ if(!companies.some(c => c.id===id)){ o[id] = 'missing'; continue; } await __in(id); const D = remDues(); o[id] = [D.length, D.length && D[D.length - 1].d, D.slice(0, 2).map(x => x.t)]; modal = 'notificationsSettings'; render(); if(/undefined|NaN|\[object/.test(document.querySelector('.rem-card').innerText)) o[id].push('BAD'); modal = null; } return { t, o }; });
  ok(/Reminders/.test(r.t) && !/undefined|NaN/.test(r.t), 'a company with few dates: the window still reads well');
  ok(Object.values(r.o).every(x => Array.isArray(x) && x[0] > 0 && x.length===3), 'every country has dates to add', r.o);
  // 7. nothing is saved on the device unless alerts are on
  ok(await page.evaluate(async () => (await remCacheRead())===null), 'nothing is stored for the background check while alerts are off');
  const bad = errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e)); ok(!bad.length, 'no page errors', bad.slice(0, 3)); await browser.close();
}
async function worker(){
  // the service worker's own code, with the browser parts it uses replaced
  const src = fs.readFileSync(path.join(__dirname, '..', 'service-worker.js'), 'utf8'), shown = [], store = {}, on = {};
  const ctx = { console, URL, Response, Date, Set, Object, JSON, Math, fetch:async () => { throw new Error('off'); }, Notification:{ permission:'granted' }, setTimeout };
  ctx.caches = { open:async n => ({ match:async k => store[n + k] && new Response(store[n + k]), put:async (k, r) => { store[n + k] = await r.text(); }, addAll:async () => {}, keys:async () => [] }), keys:async () => ['rb-shell-v1', 'rb-reminders', 'rb-share-target'], delete:async n => { (store.gone = store.gone || []).push(n); }, match:async () => null };
  ctx.self = { addEventListener:(t, f) => { on[t] = f; }, skipWaiting(){}, clients:{ claim(){}, matchAll:async () => [] }, location:{ origin:'https://rb.test' }, registration:{ scope:'https://rb.test/', showNotification:async (t, o) => { shown.push([t, o.body, !!o.silent]); } }, Notification:ctx.Notification };
  vm.createContext(ctx); vm.runInContext(src + '\n;this.checkDue = checkDue;', ctx);
  store['rb-reminders/rb-reminders.json'] = JSON.stringify({ u:'a1', sent:{}, cos:{ c1:{ name:'Demo Trading Co.', days:[3, 0], items:[{ k:'a', t:'GSTR-3B — Dec 2026', d:'2027-01-20' }, { k:'b', t:'PF', d:'2027-01-15' }, { k:'old', t:'Very old', d:'2026-10-01' }] } } });
  const at = s => ctx.checkDue(new Date(s));
  ok(await at('2027-01-10T10:00:00')===0 && !shown.length, 'too early: no alert'); await at('2027-01-12T10:00:00'); ok(shown.length===1 && shown[0][0]==='Due in 3 days: PF' && shown[0][1]==='Demo Trading Co.', 'three days before: one alert', shown);
  await at('2027-01-13T10:00:00'); ok(shown.length===1, 'not repeated the next day'); await at('2027-01-15T10:00:00'); ok(shown.length===2 && shown[1][0]==='Due today: PF', 'on the day: a second alert', shown);
  await at('2027-01-18T23:00:00'); ok(shown.length===3 && /2 filing dates need attention/.test(shown[2][0]) && /Overdue: PF/.test(shown[2][1]) && /Due in 2 days: GSTR-3B/.test(shown[2][1]) && shown[2][2], 'a missed day is caught up, together with a late one, silently at night', shown[2]);
  await at('2027-01-19T10:00:00'); ok(shown.length===3, 'a late filing is told once');
  ok(typeof on.periodicsync==='function', 'the worker listens for the daily wake-up'); let p; on.activate({ waitUntil:x => { p = x; } }); await p; ok((store.gone || []).join()==='rb-shell-v1', 'an app update keeps the saved dates', store.gone);
}
(async () => { await Promise.all([app(), worker()]); console.log(`h114 reminders: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); })().catch(e => { console.error(e); process.exit(1); });
