// h75 — United States pack: US Tax Center, Company Compliance & SEC, payroll, US GAAP statements, USA Model demo.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out75'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  let { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  // ---- engine checks
  const U = await page.evaluate(() => ({
    fit5k: usFitPerPeriod({ wages:5000, periods:12, fs:'single', y:2026 }), fitMfj: usFitPerPeriod({ wages:10000, periods:12, fs:'mfj', y:2026 }), fitStep2: usFitPerPeriod({ wages:5000, periods:12, fs:'single', step2:true, y:2026 }),
    ca: usStatePerPeriod('CA', 8000, 12), tx: usStatePerPeriod('TX', 8000, 12), il: usStatePerPeriod('IL', 5000, 12), fed: usFed(2026), macrs5: US_MACRS['5'].reduce((a, b) => a + b, 0), bonus: [usBonusPct('2025-03-01'), usBonusPct('2025-01-10'), usBonusPct('2024-06-01')] }));
  ok(Math.abs(U.fit5k - 521.83) < 0.02, '2026 Pub. 15-T: single, $5,000 a month → $521.83 federal withholding (got ' + U.fit5k + ')');
  ok(Math.abs(U.fitMfj - 965.67) < 0.02, 'married filing jointly, $10,000 a month → $965.67 (got ' + U.fitMfj + ')');
  ok(U.fitStep2 > U.fit5k, 'W-4 Step 2 checkbox withholds more (' + U.fitStep2 + ')');
  ok(U.tx === 0 && U.ca > 0 && Math.abs(U.il - r2il()) < 0.02, `state withholding: Texas none, California ${U.ca}, Illinois 4.95% after $2,925 exemption (${U.il})`);
  function r2il(){ return Math.round(((5000 * 12 - 2925) * 0.0495) / 12 * 100) / 100; }
  ok(U.fed.ssBase === 184500 && U.fed.k401 === 24500 && U.fed.nec === 2000 && U.fed.s179[0] === 2560000, '2026 limits: SS wage base $184,500, 401(k) $24,500, 1099 threshold $2,000, §179 $2.56M');
  ok(Math.abs(U.macrs5 - 100) < 0.01 && U.bonus.join() === '100,40,60', 'MACRS 5-year table sums to 100%; bonus 100% after 19 Jan 2025, 40% before, 60% in 2024');
  // ---- demo company
  await page.evaluate(async () => {
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true };
    await ensureSkDemoCompany(); await loadCompanies();
  });
  const meta = await page.evaluate(() => { const d = __fsStore.companies.co_usdemo; return d ? { size:JSON.stringify(d).length, country:d.country, n:d.vouchers.length, sv:d.salaryVouchers.length, name:d.name } : null; });
  ok(meta && meta.country === 'United States of America' && meta.name === 'Demo Trading Co. (USA Model)', 'USA Model demo company created for the Administrator');
  ok(meta && meta.size < 950000, `demo fits one Firestore document: ${meta && Math.round(meta.size / 1024)} KB, ${meta && meta.n} vouchers, ${meta && meta.sv} pay records`);
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id === 'co_usdemo')))); tourStep = -1; modal = null; });
  await page.waitForTimeout(400);
  const tb = await page.evaluate(() => { const L = usLedgerMap(); let dr = 0, cr = 0; state.ledgers.forEach(l => { const o = +l.opening || 0; if(o > 0) dr += o; else cr -= o; }); state.vouchers.forEach(v => (v.entries || []).forEach(e => { dr += +e.dr || 0; cr += +e.cr || 0; })); const bad = state.vouchers.filter(v => Math.abs((v.entries || []).reduce((s, e) => s + (+e.dr || 0) - (+e.cr || 0), 0)) > 0.02).length; return { diff: Math.round((dr - cr) * 100) / 100, bad, chip:(document.getElementById('rbCoChip') || {}).textContent || '' }; });
  ok(tb.bad === 0 && Math.abs(tb.diff) < 1, `every demo voucher balances and the trial balance agrees (difference ${tb.diff})`);
  ok(/USA/.test(tb.chip) && /USD/.test(tb.chip), 'title bar chip: 🇺🇸 USA USD · Sales tax · IRS · Payroll · SEC');
  const views = await page.evaluate(async () => { const out = {}; for(const [v, tabs, ui] of [['ustax', US_TABS, usUi], ['uscorp', USC_TABS, uscUi]]){ for(const [k] of tabs){ ui.vt = k; view = v; render(); await new Promise(r => setTimeout(r, 30)); const t = document.getElementById('app').textContent; out[v + ':' + k] = !/Could not build/.test(t) && t.length > 500; } } return out; });
  ok(Object.values(views).every(Boolean), 'every US Tax Center and Company Compliance tab renders: ' + Object.keys(views).filter(k => !views[k]).join(', '));
  const T = await page.evaluate(() => {
    const nx = usNexus(), f = usFyList().find(x => x.start === '2025-01-01'), e = usCtEstimate(f), P = usProvision(f), y99 = us1099(2025), D = usTaxDepForFy(f), G = usGaap(f);
    return { tx:(nx.find(x => x.code === 'TX') || {}).status, ca:(nx.find(x => x.code === 'CA') || {}).status, il:(nx.find(x => x.code === 'IL') || {}), pbt:e.b.pbt, ti:e.ti, tax:e.tax, cr:e.credits, beat:e.beat || 0, meals:e.meals, form:e.form, inst:e.inst.map(x => x.due), etr:P.etr, recon:P.recon.length,
      nec:y99.map(x => [x.l.name, x.type, x.need, !!x.tin]), dep:D.total, bonus:D.rows.filter(x => x.bonus).length, gaapDiff:Math.round(G.now.ta - G.now.tl - G.now.eq), ni:G.ni, eps:G.eps, rev:G.rev, cfo:G.cfo,
      stRet: usStReturn(usStPeriods('TX', 6)[2]), filedTx: Object.keys(usTax().filed).filter(k => k.startsWith('TX|')).length };
  });
  ok(T.tx === 'registered' && T.ca === 'registered', 'nexus: Texas and California registered');
  ok(['below','near','register'].includes(T.il.status) && T.il.reg && !T.il.reg.on, `Illinois (no registration) tracked against its $100,000 threshold: ${T.il.status}, ${Math.round(T.il.pct)}%`);
  ok(T.form === 'Form 1120' && T.pbt > 0 && T.ti > 0 && Math.abs(T.tax - (T.ti * 0.21 - T.cr + (T.beat || 0))) < 1, `Form 1120 2025: book income ${Math.round(T.pbt)}, taxable ${Math.round(T.ti)}, tax ${Math.round(T.tax)} (21% less credits — h76 adds GILTI, R&D and energy credits)`);
  ok(T.meals > 0 && T.inst.join() === '2025-04-15,2025-06-16,2025-09-15,2025-12-15', `M-1 adds back 50% of meals; estimated tax due ${T.inst.join(', ')} (weekend → Monday)`);
  ok(T.etr > 3 && T.etr < 40 && T.recon >= 6, `ASC 740 provision with rate reconciliation: ETR ${T.etr}%`);
  ok(T.nec.some(x => /Creative/.test(x[0]) && x[2] && !x[3]) && T.nec.some(x => /Capital Properties/.test(x[0]) && x[1] === 'rent'), '1099s: contractor without a TIN flagged; landlord on 1099-MISC rents');
  ok(T.dep > 0 && T.bonus >= 1, `MACRS + bonus tax depreciation 2025: $${Math.round(T.dep)}`);
  ok(Math.abs(T.gaapDiff) <= 2 && T.rev > 1e6 && T.eps !== 0, `US GAAP statements: balance sheet balances (diff ${T.gaapDiff}), revenue ${Math.round(T.rev)}, EPS ${T.eps}`);
  ok(T.stRet.tax > 0 && T.stRet.filed && T.filedTx >= 30, `Texas monthly sales tax returns filed in the demo (${T.filedTx}); a month's tax ${T.stRet.tax}`);
  await page.evaluate(() => { view = 'ustax'; usUi.vt = 'home'; render(); }); await page.waitForTimeout(200); await page.screenshot({ path: OUT + '/t_ustax_home.png' });
  await page.evaluate(() => { usUi.vt = 'nexus'; render(); }); await page.waitForTimeout(150); await page.screenshot({ path: OUT + '/t_ustax_nexus.png' });
  await page.evaluate(() => { usUi.vt = 'income'; usUi.fy = '2025-01-01'; render(); }); await page.waitForTimeout(150); await page.screenshot({ path: OUT + '/t_ustax_1120.png', fullPage:true });
  await page.evaluate(() => { usUi.vt = 'prov'; render(); }); await page.waitForTimeout(150); await page.screenshot({ path: OUT + '/t_ustax_prov.png' });
  await page.evaluate(() => { view = 'uscorp'; uscUi.vt = 'home'; render(); }); await page.waitForTimeout(150); await page.screenshot({ path: OUT + '/t_uscorp_home.png' });
  await page.evaluate(() => { uscUi.vt = 'gaap'; uscUi.fy = '2025-01-01'; render(); }); await page.waitForTimeout(150); await page.screenshot({ path: OUT + '/t_uscorp_gaap.png', fullPage:true });
  await page.evaluate(() => { uscUi.vt = 'sec'; render(); }); await page.waitForTimeout(150);
  ok(await page.evaluate(() => /Form 10-K/.test(document.getElementById('app').textContent) && /SOX/.test(document.getElementById('app').textContent)), 'SEC & SOX: 10-K / 10-Q deadlines for the filer status and SOX control testing');
  // ---- payroll
  const pay = await page.evaluate(() => { const W25 = usW2(2025), ceo = W25.find(w => /Alex/.test(w.e.name)), q = us941('2026-Q1'), f9 = us940(2025); return { n:W25.length, ss:ceo && ceo.b3, b1:ceo && ceo.b1, d:ceo && ceo.d, q, f9, ca:W25.find(w => /Maria/.test(w.e.name)) }; });
  ok(pay.n === 8 && Math.abs(pay.ss - 176100) < 0.01, `W-2 2025: 8 employees; CEO Social Security wages capped at $176,100 (got ${pay.ss})`);
  ok(pay.b1 < pay.ss * 2.5 && pay.d > 0, `box 1 is reduced by 401(k) deferrals (box 12 D ${pay.d})`);
  ok(pay.q.l12 > 0 && Math.abs(pay.q.l5a - pay.q.ssW * 0.124) < 0.05 && pay.q.due === '2026-04-30', `Form 941 Q1 2026: line 5a = 12.4% of SS wages, total ${pay.q.l12}, due 30 Apr`);
  ok(pay.f9.futa > 0 && pay.f9.cr > 0, `Form 940 2025: FUTA ${pay.f9.futa} including California credit reduction ${pay.f9.cr}`);
  await page.evaluate(() => { view = 'payroll'; payrollSubTab = 'statutory'; render(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => /Form 941/.test(document.getElementById('app').textContent) && /Forms W-2/.test(document.getElementById('app').textContent) && /Deposit schedule/.test(document.getElementById('app').textContent)), 'Payroll → Federal & State: deposit schedule, 941, 940, W-2, SUTA and paycheck calculator');
  await page.screenshot({ path: OUT + '/t_us_payroll.png', fullPage:true });
  // employee form relabelled + calculator
  await page.evaluate(() => { const e = state.employees[0]; employeeDraft = JSON.parse(JSON.stringify(e)); modal = 'employee'; try{ openEmployeeForm && openEmployeeForm(e.id); }catch(err){} render(); });
  await page.waitForTimeout(300);
  const form = await page.evaluate(() => { const h = typeof employeeDraftForm === 'function' ? employeeDraftForm() : ''; return { w4:/Form W-4/.test(h), fed:/Federal income tax withheld/.test(h), pan:!/<label>PAN<\/label>/.test(h) }; });
  ok(form.w4 && form.fed && form.pan, 'employee form: W-4, state & benefits section and US labels');
  // ---- voucher calculator
  const vc = await page.evaluate(async () => { view = 'voucher'; vform = { type:'Sales', date:'2026-11-20', entries:[], narration:'' }; render(); const c = usCalcState(); c.party = 'ud_c2'; c.ledger = 'ud_rev_hw'; c.st = 'CA'; c.base = 1000; c.ex = 0; await usCalcApply(); return { e:vform.entries, m:vform.vat }; });
  ok(vc.m.us && vc.m.st === 'CA' && Math.abs(vc.e.find(x => x.ledgerId === 'us_st_pay').cr - 90.3) < 0.01, `voucher: California sale of $1,000 → sales tax $${vc.e.find(x => x.ledgerId === 'us_st_pay').cr} at ${vc.m.rate}%`);
  // ---- e-invoicing, Demo for Learning
  const ev = await page.evaluate(() => ({ reg:einvRegime(einvHub()), file:einvFile(state.vouchers.find(v => v.type === 'Sales')) }));
  ok(!ev.reg.req && /UBL|Invoice/.test(ev.file.text) && /SALES TAX/.test(ev.file.text), 'E-Invoicing: no US mandate; voluntary UBL XML with the state sales tax');
  ok(await page.evaluate(() => RB_DEMO_COS.length >= 6 && RB_DEMO_COS.some(x => x.co === 'us')), 'Try Demo offers the USA Model as a sixth sample company');
  ok(await page.evaluate(() => (/^h(7[5-9]|[89]\d)/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD))), 'build label h75');
  const e1 = clean(errors); await browser.close();
  // ---- create a US company in the wizard
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 } }));
  const wz = await page.evaluate(async () => {
    __fsStore.users = { u1:{ id:'u1', name:'Sam Lee', username:'sam', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    coform = { country:'India' }; uaeCoApplyCountry(RB_US);
    const step = usCoStepTax(), bad = usCoValidateTax({ usEin:'00-1234567', usIncState:'DE' }), good = usCoValidateTax({ usEin:'87-1234567', usIncState:'DE' }), f = usCoCompanyFields({ usEin:'871234567', usEntity:'scorp', usIncState:'DE', constitution:'S Corporation' });
    return { cur:coform.currencyFormalName, fy:coform.fyStart.slice(5), step:/Employer Identification Number/.test(step) && /SEC filer status/.test(step), bad:!!bad, good:!good, ein:f.usEin, ent:f.usEntity, chooser:/United States/.test(uaeCoCountryChooser()), led:usDefaultLedgers().map(l => l.id) };
  });
  ok(wz.cur === 'USD' && wz.fy === '01-01' && wz.chooser, 'Create Company: 🇺🇸 United States option sets USD and a calendar year');
  ok(wz.step && wz.bad && wz.good && wz.ein === '87-1234567' && wz.ent === 'scorp', 'tax step: EIN (validated), tax classification, state of incorporation, SEC filer status');
  ok(['us_st_pay','us_fit_pay','us_pr_fica','us_dta','us_rou'].every(x => wz.led.includes(x)), 'a new US company starts with a US GAAP chart (sales tax, income tax, payroll liabilities, deferred tax, ASC 842)');
  // landing
  await page.evaluate(() => { currentUser = null; screen = 'landing'; landingCountry = 'us'; renderLanding(); }); await page.waitForTimeout(300);
  const ld = await page.evaluate(() => ({ sw:document.querySelectorAll('#lxSwitchHero .lx-sw').length, panel:document.getElementById('lxPanelWrap').textContent, ann:document.querySelector('.fx-announce').textContent }));
  ok(ld.sw >= 6 && /\$10,825\.00/.test(ld.panel) && /Now in \d+ countries/.test(ld.ann), 'landing: six countries; USA panel $10,000 + Texas 6.25% + Austin 2% = $10,825.00');
  await page.evaluate(() => document.getElementById('countries').scrollIntoView()); await page.waitForTimeout(200); await page.screenshot({ path: OUT + '/t_landing_us.png' });
  const e2 = clean(errors); await browser.close();
  ok(!e1.length && !e2.length, 'no errors ' + [...e1, ...e2].slice(0, 3).join(' | '));
  console.log(`h75 USA: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
