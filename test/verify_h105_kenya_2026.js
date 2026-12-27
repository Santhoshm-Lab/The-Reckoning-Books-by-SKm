// h105 — Kenya: Finance Act 2026 tab (amnesty, KRA notices, IFMIS, payment-service fees, import declarations, eTIMS codes)
// and Payroll → 2026–27 checks (payslip re-check, minimum wage 1 May 2026, NSSF Year 5 limits only from Feb 2027).
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out105'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 0.011 : t);
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await page.clock.setFixedTime(new Date('2026-12-22T09:00:00Z'));
  page.on('dialog', d => d.accept().catch(() => {}));
  // ---- engines that must not move
  const E = await page.evaluate(() => ({ y4:keNssf(200000, '2026-12'), y4b:keNssf(200000, '2027-03'), p:kePayCalc({ basic:150000 }, '2026-12') }));
  ok(E.y4.lel === 9000 && E.y4.uel === 108000 && near(E.y4.e, 6480), `NSSF Year 4: 9,000 / 108,000, max 6,480 (got ${E.y4.e})`);
  ok(near(E.y4b.e, 6480), 'without Year 5 limits entered, Feb 2027+ keeps the Year 4 limits');
  ok(near(E.p.shif, 4125) && near(E.p.ahlE, 2250) && near(E.p.paye, 33526.85, 0.05), `KES 150,000: SHIF 4,125, AHL 2,250, PAYE ${E.p.paye} (published worked example 33,526.85)`);
  // ---- a Kenyan company
  await page.evaluate(async () => {
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Wanjiru Kamau', username:'wk', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    const L = [{ id:'l_bank', name:'Equity Bank', group:'bank', opening:5000000 }, { id:'l_cap', name:'Share Capital', group:'cap', opening:-5000000 },
      { id:'k_sales', name:'Sales', group:'sales', opening:0 }, { id:'k_merch', name:'Merchant Fees (card processing)', group:'iexp', opening:0 }, { id:'k_bank', name:'Bank Charges', group:'iexp', opening:0 }, { id:'k_stock', name:'Purchases — imported goods', group:'purch', opening:0 },
      { id:'k_cty', name:'County Government of Nakuru', group:'sundeb', opening:0, gstin:'P051111111A' }, { id:'k_c1', name:'Mombasa Traders Ltd', group:'sundeb', opening:0, gstin:'P051234567X' }, { id:'k_sup', name:'Shenzhen Parts Co', group:'sundcr', opening:0 },
      { id:'k_paye', name:'PAYE Payable', group:'duties', opening:0 }];
    const V = [
      { id:'s1', date:'2026-09-15', type:'Sales', narration:'Invoice 201', entries:[{ ledgerId:'k_cty', dr:116000, cr:0 }, { ledgerId:'k_sales', dr:0, cr:100000 }, { ledgerId:'l_vat_out', dr:0, cr:16000 }], vat:{ t:'std' } },
      { id:'s2', date:'2026-10-15', type:'Sales', narration:'Invoice 202', entries:[{ ledgerId:'k_cty', dr:58000, cr:0 }, { ledgerId:'k_sales', dr:0, cr:50000 }, { ledgerId:'l_vat_out', dr:0, cr:8000 }], vat:{ t:'std', cu:'KRACU0100000202' } },
      { id:'s3', date:'2026-10-20', type:'Sales', narration:'Invoice 203', entries:[{ ledgerId:'k_c1', dr:58000, cr:0 }, { ledgerId:'k_sales', dr:0, cr:50000 }, { ledgerId:'l_vat_out', dr:0, cr:8000 }], vat:{ t:'std' } },
      { id:'s0', date:'2025-11-10', type:'Sales', narration:'Invoice 150', entries:[{ ledgerId:'k_c1', dr:232000, cr:0 }, { ledgerId:'k_sales', dr:0, cr:200000 }, { ledgerId:'l_vat_out', dr:0, cr:32000 }], vat:{ t:'std', cu:'KRACU0100000150' } },
      { id:'p0', date:'2025-12-31', type:'Journal', narration:'December PAYE', entries:[{ ledgerId:'k_bank', dr:0, cr:0 }, { ledgerId:'l_bank', dr:50000, cr:0 }, { ledgerId:'k_paye', dr:0, cr:50000 }] },
      { id:'m1', date:'2026-06-20', type:'Payment', narration:'Card fees June', entries:[{ ledgerId:'k_merch', dr:4000, cr:0 }, { ledgerId:'l_bank', dr:0, cr:4000 }] },
      { id:'m2', date:'2026-08-20', type:'Payment', narration:'Card fees August', entries:[{ ledgerId:'k_merch', dr:6000, cr:0 }, { ledgerId:'l_bank', dr:0, cr:6000 }] },
      { id:'b1', date:'2026-08-21', type:'Payment', narration:'Bank charges August', entries:[{ ledgerId:'k_bank', dr:1500, cr:0 }, { ledgerId:'l_bank', dr:0, cr:1500 }] },
      { id:'i1', date:'2026-10-02', type:'Purchase', narration:'Import of spare parts', entries:[{ ledgerId:'k_stock', dr:500000, cr:0 }, { ledgerId:'l_vat_in', dr:80000, cr:0 }, { ledgerId:'k_sup', dr:0, cr:580000 }], vat:{ t:'imp_goods' } },
      { id:'i0', date:'2026-08-02', type:'Purchase', narration:'Import before September', entries:[{ ledgerId:'k_stock', dr:100000, cr:0 }, { ledgerId:'l_vat_in', dr:16000, cr:0 }, { ledgerId:'k_sup', dr:0, cr:116000 }], vat:{ t:'imp_goods' } } ];
    const emp = [{ id:'e1', name:'Otieno Ouma', pan:'A001111111B' }, { id:'e2', name:'Achieng Wafula', pan:'A002222222C' }];
    const SV = [ { id:'sv1', employeeId:'e1', month:'2026-11', basic:150000, hra:0, allowances:0, bonus:0, pf:6480, esi:4125, pt:2250, tds:33526.85, employerPF:6480, employerESI:2250, generatedAt:'2026-11-30T10:00:00Z' },
      { id:'sv2', employeeId:'e2', month:'2026-11', basic:15000, hra:0, allowances:0, bonus:0, pf:4320, esi:412.5, pt:225, tds:0, employerPF:4320, employerESI:225, generatedAt:'2026-11-30T10:00:00Z' } ];
    __fsStore.companies = __fsStore.companies || {};
    __fsStore.companies.co_ke5 = { id:'co_ke5', name:'Nakuru Supplies Ltd', constitution:'Private Limited Company (Ltd)', country:RB_KE, state:'Nakuru', ownerId:'u1', fyStart:'2026-01-01', booksFrom:'2025-01-01', currencySymbol:'KSh', currencyFormalName:'KES', afPin:'P051999999Z', afVatOn:true, afEtimsCu:'KRACU0100000', incorporationDate:'2019-03-01', ledgers:L, vouchers:V, employees:emp, salaryVouchers:SV, afTax:{}, afCorp:{ profile:{ legalForm:'Private Limited Company (Ltd)', incorporationDate:'2019-03-01' } } };
    await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id === 'co_ke5')))); tourStep = -1; modal = null;
  });
  await page.waitForTimeout(300);
  const R = await page.evaluate(async () => {
    const tabs = afTaxTabs().map(t => t[0]);
    const A = k105Amnesty(), G = k105Ifmis(), P = k105Psp(), I = k105Imports(), iss = k105Issues();
    const V = k87Validate('2026-01-01', '2026-12-31'), merchJun = V.rows.find(x => x.v.id==='m1'), merchAug = V.rows.find(x => x.v.id==='m2'), bankAug = V.rows.find(x => x.v.id==='b1');
    view = 'aftax'; afUi.vt = 'home'; render(); const home = document.querySelector('.k105-home') ? document.querySelector('.k105-home').textContent : '';
    afUi.vt = 'fa26'; render(); const html = document.getElementById('app').innerHTML;
    // record a KRA assessment
    document.getElementById('k105NT').value = 'asm'; document.getElementById('k105ND').value = '2026-12-10'; document.getElementById('k105NR').value = 'KRA2026ASM1';
    document.querySelector('[data-k105-act="nadd"]').click(); await new Promise(r => setTimeout(r, 300));
    const n1 = k105Notices()[0];
    k105().notices.push({ id:'n2', type:'prefill', date:'2027-01-31' }); const n2 = k105Notices()[1];
    const cal = afCorpObligations().filter(x => /^k105n-/.test(x.id)).map(x => x.due);
    // declaration recorded for the import
    const inp = document.querySelector('[data-k105-imp="i1"]'); inp.value = 'CN-EXP-2026-0099'; inp.dispatchEvent(new Event('change', { bubbles:true })); await new Promise(r => setTimeout(r, 300));
    const I2 = k105Imports();
    // untick the county → no IFMIS issue
    const gb = document.querySelector('[data-k105-gov="k_cty"]'); const govChecked = gb && gb.checked; gb.checked = false; gb.dispatchEvent(new Event('change', { bubbles:true })); await new Promise(r => setTimeout(r, 300));
    const G2 = k105Ifmis(); k105().gov.k_cty = true; await afSaveTax();
    const chat = [aiChatAnswer('when does the tax amnesty end').text, aiChatAnswer('IFMIS government invoices').text, aiChatAnswer('kenya minimum wage').text];
    const einv = EINV_REGS.Kenya.dates.map(d => d[0]);
    return { tabs, A:{ open:A.open, days:A.days, books:A.booksPrincipal }, gMiss:G.missing.map(x => x.v.id), gRows:G.rows.length, pRows:P.rows.map(x => x.v.id), pMiss:P.missing.length, iRows:I.rows.map(x => x.v.id), iMiss:I.missing.length, iMiss2:I2.missing.length, issues:iss.length,
      merchJun:merchJun && merchJun.need, merchAug:merchAug && merchAug.need, bankAug:bankAug && bankAug.ex, home, hasAmn:/Tax amnesty — Tax Procedures Act s.37E/.test(html), amnAuto:/the waiver is automatic: no application is needed/.test(html) && /Apply for a payment plan on iTax/.test(html) && /Amnesty certificate no\./.test(html), amnOld:/Apply for the waiver|Waiver application/.test(html), hasTT:/eTIMS tax-type codes/.test(html), rupee:html.includes('₹'),
      n1due:n1 && n1.due, n2due:n2 && n2.due, cal, govChecked, gMiss2:G2.missing.length, chat, einv };
  });
  ok(R.tabs.includes('fa26'), 'Kenya tax screen has the Finance Act 2026 tab');
  ok(R.A.open && R.A.days === 9 && near(R.A.books, 50000 + 32000, 1), `amnesty open, 9 days left on 22 Dec 2026, books show the tax owed at 31 Dec 2025 (got ${R.A.books})`);
  ok(R.gMiss.length === 1 && R.gMiss[0] === 's1' && R.gRows === 2, 'IFMIS: the county invoice without a CU number is flagged; the one with a CU number is fine; the private customer is ignored');
  ok(R.govChecked && R.gMiss2 === 0, 'unticking a customer as government clears the IFMIS warning');
  ok(R.pRows.join() === 'm2' && R.pMiss === 1, 'payment-service fees: only the fee after 1 Jul 2026 is listed and needs an eTIMS invoice');
  ok(R.merchJun === 0 && R.merchAug === 6000 && R.bankAug === 1500, `KRA validation: June card fees still exempt, August card fees need eTIMS, bank charges stay exempt (${R.merchJun}/${R.merchAug}/${R.bankAug})`);
  ok(R.iRows.join() === 'i1' && R.iMiss === 1 && R.iMiss2 === 0, 'imports from 1 Sep 2026 need the exporter’s declaration; recording it clears the warning');
  ok(R.issues >= 4 && /amnesty/i.test(R.home), 'tax overview shows the Finance Act 2026 action list');
  ok(R.hasAmn && R.hasTT && !R.rupee, 'tab renders the amnesty, eTIMS codes and no ₹');
  ok(R.amnAuto && !R.amnOld && /automatically/.test(R.chat[0]), 'amnesty: the waiver is automatic once the principal is paid; only a payment plan needs an application');
  ok(R.n1due === '2027-01-09' && R.n2due === '2027-03-31', `notice deadlines: objection 30 days (${R.n1due}), pre-filled return 2 months (${R.n2due})`);
  ok(R.cal.includes('2027-01-09'), 'notice deadline is on the compliance calendar');
  ok(/31 Dec 2026/.test(R.chat[0]) && /IFMIS/.test(R.chat[1]) && /18,047.40/.test(R.chat[2]), 'AI answers amnesty, IFMIS and minimum wage');
  ok(R.einv.includes('2026-08-31') && R.einv.includes('2026-07-01'), 'e-invoicing hub lists the 2026 eTIMS dates');
  await page.screenshot({ path:`${OUT}/after_fa26.png`, fullPage:false });
  // ---- payroll
  const Q = await page.evaluate(async () => {
    view = 'payroll'; payrollSubTab = 'statutory'; AF_PAY.tab = 'k105'; render(); await new Promise(r => setTimeout(r, 200));
    const html = document.getElementById('app').innerHTML, C = k105PayCheck('2026-11');
    const chip = !!document.querySelector('[data-afpay-tab="k105"].active');
    // NSSF Year 5 entered
    k105().pay.lel = 10000; k105().pay.uel = 130000; k105().pay.from = '2027-02';
    const y5 = keNssf(200000, '2027-03'), y4 = keNssf(200000, '2027-01'), y4dec = keNssf(200000, '2026-12');
    k105().pay.from = '2026-06'; const early = keNssf(200000, '2026-12');
    AF_PAY.tab = 'returns'; render(); const back = !!document.querySelector('[data-afpay-tab="k105"]') && !!document.querySelector('[data-afpay-tab="returns"].active');
    return { chip, has:/Payslip check — Nov 2026/.test(html), bad:C.bad.map(r => r.x.e.name), low:C.low.map(r => r.x.e.name), mw:C.mw.amt, y5:y5.e, y4:y4.e, y4dec:y4dec.e, early:early.e, back, rupee:html.includes('₹') };
  });
  ok(Q.chip && Q.has && !Q.rupee, 'Payroll → 2026–27 checks opens (no ₹)');
  ok(Q.bad.length === 1 && Q.bad[0] === 'Achieng Wafula', `payslip with old NSSF/levy figures is flagged; the correct one passes (${Q.bad.join()})`);
  ok(Q.low.length === 1 && Q.low[0] === 'Achieng Wafula' && near(Q.mw, 18047.40), 'basic pay below the city minimum wage (KES 18,047.40) is flagged');
  ok(near(Q.y5, 7800) && near(Q.y4, 6480) && near(Q.y4dec, 6480), `Year 5 limits apply only from the month entered (${Q.y5} / ${Q.y4})`);
  ok(near(Q.early, 6480), 'Year 5 limits never apply before February 2027');
  ok(Q.back, 'other payroll tabs still work');
  await page.evaluate(() => { k105().pay = {}; view = 'payroll'; payrollSubTab = 'statutory'; AF_PAY.tab = 'k105'; render(); });
  await page.screenshot({ path:`${OUT}/after_payroll.png`, fullPage:false });
  // ---- other countries untouched
  const O = await page.evaluate(async () => { await ensureSkDemoCompany(); await loadCompanies(); const c = companies.find(x => x.id==='co_ghdemo') || companies.find(x => x.country===RB_GH); if(!c) return { skip:true };
    await enterCompanyApp(JSON.parse(JSON.stringify(c))); return { tabs:afTaxTabs().map(t => t[0]) }; });
  ok(O.skip || !O.tabs.includes('fa26'), 'Ghana has no Kenya Finance Act tab');
  ok(clean(errors).length === 0, 'No page errors: ' + clean(errors).slice(0, 3).join(' | '));
  console.log(`h105 Kenya 2026: ${pass} passed, ${fail} failed`); await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
