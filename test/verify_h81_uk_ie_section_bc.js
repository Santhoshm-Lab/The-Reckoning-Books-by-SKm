// h81 — UK & Ireland section B (pay runs, court orders, BACS / SEPA, OSS, CGS, CT extras, deferred tax, FRS 102 notes, SA extras, consolidation, sole-trader demo) and C (rates & thresholds, accountant review).
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out81'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 0.011 : t);
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  let { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  // ---- pure engines
  const E = await page.evaluate(() => ({
    wk:[gbTaxWeek('2026-04-06'), gbTaxWeek('2026-04-12'), gbTaxWeek('2026-04-13'), gbTaxWeek('2027-04-05'), gbTaxWeek('2026-01-09')],
    iban:[giIbanOk('IE29 AIBK 9311 5212 3456 78'), giIbanOk('IE29AIBK93115212345679'), giIbanOk('GB82WEST12345698765432')],
    car:[gbCarPct(0, 0, false), gbCarPct(0, 150, false), gbCarPct(110, 0, false), gbCarPct(110, 0, true), gbCarPct(200, 0, true)],
    iec:ieCarBik(50000, 0, 30000, true, 2026), iec2:ieCarBik(40000, 120, 50000, false, 2026),
    nndr:[giRates(40000, 'ENG', '', false).m, giRates(40000, 'ENG', '', true).m, giRates(80000, 'ENG', '', false).m, giRates(600000, 'ENG', '', false).m],
    term:gbTermCalc({ pay:45000, penp:2000 }), ieTerm:ieTermCalc({ pay:40000, years:8, avg:52000, lump:0, noClaim:true }),
    sa:gbSaPerson(2026, 30000, { rent:12000, rentExp:2000, finCost:3000 }), cg:gbSaPerson(2026, 30000, { cg:20000 }), badr:gbSaPerson(2026, 30000, { badr:100000 }), cb:gbSaPerson(2026, 70000, { cb:2252 }),
    f11:ieF11Person(2026, 60000, { pen:10000, agePct:20 }), f11b:ieF11Person(2026, 60000, {}), f11cg:ieF11Person(2026, 60000, { cg:11270 }),
    retail:giRetail({ takings:120000, std:60000, all:80000 }),
  }));
  ok(E.wk[0].wk === 1 && E.wk[1].wk === 1 && E.wk[2].wk === 2 && E.wk[3].wk === 53 && E.wk[4].ty === 2025, `UK tax weeks: 6 Apr = week 1, 13 Apr = week 2, 5 Apr 2027 = week 53, January in the previous tax year (${JSON.stringify(E.wk)})`);
  ok(E.iban[0] && !E.iban[1] && E.iban[2], 'IBAN check digits (mod 97) validated');
  ok(E.car[0] === 4 && E.car[1] === 4 && E.car[2] === 28 && E.car[3] === 32 && E.car[4] === 37, `UK company car % 2026-27: EV 4%, 110g/km 28%, diesel +4%, cap 37% (${E.car})`);
  ok(near(E.iec.base, 20000) && E.iec.cat === 'A1' && E.iec.bik > 0 && E.iec2.pct > 0, `Irish car BIK: EV OMV reduction and category / mileage bands (EV €${E.iec.bik}, petrol ${E.iec2.pct}%)`);
  ok(E.nndr.join() === '43.2,38.2,48,50.8', `England business rates 2026-27 set automatically: small 43.2p, RHL 38.2p, standard 48.0p, high-value 50.8p (${E.nndr})`);
  ok(near(E.term.exempt, 30000) && near(E.term.excess, 15000) && near(E.term.penp, 2000), 'UK termination: first £30,000 exempt, £15,000 excess, PENP taxed in full');
  ok(near(E.ieTerm.basic, 10160 + 765 * 8) && E.ieTerm.exempt >= E.ieTerm.basic, `Irish termination: basic exemption €10,160 + €765 per year (€${E.ieTerm.basic}), increased / SCSB checked (€${E.ieTerm.exempt})`);
  ok(near(E.sa.propInc, 10000) && near(E.sa.finRed, 600), `SA property income £10,000; finance costs relieved at 20% (£${E.sa.finRed})`);
  ok(near(E.cg.cgt, (20000 - 3000) * 0.18), `CGT 2026-27: £3,000 exempt, 18% in the basic band (£${E.cg.cgt})`);
  ok(near(E.badr.cgt, (100000 - 3000) * 0.18), `Business Asset Disposal Relief 18% from 6 April 2026 (£${E.badr.cgt})`);
  ok(near(E.cb.hicbc, 2252 * 0.5), `High Income Child Benefit Charge: 1% per £200 over £60,000 (£70,000 → 50%, £${E.cb.hicbc})`);
  ok(E.f11.it < E.f11b.it && near(E.f11b.it - E.f11.it, 4000) && near(E.f11.usc, E.f11b.usc), `Form 11 pension relief: €10,000 at 40% saves €4,000 income tax, not USC (€${E.f11b.it - E.f11.it})`);
  ok(near(E.f11cg.cgt, 10000 * 0.33), 'Irish CGT 33% after the €1,270 exemption');
  ok(near(E.retail.vat, 120000 * 0.75 * 20 / 120), `retail apportionment scheme: VAT ${E.retail.vat} on £120,000 takings at 75% standard-rated`);
  // ---- a UK company with weekly staff
  await page.evaluate(async () => {
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Ann Brook', username:'ann', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    const L = giDefaultLedgers(RB_GB, 'Private company limited by shares (Ltd)').concat([{ id:'k_sales', name:'Sales', group:'sales', opening:0 }, { id:'k_van', name:'Van', group:'fa', opening:0 }, { id:'k_sup', name:'Acme Supplies Ltd', group:'sundcr', opening:-1200, giSort:'20-00-00', giAcc:'55779911' }, { id:'k_sub', name:'Brook Sub Ltd', group:'sundeb', opening:0 }]);
    const V = [{ id:'v1', date:'2026-05-02', type:'Sales', narration:'Sales', entries:[{ ledgerId:'l_bank', dr:120000, cr:0 }, { ledgerId:'k_sales', dr:0, cr:100000 }, { ledgerId:'gi_vat_out', dr:0, cr:20000 }], vat:{ gi:1, t:'std', rate:20, net:100000, vat:20000 } },
      { id:'v2', date:'2026-05-03', type:'Purchase', narration:'Van', entries:[{ ledgerId:'k_van', dr:30000, cr:0 }, { ledgerId:'gi_vat_in', dr:6000, cr:0 }, { ledgerId:'l_bank', dr:0, cr:36000 }], vat:{ gi:1, t:'std', rate:20, net:30000, vat:6000 } },
      { id:'v3', date:'2026-07-20', type:'Sales', narration:'EU consumer', entries:[{ ledgerId:'l_bank', dr:1210, cr:0 }, { ledgerId:'k_sales', dr:0, cr:1000 }, { ledgerId:'gi_vat_out', dr:0, cr:210 }], vat:{ gi:1, t:'oss', cty:'Belgium', rate:21, net:1000, vat:210 } }];
    const emp = { id:'e1', name:'Tom Weekly', active:true, giFreq:'weekly', giTaxCode:'1257L', giNiCat:'A', giPenM:'none', salary:{ basic:2600 }, bankIFSC:'40-11-22', bankAccount:'12345678', giOrders:[{ id:'o1', type:'Attachment of earnings order (court)', ref:'AEO1', mode:'fixed', amount:50, per:300, total:200, fee:true }] };
    const emp2 = { id:'e2', name:'Sue Monthly', active:true, giTaxCode:'1257L', giNiCat:'A', salary:{ basic:3000 } };
    __fsStore.companies = __fsStore.companies || {};
    __fsStore.companies.co_k = { id:'co_k', name:'Brook Holdings Ltd', constitution:'Private company limited by shares (Ltd)', giEntity:'company', country:RB_GB, state:'England', ownerId:'u1', fyStart:'2026-04-01', booksFrom:'2026-04-01', currencySymbol:'£', currencyFormalName:'GBP', gbUtr:'1234567890', gbVrn:'GB123456789', giVatOn:true, ledgers:L, vouchers:V, employees:[emp, emp2], salaryVouchers:[], gbTax:{ cfg:{ vatFreq:'quarterly', vatStagger:1, coSort:'30-90-90', coAcc:'87654321', coName:'Brook Holdings' } }, gbCorp:{ profile:{ legalForm:'Private company limited by shares (Ltd)' } } };
    __fsStore.companies.co_ks = { id:'co_ks', name:'Brook Sub Ltd', constitution:'Private company limited by shares (Ltd)', giEntity:'company', country:RB_GB, state:'England', ownerId:'u1', fyStart:'2026-04-01', booksFrom:'2026-04-01', currencySymbol:'£', currencyFormalName:'GBP',
      ledgers:giDefaultLedgers(RB_GB, 'Private company limited by shares (Ltd)').concat([{ id:'s_sales', name:'Sales', group:'sales', opening:0 }, { id:'s_par', name:'Brook Holdings Ltd', group:'sundcr', opening:0 }]),
      vouchers:[{ id:'w1', date:'2026-06-01', type:'Sales', narration:'Sales', entries:[{ ledgerId:'l_bank', dr:40000, cr:0 }, { ledgerId:'s_sales', dr:0, cr:40000 }] }], employees:[], salaryVouchers:[], gbTax:{ cfg:{} }, gbCorp:{} };
    await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id === 'co_k')))); tourStep = -1; modal = null;
  });
  await page.waitForTimeout(300);
  // pay runs through the screen
  const R = await page.evaluate(async () => {
    view = 'payroll'; payrollSubTab = 'statutory'; GI_PAY.pt = 'runs'; render(); const $ = id => document.getElementById(id);
    $('g9RunF').value = 'weekly'; $('g9RunD').value = '2026-04-10'; document.querySelector('[data-g9-act="runnew"]').click(); await new Promise(r => setTimeout(r, 200));
    const r1 = giRuns()[0], c1 = r1 && r1.items[0].calc; document.querySelector(`[data-g9-act="runpost"][data-k="${r1.id}"]`).click(); await new Promise(r => setTimeout(r, 300));
    $('g9RunD').value = '2026-04-17'; document.querySelector('[data-g9-act="runnew"]').click(); await new Promise(r => setTimeout(r, 200));
    const r2 = giRuns().find(r => r.date==='2026-04-17'), c2 = r2.items[0].calc; await giPostRun(r2);
    for(const d of ['2026-04-24','2026-05-01','2026-05-08']){ const r = { id:uid('run'), freq:'weekly', date:d, items:[{ empId:'e1' }] }; giRunCalc(r); giRuns().push(r); await giPostRun(r); }
    const last = giRuns()[giRuns().length - 1].items[0].calc;
    const files = giBacs(giPayBankRows('run:' + r1.id), 'WAGES'), bad = giBacs([{ name:'X', sort:'1', acc:'2', amt:10 }], 'W');
    giTax().cfg.coIban = 'IE29AIBK93115212345678'; const sepa = giSepa([{ name:'Tom & Co', iban:'GB82WEST12345698765432', amt:100.5 }], 'WAGES', '2026-04-10', 'SALA'), sepaBad = giSepa([{ name:'Y', iban:'IE00XXXX', amt:5 }], 'W', '2026-04-10', 'SALA');
    const pr = giPayRows(s => s.month==='2026-04'), p32 = gbP32(gbTaxYear('2026-04'));
    const elig = state.employees.filter(e => !giPaidByRuns(e)).map(e => e.id);
    return { c1:{ gross:c1.gross, tax:c1.tax, ee:c1.ee, er:c1.er, ord:c1.orders, net:c1.net, wk:c1.gi.wk }, c2:{ tax:c2.tax, wk:c2.gi.wk }, ordPaid:giOrderPaid('e1', 'o1'), lastOrd:last.orders, posted:giRuns().filter(r => r.posted).length,
      vch:state.vouchers.filter(v => /pay run/i.test(v.narration || '')).length, bacs:files.text.split('\r\n').filter(Boolean).map(l => l.length), bacsErr:files.errs, badErr:bad.errs.length, sepa:{ err:sepa.errs, ok:/pain\.001\.001\.03/.test(sepa.text) && /<CtrlSum>100\.50<\/CtrlSum>/.test(sepa.text) && /Tom &amp; Co/.test(sepa.text) }, sepaBad:sepaBad.errs.length,
      prN:pr.length, p32:JSON.stringify(p32).length > 10, elig };
  });
  ok(near(R.c1.gross, 600) && near(R.c1.tax, 71.60) && near(R.c1.ee, 28.64) && near(R.c1.er, 75.60) && R.c1.wk === 1, `weekly run, week 1, £600, 1257L: PAYE £71.60, employee NIC £28.64, employer NIC £75.60 (got ${JSON.stringify(R.c1)})`);
  ok(near(R.c2.tax, 71.60) && R.c2.wk === 2, `week 2 cumulative PAYE stays £71.60 (got ${R.c2.tax}, week ${R.c2.wk})`);
  ok(near(R.c1.ord, 51) && near(R.ordPaid, 200) && near(R.lastOrd, 0), `attachment of earnings: £50 + £1 fee a week, stops at the £200 total (paid ${R.ordPaid}, last week ${R.lastOrd})`);
  ok(R.posted === 5 && R.vch >= 5, `5 weekly runs posted to the books (${R.vch} journals)`);
  ok(R.bacs.every(n => n === 100) && R.bacs.length === 2 && !R.bacsErr.length && R.badErr > 0, `BACS Standard 18: 100-character records + contra; bad sort code rejected (${R.bacs} ${R.bacsErr})`);
  ok(R.sepa.ok && !R.sepa.err.length && R.sepaBad > 0, 'SEPA pain.001.001.03 credit transfer: control sum, escaped names, IBAN check');
  ok(R.prN >= 3 && R.p32, `posted runs feed the payroll reports / P32 (${R.prN} rows in April)`);
  ok(R.elig.join() === 'e2', 'weekly staff are left out of the monthly Run Payroll');
  // VAT extras, CT extras, deferred tax, notes, consolidation, review, rates
  const X = await page.evaluate(async () => {
    const out = {}, fy = giFyList().find(f => f.start==='2026-04-01') || giCurFy();
    const q = giOssQuarters(8).find(p => p.from==='2026-07-01'); out.oss = q ? giOssReturn(q) : null; out.dist = giEuDistance(2026);
    giTax().cfg.vatGroup = true; const lb = state.ledgers.find(l => l.id==='k_sub'); lb.giVatGrp = true;
    state.vouchers.push({ id:'v9', date:'2026-05-05', type:'Sales', narration:'to group member', entries:[{ ledgerId:'k_sub', dr:6000, cr:0 }, { ledgerId:'k_sales', dr:0, cr:5000 }, { ledgerId:'gi_vat_out', dr:0, cr:1000 }], vat:{ gi:1, t:'std', rate:20, net:5000, vat:1000 } });
    const P = giVatPeriods(8).find(p => p.from==='2026-04-01'); out.vg = giVatReturn(P).b1; giTax().cfg.vatGroup = false; out.vgOff = giVatReturn(P).b1; state.vouchers.pop();
    const before = giCt(fy); const c = giCtCfg(fy); c.gProc = 50000; c.gCost = 20000; c.pbProfit = 10000; const after = giCt(fy); out.ct = { b:before.ttp, a:after.ttp, gains:after.gains, pb:after.pb };
    c.gProc = 0; c.gCost = 0; c.pbProfit = 0;
    out.dt = giDeferredTax(fy); out.notes = giNotes(fy);
    giTax().ct61 = [{ date:'2026-07-15', payee:'Mr Lender', gross:1000 }]; const cq = gbCt61Quarters(8).find(p => p.from==='2026-07-01'); out.ct61 = cq ? gbCt61(cq) : null;
    giCorp().leases.push({ name:'Warehouse', start:'2026-04-01', months:60, pay:1000, rate:6 }); out.lease = giLeaseCalc(giCorp().leases[0], '2026-04-01');
    giCorp().group.push({ id:'co_ks', pct:80, acqDate:'2026-04-01', acqCost:10000, acqNa:5000 }); await giConsolidate(fy); out.grp = GI81_GRP ? { pat:GI81_GRP.pl.pat, nci:GI81_GRP.bs.nci, gw:GI81_GRP.bs.gw, n:GI81_GRP.parts.length - 1, subNa:GI81_GRP.parts[1] && GI81_GRP.parts[1].na } : null;
    out.status = giRatesStatus();
    state.gbTax.rates = { GB:{ 2026:{ pa:15000 } } }; out.paOv = gbTy(2026).pa; state.gbTax.rates = {}; out.paBack = gbTy(2026).pa;
    out.carried = (() => { const s = GI81_MAXY.GB; GI81_MAXY.GB = 2025; try{ return giRatesStatus(); } finally { GI81_MAXY.GB = s; } })();
    out.rv = giReviewData(fy); out.rv = { n:out.rv.notes.length, pay:out.rv.pay, tb:out.rv.tb };
    return out;
  });
  ok(X.oss && near(X.oss.vat, 210) && near(X.dist, 1000), `One-Stop Shop: Belgian consumer sale €/£1,000 at 21% → OSS VAT ${X.oss && X.oss.vat}, distance sales ${X.dist}`);
  ok(near(X.vgOff - X.vg, 1000), `VAT group: supplies to a group member are left out of the return (box 1 ${X.vgOff} → ${X.vg})`);
  ok(near(X.ct.a - X.ct.b, 30000 - 6000) && near(X.ct.pb, 6000), `CT600: chargeable gain £30,000 added; Patent Box £10,000 → £6,000 deduction (10% effective) (${JSON.stringify(X.ct)})`);
  ok(Math.abs(X.dt.diff - (X.dt.nbv - X.dt.wdv)) < 0.02 && near(X.dt.dtl, X.dt.diff * X.dt.rate / 100 - X.dt.loss * X.dt.rate / 100, 0.02), `deferred tax: (NBV ${X.dt.nbv} − tax WDV ${X.dt.wdv}) × ${X.dt.rate}% = ${X.dt.dtl}`);
  ok(/Accounting policies/i.test(X.notes) && /employees/i.test(X.notes) && /Tangible|fixed assets/i.test(X.notes), 'FRS 102 notes: accounting policies, staff numbers, fixed assets');
  ok(X.ct61 && near(X.ct61.tax, 200), 'CT61: 20% income tax on £1,000 interest paid to an individual');
  ok(X.lease && near(X.lease.liab, 51725.56, 0.05) && near(X.lease.rou, X.lease.liab, 0.05), `FRS 102 (2026) lease: £1,000 a month for 60 months at 6% → liability and right-of-use asset £51,725.56 (got £${X.lease && X.lease.liab})`);
  ok(X.grp && X.grp.n === 1 && near(X.grp.gw, 6000 - 600, 5) && near(X.grp.nci, X.grp.subNa * 0.2, 0.05), `group consolidation: goodwill £6,000 (cost £10,000 − 80% × £5,000) less a year’s amortisation = £${X.grp && X.grp.gw}; non-controlling interest 20% = £${X.grp && X.grp.nci}`);
  ok(!X.status.carried && X.paOv === 15000 && X.paBack === 12570 && X.carried.carried, 'rates & thresholds: user figure overrides the built-in one; a future year with no figures is flagged as carried forward');
  ok(X.rv.n >= 1 && X.rv.pay.n === 1 && near(X.rv.pay.gross, 3000) && near(X.rv.tb, -1200), `accountant review pack: 5 weekly runs (£3,000 gross) and the £1,200 opening-balance difference flagged (${JSON.stringify(X.rv)})`);
  // screens
  for(const [v, k, f] of [['payroll', 'runs', 'runs'], ['payroll', 'files', 'files'], ['gbtax', 'vatx', 'vatx'], ['gbtax', 'review', 'review'], ['gbtax', 'settings', 'rates'], ['gbcorp', 'group', 'group'], ['gbcorp', 'leases', 'leases']]){
    await page.evaluate(([v, k]) => { view = v; if(v==='payroll'){ payrollSubTab = 'statutory'; GI_PAY.pt = k; } else if(v==='gbtax') giUi.vt = k; else gicUi.vt = k; render(); window.scrollTo(0, 0); const el = v==='payroll' && document.querySelector('.gi8-pay'); if(el) el.scrollIntoView(); }, [v, k]); await page.waitForTimeout(120);
    if(k==='settings') await page.evaluate(() => { const el = document.querySelector('[data-g9-rate]'); if(el) el.scrollIntoView(); });
    await page.screenshot({ path:`${OUT}/t_${f}.png` });
  }
  const sv = await page.evaluate(async () => { view = 'gbtax'; giUi.vt = 'review'; render(); document.getElementById('g9RvN').value = 'A. Accountant'; document.querySelector('[data-g9-act="revsign"]').click(); await new Promise(r => setTimeout(r, 200)); return { rec:Object.values(giTax().review || {}).flat().length, txt:/Reviewed by A\. Accountant/.test(document.getElementById('app').textContent) }; });
  ok(sv.rec === 1 && sv.txt, 'accountant sign-off recorded and shown');
  const e1 = clean(errors); await browser.close();
  // ---- Irish weekly run + sole-trader demo
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } }));
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true };
    await ensureSkDemoCompany(); await loadCompanies(); });
  const D = await page.evaluate(async () => {
    const c = companies.find(c => c.id === 'co_ukstdemo'); if(!c) return null;
    await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null;
    const sa = gbSaCompute(2025);
    return { name:c.name, cons:c.constitution, demos:RB_DEMO_COS.length, runs:giRuns().length, posted:giRuns().filter(r => r.posted).length, emp:state.employees.length, tabs:giTabs().map(t => t[0]).join(), vf:Object.keys(giTax().vatFiled || {}).length, sa:{ liab:sa.liab, profit:sa.tp.taxable } };
  });
  ok(D && /UK Sole Trader Model/.test(D.name) && D.demos === 13, `9th demo company: ${D && D.name}`);
  ok(D && D.runs > 40 && D.posted === D.runs && D.emp >= 1, `sole-trader demo has a weekly-paid apprentice (${D && D.runs} posted runs)`);
  ok(D && /sa/.test(D.tabs) && /mtd/.test(D.tabs) && !/\bct\b/.test(D.tabs) && D.vf > 0 && D.sa.profit > 0, `sole-trader demo: Self Assessment, MTD, filed VAT returns (profit £${D && D.sa.profit}, tax £${D && D.sa.liab})`);
  await page.evaluate(() => { view = 'payroll'; payrollSubTab = 'statutory'; GI_PAY.pt = 'runs'; render(); const el = document.querySelector('.gi8-pay'); if(el) el.scrollIntoView(); }); await page.waitForTimeout(150); await page.screenshot({ path:OUT + '/t_st_runs.png' });
  const I = await page.evaluate(async () => {
    const c = companies.find(c => c.id === 'co_iedemo'); await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null;
    const e = { id:'ie9', name:'Aoife Weekly', active:true, giFreq:'weekly', ieStatus:'single', iePrsi:'A', salary:{ basic:3466.67 } }; state.employees.push(e);
    const r = { id:'rie', freq:'weekly', date:'2026-01-02', items:[{ empId:'ie9', basic:800 }] }; giRunCalc(r); const c1 = r.items[0].calc;
    const I = ieIntrastat(2026); state.employees.pop();
    return { tax:c1.tax, usc:c1.usc, prsi:c1.ee, er:c1.er, wk:c1.gi.wk, intr:I.arr >= 0, tabs:giTabs().map(t => t[0]).join() };
  });
  // week 1 2026: €800; SRCOP 44,000/52 = 846.15 → 800 × 20% = 160 − credits (2,000 + 2,000)/52 = 76.92 → 83.08
  ok(near(I.tax, 83.08, 0.02) && I.wk === 1, `Irish weekly run, week 1, €800: PAYE €83.08 (got ${I.tax})`);
  ok(I.usc > 0 && near(I.prsi, 800 * 0.042, 0.02) && I.er > 0, `USC ${I.usc}, PRSI Class A 4.2% €${I.prsi}, employer €${I.er}`);
  ok(/vatx/.test(I.tabs) && /review/.test(I.tabs), 'Ireland: OSS & Intrastat and Accountant review tabs');
  await page.evaluate(() => { view = 'gbtax'; giUi.vt = 'vatx'; render(); window.scrollTo(0, 0); }); await page.waitForTimeout(150); await page.screenshot({ path:OUT + '/t_ie_vatx.png' });
  const e2 = clean(errors); await browser.close();
  ok(!e1.length && !e2.length, 'no errors ' + [...e1, ...e2].slice(0, 3).join(' | '));
  console.log(`h81 UK + Ireland section B & C: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
