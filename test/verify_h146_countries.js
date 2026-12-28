// h146 — one list of duties for the company screen, Compliance OS, the calendar and Reko in every country; the tax itself (not only the return) is on
// that list; the words of the country instead of Indian ones; and the public page says what the software does and costs.
const FILE = process.env.RB_FILE || process.argv[2]; const { kit } = require('./h145-kit'); const { open } = require('./harness');
const CO = {
  UK: { country: 'United Kingdom', currencySymbol: '£', currencyFormalName: 'GBP', state: 'England', constitution: 'Private Limited Company (Ltd)', giVatOn: true, gbVrn: 'GB123456789', gbUtr: '1234567890' },
  IE: { country: 'Ireland', currencySymbol: '€', currencyFormalName: 'EUR', constitution: 'Private Company Limited by Shares (LTD)', giVatOn: true, ieVat: 'IE1234567T' },
  US: { country: 'United States of America', currencySymbol: '$', currencyFormalName: 'USD', state: 'Texas', usState: 'TX', constitution: 'LLC' },
  KE: { country: 'Kenya', currencySymbol: 'KSh', currencyFormalName: 'KES', constitution: 'Private Limited Company (Ltd)', afVatOn: true, afPin: 'P051234567X' },
  GH: { country: 'Ghana', currencySymbol: 'GH₵', currencyFormalName: 'GHS', constitution: 'Private Company Limited by Shares (Ltd)', afVatOn: true, afPin: 'C0001234567' }, NG: { country: 'Nigeria', currencySymbol: '₦', currencyFormalName: 'NGN', constitution: 'Limited Liability Partnership (LLP)' },
};
const YEAR = { fyStart: '2025-01-01', booksFrom: '2025-01-01' }, APR = { fyStart: '2026-04-01', booksFrom: '2026-04-01' };
(async () => {
  const { page, browser, ok, eq, done } = await kit(FILE);
  await page.evaluate(() => {
    performFullLogout = async () => { }; // the clock jumps in this file, which would sign the user out
    window.qCo = async (co, v = []) => { rbDataVersion++; await fresh({ co: { items: [], ...co, vouchers: v } }); modal = null; };
    window.qAsk = q => { const a = abAnswer(q, null) || {}; return [a.title, a.value, a.sub, a.text, JSON.stringify(a.facts || []), JSON.stringify(a.table || '')].join(' | '); };
    window.qLate = () => cosObligations().filter(o => o.status === 'overdue').map(o => o.title);
    window.qProfit = d => [SELLX(d + '-01-10', 500000), SELLX(d + '-06-10', 500000)]; let n = 0;
    window.SELLX = (date, a) => ({ id: 'p' + (++n), date, type: 'Sales', narration: 'Sale', entries: [{ ledgerId: 'l_cust', dr: a, cr: 0 }, { ledgerId: 'l_sale', dr: 0, cr: a }], createdAt: date + 'T08:00:00Z' });
  });
  // ---------- Indian company law stays in India (RB-100) ----------
  for (const [k, cons] of [['KE', 'Private Limited Company (Ltd)'], ['UK', 'Public Limited Company (PLC)'], ['NG', 'Limited Liability Partnership (LLP)'], ['US', 'Limited Liability Partnership (LLP)']])
    await eq(`${k}: no Indian filing in the Calendar`, [0, 0], async a => { await qCo(a); return [calendarAllDataEvents().filter(e => e.type === 'roc').length, (rocCompanyAttention({ ...currentCompany, secretarial: { entity: 'private', filings: {} } }) || []).length || 0]; }, { ...CO[k], ...APR, constitution: cons });
  await eq('India: a late filing is late in the Calendar and in Compliance OS, or in neither', true, async a => { await qCo(a); const c = calendarAllDataEvents().filter(e => e.type === 'roc' && e.severity === 'overdue').map(e => e.title).sort(), o = cosObligations().filter(o => /^roc\|/.test(o.key) && o.status === 'overdue').map(o => o.title).sort(); return JSON.stringify(c) === JSON.stringify(o) || [c, o]; }, { country: 'India', constitution: 'Private Limited Company', ...APR });
  // ---------- Reko on late filings (RB-101) ----------
  await page.evaluate(async a => qCo(a, [SELLX('2026-01-10', 90000), SELLX('2026-04-10', 90000)]), { ...CO.UK, fyStart: '2026-01-01', booksFrom: '2026-01-01' });
  const late = await page.evaluate(() => qLate()); ok(late.length >= 2, 'a UK company with late returns', late);
  for (const q of ['Which tax returns are overdue?', 'Are any filings late?', 'Any overdue filings?', 'Did I miss a VAT return?']) { const t = await page.evaluate(q => qAsk(q), q); ok(late.slice(0, 3).every(x => t.includes(x)), `Reko: "${q}" names the late filings`, t.slice(0, 300)); }
  await eq('Reko: with nothing late it says so', true, async () => { await qCo({ country: 'India', booksFrom: '2026-12-01', fyStart: '2026-04-01' }); const n = qLate().length, t = qAsk('Are any filings late?'); return n === 0 && /no filing is late|nothing is late/i.test(t) || [n, t]; });
  ok(await page.evaluate(() => /invoice|owe|custom/i.test(qAsk('Which invoices are overdue?'))), 'Reko: overdue invoices are still about invoices');
  // ---------- UK confirmation statement and VAT penalty points (RB-104, RB-123) ----------
  await eq('UK: the review period ends the day before the anniversary', ['2027-06-28', true], async a => { await qCo(a); const c = giCorpObligations().filter(o => /^cs-2027/.test(o.id))[0] || {}; return [c.due, /14 Jun(e)? 2027/.test(c.t)]; }, { ...CO.UK, ...APR, incorporationDate: '2020-06-15' });
  await eq('UK: two late VAT returns are two points, not £400', [true, undefined], async a => { await qCo(a, [SELLX('2026-04-05', 1000)]); return [cosScore().over.filter(o => /VAT return/.test(o.title)).length >= 2, cosScore().pen['£']]; }, { ...CO.UK, fyStart: '2026-04-01', booksFrom: '2026-04-01' });
  await eq('UK: the fourth late quarter costs £200', [4, 200], async a => { await qCo(a, [SELLX('2025-10-05', 1000)]); const v = cosScore().over.filter(o => /VAT return/.test(o.title)); return [v.length, cosScore().pen['£']]; }, { ...CO.UK, fyStart: '2025-10-01', booksFrom: '2025-10-01' });
  // ---------- the tax payment, not only the return (RB-105) ----------
  // ---------- the country's own words (RB-106, RB-107, RB-124) ----------
  const NUM = { UK: 'VAT number', IE: 'VAT number', US: 'EIN', KE: 'KRA PIN', GH: 'TIN', NG: 'Tax ID' }, BAD = /GST|MSME|\bUPI\b|HSN|₹/;
  for (const k of Object.keys(NUM)) {
    const r = await page.evaluate(async a => { await qCo(a); const c = { ...currentCompany, ...companies.find(c => c.id === currentCompany.id) }, s = firstRunSteps().map(x => x.title + ' ' + x.sub).join(' '), l = companySetupChecklist(c).items; const out = { s, l: l.map(i => i.label).join(' '), done: (l.find(i => i.key === 'gstin') || {}).done }; for (const v of ['coa', 'calendar', 'pos', 'inventory', 'dashboard']) { goToTab(v); await wait(60); out[v] = main().innerText; } return out; }, { ...CO[k], ...APR });
    ok(!BAD.test(r.s + r.l) && r.s.includes('Add your ' + NUM[k]) && r.l.includes('Add your ' + NUM[k]) && r.done === (k === 'UK' || k === 'IE' || k === 'KE' || k === 'GH'), `${k}: the first steps ask for the ${NUM[k]}`, { s: (r.s.match(/.{20}(GST|MSME).{20}/) || [''])[0], l: r.l, done: r.done });
    const bad = ['coa', 'calendar', 'pos', 'inventory', 'dashboard'].map(v => (r[v].match(new RegExp('.{0,30}(' + BAD.source + ').{0,20}')) || [''])[0]).filter(Boolean); ok(!bad.length, `${k}: no Indian word on Accounts, Calendar, POS, Inventory, Dashboard`, bad);
  }
  await eq('India: the same screens keep GST and MSME', [true, true, true], async () => { await qCo({ country: 'India' }); const a = firstRunSteps().some(s => /Add your GSTIN/.test(s.title)); goToTab('coa'); await wait(60); const c = main().innerText; goToTab('calendar'); await wait(60); return [a, /MSME/.test(c), /GST filings/.test(main().innerText)]; });
  await page.clock.setFixedTime(new Date('2026-09-20T09:00:00Z'));
  const pays = async (co, v) => page.evaluate(async ([co, v]) => { await qCo(co, v.map(([d, a]) => SELLX(d, a))); return cosObligations().filter(o => /payment|instal|preliminary|balance|provisional/i.test(o.title) && /tax/i.test(o.title)).map(o => o.due + ' ' + o.status + ' ' + o.title); }, [co, v]);
  const P = [['2025-02-10', 500000], ['2025-08-10', 500000], ['2026-02-10', 400000]];
  let t = await pays({ ...CO.UK, ...YEAR }, P); ok(t.some(x => /^2026-10-01 soon .*orporation tax/.test(x)), 'UK: the corporation tax for 2025 is due on 1 October 2026', t);
  t = await pays({ ...CO.IE, ...YEAR }, P); ok(t.some(x => /^2026-09-23 .*orporation tax balance/i.test(x)) && t.some(x => /^2026-11-23 .*reliminary/.test(x)), 'Ireland: balance for 2025 on 23 September, preliminary tax for 2026 on 23 November', t);
  t = await pays({ ...CO.KE, ...YEAR }, P); ok(['2026-04-20', '2026-06-20', '2026-09-20', '2026-12-20'].every(d => t.some(x => x.startsWith(d) && /nstalment/.test(x))) && t.some(x => /^2026-04-30 overdue/.test(x)), 'Kenya: the four instalments of 2026 and the balance for 2025', t);
  t = await pays({ ...CO.GH, ...YEAR }, P); ok(t.some(x => /^2026-09-30 .*rovisional/.test(x)), 'Ghana: the provisional tax of the running year, also in the second year of the books', t);
  t = await pays({ ...CO.UK, ...YEAR }, []); ok(!t.length, 'no profit, no payment on the list', t);
  await eq('Kenya: an instalment that was paid is done', true, async co => { await qCo(co, [SELLX('2026-02-10', 400000), { id: 'pay1', date: '2026-04-15', type: 'Payment', narration: 'Instalment 1', afInst: '2026-27|1', entries: [{ ledgerId: afLid('ctpay'), dr: 30000, cr: 0 }, { ledgerId: 'l_bank', dr: 0, cr: 30000 }], createdAt: '2026-04-15T08:00:00Z' }]); const o = cosObligations().filter(o => /nstalment/.test(o.title) && o.due === '2026-04-20')[0]; return o && o.status === 'done' || o; }, { ...CO.KE, fyStart: '2026-01-01', booksFrom: '2026-01-01' });
  await page.clock.setFixedTime(new Date('2026-12-23T09:00:00Z'));
  await page.clock.setFixedTime(new Date('2026-12-21T09:00:00Z')); await eq('one day late is one day', ['overdue by 1 day '], async a => { await qCo(a, [SELLX('2026-11-10', 90000)]); return (afTaxHome().match(/overdue by 1 days? ?/g) || []).map(x => x.trim() + ' ').slice(0, 1); }, { ...CO.KE, ...APR, booksFrom: '2026-07-01' }); await page.clock.setFixedTime(new Date('2026-12-23T09:00:00Z'));
  await eq('a company with a calendar year reads Year 2026, not FY 2026-27', [true, false], async a => { await qCo(a, [SELLX('2026-07-10', 90000)]); const T = []; activeFY = '2026-27'; for (const v of ['dashboard', 'ledger', 'daybook']) T.push(show(v)); for (const r of ['balanceSheet', 'pnl', 'ratioAnalysis', 'cashFlow', 'trialBalance']) T.push(show('reports', r)); const t = document.body.innerText + T.join(' ') + qAsk('What is my profit this financial year?'); return [/Year 2026/.test(t), /FY 2026-27/.test(t) && (t.match(/.{30}FY 2026-27/) || [])[0]]; }, { ...CO.KE, fyStart: '2026-01-01', booksFrom: '2026-01-01' });
  await eq('India sample payroll: provident fund of September 2026 on the split ceiling, from October on the new one', { '2026-08': 1800, '2026-09': 2360, '2026-10': 3000 }, () => { const e = { id: 'emp_sk_4', name: 'Asha', code: 'E1', joinDate: '2026-08-01', salary: { basic: 45000, hra: 0, allowances: 0, bonus: 0, pf: 1800, esi: 0, pt: 0, tds: 0, otherDeductions: 0, employerPF: 1800, employerESI: 0 } }; return Object.fromEntries(skDemoPayrollData([e], '2026-10').salaryVouchers.map(x => [x.month, x.pf === x.employerPF && x.pf])); });
  await eq('India keeps FY 2026-27', true, async () => { await qCo({ country: 'India' }, [SELLX('2026-07-10', 90000)]); return /FY 2026-27/.test(qAsk('What is my profit this financial year?') + show('reports', 'balanceSheet')); });
  // the new-company form
  const F = await page.evaluate(async () => { currentCompany = null; screen = 'gateway'; const out = {}; for (const c of ['United Kingdom', 'Ireland', 'United States of America']) { coform = coBlankForm(); coform.country = c; coform.constitution = ''; uaeCoApplyCountry(c); out[c] = { gi: coform.giVatOn, af: coform.afVatOn, iso: phoneDefaultIso(), num: phoneInputHtml('coMobile', '', { label: 'Mobile' }).slice(0, 900) }; } coform = coBlankForm(); coform.incorporationDate = '2020-06-15'; coform.name = 'Test'; let rev = ''; try { coformStep = 6; companyCreateModalOpen = true; renderGateway(); await wait(150); rev = document.body.innerText; } catch (e) { rev = String(e); } companyCreateModalOpen = false; return { out, rev }; });
  ok(F.out['United Kingdom'].gi === false && F.out.Ireland.gi === false , 'UK, Ireland: not registered for VAT until the user says so', F.out);
  ok(F.out['United States of America'].iso === 'US', 'USA: the phone number starts with +1', F.out['United States of America'].iso);
  ok(!/\b20\d\d-\d\d-\d\d\b/.test(F.rev) && /15[- ]Jun[- ]2020|15\/06\/2020/.test(F.rev), 'the review shows dates the way people write them', (F.rev.match(/.{20}20\d\d-\d\d-\d\d.{10}/) || [F.rev.slice(0, 200)])[0]);
  // ---------- a registration that is still missing stays on both lists, also when it fell due before the books began ----------
  const reg = await page.evaluate(async Y => { await qCo({ country: 'United Arab Emirates', currencySymbol: 'AED', currencyFormalName: 'AED', state: 'Dubai', constitution: 'Limited Liability Company (LLC)', incorporationDate: '2017-01-10', ctTrn: '', ...Y });
    const T = 'Register for corporate tax', F = L => L.filter(o => o.title.startsWith(T) && o.due).map(o => [o.due, o.status]), a = F(uaeCorpObligations()), b = F(cosObligations()); currentCompany.ctTrn = '104567890100003'; rbDataVersion++; return { a, b, gone: F(uaeCorpObligations()).concat(F(cosObligations())).filter(x => x[1] === 'overdue').length }; }, YEAR);
  ok(JSON.stringify(reg.a) === '[["2024-05-31","overdue"]]' && JSON.stringify(reg.b) === JSON.stringify(reg.a), 'UAE: a missing corporate tax registration stays on both lists', reg); ok(reg.gone === 0, 'UAE: it goes when the number is entered', reg.gone);
  // ---------- the sample companies: one list everywhere (RB-102, RB-103) ----------
  await page.evaluate(async () => { __fsStore.users = { a1: { id: 'a1', name: 'Asha', username: 'asha', role: 'admin', plan: 'paid', planExpiry: '2099-01-01' } }; currentUser = { ...__fsStore.users.a1, isAdmin: true }; await ensureSkDemoCompany(); await loadFeatureFlags(); await loadCompanies(); });
  const ids = await page.evaluate(() => companies.filter(c => isSharedDemoId(c.id)).map(c => c.id)); ok(ids.length >= 13, 'thirteen sample companies', ids.length);
  for (const id of ids) {
    const r = await page.evaluate(async id => {
      currentCompany = null; await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id === id)))); tourStep = -1; modal = null; const T = aiToday(), cos = () => cosObligations().filter(o => o.status === 'overdue' && !/^own\|/.test(o.key)), before = cos().length; goToTab('corp'); await wait(40); goToTab(rbIsUs() ? 'uscorp' : 'corp'); await wait(40);
      const N = L => L.map(o => o.due).sort(), corp = rbIsIndia() ? null : rbIsUae() ? uaeCorpObligations().filter(o => o.status === 'overdue') : rbIsUs() ? usCorpObligations().filter(o => !o.done && !usCorp().done[o.id] && o.due < T) : rbIsGi() ? giCorpObligations().filter(o => !o.done && o.due < T) : afCorpObligations().filter(o => o.status === 'overdue');
      const own = cos().filter(o => !o.ret); return { before, after: cos().length, corp: corp && N(corp.filter(o => !cos().some(x => x.ret && x.due === o.due))), own: N(own), addr: `${currentCompany.address} ${currentCompany.city}`, pin: currentCompany.pincode };
    }, id);
    ok(r.before === r.after, `${id}: opening the company screen does not change the count`, r); if (r.corp) ok(JSON.stringify(r.corp) === JSON.stringify(r.own), `${id}: the company screen and Compliance OS name the same late duties`, r);
    ok(!r.pin || !r.addr.includes(r.pin), `${id}: the postcode is not in the address twice`, r.addr);
  }
  await browser.close();
  // ---------- the public page (RB-88, RB-91) and Pro (RB-89, RB-90) ----------
  const p2 = await open(FILE, { secure: true }); await p2.page.evaluate(() => { currentUser = null; screen = 'landing'; renderLanding(); }); await p2.page.waitForTimeout(300);
  const L = await p2.page.evaluate(() => { document.querySelectorAll('[hidden]').forEach(e => { e.hidden = false; }); return document.body.textContent.replace(/\s+/g, ' '); });
  ok(!/No external AI|External AI APIs/i.test(L), 'the public page does not say that no outside AI exists', (L.match(/.{30}External AI.{20}/i) || [''])[0]); ok(/Google Gemini/.test(L) && /only if you (turn|switch)|if you (turn|switch) (it|them) on/i.test(L), 'it says where Google Gemini can be used');
  ok(/₹\s?499/.test(L) && /₹\s?4,999/.test(L) && /What does it cost|Price/i.test(L), 'the price can be read without an account'); ok(!/support administrator|admin panel/i.test(L), 'no word about the administrator');
  const S = await p2.page.evaluate(() => { currentUser = { id: 'u1', name: 'Asha', username: 'asha', role: 'user', email: 'a@example.com' }; subSettings.enabled = true; subSettings.mode = 'manual'; myTickets = [{ id: 't1', type: 'subscription_payment', createdAt: '2026-10-02T08:00:00Z', paymentId: 'pay_AAA111', status: 'closed' }, { id: 't2', type: 'subscription_payment', createdAt: '2026-11-02T08:00:00Z', paymentId: 'pay_BBB222', status: 'closed', rejected: true, adminNote: 'Amount not found' }]; const out = []; for (const c of ['Kenya', 'India']) { currentCompany = { id: 'x', name: 'X', country: c }; subUi = { step: 'plans', plan: 'monthly' }; subRender(); out.push(document.getElementById('subRoot').innerText); } subUi = null; subRender(); return out; });
  ok(/pay_AAA111/.test(S[0]) && /pay_BBB222/.test(S[0]) && /Confirmed/i.test(S[0]) && /Not approved/i.test(S[0]), 'Pro: the payments sent before are listed with their result', S[0].slice(0, 900));
  ok(/Indian rupees/.test(S[0]) && !/Indian rupees/.test(S[1]), 'Pro: a company outside India is told that the price is in Indian rupees', S[0].slice(0, 400));
  const e2 = p2.errors || []; await p2.browser.close(); ok(!e2.filter(e => !/favicon|net::|Failed to load/i.test(e)).length, 'no error on the public page', e2.slice(0, 3)); await done();
})().catch(e => { console.error(e); process.exit(1); });
