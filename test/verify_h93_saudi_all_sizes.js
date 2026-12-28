// h93 — Saudi Arabia for every business size: Hijri Zakat year, estimated Zakat, full Zakat base and consolidation,
// tax depreciation, deferred tax, WHT credit, hydrocarbon rates, transfer pricing, minimum top-up tax, VAT groups, excise,
// portal files, leave / sick tiers / overtime / absences, iqamas, Nitaqat points, expat levy, freelancers, POS receipt.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true }; await ensureSkDemoCompany(); await loadCompanies(); });
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_sademo')))); tourStep = -1; modal = null; });
  const viewTxt = (v, sub) => page.evaluate(([v, sub]) => { view = v; if(v==='aftax') afUi.vt = sub; if(v==='afcorp') afUi.cc = sub; if(v==='payroll'){ payrollSubTab = 'statutory'; AF_PAY.tab = sub || 'returns'; } render(); return document.getElementById('app').textContent.replace(/\s+/g, ' '); }, [v, sub]);
  ok(await page.evaluate(() => currentCompany.demoVersion>=2 && (/^h9[3-9]/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD))), 'Build h93 and Saudi demo version 2');
  // Hijri
  const hj = await page.evaluate(() => { const a = saHijri('2025-06-26'), b = saHijriBounds(1447), ar = ['2024-03-11','2025-06-26','2026-12-11'].map(d => { const x = saHijri(d), y = saHijriArith(d); return Math.abs((x.y * 354 + x.m * 29.5 + x.d) - (y.y * 354 + y.m * 29.5 + y.d)) <= 2; }); return { a, b, ar, s:saHijriStr('2026-12-11') }; });
  ok(hj.a.y===1447 && hj.a.m===1 && hj.a.d===1 && hj.b.start==='2025-06-26' && hj.b.end > '2026-06-10' && hj.b.end < '2026-06-20', `Umm al-Qura: 1 Muharram 1447 = 26 Jun 2025; 1447 AH ends ${hj.b.end}`);
  ok(hj.ar.every(Boolean) && /1448 AH/.test(hj.s), 'Arithmetic fallback agrees within two days; Hijri date text ' + hj.s);
  const hy = await page.evaluate(() => { currentCompany.saHijri = true; const ys = saYears(), ly = saLastYear(), e = afCtEstimate(ly), n = uaeFyName(ly), b = saBounds(ly); currentCompany.saHijri = false; return { all:ys.every(saIsH), ly, z:e.zRate, due:e.retDue, end:b.end, n, zk:e.zakat }; });
  ok(hy.all && hy.ly==='H1447' && hy.z===2.5 && hy.due > hy.end && /1447 AH/.test(hy.n) && hy.zk > 0, `Hijri Zakat year: ${hy.n} at 2.5%, Zakat ${hy.zk}, due ${hy.due}`);
  // income tax adjustments: tax depreciation pools and end-of-service paid basis
  const td = await page.evaluate(() => { const r = saTdRun([1, 2], { 3:{ rv0:0, add:{ 1:100000 }, disp:{} } }); return { d1:r.dep[1], c1:r.rv[1], d2:r.dep[2] }; });
  ok(td.d1===12500 && td.c1===37500 && td.d2===21875, 'Art. 17 pool: 50% of additions this year and last; group 3 at 25%');
  const ct = await page.evaluate(() => ['2019-20','2022-23','2024-25','2025-26'].map(fy => { const e = afCtEstimate(fy); return { fy, cit:e.cit, bc:e.bookedCit, z:e.zakat, bz:e.bookedZk, chk:Math.abs(e.citAdj - (e.adj + e.bookDep - e.taxDep + e.gain + e.eosExp - e.eosPaid)) < 0.05, td:e.taxDep, bd:e.bookDep }; }));
  ok(ct.every(x => x.chk && x.td > 0 && x.bd > 0), 'Adjusted taxable profit = Zakat profit + book depreciation − tax depreciation + end-of-service charged − paid');
  ok(ct.every(x => Math.abs(x.cit - x.bc) < 2 && Math.abs(x.z - x.bz) < 2), 'Demo books the same Zakat and income tax as the screen, every year: ' + ct.map(x => `${x.fy} ${x.cit}/${x.bc}`).join(', '));
  const rates = await page.evaluate(() => { const co = currentCompany, k = { ...co }, run = c => { Object.assign(co, c); const e = afCtEstimate('2025-26'); Object.keys(co).forEach(x => delete co[x]); Object.assign(co, k); return e; };
    const oil = run({ saCitType:'oil85' }), gas = run({ saCitType:'gas' }), std = afCtEstimate('2025-26'); afTax().saWhtCr = { '2025-26':10000 }; const w = afCtEstimate('2025-26'); delete afTax().saWhtCr;
    return { oil:[oil.citRate, oil.citSharePct, Math.abs(oil.cit - Math.max(0, oil.citBase) * 0.85) < 1], gas:gas.citRate, std:std.citRate, wn:w.citNet, wc:w.cit, wp:w.payable, wz:w.zakat }; });
  ok(rates.oil[0]===85 && rates.oil[1]===100 && rates.oil[2] && rates.gas===30 && rates.std===20, 'Hydrocarbon 85% on the whole income, natural gas 30%, standard 20%');
  ok(Math.abs(rates.wn - (rates.wc - 10000)) < 0.01 && Math.abs(rates.wp - (rates.wn + rates.wz)) < 0.01, 'Tax withheld from the company’s income is credited against income tax');
  // full Zakat base, consolidation, estimated Zakat
  const zb = await page.evaluate(() => { const fy = '2025-26', e0 = afCtEstimate(fy); saZkMan(fy).add.push({ label:'Government grant', amt:1000000 }); const e1 = afCtEstimate(fy); saZkMan(fy).add = [];
    state.ledgers.push({ id:'t_inv', name:'Investment in Riyadh Logistics Co.', group:'inv', opening:500000 }); const e2 = afCtEstimate(fy); saZkInvMap().t_inv = 'nd'; const e3 = afCtEstimate(fy); state.ledgers.pop(); delete saZkInvMap().t_inv;
    const C = saZkCons(); C.on = true; C.subs = [{ name:'Sub A', cr:'7000000001', base:2000000 }]; const e4 = afCtEstimate(fy); C.on = false; C.subs = [];
    currentCompany.saZakatMethod = 'estimated'; const e5 = afCtEstimate(fy); delete currentCompany.saZakatMethod;
    return { m:e0.Z.method, d1:r2(e1.Z.equityBase - e0.Z.equityBase), inv:e2.Z.inv, d2:r2(e0.Z.equityBase - e2.Z.equityBase), nd:e3.Z.invNd, d3:r2(e3.Z.equityBase - e0.Z.equityBase), g:r2(e4.groupBase - e0.Z.base), dz:r2(e4.zakat - e0.zakat), zr:e0.zRate, est:e5.EZ, ez:e5.zakat, sp:e5.saudiPct }; });
  ok(zb.d1===1000000 && zb.inv===500000 && zb.d2===500000 && zb.nd===500000 && Math.abs(zb.d3) < 0.01, 'Zakat base: extra additions; deductible vs trading investments');
  ok(zb.g===2000000 && Math.abs(zb.dz - 2000000 * 0.75 * zb.zr / 100) < 1, 'Consolidated Zakat adds wholly owned subsidiaries’ bases');
  ok(Math.abs(zb.est.calc - (zb.est.sales / 8 + zb.est.sales * 0.15)) < 1 && Math.abs(zb.ez - Math.max(500, zb.est.base * zb.sp / 100 * 0.025)) < 1, `Estimated Zakat: sales ÷ 8 + 15%, 2.5%, at least SAR 500 (${zb.ez})`);
  // deferred tax
  const dt = await page.evaluate(async () => { const fy = '2025-26', a = saDeferredTax(fy), adj0 = afCtEstimate(fy).adj; await saPostDt(fy); const b = saDeferredTax(fy), adj1 = afCtEstimate(fy).adj; return { a, b, adj0, adj1, f:Math.abs(a.net - (a.dtl - a.dta)) < 0.01 }; });
  ok(dt.f && dt.a.share===25 && dt.a.rate===20 && dt.a.eosBal > 0 && Math.abs(dt.b.delta) < 1 && Math.abs(dt.adj0 - dt.adj1) < 1, `Deferred tax (IAS 12) on the 25% share: net ${dt.a.net}, booked, profit for Zakat unchanged`);
  // VAT group, portal files
  const vg = await page.evaluate(() => { const p = afVatPeriods(12).find(x => x.key==='2026-07'), r0 = afVatReturn(p); currentCompany.saVatGroup = true; afTax().saGrpMembers = ['as_c1']; const r1 = afVatReturn(p), ch = afVatChecks(r1).map(c => c.key); currentCompany.saVatGroup = false; afTax().saGrpMembers = []; return { o0:r0.output, o1:r1.output, g:r1.rows.filter(x => x.grp).length, ch }; });
  ok(vg.g > 0 && vg.o1 < vg.o0 && vg.ch.includes('grpvat'), 'VAT group: supplies to a member are disregarded and VAT charged on them is flagged');
  const pf = await page.evaluate(() => { const r = afVatReturn(afVatPeriods(12).find(x => x.key==='2026-07')), rows = saVatPortalRows(r), b6 = rows.find(x => x[0]==='6'), b16 = rows.find(x => x[0]==='16'); return { n:rows.length, h:rows[0].join('|'), b6:Math.abs(b6[2] + b6[3] - r.box.b6.v) < 1, b16:b16[4]===r.net, w:saWhtMonthCsv('2026-10').split('\n'), m:afPayCsv('mudad', '2026-09').split('\n'), g:afPayCsv('gosiwage', '2026-09').split('\n') }; });
  ok(pf.n===17 && /Adjustment/.test(pf.h) && pf.b6 && pf.b16, 'ZATCA return sheet: boxes 1–16 with amount, adjustment and VAT columns');
  ok(pf.w.length > 1 && /Beneficiary name/.test(pf.w[0]) && /15%/.test(pf.w.join()), 'Monthly withholding return data (royalty 15%)');
  ok(/Bank code/.test(pf.m[0]) && /RJHI/.test(pf.m[1]) && /,OK$/.test(pf.m[1]) && /Contribution wage/.test(pf.g[0]) && pf.g.length > 5, 'Mudad file with bank codes from the IBAN; GOSI wage file');
  // excise
  const ex = await page.evaluate(() => { const a = saExc(); a.push({ id:'x1', date:'2026-03-10', cat:'sw_high', qty:1000, price:3 }, { id:'x2', date:'2026-03-12', cat:'tobacco', qty:100, price:20 }, { id:'x3', date:'2025-06-01', cat:'sw_mid', qty:100, price:3 }, { id:'x4', date:'2026-03-15', cat:'sw_mid', qty:500, price:2 });
    const M = saExcMonths(), m3 = M.find(m => m.mk==='2026-03'), m6 = M.find(m => m.mk==='2025-06'), F = rbIntlStatutoryChecks({ bounds:{} }).map(x => x.category), ob = afCorpObligations().filter(o => o.id==='excise').length; a.length = 0; return { t3:m3.tax, d3:m3.due, t6:m6.tax, d6:m6.due, F, ob }; });
  ok(ex.t3===1090 + 2000 + 395 && ex.d3==='2026-04-30' && ex.t6===150 && ex.d6==='2025-07-15', 'Excise: sugar tiers SAR 1.09 / 0.79 a litre from 2026, tobacco 100%, return by the end of the next month');
  ok(ex.F.includes('Excise Return Overdue') && ex.ob > 0, 'Unfiled excise returns reach the audit checks and the compliance calendar');
  // expat levy
  const lv = await page.evaluate(async () => { const r = [saLevyRate(2026, 3, 4), saLevyRate(2026, 5, 2), saLevyRate(2019, 1, 0), saLevyRate(2017, 3, 0)], m = saLevyMonth('2026-11'), pre = ledgerBalanceAsOf('l_levy_pre', '2026-11-30');
    const C = saLevyCfg(); C.small = true; const s = saLevyMonth('2026-11'); C.small = false; const d0 = saLevyMonth('2026-12'); await saPostLevy('2026-12'); return { r, m, pre, s, d0, d1:saLevyMonth('2026-12') }; });
  ok(lv.r.join()==='700,800,600,0', 'Levy SAR 800 when expatriates outnumber Saudis, SAR 700 otherwise (600 / 500 in 2019)');
  ok(lv.m.rate===700 && lv.m.ex===3 && lv.m.isPosted && lv.pre > 0, `Demo: levy paid in advance and released monthly (prepaid left ${lv.pre})`);
  ok(lv.s.exempt===3 && lv.s.amt===0 && !lv.d0.isPosted && lv.d1.isPosted, 'Small-establishment exemption; posting a month’s levy');
  // Nitaqat
  const nq = await page.evaluate(() => { const N = saNitaqat(); return { N, w1:saNitW({ saNat:'saudi' }, { basic:3000, hra:500 }).sa, w2:saNitW({ saNat:'saudi', saNit:'disabled' }, {}).sa, w3:saNitW({ saNat:'expat', saNit:'counts' }, {}).sa, w4:saNitW({ saNat:'expat' }, {}).ex }; });
  ok(nq.w1===0.5 && nq.w2===4 && nq.w3===1 && nq.w4===1, 'Nitaqat points: below SAR 4,000 = ½, disability = 4, counted expatriate = 1');
  ok(nq.N.M.length===6 && nq.N.has && /green|Platinum|Red/i.test(nq.N.bandName), `Nitaqat 6-month average ${nq.N.avg}% → ${nq.N.bandName}${nq.N.need ? `, ${nq.N.need} more Saudi(s) for the next band` : ''}`);
  // leave, sick tiers, overtime, payroll run
  const lb = await page.evaluate(() => { const E = id => state.employees.find(e => e.id===id), b8 = saLeaveBal(E('as_e8'), '2026-12-11'), b1 = saLeaveBal(E('as_e1'), '2026-12-11'), a4 = saAttFor(E('as_e4'), '2026-12'), a6 = saAttFor(E('as_e6'), '2026-12');
    payrollMonth = '2026-12'; const p4 = proratedSalaryFigures(E('as_e4'), 31, 31), p6 = proratedSalaryFigures(E('as_e6'), 31, 31); return { b8, b1, a4, a6, p4, p6 }; });
  ok(lb.b8.ent===21 && lb.b8.taken===7 && lb.b8.open===10 && lb.b8.bal > 20 && lb.b1.ent===30, `Annual leave: 21 days (30 after 5 years); balance ${lb.b8.bal}`);
  ok(lb.a4.full===2 && lb.a4.p75===3 && Math.abs(lb.a4.sickDed - 3 * lb.a4.daily * 0.25) < 0.05, 'Sick leave: days 31+ in 12 months at 75% pay');
  ok(Math.abs(lb.a4.otPay - 12 * lb.a4.otRate) < 0.05 && lb.a4.otRate > lb.a4.wage / 240 && lb.a6.absDed===lb.a6.daily, 'Overtime at hourly wage + 50% of basic; absence = one day’s wage');
  ok(Math.abs(lb.p4.bonus - lb.a4.otPay) < 0.05 && Math.abs(lb.p4.netPay - (lb.p4.gross - lb.p4.totalDed)) < 0.05 && lb.p6.otherDeductions >= lb.a6.ded - 0.01, 'Payroll run picks up overtime, absences and reduced sick pay');
  // compliance: iqamas, TP, freelancer
  const co = await page.evaluate(() => { const ids = afCorpObligations().map(o => o.id), st = saTpStatus('2025-26'), p = afCorp().profile, was = p.legalForm; p.legalForm = 'Freelancer (freelance document)'; const f = afCorpObligations().map(o => o.id); p.legalForm = was; return { ids, st:{ tot:st.tot, tpdf:st.tpdf, lf:st.lf, kinds:Object.keys(st.T[0].by) }, f, forms:AF_CFG[RB_SA].forms }; });
  ok(co.ids.includes('iq-as_e6') && co.ids.includes('tpdf'), 'Compliance: iqama renewal for an employee, transfer pricing disclosure form');
  ok(co.st.tpdf && !co.st.lf && co.st.tot > 0 && co.st.kinds.includes('Services received'), `Related party (Pune Tech): ${co.st.tot} of services — disclosure form yes, local file no`);
  ok(co.f.includes('freelance') && co.f.includes('flvat') && !co.f.includes('qawaem') && !co.f.includes('cr') && co.forms.some(x => /Freelancer/.test(x)), 'Freelancer: freelance document renewal and VAT threshold; no CR or Qawaem duties');
  // minimum top-up tax
  const dm = await page.evaluate(() => { const fy = '2025-26', t = afTax(); t.saDmttScope = { on:true }; Object.assign(saDmttIn(fy), { income:10000000, covered:500000, payroll:1000000, tangible:2000000 }); const d = saDmtt(fy); delete t.saDmttScope; delete t.saDmtt; return d; });
  ok(Math.abs(dm.sbie - 236000) < 1 && Math.abs(dm.topup - 976400) < 1 && !dm.applies, 'Minimum top-up tax: 15% − ETR on profit after the 9.2% / 7.2% carve-out (preview before 2027)');
  // invoices: Hijri date, POS receipt
  const inv = await page.evaluate(() => { const v = state.vouchers.filter(x => x.type==='Sales' && x.date >= '2026-10-01' && /Showroom sales/.test(x.narration || '')).pop(), nar = v.narration; const a4 = afTaxInvoiceHtml(v); v.narration = 'POS Quick Sale'; const rc = invoiceHTMLForVoucher(v.id); currentCompany.saPos80 = false; const full = invoiceHTMLForVoucher(v.id); delete currentCompany.saPos80; v.narration = nar; return { a4:/sa-hij/.test(a4) && /AH/.test(a4), rc, full:/uae-inv/.test(full || '') }; });
  ok(inv.a4, 'Tax invoice shows the Hijri date');
  ok(/80mm/.test(inv.rc) && /Simplified Tax Invoice/.test(inv.rc) && /<svg/.test(inv.rc) && /AH/.test(inv.rc) && inv.full, 'POS sale prints an 80 mm simplified invoice with the QR code (A4 when turned off)');
  // screens
  let t = await viewTxt('aftax', 'ct'); ok(/Adjusted taxable profit \(income tax\)/.test(t) && /Zakat base details/.test(t) && /Estimated Zakat/.test(t) && /consolidated Zakat return/.test(t), 'Zakat & income tax screen: adjustments, base details, consolidation, estimated Zakat');
  t = await viewTxt('aftax', 'ctx'); ok(/Tax depreciation/.test(t) && /Deferred tax \(IAS 12\)/.test(t) && /Movement to book/.test(t), 'Tax depreciation & deferred tax screen');
  t = await viewTxt('aftax', 'tp'); ok(/Related parties and controlled transactions/.test(t) && /Pune Tech/.test(t) && /Domestic minimum top-up tax/.test(t) && /Country-by-country/.test(t), 'Transfer pricing & minimum tax screen');
  t = await viewTxt('aftax', 'other'); ok(/Excise returns/.test(t) && /end of the following month/.test(t) && /SAR 1\.09/.test(t), 'Excise register and returns; 2026 sugar tiers');
  t = await viewTxt('aftax', 'settings'); ok(/Zakat year/.test(t) && /Member of a VAT group/.test(t) && /80 mm receipt/.test(t), 'Settings: Hijri year, Zakat method, activity rate, VAT group, POS receipt');
  t = await viewTxt('aftax', 'vat'); ok(/ZATCA return sheet/.test(t), 'VAT return: ZATCA return sheet');
  t = await viewTxt('aftax', 'wht'); ok(/Monthly withholding tax return/.test(t), 'Withholding: monthly return data');
  t = await viewTxt('aftax', 'home'); ok(/Current VAT return/.test(t), 'Overview still renders');
  await page.evaluate(() => { currentCompany.saHijri = true; afUi.ct = ''; });
  t = await viewTxt('aftax', 'ct'); ok(/1447 AH/.test(t) && /Hijri year/.test(t), 'Hijri mode: Zakat screen by Hijri year');
  await page.evaluate(() => { currentCompany.saHijri = false; afUi.ct = ''; });
  t = await viewTxt('payroll', 'leave'); ok(/Leave balances/.test(t) && /Attendance and overtime/.test(t) && /Sick leave/.test(t), 'Payroll: leave, attendance and overtime');
  t = await viewTxt('payroll', 'docs'); ok(/Iqama expiry/.test(t) && /Expiring documents/.test(t), 'Payroll: iqamas and documents');
  t = await viewTxt('payroll', 'nitaqat'); ok(/Nitaqat —/.test(t) && /Expat levy \(work-permit fee\)/.test(t), 'Payroll: Nitaqat and expat levy');
  t = await viewTxt('payroll', 'returns'); ok(/Mudad upload/.test(t) && /GOSI wage file/.test(t), 'Payroll: Mudad and GOSI wage files');
  t = await viewTxt('payroll', 'exit'); ok(/use balance/.test(t), 'Final dues: use the leave balance');
  const ef = await page.evaluate(() => { employeeDraft = JSON.parse(JSON.stringify(state.employees.find(e => e.id==='as_e2'))); const h = afEmpExtrasHtml(); employeeDraft = null; return h; });
  ok(/Nitaqat category/.test(ef) && /2027-01-15/.test(ef) && /Opening leave balance/.test(ef), 'Employee form: Nitaqat category, document dates, opening leave');
  t = await viewTxt('afcorp', 'home'); ok(/Renew the iqama/.test(t) && await page.evaluate(() => { const a = afCorpObligations().find(o => /disclosure form/.test(o.title)), b = cosObligations().find(o => /disclosure form/.test(o.title)); return !!a && !!b && a.status === b.status; }), 'Compliance calendar: iqama and transfer pricing items, with the same status as Compliance OS');
  t = await viewTxt('afcorp', 'profile'); ok(/Freelance document number/.test(t) && /CR date \(Hijri/.test(t), 'Profile: freelance document and Hijri CR date');
  t = await viewTxt('afcorp', 'laws'); ok(/Transfer Pricing Bylaws/.test(t) && /Top-up Tax/.test(t), 'Laws: transfer pricing, minimum tax');
  const ai = await page.evaluate(() => ({ a:aiChatAnswer('leave balance').text, b:aiChatAnswer('transfer pricing').text, c:aiChatAnswer('iqama expiry').text }));
  ok(/Annual leave/.test(ai.a) && /related-party/.test(ai.b) && /levy/.test(ai.c), 'AI Accountant: leave, transfer pricing, iqamas and levy');
  // others untouched
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_rudemo')))); tourStep = -1; modal = null; });
  const ru = await page.evaluate(() => ({ cc:document.body.dataset.rbCc, rate:afVatRate('2026-03-01'), tabs:afTaxTabs().length }));
  ok(ru.cc==='ru' && ru.rate===22 && !(ru.tabs===10), 'Russia unchanged');
  ok(clean(errors).length===0, 'No page errors: ' + clean(errors).slice(0, 3).join(' | '));
  console.log(`h93 Saudi all sizes: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})();
