// h99 — Kenya, Ghana, Saudi Arabia and UAE: the items that need no government API and no cloud work.
// VAT return corrections (iTax amendment / GRA amended return / ZATCA box 14 or voluntary disclosure), input VAT
// apportionment, bad-debt relief, refund claims, Kenya excise duty, Ghana junior-staff overtime tax, attendance import,
// salary templates, end-of-service on the projected unit credit method (IAS 19), resolution templates, event filings
// with deadlines in the compliance calendar; also the h98 fix that posted journals are now saved.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await page.clock.setFixedTime(new Date('2026-12-16T09:00:00Z')); // the dates below are written for this day
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true }; await ensureSkDemoCompany(); await loadCompanies(); });
  const go = id => page.evaluate(async id => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id===id)))); tourStep = -1; modal = null; window.__x99Today = '2026-12-16'; }, id);
  const panelText = sel => page.evaluate(sel => (document.querySelector(sel) || {}).innerText || '', sel);
  ok(await page.evaluate(() => (/^h99/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD)) && typeof x99TaxView==='function' && typeof x99PayrollPanel==='function'), 'Build h99');

  /* ================= KENYA ================= */
  await go('co_kedemo');
  ok(await page.evaluate(() => { const t = afTaxTabs().map(x => x[0]); return x99Cc()==='KE' && t.includes('x99') && t.includes('kex') && t.indexOf('x99') < t.indexOf('settings'); }), 'Kenya: new tabs “Corrections, refunds & relief” and “Excise duty” in Tax & Returns');
  // corrections — the filed figure no longer matches the books
  const kc = await page.evaluate(() => { const C = x99Corrections(), c = C.find(x => x.diff===0 && x.p.due < '2026-12-01'); const f = afTax().filed[c.p.key]; f.amount = r2(f.amount - 25000); delete f.own; const d = x99Corrections().find(x => x.p.key===c.p.key); return { key:c.p.key, diff:d.diff, lvl:d.lvl, how:d.how, interest:d.interest, months:d.months, due:c.p.due, cleanAll:C.every(x => x.lvl==='ok') }; });
  ok(kc.cleanAll, 'Kenya demo: every filed return matches the books (a credit brought forward alone is not a difference)');
  ok(kc.diff===25000 && kc.lvl==='warn' && /iTax/.test(kc.how), `Kenya: books KSh 25,000 above the filed return → amend on iTax (${kc.diff})`);
  ok(Math.abs(kc.interest - 25000 * 0.01 * kc.months) < 0.01 && kc.months > 0, `Kenya: late-payment interest 1% a month estimated (${kc.months} months = ${kc.interest})`);
  await page.evaluate(() => { goToTab('aftax'); afUi.vt = 'x99'; x99Ui.tsub = 'corr'; render(); });
  await page.click(`[data-x99-act="corrForm"][data-k="${kc.key}"]`); await page.fill('#x99CorrRef', 'KRA202612345'); await page.click(`[data-x99-act="corrSave"][data-k="${kc.key}"]`); await page.waitForTimeout(150);
  const kc2 = await page.evaluate(k => { const f = afTax().filed[k], d = x99Corrections().find(x => x.p.key===k); return { amends:(f.amends || []).length, ref:f.amends && f.amends[0].ref, own:f.own!=null, diff:d.diff, lvl:d.lvl, corr:x99().corr[k] }; }, kc.key);
  ok(kc2.amends===1 && kc2.ref==='KRA202612345' && kc2.own && kc2.diff===0 && kc2.lvl==='ok' && kc2.corr.how==='amended', 'Kenya: amendment recorded from the screen — filed figure updated, difference cleared, history kept');
  // apportionment
  const ap = await page.evaluate(() => {
    const o = afVatReturn, p = afVatPeriods(12)[2], fake = (t, z, e, inp) => () => ({ L:{ stdReg:{ v:t }, stdUnreg:{ v:0 }, zeroS:{ v:z }, exS:{ v:e } }, input:inp, net:0, cbf:0, rows:[] });
    const res = {};
    afVatReturn = fake(800, 100, 100, 1000); res.k90 = x99Apport(p);
    afVatReturn = fake(800, 100, 300, 1000); res.k75 = x99Apport(p);
    x99().app[p.key] = { dT:100, dE:50 }; res.k75d = x99Apport(p);
    afVatReturn = fake(50, 0, 950, 1000); delete x99().app[p.key]; res.k5 = x99Apport(p);
    afVatReturn = o; return res; });
  ok(ap.k90.use===1 && ap.k90.block===0 && /90%/.test(ap.k90.rule), 'Kenya apportionment: taxable share 90% → all common input VAT claimable');
  ok(ap.k75.recover===750 && ap.k75.block===250, `Kenya apportionment: 75% taxable → KSh 750 of 1,000 recoverable (${ap.k75.recover})`);
  ok(ap.k75d.common===850 && ap.k75d.recover===737.5 && ap.k75d.block===262.5, `Direct attribution: 100 taxable + 850 × 75% = 737.50 (${ap.k75d.recover})`);
  ok(ap.k5.use===0 && ap.k5.block===1000, 'Kenya apportionment: taxable share under 10% → no common input VAT');
  const apPost = await page.evaluate(async () => {
    const o = afVatReturn, p = afVatPeriods(12)[2]; afVatReturn = (per, d) => per.key===p.key ? { L:{ stdReg:{ v:750 }, stdUnreg:{ v:0 }, zeroS:{ v:0 }, exS:{ v:250 } }, input:1000, net:0, cbf:0, rows:[] } : o(per, d);
    let saved = 0; const sv = saveVouchers; saveVouchers = async function(){ saved++; return sv.apply(this, arguments); };
    const n0 = state.vouchers.length; await X99_ACT.appPost({ dataset:{ k:p.key } }); afVatReturn = o; saveVouchers = sv;
    const v = state.vouchers[state.vouchers.length - 1]; return { added:state.vouchers.length - n0, saved, dr:v.entries.find(e => e.dr > 0).dr, crIn:v.entries.find(e => e.cr > 0).ledgerId===afLid('input'), posted:!!x99().app[p.key].posted }; });
  ok(apPost.added===1 && apPost.saved >= 1 && apPost.dr===250 && apPost.crIn && apPost.posted, 'Apportionment journal: KSh 250 moved from input VAT to cost, and the voucher is saved');
  // bad-debt relief
  const bd = await page.evaluate(async () => {
    const sales = state.ledgers.find(l => l.group==='sales'), out = afLid('output'); state.ledgers.push({ id:'x99cust', name:'Old Debtor Ltd', group:'sundeb', opening:0, partyType:'customer' });
    state.vouchers.push({ id:'x99inv', type:'Sales', date:'2025-06-02', narration:'Old invoice', entries:[{ ledgerId:'x99cust', dr:116000, cr:0 }, { ledgerId:sales.id, dr:0, cr:100000 }, { ledgerId:out, dr:0, cr:16000 }], createdAt:'2025-06-02T09:00:00Z' });
    try{ rbDataVersion++; }catch(e){}
    const B = x99BadDebts(), b = B.find(x => x.v.id==='x99inv'); return b ? { vat:b.vat, age:b.age, deadline:b.deadline, late:b.late } : null; });
  ok(bd && bd.vat===16000 && bd.age > 365, `Kenya bad-debt relief: unpaid invoice of KSh 116,000 → VAT KSh 16,000 can be claimed back (${bd && bd.vat})`);
  ok(bd && bd.deadline==='2028-06-02' && !bd.late, 'Kenya: apply within 3 years of the invoice (Finance Act 2026)');
  await page.evaluate(() => { x99Ui.tsub = 'bd'; render(); });
  await page.click('[data-x99-act="bdForm"][data-id="x99inv"]'); await page.fill('#x99BdRef', 'BD-1'); await page.click('[data-x99-act="bdSave"][data-id="x99inv"]'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => x99().bdc.x99inv && x99().bdc.x99inv.vat===16000 && x99().bdc.x99inv.ref==='BD-1' && /Claimed/.test(document.getElementById('x99Tax').innerText)), 'Bad-debt claim recorded from the screen');
  // refunds
  await page.evaluate(() => { x99Ui.tsub = 'rfd'; render(); });
  await page.click('[data-x99-act="rfdNew"]'); await page.fill('#x99RfAmt', '45000'); await page.fill('#x99RfRef', 'RF-77'); await page.click('[data-x99-act="rfdSave"]'); await page.waitForTimeout(150);
  const rid = await page.evaluate(() => x99().refunds[0] && x99().refunds[0].id);
  await page.selectOption(`select[data-x99-act="rfdSt"][data-id="${rid}"]`, 'paid'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => { const r = x99().refunds[0]; return r.amount===45000 && r.status==='paid' && r.paidOn && r.ref==='RF-77'; }), 'Refund claim tracked from application to payment');
  // excise duty
  const kx = await page.evaluate(() => {
    const v = state.vouchers.filter(x => x.type==='Sales' && Array.isArray(x.items) && x.items.length && x.date >= '2026-01-01').sort((a, b) => b.date.localeCompare(a.date))[0]; if(!v) return null;
    const mk = v.date.slice(0, 7), it = v.items[0], K = x99().kex; K.items = {}; K.items[it.itemId] = { mode:'adv', rate:20 };
    const want = r2(state.vouchers.filter(x => x.type==='Sales' && x.date.slice(0, 7)===mk && Array.isArray(x.items)).reduce((s, x) => s + x.items.filter(i => i.itemId===it.itemId).reduce((a, i) => a + r2(i.qty * i.rate * (1 - (+i.disc || 0) / 100) * 0.2), 0), 0));
    const R = x99Kex(mk); K.items[it.itemId] = { mode:'spec', rate:12.5, unit:'litre' }; const S = x99Kex(mk), q = S.lines.reduce((s, x) => s + x.qty, 0);
    return { mk, duty:R.duty, want, due:R.due, spec:S.duty, specWant:r2(q * 12.5), n:R.lines.length };
  });
  ok(kx && kx.n > 0 && Math.abs(kx.duty - kx.want) < 0.05, `Kenya excise: ad valorem 20% of the sales value (${kx && kx.duty})`);
  ok(kx && Math.abs(kx.spec - kx.specWant) < 0.05, 'Kenya excise: specific rate per unit (KSh 12.50 a litre)');
  ok(kx && kx.due===(() => { const [y, m] = kx.mk.split('-').map(Number); const n = m===12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`; return n + '-20'; })(), `Kenya excise return due on the 20th of the next month (${kx && kx.due})`);
  await page.evaluate(mk => { afUi.vt = 'kex'; x99Ui.month = mk; render(); }, kx.mk);
  ok(/Excise duty — monthly return/.test(await panelText('#x99Kex')), 'Excise screen shows');
  await page.click(`[data-x99-act="kexPost"][data-m="${kx.mk}"]`); await page.waitForTimeout(150);
  await page.click(`[data-x99-act="kexForm"][data-m="${kx.mk}"]`); await page.fill('#x99KxRef', 'EXC-1'); await page.click(`[data-x99-act="kexSave"][data-m="${kx.mk}"]`); await page.waitForTimeout(150);
  ok(await page.evaluate(mk => { const F = x99().kex.filed[mk], P = x99().kex.posted[mk], pay = state.ledgers.find(l => l.name==='Excise Duty Payable — KRA'); return F && F.ref==='EXC-1' && P && pay && Math.abs(-ledgerBalance(pay.id) - x99Kex(mk).duty) < 0.05; }, kx.mk), 'Excise journal posted to “Excise Duty Payable — KRA” and the return marked filed');
  // payroll: attendance and templates
  await page.evaluate(() => { goToTab('payroll'); payrollSubTab = 'statutory'; x99Ui.psub = 'att'; x99Ui.month = '2026-11'; render(); });
  ok(await page.evaluate(() => !!document.getElementById('x99Pay') && /Employment Act 2007/.test(document.getElementById('x99Pay').innerText)), 'Kenya payroll: attendance import with the Employment Act overtime rule');
  const csv = await page.evaluate(() => { const E = state.employees.filter(e => e.active!==false).slice(0, 2); return 'Employee code,Name,Month,Working days,Days present,Unpaid days,OT hours\n' + E.map((e, k) => `${e.code || ''},${e.name},2026-11,26,${24 - k},${2 + k},${5 * (k + 1)}`).join('\n'); });
  await page.setInputFiles('#x99AttFile', { name:'att.csv', mimeType:'text/csv', buffer:Buffer.from(csv) }); await page.waitForTimeout(300);
  await page.click('[data-x99-act="attUse"][data-m="2026-11"]'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => { const E = state.employees.filter(e => e.active!==false).slice(0, 2), A = x99().att['2026-11']; return A && A[E[0].id].lop===2 && A[E[1].id].ot===10 && payrollLopDays[E[0].id]===2 && payrollLopDays[E[1].id]===3 && payrollSubTab==='run' && payrollMonth==='2026-11'; }), 'Attendance file read; unpaid days filled into Run Payroll for that month');
  const tp = await page.evaluate(() => { const T = x99Tpls()[0], C = x99TplCalc(T, 100000); return { n:x99Tpls().length, C }; });
  ok(tp.n >= 1 && tp.C.basic===70000 && tp.C.housing===15000 && tp.C.transport===10000 && tp.C.other===5000, 'Kenya salary template: 70 / 15 / 10 / 5 split');
  await page.evaluate(() => { payrollSubTab = 'statutory'; x99Ui.psub = 'tpl'; render(); });
  const eid = await page.evaluate(() => state.employees.find(e => e.active!==false).id);
  await page.selectOption('#x99TplEmp', eid); await page.fill('#x99TplAmt', '120000'); await page.click('[data-x99-act="tplApply"]'); await page.waitForTimeout(150);
  ok(await page.evaluate(id => { const s = state.employees.find(e => e.id===id).salary; return s.basic===84000 && s.hra===18000 && s.allowances===18000; }, eid), 'Template applied to an employee (basic 84,000, house 18,000, allowances 18,000)');
  const keG = await page.evaluate(() => { const A = x99().act; A.kd = 0; const z = x99Eos().dbo; A.kd = 15; const g = x99Eos(); A.kd = 0; return { z, dbo:g.dbo, now:g.now }; });
  ok(keG.z===0 && keG.dbo > 0 && keG.now > 0, 'Kenya: no statutory gratuity; contractual 15 days a year gives a liability');
  // company: resolutions and change filings
  await page.evaluate(() => { goToTab('afcorp'); afUi.cc = 'x99'; x99Ui.csub = 'res'; render(); });
  ok(await page.evaluate(() => afCorpTabs().some(t => t[0]==='x99') && /Companies Act 2015/.test(document.getElementById('x99ResText').value) && document.getElementById('x99ResText').value.includes(currentCompany.name.toUpperCase())), 'Kenya resolutions under the Companies Act 2015 with the company name');
  await page.selectOption('#x99ResPick', 'director'); await page.waitForTimeout(100);
  ok(/BRS within 14 days/.test(await page.evaluate(() => document.getElementById('x99ResText').value)), 'Kenya director resolution: file on BRS within 14 days');
  const n0 = await page.evaluate(() => afCorp().log.length); await page.click('[data-x99-act="resLog"]'); await page.waitForTimeout(150);
  ok(await page.evaluate(n0 => afCorp().log.length===n0 + 1 && /Appoint a director/.test(afCorp().log[afCorp().log.length - 1].detail), n0), 'Resolution saved to the minutes log');
  await page.evaluate(() => { x99Ui.csub = 'ev'; render(); });
  ok(/Change filings/.test(await panelText('#x99Co')) && await page.evaluate(() => !!document.querySelector('#x99Co [data-af-cc="changes"]')), 'Kenya: event filings point to the existing Change filings tab');
  // India text check for the new Kenya screens
  const keTxt = await page.evaluate(async () => { const out = []; goToTab('aftax'); afUi.vt = 'x99'; for(const s of ['corr','app','bd','rfd']){ x99Ui.tsub = s; render(); out.push(document.getElementById('x99Tax').innerText); } afUi.vt = 'kex'; render(); out.push(document.getElementById('x99Kex').innerText); goToTab('payroll'); payrollSubTab = 'statutory'; for(const s of ['att','tpl','eos']){ x99Ui.psub = s; render(); out.push(document.getElementById('x99Pay').innerText); } return out.join('\n'); });
  ok(!/₹|\bGST\b|India|PAN\b|Lakh/i.test(keTxt), 'No India text on the new Kenya screens');

  /* ================= GHANA ================= */
  await go('co_ghdemo');
  ok(await page.evaluate(() => { const t = afTaxTabs().map(x => x[0]); return x99Cc()==='GH' && t.includes('x99') && !t.includes('kex'); }), 'Ghana: corrections tab added (no Kenya excise tab)');
  const gc = await page.evaluate(() => { const c = x99Corrections().find(x => x.diff===0); const f = afTax().filed[c.p.key]; f.amount = r2(f.amount + 1200); delete f.own; const d = x99Corrections().find(x => x.p.key===c.p.key); return { diff:d.diff, how:d.how, interest:d.interest }; });
  ok(gc.diff===-1200 && /GRA Taxpayers’ Portal/.test(gc.how) && gc.interest===0, 'Ghana: overpaid return → amended return on the GRA Taxpayers’ Portal');
  const ot = await page.evaluate(() => ({ j:x99GhOt(1200, 800, 14400), s:x99GhOt(3000, 800, 36000), e:x99GhOt(1500, 600, 18000) }));
  ok(ot.j.junior && ot.j.cap===600 && ot.j.at5===600 && ot.j.at10===200 && ot.j.tax===50, `Ghana overtime: GH¢600 at 5% + GH¢200 at 10% = GH¢50 (${ot.j.tax})`);
  ok(!ot.s.junior && ot.s.tax===0 && /PAYE/.test(ot.s.note) && ot.e.junior && ot.e.tax===30, 'Ghana overtime: above GH¢18,000 a year taxed with salary; exactly GH¢18,000 is still junior staff');
  await page.evaluate(() => { goToTab('payroll'); payrollSubTab = 'statutory'; x99Ui.psub = 'ot'; render(); });
  ok(/Overtime tax \(final\)/.test(await panelText('#x99Pay')), 'Ghana overtime tax tab shows');
  const ghTpl = await page.evaluate(() => x99TplCalc(x99Tpls()[0], 10000));
  ok(ghTpl.warn.some(w => /SSNIT is on basic salary: employee 5.5%/.test(w)), 'Ghana template: SSNIT worked out on basic');
  await page.evaluate(() => { goToTab('afcorp'); afUi.cc = 'x99'; x99Ui.csub = 'ev'; render(); });
  await page.selectOption('#x99EvT', 'dir'); await page.fill('#x99EvD', '2026-11-20'); await page.fill('#x99EvX', 'Ama Mensah appointed'); await page.click('[data-x99-act="evAdd"]'); await page.waitForTimeout(150);
  const ge = await page.evaluate(() => { const ev = x99().ev[0], o = afCorpObligations().find(x => x.id==='x99ev-' + ev.id); return { due:x99EvDue(ev), o:o && { due:o.due, status:o.status, title:o.title } }; });
  ok(ge.due==='2026-12-18' && ge.o && ge.o.due==='2026-12-18' && /Ama Mensah/.test(ge.o.title), 'Ghana: director change due at ORC within 28 days, shown in the compliance calendar');
  await page.click(`[data-x99-act="evFiled"]`); await page.fill('#x99EvRef', 'ORC-55'); await page.click('[data-x99-act="evSave"]'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => x99().ev[0].filedOn && x99().ev[0].ref==='ORC-55' && !afCorpObligations().some(x => /^x99ev-/.test(x.id))), 'Marked filed — leaves the calendar');
  ok(await page.evaluate(() => { x99Ui.csub = 'res'; x99Ui.resTpl = 'dividend'; x99Ui.resText = ''; render(); return /Act 992/.test(document.getElementById('x99ResText').value) && /8% withholding tax/.test(document.getElementById('x99ResText').value); }), 'Ghana dividend resolution: Act 992 and 8% withholding tax');

  /* ================= SAUDI ARABIA ================= */
  await go('co_sademo');
  const sc = await page.evaluate(() => {
    const C = x99Corrections(), c = C.find(x => x.diff===0 && x.next), f = afTax().filed[c.p.key], base = f.amount; delete f.own;
    f.amount = r2(base - 3000); const small = x99Corrections().find(x => x.p.key===c.p.key);
    f.amount = r2(base - 7000); const big = x99Corrections().find(x => x.p.key===c.p.key);
    f.amount = r2(base - 3000);
    return { key:c.p.key, next:c.next.key, small:{ diff:small.diff, lvl:small.lvl, how:small.how }, big:{ diff:big.diff, lvl:big.lvl, how:big.how }, nextNet:afVatReturn(c.next).net };
  });
  ok(sc.small.diff===3000 && sc.small.lvl==='warn' && /box 14/.test(sc.small.how), 'Saudi: SAR 3,000 error → correct in box 14 of the next return');
  ok(sc.big.diff===7000 && sc.big.lvl==='bad' && /20 days/.test(sc.big.how), 'Saudi: SAR 7,000 error → notify ZATCA within 20 days and correct the earlier return');
  await page.evaluate(() => { goToTab('aftax'); afUi.vt = 'x99'; x99Ui.tsub = 'corr'; render(); });
  await page.click(`[data-x99-act="corrNext"][data-k="${sc.key}"]`); await page.waitForTimeout(150);
  const sc2 = await page.evaluate(({ key, next }) => { const p = afVatPeriods(14).find(x => x.key===next); return { box14:afTax().saCorr[next], net:afVatReturn(p).net, d:x99Corrections().find(x => x.p.key===key).diff }; }, sc);
  ok(sc2.box14===3000 && Math.abs(sc2.net - sc.nextNet - 3000) < 0.01 && sc2.d===0, 'Saudi: SAR 3,000 put into box 14 of the next return; the earlier period is cleared');
  const sap = await page.evaluate(() => { const o = afVatReturn, p = afVatPeriods(12)[1]; afVatReturn = () => ({ box:{ b1:{ v:600 }, b2:{ v:0 }, b3:{ v:100 }, b4:{ v:100 }, b5:{ v:200 } }, input:500, net:0, cbf:0, rows:[] }); const A = x99Apport(p); afVatReturn = o; return A; });
  ok(sap.taxable===800 && sap.exempt===200 && sap.recover===400 && sap.block===100, 'Saudi apportionment (Art. 51): boxes 1–4 taxable, box 5 exempt → 80% of SAR 500 recoverable');
  const seos = await page.evaluate(() => { const A = x99().act, keep = { ...A }; A.resign = 0; const a = x99Eos().dbo; A.resign = 100; const b = x99Eos().dbo; Object.assign(A, keep); const g = x99Eos(); return { a, b, g:{ dbo:g.dbo, now:g.now, n:g.rows.length, delta:g.delta, book:g.book } }; });
  ok(seos.g.n > 0 && seos.g.dbo > 0 && seos.b < seos.a, `Saudi end-of-service (PUC): more resignations lower the obligation (${Math.round(seos.b)} < ${Math.round(seos.a)})`);
  await page.evaluate(() => { goToTab('payroll'); payrollSubTab = 'statutory'; x99Ui.psub = 'eos'; render(); });
  await page.click('[data-x99-act="eosPost"]'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => { const G = x99Eos(); return Math.abs(G.delta) < 1 && Math.abs(G.book - G.dbo) < 1; }), 'Saudi: provision brought to the actuarial figure by one journal');
  ok(await page.evaluate(() => x99TplCalc(x99Tpls()[0], 20000).warn.some(w => /GOSI is on basic \+ housing/.test(w))), 'Saudi template: GOSI base shown (basic + housing)');
  await page.evaluate(() => { goToTab('afcorp'); afUi.cc = 'x99'; x99Ui.csub = 'ev'; x99Ui.form = null; render(); });
  await page.selectOption('#x99EvT', 'addr'); await page.fill('#x99EvD', '2026-12-10'); await page.click('[data-x99-act="evAdd"]'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => { const ev = x99().ev.find(x => x.type==='addr'); return ev && x99EvDue(ev)==='2026-12-25' && afCorpObligations().some(o => o.id==='x99ev-' + ev.id && o.status==='soon'); }), 'Saudi: address change on the commercial register within 15 days, in the calendar');
  ok(await page.evaluate(() => { x99Ui.csub = 'res'; x99Ui.resTpl = 'director'; x99Ui.resText = ''; render(); const t = document.getElementById('x99ResText').value; return /Companies Law 2022/.test(t) && /Manager/.test(t) && /15 days/.test(t); }), 'Saudi manager resolution: Companies Law 2022, register updated within 15 days');

  ok(await page.evaluate(() => rbI18nOne('Corrections, refunds & relief', 'ar')==='التصحيحات والاستردادات والإعفاءات' && rbI18nOne('Draft resolutions & deadlines', 'ar')==='مسودات القرارات والمواعيد النهائية'), 'Arabic wording for the new Saudi and UAE screens (when the company language is Arabic)');

  /* ================= UAE ================= */
  await go('co_demo');
  ok(await page.evaluate(() => x99Cc()==='AE' && UAE_CORP_TABS.some(t => t[0]==='x99') && !afTaxTabs().some(t => t[0]==='x99')), 'UAE: Resolutions & event filings tab in Company Compliance (VAT tools already in the UAE VAT module)');
  const ue = await page.evaluate(() => {
    const A = x99().act, keep = { ...A }; Object.assign(A, { disc:0, esc:0, attr:0, retire:60, yrsLeft:10 });
    const G = x99Eos(), r = G.rows.find(x => x.dbo > 0 && !x.e.dob) || G.rows.find(x => x.dbo > 0), s0 = r.years, srv = x99Days(r.e.joinDate, x99Today()) / 365.25 + r.left - 0.5, sal = r.wage;
    const ent = 21 * Math.min(srv, 5) + 30 * Math.max(0, srv - 5), ben = Math.min(sal / 30 * ent, sal * 24), want = ben * (x99Days(r.e.joinDate, x99Today()) / 365.25) / srv;
    Object.assign(A, keep); const nat = (state.employees || []).filter(e => typeof uaeEmpNational==='function' && uaeEmpNational(e)).length; const G2 = x99Eos();
    return { got:r.dbo, want:r2(want), nat, natZero:G2.rows.filter(x => x.why).every(x => x.dbo===0), dbo:G2.dbo, book:G2.book };
  });
  ok(Math.abs(ue.got - ue.want) < 1, `UAE gratuity (PUC, no discounting or leavers): 21 / 30 days of basic, capped at 2 years, earned so far (${ue.got} vs ${ue.want})`);
  ok(ue.natZero && ue.dbo > 0, 'UAE nationals excluded (GPSSA); liability worked out for the others');
  await page.evaluate(() => { goToTab('payroll'); payrollSubTab = 'statutory'; x99Ui.psub = 'eos'; render(); });
  ok(/projected unit credit method \(IAS 19\)/.test(await panelText('#x99Pay')) && /Discount rate 1% lower/.test(await panelText('#x99Pay')), 'UAE end-of-service screen with sensitivity to the discount rate');
  ok(await page.evaluate(() => x99TplCalc({ basic:40, housing:40, transport:10, other:10 }, 10000).warn.some(w => /Basic below half/.test(w))), 'UAE template warns when basic is below half of pay');
  await page.evaluate(() => { goToTab('uaecorp'); uaeUi.cc = 'x99'; x99Ui.csub = 'ev'; x99Ui.form = null; render(); });
  await page.selectOption('#x99EvT', 'ubo'); await page.fill('#x99EvD', '2026-12-01'); await page.click('[data-x99-act="evAdd"]'); await page.waitForTimeout(150);
  await page.selectOption('#x99EvT', 'mgr'); await page.fill('#x99EvD', '2026-12-01'); await page.click('[data-x99-act="evAdd"]'); await page.waitForTimeout(150);
  const uo = await page.evaluate(() => { const L = uaeCorpObligations().filter(o => /^x99ev-/.test(o.id)); return L.map(o => [o.due, o.freq].join('|')); });
  ok(uo.includes('2026-12-16|Within 15 days of the change') && uo.some(x => /As soon as possible/.test(x)), 'UAE: UBO change within 15 days; manager change shown with a suggested 30 days — both in the calendar');
  await page.evaluate(() => { x99Ui.csub = 'res'; x99Ui.resTpl = 'accounts'; x99Ui.resText = ''; render(); });
  const u0 = await page.evaluate(() => uaeCorp().log.length); await page.click('[data-x99-act="resLog"]'); await page.waitForTimeout(150);
  ok(await page.evaluate(u0 => uaeCorp().log.length===u0 + 1 && /Decree-Law No. 32 of 2021/.test(document.getElementById('x99ResText').value), u0), 'UAE resolution (Decree-Law 32 of 2021) saved to the UAE minutes log');
  // phone width
  await page.setViewportSize({ width:390, height:844 }); await page.evaluate(() => { goToTab('payroll'); payrollSubTab = 'statutory'; x99Ui.psub = 'eos'; render(); }); await page.waitForTimeout(150);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= 392), 'Phone width: no sideways scroll on the payroll tools');
  await page.setViewportSize({ width:1440, height:900 });

  /* ================= INDIA unaffected; h98 journals now saved ================= */
  await go('co_skdemo');
  ok(await page.evaluate(() => { goToTab('payroll'); payrollSubTab = 'statutory'; render(); return !x99On() && !document.getElementById('x99Pay') && !!document.getElementById('i98Pay'); }), 'India: no h99 panels; India payroll tools unchanged');
  ok(await page.evaluate(async () => { let n = 0; const sv = saveVouchers; saveVouchers = async function(){ n++; return sv.apply(this, arguments); }; const exp = aiEnsureLedger({ name:'Test Expense h99', group:'iexp' }), cash = state.ledgers.find(l => bucketOf(l)==='cash' || bucketOf(l)==='bank'); const v = await i98PostJournal('2026-12-01', 'h99 save check', [{ ledgerId:exp.id, dr:10 }, { ledgerId:cash.id, cr:10 }]); saveVouchers = sv; state.vouchers = state.vouchers.filter(x => x.id!==v.id); return n===1; }), 'h98 fix: India journals (Rule 42, bonus, gratuity) are now saved');

  const errs = clean(errors);
  ok(!errs.length, 'No page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log(`h99 country gaps: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})();
