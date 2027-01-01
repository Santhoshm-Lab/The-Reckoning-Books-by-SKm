// India compliance, December 2026 — each change switches on by its date:
//  e-invoice format 1.2 and reverse-charge self-invoices RCMDOM / RCMIMP (1 Jan 2027, optional from 15 Dec 2026),
//  14-digit e-way bill numbers (1 Jan 2027), PF wage ceiling ₹25,000 (17 Sep 2026, September split by days),
//  MCA extensions for FY 2025-26 (AOC-4 31 Jan 2027 by circular 07/2026, before 31 Dec 2026, MGT-7 31 Jan 2027, DPT-3 31 Jul 2026),
//  compensation cess ended (1 Feb 2026), and the new GST law-panel entries.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true }; await ensureSkDemoCompany(); await loadCompanies();
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_skdemo')))); tourStep = -1; modal = null;
    Object.assign(currentCompany, { state:'Maharashtra', pincode:'400001', city:'Mumbai', address:'1 Marine Drive' });
    window.__gstToday = '2026-12-21'; window.__rocToday = '2026-12-21';
  });

  // ---- PF wage ceiling ----
  const pf = await page.evaluate(() => {
    const c = ['2026-09-16', '2026-09-17', '2026-08', '2026-09', '2026-10', '2027-01-05'].map(inPfWageCeiling);
    const e = { id:uid('e'), name:'PF Test', salary:{ basic:30000, hra:10000, allowances:0, bonus:0, pf:3600 }, active:true };
    state.employees.push(e);
    state.salaryVouchers.push({ id:uid('s'), employeeId:e.id, month:'2026-08', basic:30000, hra:10000, allowances:0, bonus:0, pf:1800, employerPF:1800 });
    state.salaryVouchers.push({ id:uid('s'), employeeId:e.id, month:'2026-09', basic:30000, hra:10000, allowances:0, bonus:0, pf:2360, employerPF:2360 });
    state.salaryVouchers.push({ id:uid('s'), employeeId:e.id, month:'2026-10', basic:30000, hra:10000, allowances:0, bonus:0, pf:3000, employerPF:3000 });
    const ecr = m => pfEcrRowsForMonth(m).find(r => r.employeeId===e.id);
    return { c, aug:ecr('2026-08'), sep:ecr('2026-09'), oct:ecr('2026-10'), calc:inPayCalc(e.salary, { pf:'cap', month:'2026-12' }).pf, calcOld:inPayCalc(e.salary, { pf:'cap', month:'2026-08' }).pf,
      ctc:i98CtcCalc({ basicPct:50, pf:'capped' }, 720000), lc:labourCodeWage(e).pfDue };
  });
  ok(JSON.stringify(pf.c)===JSON.stringify([15000, 25000, 15000, 19667, 25000, 25000]), `PF ceiling by date: ₹15,000 to 16 Sep 2026, ₹25,000 from 17 Sep, September split by days (${pf.c})`);
  ok(pf.aug.epfWages===15000 && pf.aug.epsWages===15000 && pf.aug.edliWages===15000, `ECR August 2026: EPF / EPS / EDLI wages ₹15,000 (${pf.aug.epfWages})`);
  ok(pf.sep.epfWages===19667, `ECR September 2026: wages split by days → ₹19,667 (${pf.sep.epfWages})`);
  ok(pf.oct.epfWages===25000 && pf.oct.epsContriRemitted===Math.round(25000 * 0.0833), `ECR October 2026: ₹25,000 and EPS 8.33% on it (${pf.oct.epfWages} / ${pf.oct.epsContriRemitted})`);
  ok(pf.calc===3000 && pf.calcOld===1800, `Salary calculator: PF 12% of ₹25,000 now, of ₹15,000 for a pre-ceiling month (${pf.calc} / ${pf.calcOld})`);
  ok(pf.lc===3000, `Labour Codes check: PF due on ₹25,000 (${pf.lc})`);
  ok(pf.ctc && pf.ctc.erPF===3000 || (pf.ctc && Math.abs((pf.ctc.erPF || 0) - 3000) < 1), `CTC planner: employer PF on basic ₹30,000 capped at ₹25,000 (${pf.ctc && pf.ctc.erPF})`);

  // ---- ROC: MCA extensions for FY 2025-26 ----
  const roc = await page.evaluate(() => {
    const co = { ...currentCompany, constitution:'private', incorporationDate:'2018-06-01' };
    const sec = rocData(); sec.settings = { ...(sec.settings || {}), entity:'private', deposits:'yes', trackFromFY:2025 };
    const L = rocObligations({ co, sec, today:'2026-12-21', books:false });
    const f = k => { const o = L.find(x => x.key===k); return o && { due:o.due, statDue:o.statDue, status:o.status, ext:o.ext, fee:rocLateFee(o, '2026-12-21').amt, form:o.form }; };
    return { aoc:f('AOC-4|2025-26'), mgt:f('MGT-7|2025-26'), dpt:f('DPT-3|2025-26'), aoc26:f('AOC-4|2026-27'), any:L.length };
  });
  ok(roc.aoc && roc.aoc.due==='2027-01-31' && roc.aoc.statDue==='2026-10-29' && roc.aoc.status!=='overdue' && roc.aoc.fee===0 && /07\/2026/.test(roc.aoc.ext), `AOC-4 FY 2025-26 extended to 31 Jan 2027, not overdue, no late fee (${JSON.stringify(roc.aoc)})`);
  ok(roc.mgt && roc.mgt.due==='2027-01-31' && roc.mgt.status!=='overdue' && roc.mgt.fee===0, `${roc.mgt && roc.mgt.form} FY 2025-26 extended to 31 Jan 2027 (${JSON.stringify(roc.mgt)})`);
  ok(roc.dpt && roc.dpt.due==='2026-07-31' && roc.dpt.statDue==='2026-06-30', `DPT-3 FY 2025-26 extended to 31 Jul 2026 (${JSON.stringify(roc.dpt)})`);
  ok(!roc.aoc26 || !roc.aoc26.ext, 'FY 2026-27 dates are not extended');

  // ---- e-way bill numbers ----
  const ewb = await page.evaluate(() => [i98EwbNoOk('123456789012', '2026-12-20T10:00'), i98EwbNoOk('12345678901234', '2026-12-31T10:00'), i98EwbNoOk('12345678901234', '2027-01-02T09:00'), i98EwbNoOk('1234567890123', '2027-01-02T09:00'), i98EwbNoOk('123456789012', '2027-01-02T09:00')]);
  ok(JSON.stringify(ewb)==='[true,false,true,false,true]', `E-way bill numbers: 12 digits always, 14 digits from 1 Jan 2027, nothing else (${ewb})`);

  // ---- compensation cess ----
  const cess = await page.evaluate(() => {
    const gst = pre => { const A = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'; for(const c of A){ if(isValidGSTIN(pre + c)) return pre + c; } return ''; };
    const sales = state.ledgers.find(l => bucketOf(l)==='sales' || l.group==='sales');
    const cust = { id:uid('l'), name:'Cess Buyer Pvt Ltd', group:'sundeb', partyType:'customer', opening:0, gstin:gst('27AABCC1234C1Z'), state:'Maharashtra' }; state.ledgers.push(cust);
    const m = { id:uid('i'), name:'Pan masala (test)', hsn:'21069020', unit:'NOS', gstRate:40, cessRate:12 }; state.items.push(m);
    const v = { id:uid('v'), type:'Sales', date:'2026-03-02', narration:'cess test', entries:[{ ledgerId:cust.id, dr:14000, cr:0 }, { ledgerId:sales.id, dr:0, cr:10000 }, { ledgerId:'l_ocgst', dr:0, cr:2000 }, { ledgerId:'l_osgst', dr:0, cr:2000 }], items:[{ itemId:m.id, name:m.name, qty:1, rate:10000 }] };
    state.vouchers.push(v);
    const c = gstccChecks(), p = eInvoicePayloadForVoucher(v.id), ch = i98EinvCheck(p, v);
    const html = gstccChecksPanel ? gstccChecksPanel() : '';
    return { items:c.itemsCess.map(i => i.name), sales:c.cessSales.map(x => x.id).includes(v.id), fix:ch.some(x => x.level==='fix' && /Compensation cess ended/.test(x.m)), html:/Compensation cess charged after 1 Feb 2026/.test(html) };
  }).catch(e => ({ err:e.message }));
  ok(cess.items && cess.items.includes('Pan masala (test)') && cess.sales, `Items with a cess rate and sales after 1 Feb 2026 are listed (${JSON.stringify(cess)})`);
  ok(cess.fix, 'e-Invoice check: cess on a document after 1 Feb 2026 must be fixed');

  // ---- GST law panel ----
  const law = await page.evaluate(() => { const h = gstccLawPanel(); const st = t => { const i = h.indexOf(t); return i < 0 ? '' : (h.slice(i, i + 400).match(/(In force|Coming|Proposed)/) || [''])[0]; }; return { cess:st('Compensation cess ends'), canc:st('Cancellation of registration processed automatically'), council:st('57th GST Council'), ewb:st('E-way bill numbers become 14 digits'), rcm:st('e-Invoice for reverse-charge purchases'), rfd:st('New refund form RFD-01') }; });
  ok(law.cess==='In force' && law.canc==='In force' && law.council==='In force', `Law panel: cess end, automatic cancellation, 57th Council in force (${JSON.stringify(law)})`);
  ok(law.ewb==='Coming' && law.rcm==='Coming' && law.rfd==='In force', 'Law panel: 14-digit e-way bills and RCM e-invoicing coming; RFD-01 now in force');

  // ---- e-invoice schema version + reverse-charge self-invoices ----
  const rcm = await page.evaluate(() => {
    const gst = pre => { const A = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'; for(const c of A){ if(isValidGSTIN(pre + c)) return pre + c; } return ''; };
    currentCompany.gstin = currentCompany.gstin && isValidGSTIN(currentCompany.gstin) ? currentCompany.gstin : gst('27AABCD1234D1Z');
    const exp = state.ledgers.find(l => l.group==='indexp' || l.group==='dirExp' || /expense/i.test(l.group || '')) || state.ledgers.find(l => l.group!=='sundeb' && l.group!=='suncred');
    const sup = (name, extra) => { const l = { id:uid('l'), name, group:'suncred', partyType:'supplier', opening:0, ...extra }; state.ledgers.push(l); return l; };
    const unreg = sup('Ravi Transport (unregistered)', { state:'Karnataka', pincode:'560001', city:'Bengaluru', address:'12 MG Road' });
    const over = sup('Cloud Tools Inc', { gstCategory:'overseas', country:'United States', city:'Austin', address:'1 Main St' });
    const reg = sup('Legal Advisers LLP', { gstin:gst('27AABFL1234L1Z'), state:'Maharashtra' });
    const P = (date, party, amt, tax) => {
      const entries = [{ ledgerId:exp.id, dr:amt, cr:0 }, { ledgerId:party.id, dr:0, cr:amt }];
      if(tax.i){ entries.push({ ledgerId:'l_iigst', dr:tax.i, cr:0 }); entries.push({ ledgerId:'l_oigst', dr:0, cr:tax.i }); }
      if(tax.c){ entries.push({ ledgerId:'l_icgst', dr:tax.c, cr:0 }, { ledgerId:'l_isgst', dr:tax.c, cr:0 }); entries.push({ ledgerId:'l_ocgst', dr:0, cr:tax.c }, { ledgerId:'l_osgst', dr:0, cr:tax.c }); }
      const v = { id:uid('v'), type:'Purchase', date, narration:'RCM test', entries, createdAt:new Date().toISOString() }; state.vouchers.push(v); return v.id;
    };
    const ids = { dom:P('2027-01-05', unreg, 10000, { i:1800 }), imp:P('2027-01-06', over, 50000, { i:9000 }), reg:P('2027-01-07', reg, 20000, { c:1800 }), early:P('2026-12-10', unreg, 5000, { i:900 }), vol:P('2026-12-18', unreg, 4000, { i:720 }) };
    const lm = new Map(state.ledgers.map(l => [l.id, l])), kinds = Object.fromEntries(Object.entries(ids).map(([k, id]) => [k, i98RcmSelfKind(state.vouchers.find(v => v.id===id), lm)]));
    i98().party[unreg.id] = { pin:'560001', loc:'Bengaluru', addr:'12 MG Road' };
    i98().rcmSi[ids.dom] = { sac:'996511' }; i98().rcmSi[ids.imp] = { sac:'998314' };
    const noSac = i98RcmCheck(i98RcmPayload(state.vouchers.find(v => v.id===ids.vol)), null).some(c => c.level==='fix' && /SAC/.test(c.m));
    const jan = i98RcmList(gstPeriodFromKey('2027-01')), dec = i98RcmList(gstPeriodFromKey('2026-12'));
    window.__i98Today = '2027-01-10';
    const janNow = i98RcmList(gstPeriodFromKey('2027-01'));
    const pick = x => x && { no:x.p.DocDtls.No, t:x.p.TranDtls.SupTyp, ver:x.p.Version, rr:x.p.TranDtls.RegRev, sg:x.p.SellerDtls.Gstin, ss:x.p.SellerDtls.Stcd, sp:x.p.SellerDtls.Pin, bg:x.p.BuyerDtls.Gstin, pos:x.p.BuyerDtls.Pos, ig:x.p.ValDtls.IgstVal, cg:x.p.ValDtls.CgstVal, ass:x.p.ValDtls.AssVal, tot:x.p.ValDtls.TotInvVal, fix:x.ch.filter(c => c.level==='fix').map(c => c.m) };
    const sale = state.vouchers.find(v => v.type==='Sales' && eInvoicePayloadForVoucher(v.id));
    window.__i98Today = '2026-12-20'; const v11 = sale ? eInvoicePayloadForVoucher(sale.id).Version : '';
    window.__i98Today = '2027-01-02'; const v12 = sale ? eInvoicePayloadForVoucher(sale.id).Version : '';
    const view = i98EinvView(gstPeriodFromKey('2027-01'));
    const r3b = gstReturnData(gstPeriodFromKey('2027-01')).rcmRows.length;
    window.__i98Today = '';
    return { kinds, jan:janNow.map(pick), janIds:janNow.map(x => x.v.id), decIds:dec.map(x => x.v.id), decCh:dec.map(x => x.ch.map(c => c.level + ':' + c.m)), ids, v11, v12, noSac, view:/Reverse-charge self-invoices \(RCMDOM \/ RCMIMP\)/.test(view) && /RCMIMP · import of services/.test(view), r3b, gstin:currentCompany.gstin };
  });
  ok(rcm.kinds.dom==='RCMDOM' && rcm.kinds.imp==='RCMIMP' && rcm.kinds.reg==='', `Reverse-charge purchase: unregistered → RCMDOM, overseas → RCMIMP, registered supplier → none (${JSON.stringify(rcm.kinds)})`);
  ok(rcm.janIds.length===2 && !rcm.janIds.includes(rcm.ids.reg), `January list has the two self-invoices only (${rcm.janIds.length})`);
  const [d, im] = rcm.jan;
  ok(d && d.t==='RCMDOM' && d.ver==='1.2' && d.rr==='Y' && d.sg==='URP' && d.ss==='29' && d.sp===560001 && d.bg===rcm.gstin && d.pos==='27' && d.ig===1800 && d.ass===10000 && d.tot===11800, `RCMDOM self-invoice: v1.2, supplier URP in Karnataka, you as recipient, IGST ₹1,800 (${JSON.stringify(d)})`);
  ok(d && /^RCM\/26-27\/\d{4}$/.test(d.no) && !d.fix.length, `RCMDOM: self-invoice number ${d && d.no}, passes the checks (${d && d.fix})`);
  ok(im && im.t==='RCMIMP' && im.sg==='URP' && im.ss==='96' && im.sp===999999 && im.ig===9000 && !im.cg && !im.fix.length, `RCMIMP self-invoice: overseas supplier (96), IGST ₹9,000, passes the checks (${JSON.stringify(im)})`);
  ok(rcm.decIds.includes(rcm.ids.vol) && !rcm.decIds.includes(rcm.ids.early) && rcm.decCh[rcm.decIds.indexOf(rcm.ids.vol)].some(c => /^warn:Optional/.test(c)), 'December: purchase on 18 Dec 2026 listed as optional; 10 Dec 2026 not listed');
  ok(rcm.v11==='1.1' && rcm.v12==='1.2', `Sales e-invoice format: 1.1 before 1 Jan 2027, 1.2 from it (${rcm.v11} → ${rcm.v12})`);
  ok(rcm.noSac, 'Self-invoice without a SAC must be fixed (SAC can be typed in the row)');
  ok(rcm.view, 'e-Invoice tab shows the reverse-charge self-invoice section');
  ok(rcm.r3b >= 3, `GSTR-3B 3.1(d) still lists the reverse-charge purchases (${rcm.r3b})`);

  // ---- screens render without errors ----
  const ui = await page.evaluate(async () => {
    i98Ui.gtab = 'einv'; view = 'gst'; render(); await new Promise(r => setTimeout(r, 150));
    const a = !!document.getElementById('i98RcmSi');
    const sd = rocData(); sd.settings = { ...(sd.settings || {}), entity:'private' }; currentCompany.incorporationDate = '2018-06-01'; rocObsCache.key = '';
    view = 'roc'; render(); await new Promise(r => setTimeout(r, 150));
    const b = /General Circular 05\/2026|MCA extensions announced/.test(document.body.innerText);
    view = 'gst'; render(); return { a, b };
  });
  ok(ui.a, 'GST → GST tools → e-Invoice renders the self-invoice section');
  ok(ui.b, 'ROC screen mentions the MCA extension');
  const errs = clean(errors);
  ok(!errs.length, 'No page errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`\nIndia compliance Dec 2026: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})();
