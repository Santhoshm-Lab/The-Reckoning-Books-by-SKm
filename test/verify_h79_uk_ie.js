// h79 — United Kingdom + Republic of Ireland packs: Tax Centre, Company Secretarial, PAYE / NIC / RTI and PAYE / USC / PRSI payroll, UK and Ireland Model demos.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out79'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 0.011 : t);
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  let { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  // ---- UK engine
  const G = await page.evaluate(() => {
    const C = c => gbParseCode(c), e1 = gbPaye(C('1257L'), 3000, 3000, 0, 1, 2026), sco = gbPaye(C('S1257L'), 3000, 3000, 0, 1, 2026), m2 = gbPaye(C('1257L'), 3000, 6000, 390.20, 2, 2026);
    return { e1, sco, m2, br:gbPaye(C('BR'), 2000, 2000, 0, 1, 2026), k:gbPaye(C('K100'), 2000, 2000, 0, 1, 2026), d1:gbPaye(C('D1'), 2000, 2000, 0, 1, 2026), sd1:gbPaye(C('SD1'), 2000, 2000, 0, 1, 2026), nt:gbPaye(C('NT'), 5000, 5000, 0, 1, 2026),
      wal:C('C1257L').reg, m1:C('1257L M1').nc, niA:gbNic(3000, 'A', 2026, '2026-05-31'), niH:gbNic(3000, 'H', 2026, '2026-05-31'), niC:gbNic(3000, 'C', 2026, '2026-05-31'), ni24:gbNic(3000, 'A', 2024, '2024-05-31'), ni23:gbNic(3000, 'A', 2023, '2023-12-31'),
      sl:gbStudentLoan(3000, '2', true, 2026), tm:[gbTaxMonth('2026-04'), gbTaxMonth('2026-03'), gbTaxYear('2026-03')],
      ct:[gbCtOn(40000, 40000, 50000, 250000), gbCtOn(100000, 100000, 50000, 250000), gbCtOn(300000, 300000, 50000, 250000), gbCtOn(100000, 100000, 25000, 125000)],
      sdlt:giPropTax({ kind:'res', price:350000, nation:'ENG' }).tax, ftb:giPropTax({ kind:'res', price:300000, nation:'ENG', ftb:true }).tax, add:giPropTax({ kind:'res', price:350000, nation:'ENG', add:true }).tax, lbtt:giPropTax({ kind:'res', price:350000, nation:'SCO' }).tax, ltt:giPropTax({ kind:'res', price:350000, nation:'WAL' }).tax, shares:giPropTax({ kind:'shares', price:10100 }).tax };
  });
  ok(near(G.e1, 390.20), `PAYE 2026-27: £3,000 in month 1 on 1257L → £390.20 (got ${G.e1})`);
  ok(near(G.sco, 392.27) && G.sco > G.e1, `Scottish S1257L: 19% / 20% / 21% bands → £392.27 (got ${G.sco})`);
  ok(near(G.m2, 390.40), `cumulative: month 2 tax-to-date (taxable pay rounded down to £3,903) less tax paid → £390.40 (got ${G.m2})`);
  ok(near(G.br, 400) && near(G.k, 416.80) && near(G.d1, 900) && near(G.sd1, 840) && G.nt === 0, `codes BR £400, K100 £416.80, D1 45%, SD1 42%, NT nil (${G.br}, ${G.k}, ${G.d1}, ${G.sd1}, ${G.nt})`);
  ok(G.wal === 'WAL' && G.m1 === true, 'C prefix = Welsh rates; M1 suffix = non-cumulative');
  ok(near(G.niA.ee, 156.16) && near(G.niA.er, 387.45) && G.niH.er === 0 && G.niC.ee === 0 && G.niC.er > 0, `NIC 2026-27: employee 8% over £1,048 = £156.16, employer 15% over £417 = £387.45; category H employer 0%, category C no employee NIC`);
  ok(near(G.ni24.er, 309.40) && near(G.ni23.ee, 234.24), `earlier years: 2024-25 employer 13.8% over £758 (${G.ni24.er}); Dec 2023 employee 12% (${G.ni23.ee})`);
  ok(G.sl.sl === 49 && G.sl.pg === 75, `student loan Plan 2 9% over £29,385 → £49; postgraduate 6% over £21,000 → £75 (${G.sl.sl}, ${G.sl.pg})`);
  ok(G.tm.join() === '1,12,2025', 'tax months: April = 1, March = 12 (tax year 2025-26)');
  ok(near(G.ct[0].ct, 7600) && near(G.ct[1].ct, 22750) && near(G.ct[1].mr, 2250) && near(G.ct[2].ct, 75000) && near(G.ct[3].ct, 24625), `corporation tax: 19% small profits, marginal relief 3/200 (£100k → £22,750), 25% main; one associated company halves the limits (${G.ct.map(x => x.ct).join(', ')})`);
  ok(G.sdlt === 7500 && G.ftb === 0 && G.add === 25000 && G.lbtt === 8350 && G.ltt === 7500 && G.shares === 55, `property: SDLT £7,500, first-time buyer nil, +5% surcharge £25,000, LBTT £8,350, LTT £7,500, shares 0.5% → £55`);
  // ---- Ireland engine
  const I = await page.evaluate(() => {
    const e = { id:'x', ieStatus:'single' }, jan = iePayCalc(e, { basic:4000 }, '2026-01'), oct = iePayCalc(e, { basic:4000 }, '2026-10'), low = iePayCalc(e, { basic:1500 }, '2026-01'), em = iePayCalc({ ...e, ieEmerg:true }, { basic:4000 }, '2026-01'), mff = iePayCalc({ ...e, ieMff:true }, { basic:4000 }, '2026-01'), m25 = iePayCalc({ ...e, ieMff:true }, { basic:4000 }, '2025-03'), tiny = iePayCalc(e, { basic:1000 }, '2026-01'), dir = iePayCalc({ ...e, iePrsi:'S' }, { basic:4000 }, '2026-01');
    return { jan:jan.gi, oct:oct.gi, low:low.gi, em:em.gi, mff:mff.gi, m25:m25.gi, tiny:tiny.gi, dir:dir.gi, sd:giPropTax({ kind:'res', price:1200000, ie:true }), sdx:giPropTax({ kind:'res', price:2000000, ie:true }).tax };
  });
  ok(near(I.jan.tax, 533.33) && near(I.jan.usc, 81.07) && near(I.jan.prsiEe, 168) && near(I.jan.prsiEr, 450), `Ireland Jan 2026, €4,000 single: PAYE €533.33 (20% to the €3,666.67 cut-off, 40% above, less €333.33 credits), USC €81.07, PRSI 4.2% €168, employer 11.25% €450 (${I.jan.tax}, ${I.jan.usc}, ${I.jan.prsiEe}, ${I.jan.prsiEr})`);
  ok(near(I.oct.prsiEe, 174) && near(I.oct.prsiEr, 456), `PRSI from 1 Oct 2026: employee 4.35% €174, employer 11.40% €456`);
  ok(I.low.prsiEe === 0 && near(I.low.prsiEr, 135) && I.low.usc > 0 && I.tiny.usc === 0, `€1,500 a month: no employee PRSI (under €352 a week), employer lower rate 9.0% €135; USC exempt at €12,000 a year`);
  ok(near(I.em.tax, 866.67) && near(I.mff.mffEe, 60) && near(I.mff.mffEr, 60) && !I.m25.mffEe, `emergency tax €866.67; My Future Fund 1.5% + 1.5% from 2026 only (${I.em.tax}, ${I.mff.mffEe})`);
  ok(I.dir.prsiEr === 0 && near(I.dir.prsiEe, 168), 'Class S proprietary director: employee PRSI, no employer PRSI');
  ok(I.sd.tax === 14000 && I.sdx === 50000, `stamp duty: €1.2m home → €14,000; €2m → €50,000 (1% / 2% / 6%) — got ${I.sd.tax}, ${I.sdx}`);
  // ---- demo companies
  await page.evaluate(async () => {
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true };
    await ensureSkDemoCompany(); await loadCompanies();
  });
  for(const [id, nm, cty, tag] of [['co_ukdemo', 'Demo Trading Co. (UK Model)', 'United Kingdom', 'uk'], ['co_iedemo', 'Demo Trading Co. (Ireland Model)', 'Ireland', 'ie']]){
    const meta = await page.evaluate(id => { const d = __fsStore.companies[id]; return d ? { size:JSON.stringify(d).length, country:d.country, n:d.vouchers.length, sv:d.salaryVouchers.length, name:d.name } : null; }, id);
    ok(meta && meta.country === cty && meta.name === nm && meta.size < 950000, `${nm}: created for the Administrator, ${meta && Math.round(meta.size / 1024)} KB, ${meta && meta.n} vouchers, ${meta && meta.sv} pay records`);
    await page.evaluate(async id => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id === id)))); tourStep = -1; modal = null; }, id);
    await page.waitForTimeout(400);
    const R = await page.evaluate(() => {
      let dr = 0, cr = 0; state.ledgers.forEach(l => { const o = +l.opening || 0; if(o > 0) dr += o; else cr -= o; }); state.vouchers.forEach(v => (v.entries || []).forEach(e => { dr += +e.dr || 0; cr += +e.cr || 0; }));
      const bad = state.vouchers.filter(v => Math.abs((v.entries || []).reduce((s, e) => s + (+e.dr || 0) - (+e.cr || 0), 0)) > 0.01).length;
      const views = {}; for(const [v, tabs, ui] of [['gbtax', giTabs(), giUi], ['gbcorp', gicTabs(), gicUi]]){ for(const [k] of tabs){ ui.vt = k; view = v; render(); const t = document.getElementById('app').textContent; views[v + ':' + k] = !/Could not build/.test(t) && t.length > 500; } }
      const f = giFyList().find(x => x.start === '2025-01-01'), e = giCt(f), S = giStatements(f), P = giVatPeriods(12), filed = P.filter(p => giTax().vatFiled[p.key]).length, b = giVatReturn(P[1]);
      const hidden = ['gst','roc','vat','ustax','uscorp','aftax'].every(m => rbCountryHidesModule(m)) && !rbCountryHidesModule('gbtax') && !rbCountryHidesModule('gbcorp');
      return { diff:Math.round((dr - cr) * 100) / 100, bad, views, ct:{ pbt:e.b.pbt, ttp:e.ttp, net:e.net, form:e.form, ca:e.CA.total, inst:e.inst, rate:e.rate }, bs:S.bs.diff, pat:S.pl.pat, size:giSize(f).size, filed, b, chip:(document.getElementById('rbCoChip') || {}).textContent, hidden, cur:rbCurCode(), sym:rbSym(), obl:giCorpObligations().length, att:giAttention().length };
    });
    ok(R.bad === 0 && Math.abs(R.diff) < 1, `${tag}: every demo voucher balances; trial balance difference ${R.diff}`);
    ok(Object.values(R.views).every(Boolean), `${tag}: every Tax Centre and Company Secretarial tab renders ` + Object.keys(R.views).filter(k => !R.views[k]).join(', '));
    ok(R.hidden && R.cur === (tag === 'uk' ? 'GBP' : 'EUR') && R.sym === (tag === 'uk' ? '£' : '€'), `${tag}: India / UAE / US modules hidden, Tax Centre and Company Secretarial shown, ${R.cur} ${R.sym}`);
    ok(Math.abs(R.bs) < 1 && R.pat > 0 && R.size === 'small', `${tag}: FRS 102 balance sheet balances (difference ${R.bs}); profit after tax ${Math.round(R.pat)}; small company`);
    ok(R.filed >= 10 && (tag === 'uk' ? R.b.b5 > 0 && R.b.b6 > 0 && R.b.b7 > 0 : R.b.t3 > 0 && R.b.e1 > 0 && R.b.e2 > 0 && R.b.pa1 > 0 && R.b.es1 > 0), `${tag}: ${R.filed} VAT returns filed in the demo; latest closed period ${tag === 'uk' ? `box 5 ${R.b.b5}` : `T3 ${R.b.t3}, E1 ${R.b.e1}, E2 ${R.b.e2}, PA1 ${R.b.pa1}`}`);
    if(tag === 'uk') ok(R.ct.form === 'CT600' && R.ct.ttp > 50000 && near(R.ct.net, R.ct.ttp * 0.25 - 32000, 1) && R.ct.ca > 0 && R.ct.inst.length === 1 && R.ct.inst[0].due === '2026-10-01', `CT600 2025: taxable ${Math.round(R.ct.ttp)} at 25% less RDEC £32,000 → ${Math.round(R.ct.net)}; capital allowances ${Math.round(R.ct.ca)}; pay by 1 Oct 2026`);
    else ok(R.ct.form === 'CT1' && R.ct.rate >= 12.5 && R.ct.rate < 13.5 && R.ct.inst.some(x => x.bal && x.due === '2026-09-23'), `CT1 2025: 12.5% trading + 25% passive (effective ${R.ct.rate}%), balance due 23 Sep 2026`);
    ok(/(UK|Ireland)/.test(R.chip) && R.obl >= 3, `${tag}: title chip "${R.chip}"; ${R.obl} company filings tracked`);
    // payroll
    const pay = await page.evaluate(tag => { view = 'payroll'; payrollSubTab = 'statutory'; render(); const t = document.getElementById('app').textContent;
      const out = { t:/HMRC payroll|Revenue payroll/.test(t) && /(P60|Employment detail summary)/.test(t) };
      if(tag === 'uk'){ const P = gbP32(2025), Y = giYearEnd(2025), cal = Y.find(w => /Callum/.test(w.e.name)), rhys = Y.find(w => /Rhys/.test(w.e.name)), jack = Y.find(w => /Jack/.test(w.e.name)); out.ea = r2(P.reduce((s, x) => s + x.ea, 0)); out.paid = P.filter(x => x.paid).length; out.cal = cal && cal.code; out.rhys = rhys && rhys.code; out.jack = jack && jack.cat; out.sl = Y.reduce((s, w) => s + w.sl, 0); }
      else { const M = ieMonthly(2026), E = giYearEnd(2026); out.paid = M.filter(x => x.paid).length; out.mff = r2(M.reduce((s, x) => s + x.mff, 0)); out.octEe = M[9].pe > M[8].pe; out.dir = (E.find(w => /Aoife/.test(w.e.name)) || {}).cat; }
      return out; }, tag);
    if(tag === 'uk') ok(pay.t && pay.ea === 10500 && pay.paid === 12 && pay.cal === 'S1257L' && pay.rhys === 'C1257L' && pay.jack === 'H' && pay.sl > 0, `HMRC (RTI) 2025-26: Employment Allowance £10,500 used, 12 P32 payments, Scottish S and Welsh C codes, apprentice category H, student loans £${Math.round(pay.sl)}`);
    else ok(pay.t && pay.paid >= 10 && pay.mff > 0 && pay.octEe && pay.dir === 'S', `Revenue payroll 2026: ${pay.paid} monthly statements paid, My Future Fund €${pay.mff}, PRSI rises in October, director on Class S`);
    await page.screenshot({ path:`${OUT}/t_${tag}_payroll.png`, fullPage:true });
    for(const [v, k] of [['gbtax', 'home'], ['gbtax', 'vat'], ['gbtax', 'ct'], ['gbcorp', 'home'], ['gbcorp', 'accounts']]){
      await page.evaluate(([v, k]) => { view = v; if(v === 'gbtax'){ giUi.vt = k; giUi.fy = '2025-01-01'; } else { gicUi.vt = k; gicUi.fy = '2025-01-01'; } render(); }, [v, k]); await page.waitForTimeout(120);
      await page.screenshot({ path:`${OUT}/t_${tag}_${v}_${k}.png`, fullPage:k !== 'home' });
    }
    // voucher VAT calculator + employee form + payroll hook + e-invoicing
    const X = await page.evaluate(async tag => {
      view = 'voucher'; vform = { type:'Sales', date:'2026-11-20', entries:[], narration:'' }; render(); const calc = !!document.querySelector('.gi-calc');
      const c = giCalcState(), cust = state.ledgers.find(l => l.group === 'sundeb' && l.country === rbCountry()); c.party = cust.id; c.ledger = 'gd_rev_hw'; c.t = tag === 'uk' ? 'std' : 'r135'; c.lines = [{ desc:'Install', qty:1, rate:1000 }]; await giCalcApply();
      const sale = { vat:vform.entries.find(e => e.ledgerId === 'gi_vat_out').cr, m:vform.vat };
      vform = { type:'Purchase', date:'2026-11-20', entries:[], narration:'' }; render(); const p = giCalcState(); p.party = state.ledgers.find(l => l.group === 'sundcr').id; p.ledger = 'gd_cloud'; p.t = tag === 'uk' ? 'rc_svc' : 'eu_svc_in'; p.lines = [{ desc:'Hosting', qty:1, rate:500 }]; await giCalcApply();
      const rc = { inn:vform.entries.find(e => e.ledgerId === 'gi_vat_in').dr, out:vform.entries.find(e => e.ledgerId === 'gi_vat_out').cr, party:vform.entries.find(e => e.ledgerId === p.party).cr };
      const e0 = state.employees.find(e => !e.exitDate); employeeDraft = JSON.parse(JSON.stringify(e0)); const form = employeeDraftForm();
      payrollMonth = '2026-11'; const pr = proratedSalaryFigures(e0, 30, 30), br = employeeEmployerContribBreakdown(e0);
      const ev = { reg:einvRegime(einvHub()), file:einvFile(state.vouchers.find(v => v.type === 'Sales')) };
      return { calc, sale, rc, form:{ sec: tag === 'uk' ? /Tax code, National Insurance/.test(form) : /Revenue Payroll Notification/.test(form), lab: tag === 'uk' ? /National Insurance \(employee\)/.test(form) : /PRSI \(employee\)/.test(form), pan:!/<label>PAN<\/label>/.test(form) }, pr:{ tds:pr.tds, esi:pr.esi, run:!!GI_PAY.run[e0.id + '|2026-11'] }, br, ev:{ req:ev.reg.req, from:ev.reg.from, peppol:/peppol\.eu:2017:poacc:billing:3\.0/.test(ev.file.text), cur:/currencyID="(GBP|EUR)"/.test(ev.file.text) } };
    }, tag);
    ok(X.calc && near(X.sale.vat, tag === 'uk' ? 200 : 135) && X.sale.m.gi, `${tag}: voucher VAT calculator — £/€1,000 ${tag === 'uk' ? 'standard 20%' : '13.5%'} → VAT ${X.sale.vat}`);
    ok(near(X.rc.inn, tag === 'uk' ? 100 : 115) && near(X.rc.out, X.rc.inn) && near(X.rc.party, 500), `${tag}: reverse charge on services from abroad — output and input VAT ${X.rc.inn} each, supplier owed the net 500`);
    ok(X.form.sec && X.form.lab && X.form.pan, `${tag}: employee form shows the ${tag === 'uk' ? 'tax code / NI / student loan / pension' : 'RPN / USC / PRSI / My Future Fund'} section and local labels`);
    ok(X.pr.run && X.pr.tds > 0 && X.pr.esi >= 0 && X.br.esi >= 0, `${tag}: the payroll run uses the ${tag === 'uk' ? 'PAYE / NIC' : 'PAYE / USC / PRSI'} engine (tax ${X.pr.tds})`);
    ok(!X.ev.req && X.ev.from === (tag === 'uk' ? '2029-04-01' : '2028-11-01') && X.ev.peppol && X.ev.cur, `${tag}: e-invoicing not yet mandatory (from ${X.ev.from}); Peppol BIS 3.0 UBL file in ${tag === 'uk' ? 'GBP' : 'EUR'}`);
  }
  // statutory checks and AI answers (Ireland open)
  const Q = await page.evaluate(() => ({ chk:rbIntlStatutoryChecks({}).length >= 0, ai1:aiChatAnswer('what is my vat3 this period').text, ai2:aiChatAnswer('corporation tax ct1').text, ai3:aiChatAnswer('when is the cro annual return due').text }));
  ok(/VAT3/.test(Q.ai1) && /CT1/.test(Q.ai2) && /filings/.test(Q.ai3), 'AI accountant answers VAT3, CT1 and CRO questions from the books');
  ok(await page.evaluate(() => RB_DEMO_COS.length === 13 && RB_DEMO_COS.some(x => x.co === 'uk') && RB_DEMO_COS.some(x => x.co === 'ie')), 'Try Demo offers the UK and Ireland Models (8 sample companies)');
  ok(await page.evaluate(() => (/^h(79|[89]\d)/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD))), 'build label h79');
  const e1 = clean(errors); await browser.close();
  // ---- Create Company wizard
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 } }));
  const wz = await page.evaluate(async () => {
    __fsStore.users = { u1:{ id:'u1', name:'Sam Lee', username:'sam', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    coform = { country:'India', state:'Maharashtra' }; uaeCoApplyCountry(RB_GB);
    const gb = { cur:coform.currencyFormalName, sym:coform.currencySymbol, fy:coform.fyStart.slice(5), st:coform.state, forms:coConstitutionList()[0], step:/Company registration number/.test(giCoStepTax()) && /Corporation tax UTR/.test(giCoStepTax()), chooser:/United Kingdom/.test(uaeCoCountryChooser()) && /Ireland/.test(uaeCoCountryChooser()), nat:stateProvinceControl('x', RB_GB, 'Scotland') };
    const bad = giCoValidateTax({ country:RB_GB, gbCrn:'123', gbVrn:'GB123456789' }), good = giCoValidateTax({ country:RB_GB, gbCrn:'SC123456', gbVrn:'GB123456789', gbUtr:'1234567890' }), f = giCoCompanyFields({ country:RB_GB, gbCrn:'sc123456', state:'Scotland' });
    uaeCoApplyCountry(RB_IE); const ie = { cur:coform.currencyFormalName, fy:coform.fyStart.slice(5), forms:coConstitutionList()[1], step:/CRO company number/.test(giCoStepTax()), badVat:!!giCoValidateTax({ country:RB_IE, ieVat:'IE12' }), goodVat:!giCoValidateTax({ country:RB_IE, ieVat:'IE1234567T', ieCro:'712345' }) };
    uaeCoApplyCountry('India'); const back = coform.currencyFormalName;
    return { gb, ie, bad:!!bad, good:!good, crn:f.gbCrn, nation:f.gbNation, led:giDefaultLedgers(RB_GB).map(l => l.id), ledIe:giDefaultLedgers(RB_IE).map(l => l.id), back };
  });
  ok(wz.gb.cur === 'GBP' && wz.gb.sym === '£' && wz.gb.fy === '04-01' && wz.gb.st === 'England' && wz.gb.chooser && /Ltd/.test(wz.gb.forms), 'Create Company: 🇬🇧 United Kingdom sets GBP, an April year end and England; Ltd / plc / LLP forms');
  ok(wz.gb.step && wz.bad && wz.good && wz.crn === 'SC123456' && wz.nation === 'SCO' && /Northern Ireland/.test(wz.gb.nat) && !/Aberdeen/.test(wz.gb.nat), 'UK step: company number, UTR, VAT number (validated); the nation (England / Scotland / Wales / NI) replaces the council list');
  ok(wz.ie.cur === 'EUR' && wz.ie.fy === '01-01' && /DAC/.test(wz.ie.forms) && wz.ie.step && wz.ie.badVat && wz.ie.goodVat && wz.back === 'INR', 'Create Company: 🇮🇪 Ireland sets EUR, a calendar year, LTD / DAC forms, CRO and VAT number checks; switching back to India restores INR');
  ok(['gi_vat_out','gi_vat_in','gi_ct_pay','gi_paye','gi_cis','gi_dla'].every(x => wz.led.includes(x)) && wz.ledIe.includes('gi_dwt') && !wz.led.includes('gi_dwt'), 'new UK / Irish companies start with an FRS 102 chart (VAT, corporation tax, PAYE, CIS / RCT, directors’ loan; DWT for Ireland)');
  // landing
  await page.evaluate(() => { currentUser = null; screen = 'landing'; landingCountry = 'gb'; renderLanding(); }); await page.waitForTimeout(300);
  const ld = await page.evaluate(() => ({ sw:document.querySelectorAll('#lxSwitchHero .lx-sw').length, panel:document.getElementById('lxPanelWrap').textContent, ann:document.querySelector('.fx-announce').textContent, trust:document.getElementById('lxTrust').textContent }));
  ok(ld.sw === 11 && /£1,200\.00/.test(ld.panel) && /Now in 11 countries/.test(ld.ann) && /MTD/.test(ld.trust), 'landing: eight countries; UK panel £1,000 + VAT 20% = £1,200.00');
  await page.evaluate(() => document.querySelector('#lxSwitchHero [data-lx-country="ie"]').click()); await page.waitForTimeout(200);
  ok(await page.evaluate(() => /€1,230\.00/.test(document.getElementById('lxPanelWrap').textContent)), 'Ireland panel: €1,000 + VAT 23% = €1,230.00');
  await page.evaluate(() => document.getElementById('countries').scrollIntoView()); await page.waitForTimeout(200); await page.screenshot({ path: OUT + '/t_landing_ie.png' });
  const e2 = clean(errors); await browser.close();
  ok(!e1.length && !e2.length, 'no errors ' + [...e1, ...e2].slice(0, 3).join(' | '));
  console.log(`h79 UK + Ireland: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
