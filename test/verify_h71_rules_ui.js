// h71 — country rules check (India, UAE, Kenya, Botswana) and the UI / UX pass.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out71'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
(async () => {
  let { browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 } });
  await page.evaluate(async () => {
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Asha', username:'asha', role:'user', plan:'free' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); await loadFeatureFlags(); await loadCompanies();
  });
  // ---- India: income tax on salary, PF / ESI / PT
  const it = await page.evaluate(() => ({
    a: inIncomeTax(1200000, 2026, 'new').tax, b: inIncomeTax(1500000, 2026, 'new').tax, c: inIncomeTax(3000000, 2026, 'new').tax,
    d: inIncomeTax(1000000, 2026, 'old', 150000).tax, e: inIncomeTax(750000, 2024, 'new').tax, f: inIncomeTax(1300000, 2026, 'new').tax,
  }));
  ok(it.a === 0, 'new regime 2026-27: ₹12 lakh salary pays no tax (₹75,000 standard deduction, rebate to ₹12 lakh): ' + it.a);
  ok(it.b === 97500, 'new regime: ₹15 lakh salary → ₹97,500 a year with cess: ' + it.b);
  ok(it.c === 475800, 'new regime: ₹30 lakh salary → ₹4,75,800: ' + it.c);
  ok(it.d === 75400, 'old regime: ₹10 lakh with ₹1.5 lakh deductions → ₹75,400: ' + it.d);
  ok(it.e === 0, 'new regime 2024-25 slabs: ₹7.5 lakh salary → nil (rebate to ₹7 lakh): ' + it.e);
  ok(it.f === 26000, 'marginal relief just above ₹12 lakh taxable: ₹13 lakh salary → ₹26,000 (≤ income above ₹12 lakh, with cess): ' + it.f);
  const pc = await page.evaluate(() => {
    const s = { basic:12000, hra:4800, allowances:1200, bonus:0 }, m = '2026-12';
    const mh = inPayCalc(s, { state:'Maharashtra', regime:'new', pf:'cap', lcWage:true, month:m }), tn = inPayCalc(s, { state:'Tamil Nadu', regime:'new', pf:'cap', lcWage:true, month:m });
    const hi = inPayCalc({ basic:30000, hra:20000, allowances:30000, bonus:0 }, { state:'Karnataka', regime:'new', pf:'cap', lcWage:true, month:'2027-02' });
    const dl = inPayCalc(s, { state:'Delhi', regime:'new', pf:'cap', lcWage:true, month:m });
    return { mh, tn, hi, dl };
  });
  ok(pc.mh.pf === 1440 && pc.mh.esi === 135 && pc.mh.employerESI === 585 && pc.mh.pt === 200, `₹18,000 gross: PF ₹1,440, ESI ₹135 + ₹585, Maharashtra PT ₹200 (${pc.mh.pf}/${pc.mh.esi}/${pc.mh.employerESI}/${pc.mh.pt})`);
  ok(pc.tn.pt === 208, 'Tamil Nadu (Chennai) half-yearly PT shown monthly: ₹1,250 ÷ 6 = ₹208: ' + pc.tn.pt);
  ok(pc.hi.pf === 3000 && pc.hi.esi === 0 && pc.hi.pt === 200 && pc.hi.wage === 40000, `₹80,000 gross: Labour Codes wage ₹40,000 (50% rule), PF capped at ₹3,000 (₹25,000 ceiling from 17 Sep 2026), no ESI, Karnataka PT ₹200 (wage ${pc.hi.wage})`);
  ok(pc.dl.pt === 0 && pc.dl.ptKnown, 'Delhi: no professional tax');
  // employee form + payroll rules on an own India company
  const form = await page.evaluate(async () => {
    const src = JSON.parse(JSON.stringify(__fsStore.companies.co_skdemo)); Object.assign(src, { id:'co_in71', name:'Asha <b>Traders</b>', ownerId:'u1', groupId:null, state:'Tamil Nadu' }); delete src.demoVersion;
    __fsStore.companies.co_in71 = src; await loadCompanies();
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_in71')))); tourStep=-1; modal=null; goToTab('payroll');
    payrollSubTab = 'employees'; render(); await new Promise(r => setTimeout(r, 150));
    const add = [...document.querySelectorAll('button')].find(b => /Add employee/i.test(b.textContent)); add && add.click(); await new Promise(r => setTimeout(r, 250));
    const has = !!document.getElementById('inPayCalc'), st = (document.getElementById('inPcState') || {}).value;
    document.getElementById('empBasic').value = 80000; document.getElementById('empHRA').value = 32000; document.getElementById('empAllowances').value = 18000; document.getElementById('empBonus').value = 0;
    document.getElementById('inPcGo').click(); await new Promise(r => setTimeout(r, 100));
    const v = id => +document.getElementById(id).value;
    const res = { has, st, pf:v('empPF'), esi:v('empESI'), pt:v('empPT'), tds:v('empTDS'), epf:v('empEmployerPF'), out:(document.getElementById('inPcOut') || {}).textContent || '' };
    document.getElementById('cancelEmployeeBtn')?.click(); await new Promise(r => setTimeout(r, 100));
    payrollSubTab = 'statutory'; render(); await new Promise(r => setTimeout(r, 150));
    res.rules = document.getElementById('app').textContent; res.tab = [...document.querySelectorAll('[data-payroll-subtab]')].map(b => b.textContent).join('|');
    res.title = document.querySelector('.rb-top').innerHTML; res.chip = (document.getElementById('rbCoChip') || {}).textContent || '';
    return res;
  });
  ok(form.has && form.st === 'Tamil Nadu', 'India employee form has “Work out PF, ESI, professional tax and TDS”, with the company state chosen');
  ok(form.pf === 3000 && form.esi === 0 && form.pt === 208 && form.tds === 8905 && form.epf === 3000, `the button fills PF ${form.pf}, ESI ${form.esi}, PT ${form.pt}, TDS ${form.tds}, employer PF ${form.epf}`);
  ok(/Tax year 2026-27/.test(form.out), 'it explains the working: ' + form.out.slice(0, 70));
  ok(/Statutory Files & Rules/.test(form.tab) && /Form 130 replaces Form 16/.test(form.rules) && /Labour Codes/.test(form.rules) && /21 Nov 2025/.test(form.rules), 'Payroll → Statutory Files & Rules shows the 2026 India rules and forms');
  ok(!/<b>Traders<\/b>/.test(form.title) && /&lt;b&gt;Traders/.test(form.title), 'the company name in the title bar is escaped');
  ok(/India/.test(form.chip) && /INR/.test(form.chip) && /GST/.test(form.chip), 'the title bar shows the country chip: ' + form.chip.trim());
  await page.screenshot({ path: OUT + '/t_india_rules.png' });
  const tcs = await page.evaluate(() => ({ has: TDS_TCS_SECTIONS.some(x => x.code==='206C(1)' && x.rate===2), lab: tdsSectionLabel('206C(1)', '2026-06-01') }));
  ok(tcs.has && /Sec 394/.test(tcs.lab), 'TCS on scrap / minerals / liquor at 2% under section 394: ' + tcs.lab);

  // ---- UAE
  const ae = await page.evaluate(async () => {
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_demo')))); tourStep=-1; modal=null;
    goToTab('vat'); uaeUi.vt = 'ct'; render(); await new Promise(r => setTimeout(r, 200)); const ct = document.getElementById('app').textContent;
    uaeUi.vt = 'rules'; render(); await new Promise(r => setTimeout(r, 200)); const rules = document.getElementById('app').textContent;
    const chip = document.getElementById('rbCoChip').textContent;
    return { ct, rules, chip, sbr: typeof UAE_SBR_END !== 'undefined' && UAE_SBR_END };
  });
  ok(ae.sbr === '2029-12-31' && /31 Dec 2029/.test(ae.ct) && /No\. 131 of 2026/.test(ae.ct), 'UAE: Small Business Relief now runs to periods ending 31 Dec 2029');
  ok(/Domestic minimum top-up tax/.test(ae.ct), 'UAE: corporate tax page lists the 15% domestic minimum top-up tax');
  ok(/Excess input tax/.test(ae.rules) && /Check your suppliers/.test(ae.rules), 'UAE: VAT rules list the 2026 amendments (5-year credit limit, supplier checks)');
  ok(/UAE/.test(ae.chip) && /AED/.test(ae.chip) && /VAT/.test(ae.chip), 'UAE country chip: ' + ae.chip.trim());
  const sbrOk = await page.evaluate(() => { const fys = uaeFyList(); const f = fys[fys.length - 1]; return { fy:f, ok: uaeCtEstimate(f, {}).sbrOk, rev: uaeCtEstimate(f, {}).rev }; });
  ok(sbrOk.rev > 3000000 || sbrOk.ok, `UAE: the current year (${sbrOk.fy}) can claim the relief when revenue is AED 3 million or less`);

  // ---- Kenya
  const ke = await page.evaluate(async () => {
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_kedemo')))); tourStep=-1; modal=null;
    goToTab('aftax'); afUi.vt = 'rules'; render(); await new Promise(r => setTimeout(r, 200));
    return { t: document.getElementById('app').textContent, wht: afWhtCats().map(c => c.id + ':' + c.res), chip: document.getElementById('rbCoChip').textContent };
  });
  ok(/Finance Act 2026/.test(ke.t) && /KES 100,000/.test(ke.t) && /108,000/.test(ke.t), 'Kenya: rules show the Finance Act 2026 changes, the new eTIMS penalty and NSSF Year 4');
  ok(ke.wht.includes('scrap:1.5') && ke.wht.includes('winnings:20'), 'Kenya: withholding tax on scrap (1.5%) and winnings (20%)');
  await page.evaluate(() => document.getElementById('rbCoChip').click()); await page.waitForTimeout(200);
  ok(await page.evaluate(() => view === 'aftax'), 'clicking the country chip opens the country’s tax module');

  // ---- Botswana
  const bw = await page.evaluate(async () => {
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_bwdemo')))); tourStep=-1; modal=null;
    const a = afVatPeriodFor('2026-03-10'), b = afVatPeriodFor('2026-09-10');
    goToTab('aftax'); afUi.vt = 'rules'; render(); await new Promise(r => setTimeout(r, 200));
    return { a, b, t: document.getElementById('app').textContent, chk: (p, n) => afAddDays(p.to, n) === p.due, da: afAddDays(a.to, 25), db: afAddDays(b.to, 28) };
  });
  ok(bw.a.due === bw.da && bw.b.due === bw.db, `Botswana: VAT due 25 days after periods before 1 Jul 2026 (${bw.a.due}) and 28 days after (${bw.b.due})`);
  ok(/12 months/.test(bw.t) && /75%/.test(bw.t) && /8 years/.test(bw.t), 'Botswana: rules show the 2026 Acts (12-month input VAT window, 75% provisional tax, 8-year records)');
  await page.screenshot({ path: OUT + '/t_bw_rules.png' });

  // ---- phones: short demo banner, chip fits
  await page.setViewportSize({ width:390, height:844 });
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_ghdemo')))); tourStep=-1; modal=null; goToTab('dashboard'); });
  await page.waitForTimeout(400);
  const ph = await page.evaluate(() => { const t = document.querySelector('.tp-tag').getBoundingClientRect(); return { h:document.querySelector('.rb-top').offsetHeight, w:t.width > 0 && t.right <= innerWidth, why:document.querySelector('.tp-tag').dataset.tpWhy, over: document.documentElement.scrollWidth > innerWidth + 1 }; });
  ok(ph.h <= 60 && ph.w && /nothing you do here is saved/.test(ph.why) && !ph.over, 'on a phone the demo notice is a small tag in the one bar, and nothing overflows');
  await page.screenshot({ path: OUT + '/t_phone.png' });
  ok(await page.evaluate(() => (/^h(7[1-9]|[89]\d)/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD))), 'build label h71 or later');
  const errs = errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
  ok(!errs.length, 'no script errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`h71 rules & UI: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
