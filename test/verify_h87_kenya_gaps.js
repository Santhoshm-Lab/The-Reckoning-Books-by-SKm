// h87 — Kenya: KRA validation, IT1, PAYE deductions & benefits, FA 2026 VAT tools, CGT, capital allowances, interest restriction,
// company change filings / registers / secretary & audit checks, eTIMS buyer-initiated invoices, credit-note links and list matching.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out87'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 0.011 : t);
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  let { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  // ---- pure engines
  const E = await page.evaluate(() => ({
    it:k87IndivTax(1000000, 2025), it0:k87IndivTax(200000, 2025),
    p:kePayCalc({ basic:200000 }, '2026-03', { pen:30000, mort:30000, prmf:10000, ins:10000, car:20000 }), p0:kePayCalc({ basic:200000 }, '2026-03'),
    pwd:kePayCalc({ basic:100000 }, '2026-03', { pwd:true }), small:kePayCalc({ basic:100000 }, '2026-03', { oth:4000 }), base100:kePayCalc({ basic:100000 }, '2026-03'), old:kePayCalc({ basic:100000 }, '2024-06', { pen:20000 }), old0:kePayCalc({ basic:100000 }, '2024-06'),
    cgt:k87Cgt({ proceeds:10000000, sellCost:500000, cost:6000000, improve:1000000 }), cgtLoss:k87Cgt({ proceeds:1000000, cost:2000000 }),
  }));
  ok(near(E.it.tax, 208600) && near(E.it.relief, 28800), `IT1 2025: KES 1,000,000 → 10% / 25% / 30% bands less KES 28,800 personal relief = KES 208,600 (got ${E.it.tax})`);
  ok(E.it0.tax === 0, 'IT1: income below the reliefs pays nil');
  ok(near(E.p.pension, 23520) && near(E.p.mort, 30000) && near(E.p.prmf, 10000) && near(E.p.benefits, 20000) && near(E.p.taxable, 141500), `PAYE deductions: pension capped with NSSF at 30,000, mortgage 30,000, PRMF 10,000, car benefit added → taxable ${E.p.taxable}`);
  ok(near(E.p.insRelief, 1500) && near(E.p.paye, 33333.35, 0.05) && E.p.paye < E.p0.paye, `PAYE ${E.p.paye} (insurance relief 1,500) vs ${E.p0.paye} without the deductions`);
  ok(E.pwd.paye === 0 && E.pwd.pwdEx === 100000, 'person with disability: first KES 150,000 a month exempt');
  ok(near(E.small.paye, E.base100.paye) && E.small.benefits === 0, 'benefits under KES 5,000 a month are not taxed');
  ok(near(E.old.paye, E.old0.paye), 'before December 2024 the old rules apply unchanged');
  ok(near(E.cgt.gain, 2500000) && near(E.cgt.tax, 375000) && E.cgtLoss.tax === 0, 'capital gains tax 15% of the net gain; nil on a loss');
  // ---- a Kenyan company
  await page.evaluate(async () => {
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Wanjiru Kamau', username:'wk', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    const L = [{ id:'l_bank', name:'Equity Bank', group:'bank', opening:2000000 }, { id:'l_cap', name:'Share Capital', group:'cap', opening:-6000000 }, { id:'k_ret', name:'Retained earnings', group:'ressur', opening:4000000 },
      { id:'k_sales', name:'Sales', group:'sales', opening:0 }, { id:'k_rent', name:'Office Rent', group:'iexp', opening:0 }, { id:'k_sal', name:'Salaries & Wages', group:'iexp', opening:0 }, { id:'k_bank', name:'Bank Charges', group:'iexp', opening:0 }, { id:'k_int', name:'Interest on Loans', group:'iexp', opening:0 },
      { id:'k_c1', name:'Mombasa Traders Ltd', group:'sundeb', opening:0, gstin:'P051234567X' }, { id:'k_van', name:'Delivery Van', group:'fa', opening:0 }, { id:'k_mach', name:'Factory Machinery', group:'fa', opening:0 }, { id:'k_farm', name:'Farm produce purchases', group:'iexp', opening:0 }];
    const V = [
      { id:'s1', date:'2025-03-10', type:'Sales', narration:'Invoice 101', entries:[{ ledgerId:'k_c1', dr:116000, cr:0 }, { ledgerId:'k_sales', dr:0, cr:100000 }, { ledgerId:'l_vat_out', dr:0, cr:16000 }], vat:{ t:'std', cu:'KRACU0100000101' } },
      { id:'s2', date:'2025-04-10', type:'Sales', narration:'Invoice 102', entries:[{ ledgerId:'l_bank', dr:58000, cr:0 }, { ledgerId:'k_sales', dr:0, cr:50000 }, { ledgerId:'l_vat_out', dr:0, cr:8000 }], vat:{ t:'std' } },
      { id:'s0', date:'2021-05-10', type:'Sales', narration:'Old invoice 55', entries:[{ ledgerId:'k_c1', dr:116000, cr:0 }, { ledgerId:'k_sales', dr:0, cr:100000 }, { ledgerId:'l_vat_out', dr:0, cr:16000 }], vat:{ t:'std', cu:'KRACU0100000055' } },
      { id:'cn1', date:'2025-05-02', type:'Credit Note', narration:'Credit note on 101', entries:[{ ledgerId:'k_sales', dr:10000, cr:0 }, { ledgerId:'l_vat_out', dr:1600, cr:0 }, { ledgerId:'k_c1', dr:0, cr:11600 }], vat:{ t:'std', cu:'KRACU0100000103' } },
      { id:'e1', date:'2025-02-01', type:'Payment', narration:'Office rent February', entries:[{ ledgerId:'k_rent', dr:300000, cr:0 }, { ledgerId:'l_bank', dr:0, cr:300000 }] },
      { id:'e2', date:'2025-02-28', type:'Journal', narration:'Salaries February', entries:[{ ledgerId:'k_sal', dr:500000, cr:0 }, { ledgerId:'l_bank', dr:0, cr:500000 }] },
      { id:'e3', date:'2025-02-28', type:'Payment', narration:'Bank charges', entries:[{ ledgerId:'k_bank', dr:5000, cr:0 }, { ledgerId:'l_bank', dr:0, cr:5000 }] },
      { id:'e4', date:'2025-06-30', type:'Payment', narration:'Interest to parent company abroad', entries:[{ ledgerId:'k_int', dr:900000, cr:0 }, { ledgerId:'l_bank', dr:0, cr:900000 }] },
      { id:'e5', date:'2025-03-15', type:'Payment', narration:'Produce from smallholder farmers', entries:[{ ledgerId:'k_farm', dr:80000, cr:0 }, { ledgerId:'l_bank', dr:0, cr:80000 }] },
      { id:'f1', date:'2025-01-20', type:'Purchase', narration:'Delivery van', entries:[{ ledgerId:'k_van', dr:4000000, cr:0 }, { ledgerId:'l_bank', dr:0, cr:4000000 }] },
      { id:'f2', date:'2025-01-25', type:'Purchase', narration:'Machinery', entries:[{ ledgerId:'k_mach', dr:10000000, cr:0 }, { ledgerId:'l_bank', dr:0, cr:10000000 }] } ];
    __fsStore.companies = __fsStore.companies || {};
    __fsStore.companies.co_ke1 = { id:'co_ke1', name:'Kamau Traders Ltd', constitution:'Private Limited Company (Ltd)', country:RB_KE, state:'Nairobi', ownerId:'u1', fyStart:'2025-01-01', booksFrom:'2021-01-01', currencySymbol:'KSh', currencyFormalName:'KES', afPin:'P051234567X', afVatOn:true, afEtimsCu:'KRACU0100000', incorporationDate:'2019-03-01', ledgers:L, vouchers:V, employees:[], salaryVouchers:[], afTax:{}, afCorp:{ profile:{ legalForm:'Private Limited Company (Ltd)', incorporationDate:'2019-03-01' } } };
    await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id === 'co_ke1')))); tourStep = -1; modal = null;
  });
  await page.waitForTimeout(300);
  const R = await page.evaluate(async () => {
    const fy = afFyList().find(f => fyBoundsForLabel(f).start==='2025-01-01'), b = fyBoundsForLabel(fy), V0 = k87Validate(b.start, b.end), e0 = afCtEstimate(fy), I = k87IncomeRecon(b.start, b.end);
    view = 'aftax'; afUi.ct = fy; afUi.vt = 'kra'; render(); const tabs = afTaxTabs().map(t => t[0]).join(), inp = document.querySelector('[data-k87-etr="e1"]'); inp.value = 'KRACU0300000777'; inp.dispatchEvent(new Event('change', { bubbles:true })); await new Promise(r => setTimeout(r, 200));
    const V1 = k87Validate(b.start, b.end), e1 = afCtEstimate(fy);
    // buyer-initiated invoice for the farm produce, approved; another one 31 days old still awaiting
    k87T().bii.push({ no:'BII0001', date:'2025-03-15', seller:'John Otieno', sellerId:'12345678', amt:80000, vid:'e5', status:'approved' }, { no:'BII0002', date:'2025-01-01', seller:'Mary A', amt:1000, status:'awaiting' });
    const V2 = k87Validate(b.start, b.end), autoRej = k87BiiStatus(k87T().bii[1]);
    // capital allowances
    k87T().caCls.k_mach = 'a'; const CA = k87CaSchedule(fy);
    // interest restriction
    const EB = k87Ebitda(fy); k87T().ir[fy] = { nrInt:900000, use:true, addBack:r2(Math.max(0, 900000 - EB.ebitda * 0.3)) }; const e2 = afCtEstimate(fy);
    const cnx = einvList ? einvList(einvDemoHub()).find(x => x.v.id==='cn1') : null, blockBefore = cnx ? einvChecks(cnx).some(c => /not linked/.test(c.t)) : null; k87T().cnOrig.cn1 = 's1';
    // bad debts: invoice 55 from 2021 unpaid; invoice 101 recent
    const BD = k87BadDebts(), r55 = BD.rows.find(r => r.x.v.id==='s0'), r101 = BD.rows.find(r => r.x.v.id==='s1');
    view = 'aftax'; afUi.vt = 'more'; render(); const btn = document.querySelector('[data-k87-act="bdclaim"][data-k="s0"]'); btn.click(); await new Promise(r => setTimeout(r, 300));
    const bdv = state.vouchers.find(v => v.keBd==='s0'), outBal = ledgerBalanceAsOf ? ledgerBalanceAsOf('l_vat_out', aiToday()) : 0;
    // credit note link
    const blockAfter = cnx ? einvChecks(cnx).some(c => /not linked/.test(c.t)) : null, j = einvKeJson(state.vouchers.find(v => v.id==='cn1')), seq = einvSeq(state.vouchers.find(v => v.id==='s1'));
    // eTIMS list import: one by number, one by amount, one unknown
    const P = k87ImpParse('Invoice Number,Date,Customer PIN,Customer Name,Total Amount\nKRACU0100000101,10/03/2025,P051234567X,Mombasa Traders,116000\nKRACU0100000102,10/04/2025,,Walk-in,58000\nKRACU0100000999,11/04/2025,,Someone,999\n'), M = k87ImpMatch(P.list, 'sales');
    K87.imp = M; K87.impSide = 'sales'; afUi.vt = 'etims'; render(); document.querySelector('[data-k87-act="impfill"]').click(); await new Promise(r => setTimeout(r, 300));
    const s2cu = (state.vouchers.find(v => v.id==='s2').vat || {}).cu;
    // s.17A / s.5A
    k87T().sx.exStock = 1000000;
    return { tabs, V0:{ need:V0.need, miss:V0.miss, ex:V0.ex, n:V0.missing.length }, e0:{ noEtims:e0.noEtims, taxable:e0.taxable }, V1:{ miss:V1.miss }, e1:{ noEtims:e1.noEtims, taxable:e1.taxable }, I, V2:{ miss:V2.miss }, autoRej,
      CA:CA.rows.map(r => [r.l.id, r.cls, r.allow]), caTot:CA.total, EB, e2:{ irAdd:e2.irAdd, taxable:e2.taxable }, r55:r55 && { relief:r55.relief, eligible:r55.eligible }, r101:r101 && r101.eligible, bdv:!!bdv, bdClaimed:!!k87T().bd.s0,
      blockBefore, blockAfter, orgInvcNo:j && j.orgInvcNo, seq, M:{ matched:M.matched.length, fill:M.fill.length, onlyEtims:M.onlyEtims.length }, s2cu };
  });
  ok(/kra/.test(R.tabs) && /etims/.test(R.tabs) && /more/.test(R.tabs), 'Tax & Returns: KRA validation, eTIMS tools, CGT / allowances & reliefs tabs');
  ok(near(R.V0.need, 380000) && near(R.V0.miss, 380000) && R.V0.ex >= 500000 + 5000 + 900000, `KRA validation: rent and farm produce need eTIMS invoices (${R.V0.miss}); salaries, bank charges and interest are exempt (${R.V0.ex})`);
  ok(near(R.e0.noEtims, 380000), `missing eTIMS expenses are added back in the corporation tax computation (${R.e0.noEtims})`);
  ok(near(R.V1.miss, 80000) && near(R.e0.taxable - R.e1.taxable, 300000), 'recording the supplier’s eTIMS number removes the add-back');
  ok(near(R.V2.miss, 0) && R.autoRej==='rejected-auto', 'an approved buyer-initiated invoice backs the expense; one not approved in 30 days is rejected');
  ok(near(R.I.books, 140000) && near(R.I.vat3, 140000) && near(R.I.etims, 90000) && near(R.I.diffEtims, 50000), `income check: books ${R.I.books} vs VAT 3 ${R.I.vat3} vs eTIMS ${R.I.etims} (one sale without a CU number)`);
  const van = R.CA.find(x => x[0]==='k_van'), mach = R.CA.find(x => x[0]==='k_mach');
  ok(van && van[1]==='b' && near(van[2], 1000000) && mach && mach[1]==='a' && near(mach[2], 5000000), `capital allowances: van 25% = 1,000,000; manufacturing machinery 50% first year = 5,000,000 (${JSON.stringify(R.CA)})`);
  ok(near(R.e2.irAdd, Math.max(0, 900000 - R.EB.ebitda * 0.3), 1) && R.e2.irAdd > 0, `interest restriction: non-resident interest over 30% of EBITDA added back (${R.e2.irAdd})`);
  ok(R.r55 && R.r55.eligible && near(R.r55.relief, 16000) && R.r101===false && R.bdv && R.bdClaimed, 'VAT bad-debt relief: 2021 invoice unpaid → KES 16,000 claimable and booked; 2025 invoice not yet');
  ok(R.blockBefore===true && R.blockAfter===false && R.orgInvcNo===R.seq, `credit note: blocked until linked; the eTIMS file then carries the original invoice (${R.orgInvcNo})`);
  ok(R.M.matched===1 && R.M.fill===1 && R.M.onlyEtims===1 && R.s2cu==='KRACU0100000102', 'eTIMS list: matched by number, by amount & date (number recorded), and one only in eTIMS');
  // ---- company compliance
  const C = await page.evaluate(async () => {
    view = 'afcorp'; afUi.cc = 'changes'; render(); const ctabs = afCorpTabs().map(t => t[0]).join(), $ = id => document.getElementById(id);
    $('k87EvT').value = 'dir'; $('k87EvD').value = afAddDays(aiToday(), -10); $('k87EvX').value = 'Peter Mwangi appointed'; document.querySelector('[data-k87-act="evadd"]').click(); await new Promise(r => setTimeout(r, 250));
    $('k87EvT').value = 'bo'; $('k87EvD').value = afAddDays(aiToday(), -3); $('k87EvX').value = 'New 15% shareholder'; document.querySelector('[data-k87-act="evadd"]').click(); await new Promise(r => setTimeout(r, 250));
    k87C().charges.push({ chargee:'KCB Bank', created:afAddDays(aiToday(), -40), amount:5000000, property:'Land LR 123' });
    afCorp().profile.netAssets = 10000000; afCorp().profile.turnoverLast = 30000000;
    const O = afCorpObligations(), dir = O.find(o => /Director appointed/.test(o.title)), ch = O.find(o => /Register the charge/.test(o.title)), sec = O.find(o => /company secretary/i.test(o.title)), am = O.find(o => /amnesty/i.test(o.title)), A = k87AuditCheck();
    afUi.cc = 'charges'; render(); const txt = document.getElementById('app').textContent;
    return { ctabs, dir:dir && { status:dir.status, days:dir.days }, ch:ch && ch.status, sec:!!sec, pu:k87PaidUp(), am:!!am, bo:afCorp().profile.boLastChange, A, txt:/Likely exempt from audit/.test(txt) && /Register of charges/.test(txt) };
  });
  ok(/changes/.test(C.ctabs) && /charges/.test(C.ctabs), 'Company Compliance: Change filings and Charges / secretaries / interests tabs');
  ok(C.dir && C.dir.days === 4 && C.dir.status==='soon', `director change recorded 10 days ago → due in 4 days on the calendar (${JSON.stringify(C.dir)})`);
  ok(!!C.bo && C.ch==='overdue', 'beneficial-owner change updates the BO reminder; an unregistered charge is overdue after 30 days');
  ok(C.pu === 6000000 && C.sec, `paid-up capital KES ${C.pu} → a company secretary is required`);
  ok(C.A.exempt && C.txt, 'audit exemption: turnover KES 30m and net assets KES 10m → likely exempt');
  ok(C.am, 'tax amnesty reminder on the calendar until 31 Dec 2026');
  await page.evaluate(() => { view = 'aftax'; afUi.vt = 'kra'; render(); window.scrollTo(0, 0); }); await page.waitForTimeout(150); await page.screenshot({ path:OUT + '/t_kra.png' });
  await page.evaluate(() => { afUi.vt = 'more'; render(); window.scrollTo(0, 0); }); await page.waitForTimeout(150); await page.screenshot({ path:OUT + '/t_more.png' });
  await page.evaluate(() => { afUi.vt = 'etims'; render(); window.scrollTo(0, 0); }); await page.waitForTimeout(150); await page.screenshot({ path:OUT + '/t_etims.png' });
  await page.evaluate(() => { view = 'afcorp'; afUi.cc = 'changes'; render(); window.scrollTo(0, 0); }); await page.waitForTimeout(150); await page.screenshot({ path:OUT + '/t_changes.png' });
  // ---- sole proprietor and partnership
  const S = await page.evaluate(async () => {
    afCorp().profile.legalForm = 'Sole Proprietorship (business name)'; const fy = afFyList().find(f => fyBoundsForLabel(f).start==='2025-01-01'), e = afCtEstimate(fy), name = afCtName(), lab = afTaxTabs().find(t => t[0]==='ct')[1];
    afCorp().profile.legalForm = 'Partnership'; afCorp().shareholders = [{ name:'A', pct:60 }, { name:'B', pct:40 }]; const p = afCtEstimate(fy);
    view = 'aftax'; afUi.vt = 'ct'; afUi.ct = fy; render(); const t = document.getElementById('app').textContent;
    afCorp().profile.legalForm = 'Private Limited Company (Ltd)';
    return { indiv:e.indiv, tax:e.tax, expect:k87IndivTax(Math.max(0, e.taxable), 2025).tax, ret:e.retDue, name, lab, parts:p.people.map(x => [x.name, r2(x.pct)]), ptax:p.tax, txt:/Partnership return \(IT2P\)/.test(t) };
  });
  ok(S.indiv==='sole' && near(S.tax, S.expect) && S.ret==='2026-06-30' && S.name==='Income tax (IT1)' && S.lab==='Income tax (IT1)', `sole proprietor: income tax at individual bands (KES ${S.tax}), IT1 due ${S.ret}`);
  ok(S.parts.join() === 'A,60,B,40' && S.txt, 'partnership: profit split 60 / 40 and taxed on each partner (IT2P + IT1)');
  const e1 = clean(errors); await browser.close();
  // ---- Kenya demo still passes KRA validation and books its tax
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } }));
  const D = await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true }; await ensureSkDemoCompany(); await loadCompanies();
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id === 'co_kedemo')))); tourStep = -1; modal = null;
    const fy = afFyList().find(f => fyBoundsForLabel(f).end < aiToday()), b = fyBoundsForLabel(fy), V = k87Validate(b.start, b.end), e = afCtEstimate(fy);
    view = 'aftax'; afUi.vt = 'rules'; render(); return { miss:V.miss, delta:e.delta, rules:/2026 changes built in/.test(document.getElementById('app').textContent), ver:currentCompany.demoVersion };
  });
  ok(D.miss === 0 && Math.abs(D.delta) < 1 && D.rules && D.ver === 2, `Kenya demo (version 2): every expense has its eTIMS invoice, tax booked = tax computed; rules page lists the 2026 changes`);
  const e2 = clean(errors); await browser.close();
  ok(!e1.length && !e2.length, 'no errors ' + [...e1, ...e2].slice(0, 3).join(' | '));
  console.log(`h87 Kenya gaps: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
