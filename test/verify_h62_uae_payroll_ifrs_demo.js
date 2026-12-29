// h62 — UAE payroll (WPS SIF, gratuity, GPSSA, documents), IFRS statements for UAE companies, and the shared
// demo "Demo Trading Co. (UAE Model)" with ten years of data, visible to all and editable only by the Administrator.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out62'; fs.mkdirSync(OUT, { recursive:true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
(async () => {
  const { browser, page, errors } = await open((process.env.RB_FILE || '/home/claude/rb/index.html'), { viewport:{ width:1366, height:900 } });
  // The demo ID and visa expire on 28 December 2026. Test the advance warning before that day.
  await page.clock.setFixedTime(new Date('2026-12-21T09:00:00Z'));
  page.on('dialog', d => d.accept().catch(()=>{}));
  await page.evaluate(async () => {
    __fsStore.users = { u1:{ id:'u1', name:'Santhosh Kumar', username:'santhosh', role:'user', plan:'paid', planExpiry:'2027-12-01' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany();
    const c = JSON.parse(JSON.stringify(__fsStore.companies.co_skdemo)); c.id='c1'; c.name='Sri Lakshmi Traders'; c.ownerId='u1'; c.groupId=null; __fsStore.companies.c1 = c;
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    window.__prints = []; printHTMLDocument = h => { window.__prints.push(h); };
    await loadFeatureFlags(); await loadCompanies(); });

  // ---- 1. the shared UAE demo company exists for a normal user, under the rules-allowed id co_demo
  const sh = await page.evaluate(() => { const d = __fsStore.companies.co_demo || {}; return { ids:companies.map(c => c.id), name:d.name, owner:d.ownerId, country:d.country, size:JSON.stringify(d).length, ver:d.demoVersion }; });
  ok(sh.ids.includes('co_demo') && sh.name==='Demo Trading Co. (UAE Model)' && sh.owner===null && sh.country==='United Arab Emirates', 'a normal user sees “Demo Trading Co. (UAE Model)” in the company list: ' + JSON.stringify({ ...sh, ids:sh.ids.join(',') }));
  ok(sh.size < 850000, 'the demo document stays well inside Firestore’s 1 MiB limit: ' + sh.size + ' bytes');
  ok(await page.evaluate(() => (RECOMMENDED_FIRESTORE_RULES.match(/companyId == 'co_demo'/g)||[]).length===1 && /isAdmin\(\) \|\|\s+\(!\(companyId in \['co_demo',/.test(RECOMMENDED_FIRESTORE_RULES)), 'the rules let everybody signed in read co_demo; since h134 only the Administrator puts it in place');
  ok(await page.evaluate(async () => { await retireOldDemoCompany(); return !!__fsStore.companies.co_demo; }), 'the old “retire co_demo” clean-up no longer deletes it');

  // ---- 2. open it: read-only for a user, editable for the Administrator
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id==='co_demo')))); tourStep=-1; modal=null; view='dashboard'; render(); });
  await page.waitForTimeout(500);
  ok(await page.evaluate(() => isReadOnlyMode() && /Demo Trading Co. \(UAE Model\)/.test(document.getElementById('app').textContent)), 'opened by a user it is view-only, with the shared-demo banner');
  ok(await page.evaluate(() => { const u = currentUser; currentUser = { ...u, role:'admin', isAdmin:true }; const r = !isReadOnlyMode(); currentUser = u; return r; }), 'the Administrator can edit it');
  const t = await page.evaluate(() => [...document.querySelectorAll('#appSidebar .navtab')].map(b => b.dataset.tab));
  ok(t.includes('vat') && t.includes('uaecorp') && !t.includes('gst') && !t.includes('roc'), 'it shows the VAT & Tax and Company Compliance modules');

  // ---- 3. ten years of data in every module
  const m = await page.evaluate(() => {
    const yrs = {}; state.vouchers.forEach(v => { const y = v.date.slice(0,4); yrs[y] = (yrs[y]||0) + 1; });
    const unbal = state.vouchers.filter(v => Math.abs(v.entries.reduce((s, e) => s + e.dr - e.cr, 0)) > 0.01).length;
    const vat17 = state.vouchers.filter(v => v.date < '2018-01-01' && (v.vat || v.entries.some(e => /^l_vat/.test(e.ledgerId)))).length;
    const neg = state.items.map(it => ({ n:it.name, w:stockByWarehouseForItem(it).filter(x => x.qty < 0).map(x => x.warehouse.name + ' ' + x.qty) })).filter(x => x.w.length);
    const payYrs = new Set(state.salaryVouchers.map(s => s.month.slice(0,4)));
    return { yrs, n:state.vouchers.length, unbal, vat17, neg, items:state.items.length, wh:state.warehouses.length, xfer:state.stockTransfers.length, fa:state.fixedAssets.length, rec:state.recurringTemplates.length, cc:state.costCenters.length, bud:state.budgets.length,
      emp:state.employees.length, sv:state.salaryVouchers.length, payYrs:payYrs.size, loans:state.employeeLoans.length, fnf:state.fnfSettlements.length, q:state.quotations.length, so:state.salesOrders.length, po:state.purchaseOrders.length, dc:state.deliveryChallans.length,
      filed:Object.keys(uaeTax().filed).length, log:(uaeCorp().log||[]).length, ubo:(uaeCorp().ubos||[]).length, adj:state.stockAdjustments.length };
  });
  ok(['2017','2018','2019','2020','2021','2022','2023','2024','2025','2026'].every(y => m.yrs[y] > 150), 'vouchers in every year 2017–2026: ' + JSON.stringify(m.yrs));
  ok(m.unbal===0, 'every voucher balances (Dr = Cr)');
  ok(m.vat17===0, 'no VAT before 1 January 2018 (UAE VAT start date)');
  ok(m.items>=5 && m.wh===3 && m.xfer>=60 && m.adj>=1 && !m.neg.length, 'inventory: items, 3 warehouses (Al Quoz, JAFZA, Abu Dhabi), transfers and no negative stock anywhere: ' + JSON.stringify(m.neg));
  ok(m.fa===5 && m.rec>=2 && m.cc===4 && m.bud>=4, 'fixed assets, recurring entries, cost centres and budgets are filled');
  ok(m.emp===9 && m.sv>600 && m.payYrs===10 && m.loans===2 && m.fnf===1, 'payroll: 9 staff, payslips for all ten years, two staff advances, one final settlement: ' + JSON.stringify({ emp:m.emp, sv:m.sv, yrs:m.payYrs }));
  ok(m.q>=4 && m.so>=2 && m.po>=2 && m.dc>=2, 'quotations, sales orders, purchase orders and delivery notes are filled');
  ok(m.filed===35 && m.log>=25 && m.ubo===2, 'every VAT return from Q1 2018 is marked filed (35) and the company-law log runs from 2017: ' + JSON.stringify({ filed:m.filed, log:m.log }));
  const tax = await page.evaluate(() => {
    const per = uaeVatPeriods(40).find(p => p.key==='2018-01'), r = uaeVat201(per), s = state.vouchers.find(v => v.uaeVatSettle==='2018-01'), e = s.entries.find(x => x.ledgerId==='l_vat_fta');
    const c24 = uaeCtEstimate('2024-25', { sbr:true }), c25 = uaeCtEstimate('2025-26', { sbr:true });
    return { net:r.net, posted:(e.cr || 0) - (e.dr || 0), c24:{ ct:c24.ct, booked:c24.booked, rev:c24.rev, sbrOk:c24.sbrOk, due:c24.due }, c25:{ ct:c25.ct, booked:c25.booked, rev:c25.rev } };
  });
  ok(Math.abs(tax.net - tax.posted) < 0.01, 'the first VAT return (Jan–Mar 2018) agrees with the settlement posted: ' + JSON.stringify(tax));
  ok(tax.c24.ct > 0 && Math.abs(tax.c24.ct - tax.c24.booked) < 1 && tax.c24.rev > 3000000 && !tax.c24.sbrOk && tax.c24.due==='2025-09-30', 'corporate tax 2024 (first year): booked = 9% above AED 375,000, revenue over AED 3m so no Small Business Relief: ' + JSON.stringify(tax.c24));
  ok(tax.c25.ct > 0 && Math.abs(tax.c25.ct - tax.c25.booked) < 1, 'corporate tax 2025 booked as estimated: ' + JSON.stringify(tax.c25));

  // ---- 4. IFRS statements
  await page.evaluate(() => { activeFY = '2025-26'; view='reports'; reportsSelected='incomeStatement'; render(); }); await page.waitForTimeout(400);
  const pl = await page.evaluate(() => { const txt = document.getElementById('app').textContent, d = uaeIfrsData(), fy = currentAndPriorFYData(activeFY);
    return { ifrs:/Statement of Profit or Loss and Other Comprehensive Income/.test(txt), sch:/Schedule III/.test(txt), tax:/Income tax expense — UAE Corporate Tax/.test(txt), oci:/Total comprehensive income for the year/.test(txt), aed:/AED/.test(txt), profit:d.cur.profit, s3:fy.pl.profitForPeriod, taxAmt:d.cur.tax, prev:!!d.prev, emp:d.cur.emp }; });
  ok(pl.ifrs && !pl.sch && pl.tax && pl.oci && pl.aed, 'UAE income statement is the IFRS Statement of Profit or Loss and OCI — no Schedule III wording');
  ok(Math.abs(pl.profit - pl.s3) < 0.01 && pl.taxAmt > 0 && pl.prev, 'IFRS profit equals the ledger profit (same numbers, new layout), with corporate tax as income tax expense and a comparative year: ' + JSON.stringify(pl));
  await page.screenshot({ path: OUT + '/t_ifrs_pl.png' });
  await page.evaluate(() => { reportsSelected='balanceSheet'; render(); }); await page.waitForTimeout(400);
  const bs = await page.evaluate(() => { const d = uaeIfrsData(), txt = document.getElementById('app').textContent; return { a:d.bs.assets, e:d.bs.eqLiab, eosb:d.bs.eosb, vatRec:d.bs.vatRec, txt:/Statement of Financial Position/.test(txt) && /Non-current liabilities/.test(txt) && /Employees’ end-of-service benefits/.test(txt) && /Statement of Changes in Equity/.test(txt), ok:/✓ Total assets = Total equity and liabilities/.test(txt) }; });
  ok(bs.txt && bs.ok && Math.abs(bs.a - bs.e) < 0.01, 'IFRS Statement of Financial Position balances, with a Statement of Changes in Equity: ' + JSON.stringify(bs));
  ok(bs.eosb > 0, 'the gratuity provision sits under non-current liabilities (IAS 19): ' + bs.eosb);
  const cash = await page.evaluate(() => { let b = 400000, min = 1e12, minD = ''; state.vouchers.slice().sort((x, y) => x.date.localeCompare(y.date)).forEach(v => v.entries.forEach(e => { if(e.ledgerId==='l_bank'){ b += e.dr - e.cr; if(b < min){ min = b; minD = v.date; } } })); const d = uaeIfrsData();
    return { min:Math.round(min), minD, stock:d.bs.stock, div:state.vouchers.filter(v => /^Dividend for/.test(v.narration)).length, soce:/Dividends paid/.test(document.getElementById('app').textContent), cr:d.bs.cl ? d.bs.ca / d.bs.cl : 0 }; });
  ok(cash.min > 0 && cash.stock > 0 && cash.div >= 7 && cash.soce, 'the bank never goes overdrawn, closing stock is on the balance sheet, dividends are paid each year after the AGM: ' + JSON.stringify(cash));
  await page.screenshot({ path: OUT + '/t_ifrs_bs.png' });
  await page.evaluate(() => { window.__prints = []; printBalanceSheetReport(); printIncomeStatementReport(); });
  ok(await page.evaluate(() => window.__prints.length===2 && /Statement of Financial Position/.test(window.__prints[0]) && /Profit or Loss/.test(window.__prints[1]) && !/₹/.test(window.__prints.join(''))), 'Print / PDF uses the IFRS layout in AED');
  ok(await page.evaluate(() => { const a = uaeIfrsAoa('pl'), b = uaeIfrsAoa('bs'); return /Profit or Loss/.test(a[1][0]) && a.some(r => r[0]==='Total comprehensive income for the year') && b.some(r => r[0]==='TOTAL EQUITY AND LIABILITIES'); }), 'Excel export uses the IFRS layout');

  // ---- 5. UAE payroll
  await page.evaluate(() => { activeFY = fyLabelForDate(aiToday()); view='payroll'; payrollSubTab='statutory'; UAE_PAY.tab='wps'; UAE_PAY.month='2026-11'; render(); }); await page.waitForTimeout(400);
  const w = await page.evaluate(() => { const f = uaeWpsFile('2026-11'), lines = f.text.trim().split('\r\n'), scr = lines[lines.length-1].split(','), edr = lines.filter(l => l.startsWith('EDR'));
    const net = state.salaryVouchers.filter(s => s.month==='2026-11').reduce((a, s) => a + s.netPay, 0);
    return { tab:[...document.querySelectorAll('[data-payroll-subtab]')].map(b => b.textContent).join('|'), ui:/Salary information file \(SIF\)/.test(document.getElementById('app').textContent), noPf:!/PF ECR/.test(document.getElementById('app').textContent),
      name:f.name, edr:edr.length, scr, total:f.total, net:Math.round(net*100)/100, issues:f.issues.length + f.rows.filter(x => x.issues.length).length, first:edr[0] }; });
  ok(/WPS, Gratuity & Pension/.test(w.tab) && w.ui && w.noPf, 'Payroll shows a “WPS, Gratuity & Pension” tab instead of the Indian PF/ESI files');
  ok(w.edr===8 && w.scr[0]==='SCR' && w.scr[1]==='1000012345678' && w.scr[5]==='112026' && +w.scr[6]===8 && Math.abs(+w.scr[7] - w.net) < 0.01 && w.scr[8]==='AED' && w.issues===0, 'WPS SIF: 8 EDR lines and an SCR control line (employer ID, salary month 112026, count, total = net pay, AED), no validation problems: ' + JSON.stringify({ scr:w.scr, net:w.net }));
  ok(/^1000012345678\d{12}\.SIF$/.test(w.name) && /^EDR,\d{14},\d{9},AE\d{21},2026-11-01,2026-11-30,30,/.test(w.first), 'file name = employer ID + YYMMDD + HHMMSS .SIF, EDR = person ID, routing code, IBAN, period, days, fixed, variable, leave: ' + w.first);
  await page.screenshot({ path: OUT + '/t_wps.png' });
  const g = await page.evaluate(() => { const e1 = state.employees.find(e => e.id==='ae_e1'), e7 = state.employees.find(e => e.id==='ae_e7'), e8 = state.employees.find(e => e.id==='ae_e8');
    const a = uaeGratuity(e1, '2026-12-07'), b = uaeGratuity(e7, '2026-12-07'), c = uaeGratuity(e8, '2026-12-07');
    const yrs = a.days/365, exp = Math.min(a.basic/30*(21*5 + 30*(yrs-5)), a.basic*24);
    const L25 = uaeEosbLiability('2025-12-31').total, B25 = uaeEosbBooked('2025-12-31');
    return { a:a.amt, exp:Math.round(exp*100)/100, b:b.amt, bwhy:b.why, c:c.amt, cdays:c.entDays, L25, B25, imran:uaeIbanOk(state.employees[0].bankAccount) }; });
  ok(Math.abs(g.a - g.exp) < 0.05 && g.b===0 && /GPSSA/.test(g.bwhy) && g.c > 0 && Math.abs(g.cdays - 21 * 3.19) < 1, 'gratuity: 21 days a year for 5 years then 30 days, nothing for UAE nationals on GPSSA: ' + JSON.stringify(g));
  ok(Math.abs(g.L25 - g.B25) < 1 && g.imran, 'the gratuity provision booked at 31 Dec 2025 equals the liability on that date; IBANs pass the mod-97 check');
  await page.evaluate(() => { UAE_PAY.tab='gratuity'; UAE_PAY.asOf=''; render(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => /Gratuity liability/.test(document.getElementById('app').textContent) && /Exit calculator/.test(document.getElementById('app').textContent) && document.getElementById('uaeEosbPost') && !document.getElementById('uaeEosbPost').disabled), 'gratuity screen shows the liability, the provision top-up and the exit calculator');
  await page.screenshot({ path: OUT + '/t_gratuity.png' });
  const p = await page.evaluate(() => { const s = state.salaryVouchers.filter(x => x.month==='2026-11'); const m7 = s.find(x => x.employeeId==='ae_e7'), m9 = s.find(x => x.employeeId==='ae_e9'); const e7 = state.employees.find(e => e.id==='ae_e7'), e9 = state.employees.find(e => e.id==='ae_e9');
    return { r7:uaeGpssaRates(e7), r9:uaeGpssaRates(e9), pf7:m7.pf, base7:Math.min(m7.basic + m7.hra + m7.allowances, 50000), pf9:m9.pf, er9:m9.employerPF, base9:m9.basic + m9.hra + m9.allowances, expat:s.filter(x => !['ae_e7','ae_e9'].includes(x.employeeId)).every(x => !x.pf) }; });
  ok(p.r7.emp===0.05 && p.r7.er===0.125 && Math.abs(p.pf7 - p.base7*0.05) < 0.01, 'GPSSA for an Emirati who joined in 2021 (Law 7/1999): employee 5%, employer 12.5%');
  ok(p.r9.emp===0.11 && p.r9.er===0.125 && Math.abs(p.pf9 - p.base9*0.11) < 0.01 && Math.abs(p.er9 - p.base9*0.125) < 0.01 && p.expat, 'GPSSA for an Emirati who joined in 2024 (Decree-Law 57/2023): employee 11%, employer 12.5%; expatriates have no pension deduction');
  await page.evaluate(() => { UAE_PAY.tab='pension'; render(); }); await page.waitForTimeout(250);
  ok(await page.evaluate(() => document.querySelectorAll('.uae-pay-table tr').length===3 && /Matches rate/.test(document.getElementById('app').textContent)), 'pension tab lists the two UAE nationals and checks their rates');
  await page.evaluate(() => { UAE_PAY.tab='docs'; render(); }); await page.waitForTimeout(250);
  ok(await page.evaluate(() => document.querySelectorAll('.uae-pay-table .pill.warn').length >= 2 && /Not recorded/.test(document.getElementById('app').textContent)), 'documents tab flags the Emirates ID / visa expiring this month and a missing ILOE subscription');
  await page.screenshot({ path: OUT + '/t_docs.png' });
  await page.evaluate(() => { UAE_PAY.tab='rules'; render(); }); await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.querySelectorAll('.uae-pay-rules .panel').length >= 10 && /ILOE/.test(document.getElementById('app').textContent)), 'labour-law rules card (gratuity, WPS, leave, ILOE, Emiratisation…)');
  await page.evaluate(() => { const sv = state.salaryVouchers.find(x => x.month==='2026-11' && x.employeeId==='ae_e9'); window.__prints = []; printPayslip(sv.id); });
  ok(await page.evaluate(() => { const h = window.__prints[0] || ''; return /GPSSA pension — employee share/.test(h) && /Housing allowance/.test(h) && /AED/.test(h) && !/>PF</.test(h) && !/₹/.test(h) && /قسيمة الراتب/.test(h); }), 'UAE payslip: AED, housing allowance, GPSSA share, bilingual title — no PF/ESI/₹');

  // ---- 6. employee form for UAE + admin edits (posting & saving)
  await page.evaluate(() => { currentUser = { ...currentUser, role:'admin', isAdmin:true }; payrollSubTab='employees'; render(); }); await page.waitForTimeout(250);
  await page.evaluate(() => document.querySelector('[data-edit-employee="ae_e8"]').click()); await page.waitForTimeout(300);
  const f = await page.evaluate(() => { const txt = document.getElementById('employeeFormAnchor').textContent; const hid = id => getComputedStyle(document.getElementById(id).closest('.field')).display==='none';
    return { iban:/IBAN/.test(txt), mohre:/MOHRE person ID/.test(txt), housing:/Housing allowance/.test(txt), pension:/Pension — employee share/.test(txt), hidden:['empESI','empPT','empTDS','empEmployerESI'].every(hid), extras:!!document.getElementById('uaeEmpVisaExp'), visa:document.getElementById('uaeEmpVisaExp').value }; });
  ok(f.iban && f.mohre && f.housing && f.pension && f.hidden && f.extras && f.visa==='2026-12-28', 'employee form for UAE: IBAN, routing code, MOHRE person ID, housing, GPSSA pension; ESI/PT/TDS hidden; UAE document dates: ' + JSON.stringify(f));
  await page.evaluate(() => { document.getElementById('uaeEmpVisaExp').value = '2028-12-28'; document.getElementById('uaeEmpIloe').checked = true; document.getElementById('saveEmployeeBtn').click(); }); await page.waitForTimeout(500);
  ok(await page.evaluate(() => { const e = state.employees.find(x => x.id==='ae_e8'); return e.visaExpiry==='2028-12-28' && e.iloe===true && (__fsStore.companies.co_demo.employees.find(x => x.id==='ae_e8')||{}).visaExpiry==='2028-12-28'; }), 'saving the employee keeps the UAE fields (Administrator)');
  const before = await page.evaluate(() => state.vouchers.length);
  await page.evaluate(() => { payrollSubTab='statutory'; UAE_PAY.tab='gratuity'; UAE_PAY.asOf='2026-11-30'; render(); }); await page.waitForTimeout(250);
  await page.evaluate(() => document.getElementById('uaeEosbPost').click()); await page.waitForTimeout(500);
  ok(await page.evaluate(b => state.vouchers.length===b+1 && Math.abs(uaeEosbLiability('2026-11-30').total - uaeEosbBooked('2026-11-30')) < 1, before), 'Administrator books the gratuity top-up; provision then equals the liability');
  await page.evaluate(async () => { const e = state.employees.find(x => x.id==='ae_e8'); e.active = false; e.resignDate = '2026-11-30'; UAE_PAY.calc = { emp:'ae_e8', exit:'2026-11-30', leave:10, payFrom:'l_bank' }; await uaeSettleGratuity(); });
  await page.waitForTimeout(300);
  const s = await page.evaluate(() => { const f = state.fnfSettlements.find(x => x.employeeId==='ae_e8'), v = f && state.vouchers.find(x => x.id===f.voucherId); return f && { g:f.gratuity, days:f.gratuityDays, leave:f.leaveEncashment, bal:v && Math.abs(v.entries.reduce((a, e) => a + e.dr - e.cr, 0)) < 0.01, prov:v && v.entries.some(e => e.ledgerId==='ae_eosb' && e.dr > 0) }; });
  ok(s && s.g > 0 && s.leave===1000 && s.bal && s.prov, 'final settlement posts gratuity (from the provision) + leave salary in one balanced entry: ' + JSON.stringify(s));
  // a user cannot post
  await page.evaluate(() => { currentUser = { ...currentUser, role:'user', isAdmin:false }; });
  const n0 = await page.evaluate(() => state.vouchers.length);
  await page.evaluate(async () => { await uaePostEosbTrueUp('2026-12-31'); });
  ok(await page.evaluate(n => state.vouchers.length===n, n0), 'a normal user cannot post anything in the shared demo');

  // ---- 7. phone width
  await page.setViewportSize({ width:390, height:844 });
  for(const [lab, fn] of [['wps', () => { view='payroll'; payrollSubTab='statutory'; UAE_PAY.tab='wps'; render(); }], ['ifrs', () => { view='reports'; reportsSelected='balanceSheet'; render(); }]]){
    await page.evaluate(fn); await page.waitForTimeout(350);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `no sideways scroll on a phone (${lab})`);
    await page.screenshot({ path: `${OUT}/t_phone_${lab}.png` });
  }
  await page.setViewportSize({ width:1366, height:900 });

  // ---- 8. India company unchanged
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id==='c1')))); tourStep=-1; modal=null; view='reports'; reportsSelected='incomeStatement'; render(); });
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => /Schedule III/.test(document.getElementById('app').textContent) && !/Other Comprehensive Income/.test(document.getElementById('app').textContent)), 'Indian company keeps the Schedule III statements');
  await page.evaluate(() => { view='payroll'; payrollSubTab='statutory'; render(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => /PF ECR File/.test(document.getElementById('app').textContent) && !/WPS salary file/.test(document.getElementById('app').textContent) && [...document.querySelectorAll('[data-payroll-subtab]')].some(b => /Statutory Files/.test(b.textContent))), 'Indian company keeps the PF/ESI statutory files');
  ok(await page.evaluate(() => (/^h(6[2-9]|[7-9]\d)/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD))), 'build label h62 or later');
  const errs = errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
  ok(!errs.length, 'no script errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`h62 UAE payroll / IFRS / demo: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
