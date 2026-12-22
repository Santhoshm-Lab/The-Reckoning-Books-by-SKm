// h80 — UK & Ireland for every size of business: sole traders, partnerships, LLPs, start-ups, small / medium / large companies.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out80'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 0.011 : t);
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  let { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  // ---- engines
  const E = await page.evaluate(() => ({
    ent:['Sole trader','Partnership','Limited liability partnership (LLP)','Private company limited by shares (Ltd)','Designated activity company (DAC)'].map(giEntityOf),
    sa:gbSaPerson(2025, 45000, {}), sco:gbSaPerson(2025, 45000, { scot:true }), hi:gbSaPerson(2025, 120000, {}), div:gbSaPerson(2026, 30000, { div:10000 }), old:gbSaPerson(2023, 30000, {}),
    f11:ieF11Person(2026, 60000, {}), f11hi:ieF11Person(2026, 150000, {}), f11lo:ieF11Person(2026, 4000, {}),
    mtd:[gbMtdThreshold(2025), gbMtdThreshold(2026), gbMtdThreshold(2027), gbMtdThreshold(2028)],
    fam:gbFamilyPay('smp', 650, 2026), spp:gbFamilyPay('spp', 650, 2026), lowfam:gbFamilyPay('smp', 100, 2026),
  }));
  ok(E.ent.join() === 'sole,partnership,llp,company,company', 'business type follows the legal form: sole trader, partnership, LLP, company');
  ok(near(E.sa.tax, 6486) && near(E.sa.c4, 1945.80) && near(E.sa.liab, 8431.80), `Self Assessment 2025-26, £45,000 profit: income tax £6,486 + Class 4 6% £1,945.80 = £8,431.80 (got ${E.sa.tax}, ${E.sa.c4})`);
  ok(E.sco.tax > E.sa.tax && E.sco.scot, `Scottish taxpayer pays Scottish rates on trading profit (£${E.sco.tax})`);
  ok(near(E.hi.pa, 2570) && E.hi.c4 > 0, `personal allowance tapered over £100,000 (£120,000 profit → allowance £${E.hi.pa})`);
  ok(near(E.div.taxDiv, (10000 - 500) * 0.1075), `dividends 2026-27: £500 allowance then 10.75% in the basic band (£${E.div.taxDiv})`);
  ok(near(E.old.c4, (30000 - 12570) * 0.09) && E.old.c2 > 0, '2023-24 still had Class 4 at 9% and Class 2');
  ok(E.f11.prsi > 0 && near(E.f11.prsi, 60000 * 0.042375) && E.f11.credits === 4000 && !E.f11.surcharge, `Form 11 2026, €60,000: PRSI Class S 4.2375% blended (€${E.f11.prsi}), credits €4,000`);
  ok(E.f11hi.surcharge && E.f11hi.usc > E.f11.usc + 3000, `USC 3% surcharge on self-employed income over €100,000 (€${E.f11hi.usc})`);
  ok(E.f11lo.prsi === 0 && E.f11lo.usc === 0, 'under €5,000: no Class S PRSI; under €13,000: no USC');
  ok(E.mtd[0] === Infinity && E.mtd[1] === 50000 && E.mtd[2] === 30000 && E.mtd[3] === 20000, 'MTD for Income Tax thresholds £50,000 / £30,000 / £20,000 from April 2026 / 2027 / 2028');
  ok(near(E.fam.total, 650 * 0.9 * 6 + 194.32 * 33) && near(E.spp.total, 194.32 * 2) && !E.lowfam.ok, `SMP £${E.fam.total}; SPP 2 weeks; under the lower earnings limit → not eligible`);
  // ---- a sole trader with books
  await page.evaluate(async () => {
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Jane Smith', username:'jane', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    const L = giDefaultLedgers(RB_GB, 'Sole trader').concat([{ id:'s_sales', name:'Sales — plumbing', group:'sales', opening:0 }, { id:'s_mat', name:'Materials', group:'purch', opening:0 }, { id:'s_van', name:'Van running costs', group:'iexp', opening:0 }, { id:'s_c1', name:'Hill Street Lettings', group:'sundeb', opening:0, country:RB_GB, creditDays:30 }, { id:'s_c2', name:'Old Mill Cafe', group:'sundeb', opening:0, country:RB_GB, creditDays:30 }]);
    const V = []; let n = 0; const P = (date, type, entries, extra) => V.push({ id:'sv' + (++n), date, type, narration:type, entries, createdAt:date + 'T10:00:00Z', ...(extra || {}) });
    for(let m = 0; m < 12; m++){ const d = new Date(Date.UTC(2025, 3 + m, 10)).toISOString().slice(0,10); P(d, 'Sales', [{ ledgerId:'l_bank', dr:6000, cr:0 }, { ledgerId:'s_sales', dr:0, cr:5000 }, { ledgerId:'gi_vat_out', dr:0, cr:1000 }], { vat:{ gi:1, t:'std', rate:20, net:5000, vat:1000 } }); P(d, 'Purchase', [{ ledgerId:'s_mat', dr:1000, cr:0 }, { ledgerId:'gi_vat_in', dr:200, cr:0 }, { ledgerId:'l_bank', dr:0, cr:1200 }], { vat:{ gi:1, t:'std', rate:20, net:1000, vat:200 } }); P(d, 'Payment', [{ ledgerId:'s_van', dr:250, cr:0 }, { ledgerId:'l_bank', dr:0, cr:250 }]); }
    // an unpaid credit invoice from early 2026 (bad debt) and a paid one (cash accounting)
    P('2026-02-15', 'Sales', [{ ledgerId:'s_c2', dr:2400, cr:0 }, { ledgerId:'s_sales', dr:0, cr:2000 }, { ledgerId:'gi_vat_out', dr:0, cr:400 }], { vat:{ gi:1, t:'std', rate:20, net:2000, vat:400 } });
    P('2026-05-01', 'Sales', [{ ledgerId:'s_c1', dr:1200, cr:0 }, { ledgerId:'s_sales', dr:0, cr:1000 }, { ledgerId:'gi_vat_out', dr:0, cr:200 }], { vat:{ gi:1, t:'std', rate:20, net:1000, vat:200 } });
    P('2026-08-10', 'Receipt', [{ ledgerId:'l_bank', dr:1200, cr:0 }, { ledgerId:'s_c1', dr:0, cr:1200 }]);
    __fsStore.companies = __fsStore.companies || {}; __fsStore.companies.co_st = { id:'co_st', name:'Jane Smith Plumbing', constitution:'Sole trader', giEntity:'sole', country:RB_GB, state:'England', ownerId:'u1', fyStart:'2025-04-06', booksFrom:'2025-04-06', currencySymbol:'£', currencyFormalName:'GBP', signatoryName:'Jane Smith', gbUtr:'1234567890', gbVrn:'GB123456789', giVatOn:true, ledgers:L, vouchers:V, employees:[], salaryVouchers:[], gbTax:{ cfg:{ vatFreq:'quarterly', vatStagger:1 } }, gbCorp:{ profile:{ legalForm:'Sole trader' } } };
    await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id === 'co_st')))); tourStep = -1; modal = null;
  });
  await page.waitForTimeout(400);
  const S = await page.evaluate(() => {
    const out = { tabs:giTabs().map(t => t[0]), ctabs:gicTabs().map(t => t[0]), led:state.ledgers.some(l => l.giType==='draw') && !state.ledgers.some(l => l.id==='gi_shp') };
    const sa = gbSaCompute(2025); out.sa = { profit:sa.tp.taxable, liab:sa.liab, inst:sa.inst.map(i => i.due), form:sa.form };
    const ct = giCt(giFyList()[1] || giFyList()[0]); out.ct = { form:ct.form, net:ct.net };
    const views = {}; for(const [v, tabs, ui] of [['gbtax', giTabs(), giUi], ['gbcorp', gicTabs(), gicUi]]){ for(const [k] of tabs){ ui.vt = k; view = v; render(); const t = document.getElementById('app').textContent; views[v + ':' + k] = !/Could not build/.test(t) && t.length > 400; } } out.views = Object.keys(views).filter(k => !views[k]);
    giUi.vt = 'home'; view = 'gbtax'; render(); out.home = document.getElementById('app').textContent;
    const Q = gbMtdQuarters(2025); out.q4 = { t:Q[3].turnover, cogs:Q[3].cogs, travel:Q[3].travel };
    out.obl = giCorpObligations().map(x => x.t).join(' | ');
    // VAT cash accounting vs invoice basis for Apr–Jun 2026 and Jul–Sep 2026
    const P = giVatPeriods(8), q2 = P.find(p => p.key==='2026-04-01'), q3 = P.find(p => p.key==='2026-07-01'), inv2 = giVatReturn(q2).b1;
    giTax().cfg.vatScheme = 'cash'; out.cash = { q2:giVatReturn(q2).b1, q3:giVatReturn(q3).b1, inv2, cash:giVatCash() }; out.bd = giBadDebts().map(x => [x.v.id, x.vat]);
    giTax().cfg.vatScheme = 'standard';
    return out;
  });
  ok(S.led && S.tabs.includes('sa') && S.tabs.includes('mtd') && !S.tabs.includes('ct') && !S.tabs.includes('dwt'), `sole trader: Self Assessment and MTD tabs instead of corporation tax; Capital Account + Drawings ledgers (${S.tabs.join(',')})`);
  ok(S.ctabs.join() === 'home,startup,accounts,revenue,rules', 'sole trader: no Companies House screens — overview, start-up checklist, accounts, revenue contracts, rules');
  ok(near(S.sa.profit, 47000) && near(S.sa.liab, 8951.80) && S.sa.inst.includes('2027-01-31') && /SA103/.test(S.sa.form), `books → Self Assessment 2025-26: profit £${S.sa.profit}, tax £${S.sa.liab}, balancing payment 31 Jan 2027`);
  ok(S.ct.form === 'Self Assessment' && /income tax/.test(S.home) && !/corporation tax/i.test(S.home.slice(0, 2000)), 'overview shows income tax (not corporation tax) for a sole trader');
  ok(!S.views.length, 'every sole-trader tab renders ' + S.views.join(', '));
  ok(near(S.q4.t, 62000) && near(S.q4.cogs, 12000) && near(S.q4.travel, 3000), `MTD quarterly update Q4 (cumulative): turnover £${S.q4.t}, materials £${S.q4.cogs}, van £${S.q4.travel}`);
  ok(/Self Assessment|payment on account|Balancing/i.test(S.obl) && !/Confirmation statement|Annual accounts/.test(S.obl), 'filing calendar: Self Assessment payments, no Companies House filings');
  ok(S.cash.cash && near(S.cash.inv2, 200, 0.5) && S.cash.q2 === 0 && near(S.cash.q3, 200), `VAT cash accounting: the May invoice's VAT moves from the Apr–Jun return (${S.cash.inv2} → ${S.cash.q2}) to Jul–Sep when paid (${S.cash.q3})`);
  ok(S.bd.length === 1 && near(S.bd[0][1], 400), `bad-debt relief: the unpaid February invoice (VAT £400) is claimable after six months`);
  await page.evaluate(() => { view = 'gbtax'; giUi.vt = 'sa'; giUi.say = '2025'; render(); }); await page.waitForTimeout(150); await page.screenshot({ path:OUT + '/t_sole_sa.png', fullPage:true });
  await page.evaluate(() => { giUi.vt = 'mtd'; giUi.mty = '2025'; render(); }); await page.waitForTimeout(150); await page.screenshot({ path:OUT + '/t_sole_mtd.png' });
  await page.evaluate(() => { giUi.vt = 'cashvat'; render(); }); await page.waitForTimeout(150); await page.screenshot({ path:OUT + '/t_sole_vatschemes.png' });
  // claim bad-debt relief
  const bd = await page.evaluate(async () => { const id = giBadDebts()[0].v.id, n = state.vouchers.length; await giClaimBadDebt(id); const v = state.vouchers[state.vouchers.length - 1]; return { added:state.vouchers.length - n, vin:(v.entries.find(e => e.ledgerId==='gi_vat_in') || {}).dr, left:giBadDebts().length }; });
  ok(bd.added === 1 && near(bd.vin, 400) && bd.left === 0, 'bad debt written off: VAT £400 reclaimed (box 4) and the invoice drops off the list');
  // ---- partnership with two partners
  const PT = await page.evaluate(() => { currentCompany.constitution = 'Partnership'; currentCompany.giEntity = 'partnership'; giCorp().partners = [{ name:'Jane Smith', share:60 }, { name:'Tom Smith', share:40, scot:true }]; const s = gbSaCompute(2025); return { n:s.people.length, a:s.people[0].profit, b:s.people[1].profit, scot:s.people[1].scot, form:s.form, tabs:gicTabs().map(t => t[0]).join() }; });
  ok(PT.n === 2 && near(PT.a, 28200) && near(PT.b, 18800) && PT.scot && /SA800/.test(PT.form) && /partners/.test(PT.tabs), `partnership: profit split 60 / 40 (£${PT.a} / £${PT.b}), SA800 + each partner’s return, partner on Scottish rates`);
  const e1 = clean(errors); await browser.close();
  // ---- UK demo as a large company; payroll tools; Ireland duties
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } }));
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true }; await ensureSkDemoCompany(); await loadCompanies();
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id === 'co_ukdemo')))); tourStep = -1; modal = null; });
  await page.waitForTimeout(400);
  const L = await page.evaluate(() => {
    const small = giLargeDuties().list.filter(x => x.applies).map(x => x.code);
    Object.assign(giCorp().cfg, { turnover:250000000, bs:120000000, staff:900, groupRev:900000000, parent:true, netInt:3000000 });
    const big = giLargeDuties().list.filter(x => x.applies).map(x => x.code), obl = giCorpObligations().filter(x => /^lg-/.test(x.id)).length;
    const views = {}; for(const k of ['size','charges','startup','accounts']){ gicUi.vt = k; view = 'gbcorp'; render(); const t = document.getElementById('app').textContent; views[k] = !/Could not build/.test(t) && t.length > 400; }
    gicUi.vt = 'accounts'; gicUi.fy = '2025-01-01'; render(); const cf = giCashFlow(giFyList().find(f => f.start==='2025-01-01'));
    return { small, big, obl, views, cf:{ net:cf.net, dCash:cf.dCash, op:cf.op }, txt:document.getElementById('app').textContent };
  });
  ok(L.small.length === 0, 'the small UK demo company has no extra large-company duties: ' + L.small.join(','));
  ok(['audit','strat','s172','secr','ppr1','ppr2','gpg','msa','sao','tstrat','utt','cir','p2','cbcr','tp','ir35'].every(k => L.big.includes(k)) && L.obl >= 8, `as a £250m / 900-staff multinational: audit, strategic report, s172, SECR, payment practices, gender pay gap, modern slavery, SAO, tax strategy, UTT, CIR, Pillar Two, CbCR, transfer pricing, IR35 (${L.big.length} duties, ${L.obl} in the calendar)`);
  ok(Object.values(L.views).every(Boolean) && /Cash-flow statement/.test(L.txt), 'Size & duties, Charges, Start-up checklist and the cash-flow statement render');
  ok(near(L.cf.net, L.cf.dCash, 1) && L.cf.op > 0, `cash-flow statement reconciles to the change in cash (${Math.round(L.cf.net)} = ${Math.round(L.cf.dCash)})`);
  await page.evaluate(() => { view = 'gbcorp'; gicUi.vt = 'size'; render(); }); await page.waitForTimeout(150); await page.screenshot({ path:OUT + '/t_uk_large_duties.png', fullPage:true });
  const PY = await page.evaluate(() => {
    const e = state.employees.find(x => /Callum/.test(x.name)), base = gbPayCalc({ ...e, giPrevPay:0 }, { basic:4600 }, '2026-05'), prev = gbPayCalc({ ...e, giPrevPay:20000, giPrevTax:5000, giPrevTy:2026 }, { basic:4600 }, '2026-05');
    const w = giNetCalc({ gross:600, freq:'weekly', code:'1257L', cat:'A', sl:'', pen:0 }), m = giNetCalc({ gross:2600, freq:'monthly', code:'1257L', cat:'A', sl:'', pen:0 });
    view = 'payroll'; payrollSubTab = 'statutory'; const tabs = {}; for(const k of ['calc','hol','fam','ae','leave','bik']){ GI_PAY.pt = k; render(); tabs[k] = /Payroll tools/.test(document.getElementById('app').textContent); }
    const H = giHolidays({ giDays:3 });
    return { base:base.gi.tax, prev:prev.gi.tax, w, m, tabs, H };
  });
  ok(PY.prev !== PY.base, `new starter with a P45 (£20,000 pay, £5,000 tax): tax this month ${PY.prev} instead of ${PY.base}`);
  ok(near(PY.w.tax, 71.60) && near(PY.w.ni, 28.64) && near(PY.w.er, 75.60), `weekly £600 on 1257L week 1: tax £71.60, NIC £28.64, employer £75.60 (got ${PY.w.tax}, ${PY.w.ni}, ${PY.w.er})`);
  ok(Object.values(PY.tabs).every(Boolean) && near(PY.H.ent, 16.8), 'payroll tools: gross-to-net, holidays (3 days a week → 16.8 days), family pay, auto-enrolment, P45, car benefit');
  await page.evaluate(() => { GI_PAY.pt = 'calc'; render(); window.scrollTo(0, document.body.scrollHeight); }); await page.waitForTimeout(150); await page.screenshot({ path:OUT + '/t_uk_paytools.png' });
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id === 'co_iedemo')))); tourStep = -1; modal = null; });
  await page.waitForTimeout(300);
  const IE = await page.evaluate(() => { Object.assign(giCorp().cfg, { turnover:80000000, bs:40000000, staff:300, groupRev:1000000000, netInt:4000000 }); const d = giLargeDuties().list.filter(x => x.applies).map(x => x.code); const w = giNetCalc({ gross:1000, freq:'weekly', status:'single', pen:0 });
    const views = {}; for(const k of ['size','startup']){ gicUi.vt = k; view = 'gbcorp'; render(); views[k] = !/Could not build/.test(document.getElementById('app').textContent); } giUi.vt = 'cashvat'; view = 'gbtax'; render(); views.cashvat = /cash receipts basis/i.test(document.getElementById('app').textContent); return { d, w, views }; });
  ok(['audit','dcs','gpg','ilr','p2','cbcr','tp','csrd'].every(k => IE.d.includes(k)), 'Ireland large company: audit, directors’ compliance statement, gender pay gap (50+), interest limitation, Pillar Two, CbCR, transfer pricing, CSRD check');
  ok(IE.w.ni > 0 && IE.w.usc > 0 && IE.w.tax > 0 && Object.values(IE.views).every(Boolean), `Ireland weekly €1,000: PAYE ${IE.w.tax}, USC ${IE.w.usc}, PRSI ${IE.w.ni}; VAT cash receipts basis option`);
  const e2 = clean(errors); await browser.close();
  // ---- Create Company: sole trader / LLP
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 } }));
  const wz = await page.evaluate(() => { __fsStore.users = { u1:{ id:'u1', name:'Sam Lee', username:'sam', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    coform = { country:'India' }; uaeCoApplyCountry(RB_GB); coform.constitution = 'Sole trader'; const st = coStepFinancialTax(); const f = giCoCompanyFields({ ...coform, gbCrn:'01234567' });
    coform.constitution = 'Limited liability partnership (LLP)'; const llp = coStepFinancialTax();
    return { st:/Self Assessment UTR/.test(st) && !/Company registration number/.test(st), ent:f.giEntity, crn:f.gbCrn, llp:/Company registration number/.test(llp), led:giDefaultLedgers(RB_GB, 'Sole trader').map(l => l.name) }; });
  ok(wz.st && wz.ent === 'sole' && wz.crn === '' && wz.llp && wz.led.includes('Drawings') && wz.led.includes('Capital Account'), 'Create Company: a sole trader is asked for the Self Assessment UTR (no company number) and gets Capital Account + Drawings; an LLP keeps the company number');
  const e3 = clean(errors); await browser.close();
  ok(!e1.length && !e2.length && !e3.length, 'no errors ' + [...e1, ...e2, ...e3].slice(0, 3).join(' | '));
  console.log(`h80 UK + Ireland all sizes: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
