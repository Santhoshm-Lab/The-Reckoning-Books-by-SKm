// h110 — one check for every fault corrected in Compliance OS, AI CFO and Firm Mode, plus the tidying:
// one forecast, one auditor pack, one client list, shorter menu, Arabic / Russian wording, phone cards.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out110'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1360, height:900 }, secure:true });
  await page.clock.setFixedTime(new Date('2026-12-23T09:00:00Z'));
  page.on('dialog', d => d.accept().catch(() => {}));
  await page.evaluate(async () => { __fsStore.users = { a1:{ id:'a1', name:'Administrator', username:'admin', role:'admin', plan:'paid', planExpiry:'2027-12-01' }, u1:{ id:'u1', name:'New User', username:'nu', role:'user', plan:'paid', planExpiry:'2027-12-01', createdAt:'2026-12-23T10:00:00Z' } };
    currentUser = { ...__fsStore.users.a1, isAdmin:true }; await ensureSkDemoCompany(); try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){} await loadFeatureFlags(); await loadCompanies();
    const L = [{ id:'b', name:'Bank', group:'bank', opening:0 }, { id:'s', name:'Sales', group:'sales', opening:0 }];
    const base = { ownerId:'a1', fyStart:'2026-04-01', booksFrom:'2026-04-01', ledgers:L, items:[] }, V = d => [{ id:'v1', date:d, type:'Receipt', narration:'x', entries:[{ ledgerId:'b', dr:100, cr:0 }, { ledgerId:'s', dr:0, cr:100 }] }];
    const put = (id, o) => { __fsStore.companies[id] = JSON.parse(JSON.stringify({ ...base, id, ...o })); };
    put('co_n', { name:'New Ltd', country:'India', constitution:'Private Limited Company', gstin:'33ABCDE1234F1Z5', vouchers:V('2026-10-10'), taxDeductions:[{ id:'t1', kind:'TDS', date:'2026-11-05', taxAmount:500 }], employees:[{ id:'e', name:'E' }], salaryVouchers:[{ id:'p', employeeId:'e', month:'2026-11', basic:20000, pf:1800, esi:150, tds:900, netPay:17150, generatedAt:'2026-11-30T00:00:00Z' }] });
    put('co_u', { name:'New Inc', country:'United States of America', constitution:'C Corporation', booksFrom:'2026-12-01', vouchers:V('2026-12-10') });
    for(const [d, n] of [['co_kedemo', 'c_ke'], ['co_ghdemo', 'c_gh'], ['co_sademo', 'c_sa'], ['co_rudemo', 'c_ru'], ['co_ngdemo', 'c_ng']]){ const s = JSON.parse(JSON.stringify(companies.find(x => x.id===d))); s.id = n; s.name = 'Client ' + n; s.ownerId = 'a1'; delete s.sharedDemo; delete s.isDemo; delete s.firmx; __fsStore.companies[n] = s; }
    await loadCompanies();
    window.__in = async id => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id===id)))); tourStep = -1; modal = null; };
  });

  // ---- 1. compliance score: only what fell due since the company started
  const n = await page.evaluate(async () => { await __in('co_n'); const L = cosObligations(), S = cosScore(L); view = 'cos'; cosUi.tab = 'cc'; render(); return { L:L.map(o => [o.key, o.title, o.due, o.status]), from:cosTrackFrom(), earlier:cosEarlier, over:S.over.length, score:S.score, bulk:!!document.querySelector('[data-cos="bulkdone"]'), penN:S.pen['₹'] || 0, days:S.over.filter(o => /₹50 a day/.test(o.pen)).reduce((a, o) => a - o.days, 0), gst:r2(gstccReturns().filter(o => o.status==='overdue').reduce((a, o) => a + (o.fee || 0) + (o.interest || 0), 0)), gst2:r2(S.over.filter(o => /₹50 a day/.test(o.pen)).reduce((a, o) => a + (o.fine || 0), 0)) }; });
  const has = k => n.L.some(o => o[0]===k), due = k => (n.L.find(o => o[0]===k) || [])[2];
  ok(n.from === '2026-10-01' && !n.L.some(o => o[2] && o[2] < '2026-10-01') && !n.L.some(o => /September 2026/.test(o[1]) && /GSTR/.test(o[1])) && n.earlier > 0, `new Indian company: nothing from before its first month (${n.earlier} left out)`);
  ok(new Set(n.L.map(o => o[1] + o[2])).size === n.L.length, 'the same filing is not listed twice');
  // ---- 2. India: TDS, PF, ESI and the bulk button
  ok(due('in|tds|2026-11') === '2026-12-07' && due('in|pf|2026-11') === '2026-12-15' && due('in|esi|2026-11') === '2026-12-15', 'India: TDS 7th, PF and ESI 15th');
  ok(due('in|qs|2026-12') === '2027-01-31' && due('in|qe|2026-12') === '2027-01-31' && /Form 140/.test(JSON.stringify(n.L)) && /Form 138/.test(JSON.stringify(n.L)), 'India: quarterly TDS returns, new form numbers');
  // since h143 the amount is the one of the GST screen (₹20 a day for a nil return, with its limit), not 50 × days
  ok(n.gst > 0 && n.gst2 === n.gst && n.penN >= n.gst && n.days > 4, `a daily late fee grows with the days late and is the one of the GST screen (₹${n.gst2} and ₹${n.gst}, ${n.days} days)`);
  const pen = await page.evaluate(() => [cosPenAmt('fines up to KES 200,000 plus KES 20,000 a day').day, cosPenAmt('Late fee ₹50 a day').day, cosPenAmt('Additional fee ₹100 a day (MCA)').day]);
  ok(pen.join() === 'false,true,true', 'a fixed fine is not multiplied by the days');
  const b = await page.evaluate(async () => { const before = cosScore().score; document.querySelector('[data-cos="bulkdone"]').click(); await new Promise(r => setTimeout(r, 250)); const after = cosScore(); document.querySelector('[data-cos="bulkundo"]').click(); await new Promise(r => setTimeout(r, 250)); return { before, after:after.score, over:after.over.length, back:cosScore().score }; });
  ok(n.bulk && b.over === 0 && b.after > 80 && b.back === b.before && b.before < 40, `mark all filed up to a date, and undo (${b.before} → ${b.after} → ${b.back})`);
  const tf = await page.evaluate(async () => { const el = document.querySelector('[data-cos-from]'); el.value = '2026-12-01'; el.dispatchEvent(new Event('change', { bubbles:true })); await new Promise(r => setTimeout(r, 250)); const L = cosObligations(); return { min:L.map(o => o.due).filter(Boolean).sort()[0], from:cosTrackFrom() }; });
  ok(tf.from === '2026-12-01' && tf.min >= '2026-12-01', 'the start of tracking can be set by the user');
  const u = await page.evaluate(async () => { await __in('co_u'); return cosScore(); });
  ok(u.over.length === 0 && u.score > 80, `brand-new US company starts clean (${u.score}/100)`);
  const demos = await page.evaluate(async () => { const o = {}; for(const id of ['co_skdemo','co_demo','co_kedemo','co_bwdemo','co_ghdemo','co_rudemo','co_sademo','co_ngdemo','co_usdemo','co_ukdemo','co_iedemo']){ await __in(id); const F = cosFraudScan(), H = cfoSeries('2026-11', 12); o[id] = { s:cosScore().score, bl:cosEinvCheck('2026-09-01', '2026-11-30').filter(x => x.err.length).length, f:F.out.map(x => x.id.split('|')[0]), loss:H.filter(x => x.pbt < 0).length }; } return o; });
  ok(Object.values(demos).every(d => d.s >= 40), 'no sample company scores 0: ' + JSON.stringify(Object.fromEntries(Object.entries(demos).map(([k, v]) => [k, v.s]))));
  // ---- 4. withheld VAT, 6. fraud scan limits
  ok(Object.values(demos).every(d => d.bl === 0), 'valid invoices with withheld VAT are not blocked');
  ok(Object.values(demos).every(d => !d.f.includes('benford') && !d.f.includes('wkend')), 'clean sample books raise no Benford or weekend alarm');
  const wk = await page.evaluate(() => [COS_WEEKEND.SA, COS_WEEKEND.IN, COS_WEEKEND.AE || [0, 6]]);
  ok(JSON.stringify(wk) === '[[5,6],[0],[0,6]]', 'weekend: Friday–Saturday in Saudi Arabia, Sunday in India, Saturday–Sunday elsewhere');
  // ---- 5. profit uses cost of goods sold
  ok(demos.co_kedemo.loss === 0 && demos.co_ghdemo.loss === 0 && demos.co_bwdemo.loss <= 1, 'stock purchases no longer make loss months: ' + JSON.stringify(Object.fromEntries(Object.entries(demos).map(([k, v]) => [k, v.loss]))));
  const st = await page.evaluate(async () => { await __in('co_kedemo'); const H = cfoSeries('2026-11', 12), open = cfoStockAt('2025-11-30').val, close = cfoStockAt('2026-11-30').val, led = cfoStockAt('2026-11-30').led - cfoStockAt('2025-11-30').led; return { used:cfoSum(H, 'used'), want:-((close - open) - led), kind:cfoKind({ name:'Payroll Tax Expense (employer FICA, FUTA, SUTA)', group:'iexp' }), tax:cfoKind({ name:'Income Tax Expense', group:'iexp' }) }; });
  ok(Math.abs(st.used - st.want) < 1, `stock movement over the year ties to the stock valuation (${st.used})`);
  ok(st.kind === 'opex' && st.tax === 'tax', 'payroll tax is a staff cost, not income tax');
  // one forecast engine
  const fc = await page.evaluate(() => { const F = cfoForecast('exp'), last = cfoSum(cfoSeries(cfoLastMonth(), 12), 'rev'); view = 'cfo'; cfoUi.tab = 'fc'; render(); document.querySelector('[data-cfo="fcdetail"]').click(); const t1 = view + ':' + aiTab; return { r:F.rev12 / last, n:F.rows.length, t1 }; });
  ok(fc.n === 12 && fc.r > 0.9 && fc.r < 1.3 && fc.t1 === 'ai:forecast', `one forecast, linked both ways (${fc.r.toFixed(2)}× last year)`);

  // ---- 3. Firm Mode dates follow each country
  const d = await page.evaluate(() => { const g = (c, k, mk) => { const x = FIRM_TPL[c].find(y => y[0]===k); return firmDue(c, x[2], mk); }; return { kewht:g('KE', 'wht', '2026-11'), kepaye:g('KE', 'paye', '2026-11'), gosi:g('SA', 'gosi', '2026-11'), ssnit:g('GH', 'ssnit', '2026-11'), ghpaye:g('GH', 'paye', '2026-11'), ghvat:g('GH', 'vat', '2026-12'), tds:g('IN', 'tds', '2027-03'), tdsq:g('IN', 'tdsq', '2027-03'), tdsq2:g('IN', 'tdsq', '2026-11'), pen:g('NG', 'pen', '2026-11'), gbvat:g('GB', 'vat', '2026-12'), sawps:g('SA', 'wps', '2026-11') }; });
  ok(d.kewht === '2026-12-07' && d.kepaye === '2026-12-09', 'Kenya: withholding tax 5 working days, PAYE 9th — ' + d.kewht);
  ok(d.gosi === '2026-12-15' && d.sawps === '2026-11-30' && d.ssnit === '2026-12-14' && d.ghpaye === '2026-12-15' && d.ghvat === '2027-01-29', 'Saudi GOSI 15th; Ghana SSNIT 14th, PAYE 15th, VAT last working day');
  ok(d.tds === '2027-04-30' && d.tdsq === '2027-05-31' && d.tdsq2 === '' && d.pen === '2026-12-09' && d.gbvat === '2027-02-07', 'India March TDS 30 April and Q4 31 May; Nigeria pension 7 working days; UK VAT 1 month 7 days: ' + JSON.stringify(d));
  const fx = await page.evaluate(() => { const c = { id:'zz', country:'Saudi Arabia', name:'Z', firmx:{ tasks:[{ id:'1', title:'GOSI and payroll (WPS) — November 2026', due:'2026-12-10', status:'todo' }, { id:'2', title:'GOSI and payroll (WPS) — November 2026', due:'2026-12-10', status:'done' }, { id:'3', title:'GOSI and payroll (WPS) — November 2026', due:'2026-12-12', status:'todo' }] } }; const f = firmOf(c); return f.tasks.map(x => x.due); });
  ok(fx.join() === '2026-12-15,2026-12-10,2026-12-12', 'open tasks made with a wrong date are corrected; done or moved ones are left alone');
  // one client list
  const fm = await page.evaluate(async () => { await __in('c_ke'); view = 'firm'; firmUi.tab = 'clients'; render(); document.querySelector('[data-firm="tplall"]').click(); await new Promise(r => setTimeout(r, 500)); render(); const heads = [...document.querySelectorAll('.firm-wrap th')].map(x => x.textContent), rows = document.querySelectorAll('.firm-wrap tbody tr').length; const c = companies.find(x => x.id==='c_gh'); const n1 = firmAllTasks().length; document.querySelector('[data-firm="tplall"]').click(); await new Promise(r => setTimeout(r, 400)); return { heads, rows, n1, n2:firmAllTasks().length, ghana:(c.firmx.tasks || []).map(t => t.title + ' ' + t.due) }; });
  ok(['Customers overdue', 'Approvals', 'Unreconciled', 'Open tasks'].every(h => fm.heads.includes(h)) && fm.rows === 7, 'Firm Mode → Clients has the columns of the old dashboard');
  ok(fm.n1 > 10 && fm.n1 === fm.n2 && fm.ghana.some(x => /SSNIT.*2027-01-14/.test(x)), `checklist added once for every client (${fm.n1} tasks)`);
  const ad = await page.evaluate(() => { const h = accountantDashModal(); return { t:/Accountant Dashboard/.test(h), go:/data-firm-home/.test(h), kes:/KES [\d,.]+/.test(h), late:/Late tasks/.test(h) }; });
  ok(ad.t && ad.go && ad.kes && ad.late, 'Accountant Dashboard uses the same figures, each client in its own currency');
  const dm = await page.evaluate(async () => { currentUser.isAdmin = true; const keep = companies; companies = companies.filter(c => isSharedDemoId(c.id)); await __in('co_kedemo'); view = 'firm'; firmUi.tab = 'docs'; firmUi.cl = ''; render(); const t = document.querySelector('.firm-wrap').textContent; companies = keep; return t; });
  ok(/client companies first/.test(dm) && !/Ask for/.test(dm), 'no client yet: a clear message, not an empty form');
  // one auditor pack
  const ap = await page.evaluate(async () => { await __in('c_ke'); const sheets = []; window.XLSX = { utils:{ book_new:() => ({}), aoa_to_sheet:a => ({ rows:a.length }), book_append_sheet:(wb, ws, nm) => sheets.push(nm) }, writeFile:(wb, f) => sheets.push('file:' + f) }; await cosAuditPack(); return sheets; });
  ok(['Debtors', 'Creditors', 'Fixed Assets', 'Loans', 'Bank'].every(x => ap.includes(x)) && ap.some(x => /Trial/i.test(x)) && ap.some(x => /^file:.*_Audit_Pack_FY_/.test(x)), 'one auditor pack with schedules and compliance: ' + ap.join(', '));

  // ---- shorter menu
  const mn = await page.evaluate(async () => { const ids = () => [...document.querySelectorAll('.navtab[data-view],[data-tab]')].length, txt = () => document.querySelector('.menu-size-btn').textContent; const full = { short:menuIsShort(), n:ids(), t:txt() }; const old = currentUser; currentUser = { ...__fsStore.users.u1, isAdmin:false }; companies.find(c => c.id==='co_n').ownerId = 'u1'; await __in('co_n'); view = 'dashboard'; render(); const s = { short:menuIsShort(), n:ids(), t:txt(), mfg:menuHides('mfg'), pay:menuHides('payroll'), dash:menuHides('dashboard') }; document.querySelector('[data-menu-size]').click(); const f = { short:menuIsShort(), n:ids(), t:txt() }; localStorage.removeItem(menuKey()); currentUser = old; return { full, s, f }; });
  ok(!mn.full.short && /fewer/.test(mn.full.t), 'existing accounts keep the full menu');
  ok(mn.s.short && mn.s.mfg && !mn.s.pay && !mn.s.dash && /Show all modules \(\d+ more\)/.test(mn.s.t) && !mn.f.short && mn.f.n > mn.s.n, `new accounts start short and keep what they use (${mn.s.n} → ${mn.f.n} modules)`);

  // ---- Arabic and Russian
  for (const [id, l, words] of [['c_sa', 'ar', ['مركز الامتثال', 'الالتزامات', 'متابعة الإقرارات']], ['c_ru', 'ru', ['Комплаенс', 'Обязательства', 'Отслеживать отчётность']]]) {
    const t = await page.evaluate(async ([id, l]) => { await __in(id); rbSetLang(l); const o = {}; for(const [v, ui, tabs] of [['cos', cosUi, ['cc','rules','trust','einv','pay','ent']], ['cfo', cfoUi, ['pack','fc','health','budget','ask']], ['firm', firmUi, ['clients','tasks','docs','review','bill']]]){ view = v; for(const tb of tabs){ ui.tab = tb; render(); await new Promise(r => setTimeout(r, 120)); const heads = [...document.querySelectorAll('.uae-wrap h2,.uae-wrap th,.uae-wrap button.btn,.uae-tabs button')].map(x => x.textContent.trim()).filter(x => x && /[a-z]{4,}/.test(x) && !/Client c_|Demo Trading|Rule Pack|signing|publish|Check the pack|xlsx/i.test(x)); if(heads.length) o[v + ':' + tb] = heads.slice(0, 4); if(v==='cos' && tb==='cc') o.txt = document.getElementById('app').textContent; } } rbSetLang('en'); return o; }, [id, l]);
    const { txt, ...left } = t; ok(words.every(w => txt.includes(w)), `${l}: Compliance OS wording`); ok(!Object.keys(left).length, `${l}: headings, columns and buttons of all 16 screens are translated ${JSON.stringify(left)}`);
  }

  // ---- phone: nothing wider than the screen, tables with buttons are cards, the open tab is in view
  await page.setViewportSize({ width:390, height:844 });
  const ph = await page.evaluate(async () => { await __in('c_ke'); const bad = []; let cards = 0; for(const [v, ui, tabs] of [['cos', cosUi, ['cc','rules','trust','einv','pay','ent']], ['cfo', cfoUi, ['pack','fc','health','budget','ask']], ['firm', firmUi, ['clients','tasks','docs','review','bill']]]){ view = v; for(const tb of tabs){ ui.tab = tb; render(); await new Promise(r => setTimeout(r, 60)); if(document.documentElement.scrollWidth > innerWidth) bad.push(v + ':' + tb + ' wide'); const a = document.querySelector('.uae-tabs[role="tablist"] .active').getBoundingClientRect(); if(a.left < -1 || a.right > innerWidth + 1) bad.push(v + ':' + tb + ' tab hidden'); document.querySelectorAll('.inx-cards button').forEach(x => { const r = x.getBoundingClientRect(); if(r.width && (r.right > innerWidth || r.left < 0)) bad.push(v + ':' + tb + ' button off screen'); cards++; }); } } return { bad:[...new Set(bad)], cards }; });
  ok(!ph.bad.length && ph.cards > 10, `phone: all 16 screens fit (${ph.cards} card buttons) ${ph.bad.join(', ')}`);
  await page.evaluate(() => { view = 'cos'; cosUi.tab = 'cc'; render(); }); await page.waitForTimeout(300); await page.screenshot({ path:OUT + '/t_phone_cc.png' });
  ok(!clean(errors).length, 'no page errors ' + clean(errors).slice(0, 2).join(' | '));
  console.log(`h110 fixes: ${pass} passed, ${fail} failed`); await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(1); });
