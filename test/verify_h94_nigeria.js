// h94 — Nigeria: VAT 7.5% (NRS monthly return), companies income tax and development levy (Nigeria Tax Act 2025), minimum ETR,
// capital allowances, WHT and credit notes, MBS e-invoicing (IRN, QR, JSON), CAMA 2020 compliance, payroll (PAYE 2026 and old
// bands, pension, NHF, NSITF, ITF, Form H1), wizard, landing, Nigeria Model demo.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true }; await ensureSkDemoCompany(); await loadCompanies(); });
  ok(await page.evaluate(() => companies.some(c => c.id==='co_ngdemo') && (/^h9[4-9]/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD))), 'Build h94; Nigeria Model demo company is created');
  const idc = await page.evaluate(() => ({ t1:ngTinOk('12345678-0001'), t2:ngTinOk('1234567890123'), bad:ngTinOk('1234'), rc:ngRcOk('RC 1234567'), bn:ngRcOk('BN 345678'), nuban:ngNubanOk('0123456789'), states:AF_CFG[RB_NG].regions.length,
    cc:rbCcOf('Nigeria'), flag:rbFlagOf('Nigeria'), lx:LX_COUNTRIES.some(c => c.k==='ng'), gw:!!GW_CC['Nigeria'], rules:!!RB_CO_RULES['Nigeria'], demo:RB_DEMO_COS.some(d => d.co==='ng'), fx:RB_FX_DEFAULTS.NGN.usd > 1000, einv:!!EINV_REGS['Nigeria'], sym:AF_CFG[RB_NG].sym }));
  ok(idc.t1 && idc.t2 && !idc.bad && idc.rc && idc.bn && idc.nuban, 'Tax ID (8+4 or 10–13 digits), CAC RC / BN and NUBAN checks');
  ok(idc.states===37 && idc.cc==='ng' && idc.flag==='🇳🇬' && idc.lx && idc.gw && idc.rules && idc.demo && idc.fx && idc.einv && idc.sym==='₦', 'Country wiring: 36 states + FCT, flag, landing, gateway, company chip, demo list, naira, MBS');
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_ngdemo')))); tourStep = -1; modal = null; });
  const viewTxt = (v, sub) => page.evaluate(([v, sub]) => { view = v; if(v==='aftax') afUi.vt = sub; if(v==='afcorp') afUi.cc = sub; if(v==='payroll'){ payrollSubTab = 'statutory'; AF_PAY.tab = sub || 'returns'; } render(); return document.getElementById('app').textContent.replace(/\s+/g, ' '); }, [v, sub]);
  const demo = await page.evaluate(() => ({ cc:document.body.dataset.rbCc, v:state.vouchers.length, emp:state.employees.length, sv:state.salaryVouchers.length, unbal:state.vouchers.filter(v => Math.abs(v.entries.reduce((s, e) => s + (+e.dr||0) - (+e.cr||0), 0)) > 0.01).length, bank:ledgerBalanceAsOf('l_bank', '2026-11-30') }));
  ok(demo.cc==='ng', 'Nigerian company stamps the Nigeria flag theme');
  ok(demo.v > 2000 && demo.emp===8 && demo.sv > 600 && demo.unbal===0 && demo.bank > 0, `Ten years of balanced books: ${demo.v} vouchers, ${demo.sv} payslips, bank positive`);
  // VAT
  const vat = await page.evaluate(() => { const T = afVatTypes('2026-03-01'), q = afVatPeriodFor('2026-08-14'), p = afVatPeriods(12).find(x => x.key==='2026-06'), r = afVatReturn(p);
    return { rate:[ngStd('2019-06-01'), ngStd('2020-02-01')], types:Object.keys(T), q, L:r.L, out:r.output, inp:r.input, net:r.net, cbf:r.cbf, filed:!!afTax().filed['2026-06'], stdOk:r.rows.filter(x => x.kind==='sale' && x.t==='std').every(x => Math.abs(x.out - x.base * 0.075) < 1) }; });
  ok(vat.rate.join()==='5,7.5', 'VAT 5% before 1 Feb 2020, 7.5% after');
  ok(['std','zero','exempt','oos','blocked','rcm_svc','imp_goods'].every(k => vat.types.includes(k)), 'VAT types incl. self-accounted imported services and imports');
  ok(vat.q.key==='2026-08' && vat.q.due==='2026-09-21', 'Monthly return due the 21st of the next month');
  ok(vat.stdOk && vat.L.l5 > 0 && vat.L.l7 > 0 && vat.L.l11 > 0 && Math.abs(vat.net - (vat.out - vat.inp - vat.L.l11 - vat.cbf)) < 1 && vat.filed, `June 2026 return: output, input (services recoverable from 2026), VAT withheld ${vat.L.l11}, net ${vat.net}, filed`);
  const v25 = await page.evaluate(() => { const r = afVatReturn(afVatPeriods(36).find(x => x.key==='2025-03')), hl = r.rows.filter(x => x.kind==='purchase' && x.expL && x.expL.id==='an_haul'); return { blocked:hl.every(x => x.t==='blocked' && x.inp===0), n:hl.length }; });
  ok(v25.n > 0 && v25.blocked, 'Before 2026 VAT on services (haulage) is a cost, not input VAT');
  const ch = await page.evaluate(() => { const p = afVatPeriodFor('2026-02-10'), r = afVatReturn(p), v = r.rows.find(x => x.kind==='sale' && x.t==='std'); const was = v.out; v.out = Math.round(v.base * 0.05 * 100) / 100; const c = afVatChecks(r).map(x => x.key); v.out = was; return c; });
  ok(ch.includes('oldrate'), 'Check: a sale at the old 5% after February 2020 is flagged');
  const csv = await page.evaluate(() => { const r = afVatReturn(afVatPeriods(12).find(p => p.key==='2026-06')); return { s:afVatCsv(r, 'sales'), p:afVatCsv(r, 'purchases') }; });
  ok(/IRN \(MBS\)/.test(csv.s) && /-94ND90NR-2026/.test(csv.s) && /Input VAT/.test(csv.p), 'Sales schedule carries the MBS IRN; purchase schedule');
  // income tax
  const ct = await page.evaluate(() => afFyList().slice().sort().filter(f => f < '2026').map(f => { const e = afCtEstimate(f); return { f, newAct:e.newAct, rate:e.rate, cit:e.cit, bc:e.bookedCit, lv:e.levy, bl:e.bookedLevy, lr:e.levyRate, size:e.size.k, due:e.retDue, chk:Math.abs(e.cit - Math.max(0, e.assessable - e.ca - e.lossUsed) * e.rate / 100) < 1, lvchk:Math.abs(e.levy - e.assessable * e.levyRate / 100) < 1, ca:e.ca, crUsed:e.crUsed }; }));
  ok(ct.every(x => Math.abs(x.cit - x.bc) < 2 && Math.abs(x.lv - x.bl) < 2), 'Demo books the same income tax and levy as the screen, every year 2017–2025');
  ok(ct.every(x => x.chk && x.lvchk && x.rate===30 && x.size==='large' && x.ca > 0), 'Income tax 30% on assessable profit less capital allowances; levy on assessable profit');
  const y25 = ct.find(x => x.f==='2025-26'), y22 = ct.find(x => x.f==='2022-23'), y20 = ct.find(x => x.f==='2020-21');
  ok(y25.newAct && y25.lr===4 && y25.due==='2026-06-30' && !y22.newAct && y22.lr===2.5 && y20.lr===2 && ct.find(x => x.f==='2024-25').lr===3, 'Year to Dec 2025 under the Nigeria Tax Act (development levy 4%); earlier years tertiary education tax 2% / 2.5% / 3%; return in 6 months');
  ok(y25.crUsed > 0, `WHT credit notes from the government customer are set against income tax (${y25.crUsed})`);
  const sz = await page.evaluate(() => { const b26 = { end:'2026-12-31' }, b24 = { end:'2024-12-31' }; return { s:ngSize(b26, 90000000, 100000000).rate, l:ngSize(b26, 150000000, 100000000).rate, fa:ngSize(b26, 90000000, 300000000).rate, om:ngSize(b24, 60000000, 1).rate, os:ngSize(b24, 20000000, 1).rate }; });
  ok(sz.s===0 && sz.l===30 && sz.fa===30 && sz.om===20 && sz.os===0, 'Small company 0% (turnover ≤ NGN 100m and fixed assets ≤ 250m); old law medium 20%, small 0%');
  const etr = await page.evaluate(() => { const co = currentCompany; co.ngMne = true; const e = afCtEstimate('2025-26'); delete co.ngMne; const ok = Math.abs(e.topup - Math.max(0, e.pbt * 0.15 - e.cit - e.levy)) < 1; return { a:e.etrApplies, ok }; });
  ok(etr.a && etr.ok, 'Minimum effective tax rate 15% top-up for large MNE groups');
  const ca = await page.evaluate(() => { const r = ngCaRun([1, 2, 3, 4, 5], { 3:{ 1:1000000 } }); return [r[1], r[4], r[5], ngCaGuess('Motor Vehicles'), ngCaGuess('Warehouse Building'), ngCaGuess('Generators')]; });
  ok(ca[0]===250000 && ca[1]===240000 && ca[2]===0 && ca[3]===3 && ca[4]===1 && ca[5]===2, 'Capital allowances: class 3 at 25%, 1% kept; classes 1 / 2 / 3 from the ledger names');
  // WHT
  const wht = await page.evaluate(() => ({ cats:AF_WHT[RB_NG].map(c => [c.id, c.res, c.nr]), due:afWhtDue('2026-05-20'), rows:afWhtRows().length, unpaid:afWhtRows().filter(r => !r.paid).length, cr:ledgerBalanceAsOf('l_wht_cr', '2026-11-30') }));
  const C = id => wht.cats.find(x => x[0]===id) || [];
  ok(C('rent')[1]===10 && C('professional')[1]===5 && C('professional')[2]===10 && C('services')[1]===2 && C('dividend')[1]===10 && wht.due==='2026-06-21', 'WHT 10% rent / dividends, 5% professional (10% non-resident), 2% services; remit by the 21st');
  ok(wht.rows > 100 && wht.unpaid <= 3, `WHT on rent, haulage, audit fees, imported services and dividends recorded and remitted (${wht.rows})`);
  // e-invoicing
  const ei = await page.evaluate(() => { const v = state.vouchers.filter(x => x.type==='Sales' && x.date >= '2026-10-01' && x.items).pop(), h = afTaxInvoiceHtml(v), d = document.createElement('div'); d.innerHTML = h; const f = einvFile(v), j = JSON.parse(f.text), w = ngWave(), rg = einvRegime({ cfg:{} }); return { t:d.textContent, svg:!!d.querySelector('.ng-qr svg'), irn:ngIrn(v), j, name:f.name, w, rg }; });
  ok(/Tax Invoice/.test(ei.t) && ei.svg && /IRN/.test(ei.t) && /₦/.test(ei.t), 'Tax invoice with TIN, IRN and QR code');
  ok(/^[\w-]+-94ND90NR-\d{8}$/.test(ei.irn) && ei.j.irn===ei.irn && ei.j.invoice_type_code==='380' && ei.j.tax_total[0].tax_subtotal[0].tax_category.percent===7.5 && /\.json$/.test(ei.name), 'MBS JSON: IRN (invoice no · service ID · date), type 380, 7.5%');
  ok(ei.w.wave==='medium' && ei.w.due==='2027-01-01' && ei.rg.req, `MBS wave from 2024–2025 turnover: ${ei.w.name}, live from ${ei.w.live}`);
  let t = await viewTxt('einv', ''); ok(/MBS/.test(t) && !/BURS|FATOORA/.test(t), 'E-invoicing hub shows the NRS MBS');
  // screens
  t = await viewTxt('aftax', 'home'); ok(/Current VAT return/.test(t) && /Income tax 30% · development levy 4%/.test(t) && /21st/.test(t), 'Tax overview');
  t = await viewTxt('aftax', 'vat'); ok(/VAT withheld by customers/.test(t) && /self-accounted/.test(t) && /Net VAT payable|Credit to carry forward/.test(t), 'VAT return lines 1–12');
  t = await viewTxt('aftax', 'ct'); ok(/Assessable profit/.test(t) && /capital allowances/.test(t) && /WHT credit notes/.test(t) && /Nigeria Tax Act 2025/.test(t), 'Income tax & development levy tab');
  t = await viewTxt('aftax', 'ca'); ok(/Class 1 — 10%/.test(t) && /Class 3 — 25%/.test(t) && /suggested/.test(t), 'Capital allowances tab');
  t = await viewTxt('aftax', 'wht'); ok(/21st/.test(t) && /credit notes/.test(t), 'Withholding tab with credit notes');
  t = await viewTxt('aftax', 'other'); ok(/Capital gains/.test(t) && /Stamp duty/.test(t) && /Minimum effective tax rate/.test(t), 'Stamp duty, gains & incentives');
  t = await viewTxt('aftax', 'settings'); ok(/Tax ID \(TIN\)/.test(t) && /MBS service ID/.test(t) && /Professional-services firm/.test(t), 'Settings');
  t = await viewTxt('aftax', 'rules'); ok(/Nigeria Revenue Service/.test(t) && /NGN 50 million/.test(t), 'Rules');
  t = await viewTxt('aftax', 'register'); ok(/MBS wave/.test(t) && !/BURS/.test(t), 'VAT register shows MBS status');
  // compliance
  const corp = await page.evaluate(() => afCorpObligations().map(o => o.id));
  ok(['agm','cacret','psc','chg','accts','vat','cit','tcc','whtm','mbs','paye','pen','nsitf','h1','itf','glife'].every(k => corp.includes(k)), 'Compliance: AGM, CAC annual return, PSC, changes, accounts, VAT, income tax, TCC, WHT, MBS, PAYE, pension, NSITF, Form H1, ITF, group life: ' + corp.join(','));
  const due = await page.evaluate(() => { const o = afCorpObligations(); const g = id => o.find(x => x.id===id) || {}; return { agm:g('agm').due, ret:g('cacret').due, agmDone:!!g('agm').done, retDone:!!g('cacret').done }; });
  ok(due.agm==='2026-06-30' && due.ret==='2026-08-11' && due.agmDone && due.retDone, 'AGM within 6 months / 15 months; annual return 42 days after the AGM (both done in the demo)');
  const bn = await page.evaluate(() => { const p = afCorp().profile, was = p.legalForm; p.legalForm = 'Business name (sole proprietor / partnership)'; const ids = afCorpObligations().map(o => o.id); p.legalForm = was; return ids; });
  ok(bn.includes('bnret') && !bn.includes('agm') && !bn.includes('psc'), 'Business names: annual return by 30 June, no AGM or PSC');
  t = await viewTxt('afcorp', 'registers'); ok(/significant control/.test(t) && /5% or more/.test(t), 'Registers explain the 5% PSC rule');
  t = await viewTxt('afcorp', 'laws'); ok(/CAMA/.test(t) && /Pension Reform Act 2014/.test(t), 'Laws tab');
  // payroll
  const pay = await page.evaluate(() => { const s = { basic:500000, hra:250000, allowances:150000 };
    return { n:ngPayCalc({ ngRent:1200000 }, s, '2026-05'), o:ngPayCalc({}, s, '2025-05'), mw:ngPayCalc({}, { basic:40000, hra:20000, allowances:10000 }, '2026-05'), mwOld:ngPayCalc({}, { basic:40000, hra:20000, allowances:10000 }, '2025-05'), lo:ngAnnualTax(800000, 0, 0, 0, true).tax, b:ngBandTax(3000000, NG_BANDS_NEW) }; });
  ok(pay.n.A.taxable===9696000 && pay.n.A.tax===1535280 && pay.n.paye===127940 && pay.n.A.rentRelief===240000 && pay.n.nhf===0, 'PAYE 2026: pension and rent relief deducted; 0% / 15% / 18% bands; NGN 127,940 a month on NGN 900,000');
  ok(pay.o.A.cra===2360000 && pay.o.A.taxable===7426000 && pay.o.nhf===12500, 'PAYE 2025: consolidated relief allowance, old bands, NHF');
  ok(pay.n.penE===72000 && pay.n.penR===90000 && pay.n.nsitf===9000, 'Pension 8% + 10% of basic, housing and transport; NSITF 1%');
  ok(pay.mw.paye===0 && pay.mw.exempt && pay.mwOld.paye > 0 && pay.lo===0 && pay.b===330000, 'Minimum-wage earners pay no PAYE from 2026; first NGN 800,000 at 0%');
  const run = await page.evaluate(() => { const e = state.employees.find(x => x.id==='an_e2'); payrollMonth = '2026-12'; const p = proratedSalaryFigures(e, 31, 31), c = employeeEmployerContribBreakdown(e); return { pf:p.pf, tds:p.tds, esi:p.esi, er:c.pf, ns:c.esi }; });
  ok(run.pf > 0 && run.tds > 0 && run.er > run.pf && run.ns > 0, 'Payroll run hook: PAYE, pension and NSITF');
  t = await viewTxt('payroll', 'returns'); ok(/PAYE schedule \(State IRS\)/.test(t) && /Ogun/.test(t) && /Pension schedule/.test(t), 'Payroll: PAYE by state, pension schedule');
  t = await viewTxt('payroll', 'annual'); ok(/Form H1/.test(t) && /ITF/.test(t), 'Payroll: Form H1 and ITF');
  t = await viewTxt('payroll', 'exit'); ok(/Labour Act s\. 11/.test(t) || /notice/i.test(t), 'Final dues calculator with Labour Act notice');
  const pcsv = await page.evaluate(() => ({ p:afPayCsv('paye', '2026-09').split('\n'), pen:afPayCsv('pension', '2026-09').split('\n'), h1:(AF_PAY.year = '2025', afPayCsv('h1', '')).split('\n') }));
  ok(pcsv.p.length > 6 && /State of residence/.test(pcsv.p[0]) && /RSA PIN/.test(pcsv.pen[0]) && pcsv.h1.length > 6, 'PAYE, pension and Form H1 CSVs');
  const itfp = await page.evaluate(() => state.vouchers.filter(v => v.ngItf).length);
  ok(itfp >= 8, `ITF paid each year (${itfp})`);
  t = await page.evaluate(() => { view = 'payroll'; payrollSubTab = 'employees'; employeeDraft = JSON.parse(JSON.stringify(state.employees[1])); render(); const d = document.createElement('div'); d.innerHTML = employeeDraftForm(); employeeDraft = null; return d.textContent; });
  ok(/Nigeria details/.test(t) && /State of residence/.test(t) && /NHF \(employee\)/.test(t) && /NSITF \(employer 1%\)/.test(t) && /PAYE/.test(t) && !/Botswana|Omang|BURS/.test(t), 'Employee form: state, rent, NHF, NSITF, PAYE fields');
  // wizard, AI, audit, landing
  const wiz = await page.evaluate(() => { coform = { country:'India' }; uaeCoApplyCountry(RB_NG); const a = uaeCoCountryChooser(), st = afCoStepTax(), f = afCoCompanyFields({ country:RB_NG, afPin:'12345678-0001', afRegNo:'rc 1234567', state:'Kano', incorporationDate:'2020-01-01' }), bad = afCoValidateTax({ country:RB_NG, afPin:'123' }); const out = { ch:/data-co-country="Nigeria"/.test(a) && /cw-country-12/.test(a), st:/CAC registration number/.test(st), cur:coform.currencySymbol, f, bad:!!bad }; coform = null; return out; });
  ok(wiz.ch && wiz.st && wiz.cur==='₦' && wiz.f.ngRc==='RC 1234567' && wiz.f.ngIrs==='Kano' && wiz.bad, 'Create Company: Nigeria button, NRS step, naira');
  const misc = await page.evaluate(() => ({ F:rbIntlStatutoryChecks({ bounds:fyBoundsForLabel('2026-27') }).map(x => x.category), a:aiChatAnswer('paye due').text, b:aiChatAnswer('development levy').text, c:aiChatAnswer('cac annual return').text, fy:rbFyHelp88('Nigeria'), land:(() => { landingCountry = 'ng'; const h = lxPanelHtml(); landingCountry = null; return h; })() }));
  ok(Array.isArray(misc.F) && /10th/.test(misc.a) && /development levy/.test(misc.b) && misc.c && /6 months/.test(misc.fy), 'AI answers PAYE, income tax and CAC; FY help; audit checks run (' + misc.F.join('; ') + ')');
  ok(/Federal Republic of Nigeria/.test(misc.land) && /VAT 7\.5%/.test(misc.land), 'Landing: Nigeria panel with a 7.5% sample invoice');
  // others untouched
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_sademo')))); tourStep = -1; modal = null; });
  const sa = await page.evaluate(() => ({ cc:document.body.dataset.rbCc, rate:afVatRate('2026-03-01'), per:afVatPeriodFor('2026-08-14').key, tabs:afTaxTabs().length }));
  ok(sa.cc==='sa' && sa.rate===15 && sa.per==='2026-07' && sa.tabs===11, 'Saudi Arabia unchanged');
  ok(clean(errors).length===0, 'No page errors: ' + clean(errors).slice(0, 3).join(' | '));
  console.log(`h94 Nigeria: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})();
