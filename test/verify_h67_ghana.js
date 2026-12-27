// h67 — Ghana: VAT (VAT + NHIL + GETFund, rate history), withholding, corporate tax + GSL, ORC compliance, PAYE + SSNIT, Ghana Model demo.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out67'; fs.mkdirSync(OUT, { recursive:true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const strip = h => (h || '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
(async () => {
  const { browser, page, errors } = await open((process.env.RB_FILE || '/home/claude/rb/index.html'), { viewport:{ width:1366, height:900 } });
  page.on('dialog', d => d.accept().catch(()=>{}));
  await page.evaluate(async () => {
    __fsStore.users = { u1:{ id:'u1', name:'Kofi User', username:'kofi', role:'user', plan:'paid', planExpiry:'2027-12-01' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    window.__prints = []; printHTMLDocument = h => { window.__prints.push(h); }; window.__dl = []; uaeDownload = (n, t) => { window.__dl.push({ n, t }); };
    await loadFeatureFlags(); await loadCompanies(); });
  const d0 = await page.evaluate(() => ({ ids:companies.map(c => c.id), d:__fsStore.companies.co_ghdemo, rules:/co_ghdemo/.test(RECOMMENDED_FIRESTORE_RULES) }));
  ok(d0.d && d0.d.name==='Demo Trading Co. (Ghana Model)' && d0.d.ownerId===null && d0.d.country==='Ghana' && d0.ids.includes('co_ghdemo'), 'Ghana Model demo is created and listed for every user');
  ok(JSON.stringify(d0.d).length < 850000 && d0.rules, `fits a Firestore document (${JSON.stringify(d0.d).length} bytes); recommended rules allow co_ghdemo`);
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id==='co_ghdemo')))); tourStep=-1; modal=null; view='dashboard'; render(); });
  await page.waitForTimeout(400);
  const t = await page.evaluate(() => ({ tabs:[...document.querySelectorAll('#appSidebar .navtab')].map(b => b.dataset.tab), ro:isReadOnlyMode(), sym:rbSym(), words:rbAmountWords(2500.5), base:state.currencies.find(c => c.id==='inr').code }));
  ok(t.tabs.includes('aftax') && t.tabs.includes('afcorp') && !t.tabs.includes('gst') && !t.tabs.includes('roc') && t.ro, 'Ghana company: Tax & Returns and Company Compliance (no GST/ROC); view-only for users');
  ok(t.sym==='GH₵ ' && t.words==='Ghana Cedis Two Thousand Five Hundred and Fifty Pesewas Only' && t.base==='GHS', 'money in GH₵, words in Ghana Cedis and Pesewas, base currency GHS');
  // ---- the books
  const b = await page.evaluate(() => {
    const yrs = {}; state.vouchers.forEach(v => { const y = v.date.slice(0,4); yrs[y] = (yrs[y]||0) + 1; });
    const unbal = state.vouchers.filter(v => Math.abs(v.entries.reduce((a, e) => a + e.dr - e.cr, 0)) > 0.01).length, neg = state.items.map(it => stockByWarehouseForItem(it).filter(x => x.qty < 0).length).reduce((a, x) => a + x, 0);
    const per = k => afVatPeriodFor(k + '-15'), chk = k => { const p = per(k), r = afVatReturn(p), m = afVatLedgerMoves(p), s = state.vouchers.find(v => v.afVatSettle===p.key); return { net:r.net, moves:m.net, settled:s ? s.entries.filter(e => e.ledgerId==='l_vat_auth').reduce((a, e) => a + e.cr - e.dr, 0) : null, sum:r2(r.outSplit.vat + r.outSplit.nhil + r.outSplit.getf + r.outSplit.covid), out:r.output, eff:r2((r.L.stdReg.t + r.L.stdUnreg.t) / (r.L.stdReg.v + r.L.stdUnreg.v) * 100), due:p.due }; };
    const pin = state.vouchers.find(v => v.type==='Purchase' && v.narration==='Stock purchase' && v.date.startsWith('2025-03')), pv = pin.entries.find(e => e.ledgerId==='l_vat_in').dr, pb = pin.entries.find(e => e.ledgerId==='af_purch').dr, pt = pin.entries.find(e => e.cr > 0).cr;
    const pin26 = state.vouchers.find(v => v.type==='Purchase' && v.narration==='Stock purchase' && v.date.startsWith('2026-03')), p26v = pin26.entries.find(e => e.ledgerId==='l_vat_in').dr, p26t = pin26.entries.find(e => e.cr > 0).cr;
    return { yrs, unbal, neg, k26:chk('2026-10'), k25:chk('2025-06'), k22:chk('2022-06'), k19:chk('2019-06'), k17:chk('2017-06'), pin:{ v:pv, b:pb, t:pt }, p26:{ v:p26v, t:p26t } };
  });
  ok(['2017','2018','2019','2020','2021','2022','2023','2024','2025','2026'].every(y => b.yrs[y] > 150) && !b.unbal && !b.neg, 'ten years of balanced vouchers; stock never negative: ' + JSON.stringify(b.yrs));
  ok([b.k26, b.k25, b.k22].every(x => Math.abs(x.net - x.moves) < 0.01 && Math.abs(x.net - x.settled) < 0.01 && Math.abs(x.sum - x.out) < 0.05), 'VAT returns equal the ledgers and the settlement posted; VAT + NHIL + GETFund (+ COVID) add up to the output tax');
  ok(b.k26.eff===20 && b.k25.eff===21.9 && b.k22.eff===19.25 && b.k19.eff===18.13 && b.k17.eff===17.5, `effective rates by period: 2026 ${b.k26.eff}%, 2025 ${b.k25.eff}%, 2022 ${b.k22.eff}%, 2019 ${b.k19.eff}%, 2017 ${b.k17.eff}%`);
  ok(b.k26.due==='2026-11-30' && b.k25.due==='2025-07-31', 'VAT due on the last working day of the next month: ' + b.k26.due);
  // 2025: creditable 15.9% of value, levies (6%) added to cost; 2026: full 20% claimable
  const base25 = (b.pin.t / 1.219);
  ok(Math.abs(b.pin.v - base25 * 0.159) < 1 && Math.abs(b.pin.b - base25 * 1.06) < 1 && Math.abs(b.p26.v - b.p26.t / 1.2 * 0.2) < 1, 'input tax: only the VAT part is claimed before 2026 (levies added to cost); all 20% from 2026');
  // ---- VAT return screen
  await page.evaluate(() => { view='aftax'; afUi.vt='vat'; afUi.per='2026-10'; render(); }); await page.waitForTimeout(250);
  ok(await page.evaluate(() => { const x = document.getElementById('app').innerText; return /of which NHIL 2\.5%/.test(x) && /of which GETFund levy 2\.5%/.test(x) && /Withholding VAT credits/.test(x) && /GRA return/i.test(x); }), 'VAT return shows VAT, NHIL and GETFund separately, WVAT credits and the GRA reference');
  await page.screenshot({ path: OUT + '/t_gh_vat.png' });
  await page.evaluate(() => document.querySelector('[data-af-csv="sales"]').click());
  ok(await page.evaluate(() => /^TIN of purchaser,Name of purchaser,E-VAT \/ invoice number,.*,VAT,NHIL,GETFund,COVID-19 levy/.test((window.__dl.pop() || {}).t || '')), 'sales schedule CSV splits VAT, NHIL, GETFund');
  // ---- withholding, corporate tax, GSL
  const w = await page.evaluate(() => { const rows = afWhtRows(); return { n:rows.length, cats:[...new Set(rows.map(r => r.cat + ':' + r.rate))], unpaid:rows.filter(r => !r.paid && r.v.date < '2026-11-01').length, due:afWhtDue('2026-03-10'), lab:rows[0].label, nm:rows[0].payeeName }; });
  ok(w.n > 150 && ['goods:3','services:7.5','rent_com:15'].every(c => w.cats.includes(c)) && !w.unpaid && w.due==='2026-04-15' && w.lab && w.nm, 'withholding: goods 3%, services 7.5%, commercial rent 15% — all remitted by the 15th: ' + w.cats.join(', '));
  const ct = await page.evaluate(() => ['2023-24','2024-25','2025-26'].map(f => { const e = afCtEstimate(f); return { f, rate:e.rate, tax:e.tax, booked:e.booked, gsl:e.gsl, gslB:e.gslBooked, gslR:e.gslRate, pbt:e.pbt, paid:e.instPaid, gslPaid:e.gslInst.reduce((s, x) => s + x.paid, 0), due:e.inst.map(x => x.due), ret:e.retDue }; }));
  ok(ct.every(e => e.rate===25 && e.tax > 0 && Math.abs(e.tax - e.booked) < 1 && e.paid > 0), 'corporate income tax 25% booked as computed, provisional tax paid: ' + JSON.stringify(ct.map(e => [e.f, e.tax, e.booked])));
  ok(ct.every(e => e.gslR===2.5 && Math.abs(e.gsl - e.pbt * 0.025) < 1 && Math.abs(e.gsl - e.gslB) < 1 && Math.abs(e.gslPaid - e.gsl) < 2), 'Growth & Sustainability Levy 2.5% of profit before tax, booked and paid quarterly (2023–2025)');
  ok(JSON.stringify(ct[2].due)===JSON.stringify(['2025-03-31','2025-06-30','2025-09-30','2025-12-31']) && ct[2].ret==='2026-04-30', 'provisional tax due at the end of each quarter; return due 30 April');
  await page.evaluate(() => { afUi.vt='ct'; afUi.ct='2025-26'; render(); }); await page.waitForTimeout(250);
  ok(await page.evaluate(() => /Growth & Sustainability Levy/.test(document.getElementById('app').innerText) && /Provisional tax/.test(document.getElementById('app').innerText)), 'Corporate tax & GSL screen');
  await page.screenshot({ path: OUT + '/t_gh_ct.png' });
  // ---- compliance
  await page.evaluate(() => { view='afcorp'; afUi.cc='home'; render(); }); await page.waitForTimeout(250);
  const ob = await page.evaluate(() => ({ ids:afCorpObligations().map(o => o.id), txt:document.getElementById('app').innerText }));
  ok(['ar','bo-ok','dir','sec','afs','agm','bop','tcc','fire','ssnit','paye','paye-an','itr'].every(x => ob.ids.includes(x)) && /ORC/.test(ob.txt) && /Act 992/.test(ob.txt), 'Company Compliance: ORC annual return, beneficial owners, secretary, AGM, audited accounts, permits, SSNIT, PAYE, tax return: ' + ob.ids.join(','));
  await page.screenshot({ path: OUT + '/t_gh_corp.png' });
  ok(await page.evaluate(() => { afUi.cc='registers'; render(); return /5% or more/.test(document.getElementById('app').innerText); }), 'beneficial ownership threshold 5% shown on the registers');
  // ---- payroll
  const pc = await page.evaluate(() => ({ a:ghPayCalc({ basic:10000, hra:2000, allowances:1000 }, '2026-11', true), b:ghPayCalc({ basic:10000, hra:2000, allowances:1000 }, '2026-08', true), bn:ghPayCalc({ basic:10000, bonus:20000 }, '2026-11', true), nr:ghPayCalc({ basic:10000 }, '2026-11', false), cap:ghPayCalc({ basic:80000 }, '2026-11', true).ssnitE }));
  // Sep 2026 bands: taxable 13,000 - 550 = 12,450 → 0 + 4 + 10 + 507.5 + (12,450 - 3,668) × 25% = 2,717
  ok(pc.a.ssnitE===550 && pc.a.ssnitR===1300 && pc.a.tier1===1350 && pc.a.tier2===500 && pc.a.taxable===12450 && Math.abs(pc.a.paye - 2717) < 0.01, `PAYE from Sep 2026 on GH₵13,000 (basic 10,000): SSNIT 550 / 1,300, PAYE ${pc.a.paye}`);
  // Jan 2024 – Aug 2026 bands: 0 + 5.5 + 13 + 554.17 + (12,450 - 3,896.67) × 25% = 2,711
  ok(Math.abs(pc.b.paye - 2711) < 0.02, `PAYE under the 2024 bands: ${pc.b.paye}`);
  ok(pc.bn.bonusTax===900 && pc.bn.taxable===r2Fn(10000 + 20000 - 18000 - 550), `bonus up to 15% of annual basic taxed at 5% (900), excess added to pay: taxable ${pc.bn.taxable}`);
  ok(pc.nr.paye===2500 && pc.cap===3795, 'non-resident 25% flat; SSNIT capped at GH₵69,000 maximum insurable earnings');
  await page.evaluate(() => { view='payroll'; payrollSubTab='statutory'; AF_PAY.tab='returns'; AF_PAY.month='2026-11'; render(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => { const x = document.getElementById('app').innerText; return /PAYE & SSNIT/.test(x) && /SSNIT tier 1/.test(x) && !/PF ECR|NSSF|BURS/.test(x); }), 'Payroll shows PAYE & SSNIT returns (tier 1 and tier 2), nothing Indian or Kenyan');
  await page.screenshot({ path: OUT + '/t_gh_payroll.png' });
  await page.evaluate(() => document.querySelector('[data-afpay-csv="tier1"]').click());
  ok(await page.evaluate(() => /^SSNIT number,Ghana Card no\.,Name,Basic salary,Employer 13%,Employee 5\.5%,Tier 1/.test((window.__dl.pop() || {}).t || '')), 'SSNIT tier 1 contribution CSV');
  await page.evaluate(() => { const sv = state.salaryVouchers.find(x => x.month==='2026-11'); window.__prints = []; printPayslip(sv.id); });
  ok(await page.evaluate(() => { const h = window.__prints[0] || ''; return /GH₵/.test(h) && /SSNIT 5\.5% \(employee\)/.test(h) && /tier 1 to SSNIT/.test(h) && !/₹|NSSF|>PF</.test(h); }), 'Ghana payslip: SSNIT 5.5%, PAYE, employer 13% split into tiers');
  await page.evaluate(() => { AF_PAY.tab='cert'; AF_PAY.year='2025'; render(); window.__prints = []; document.querySelector('[data-afpay-p9]').click(); });
  ok(await page.evaluate(() => /CERTIFICATE OF PAYE DEDUCTED, 2025/.test(window.__prints[0] || '') && ((window.__prints[0] || '').match(/<tr><td>[A-Z][a-z]{2} 2025</g) || []).length===12), 'annual PAYE certificate with 12 months');
  // ---- invoice, POS, calculator
  const inv = await page.evaluate(() => { window.__prints = []; const v = state.vouchers.filter(x => x.type==='Sales' && x.vat && x.vat.t==='whv' && x.date >= '2026-10-01').pop(); printInvoiceForVoucher(v.id); return window.__prints[0] || ''; });
  const it = strip(inv);
  ok(/VAT INVOICE/.test(it) && /TIN: C0098765432/.test(it) && /NHIL 2\.5%/.test(it) && /GETFund levy 2\.5%/.test(it) && /VAT 15%/.test(it) && /E-VAT invoice no\. EVAT-/.test(it) && /withholding VAT 7%/.test(it) && /Ghana Cedis .* Only/.test(it) && !/₹|CGST|Kenya|BURS/.test(it), 'Ghana VAT invoice: TIN, E-VAT number, NHIL / GETFund / VAT lines, 7% withholding VAT, amount in cedis');
  fs.writeFileSync(OUT + '/inv_gh.html', inv);
  const old = await page.evaluate(() => { window.__prints = []; const v = state.vouchers.filter(x => x.type==='Sales' && x.items && x.date.startsWith('2025-05')).pop(); printInvoiceForVoucher(v.id); return window.__prints[0] || ''; });
  ok(/COVID-19 Health Recovery Levy 1%/.test(strip(old)) && /VAT 15% \(on value \+ levies\)/.test(strip(old)), '2025 invoice shows the old levy structure (levies, then VAT on value + levies)');
  // write tests as admin from here
  await page.evaluate(() => { currentUser = { id:'a1', name:'Administrator', username:'admin', role:'admin', isAdmin:true }; __fsStore.users.a1 = { ...currentUser }; });
  await page.evaluate(() => { view='pos'; pos = null; render(); posAddItemToCart(state.items[0].id); render(); }); await page.waitForTimeout(250);
  ok(await page.evaluate(() => pos.gstRate===20 && /VAT @ 20%/.test(document.getElementById('app').innerText)), 'POS charges VAT 20% (VAT + NHIL + GETFund)');
  const calc = await page.evaluate(() => { view='voucher'; vform = null; render(); document.querySelector('.vtype-tabs button[data-vtype="Purchase"]').click(); vform.date = '2025-08-10'; const c = afCalcState(); c.party = 'ag_s1'; c.ledger = 'af_purch'; c.t = 'std'; c.lines = [{ itemId:'', desc:'Cables', qty:1, rate:1000 }]; const r = afCalcEntries(); const L = r.L, dr = L.reduce((s, e) => s + e.dr, 0), cr = L.reduce((s, e) => s + e.cr, 0); return { inp:(L.find(e => e.ledgerId==='l_vat_in') || {}).dr, exp:(L.find(e => e.ledgerId==='af_purch') || {}).dr, cr, bal:Math.abs(dr - cr) < 0.01 }; });
  ok(calc.inp===159 && calc.exp===1060 && calc.cr===1219 && calc.bal, 'VAT calculator, 2025 purchase of GH₵1,000: input VAT 159 claimed, levies 60 added to cost, supplier 1,219');
  await page.evaluate(() => { vform.date = '2026-02-10'; vform.vatc = null; render(); });
  ok(await page.evaluate(() => /VAT 15% \+ NHIL 2\.5% \+ GETFund 2\.5%/.test(document.querySelector('.af-calc') ? document.querySelector('.af-calc').innerText : '')), 'calculator shows the 2026 structure');
  // ---- IFRS, audit, AI
  ok(await page.evaluate(() => { view='reports'; reportsSelected='incomeStatement'; render(); return /Ghana corporate income tax/.test(document.getElementById('app').innerText); }), 'IFRS profit or loss names the Ghana corporate income tax');
  ok(await page.evaluate(() => { const f = auditChecksStatutory({ vouchers:state.vouchers, bounds:{ start:'2026-01-01', end:'2026-12-31' }, fy:'2026' }); return !f.some(x => /TDS|GST|40A|NSSF|BURS/.test(x.category + x.message)); }), 'Internal Audit statutory checks are Ghana’s own');
  ok(await page.evaluate(() => /SSNIT tier 1/.test(aiChatAnswer('when is ssnit due').text)), 'AI Accountant answers SSNIT questions');
  // ---- wizard: create a Ghana company
  await page.evaluate(() => { screen='gateway'; currentCompany=null; companyCreateModalOpen = true; coformStep = 1; coform = coBlankForm(); renderGateway(); }); await page.waitForTimeout(250);
  ok(await page.evaluate(() => !!document.querySelector('[data-co-country="Ghana"]') && document.querySelectorAll('[data-co-country]').length>=6), 'country chooser offers Ghana (6 or more choices)');
  await page.evaluate(() => document.querySelector('[data-co-country="Ghana"]').click()); await page.waitForTimeout(200);
  await page.screenshot({ path: OUT + '/t_gh_wizard.png' });
  const wz = await page.evaluate(() => ({ c:coform.country, cur:coform.currencyFormalName, sym:coform.currencySymbol, forms:coConstitutionList().slice(0,1), regions:afCoCfg().regions.length, ok1:afPinOk('C0012345678', { country:'Ghana' }), ok2:afPinOk('GHA-123456789-0', { country:'Ghana' }), bad:afPinOk('P051234567X', { country:'Ghana' }), led:afDefaultLedgers('Ghana').map(l => l.id), step:(() => { coformStep = 4; renderGateway(); return /GRA registration/.test(document.body.innerText) && !!document.getElementById('coAfCu'); })() }));
  ok(wz.c==='Ghana' && wz.cur==='GHS' && wz.sym==='GH₵' && /Limited by Shares/.test(wz.forms[0]) && wz.regions===16, 'choosing Ghana sets GHS, Ghana company types and the 16 regions');
  ok(wz.ok1 && wz.ok2 && !wz.bad && ['l_vat_out','l_whv','l_wht_pay','l_gsl_pay','l_gsl_exp'].every(x => wz.led.includes(x)) && wz.step, 'TIN / Ghana Card check; new Ghana companies get VAT, WVAT, withholding and GSL ledgers; tax step asks for the E-VAT ID');
  // ---- other countries unchanged
  const other = await page.evaluate(async () => { const o = {}; for(const id of ['co_kedemo','co_bwdemo','co_skdemo']){ await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id===id)))); o[id] = { rate:rbIsIndia() ? 18 : afVatRate('2026-06-15'), pay: rbIsKe() ? kePayCalc({ basic:100000, hra:20000, allowances:10000 }, '2026-11').paye : rbIsBw() ? bwPayCalc({ basic:40000 }, '2026-11', true).paye : null, ct: rbIsIndia() ? null : afCtRate('2025-26'), sym:rbSym() }; } return o; });
  ok(other.co_kedemo.rate===16 && other.co_kedemo.ct===30 && other.co_bwdemo.rate===14 && Math.abs(other.co_bwdemo.pay - 8004.17) < 0.02 && other.co_skdemo.sym==='₹', 'Kenya, Botswana and India unchanged: ' + JSON.stringify(other));
  // ---- phone
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id==='co_ghdemo')))); tourStep=-1; modal=null; }); await page.setViewportSize({ width:390, height:844 });
  for(const [lab, fn] of [['vat', () => { view='aftax'; afUi.vt='vat'; render(); }], ['ct', () => { view='aftax'; afUi.vt='ct'; render(); }], ['payroll', () => { view='payroll'; payrollSubTab='statutory'; AF_PAY.tab='returns'; render(); }]]){
    await page.evaluate(fn); await page.waitForTimeout(250);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `no sideways scroll on a phone (Ghana ${lab})`);
  }
  ok(await page.evaluate(() => (/^h(6[7-9]|[7-9]\d)/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD))), 'build label h67');
  const errs = errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
  ok(!errs.length, 'no script errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`h67 Ghana: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
function r2Fn(n){ return Math.round(n * 100) / 100; }
