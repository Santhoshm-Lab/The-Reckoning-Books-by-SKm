// h82 — UK & Ireland: 2027 rates, week-53 payroll, FRS 102 revenue contracts, fuller consolidation, gains register,
// patent box / KDB workings, more deferred tax, bank & pension file layouts, Ireland Sole Trader Model demo.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out82'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 0.011 : t);
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  let { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  const E = await page.evaluate(() => ({
    gb27:gbTy(2027), gb28nlw:gbTy(2028).nmw[0][1], ie27:ieY(2027), ie28:ieY(2028).srcop.single, prsi:[iePrsi('2027-09-30').ee, iePrsi('2027-10-01').ee, iePrsi('2027-10-01').er], lim:[ieCtLargeLimit({ start:'2026-01-01' }), ieCtLargeLimit({ start:'2027-01-01' })],
    car:[gbCarPct(0, 0, false, 2027), gbCarPct(30, 100, false, 2027), gbCarPct(60, 0, false, 2027), gbCarPct(110, 0, false, 2027), gbCarPct(0, 0, false, 2026)],
    p26:gbSaPerson(2026, 30000, { rent:12000, rentExp:2000 }), p27:gbSaPerson(2027, 30000, { rent:12000, rentExp:2000 }), p27s:gbSaPerson(2027, 30000, { rent:12000, rentExp:2000, scot:true }), p26s:gbSaPerson(2026, 30000, { rent:12000, rentExp:2000, scot:true }),
    cg27:ieF11Person(2027, 60000, { cg:11270 }).cgt, cg26:ieF11Person(2026, 60000, { cg:11270 }).cgt, cg26l:ieF11Person(2026, 60000, { cg31:11270 }).cgt,
    f27:ieF11Person(2027, 60000, {}), prsiS:IE_PRSI_S[2027],
    pb:gbPatentBoxCalc({ pbTp:100000, pbInc:200000, pbRipi:100000, pbRoutine:50000, pbD:100 }), kdb:ieKdbCalc({ kdbInc:100000, kdbQe:60000, kdbUe:30000, kdbOe:100000 }),
  }));
  ok(E.gb27.nmw[0][1] === 13.21 && E.gb27.nmw[1][1] === 11.27 && E.gb27.ni.lel === 577 && E.gb27.ni.pt === 1048 && E.gb27.sl[5] === 26025 && E.gb27.ssp === 127.55 && E.gb28nlw === 13.21, 'UK 2027-28: NLW £13.21, 18-20 £11.27, LEL £133 a week, Plan 5 £26,025, SSP £127.55; later years fall back to the latest figures');
  ok(E.ie27.srcop.single === 46500 && E.ie27.srcop.married1 === 55500 && E.ie27.cr.personal === 2125 && E.ie27.usc[1][0] === 30300 && E.ie27.nmw === 14.94 && E.ie27.erLowWk === 600 && E.ie28 === 46500, 'Ireland 2027 (Budget 2027): band €46,500, credits €2,125, USC 2% to €30,300, minimum wage €14.94, employer PRSI threshold €600');
  ok(E.prsi.join() === '4.35,4.5,11.55' && near(E.prsiS, 4.3875, 0.0001), 'PRSI 4.5% / 11.55% from 1 October 2027; Class S 2027 blended 4.3875%');
  ok(E.lim.join() === '200000,350000', 'Irish small-company preliminary tax limit €350,000 from 2027');
  ok(E.car.join() === '5,8,20,28,4', `UK company cars 2027-28: EV 5%, 1–50g with 70–129 miles 8%, 60g 20%, 110g 28% unchanged (${E.car})`);
  ok(near(E.p27.tax - E.p26.tax, 400) && near(E.p27.propExtra, 400), `property income 2027-28 at 24% in the basic band: £10,000 → +£400 (got ${E.p27.propExtra})`);
  ok(E.p27s.propExtra > 0 && E.p27s.propExtra >= E.p27.propExtra, `Scotland property income at main rates + 6 points (+£${E.p27s.propExtra})`);
  ok(near(E.cg27, 3100) && near(E.cg26, 3300) && near(E.cg26l, 3100), 'Irish CGT 31% for disposals from 7 October 2026 (33% before)');
  ok(near(E.f27.it, Math.max(0, 46500 * 0.2 + 13500 * 0.4 - 2125 - Math.min(2125, 12000))), `Form 11 2027 uses the new band and credits (income tax €${E.f27.it})`);
  ok(near(E.pb.rp, 45000) && near(E.pb.deduction, 27000), `patent box: IP share 50% → £45,000 relevant IP profit → £27,000 deduction (10% effective) (${JSON.stringify(E.pb)})`);
  ok(near(E.kdb.uplift, 18000) && near(E.kdb.qa, 78000) && near(E.kdb.deduction, 15600), `KDB: uplift capped at 30% of QE, qualifying profit €78,000 → deduction €15,600 (${JSON.stringify(E.kdb)})`);
  // ---- a UK group with weekly staff
  await page.evaluate(async () => {
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Ann Brook', username:'ann', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    const base = (extra) => giDefaultLedgers(RB_GB, 'Private company limited by shares (Ltd)').concat(extra);
    __fsStore.companies = __fsStore.companies || {};
    __fsStore.companies.co_p = { id:'co_p', name:'Brook Holdings Ltd', constitution:'Private company limited by shares (Ltd)', giEntity:'company', country:RB_GB, state:'England', ownerId:'u1', fyStart:'2026-04-01', booksFrom:'2026-04-01', currencySymbol:'£', currencyFormalName:'GBP', giVatOn:true,
      ledgers:base([{ id:'p_sales', name:'Sales', group:'sales', opening:0 }, { id:'p_div', name:'Dividends received', group:'dinc', opening:0 }]),
      vouchers:[{ id:'p1', date:'2026-05-01', type:'Sales', narration:'Sales', entries:[{ ledgerId:'l_bank', dr:100000, cr:0 }, { ledgerId:'p_sales', dr:0, cr:100000 }] }, { id:'p2', date:'2026-10-01', type:'Receipt', narration:'Dividend from Galway sub', entries:[{ ledgerId:'l_bank', dr:500, cr:0 }, { ledgerId:'p_div', dr:0, cr:500 }] }],
      employees:[{ id:'w1', name:'Tom Weekly', code:'E01', active:true, giFreq:'weekly', giTaxCode:'1257L', giNiCat:'A', giPenM:'none', salary:{ basic:2600 }, bankIFSC:'40-11-22', bankAccount:'12345678' }], salaryVouchers:[], gbTax:{ cfg:{ coSort:'30-90-90', coAcc:'87654321', coName:'Brook Holdings' } }, gbCorp:{ profile:{} } };
    __fsStore.companies.co_ie = { id:'co_ie', name:'Brook Galway DAC', constitution:'Designated activity company (DAC)', giEntity:'company', country:RB_IE, state:'Galway', ownerId:'u1', fyStart:'2026-04-01', booksFrom:'2026-04-01', currencySymbol:'€', currencyFormalName:'EUR',
      ledgers:giDefaultLedgers(RB_IE).concat([{ id:'i_sales', name:'Sales', group:'sales', opening:0 }]), vouchers:[{ id:'i1', date:'2026-06-01', type:'Sales', narration:'Sales', entries:[{ ledgerId:'l_bank', dr:50000, cr:0 }, { ledgerId:'i_sales', dr:0, cr:50000 }] }], employees:[], salaryVouchers:[], gbTax:{ cfg:{} }, gbCorp:{} };
    __fsStore.companies.co_s = { id:'co_s', name:'Brook Leeds Ltd', constitution:'Private company limited by shares (Ltd)', giEntity:'company', country:RB_GB, state:'England', ownerId:'u1', fyStart:'2026-04-01', booksFrom:'2026-04-01', currencySymbol:'£', currencyFormalName:'GBP',
      ledgers:base([{ id:'s_sales', name:'Sales', group:'sales', opening:0 }, { id:'s_exp', name:'Costs', group:'iexp', opening:0 }]), vouchers:[{ id:'s1', date:'2026-06-01', type:'Sales', narration:'Sales', entries:[{ ledgerId:'l_bank', dr:30000, cr:0 }, { ledgerId:'s_sales', dr:0, cr:30000 }] }, { id:'s2', date:'2026-11-01', type:'Sales', narration:'Sales after sale', entries:[{ ledgerId:'l_bank', dr:9999, cr:0 }, { ledgerId:'s_sales', dr:0, cr:9999 }] }, { id:'s3', date:'2026-07-01', type:'Payment', narration:'Loss-making costs', entries:[{ ledgerId:'s_exp', dr:70000, cr:0 }, { ledgerId:'l_bank', dr:0, cr:70000 }] }], employees:[], salaryVouchers:[], gbTax:{ cfg:{} }, gbCorp:{} };
    await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id === 'co_p')))); tourStep = -1; modal = null;
  });
  await page.waitForTimeout(300);
  const W = await page.evaluate(async () => {
    const r53 = { id:'x53', freq:'weekly', date:'2027-04-05', items:[{ empId:'w1' }] }, r52 = { id:'x52', freq:'weekly', date:'2027-03-29', items:[{ empId:'w1' }] }; giRunCalc(r53); giRunCalc(r52);
    const f2 = { id:'f54', freq:'fortnightly', date:'2027-04-05', items:[{ empId:'w1', basic:1200 }] }; giRunCalc(f2);
    // bank / pension layouts
    const run = { id:'rb1', freq:'weekly', date:'2026-04-10', items:[{ empId:'w1' }] }; giRunCalc(run); giRuns().push(run); await giPostRun(run);
    const C = giTax().cfg; C.bankCols = 'sort,acc,name,amt,ref'; C.bankAmt = 'pence'; const B = giBankCustom(giPayBankRows('run:rb1'), 'WAGES', '2026-04-10');
    C.bankCols = 'date,sort6,acc,amt'; C.bankAmt = 'pounds'; C.bankDate = 'YYYY-MM-DD'; C.bankHead = false; const B2 = giBankCustom(giPayBankRows('run:rb1'), 'WAGES', '2026-04-10');
    C.penCols = 'last,first,id,ee,er,total'; const Pn = giPensionCustom('2026-04');
    C.coIban = 'IE29AIBK93115212345678'; C.coBic = 'AIBKIE2D'; C.sepaVer = '09'; const Sp = giSepa([{ name:'A', iban:'GB82WEST12345698765432', bic:'WESTGB2L', amt:10 }], 'W', '2026-04-10', 'SALA'); C.sepaVer = '';
    return { w53:{ tax:r53.items[0].calc.tax, wk53:r53.items[0].calc.gi.wk53 }, w52:r52.items[0].calc.tax, f54:{ tax:f2.items[0].calc.tax, no:f2.items[0].calc.gi.wk53No }, net:run.items[0].calc.net, B:B.text, B2:B2.text, Pn, sepa:/pain\.001\.001\.09/.test(Sp.text) && /<ReqdExctnDt><Dt>2026-04-10<\/Dt><\/ReqdExctnDt>/.test(Sp.text) && /<BICFI>WESTGB2L<\/BICFI>/.test(Sp.text) && !/<BIC>/.test(Sp.text) };
  });
  ok(near(W.w53.tax, 71.60) && W.w53.wk53, `week 53 (5 April 2027): taxed on the week-1 basis — £600 → £71.60 even with no earlier pay (got ${W.w53.tax})`);
  ok(near(W.w52, 0), `week 52 with no earlier pay stays cumulative — 52 weeks of allowance cover £600 (got ${W.w52})`);
  ok(W.f54.no === 54 && near(W.f54.tax, Math.floor(1200 - Math.ceil(12579 / 52 * 2 * 100) / 100) * 0.2), `fortnightly payday in week 53 = “week 54”: two weeks of free pay, non-cumulative (£${W.f54.tax})`);
  const pence = String(Math.round(W.net * 100));
  ok(W.B.split('\r\n')[0] === 'Sort code,Account number,Payee name,Amount,Reference' && W.B.split('\r\n')[1] === `40-11-22,12345678,Tom Weekly,${pence},WAGES`, `bank layout: chosen columns, amount in pence (${JSON.stringify(W.B.split('\r\n')[1])})`);
  ok(W.B2.trim() === `2026-04-10,401122,12345678,${W.net.toFixed(2)}`, `bank layout: no header, ISO date, 6-digit sort code (${JSON.stringify(W.B2.trim())})`);
  ok(W.Pn.split('\r\n')[0] === 'Surname,Forename,Payroll ID,Employee contribution,Employer contribution,Total contribution', 'pension provider layout: columns in the order the provider asks');
  ok(W.sepa, 'SEPA pain.001.001.09 option (dated execution, BICFI)');
  // revenue contracts through the screen
  const RV = await page.evaluate(async () => {
    view = 'gbcorp'; gicUi.vt = 'revenue'; render(); const $ = id => document.getElementById(id);
    $('g82RcC').value = 'Atlantic Hotels'; $('g82RcP').value = '12000'; $('g82RcD').value = '2026-05-01'; document.querySelector('[data-g82-act="revadd"]').click(); await new Promise(r => setTimeout(r, 200));
    const c = giCorp().rev[0]; c.obs = [{ name:'Installation', ssp:4000, kind:'point', date:'2026-05-10' }, { name:'12 months support', ssp:8000, kind:'time', start:'2026-05-01', end:'2027-04-30' }]; c.billed = 12000;
    const R = giRevCalc(c, '2026-10-31'); GI82_UI.rat = '2026-10-31'; await giPostRev(0, '2026-10-31'); const v = state.vouchers.find(x => x.giRev===c.id), bal = v ? r2(v.entries.reduce((s, e) => s + e.dr - e.cr, 0)) : null;
    const defi = giLedgerBal('gi_defi', '2026-12-31'); c.billed = 6000; const R2 = giRevCalc(c, '2026-10-31'); await giPostRev(0, '2026-10-31');
    const ca = giLedgerBal(state.ledgers.find(l => /Contract Assets/.test(l.name)).id, '2026-12-31'), defi2 = giLedgerBal('gi_defi', '2026-12-31'), notes = giNotes(giFyList()[0]);
    view = 'gbcorp'; gicUi.vt = 'revenue'; render(); return { rec:R.rec, liab:R.liab, bal, defi, toPost2:R2.toPost, ca, defi2, notes:/Revenue from contracts with customers/.test(notes), screen:/Revenue from contracts \(FRS 102/.test(document.getElementById('app').textContent) };
  });
  const sup = Math.round(8000 * 184 / 365 * 100) / 100;
  ok(near(RV.rec, 4000 + sup, 0.02) && near(RV.liab, 12000 - 4000 - sup, 0.02), `five-step revenue: installation £4,000 at a point in time + support over time (184/365 days → £${sup}) = £${RV.rec}`);
  ok(RV.bal === 0 && near(RV.defi, -(12000 - 4000 - sup), 0.02), `invoiced £12,000 in advance → £${RV.liab} to Deferred Income (balanced journal)`);
  ok(near(RV.ca, 4000 + sup - 6000, 0.02) && near(RV.defi2, 0, 0.02), `re-posting moves the balance across: invoiced £6,000 → contract asset £${RV.ca}, deferred income back to £${RV.defi2}`);
  ok(RV.notes && RV.screen, 'revenue note printed with the accounts; Revenue contracts screen');
  // consolidation: foreign subsidiary, part year, disposal, unrealised profit, intra-group dividends
  const G = await page.evaluate(async () => {
    const fy = giFyList().find(f => f.start==='2026-04-01');
    giCorp().group = [{ id:'co_ie', pct:100, acqDate:'2026-05-15', acqCost:20000, acqNa:20000, open:0.86, avg:0.86, close:0.85, upStock:1000, upMargin:25, divs:500 }, { id:'co_s', pct:100, acqDate:'2025-01-01', acqCost:10000, acqNa:10000, dispDate:'2026-09-30', dispProc:5000 }];
    const R = await giConsolidate(fy); view = 'gbcorp'; gicUi.vt = 'group'; render();
    return { parts:R.parts, pl:R.pl, bs:R.bs, upr:R.upr, divs:R.divs, disp:R.disp, warn:R.warn, txt:document.getElementById('app').textContent };
  });
  const ie = G.parts.find(p => /Galway/.test(p.name)), so = G.parts.find(p => /Leeds/.test(p.name));
  ok(ie && near(ie.turnover, 50000 * 0.86) && near(ie.na, 50000 * 0.85), `euro subsidiary: P&L at the average rate (€50,000 → £${ie && ie.turnover}), net assets at the closing rate (£${ie && ie.na})`);
  ok(so && near(so.turnover, 30000) && so.na === 0 && G.disp.length === 1, `subsidiary sold 30 Sep 2026: profit to the date of sale only (£${so && so.turnover}), out of the balance sheet`);
  ok(G.disp[0] && near(G.disp[0].gain, 5000 - G.disp[0].na - G.disp[0].gwLeft) && near(G.disp[0].own, -5000), `group profit on disposal = proceeds − net assets − goodwill left (£${G.disp[0] && G.disp[0].gain}); parent’s own books −£5,000`);
  ok(near(G.upr, 250) && near(G.divs, 500), 'unrealised profit £250 (25% on £1,000 of group stock) and £500 intra-group dividend eliminated');
  ok(near(G.pl.turnover, G.parts.reduce((a, p) => a + p.turnover, 0)) && near(G.parts.reduce((a, p) => a + p.turnover, 0) - G.parts[0].turnover, 43000 + 30000) && /Unrealised profit on group stock removed/.test(G.txt) && /Exchange difference/.test(G.txt), `group turnover £${G.pl.turnover}; notes shown on the screen`);
  // gains register, deferred tax extras, group relief
  const X = await page.evaluate(async () => {
    const T = giTax(); T.gains = [
      { holder:'ind', asset:'Acme plc', kind:'shares', type:'buy', date:'2026-01-10', qty:1000, amt:2000 }, { holder:'ind', asset:'Acme plc', kind:'shares', type:'buy', date:'2026-03-01', qty:500, amt:1500 },
      { holder:'ind', asset:'Acme plc', kind:'shares', type:'sell', date:'2026-06-01', qty:600, amt:3000 },
      { holder:'ind', asset:'Beta plc', kind:'shares', type:'buy', date:'2026-02-01', qty:100, amt:800 }, { holder:'ind', asset:'Beta plc', kind:'shares', type:'sell', date:'2026-07-01', qty:100, amt:500 }, { holder:'ind', asset:'Beta plc', kind:'shares', type:'buy', date:'2026-07-15', qty:100, amt:450 },
      { holder:'co', asset:'Gamma Ltd', kind:'shares', type:'buy', date:'2015-01-01', qty:100, amt:1000, idx:0.1 }, { holder:'co', asset:'Gamma Ltd', kind:'shares', type:'sell', date:'2026-06-01', qty:100, amt:1500 },
      { holder:'co', asset:'Old warehouse', kind:'other', type:'buy', date:'2016-05-01', amt:100000, idx:0.2 }, { holder:'co', asset:'Old warehouse', kind:'other', type:'sell', date:'2026-08-01', amt:110000, costs:2000 } ];
    const I = giGainsCalc('ind'), C = giGainsCalc('co'), fy = giCurFy(), c = giCtCfg(fy), b = giDeferredTax(fy).dtl; c.dtPen = 10000; const a = giDeferredTax(fy);
    view = 'gbtax'; giUi.vt = 'ct'; render(); document.querySelector('[data-g82-act="gtoct"]').click(); await new Promise(r => setTimeout(r, 200)); const ct = giCt(fy);
    giCorp().group = [{ id:'co_s', pct:100 }]; const L = await giGroupReliefAvail(fy);
    return { I:I.map(d => [d.asset, d.gain]), C:C.map(d => [d.asset, d.idx, d.gain]), dt:{ b, a:a.dtl, rate:a.rate }, ct:{ gains:ct.gains, gProc:c.gProc, gIdx:c.gIdx }, gr:L, txt:/Chargeable gains register/.test(document.getElementById('app').textContent) && /Patent Box/.test(document.getElementById('app').textContent) };
  });
  const ac = X.I.find(x => x[0]==='Acme plc'), be = X.I.find(x => x[0]==='Beta plc'), ga = X.C.find(x => x[0]==='Gamma Ltd'), wh = X.C.find(x => x[0]==='Old warehouse');
  ok(ac && near(ac[1], 3000 - 3500 * 600 / 1500), `section 104 pool: 600 of 1,500 shares (cost £3,500) sold for £3,000 → gain £${ac && ac[1]}`);
  ok(be && near(be[1], 50), `30-day rule: sale matched with the shares bought back 14 days later (gain £${be && be[1]})`);
  ok(ga && near(ga[1], 100) && near(ga[2], 400) && wh && near(wh[1], 8000) && near(wh[2], 0), `company: indexation frozen at Dec 2017 (£${ga && ga[1]}); indexation cannot create a loss (warehouse gain £${wh && wh[2]})`);
  ok(near(X.ct.gains, 400) && X.txt, `gains register feeds the CT600 (chargeable gains £${X.ct.gains})`);
  ok(near(X.dt.b - X.dt.a, 10000 * X.dt.rate / 100), `deferred tax: £10,000 pension deficit → asset at ${X.dt.rate}%`);
  ok(X.gr.length === 1 && near(X.gr[0].loss, 30001, 1), `group relief: loss of a 75% group member worked out from its books (£${X.gr[0] && X.gr[0].loss})`);
  await page.evaluate(() => { view = 'gbtax'; giUi.vt = 'settings'; giUi.ry = '2027'; render(); const el = document.querySelector('[data-g9-rate]'); if(el) el.scrollIntoView(); }); await page.waitForTimeout(150);
  const rv = await page.evaluate(() => /Built in for 2027-28/.test(document.getElementById('app').textContent)); ok(rv, 'Rates & thresholds shows what is built in for 2027-28 and what is still provisional');
  await page.screenshot({ path:OUT + '/t_rates27.png' });
  await page.evaluate(() => { view = 'gbcorp'; gicUi.vt = 'revenue'; render(); window.scrollTo(0, 0); }); await page.waitForTimeout(150); await page.screenshot({ path:OUT + '/t_revenue.png' });
  await page.evaluate(() => { view = 'gbtax'; giUi.vt = 'ct'; render(); const el = [...document.querySelectorAll('h2')].find(h => /Chargeable gains register/.test(h.textContent)); if(el) el.scrollIntoView(); }); await page.waitForTimeout(150); await page.screenshot({ path:OUT + '/t_gains.png' });
  const e1 = clean(errors); await browser.close();
  // ---- Ireland Sole Trader Model demo
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } }));
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true };
    await ensureSkDemoCompany(); await loadCompanies(); });
  const D = await page.evaluate(async () => {
    const c = companies.find(c => c.id === 'co_iestdemo'); if(!c) return null;
    await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null;
    const F = ieF11Compute(2025), r = giRuns(), w = r.find(x => x.date.startsWith('2026-01')), P = giVatPeriods(8);
    return { name:c.name, demos:RB_DEMO_COS.length, runs:r.length, posted:r.filter(x => x.posted).length, tabs:giTabs().map(t => t[0]).join(), vf:Object.keys(giTax().vatFiled || {}).length, f11:{ profit:F.tp.taxable, liab:F.liab, form:F.form }, w:w && w.items[0].calc, vat:P.map(p => giVatReturn(p).t1).slice(0, 3) };
  });
  ok(D && /Ireland Sole Trader Model/.test(D.name) && D.demos === 13, `10th demo company: ${D && D.name}`);
  ok(D && D.runs > 80 && D.posted === D.runs && D.w && D.w.tax >= 0 && D.w.usc > 0, `weekly-paid apprentice (${D && D.runs} posted runs; January 2026 week: PAYE €${D && D.w && D.w.tax}, USC €${D && D.w && D.w.usc})`);
  ok(D && /sa/.test(D.tabs) && !/\bct\b/.test(D.tabs) && D.vf > 10 && D.f11.profit > 0 && /Form 11/.test(D.f11.form), `Irish sole trader: Form 11 (2025 profit €${D && D.f11.profit}, tax €${D && D.f11.liab}), bi-monthly VAT3 filed (${D && D.vf})`);
  await page.evaluate(() => { view = 'gbtax'; giUi.vt = 'sa'; giUi.say = '2025'; render(); window.scrollTo(0, 0); }); await page.waitForTimeout(150); await page.screenshot({ path:OUT + '/t_iest_f11.png' });
  const e2 = clean(errors); await browser.close();
  ok(!e1.length && !e2.length, 'no errors ' + [...e1, ...e2].slice(0, 3).join(' | '));
  console.log(`h82 UK + Ireland gaps: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
