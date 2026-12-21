// h98 — India: GSTR-1 amendments, GSTR-1A, Table 14 and reverse charge, Rule 86B, DRC-01B / 01C, Rule 88B, Rule 42 / 43,
// GSTR-6 (ISD), refunds and LUT, Bill of Supply, Rule 55 challans, Section 34; e-invoice (CRN / DBN, line rates, fields,
// NIC checks, exemption); e-way bill (sub-types, register, validity, extension, cancellation, CEWB); Bonus Act, attendance,
// Labour Code registers, CTC templates, actuarial gratuity; MCA event forms, 3CEB / SFT, MBP-1 / DIR-8, registers,
// draft resolutions, Shops & Establishment.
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
    gstFilingPeriodKey = '2026-09'; });
  ok(await page.evaluate(() => (/^h9[8-9]/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD)) && typeof i98GstPanel==='function'), 'Build h98');
  // a registered customer in Karnataka on one September sale
  const base = await page.evaluate(() => {
    const per = gstPeriodFromKey('2026-09'), exact = x => { const t = gstVoucherTax(x), tot = voucherAmount(x), tx = tot - t.outTot; return t.outTot > 0 && Math.abs(t.out.i) < 0.01 && Math.abs(tx * 0.18 - t.outTot) <= 1; };
    const v = state.vouchers.find(x => x.type==='Sales' && x.date >= per.from && x.date <= per.to && exact(x)) || state.vouchers.find(x => x.type==='Sales' && x.date >= per.from && x.date <= per.to && gstVoucherTax(x).outTot > 0);
    (state.items || []).forEach(m => { if(/^\d{4}$/.test(m.hsn || '')) m.hsn = m.hsn + '10'; });
    const p = ledgerOf(v.entries.find(e => e.dr > 0).ledgerId); p.gstin = '27AAACX1234B1Z5'; p.state = 'Maharashtra';
    if(!exact(v)){ const tx = v.entries.filter(e => !['l_ocgst','l_osgst','l_oigst'].includes(e.ledgerId) && e.cr > 0).reduce((a, e) => a + e.cr, 0), h = r2(tx * 0.09); v.entries = v.entries.filter(e => !['l_oigst'].includes(e.ledgerId)).map(e => e.ledgerId==='l_ocgst' || e.ledgerId==='l_osgst' ? { ...e, cr:h } : e.dr > 0 ? { ...e, dr:r2(tx + 2 * h) } : e); if(!v.entries.some(e => e.ledgerId==='l_ocgst')) v.entries.push({ ledgerId:'l_ocgst', cr:h }, { ledgerId:'l_osgst', cr:h }); }
    i98().party[p.id] = { pin:'411001', loc:'Pune', addr:'12 MG Road' };
    return { vId:v.id, pId:p.id, date:v.date };
  });
  // ---------- amendments ----------
  const am = await page.evaluate(async ({ vId }) => {
    gstccData().returns['GSTR-1|2026-09'] = { status:'filed', filedOn:'2026-10-11', at:'2026-10-11T10:00:00Z' };
    const v = state.vouchers.find(x => x.id===vId); const before = voucherAuditSnapshot(v); logVoucherAudit('update', vId, before, before);
    const sug = i98AmendSuggestions().find(s => s.v.id===vId);
    const a = i98AmendFromDoc(sug.doc, sug.origKey, sug.before); a.period = '2026-09'; a.rev.ctin = '27AAACY9876C1Z2'; i98().amend.push(a);
    const d = gstReturnData(gstPeriodFromKey('2026-09')), j = gstr1PortalJson(d);
    return { sug:!!sug, sec:i98AmendSection(a), b2ba:j.b2ba && j.b2ba[0], lim:i98AmendLimit(v.date) };
  }, base);
  ok(am.sug && am.sec==='b2ba' && am.b2ba && am.b2ba.ctin==='27AAACY9876C1Z2' && am.b2ba.inv[0].oinum && am.b2ba.inv[0].itms.length, `Edited after GSTR-1 filing → suggested; amendment goes into GSTR-1 as Table 9A (b2ba) with the original number`);
  ok(am.lim==='2027-11-30', `Amendment time limit 30 Nov after the year end (${am.lim})`);
  // ---------- GSTR-1A ----------
  const g1a = await page.evaluate(() => { const R = i98G1aJson('2026-09'); return { n:R.n, open:R.G.open, b2b:(R.json.b2b || []).length + (R.json.b2cs || []).length, noHsn:!R.json.hsn }; });
  ok(g1a.n >= 1 && g1a.open && g1a.b2b >= 1 && g1a.noHsn, `GSTR-1A: documents edited after GSTR-1 picked automatically (${g1a.n}); file has no HSN / doc tables`);
  ok(await page.evaluate(() => { gstccData().returns['GSTR-3B|2026-09'] = { status:'filed', filedOn:'2026-10-20' }; const o = i98G1a('2026-09').open; delete gstccData().returns['GSTR-3B|2026-09']; return o===false; }), 'GSTR-1A closes once GSTR-3B is filed');
  // ---------- Table 14 and reverse charge ----------
  const eco = await page.evaluate(({ vId, pId }) => { const P = i98(); P.eco[pId] = { gstin:'27AAACA1111A1Z1', type:'tcs' }; P.rcm[vId] = true; const d = gstReturnData(gstPeriodFromKey('2026-09')), j = gstr1PortalJson(d); const num = d.docs.find(x => x.id===vId).num; const inv = (j.b2b || []).flatMap(g => g.inv).find(i => i.inum===num); delete P.rcm[vId]; return { supeco:j.supeco, rc:inv && inv.rchrg }; }, base);
  ok(eco.supeco && eco.supeco.clttx && eco.supeco.clttx[0].etin==='27AAACA1111A1Z1' && eco.supeco.clttx[0].suppval > 0, 'Table 14(a): supplies through an operator collecting TCS (supeco.clttx)');
  ok(eco.rc==='Y', 'Reverse-charge sale marked "Y" in GSTR-1');
  await page.evaluate(({ pId }) => { delete i98().eco[pId]; }, base);
  // ---------- Rule 86B, DRC, interest ----------
  const r86 = await page.evaluate(() => { const R = i98R86b('2026-09'); i98().r86b.itPaid = true; const E = i98R86b('2026-09'); i98().r86b.itPaid = false; return { R, E }; });
  ok(Math.abs(r86.R.need - r86.R.outTax * 0.01) < 0.02 && r86.R.applies===(r86.R.taxable > 5000000) && r86.E.ok, `Rule 86B: 1% of output tax (${r86.R.need}) when supplies exceed ₹50 lakh; exception clears it`);
  const drc = await page.evaluate(() => { const P = i98(); const d = gstReturnData(gstPeriodFromKey('2026-09')); P.g3b['2026-09'] = { tax: r2(d.totals.tax - 3000000), itc:5000000, itc2b:1000000 }; d.totals.tax < 3000000 && (P.g3b['2026-09'].tax = 0); const r = i98Drc(['2026-09'])[0]; P.drc['2026-09B'] = { mode:'paid', arn:'AD2709260001234', date:'2026-11-05' }; r.reply = P.drc['2026-09B']; const t = i98DrcReplyText(r, 'B'); delete P.g3b['2026-09']; return { r, t }; });
  ok(drc.r.c && drc.r.ex===4000000 && /DRC-01B Part B/.test(drc.t) && /AD2709260001234/.test(drc.t), 'DRC-01C flagged for ₹40 lakh excess credit; DRC-01B reply drafted with the DRC-03 ARN');
  const int = await page.evaluate(() => i98Int({ due:'2026-01-20', paid:'2026-02-19', cash:100000 }));
  ok(int.days===30 && Math.abs(int.interest - 1479.45) < 0.01, `Rule 88B: 18% for 30 days on ₹1,00,000 = ₹${int.interest}`);
  // ---------- Rule 42 / 43 ----------
  const r42 = await page.evaluate(async () => { const P = i98(); P.r42['2026-09'] = { E:100000, F:1000000, T4:0, nonBiz:true }; P.cg43.push({ id:'cgT', name:'Packing machine', date:'2026-04-10', itc:60000, use:'common' }); const R = i98R42('2026-09'); const n = state.vouchers.length; await I98_ACT.r42Post({ dataset:{ k:'2026-09' } }); const v = state.vouchers[state.vouchers.length - 1]; return { R, posted:state.vouchers.length===n + 1, bal: v ? r2(v.entries.reduce((s, e) => s + (e.dr || 0) - (e.cr || 0), 0)) : null }; });
  ok(Math.abs(r42.R.D1 - r42.R.C2 * 0.1) < 0.02 && Math.abs(r42.R.D2 - r42.R.C2 * 0.05) < 0.02 && r42.R.cg[0].Tm===1000 && r42.R.cg[0].Te===100, `Rule 42: D1 = 10% of common credit ${r42.R.C2}, D2 = 5%; Rule 43: ₹60,000 ÷ 60 = ₹1,000 a month, ₹100 reversed`);
  ok(r42.posted && r42.bal===0, 'Reversal journal posted and balanced');
  // ---------- ISD ----------
  const isd = await page.evaluate(() => { const D = i98().isd; D.gstin = '27AAACI5555D1ZQ'; D.units = [{ id:'u1', name:'Pune plant', gstin:'27AAACI5555D2ZP', turnover:6000000 }, { id:'u2', name:'Chennai branch', gstin:'33AAACI5555D1ZR', turnover:4000000 }]; D.invoices = [{ id:'i1', sup:'Audit firm', gstin:'27AAAFA1234B1ZK', no:'A-1', date:'2026-11-05', c:9000, s:9000, i:0, eligible:true }]; return i98Isd('2026-11'); });
  const pune = isd.dist.find(x => x.u.id==='u1'), che = isd.dist.find(x => x.u.id==='u2');
  ok(pune.c===5400 && pune.s===5400 && pune.i===0 && che.i===7200 && che.c===0 && isd.due==='2026-12-13', 'GSTR-6: 60/40 turnover split; same State gets CGST + SGST, other State all IGST; due 13 Dec');
  // ---------- refunds, LUT ----------
  const rf = await page.evaluate(() => { const c = i98RfdCalc({ zr:400000, netItc:90000, att:1200000, invTo:500000, invTax:25000, itcInputs:80000 }); const chk = i98RfdCheck({ relDate:'2024-04-30', filedOn:'2026-12-01', status:'filed' }); currentCompany.gstFiling = { ...(currentCompany.gstFiling || {}), lutNo:'AD270326000123X', lutValidTill:'2027-03-31' }; const L = i98Lut(); return { c, chk, L }; });
  ok(rf.c.r894===30000 && Math.abs(rf.c.r895 - (500000 * 90000 / 1200000 - 25000 * 90000 / 80000)) < 0.02, `Rule 89(4) ₹${rf.c.r894}; Rule 89(5) ₹${rf.c.r895}`);
  ok(rf.chk.notes.some(n => /two years/.test(n)) && rf.L.valid, 'Refund past 2 years flagged; LUT valid until 31 Mar 2027');
  // ---------- Bill of Supply, Rule 55, Section 34 ----------
  const docs = await page.evaluate(({ vId }) => { const dc = state.deliveryChallans[0]; i98().dcPurpose[dc.id] = 'approval'; const ch = i98Challans().find(x => x.dc.id===dc.id); const cn = state.vouchers.find(x => x.type==='Credit Note'); const old = state.vouchers.find(x => x.type==='Sales' && x.date < '2025-03-31'); i98().cnLink[cn.id] = old.id; const s = i98Sec34().find(x => x.cn.id===cn.id); const S = gstccData().settings, was = S.regType; S.regType = 'composition'; gstccCache.key = ''; const bos = i98BosList(gstPeriodFromKey('2026-09')).length; S.regType = was; gstccCache.key = ''; return { note:ch.notes.join(' '), no:ch.no, s34:s.st, cnDate:cn.date, bos }; }, base);
  ok(/tax invoice by|6 months/.test(docs.note) && /^DC\//.test(docs.no), `Rule 55: goods on approval — 6-month invoice deadline tracked (${docs.no}: ${docs.note})`);
  ok(docs.s34===(docs.cnDate > '2025-11-30' ? 'late' : 'ok'), `Section 34: credit note against a FY 2024-25 invoice checked against 30 Nov 2025 (${docs.s34})`);
  ok(docs.bos > 0, `Composition dealer: Bill of Supply for every sale (${docs.bos})`);
  // ---------- e-invoice ----------
  const ei = await page.evaluate(({ vId }) => { const p = eInvoicePayloadForVoucher(vId), ch = i98EinvCheck(p); return { p, fixes:ch.filter(x => x.level==='fix').map(x => x.m) }; }, base);
  ok(ei.p.DocDtls.Typ==='INV' && ei.p.BuyerDtls.Pin===411001 && ei.p.BuyerDtls.Pos==='27' && ei.p.SellerDtls.Pin===400001 && ei.p.ItemList.every(i => i.IsServc==='N' && i.GstRt===18 && String(i.HsnCd).length===6) && ei.p.ValDtls.CgstVal > 0, 'e-Invoice: buyer PIN / place of supply, seller PIN, line rate and service flag filled');
  ok(ei.fixes.length===0 || ei.fixes.every(m => /30 days/.test(m)), 'NIC checks pass (apart from the 30-day rule for old demo invoices): ' + ei.fixes.slice(0, 3).join(' | '));
  const cn = await page.evaluate(() => { const v = state.vouchers.find(x => x.type==='Credit Note'); const p = eInvoicePayloadForVoucher(v.id); return { typ:p && p.DocDtls.Typ, ref:p && p.RefDtls && p.RefDtls.PrecDocDtls[0].InvNo }; });
  ok(cn.typ==='CRN' && cn.ref && !/FILL/.test(cn.ref), `Credit note e-invoice (CRN) with the original invoice ${cn.ref}`);
  const bad = await page.evaluate(({ vId, pId }) => { const keep = i98().party[pId]; i98().party[pId] = {}; const ch = i98EinvCheck(eInvoicePayloadForVoucher(vId)); i98().party[pId] = keep; return ch.filter(x => x.level==='fix').map(x => x.m).join(' | '); }, base);
  ok(/Buyer PIN code/.test(bad), 'Missing buyer PIN caught before upload');
  const ex = await page.evaluate(() => { i98().set.einvExempt = 'bank'; const r = einvRegime(); const c = gstccChecks().einvNeeded; i98().set.einvExempt = ''; return { r, c }; });
  ok(ex.r.req===false && /exempt/i.test(ex.r.text) && ex.c===false, 'Exempt business (bank / NBFC): e-invoicing switched off');
  // ---------- e-way bill ----------
  const ew = await page.evaluate(({ vId }) => {
    const e = i98EwbFromVoucher(state.vouchers.find(x => x.id===vId)); e.km = 450; e.veh = 'MH12AB1234'; e.toPin = '560001';
    const ch = i98EwbCheck(e).filter(x => x.level==='fix').map(x => x.m); const j = i98EwbJson([e]).billLists[0];
    const old = { ...e, docDate:'2026-01-01' }, oldFix = i98EwbCheck(old).some(x => /180 days/.test(x.m));
    const till = i98EwbValidTill('2026-12-16T10:00', 450), odc = i98EwbValidTill('2026-12-16T10:00', 30, true);
    e.status = 'generated'; e.ewbNo = '331001234567'; e.genAt = '2026-12-16T10:00'; window.__i98Now = new Date('2026-12-16T20:00:00').getTime(); const canCancel = i98EwbCanCancel(e); window.__i98Now = new Date('2026-12-17T12:00:00').getTime(); const late = i98EwbCanCancel(e); delete window.__i98Now;
    const e2 = { ...e, id:'x2', ewbNo:'331001234568' }, cw = i98CewbJson([e, e2], 'MH12AB9999').tripSheetLists[0];
    const dc = i98EwbFromChallan(state.deliveryChallans[0]);
    return { ch, sub:j.subSupplyType, igst:j.itemList[0].igstRate, cgst:j.itemList[0].cgstRate, oldFix, till, odc, canCancel, late, cw:cw.tripSheetEwbBills.length, dcDoc:dc.docType, dcSub:dc.sub };
  }, base);
  ok(ew.ch.length===0 && ew.sub===1 && ew.cgst===9 && ew.igst===0, 'E-way bill from an invoice passes the checks; intra-State lines carry CGST + SGST ' + ew.ch.join(' | '));
  ok(ew.oldFix && ew.till==='2026-12-19T23:59' && ew.odc==='2026-12-18T23:59', `Documents older than 180 days refused; 450 km → valid to ${ew.till}; ODC 30 km → ${ew.odc}`);
  ok(ew.canCancel && !ew.late && ew.cw===2, 'Cancellation only within 24 hours; consolidated e-way bill for two');
  ok(ew.dcDoc==='CHL' && ew.dcSub==='8', 'Delivery challan on approval → e-way bill on a challan, sub-type Others');
  // ---------- payroll ----------
  const pay = await page.evaluate(() => {
    const e = { id:'emp_t98', code:'EMP-098', name:'Ravi Test', designation:'Helper', joinDate:'2015-06-01', active:true, employmentType:'Full-time', salary:{ basic:15000, hra:3000, allowances:1000, bonus:0, pf:1800, esi:0, pt:200, tds:0, otherDeductions:0, employerPF:1800, employerESI:0 } };
    state.employees.push(e);
    for(let m = 4; m <= 15; m++){ const y = m > 12 ? 2026 : 2025, mm = String(m > 12 ? m - 12 : m).padStart(2, '0'); state.salaryVouchers.push({ id:'sv_t98_' + m, employeeId:e.id, month:`${y}-${mm}`, basic:15000, hra:3000, allowances:1000, bonus:0, pf:1800, payableDays:30, totalDaysInMonth:30, lopDays:0, netPay:17000 }); }
    const B = i98Bonus(2025), r = B.rows.find(x => x.e.id===e.id), hi = B.rows.find(x => x.e.id==='emp_sk_1');
    const A = i98ParseAttendance('Employee code,Month,Working days,Days present,LOP days,OT hours\nEMP-098,2026-12,26,24,2,5\nNOBODY,2026-12,26,26,0,0', '2026-12');
    const tpl = { basicPct:50, hraPct:40, pf:'capped', gratuity:true, pt:200, flexi:{ meal:2200 } }, C = i98CtcCalc(tpl, 600000);
    const G = i98Gratuity(), g = G.rows.find(x => x.e.id===e.id), lower = i98GratSens(-1);
    return { bonus:r && r.bonus, elig:r && r.eligible, hi:hi && hi.eligible, A, C, sumOk:Math.abs(C.gross + C.erPF + C.grat + C.erESI - C.M) < 0.05, g, dbo:G.dbo, lower };
  });
  ok(Math.abs(pay.bonus - 6997.2) < 0.05 && pay.elig && pay.hi===false, `Bonus Act: ₹7,000 × 12 × 8.33% = ₹${pay.bonus}; salary above ₹21,000 not eligible`);
  ok(pay.A.rows.length===1 && pay.A.rows[0].lop===2 && pay.A.bad[0]==='NOBODY', 'Attendance file read: 2 LOP days; unknown employee reported');
  ok(pay.sumOk && pay.C.basic===25000 && pay.C.erPF===3000 && Math.abs(pay.C.grat - 1202.5) < 0.01 && !pay.C.bad && !pay.C.over50, `CTC ₹6 lakh → basic ₹25,000, employer PF ₹3,000 (capped at the ₹25,000 ceiling from 17 Sep 2026), gratuity ₹1,202.50, special ₹${pay.C.special}; adds back to CTC`);
  ok(pay.g && pay.g.dbo > 0 && pay.g.dbo <= 2000000 && pay.lower > pay.dbo, `Gratuity (projected unit credit): DBO ₹${pay.g && pay.g.dbo} for 11 years' service; lower discount rate → higher liability`);
  const attUse = await page.evaluate(async () => { i98().att['2026-12'] = { emp_t98:{ work:26, pres:24, lop:2, ot:5 } }; I98_ACT.attUse({ dataset:{ m:'2026-12' } }); return payrollLopDays.emp_t98; });
  ok(attUse===2, 'Loss-of-pay days handed to Run Payroll');
  // ---------- MCA ----------
  const mca = await page.evaluate(() => {
    const sec = rocData(); sec.settings.entity = 'private'; sec.people.push({ id:'d1', name:'Asha Director', designation:'Director', din:'01234567', appointed:'2020-01-01' }); sec.meetings.push({ id:'bm1', kind:'board', no:'BM-1', date:'2026-05-10', agenda:[], resolutions:[] });
    const P = i98(); P.ev.push({ id:'e1', form:'PAS-3', date:i98AddDays(rocToday(), -20), title:'Allotment of 10,000 shares', amount:100000 });
    P.decl['2026-27'] = { d1:{ mbp1:'2026-06-01', dir8:'' } };
    P.se.push({ id:'s1', place:'Mumbai office', state:'Maharashtra', regNo:'SE-1', regDate:'2020-01-01', validTill:'2026-12-01' });
    rocObsCache.key = ''; const obs = rocObligationsNow(), o = obs.find(x => x.key==='EV|e1'), lf = rocLateFee(o, rocToday());
    const D = i98Decl('2026-27')[0];
    const cash = state.ledgers.find(l => l.group==='cash'); const sale = state.vouchers.find(v => v.type==='Sales' && v.date >= '2025-04-01' && v.date <= '2026-03-31');
    const vv = { id:'sft_t', type:'Receipt', date:'2025-08-01', narration:'Cash sale', entries:[{ ledgerId:cash.id, dr:250000 }, { ledgerId:sale.entries.find(e => e.dr > 0).ledgerId, cr:250000 }] }; state.vouchers.push(vv);
    const S = i98Sft(2025); state.vouchers = state.vouchers.filter(x => x.id!=='sft_t');
    return { inCal:!!o, status:o && o.status, fee:lf.text, due:o && o.due, D, sft:S.rows.length, res:i98ResText('board_accounts'), se:i98SeList()[0].st };
  });
  ok(mca.inCal && mca.status==='overdue' && /2× the normal fee/.test(mca.fee), `PAS-3 (15 days) in the ROC calendar: overdue, ${mca.fee}`);
  ok(mca.D.mbpLate && mca.D.dir8Miss, 'MBP-1 received after the first board meeting and missing DIR-8 flagged');
  ok(mca.sft===1, 'SFT: cash receipt of ₹2.5 lakh for a sale is reportable');
  ok(/SKm Group of Companies/.test(mca.res) && /Sec 134/.test(mca.res), 'Draft board resolution filled with the company name');
  ok(mca.se==='expired', 'Shops & Establishment registration past its validity flagged');
  // ---------- screens ----------
  const ui = await page.evaluate(async () => { const out = []; view = 'gst'; for(const t of I98_GTABS.map(x => x[0])){ i98Ui.gtab = t; render(); await new Promise(r => setTimeout(r, 10)); const b = document.getElementById('i98GstBody'); if(!b || /Could not draw/.test(b.textContent)) out.push('gst:' + t); }
    view = 'payroll'; payrollSubTab = 'statutory'; for(const t of I98_PTABS.map(x => x[0])){ i98Ui.ptab = t; render(); if(!document.getElementById('i98Pay')) out.push('pay:' + t); }
    view = 'roc'; rocSubTab = 'i98'; for(const t of I98_MTABS.map(x => x[0])){ i98Ui.mtab = t; render(); if(!document.getElementById('i98Mca')) out.push('mca:' + t); }
    document.querySelector('[data-i98-mtab="events"]').click(); await new Promise(r => setTimeout(r, 20)); const tabOk = i98Ui.mtab==='events' && /PAS-3/.test(document.getElementById('i98Mca').textContent);
    rocSubTab = 'calendar'; render(); const cal = /PAS-3/.test(document.getElementById('app').textContent);
    return { out, tabOk, cal }; });
  ok(!ui.out.length && ui.tabOk && ui.cal, 'Every new screen draws; tabs work; PAS-3 shows in the Due-date calendar ' + ui.out.join(','));
  // other countries untouched
  const uae = await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_demo')))); tourStep = -1; modal = null; view = 'payroll'; payrollSubTab = 'statutory'; render(); return { pay:!!document.getElementById('i98Pay'), gst:i98GstPanel()==='' }; });
  ok(!uae.pay && uae.gst, 'UAE company: no India panels');
  ok(clean(errors).length===0, 'No page errors: ' + clean(errors).slice(0, 3).join(' | '));
  console.log(`h98 India gaps: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})();
