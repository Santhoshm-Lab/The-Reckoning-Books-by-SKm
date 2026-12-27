// h65 — Kenya and Botswana packs (Tax & Returns, Company Compliance, payroll, demo companies) + UAE upgrades.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out65'; fs.mkdirSync(OUT, { recursive:true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const fsz = v => v===null || typeof v==='boolean' ? 1 : typeof v==='number' ? 8 : typeof v==='string' ? Buffer.byteLength(v) + 1 : Array.isArray(v) ? v.reduce((s, x) => s + fsz(x), 0) : typeof v==='object' ? Object.entries(v).reduce((s, [k, x]) => x===undefined ? s : s + Buffer.byteLength(k) + 1 + fsz(x), 0) : 0;
(async () => {
  const { browser, page, errors } = await open((process.env.RB_FILE || '/home/claude/rb/index.html'), { viewport:{ width:1366, height:900 } });
  await page.clock.setFixedTime(new Date('2026-12-18T10:00:00Z')); // the demo books pay November's VAT from the 20th, so keep the date before it
  page.on('dialog', d => d.accept().catch(()=>{}));
  await page.evaluate(async () => {
    __fsStore.users = { u1:{ id:'u1', name:'Santhosh Kumar', username:'santhosh', role:'user', plan:'paid', planExpiry:'2027-12-01' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    window.__prints = []; printHTMLDocument = h => { window.__prints.push(h); }; window.__dl = []; uaeDownload = (n, t) => { window.__dl.push({ n, t }); };
    await loadFeatureFlags(); await loadCompanies(); });
  const docs = await page.evaluate(() => ({ ids:companies.map(c => c.id), ke:__fsStore.companies.co_kedemo, bw:__fsStore.companies.co_bwdemo }));
  for(const [k, d, name] of [['ke', docs.ke, 'Demo Trading Co. (Kenya Model)'], ['bw', docs.bw, 'Demo Trading Co. (Botswana Model)']]){
    ok(d && d.name===name && d.ownerId===null && docs.ids.includes(d.id), `${name} is created and shown to every user`);
    ok(fsz(d) < 850000, `${name} fits a Firestore document: ~${fsz(d)} bytes`);
  }
  ok(await page.evaluate(() => /co_kedemo/.test(RECOMMENDED_FIRESTORE_RULES) && /co_bwdemo/.test(RECOMMENDED_FIRESTORE_RULES)), 'recommended Firestore rules allow the two new demo ids');
  const enter = id => page.evaluate(async id => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id===id)))); tourStep=-1; modal=null; view='dashboard'; render(); }, id);

  // ================= KENYA =================
  await enter('co_kedemo'); await page.waitForTimeout(500);
  let t = await page.evaluate(() => [...document.querySelectorAll('#appSidebar .navtab')].map(b => b.dataset.tab));
  ok(t.includes('aftax') && t.includes('afcorp') && !t.includes('gst') && !t.includes('vat') && !t.includes('roc') && !t.includes('uaecorp'), 'Kenya company: Tax & Returns and Company Compliance replace GST/ROC: ' + t.filter(x => /tax|gst|vat|roc|corp/.test(x)).join(','));
  ok(await page.evaluate(() => isReadOnlyMode() && /KSh/.test(document.getElementById('app').textContent) && !/₹/.test(document.getElementById('app').textContent)), 'view-only for users; money in KSh, no ₹');
  await page.evaluate(() => goToTab('gst')); await page.waitForTimeout(300);
  ok(await page.evaluate(() => view==='aftax' && /Tax & Returns — Kenya/.test(document.querySelector('.masthead h1').textContent)), 'asking for GST opens Kenya Tax & Returns');
  await page.screenshot({ path: OUT + '/t_ke_home.png' });
  const ke = await page.evaluate(() => {
    const yrs = {}; state.vouchers.forEach(v => { const y = v.date.slice(0,4); yrs[y] = (yrs[y]||0) + 1; });
    const ps = afVatPeriods(14), p = ps.find(x => state.vouchers.some(v => v.afVatSettle===x.key)), r = afVatReturn(p), m = afVatLedgerMoves(p), s = state.vouchers.find(v => v.afVatSettle===p.key);
    const p20 = afVatPeriodFor('2020-06-15'), r20 = afVatReturn(p20);
    const fys = afFyList(), last = fys.filter(f => fyBoundsForLabel(f).end < aiToday()).slice(0, 2).map(f => { const e = afCtEstimate(f); return { f, tax:e.tax, booked:e.booked, rate:e.rate, paid:e.instPaid, ret:e.retDue }; });
    const neg = state.items.map(it => stockByWarehouseForItem(it).filter(x => x.qty < 0).length).reduce((a, b) => a + b, 0);
    const unbal = state.vouchers.filter(v => Math.abs(v.entries.reduce((a, e) => a + e.dr - e.cr, 0)) > 0.01).length;
    const cu = afVatRows('2024-01-01', '2026-11-30').filter(x => x.kind==='sale' && !x.cu).length, cu17 = afVatRows('2018-01-01','2018-12-31').filter(x => x.kind==='sale' && x.cu).length;
    const wht = afWhtRows(), whv = state.vouchers.filter(v => v.vat && v.vat.t==='whv').length;
    return { yrs, key:p.key, net:r.net, moves:m.net, settled:s.entries.filter(e => e.ledgerId==='l_vat_auth').reduce((a, e) => a + e.cr - e.dr, 0), out20:r20.L.stdReg.t + r20.L.stdUnreg.t, base20:r20.L.stdReg.v + r20.L.stdUnreg.v, last, neg, unbal, cu, cu17, wht:wht.length, whtUnpaid:wht.filter(x => !x.paid && x.v.date < '2026-11-01').length, whv, filed:Object.keys(afTax().filed).length,
      emp:state.employees.length, sv:state.salaryVouchers.length, items:state.items.length, wh:state.warehouses.length, fa:state.fixedAssets.length, log:afCorp().log.length, bo:afCorp().bos.length };
  });
  ok(['2017','2018','2019','2020','2021','2022','2023','2024','2025','2026'].every(y => ke.yrs[y] > 150) && ke.unbal===0, 'ten years of balanced vouchers 2017–2026: ' + JSON.stringify(ke.yrs));
  ok(Math.abs(ke.net - ke.moves) < 0.01 && Math.abs(ke.net - ke.settled) < 0.01, `VAT 3 return ${ke.key} equals the VAT ledgers and the settlement posted (${ke.net})`);
  ok(Math.abs(ke.out20 - ke.base20 * 0.14) < 2, 'Apr–Dec 2020 sales carry VAT at 14% (the COVID-19 rate)');
  ok(ke.cu===0 && ke.cu17===0, 'every sale since 1 Jan 2024 carries an eTIMS CU invoice number (none before)');
  ok(ke.whv > 100 && ke.wht >= 30 && ke.whtUnpaid===0, `withholding VAT on county sales (${ke.whv}) and withholding tax deductions (${ke.wht}) — all remitted`);
  ok(ke.last.length===2 && ke.last.every(x => x.rate===30 && x.tax > 0 && Math.abs(x.tax - x.booked) < 1 && x.paid > 0), 'corporation tax 30% booked as estimated, instalments paid: ' + JSON.stringify(ke.last));
  ok(ke.neg===0 && ke.items>=4 && ke.wh===3 && ke.fa===5 && ke.emp===8 && ke.sv > 600 && ke.filed > 100 && ke.log >= 18 && ke.bo===2, 'stock never negative; items, warehouses, assets, payroll, filed returns and company registers are filled');
  // VAT 3 screen, register, WHT, CT, other, settings
  await page.evaluate(() => { afUi.vt = 'vat'; render(); }); await page.waitForTimeout(250);
  ok(await page.evaluate(() => /VAT 3 return/.test(document.getElementById('app').textContent) && document.querySelectorAll('.af-ret tbody tr').length >= 14 && /Withholding VAT credits/.test(document.getElementById('app').textContent)), 'VAT 3 return screen with sales, purchases, imports, reverse charge and WHVAT credits');
  await page.screenshot({ path: OUT + '/t_ke_vat3.png' });
  await page.evaluate(() => document.querySelector('[data-af-csv="sales"]').click());
  ok(await page.evaluate(() => /^PIN of purchaser,Name of purchaser,ETR \/ CU invoice number/.test((window.__dl.pop() || {}).t || '')), 'VAT 3 sales schedule exports as CSV in the iTax column order');
  await page.evaluate(() => { afUi.vt = 'register'; render(); }); await page.waitForTimeout(200);
  ok(await page.evaluate(() => /Sales with an eTIMS CU number/.test(document.getElementById('app').textContent) && /100%/.test(document.querySelector('.uae-kpis').textContent)), 'eTIMS coverage shown (100% for the demo)');
  await page.evaluate(() => { afUi.vt = 'wht'; render(); }); await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.querySelectorAll('#afWCat option').length >= 9 && /Withholding register/.test(document.getElementById('app').textContent)), 'withholding tax form with the KRA rate table and the register');
  await page.evaluate(() => { afUi.vt = 'ct'; render(); }); await page.waitForTimeout(200);
  ok(await page.evaluate(() => /Instalment tax/.test(document.getElementById('app').textContent) && /Tax at 30%/.test(document.getElementById('app').textContent)), 'corporation tax computation and instalment schedule');
  await page.screenshot({ path: OUT + '/t_ke_ct.png' });
  await page.evaluate(() => { afUi.vt = 'other'; render(); }); await page.waitForTimeout(200);
  ok(await page.evaluate(() => /Turnover tax \(TOT\)/.test(document.getElementById('app').textContent) && /Monthly rental income tax/.test(document.getElementById('app').textContent)), 'TOT and monthly rental income tax');
  // compliance
  await page.evaluate(() => goToTab('roc')); await page.waitForTimeout(300);
  const kc = await page.evaluate(() => ({ view, ids:afCorpObligations().map(o => o.id), txt:document.getElementById('app').textContent }));
  ok(kc.view==='afcorp' && ['ar','bo-ok','afs','sbp','tcc','odpc','wiba','vat','paye','itr','p9'].every(x => kc.ids.includes(x)) && /CR29/.test(kc.txt), 'asking for ROC opens Kenya Company Compliance: CR29 annual return, BO register, permits, tax and payroll dates: ' + kc.ids.join(','));
  await page.screenshot({ path: OUT + '/t_ke_corp.png' });
  // payroll
  const kp = await page.evaluate(() => {
    const c = kePayCalc({ basic:100000, hra:20000, allowances:10000 }, '2026-11'), old = kePayCalc({ basic:50000 }, '2019-06');
    return { c, old, last:afPayRows('2026-11').map(x => ({ n:x.e.name, paye:x.paye, nssf:x.nssf, shif:x.shif, ahl:x.ahl })) };
  });
  // hand check: gross 130,000; NSSF 6% of 108,000 = 6,480; SHIF 2.75% = 3,575; AHL 1.5% = 1,950; taxable 130,000 − 6,480 − 3,575 − 1,950 = 117,995
  const tx = 24000*0.10 + 8333*0.25 + (117995-32333)*0.30, paye = Math.round((tx - 2400)*100)/100;
  ok(kp.c.nssfE===6480 && kp.c.shif===3575 && kp.c.ahlE===1950 && Math.abs(kp.c.taxable - 117995) < 0.01 && Math.abs(kp.c.paye - paye) < 0.02, `Kenya PAYE for KES 130,000 (Nov 2026): NSSF 6,480, SHIF 3,575, Housing Levy 1,950, PAYE ${kp.c.paye} (expected ${paye})`);
  ok(kp.old.nssfE===200 && kp.old.shifName==='NHIF' && kp.old.shif===1200 && kp.old.ahlE===0, 'historic rules apply to old payslips (2019: NSSF KES 200, NHIF band, no housing levy)');
  ok(kp.last.length >= 6 && kp.last.every(x => x.paye > 0 && x.nssf > 0 && x.shif >= 300 && x.ahl > 0), 'November 2026 payslips carry PAYE, NSSF, SHIF and Housing Levy');
  await page.evaluate(() => { view='payroll'; payrollSubTab='statutory'; AF_PAY.tab='returns'; AF_PAY.month='2026-11'; render(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => [...document.querySelectorAll('[data-payroll-subtab]')].some(b => /PAYE, NSSF, SHIF/.test(b.textContent)) && /P10 PAYE return/.test(document.getElementById('app').textContent) && !/PF ECR/.test(document.getElementById('app').textContent)), 'Payroll shows the Kenya returns tab (P10, NSSF, SHIF, Housing Levy) instead of PF/ESI');
  await page.screenshot({ path: OUT + '/t_ke_payroll.png' });
  await page.evaluate(() => document.querySelector('[data-afpay-csv="paye"]').click());
  ok(await page.evaluate(() => /^PIN of employee,Name,Residential status/.test((window.__dl.pop() || {}).t || '')), 'P10 CSV for iTax');
  await page.evaluate(() => { AF_PAY.tab='p9'; AF_PAY.year='2025'; render(); }); await page.waitForTimeout(200);
  await page.evaluate(() => { window.__prints = []; document.querySelector('[data-afpay-p9]').click(); });
  ok(await page.evaluate(() => /TAX DEDUCTION CARD \(P9A\) 2025/.test(window.__prints[0] || '') && (window.__prints[0].match(/<tr><td>[A-Z][a-z]{2} 2025</g) || []).length===12), 'P9A card for 2025 with 12 months');
  await page.evaluate(() => { const sv = state.salaryVouchers.find(x => x.month==='2026-11'); window.__prints = []; printPayslip(sv.id); });
  ok(await page.evaluate(() => { const h = window.__prints[0] || ''; return /KSh/.test(h) && /SHIF/.test(h) && /Affordable Housing Levy/.test(h) && /PAYE/.test(h) && !/>PF</.test(h) && !/₹/.test(h); }), 'Kenya payslip: PAYE, NSSF, SHIF, Housing Levy in KSh');
  // IFRS
  await page.evaluate(() => { activeFY='2025-26'; view='reports'; reportsSelected='balanceSheet'; render(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => { const d = uaeIfrsData(), t = document.getElementById('app').textContent; return /Statement of Financial Position \(IFRS\)/.test(t) && Math.abs(d.bs.assets - d.bs.eqLiab) < 0.01 && /Companies Act 2015/.test(t) && d.bs.stock > 0; }), 'IFRS Statement of Financial Position for Kenya, balanced, with inventories');
  ok(await page.evaluate(() => { reportsSelected='incomeStatement'; render(); return /Income tax expense — Kenya corporation tax/.test(document.getElementById('app').textContent); }), 'IFRS profit or loss names the Kenya corporation tax');

  // ================= BOTSWANA =================
  await enter('co_bwdemo'); await page.waitForTimeout(500);
  await page.evaluate(() => goToTab('vat')); await page.waitForTimeout(300);
  const bw = await page.evaluate(() => {
    const ps = afVatPeriods(10), p = ps.find(x => state.vouchers.some(v => v.afVatSettle===x.key)), r = afVatReturn(p), m = afVatLedgerMoves(p);
    const p21 = afVatPeriodFor('2021-06-15'), r21 = afVatReturn(p21);
    const fys = afFyList(), last = fys.filter(f => fyBoundsForLabel(f).end < aiToday()).slice(0, 2).map(f => { const e = afCtEstimate(f); return { f, tax:e.tax, booked:e.booked, rate:e.rate }; });
    return { view, mast:document.querySelector('.masthead h1').textContent, P:/P [\d,]+\.\d\d/.test(document.getElementById('app').textContent), per:p.label, len:(+p.to.slice(5,7) - +p.from.slice(5,7) + 12) % 12, net:r.net, moves:m.net, out21:r21.L.stdReg.t + r21.L.stdUnreg.t, base21:r21.L.stdReg.v + r21.L.stdUnreg.v, last,
      future:afCtRate('2026-27'), paye:bwPayCalc({ basic:40000 }, '2026-11', true).paye, payeOld:bwPayCalc({ basic:40000 }, '2025-11', true).paye, wht:afWhtRows().length };
  });
  ok(bw.view==='aftax' && /Botswana/.test(bw.mast) && bw.P, 'Botswana company: Tax & Returns in pula');
  ok(bw.len===1 && Math.abs(bw.net - bw.moves) < 0.01, `two-monthly VAT periods (category A): ${bw.per}, return equals the ledgers`);
  ok(Math.abs(bw.out21 - bw.base21 * 0.12) < 2, 'VAT at 12% before April 2022, 14% after');
  ok(bw.last.every(x => x.rate===22 && Math.abs(x.tax - x.booked) < 1) && bw.future===24.5, 'company tax 22% booked as estimated; 24.5% for years from 1 July 2026: ' + JSON.stringify(bw.last));
  // P40,000 a month = P480,000 a year: new table 74,050 + 27.5% × 80,000 = 96,050 → 8,004.17 a month; old table 13,050 + 25% × 324,000 = 94,050 → 7,837.50
  ok(Math.abs(bw.paye - 8004.17) < 0.02 && Math.abs(bw.payeOld - 7837.5) < 0.02, `Botswana PAYE on P40,000 a month: ${bw.paye} from July 2026 (27.5% band), ${bw.payeOld} before`);
  ok(bw.wht > 30, 'withholding on rent (5%) and non-resident management fees (15%)');
  await page.screenshot({ path: OUT + '/t_bw_home.png' });
  await page.evaluate(() => goToTab('roc')); await page.waitForTimeout(300);
  ok(await page.evaluate(() => { const ids = afCorpObligations().map(o => o.id); return view==='afcorp' && ['ar','agm','afs','trade','tcc','paye-an','itr'].every(x => ids.includes(x)) && /CIPA/.test(document.getElementById('app').textContent); }), 'Botswana Company Compliance: CIPA annual return, AGM, accounts, trade licence, tax dates');
  await page.evaluate(() => { view='payroll'; payrollSubTab='statutory'; AF_PAY.tab='exit'; AF_PAY.calc = { emp:'ab_e4', exit:'', leave:0, reason:'redundancy' }; render(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => /Severance benefit — 74 days/.test(document.getElementById('app').textContent)), 'severance for 67 months = 60 + 7×2 = 74 days');
  await page.screenshot({ path: OUT + '/t_bw_payroll.png' });

  // ================= create a Kenya company with the wizard =================
  await page.evaluate(() => { screen='gateway'; currentCompany=null; companyCreateModalOpen = true; coformStep = 1; coform = coBlankForm(); renderGateway(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.querySelectorAll('[data-co-country]').length>=5 && !!document.querySelector('[data-co-country="Kenya"]') && !!document.querySelector('[data-co-country="Botswana"]')), 'country chooser offers India, UAE, Kenya, Botswana and another country');
  await page.evaluate(() => document.querySelector('[data-co-country="Kenya"]').click()); await page.waitForTimeout(200);
  const w = await page.evaluate(() => ({ c:coform.country, cur:coform.currencyFormalName, sym:coform.currencySymbol, forms:coConstitutionList().slice(0,2) }));
  ok(w.c==='Kenya' && w.cur==='KES' && w.sym==='KSh' && /Private Limited/.test(w.forms[0]), 'choosing Kenya sets KES and Kenyan legal forms');
  await page.screenshot({ path: OUT + '/t_wizard.png' });
  const made = await page.evaluate(async () => {
    Object.assign(coform, { name:'Tausi Traders Ltd', constitution:'Private Limited Company (Ltd)', industry:'Retail', address:'Moi Avenue', city:'Nairobi', state:'Nairobi', email:'a@tausi.example', mobile:'+254700000001', signatoryName:'Amina', afPin:'P051111111A', afVatOn:true, afVatFrom:'2026-01-01', incorporationDate:'2020-05-04' });
    const bad = afCoValidateTax({ ...coform, afPin:'123' }), f = afCoCompanyFields(coform), led = afDefaultLedgers(RB_KE).map(l => l.id);
    return { bad:!!bad, f, led };
  });
  ok(made.bad && made.f.afPin==='P051111111A' && made.f.afVatOn && made.led.includes('l_vat_auth') && made.led.includes('l_whv') && made.led.includes('l_wht_pay'), 'the wizard checks the KRA PIN and the new company gets Kenyan VAT, WHVAT and withholding ledgers');

  // ================= UAE upgrades =================
  await enter('co_demo'); await page.waitForTimeout(500);
  await page.evaluate(() => { view='payroll'; payrollSubTab='statutory'; UAE_PAY.tab='leave'; UAE_PAY.asOf=''; render(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => /Annual leave & air-ticket liability/.test(document.getElementById('app').textContent) && /Overtime calculator/.test(document.getElementById('app').textContent) && document.querySelectorAll('.uae-pay-table tr').length > 5), 'UAE payroll: leave & air-ticket liability tab and overtime calculator');
  await page.screenshot({ path: OUT + '/t_uae_leave.png' });
  await page.evaluate(() => { view='uaecorp'; uaeUi.cc='home'; render(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => /Emiratisation/.test(document.getElementById('app').textContent) && /UBO cross-check/.test(document.getElementById('app').textContent)), 'UAE Company Compliance: Emiratisation tracker and UBO cross-check');
  ok(await page.evaluate(() => { const e = uaeCtEstimate('2025-26', { sbr:true }); return e.lossBf===0 && Math.abs(e.ct - e.booked) < 1; }), 'UAE corporate tax with loss carry-forward (none in the demo) still matches what is booked');
  await page.evaluate(() => { view='vat'; uaeUi.vt='ct'; render(); }); await page.waitForTimeout(250);
  ok(await page.evaluate(() => /Tax losses/.test(document.getElementById('app').textContent) && /Interest limitation/.test(document.getElementById('app').textContent)), 'UAE corporate tax screen: tax losses and return checklist');
  // India untouched
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id==='co_skdemo')))); tourStep=-1; modal=null; view='dashboard'; render(); }); await page.waitForTimeout(400);
  t = await page.evaluate(() => [...document.querySelectorAll('#appSidebar .navtab')].map(b => b.dataset.tab));
  ok(t.includes('gst') && t.includes('roc') && !t.includes('aftax') && !t.includes('afcorp'), 'India company still shows GST and ROC only');
  // phone
  await enter('co_kedemo'); await page.setViewportSize({ width:390, height:844 });
  for(const [lab, fn] of [['tax', () => { view='aftax'; afUi.vt='vat'; render(); }], ['corp', () => { view='afcorp'; afUi.cc='home'; render(); }], ['payroll', () => { view='payroll'; payrollSubTab='statutory'; AF_PAY.tab='returns'; render(); }]]){
    await page.evaluate(fn); await page.waitForTimeout(300);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `no sideways scroll on a phone (Kenya ${lab})`);
    await page.screenshot({ path: `${OUT}/t_phone_${lab}.png` });
  }
  ok(await page.evaluate(() => (/^h(6[5-9]|[7-9]\d)/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD))), 'build label h65 or later');
  const errs = errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
  ok(!errs.length, 'no script errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`h65 Kenya / Botswana / UAE: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
