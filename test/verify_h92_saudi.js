// h92 — Saudi Arabia: VAT 15% (ZATCA return boxes), Zakat and income tax, withholding, RETT, FATOORA (QR, XML, waves),
// company compliance (CR, beneficial owners, Qawaem, GOSI, WPS), payroll (GOSI two tracks, end of service), wizard, landing, demo.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true }; await ensureSkDemoCompany(); await loadCompanies(); });
  ok(await page.evaluate(() => companies.some(c => c.id==='co_sademo')), 'Saudi Model demo company is created');
  const idc = await page.evaluate(() => ({ vat:saVatOk('310123456700003'), bad:saVatOk('310123456700001'), tin:saTinOk('3101234567'), cr:saCrOk('7001234567'), iban:saIbanOk('SA0380000000608010167519'), regions:AF_CFG[RB_SA].regions.length,
    cc:rbCcOf('Saudi Arabia'), flag:rbFlagOf('Saudi Arabia'), lx:LX_COUNTRIES.some(c => c.k==='sa'), gw:!!GW_CC['Saudi Arabia'], rules:!!RB_CO_RULES['Saudi Arabia'], demo:RB_DEMO_COS.some(d => d.co==='sa'), fx:RB_FX_DEFAULTS.SAR.usd, einv:!!EINV_REGS['Saudi Arabia'] }));
  ok(idc.vat && !idc.bad && idc.tin && idc.cr && idc.iban, 'VAT number (15 digits, 3…3), TIN, CR and IBAN checks');
  ok(idc.regions===13 && idc.cc==='sa' && idc.flag==='🇸🇦' && idc.lx && idc.gw && idc.rules && idc.demo && idc.fx===3.75 && idc.einv, 'Country wiring: 13 regions, flag, landing, gateway, company chip, demo list, SAR peg 3.75, FATOORA');
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_sademo')))); tourStep = -1; modal = null; });
  const viewTxt = (v, sub) => page.evaluate(([v, sub]) => { view = v; if(v==='aftax') afUi.vt = sub; if(v==='afcorp') afUi.cc = sub; if(v==='payroll'){ payrollSubTab = 'statutory'; AF_PAY.tab = sub || 'returns'; } render(); return document.getElementById('app').textContent.replace(/\s+/g, ' '); }, [v, sub]);
  const demo = await page.evaluate(() => ({ cc:document.body.dataset.rbCc, v:state.vouchers.length, emp:state.employees.length, sv:state.salaryVouchers.length, unbal:state.vouchers.filter(v => Math.abs(v.entries.reduce((s, e) => s + (+e.dr||0) - (+e.cr||0), 0)) > 0.01).length }));
  ok(demo.cc==='sa', 'Saudi company stamps the Saudi flag theme');
  ok(demo.v > 1800 && demo.emp===8 && demo.sv > 600 && demo.unbal===0, `Ten years of balanced books: ${demo.v} vouchers, ${demo.sv} payslips`);
  // VAT
  const vat = await page.evaluate(() => { const T = afVatTypes('2026-03-01'), q = afVatPeriodFor('2026-08-14'), p = afVatPeriods(12).find(x => x.key==='2026-07'), r = afVatReturn(p);
    return { rate:[saStd('2017-06-01'), saStd('2018-06-01'), saStd('2020-07-01')], types:Object.keys(T), q, b:r.box, out:r.output, inp:r.input, net:r.net, filed:!!afTax().filed['2026-07'], stdOk:r.rows.filter(x => x.kind==='sale' && x.t==='std').every(x => Math.abs(x.out - x.base * 0.15) < 1) }; });
  ok(vat.rate.join()==='0,5,15', 'VAT by date: none before 2018, 5% from 2018, 15% from 1 Jul 2020');
  ok(['std','citz','zero','exempt','oos','blocked','rcm_svc','imp_goods'].every(k => vat.types.includes(k)), 'VAT types incl. private healthcare / education to citizens, reverse charge and imports');
  ok(vat.q.key==='2026-07' && vat.q.due==='2026-10-31', 'Quarterly return due the last day of the next month');
  ok(vat.stdOk && vat.b.b1.t > 0 && vat.b.b4.v > 0 && vat.b.b8.t > 0 && vat.b.b9.t > 0 && Math.abs(vat.b.b9.t - vat.b.b9in) < 0.01 && Math.abs(vat.net - (vat.out - vat.inp)) < 1 && vat.filed, `Q3 2026 return: box 1, exports (4), customs (8), reverse charge (9 both ways), net ${vat.net}, filed`);
  const ch = await page.evaluate(() => { const p = afVatPeriodFor('2026-02-10'), r = afVatReturn(p), v = r.rows.find(x => x.kind==='sale' && x.t==='std'); const was = v.out; v.out = Math.round(v.base * 0.05 * 100) / 100; const c = afVatChecks(r).map(x => x.key); v.out = was; return c; });
  ok(ch.includes('oldrate'), 'Check: a sale at the old 5% after July 2020 is flagged');
  const csv = await page.evaluate(() => { const r = afVatReturn(afVatPeriods(12).find(p => p.key==='2026-07')); return { s:afVatCsv(r, 'sales'), p:afVatCsv(r, 'purchases') }; });
  ok(/Standard \(B2B\)/.test(csv.s) && /Simplified \(B2C\)/.test(csv.s) && /,9,/.test(csv.p) && /,8,/.test(csv.p), 'Sales listing splits standard / simplified invoices; purchase listing maps boxes 7–9');
  // Zakat and income tax
  const zk = await page.evaluate(() => { const e = afCtEstimate('2025-26'); return { zakat:e.zakat, cit:e.cit, bz:e.bookedZk, bc:e.bookedCit, zRate:e.zRate, method:e.Z.method, s:e.saudiPct, f:e.foreignPct, due:e.retDue, adj:e.citAdj != null ? e.citAdj : e.adj, citBase:e.citBase }; });
  ok(zk.s===75 && zk.f===25 && Math.abs(zk.citBase - zk.adj * 0.25) < 1 && Math.abs(zk.cit - zk.citBase * 0.2) < 1, `Income tax 20% on the 25% foreign share: ${zk.cit}`);
  ok(Math.abs(zk.zakat - zk.bz) < 2 && Math.abs(zk.cit - zk.bc) < 2, `2025 Zakat ${zk.zakat} and income tax ${zk.cit} match the amounts booked (${zk.bz} / ${zk.bc})`);
  ok((zk.method==='equity' && zk.zRate===2.5777) || (zk.method==='profit' && zk.zRate===2.5), `Zakat rate ${zk.zRate}% (${zk.method} method; Gregorian year 2.5 × 365/354)`);
  ok(zk.due==='2026-04-30', 'Zakat and income tax return due within 120 days (30 April)');
  const rhq = await page.evaluate(() => { const co = currentCompany, k = { ...co }; co.saRhq = true; const a = afCtEstimate('2025-26').cit; co.saRhq = false; co.saSaudiPct = 100; const b = afCtEstimate('2025-26'); Object.keys(co).forEach(x => delete co[x]); Object.assign(co, k); return { a, b:b.cit, z:b.zakatBase, base:b.Z.base }; });
  ok(rhq.a===0 && rhq.b===0 && Math.abs(rhq.z - rhq.base) < 1, 'Regional HQ: 0% income tax; fully Saudi-owned: Zakat on the whole base');
  // withholding, FATOORA
  const wht = await page.evaluate(() => ({ cats:AF_WHT[RB_SA].map(c => c.nr), due:afWhtDue('2026-05-20'), rows:afWhtRows().length, unpaid:afWhtRows().filter(r => !r.paid).length, wave:saWave() }));
  ok(wht.cats.includes(20) && wht.cats.includes(15) && wht.cats.includes(5) && wht.due==='2026-06-10', 'Withholding 20% / 15% / 5% on non-residents, due by the 10th');
  ok(wht.rows > 30 && wht.unpaid===0, `Withholding on royalties, technical services and dividends recorded and paid (${wht.rows})`);
  ok(wht.wave.wave==='20 or earlier' && wht.wave.rev > 1500000, 'FATOORA wave worked out from 2022–2025 revenue');
  const w25 = await page.evaluate(() => { const was = state.vouchers; state.vouchers = state.vouchers.filter(v => v.date < '2022-01-01'); const w = saWave(); state.vouchers = was; const a = (() => { const S = { ...currentCompany }; return null; })(); return w; });
  ok(w25.wave==='not yet', 'No 2022–2025 revenue → no Phase 2 wave yet');
  const inv = await page.evaluate(() => { const v = state.vouchers.filter(x => x.type==='Sales' && x.date >= '2026-01-01' && x.vat && x.vat.t==='std' && x.items).pop(), h = afTaxInvoiceHtml(v), d = document.createElement('div'); d.innerHTML = h; const f = einvFile(v), q = saQr(v, 115, 15), bin = atob(q); return { t:d.textContent, svg:!!d.querySelector('.sa-qr svg'), xml:f.text, tag1:bin.charCodeAt(0), len1:bin.charCodeAt(1) }; });
  ok(/Tax Invoice — فاتورة ضريبية/.test(inv.t) && inv.svg && /Total VAT/.test(inv.t), 'B2B tax invoice: bilingual title, totals and the ZATCA QR code');
  ok(inv.tag1===1 && inv.len1 > 5, 'QR is ZATCA TLV (tag 1 = seller name)');
  ok(/<cbc:ProfileID>reporting:1.0<\/cbc:ProfileID>/.test(inv.xml) && /name="0100000">388/.test(inv.xml) && /<cbc:Percent>15.00<\/cbc:Percent>/.test(inv.xml), 'UBL 2.1 XML: profile, standard invoice type 388/0100000, 15%');
  let t = await viewTxt('einv', '');
  ok(/FATOORA/.test(t) && !/BURS/.test(t), 'E-invoicing hub shows FATOORA');
  // screens
  t = await viewTxt('aftax', 'home'); ok(/Current VAT return/.test(t) && /Zakat 2\.5% · income tax 20%/.test(t) && /31 Dec 2026/.test(t), 'Tax overview: VAT, Zakat / income tax, fines-cancellation reminder');
  t = await viewTxt('aftax', 'vat'); ok(/Private healthcare/.test(t) && /reverse charge/.test(t) && /Corrections from previous periods/.test(t), 'VAT return boxes 1–16');
  t = await viewTxt('aftax', 'ct'); ok(/Zakat base/.test(t) && /Adjusted net profit/.test(t) && /CIT advance payments/.test(t), 'Zakat & income tax tab');
  t = await viewTxt('aftax', 'other'); ok(/RETT/.test(t) && /Excise/.test(t) && /Regional headquarters/.test(t), 'RETT, excise and incentives');
  t = await viewTxt('aftax', 'settings'); ok(/Saudi \/ GCC ownership/.test(t) && /National address/.test(t), 'Settings: ownership split, TIN, CR, national address');
  t = await viewTxt('aftax', 'rules'); ok(/wave 25/i.test(t) && /SAR 375,000/.test(t), 'Rules: FATOORA waves and thresholds');
  t = await viewTxt('aftax', 'register'); ok(/Phase 2 wave/.test(t) && !/BURS/.test(t), 'VAT register shows FATOORA status');
  // compliance
  const corp = await page.evaluate(() => afCorpObligations().map(o => o.id));
  ok(['cr','crchg','bo','qawaem','assembly','vat','zakat','whtann','gosi','wps','nitaqat','qiwa','balady','natadd'].every(k => corp.includes(k)), 'Compliance: CR confirmation, changes, beneficial owners, Qawaem, assembly, Zakat, WHT, GOSI, WPS, Nitaqat, Qiwa, Balady: ' + corp.join(','));
  const hc = await page.evaluate(() => { const p = afCorp().profile, was = p.capital; p.capital = 100; const ids = afCorpObligations().map(o => o.id); p.capital = was; return ids; });
  ok(!hc.includes('halfcap'), 'A profitable company does not get the half-capital loss warning');
  t = await viewTxt('afcorp', 'registers'); ok(/25% or more of the capital/.test(t) && /within 15 days/.test(t), 'Registers explain the 2026 beneficial owner rules');
  t = await viewTxt('afcorp', 'laws'); ok(/Commercial Register Law/.test(t) && /Labour Law/.test(t), 'Laws tab');
  // payroll
  const pay = await page.evaluate(() => { const s = { basic:10000, hra:2500, allowances:1000 };
    return { leg:saPayCalc({ saNat:'saudi', saLegacy:true }, s, '2026-08'), nw:saPayCalc({ saNat:'saudi', saLegacy:false }, s, '2026-08'), nw25:saPayCalc({ saNat:'saudi', saLegacy:false }, s, '2025-08'), ex:saPayCalc({ saNat:'expat' }, s, '2026-08'), cap:saPayCalc({ saNat:'saudi', saLegacy:true }, { basic:50000, hra:12000 }, '2026-08'),
      a1:saEosAward(3, 10000, 'end').award, a2:saEosAward(8, 10000, 'end').award, r1:saEosAward(4, 10000, 'resign').award, r2:saEosAward(1.5, 10000, 'resign').award, r3:saEosAward(12, 10000, 'resign').award, d:saEosAward(8, 10000, 'art80').award }; });
  ok(pay.leg.ee===1218.75 && pay.leg.er===1468.75, 'Legacy Saudi: 9.75% employee, 11.75% employer on basic + housing (12,500)');
  ok(pay.nw.ee===1343.75 && pay.nw.er===1593.75 && pay.nw25.ee===1281.25, 'New-law Saudi: 10.75% / 12.75% from July 2026 (10.25% in 2025)');
  ok(pay.ex.ee===0 && pay.ex.er===250, 'Expatriate: employer occupational hazards 2% only');
  ok(pay.cap.base===45000, 'Contribution wage capped at SAR 45,000');
  ok(pay.a1===15000 && pay.a2===55000 && Math.abs(pay.r1 - 20000 / 3) < 0.02 && pay.r2===0 && pay.r3===95000 && pay.d===0, 'End-of-service award: half month × 5 years then full month; resignation fractions; none under Art. 80');
  const run = await page.evaluate(() => { const e = state.employees.find(x => x.id==='as_e8'); payrollMonth = '2026-12'; const p = proratedSalaryFigures(e, 31, 31), c = employeeEmployerContribBreakdown(e); return { pf:p.pf, tds:p.tds, er:c.pf, legacy:saIsLegacy(e) }; });
  ok(!run.legacy && run.tds===0 && run.pf > 0 && run.er > run.pf, 'Payroll run hook: new-law GOSI for a 2025 joiner, no income tax');
  t = await viewTxt('payroll', 'returns'); ok(/WPS \/ Mudad salary file/.test(t) && /Saudization/.test(t) && /Expat levy/.test(t), 'Payroll: GOSI, WPS file, Nitaqat, expat levy');
  t = await viewTxt('payroll', 'eos'); ok(/End-of-service benefits provision/.test(t) && /IAS 19/.test(t), 'End-of-service provision tab');
  const eos = await page.evaluate(() => { const L = saEosLiability('2025-12-31'), tot = L.reduce((s, x) => s + x.award, 0), bk = -ledgerBalanceAsOf(afLid('eosprov'), '2025-12-31'); return { tot, bk }; });
  ok(Math.abs(eos.tot - eos.bk) < 2, `End-of-service provision at 31 Dec 2025 matches the liability (${eos.bk})`);
  t = await viewTxt('payroll', 'exit'); ok(/End-of-service award/.test(t) && /Art\. 85/.test(t), 'Final dues calculator');
  const pcsv = await page.evaluate(() => ({ g:afPayCsv('gosi', '2026-09').split('\n'), w:afPayCsv('wps', '2026-09').split('\n') }));
  ok(pcsv.g.length > 6 && /Occupational hazards/.test(pcsv.g[0]) && /IBAN/.test(pcsv.w[0]), 'GOSI and WPS CSVs');
  t = await page.evaluate(() => { view = 'payroll'; payrollSubTab = 'employees'; employeeDraft = JSON.parse(JSON.stringify(state.employees[0])); render(); const d = document.createElement('div'); d.innerHTML = employeeDraftForm(); return d.textContent; });
  ok(/Saudi Arabia details/.test(t) && /Nationality \(GOSI\)/.test(t) && /GOSI track/.test(t) && /GOSI \(employee\)/.test(t) && !/Botswana|Omang|PAYE/.test(t), 'Employee form: nationality, GOSI track, GOSI fields');
  // calculator
  const calc = await page.evaluate(() => { vform = { type:'Sales', date:'2026-11-20', entries:[], narration:'' }; vform.vatc = null; const c = afCalcState(); c.t = 'std'; c.party = 'as_c1'; c.ledger = 'af_sales'; c.lines = [{ itemId:'', desc:'Laptop', qty:1, rate:1000 }]; const h = afVatCalculator(), r = afCalcEntries(); vform = null; return { b2b:/Standard tax invoice \(B2B\)/.test(h), vat:r.L.find(e => e.ledgerId==='l_vat_out').cr }; });
  ok(calc.b2b && calc.vat===150, 'Calculator: B2B standard invoice, 15% VAT posted');
  // wizard, landing, AI, audit
  const wiz = await page.evaluate(() => { coform = { country:'India' }; uaeCoApplyCountry(RB_SA); const a = uaeCoCountryChooser(), st = afCoStepTax(), f = afCoCompanyFields({ country:RB_SA, afPin:'310123456700003', afRegNo:'7001234567', saSaudiPct:60, incorporationDate:'2020-01-01' }), bad = afCoValidateTax({ country:RB_SA, afPin:'123' }); const out = { ch:/data-co-country="Saudi Arabia"/.test(a) && /cw-country-1\d/.test(a), st:/Saudi \/ GCC ownership/.test(st), cur:coform.currencySymbol, f, bad:!!bad }; coform = null; return out; });
  ok(wiz.ch && wiz.st && wiz.cur==='SAR' && wiz.f.saSaudiPct===60 && wiz.f.saCr==='7001234567' && wiz.bad, 'Create Company: Saudi button, ZATCA step with ownership split, SAR');
  const misc = await page.evaluate(() => ({ F:rbIntlStatutoryChecks({ bounds:fyBoundsForLabel('2026-27') }).map(x => x.category), a:aiChatAnswer('gosi due').text, b:aiChatAnswer('zakat').text, fy:rbFyHelp88('Saudi Arabia'), land:(() => { landingCountry = 'sa'; const h = lxPanelHtml(); landingCountry = null; return h; })() }));
  ok(Array.isArray(misc.F) && /15th/.test(misc.a) && /Zakat/.test(misc.b) && /Hijri/.test(misc.fy), 'AI answers GOSI and Zakat; FY help; audit checks run (' + misc.F.join('; ') + ')');
  ok(/Kingdom of Saudi Arabia/.test(misc.land) && /VAT 15%/.test(misc.land), 'Landing: Saudi panel with a 15% sample invoice');
  // others untouched
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_rudemo')))); tourStep = -1; modal = null; });
  const ru = await page.evaluate(() => ({ cc:document.body.dataset.rbCc, rate:afVatRate('2026-03-01'), per:afVatPeriodFor('2026-08-14').key }));
  ok(ru.cc==='ru' && ru.rate===22 && ru.per==='2026-07', 'Russia unchanged');
  ok(clean(errors).length===0, 'No page errors: ' + clean(errors).slice(0, 3).join(' | '));
  console.log(`h92 Saudi Arabia: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})();
