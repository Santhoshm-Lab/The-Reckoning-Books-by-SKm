// h91 — Russia: VAT 22% (declaration, thirds, advances, tax agent), profit tax / USN, ENP, property taxes, company compliance,
// payroll (NDFL progressive, child deductions, contributions, injury, 6-NDFL, RSV, EFS-1), UPD and XML, wizard, landing, demo.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true }; await ensureSkDemoCompany(); await loadCompanies(); });
  const ids = await page.evaluate(() => companies.map(c => c.id));
  ok(ids.includes('co_rudemo'), 'Russia Model demo company is created for the administrator');
  // ---------- identifiers ----------
  const idc = await page.evaluate(() => ({ inn10:ruInnOk('7707083893'), inn12:ruInnOk('500100732259'), bad:ruInnOk('7707083894'), made:ruInnOk(ruInnMake('770512345', 10)) && ruInnOk(ruInnMake('7712345', 12)), kpp:ruKppOk('770701001'), ogrn:ruOgrnOk('1027700132195'), ogrnBad:ruOgrnOk('1027700132196'), snils:ruSnilsOk('112-233-445 95'), snilsMade:ruSnilsOk(ruSnilsMake('112233445')),
    regions:AF_CFG[RB_RU].regions, cc:rbCcOf('Russia'), flag:rbFlagOf('Russia'), lx:LX_COUNTRIES.some(c => c.k==='ru'), gw:!!GW_CC.Russia, rules:!!RB_CO_RULES.Russia, demoCos:RB_DEMO_COS.some(d => d.co==='ru'), fx:RB_FX_DEFAULTS.RUB.usd, cur:RB_CUR_NAMES.RUB[1], einv:!!EINV_REGS.Russia }));
  ok(idc.inn10 && idc.inn12 && !idc.bad && idc.made, 'INN check digits: 10-digit and 12-digit INNs validated, wrong check digit refused');
  ok(idc.kpp && idc.ogrn && !idc.ogrnBad && idc.snils && idc.snilsMade, 'KPP, OGRN and SNILS checks');
  ok(idc.regions.length > 70 && !idc.regions.some(r => /Sevastopol|Crimea|Donetsk|Luhansk|Zaporizh|Kherson/i.test(r)) && idc.regions.includes('Moscow'), 'Regions list excludes occupied territories (' + idc.regions.length + ' regions)');
  ok(idc.cc==='ru' && idc.flag==='🇷🇺' && idc.lx && idc.gw && idc.rules && idc.demoCos && idc.fx > 0 && /Roubles/.test(idc.cur) && idc.einv, 'Country wiring: flag, landing, gateway, company chip, demo list, FX and currency names, e-documents');
  // ---------- enter the demo ----------
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_rudemo')))); tourStep = -1; modal = null; });
  const viewTxt = (v, sub) => page.evaluate(([v, sub]) => { view = v; if(v==='aftax') afUi.vt = sub; if(v==='afcorp') afUi.cc = sub; if(v==='payroll'){ payrollSubTab = 'statutory'; AF_PAY.tab = sub || 'returns'; } render(); return document.getElementById('app').textContent.replace(/\s+/g, ' '); }, [v, sub]);
  const demo = await page.evaluate(() => ({ cc:document.body.dataset.rbCc, v:state.vouchers.length, emp:state.employees.length, sv:state.salaryVouchers.length, af:rbIsAf(), ru:rbIsRu(), s:ruSettings(), tb:(() => { let d = 0, c = 0; state.vouchers.forEach(v => v.entries.forEach(e => { d += +e.dr || 0; c += +e.cr || 0; })); return Math.abs(d - c) < 1; })(),
    unbal:state.vouchers.filter(v => Math.abs(v.entries.reduce((s, e) => s + (+e.dr||0) - (+e.cr||0), 0)) > 0.01).length }));
  ok(demo.cc==='ru' && demo.ru && demo.af, 'Russia company stamps the Russian flag theme (body data-rb-cc="ru")');
  ok(demo.v > 2000 && demo.emp===8 && demo.sv > 600, `Demo has ten years of books: ${demo.v} vouchers, ${demo.emp} employees, ${demo.sv} payslips`);
  ok(demo.unbal===0 && demo.tb, 'Every demo voucher balances (debits = credits)');
  // ---------- VAT ----------
  const vat = await page.evaluate(() => { const rate = [ruStd('2018-06-01'), ruStd('2019-01-01'), ruStd('2025-12-31'), ruStd('2026-01-01')], T = afVatTypes('2026-03-01'), q = afVatPeriodFor('2026-08-14'), q3 = afVatPeriods(12).find(p => p.key==='2026-07'), r = afVatReturn(q3), f = afTax().filed['2026-07'];
    const paid = state.vouchers.filter(v => v.afVatPay==='2026-07').reduce((s, v) => s + v.entries.filter(e => e.ledgerId===afLid('settlement')).reduce((a, e) => a + (+e.dr||0), 0), 0);
    const rows = r.rows, std = rows.filter(x => x.kind==='sale' && x.t==='std');
    return { rate, types:Object.keys(T), r10:T.r10.rate, usn5:T.usn5.rate, q, out:r.output, inp:r.input, net:r.net, thirds:r.thirds, adv:r.L.advIn.t, off:r.L.advOff.t, rcm:r.L.rcm.t, imp:r.L.imports.t, zero:r.L.zeroS.v, filed:!!f, paid, stdOk:std.every(x => Math.abs(x.out - x.base * 0.22) < 1) }; });
  ok(vat.rate.join()==='18,20,20,22', 'VAT standard rate by date: 18% (2018), 20% (2019–2025), 22% (2026)');
  ok(['std','r10','usn5','usn7','zero','exempt','oos','blocked','rcm_svc','imp_goods','adv'].every(k => vat.types.includes(k)) && vat.r10===10 && vat.usn5===5, 'VAT types: 22%, 10%, USN 5% / 7%, zero, exempt, without VAT, not deductible, tax agent, import, advances');
  ok(vat.q.key==='2026-07' && vat.q.label==='Q3 2026' && vat.q.due==='2026-10-26', 'Quarterly periods; declaration due the 25th (moved to the next working day): ' + JSON.stringify(vat.q));
  ok(vat.stdOk && vat.out > 0 && vat.inp > 0 && Math.abs(vat.net - (vat.out - vat.inp)) < 1, `Q3 2026 declaration: VAT ${vat.out} − deductions ${vat.inp} = ${vat.net}`);
  ok(vat.thirds.length===3 && vat.thirds.map(t => t.due).join()==='2026-10-28,2026-11-30,2026-12-28' && Math.abs(vat.thirds.reduce((s, t) => s + t.amt, 0) - Math.round(vat.net)) < 1, 'VAT paid in three parts by the 28th (28 Nov 2026 is a Saturday → 30 Nov): ' + JSON.stringify(vat.thirds));
  ok(vat.adv > 0 && Math.abs(vat.adv - vat.off) < 1 && vat.rcm > 0 && vat.imp > 0 && vat.zero > 0, 'Q3 2026 has VAT on an advance (line 070) and its offset (line 170), tax agent VAT, customs VAT and zero-rated EAEU exports');
  ok(vat.filed && vat.paid > 0 && vat.paid < vat.net, `Q3 2026 filed; two of three parts paid by the end of November (${vat.paid} of ${vat.net})`);
  // checks: old rate, USN mode
  const ch = await page.evaluate(() => { const p = afVatPeriodFor('2026-02-10'), r = afVatReturn(p), v = r.rows.find(x => x.kind==='sale' && x.t==='std'); const was = v.out; v.out = Math.round(v.base * 0.20 * 100) / 100; const c1 = afVatChecks(r).map(c => c.key); v.out = was;
    const co = currentCompany, keep = { ...co }; Object.assign(co, { ruRegime:'usn6', ruVatMode:'usn5' }); const c2 = afVatChecks(afVatReturn(p)).map(c => c.key); Object.assign(co, { ruRegime:'usn15', ruVatMode:'exempt' }); const c3 = afVatChecks(afVatReturn(p)).map(c => c.key); Object.keys(co).forEach(k => delete co[k]); Object.assign(co, keep); return { c1, c2, c3 }; });
  ok(ch.c1.includes('oldrate'), 'Check: a 2026 sale at the old 20% is flagged');
  ok(ch.c2.includes('usnmode') && ch.c2.includes('usnded'), 'Check: USN 5% chosen but sales at 22% and input VAT deducted are flagged');
  ok(ch.c3.includes('usnthr'), 'Check: USN company over the 20 million VAT exemption threshold is told to charge VAT');
  const csv = await page.evaluate(() => { const r = afVatReturn(afVatPeriods(12).find(p => p.key==='2026-07')); return { s:afVatCsv(r, 'sales').split('\n'), p:afVatCsv(r, 'purchases').split('\n') }; });
  ok(/Operation code/.test(csv.s[0]) && csv.s.some(l => /^02,/.test(l)) && csv.s.some(l => /^01,/.test(l)) && csv.p.some(l => /^20,/.test(l)) && csv.p.some(l => /^06,/.test(l)), 'Sales book (codes 01 / 02) and purchase book (codes 01 / 06 / 20) CSVs');
  // ---------- profit tax ----------
  const ct = await page.evaluate(() => { const a = afCtEstimate('2024-25'), b = afCtEstimate('2025-26'), c = afCtEstimate('2026-27'); return { r24:a.rate, r25:b.rate, tax25:b.tax, booked25:b.booked, ret:b.retDue, bal:b.balDue, inst:c.inst.map(x => [x.label, x.due, Math.round(x.amt), Math.round(x.paid)]), fed:b.fed, reg:b.reg }; });
  ok(ct.r24===20 && ct.r25===25 && ct.fed===8 && ct.reg===17, 'Profit tax 20% to 2024, 25% from 2025 (8% federal + 17% regional)');
  ok(Math.abs(ct.tax25 - ct.booked25) < 2, `2025 profit tax computed ${ct.tax25} matches the amount booked ${ct.booked25}`);
  ok(ct.ret==='2026-03-25' && ct.bal==='2026-03-30', 'Annual return 25 March; balance 28 March (moved to Monday 30 March 2026)');
  ok(ct.inst.length===3 && ct.inst.every(x => x[2] > 0 && Math.abs(x[2] - x[3]) <= 2) && ct.inst[0][1]==='2026-04-28', '2026 advances on actual profit (Q1, half-year, 9 months) paid: ' + JSON.stringify(ct.inst));
  const usn = await page.evaluate(() => { const co = currentCompany, keep = { ...co }; Object.assign(co, { ruRegime:'usn6', ruUsnRate:6 }); const a = afCtEstimate('2025-26'); Object.assign(co, { ruRegime:'usn15', ruUsnRate:15 }); const b = afCtEstimate('2025-26'); Object.keys(co).forEach(k => delete co[k]); Object.assign(co, keep); return { a:{ tax0:a.tax0, red:a.reduce, tax:a.tax, rev:a.rev, ins:a.ins }, b:{ base:b.base, tax:b.tax, min:b.minTax, rev:b.rev } }; });
  ok(Math.abs(usn.a.tax0 - usn.a.rev * 0.06) < 1 && usn.a.red > 0 && usn.a.red <= usn.a.tax0 * 0.5 + 0.01 && Math.abs(usn.a.tax - (usn.a.tax0 - usn.a.red)) < 1, 'USN 6%: tax reduced by insurance contributions, up to 50% with employees');
  ok(Math.abs(usn.b.min - usn.b.rev * 0.01) < 1 && usn.b.tax >= usn.b.min && usn.b.tax >= usn.b.base * 0.15 - 1, 'USN 15%: income less expenses, with the 1% minimum tax');
  // ---------- tax agent, other taxes, ENP ----------
  const wht = await page.evaluate(() => ({ cats:AF_WHT[RB_RU].map(c => c.id), d1:afWhtDue('2026-05-20'), d2:afWhtDue('2026-05-25'), rows:afWhtRows().length, unpaid:afWhtRows().filter(r => !r.paid).length, oc:ruOtherCalc(2026), cal:ruEnsCalendar(100).map(x => x.what) }));
  ok(['div_p','div_c','gpc','int_f','roy_f','freight_f'].every(k => wht.cats.includes(k)), 'Tax agent table: dividends, civil contracts, foreign interest / royalties / freight');
  ok(wht.d1==='2026-05-28' && wht.d2==='2026-06-29', 'NDFL withheld 1–22 paid by the 28th of the month, 23rd–end by the 28th of the next (working day): ' + wht.d1 + ' / ' + wht.d2);
  ok(wht.rows > 10 && wht.unpaid===0, `Dividend withholdings recorded and paid (${wht.rows})`);
  ok(wht.oc.trT > 0 && wht.oc.adv.length===3 && wht.oc.annualDue==='2027-03-01', 'Transport tax from horsepower; advances by the 28th, balance 28 February (next working day)');
  ok(wht.cal.some(x => /VAT Q3 2026 — part 3/.test(x)) && wht.cal.some(x => /NDFL withheld/.test(x)) && wht.cal.some(x => /Injury insurance/.test(x)), 'Unified tax payment calendar lists VAT thirds, NDFL, contributions and Social Fund injury insurance');
  // ---------- screens ----------
  let t = await viewTxt('aftax', 'home');
  ok(/Current VAT declaration/.test(t) && /Unified tax payment \(ENP\)/.test(t) && /Other Russian taxes/.test(t), 'Tax & Returns overview');
  t = await viewTxt('aftax', 'vat');
  ok(/KND 1151001/.test(t) && /3·010/.test(t) && /3·070/.test(t) && /3·170/.test(t) && /2·060/.test(t) && /Sales book \(section 9\)/.test(t), 'VAT declaration lines (section 3, section 2) and book downloads');
  t = await viewTxt('aftax', 'register');
  ok(/purchase book \(section 8\)/.test(t) && !/BURS/.test(t), 'Sales & purchase books tab (no Botswana text)');
  t = await viewTxt('aftax', 'adv');
  ok(/Advance received from a customer/.test(t) && /Art\. 171\(8\)/.test(t), 'VAT on advances tab');
  t = await viewTxt('aftax', 'ct');
  ok(/Federal budget 8%/.test(t) && /Quarterly advances/.test(t), 'Profit tax tab');
  t = await viewTxt('aftax', 'other');
  ok(/Corporate property tax/.test(t) && /Transport and land tax/.test(t) && /Tourist tax/.test(t) && /Unified tax payment calendar/.test(t), 'Property, land, transport, tourist tax and ENP calendar');
  t = await viewTxt('aftax', 'settings');
  ok(/KPP/.test(t) && /OGRN/.test(t) && /Tax regime/.test(t) && /Insurance contributions tariff/.test(t), 'Settings: INN, KPP, OGRN, regime, tariff, injury rate');
  t = await viewTxt('aftax', 'rules');
  ok(/22% from 1 January 2026/.test(t) && /20 million \(2026\)/.test(t) && /1\/300 of the key rate/.test(t), 'Rules & penalties');
  // ---------- VAT on advances posting ----------
  const adv = await page.evaluate(async () => { const n0 = state.vouchers.length, cust = state.ledgers.find(l => aiIsCustomer(l)).id; await ruPostAdvance(cust, 122000, '2026-12-05'); const v = state.vouchers.find(x => x.ruAdv && x.date==='2026-12-05'); const vat = v ? v.ruAdv.vat : 0; if(v) await ruOffsetAdvance(v.id, '2026-12-09'); const off = state.vouchers.find(x => x.ruAdvOff===(v && v.id)); return { n:state.vouchers.length - n0, vat, off:!!off, row:v ? afVatRow(v).t : '' }; });
  ok(adv.n===2 && adv.vat===22000 && adv.off && adv.row==='adv', 'Advance of 122,000 → VAT 22,000 (22/122) charged, then offset at shipment');
  // ---------- company compliance ----------
  const corp = await page.evaluate(() => { const o = afCorpObligations(); return { ids:o.map(x => x.id), na:ruNetAssets('2025-12-31'), cc:ruCharter(), thr:afBoThreshold(), agm:(o.find(x => x.id==='agm') || {}).due, fs:(o.find(x => x.id==='bo-fs') || {}).due }; });
  ok(['bo-fs','agm','egrul','bo','rsv','efs','okved','vacsched','mil','rkn'].every(k => corp.ids.includes(k) || (k==='rkn')) && corp.ids.includes('audit-no'), 'Compliance calendar: statements to GIR BO, AGM, EGRUL, beneficial owners, RSV / 6-NDFL, EFS-1, OKVED, vacation schedule, military records, audit test: ' + corp.ids.join(','));
  ok(corp.fs==='2026-03-31' && corp.agm==='2026-04-30' && corp.thr===25, 'Statements by 31 March, LLC meeting by 30 April, beneficial owner threshold 25%');
  ok(corp.na > corp.cc && corp.cc===10000000, `Net assets ${corp.na} checked against the charter capital ${corp.cc}`);
  const na = await page.evaluate(() => { const p = afCorp().profile, was = p.charterCapital; p.charterCapital = 9e12; const ids = afCorpObligations().map(x => x.id); p.charterCapital = was; return ids; });
  ok(na.includes('netassets'), 'Net assets below the charter capital raise a duty to reduce the capital or liquidate');
  t = await viewTxt('afcorp', 'registers');
  ok(/more than 25%/.test(t) && !/holds 25% or more/.test(t), 'Registers: 115-FZ beneficial owner rule; company shareholder looked through');
  t = await viewTxt('afcorp', 'laws');
  ok(/129-FZ/.test(t) && /152-FZ/.test(t) && /Sanctions/.test(t), 'Laws tab includes registration, personal data and a sanctions note');
  t = await viewTxt('afcorp', 'profile');
  ok(/Charter capital/.test(t) && /MChD/.test(t) && /Roskomnadzor/.test(t), 'Profile: charter capital, MChD, e-signature, till, SOUT, Roskomnadzor');
  // ---------- payroll ----------
  const pay = await page.evaluate(() => { const e = { afResident:true, ruKids:2, ruKidsDis:0 };
    const a = ruPayCalc(e, { basic:100000 }, '2025-01', { gross:0, taxable:0 }, { tariff:'std', injury:0.2 });
    const b = ruPayCalc({ afResident:true }, { basic:300000 }, '2025-12', { gross:3300000, taxable:3300000 }, { tariff:'std', injury:0.2 });
    const c = ruPayCalc({ afResident:false }, { basic:100000 }, '2026-03', null, { tariff:'std', injury:0.2 });
    const d = ruPayCalc({ afResident:true }, { basic:200000 }, '2026-12', { gross:2900000, taxable:2900000 }, { tariff:'std', injury:0.2 });
    const sme = ruPayCalc({ afResident:true }, { basic:100000 }, '2025-03', null, { tariff:'sme', injury:0.2 });
    const it = ruPayCalc({ afResident:true }, { basic:100000 }, '2026-03', null, { tariff:'it', injury:0.2 });
    const kidsCap = ruPayCalc(e, { basic:100000 }, '2025-06', { gross:500000, taxable:480000 }, { tariff:'std', injury:0.2 });
    return { a, b, c, d, sme, it, kidsCap, k24:ruKidsMonthly({ ruKids:3, ruKidsDis:1 }, 2024), k25:ruKidsMonthly({ ruKids:3, ruKidsDis:1 }, 2025), tax:[ruNdflTax(2400000, 2025), ruNdflTax(6000000, 2025), ruNdflTax(6000000, 2024), ruNdflTax(6000000, 2020)] }; });
  ok(pay.a.kids===4200 && pay.a.ndfl===Math.round((100000 - 4200) * 0.13) && pay.a.ins===30000 && pay.a.inj===200, 'Two children: 1,400 + 2,800 deduction (2025); NDFL 13%; contributions 30%; injury 0.2%: ' + JSON.stringify(pay.a));
  ok(pay.b.ndfl===45000, 'NDFL 15% above 2.4 million roubles of year-to-date income (2025): ' + pay.b.ndfl);
  ok(pay.c.ndfl===30000 && pay.c.kids===0, 'Non-resident: 30% without deductions');
  ok(Math.abs(pay.d.ins - (79000 * 0.30 + 121000 * 0.151)) < 0.02, 'Contributions cross the 2,979,000 base in December 2026: 30% then 15.1% — ' + pay.d.ins);
  ok(Math.abs(pay.sme.ins - (22440 * 1.5 * 0.30 + (100000 - 33660) * 0.15)) < 0.02, 'SME 2025: 30% up to 1.5 × MROT, 15% above — ' + pay.sme.ins);
  ok(Math.abs(pay.it.ins - 15000) < 0.02, 'IT company 2026: 15% up to the base — ' + pay.it.ins);
  ok(pay.kidsCap.kids===0, 'Child deductions stop once year-to-date income passes 450,000 roubles');
  ok(pay.k24===1400 + 1400 + 3000 + 12000 && pay.k25===1400 + 2800 + 6000 + 12000, 'Child deduction amounts before and from 2025 (incl. a child with a disability)');
  ok(Math.round(pay.tax[0])===312000 && Math.round(pay.tax[1])===312000 + 390000 + 180000 && Math.round(pay.tax[2])===650000 + 150000 && Math.round(pay.tax[3])===780000, 'Progressive NDFL scale 2025 vs 2021–2024 vs flat 13%');
  const run = await page.evaluate(() => { const e = state.employees.find(x => x.id==='ar_e1'); payrollMonth = '2026-12'; const p = proratedSalaryFigures(e, 31, 31), c = employeeEmployerContribBreakdown(e), ytd = ruYtd(e, '2026-12'); return { tds:p.tds, pf:p.pf, net:p.netPay, gross:p.gross, ins:c.pf, inj:c.esi, ytd:ytd.gross }; });
  ok(run.pf===0 && run.tds > 0 && run.ytd > 2400000 && run.tds >= Math.round(run.gross * 0.15) - 1 && run.ins > 0 && run.inj > 0, 'Payroll run hook: December NDFL at the higher band on year-to-date income; employer contributions from the annual base: ' + JSON.stringify(run));
  t = await viewTxt('payroll', 'returns');
  ok(/6-NDFL \(quarter\)/.test(t) && /RSV \(quarter\)/.test(t) && /EFS-1/.test(t) && /Year to date/.test(t), 'Payroll: 6-NDFL, RSV, EFS-1 and personalised data');
  const pcsv = await page.evaluate(() => ({ n:afPayCsv('ndfl6', '2026-09').split('\n'), r:afPayCsv('rsv', '2026-09').split('\n'), e:afPayCsv('efs', '2026-09'), p:afPayCsv('pers', '2026-09').split('\n') }));
  ok(pcsv.n.length > 7 && /NDFL withheld/.test(pcsv.n[0]) && pcsv.r.length > 7 && /SNILS/.test(pcsv.r[0]) && /injury/.test(pcsv.e) && pcsv.p.length > 7, 'Report CSVs: 6-NDFL, RSV, EFS-1, personalised data');
  t = await viewTxt('payroll', 'exit');
  ok(/Vacation pay/.test(t) && /29\.3/.test(t), 'Vacation pay calculator');
  await page.evaluate(() => { AF_PAY.calc.kind = 'sick'; AF_PAY.calc.days = 7; AF_PAY.calc.rec = 9; }); t = await viewTxt('payroll', 'exit');
  ok(/Paid by the employer — first 3 day/.test(t) && /Social Fund directly — 4 day/.test(t) && /100%/.test(t), 'Sick pay: 3 days employer, rest Social Fund, 100% for 8+ years');
  await page.evaluate(() => { AF_PAY.calc.kind = 'dis'; AF_PAY.calc.reason = 'red'; AF_PAY.calc.days = null; }); t = await viewTxt('payroll', 'exit');
  ok(/unused vacation days/.test(t) && /Severance on redundancy/.test(t), 'Dismissal: unused leave and redundancy severance');
  t = await viewTxt('payroll', 'rules');
  ok(/2,979,000/.test(t) && /27,093/.test(t) && /450,000/.test(t), 'Payroll rules: 2026 base, MROT, child deduction limit');
  t = await page.evaluate(() => { view = 'payroll'; payrollSubTab = 'employees'; employeeDraft = JSON.parse(JSON.stringify(state.employees[0])); render(); const d = document.createElement('div'); d.innerHTML = employeeDraftForm(); return d.textContent; });
  ok(/Russia details/.test(t) && /Children \(deduction\)/.test(t) && /SNILS/.test(t) && /NDFL \(personal income tax\)/.test(t) && /Injury insurance \(employer\)/.test(t) && !/Botswana|Omang|PAYE/.test(t), 'Employee form: INN, SNILS, passport, children, NDFL, contributions and injury');
  // ---------- invoice, e-documents ----------
  const inv = await page.evaluate(() => { const v = state.vouchers.filter(x => x.type==='Sales' && x.date >= '2026-01-01' && x.vat && x.vat.t==='std' && x.items).pop(), h = afTaxInvoiceHtml(v), d = document.createElement('div'); d.innerHTML = h; const f = einvFile(v); return { t:d.textContent, xml:f && f.text, name:f && f.name }; });
  ok(/UNIVERSAL TRANSFER DOCUMENT \(UPD\)/.test(inv.t) && /INN \/ KPP/.test(inv.t) && /22%/.test(inv.t) && /Chief Accountant/.test(inv.t), 'Sales invoice prints as a UPD (status 1) with INN / KPP, 22% and signatures');
  ok(inv.xml && /ВерсФорм="5\.03"/.test(inv.xml) && /НалСт="22%"/.test(inv.xml) && /^ON_NSCHFDOPPR_/.test(inv.name), 'UPD XML in the FNS format 5.03');
  t = await viewTxt('einv', '');
  ok(/UPD through an EDO operator/.test(t) && !/BURS/.test(t), 'E-documents hub for Russia');
  // ---------- calculator ----------
  const calc = await page.evaluate(() => { vform = { type:'Sales', date:'2026-11-20', entries:[], narration:'' }; vform.vatc = null; const c = afCalcState(); c.t = 'r10'; c.party = state.ledgers.find(l => aiIsCustomer(l)).id; c.ledger = 'af_sales'; c.lines = [{ itemId:'', desc:'Book', qty:1, rate:1000 }];
    const h = afVatCalculator(), r = afCalcEntries(); vform.type = 'Purchase'; vform.vatc = null; const c2 = afCalcState(); c2.t = 'rcm_svc'; c2.party = state.ledgers.find(l => aiIsSupplier(l)).id; c2.ledger = 'af_soft'; c2.lines = [{ itemId:'', desc:'Support', qty:1, rate:1000 }]; const h2 = afVatCalculator(), r2x = afCalcEntries(); vform = null;
    return { adv:/value="adv"/.test(h), vat:r.L.find(e => e.ledgerId==='l_vat_out'), etr:/Supplier’s invoice \/ UPD no\./.test(h2), rcm:r2x.L.filter(e => /rcm/.test(e.ledgerId)).map(e => e.dr + e.cr) }; });
  ok(!calc.adv && calc.vat && calc.vat.cr===100, 'Calculator: 10% sale posts 100 of VAT; “advance” is not offered on a voucher');
  ok(calc.etr && calc.rcm.join()==='220,220', 'Calculator: supplier invoice no. on purchases; tax agent VAT 22% posted both ways');
  // ---------- wizard, landing, statutory checks, AI ----------
  const wiz = await page.evaluate(() => { coform = { country:'India' }; uaeCoApplyCountry(RB_RU); const a = uaeCoCountryChooser(), st = afCoStepTax(), f = afCoCompanyFields({ country:RB_RU, afPin:'7707083893', ruRegime:'usn6', ruKpp:'770701001', afRegNo:'1027700132195' }), bad = afCoValidateTax({ country:RB_RU, afPin:'7707083894' }); const out = { chooser:/data-co-country="Russia"/.test(a) && /cw-country-1[0-9]/.test(a), st:/Tax regime/.test(st) && /KPP/.test(st), cur:coform.currencySymbol, fy:coform.fyStart, f, bad:!!bad }; coform = null; return out; });
  ok(wiz.chooser && wiz.st && wiz.cur==='₽' && /-01-01$/.test(wiz.fy), 'Create Company: Russia button, FNS step with KPP and regime, roubles, calendar year');
  ok(wiz.f.ruRegime==='usn6' && wiz.f.ruVatMode==='exempt' && wiz.f.afVatOn===false && wiz.f.ruKpp==='770701001' && wiz.bad, 'New USN company: VAT-exempt by default; a wrong INN is refused');
  const misc = await page.evaluate(() => { const F = rbIntlStatutoryChecks({ bounds:fyBoundsForLabel('2026-27') }), a = aiChatAnswer('when is ndfl due'), b = aiChatAnswer('vat declaration'); return { F:F.map(x => x.category), a:a && a.text, b:b && b.text, fy:rbFyHelp88('Russia'), note:uaeIfrsNote(), lab:rbIfrsTaxLabel() }; });
  ok(Array.isArray(misc.F), 'Internal Audit statutory checks run for Russia (' + misc.F.join('; ') + ')');
  ok(/28th/.test(misc.a) && /VAT declaration/.test(misc.b) && /calendar year/.test(misc.fy) && /profit tax/.test(misc.lab), 'AI Accountant answers NDFL and VAT questions; FY help; statements label');
  const land = await page.evaluate(() => { landingCountry = 'ru'; const h = lxPanelHtml(); landingCountry = null; return h; });
  ok(/Russian Federation/.test(land) && /VAT 22%/.test(land) && /Russia demo company|Open the Russia demo/.test(land), 'Landing page: Russia panel with sample invoice at 22%');
  // ---------- other countries untouched ----------
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_ghdemo')))); tourStep = -1; modal = null; });
  const gh = await page.evaluate(() => ({ cc:document.body.dataset.rbCc, rate:afVatRate('2026-03-01'), tabs:afTaxTabs().length, per:afVatPeriodFor('2026-08-14').key }));
  ok(gh.cc==='gh' && gh.rate===20 && gh.per==='2026-08' && gh.tabs===9, 'Ghana unchanged (20%, monthly returns)');
  ok(clean(errors).length===0, 'No page errors: ' + clean(errors).slice(0, 3).join(' | '));
  console.log(`h91 Russia: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})();
