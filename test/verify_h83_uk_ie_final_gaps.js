// h83 — UK & Ireland: payrolled benefits / Irish notional pay, savings income, trading allowance, 40%/50% FYA and leasing,
// Founders' Relief + BADR limit, editable mortgage-interest credit, Irish R&D credit (Budget 2027), associates & joint ventures.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out83'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 0.011 : t);
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  let { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  const E = await page.evaluate(() => ({
    s1:gbSaPerson(2026, 20000, { sav:3000 }), s1b:gbSaPerson(2027, 20000, { sav:3000 }), s2:gbSaPerson(2026, 14000, { sav:6000 }), s3:gbSaPerson(2026, 60000, { sav:2000 }), s4:gbSaPerson(2026, 130000, { sav:2000 }),
    fr:gbSaPerson(2027, 30000, { fr:1000000 }), fr26:gbSaPerson(2026, 30000, { fr:1000000 }), bl:gbSaPerson(2027, 30000, { badr:600000 }), bl26:gbSaPerson(2026, 30000, { badr:600000 }), used:gbSaPerson(2027, 30000, { fr:1000000, relUsed:9500000 }),
    ta:[giTaAmt('2026-05-01'), giTaAmt('2027-04-06'), giTaAmt('2027-04-05')], fya:[gbFyaRate('2025-12-31'), gbFyaRate('2026-01-01'), gbFyaRate('2027-01-01')], fin:gbTy(2026).finRate,
  }));
  ok(near(E.s1.taxSav, 400) && near(E.s1.psa, 1000) && near(E.s1b.taxSav, 480), `savings: £3,000 interest, basic-rate taxpayer → £1,000 allowance, £2,000 × 20% = £400 (2027-28 at 24%: £${E.s1b.taxSav})`);
  ok(near(E.s2.taxSav, 286) && near(E.s2.srB, 3570), `starting rate for savings: £5,000 band less £1,430 of other taxable income = £3,570 at 0% (tax £${E.s2.taxSav})`);
  ok(near(E.s3.psa, 500) && near(E.s3.taxSav, 600) && E.s4.psa === 0 && near(E.s4.taxSav, 900), 'higher-rate £500 allowance at 40%; additional-rate no allowance at 45%');
  ok(near(E.fr.cgt, (1000000 - 3000) * 0.10) && near(E.fr.cgF, 997000), `Founders’ Relief from 6 April 2027: 10% (£${E.fr.cgt})`);
  ok(E.fr26.cgF === 0 && E.fr26.cgt > E.fr.cgt, 'Founders’ Relief not available before 2027-28 — taxed at normal rates');
  ok(near(E.bl.badrCapped, 100000) && near(E.bl.cgt, 500000 * 0.18 + 97000 * 0.24), `BADR lifetime limit £500,000 from 2027-28: £100,000 over it at 24% (CGT £${E.bl.cgt}); 2026-27 limit £1m (£${E.bl26.cgt})`);
  ok(near(E.bl26.cgt, (600000 - 3000) * 0.18), '2026-27: all £600,000 within the £1m BADR limit at 18%');
  ok(near(E.used.cgF, 500000) && near(E.used.cgt, 500000 * 0.1 + 497000 * 0.24, 1), `shared £10m lifetime limit: £9.5m already used → £500,000 at 10%, the rest at 24% with the £3,000 exemption set against it (£${E.used.cgt})`);
  ok(E.ta.join() === '1000,3000,1000', 'trading allowance £3,000 from 6 April 2027');
  ok(E.fya.join() === '0,0.4,0.5' && E.fin === 20, '40% first-year allowance from 1 Jan 2026, 50% from 1 Jan 2027; mortgage-interest credit 20% by default');
  // ---- a UK company: payrolled benefits, FYA, finance rate, associates
  await page.evaluate(async () => {
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Ann Brook', username:'ann', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    const base = extra => giDefaultLedgers(RB_GB, 'Private company limited by shares (Ltd)').concat(extra);
    __fsStore.companies = __fsStore.companies || {};
    __fsStore.companies.co_p = { id:'co_p', name:'Brook Holdings Ltd', constitution:'Private company limited by shares (Ltd)', giEntity:'company', country:RB_GB, state:'England', ownerId:'u1', fyStart:'2026-04-01', booksFrom:'2026-04-01', currencySymbol:'£', currencyFormalName:'GBP', giVatOn:true,
      ledgers:base([{ id:'p_sales', name:'Sales', group:'sales', opening:0 }, { id:'p_plant', name:'Plant and machinery', group:'fa', opening:0 }, { id:'p_lease', name:'Equipment for hire', group:'fa', opening:0 }, { id:'p_ev', name:'Electric car', group:'fa', opening:0 }]),
      vouchers:[{ id:'p1', date:'2026-05-01', type:'Sales', narration:'Sales', entries:[{ ledgerId:'l_bank', dr:2000000, cr:0 }, { ledgerId:'p_sales', dr:0, cr:2000000 }] },
        { id:'p2', date:'2026-06-01', type:'Purchase', narration:'Plant', entries:[{ ledgerId:'p_plant', dr:1200000, cr:0 }, { ledgerId:'l_bank', dr:0, cr:1200000 }] },
        { id:'p3', date:'2027-01-15', type:'Purchase', narration:'Hire equipment', entries:[{ ledgerId:'p_lease', dr:50000, cr:0 }, { ledgerId:'l_bank', dr:0, cr:50000 }] }],
      employees:[{ id:'w1', name:'Tom Weekly', code:'E01', active:true, giFreq:'weekly', giTaxCode:'1257L', giNiCat:'A', giPenM:'none', salary:{ basic:2600 } }, { id:'m1', name:'Sue Monthly', code:'E02', active:true, giTaxCode:'1257L', giNiCat:'A', giPenM:'none', salary:{ basic:3000 } }],
      salaryVouchers:[], gbTax:{ cfg:{}, caClass:{ p_plant:'main', p_lease:'lease', p_ev:'car0' }, ca:{ '2026-04-01':{ fe:false } } }, gbCorp:{ profile:{} } };
    __fsStore.companies.co_ie = { id:'co_ie', name:'Brook Galway DAC', constitution:'Designated activity company (DAC)', giEntity:'company', country:RB_IE, state:'Galway', ownerId:'u1', fyStart:'2026-04-01', booksFrom:'2026-04-01', currencySymbol:'€', currencyFormalName:'EUR',
      ledgers:giDefaultLedgers(RB_IE).concat([{ id:'i_sales', name:'Sales', group:'sales', opening:0 }]), vouchers:[{ id:'i1', date:'2026-06-01', type:'Sales', narration:'Sales', entries:[{ ledgerId:'l_bank', dr:50000, cr:0 }, { ledgerId:'i_sales', dr:0, cr:50000 }] }], employees:[], salaryVouchers:[], gbTax:{ cfg:{} }, gbCorp:{} };
    await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id === 'co_p')))); tourStep = -1; modal = null;
  });
  await page.waitForTimeout(300);
  const P = await page.evaluate(async () => {
    const e = state.employees.find(x => x.id==='m1'), w = state.employees.find(x => x.id==='w1'), s = { basic:3000, hra:0, allowances:0, bonus:0 };
    const m0 = gbPayCalc(e, s, '2026-04'), r0 = { id:'a', freq:'weekly', date:'2026-04-10', items:[{ empId:'w1' }] }; giRunCalc(r0);
    giPbik()[2026] = [{ emp:'m1', type:'Company car', cash:6000 }, { emp:'w1', type:'Private medical insurance', cash:1040 }];
    const m1 = gbPayCalc(e, s, '2026-04'), r1 = { id:'b', freq:'weekly', date:'2026-04-10', items:[{ empId:'w1' }] }; giRunCalc(r1);
    giTax().p11d[2027] = [{ emp:'m1', type:'Company car', cash:5000 }]; const att = giAttention ? true : false;
    view = 'payroll'; payrollSubTab = 'statutory'; GI_PAY.pt = 'bik'; render(); const txt = document.getElementById('app').textContent;
    // capital allowances
    const fy = giFyList().find(f => f.start==='2026-04-01'), CA = gbCapAllow(fy);
    // mortgage interest rate override
    state.gbTax.rates = { GB:{ 2026:{ finRate:24 } } }; const fin = gbSaPerson(2026, 30000, { rent:12000, finCost:1000 }).finRed; state.gbTax.rates = {};
    return { m0:{ tax:m0.ded.tds, ni:m0.ded.esi, net:m0.net }, m1:{ tax:m1.ded.tds, ni:m1.ded.esi, net:m1.net, pb:m1.gi.pbik }, w0:r0.items[0].calc, w1:r1.items[0].calc, txt:/Payrolling benefits in kind/.test(txt) && /Class 1A on payrolled benefits/.test(txt), CA:{ aia:CA.aia, fyaMain:CA.fyaMain, total:CA.total, mainCf:CA.mainCf }, fin, att };
  });
  ok(near(P.m1.tax - P.m0.tax, 100) && near(P.m1.ni, P.m0.ni) && near(P.m1.pb, 500), `payrolled company car £6,000 a year: £500 a month added to taxable pay → £100 more PAYE, no extra Class 1 NIC (PAYE ${P.m0.tax} → ${P.m1.tax})`);
  ok(near(P.w1.tax - P.w0.tax, 4, 0.25) && near(P.w1.ee, P.w0.ee) && near(P.w1.gross, P.w0.gross), `weekly pay run: £20 a week of medical benefit taxed (PAYE ${P.w0.tax} → ${P.w1.tax}); cash pay unchanged`);
  ok(P.txt, 'Payroll tools → benefits through payroll, with the Class 1A figure');
  ok(near(P.CA.aia, 1000000) && near(P.CA.fyaMain, 200000 * 0.4 + 50000 * 0.5), `no full expensing: AIA £1m, then 40% FYA on the £200,000 above it and 50% on the £50,000 leasing asset bought in January 2027 (FYA £${P.CA.fyaMain})`);
  ok(near(P.fin, 240), 'mortgage-interest credit rate can be changed in Rates & thresholds (24% → £240 on £1,000)');
  // associates
  const A = await page.evaluate(async () => {
    const fy = giFyList().find(f => f.start==='2026-04-01'); giCorp().group = [{ id:'co_ie', pct:30, kind:'Associate (significant influence)', acqDate:'2026-04-01', acqCost:6000, acqNa:15000, avg:0.86, close:0.85, open:0.86 }];
    const G = await giConsolidate(fy); view = 'gbcorp'; gicUi.vt = 'group'; render(); return { a:G.assoc && G.assoc[0], parts:G.parts.length, pl:G.pl, bs:G.bs, txt:/Associates and joint ventures \(equity method/.test(document.getElementById('app').textContent) };
  });
  const am = 1500 / 10 * ((new Date('2027-03-31') - new Date('2026-04-01')) / (365.25 * 864e5));
  ok(A.a && A.parts === 1 && near(A.a.share, 50000 * 0.86 * 0.3 - am, 0.05) && near(A.pl.assoc, A.a.share), `associate 30%: not added line by line; share of profit €50,000 × 0.86 × 30% less goodwill amortisation = £${A.a && A.a.share}`);
  ok(A.a && near(A.a.carrying, 6000 + 0.3 * (50000 * 0.85 - 15000) - am, 0.05) && A.txt, `carrying amount = cost + 30% of post-acquisition net assets − amortisation (£${A.a && A.a.carrying})`);
  await page.evaluate(() => { const el = [...document.querySelectorAll('h3')].find(h => /Associates and joint ventures/.test(h.textContent)); if(el) el.scrollIntoView(); }); await page.waitForTimeout(120); await page.screenshot({ path:OUT + '/t_assoc.png' });
  await page.evaluate(() => { view = 'payroll'; payrollSubTab = 'statutory'; GI_PAY.pt = 'bik'; render(); const el = [...document.querySelectorAll('h3')].find(h => /Payrolling benefits/.test(h.textContent)); if(el) el.scrollIntoView(); }); await page.waitForTimeout(120); await page.screenshot({ path:OUT + '/t_pbik.png' });
  const e1 = clean(errors); await browser.close();
  // ---- Ireland: notional pay, R&D credit; UK sole trader: savings screen
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } }));
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true };
    await ensureSkDemoCompany(); await loadCompanies(); });
  const I = await page.evaluate(async () => {
    const c = companies.find(c => c.id === 'co_iedemo'); await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null;
    const e = { id:'ie9', name:'Aoife Test', active:true, ieStatus:'single', iePrsi:'A', salary:{ basic:4000 } }; state.employees.push(e); const s = { basic:4000, hra:0, allowances:0, bonus:0 };
    const a = iePayCalc(e, s, '2026-01'); giPbik()[2026] = [{ emp:'ie9', type:'Company car', cash:6000 }]; const b = iePayCalc(e, s, '2026-01'); delete giPbik()[2026]; state.employees.pop();
    const c26 = giCtCfg({ start:'2026-01-01' }), c27 = giCtCfg({ start:'2027-01-01' }); Object.assign(c26, { rd:100000, rdSub:30000, rdWages:50000 }); Object.assign(c27, { rd:100000, rdSub:30000, rdWages:50000 });
    const R26 = ieCtCompute({ start:'2026-01-01', end:'2026-12-31', label:'2026', y:2026 }), R27 = ieCtCompute({ start:'2027-01-01', end:'2027-12-31', label:'2027', y:2027 });
    return { a:{ gross:a.gross, net:a.net, tax:a.ded.tds, prsi:a.ded.esi, td:a.totalDed }, b:{ gross:b.gross, net:b.net, tax:b.ded.tds, prsi:b.ded.esi, notional:b.gi.notional, td:b.totalDed }, R26:{ credit:R26.rdCredit, first:R26.rdFirst, up:R26.rdUplift }, R27:{ credit:R27.rdCredit, first:R27.rdFirst, up:R27.rdUplift, lim:R27.rdSubLim } };
  });
  ok(near(I.b.gross, I.a.gross) && near(I.b.notional, 500) && I.b.tax > I.a.tax && I.b.prsi > I.a.prsi && near(I.a.net - I.b.net, I.b.td - I.a.td), `Irish BIK as notional pay: €500 a month taxed for PAYE, USC and PRSI; cash pay unchanged (net ${I.a.net} → ${I.b.net})`);
  ok(near(I.R26.credit, 130000 * 0.35) && I.R26.up === 0, `R&D credit 2026: subcontracting within €100,000 / 15%, no uplift (€${I.R26.credit})`);
  ok(near(I.R27.credit, (100000 + 30000 + 2500) * 0.35) && near(I.R27.first, Math.min(105000, I.R27.credit)) && near(I.R27.lim, 200000), `R&D credit 2027: 5% wage uplift, €200,000 subcontracting limit, €105,000 first instalment (€${I.R27.credit})`);
  const U = await page.evaluate(async () => { const c = companies.find(c => c.id === 'co_ukstdemo'); await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null; view = 'gbtax'; giUi.vt = 'sa'; giUi.say = '2025'; render(); const t = document.getElementById('app').textContent; return { sav:/Savings interest received/.test(t), fr:/Founders’ Relief/.test(t), ta:/£3,000 from 2027-28/.test(t), ca:GB_CA_CLS.lease.length > 0 }; });
  ok(U.sav && U.fr && U.ta && U.ca, 'Self Assessment screen: savings interest, Founders’ Relief, BADR used; trading allowance £3,000 from 2027-28; leasing class for capital allowances');
  await page.evaluate(() => { const el = [...document.querySelectorAll('h2')].find(h => /Other income, gains and reliefs/.test(h.textContent)); if(el) el.scrollIntoView(); }); await page.waitForTimeout(120); await page.screenshot({ path:OUT + '/t_sa_savings.png' });
  const e2 = clean(errors); await browser.close();
  ok(!e1.length && !e2.length, 'no errors ' + [...e1, ...e2].slice(0, 3).join(' | '));
  console.log(`h83 UK + Ireland final gaps: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
