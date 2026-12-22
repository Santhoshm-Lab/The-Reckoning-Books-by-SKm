// h95 — UAE ready for every business size: partial exemption, Capital Assets Scheme, VAT groups, margin scheme, refunds,
// deregistration; corporate tax (pre-2023 periods, QFZP de minimis, reliefs, foreign tax credit, deferred tax, DMTT, CT registration);
// e-invoicing (2026 penalties, 14-day clock, PINT AE XML, inbound, exposure); IAS 7 cash flows, IFRS 16 leases, consolidation and
// tax group; 2025 Companies Law, PDPL; DEWS, sick and maternity pay.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true }; await ensureSkDemoCompany(); await loadCompanies(); });
  ok(await page.evaluate(() => (/^h9[5-9]/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD)) && companies.some(c => c.id==='co_demo')), 'Build h95; UAE Model demo present');
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_demo')))); tourStep = -1; modal = null; });
  const viewTxt = (v, sub) => page.evaluate(([v, sub]) => { view = v; if(v==='vat') uaeUi.vt = sub; if(v==='uaecorp') uaeUi.cc = sub; if(v==='payroll'){ payrollSubTab = 'statutory'; UAE_PAY.tab = sub; } render(); return document.getElementById('app').textContent.replace(/\s+/g, ' '); }, [v, sub]);
  // ---------- VAT ----------
  const pe = await page.evaluate(() => { const per = uaeCurrentReturn(), p = u95PeFor(per), b = uaeVat201(per).rec, keys = uaeVatChecks(uaeVat201(per)).map(c => c.key);
    u95T().peApplied[per.key] = { pe:p.disallow, ann:0 }; const a = uaeVat201(per).rec, k2 = uaeVatChecks(uaeVat201(per)).map(c => c.key); delete u95T().peApplied[per.key];
    return { applies:p.applies, pct:p.pct, chk:Math.abs(p.disallow - (p.exInp + p.mixed * (1 - p.pct))) < 0.02, E:p.E, b, a, d:p.disallow, keys, k2 }; });
  ok(pe.applies && pe.E > 0 && pe.pct > 0.9 && pe.pct < 1 && pe.chk, `Partial exemption: exempt residential rent → recovery rate ${(pe.pct * 100).toFixed(2)}%, disallowed ${pe.d}`);
  ok(pe.keys.includes('pe') && !pe.k2.includes('pe') && Math.abs(pe.b - pe.a - pe.d) < 0.02, 'Check flags it; applying reduces recoverable VAT (box 9 adjustment) by exactly that amount');
  const ann = await page.evaluate(() => { const p = uaeVatPeriods(12).find(x => x.key==='2026-01'), a = u95PeAnnual(p), q = uaeVatPeriods(12).find(x => x.key==='2026-04'); return { y:a && a.year, has:!!a, diff:a && a.diff, q:!!u95PeAnnual(q) }; });
  ok(ann.has && ann.y==='2025' && !ann.q, `Annual partial-exemption adjustment for 2025 in the first 2026 return only (difference ${ann.diff})`);
  const attr = await page.evaluate(async () => { const per = uaeCurrentReturn(), l = ledgerOf('ae_rent'), was = l.uaeVatAttr, a = u95PeFor(per); l.uaeVatAttr = 'exempt'; const b = u95PeFor(per); if(was) l.uaeVatAttr = was; else delete l.uaeVatAttr; return { def:u95Attr(ledgerOf('ae_purch')), a:a.exInp, b:b.exInp, bd:b.disallow > a.disallow }; });
  ok(attr.def==='tax' && attr.b > attr.a && attr.bd, 'Cost attribution: purchases taxable-only by default; marking rent exempt-only makes all its VAT non-recoverable');
  const cas = await page.evaluate(() => { const U = u95T(); U.cas.push({ id:'cas_t', name:'Warehouse building', date:'2020-03-01', cost:6000000, vat:300000, kind:'building', init:100, use:{} });
    const a = u95CasList().find(x => x.id==='cas_t'), s = u95CasSchedule(a), r = s.rows.find(x => x.use != null), due = uaeVatPeriods(12).map(p => u95CasDueFor(p).length).reduce((x, y) => x + y, 0);
    U.cas = U.cas.filter(x => x.id!=='cas_t'); return { N:s.N, n:s.rows.length, per:s.per, use:r && r.use, adj:r && r.adj, chk: r && Math.abs(r.adj - 30000 * (r.use - 100) / 100) < 0.02, due }; });
  ok(cas.N===10 && cas.n===9 && cas.per===30000 && cas.chk && cas.adj < 0 && cas.due > 0, `Capital Assets Scheme: AED 6m building, 10 intervals, AED 30,000 per interval; use ${cas.use}% → adjustment ${cas.adj}`);
  const grp = await page.evaluate(() => { const U = u95T(), c1 = ledgerOf('ae_c1'); U.grp = { on:true, trn:'100999888700003', rep:'Demo Holdings', members:[{ name:c1.name, trn:c1.gstin }] };
    const v = state.vouchers.filter(x => x.type==='Sales' && x.date >= '2026-07-01' && (x.entries || []).some(e => e.ledgerId==='ae_c1')).pop(), r = uaeVatRow(v), per = uaeVatPeriodFor(v.date), k = uaeVatChecks(uaeVat201(per)).map(c => c.key), hx = einvRow(v, einvHub(), einvRegime(einvHub()));
    U.grp = { members:[] }; return { grp:!!r.grp, k:k.includes('grp'), need:hx && hx.need, hg:hx && hx.grp }; });
  ok(grp.grp && grp.k && grp.hg && !grp.need, 'VAT group: VAT charged to a group member is flagged; group supplies left out of e-invoicing until 2028');
  const mg = await page.evaluate(() => { const l = ledgerOf('ae_svc'), per = uaeVatPeriods(12).find(p => p.key==='2026-07'), a = uaeVat201(per); l.vatT = 'margin'; const rows = uaeVat201(per).rows.filter(x => x.t==='margin'), b = uaeVat201(per); delete l.vatT;
    const box = rows.length ? rows[0].em.box : '1b'; return { n:rows.length, keyIn:b.B[box].amt < a.B[box].amt, vat:Math.abs(b.b8.vat - a.b8.vat) < 0.02, m:uaeVatChecks(b).some(c => c.key==='margin') }; });
  ok(mg.n > 0 && mg.keyIn && mg.vat && mg.m, 'Profit margin scheme: box 1 shows the margin (VAT × 20), output VAT unchanged');
  const ref = await page.evaluate(() => { const U = u95T(), k = uaeVatPeriods(12)[2].key; U.refund[k] = { st:'applied', on:'2026-12-01' }; view = 'vat'; uaeUi.vt = 'home'; render(); const t = document.getElementById('app').textContent; delete U.refund[k]; return /VAT refund for/.test(t); });
  ok(ref, 'Refund application tracked on the overview (FTA decision in 20 business days)');
  const dr = await page.evaluate(() => { const a = u95Dereg(), o = uaeVatThreshold; uaeVatThreshold = () => ({ taxable:150000, mandatory:375000, voluntary:187500 }); const b = u95Dereg(); uaeVatThreshold = () => ({ taxable:250000, mandatory:375000, voluntary:187500 }); const c = u95Dereg(); uaeVatThreshold = o; return [a, b && b.k, c && c.k]; });
  ok(dr[0]===null && dr[1]==='must' && dr[2]==='may', 'Deregistration: must apply below AED 187,500, may apply below AED 375,000');
  t0 = await viewTxt('vat', 'return');
  ok(/Partial exemption/.test(t0) && /Apply to the box 9 adjustment/.test(t0), 'Return screen shows the partial-exemption working');
  let t = await viewTxt('vat', 'settings'); ok(/Capital Assets Scheme register/.test(t) && /VAT group/.test(t) && /Shared \(residual\)/.test(t), 'Settings: cost attribution, VAT group, Capital Assets Scheme register');
  t = await viewTxt('vat', 'rules'); ok(/Capital Assets Scheme/.test(t) && /Deregistration/.test(t) && /Form VAT311/.test(t), 'Rules: CAS, deregistration, refunds');
  // ---------- corporate tax ----------
  const ct = await page.evaluate(() => uaeFyList().slice().sort().map(f => { const e = uaeCtEstimate(f, { sbr:true }); return { f, s:e.b.start, ct:e.ct, bk:e.booked, pre:e.preCt }; }));
  ok(ct.filter(x => x.s < '2023-06-01').every(x => x.ct===0 && x.pre), 'No corporate tax for periods starting before 1 June 2023');
  ok(ct.filter(x => x.s >= '2024-01-01' && x.s < '2026-01-01').every(x => Math.abs(x.ct - x.bk) < 1 && x.ct > 0), 'Demo books the same corporate tax as the screen (2024, 2025)');
  const adj = await page.evaluate(() => { const fy = '2025-26', a = uaeCtEstimate(fy, {}); const A = u95Adj(fy); A.trans = 100000; const b = uaeCtEstimate(fy, {}); A.trans = ''; A.ftcInc = 200000; A.ftcTax = 30000; const c = uaeCtEstimate(fy, {}); A.ftcInc = ''; A.ftcTax = ''; return { dt:r2(a.taxable - b.taxable), dc:r2(a.ct - b.ct), ftc:c.ftc, cc:r2(a.ct - c.ct) }; });
  ok(adj.dt===100000 && adj.dc===9000 && adj.ftc===18000 && adj.cc===18000, 'Transitional relief cuts taxable income; foreign tax credit = lower of tax paid and 9% of the foreign income');
  const qf = await page.evaluate(() => { const fy = '2025-26', ri = ledgerOf('ae_rent_inc'), ex = ledgerOf('ae_exp_sales'); ri.uaeQi = 'tx'; const a = uaeCtEstimate(fy, { qfzp:true }); ex.uaeQi = 'nq'; const b = uaeCtEstimate(fy, { qfzp:true }); delete ri.uaeQi; delete ex.uaeQi;
    return { ok:a.Q.ok, ct:a.ct, exp:r2(Math.max(0, a.taxable) * a.Q.txShare * 0.09), lost:b.qfzpLost, bct:b.ct, bexp:r2(Math.max(0, b.taxable - 375000) * 0.09), lim:b.Q.lim, nq:b.Q.nq }; });
  ok(qf.ok && Math.abs(qf.ct - qf.exp) < 0.02 && qf.ct > 0, `QFZP: qualifying income 0%, always-taxable property income at 9% (${qf.ct})`);
  ok(qf.lost && Math.abs(qf.bct - qf.bexp) < 0.02 && qf.nq > qf.lim, `QFZP de minimis failed (non-qualifying ${qf.nq} > ${qf.lim}) → all income at 9%`);
  const cb = await page.evaluate(() => { u95T().basis = 'cash'; const e = uaeCtEstimate('2025-26', {}); delete u95T().basis; return { ok:e.cashOk, adj:e.cashAdj, b:e.basis }; });
  ok(cb.b==='cash' && !cb.ok && cb.adj===0, 'Cash basis refused above AED 3 million revenue');
  const dt = await page.evaluate(async () => { const fy = '2025-26'; u95T().dt[fy] = { other:100000 }; const D = u95DeferredTax(fy); await u95PostDeferredTax(fy); const D2 = u95DeferredTax(fy); const v = state.vouchers.find(x => x.u95Dt===fy);
    const bal = v ? Math.abs(v.entries.reduce((s, e) => s + e.dr - e.cr, 0)) < 0.01 : false; state.vouchers = state.vouchers.filter(x => x.u95Dt!==fy); delete u95T().dt[fy]; return { oth:D.othDt, target:D.target, move:D2.move, posted:!!v, bal, name:ledgerOf(v.entries[1].ledgerId).name }; });
  ok(dt.oth===9000 && dt.posted && dt.bal && Math.abs(dt.move) < 0.5, `Deferred tax (IAS 12): 9% of temporary differences, posted to the books (${dt.target})`);
  ok(/Corporate Tax/.test(dt.name), 'Deferred tax charge sits in a corporate-tax ledger (added back, not deducted)');
  const dm = await page.evaluate(() => { u90T().groupRevEur = 800000000; const e = uaeCtEstimate('2025-26', {}), ob = uaeCorpObligations().filter(o => /^dmtt/.test(o.id)).map(o => [o.id, o.due]); u90T().groupRevEur = 0;
    return { d:e.dmtt, tu:e.topup, chk:Math.abs(e.topup - Math.max(0, e.profit * 0.15 - e.ct)) < 0.02, ob }; });
  ok(dm.d && dm.chk && dm.tu > 0, `Domestic minimum top-up tax estimate for a €750m+ group (${dm.tu})`);
  ok(dm.ob.some(x => x[0]==='dmttreg' && x[1]==='2026-11-30') && dm.ob.some(x => x[0]==='dmttret' && x[1]==='2027-06-30'), 'DMTT registration by 30 Nov 2026 (FTA Decision 12/2026) and first return in 18 months');
  const reg = await page.evaluate(() => { const was = currentCompany.ctTrn; currentCompany.ctTrn = ''; const o = uaeCorpObligations().find(x => x.id==='ctreg'); currentCompany.ctTrn = was; return o && [o.due, /10,000/.test(o.pen)]; });
  ok(reg && reg[0]==='2024-05-31' && reg[1], 'CT registration deadline from the licence month (January licence → 31 May 2024), AED 10,000 penalty');
  const csv = await page.evaluate(() => { let got = ''; const o = uaeDownload; uaeDownload = (n, txt) => { got = n + '\n' + txt; }; u95CtCsv(uaeCtEstimate('2025-26', {})); uaeDownload = o; return got; });
  ok(/UAE_CT_2025-26\.csv/.test(csv) && /Taxable income/.test(csv) && /Foreign tax credit/.test(csv), 'Corporate tax return worksheet (CSV)');
  t = await page.evaluate(() => { view = 'vat'; uaeUi.vt = 'ct'; uaeUi.ct.fy = '2025-26'; render(); return document.getElementById('app').textContent.replace(/\s+/g, ' '); });
  ok(/Other adjustments/.test(t) && /Deferred tax/.test(t) && /Interest carried forward/.test(t) && /Return worksheet/.test(t), 'Corporate tax screen: adjustments, interest carry-forward, deferred tax');
  t = await page.evaluate(() => { uaeUi.ct.fy = '2022-23'; render(); const x = document.getElementById('app').textContent; uaeUi.ct.fy = '2025-26'; return x; });
  ok(/before it, so no corporate tax is due/.test(t), 'Pre-corporate-tax years say so on screen');
  // ---------- e-invoicing ----------
  const ei = await page.evaluate(() => { const R = EINV_REGS['United Arab Emirates'], v = state.vouchers.filter(x => x.type==='Sales' && (x.entries || []).some(e => e.ledgerId==='ae_c2')).pop(), xml = uaeInvoiceXml(v);
    const cn = state.vouchers.filter(x => x.type==='Credit Note').pop(), cx = cn ? uaeInvoiceXml(cn) : '';
    return { dates:R.dates.map(d => d[0]), pen:/173 of 2026/.test(R.pen), due:einvDue({ v }, einvRegime(einvHub())), vd:v.date, ep:(xml.match(/schemeID="0235"/g) || []).length, sub:/<cac:TaxSubtotal>.*<cbc:Percent>5<\/cbc:Percent>/.test(xml), uuid:/<cbc:UUID>[0-9a-f-]{36}<\/cbc:UUID>/.test(xml), dd:/<cbc:DueDate>/.test(xml), cn:!!cn, br:/<cac:BillingReference>/.test(cx), ct:/CreditNoteTypeCode>381/.test(cx), oi:cn ? !!u95OrigInvoice(cn) : false }; });
  ok(ei.dates.includes('2028-12-31') && ei.dates.includes('2027-10-01') && ei.dates.includes('2026-07-01') && ei.pen, 'UAE e-invoicing dates (pilot, phases, government, VAT-group exemption to 2028) and Cabinet Decision 173/2026 penalties');
  ok(ei.due===(await page.evaluate(d => addDays(d, 14), ei.vd)), 'Each e-invoice is due at the ASP within 14 days');
  ok(ei.ep===2 && ei.sub && ei.uuid && ei.dd, 'PINT AE XML: seller and buyer Peppol IDs (0235), VAT breakdown, UUID, due date');
  ok(!ei.cn || (ei.br && ei.ct && ei.oi), 'Credit note XML: type 381 and a reference to the original invoice');
  t = await viewTxt('vat', 'einv');
  ok(/Cabinet Decision No\. 173 of 2026/.test(t) && !/Reported under Cabinet Decision No\. 106/.test(t) && /Government entities/.test(t) && /within 14 days/.test(t) && /E-invoices you receive/.test(t), 'E-invoicing screen: new penalties, government phase, 14-day rule, inbound e-invoices');
  const inb = await page.evaluate(async () => { const el = document.querySelector('[data-u95-in]'); if(!el) return 'none'; const id = el.dataset.u95In; el.checked = true; el.dispatchEvent(new Event('change', { bubbles:true })); await new Promise(r => setTimeout(r, 250)); const got = !!u95T().einvIn[id]; delete u95T().einvIn[id]; return got; });
  ok(inb===true, 'Inbound e-invoice marked as received');
  const ex = await page.evaluate(() => { const o = uaeEinvPhase; uaeEinvPhase = () => ({ big:true, rev:6e7, asp:'2026-03-31', live:'2026-06-01', note:'' }); const e = u95PenExposure(); uaeEinvPhase = o;
    const months = new Set(state.vouchers.filter(v => ['Sales','Credit Note'].includes(v.type) && v.date >= '2026-06-01').map(v => v.date.slice(0, 7))).size; return { ...e, months }; });
  ok(ex.n > 0 && ex.total > 0 && ex.total <= ex.n * 100 && ex.inv <= 5000 * (ex.months + 1), `Late-sending exposure after go-live: ${ex.n} invoices, ${ex.total} (AED 100 each, capped AED 5,000 a month)`);
  const rd = await page.evaluate(() => { const r = uaeEinvReadiness(); return r.items.map(i => i.t).join('|'); });
  ok(/Peppol participant ID/.test(rd) && /Credit notes point to the original invoice/.test(rd), 'Readiness adds Peppol IDs and credit-note references');
  // ---------- books ----------
  const cf = await page.evaluate(() => { const c = u95CashFlow(uaeIfrsData()); return c && { ok:Math.abs(c.close - c.open - c.net) < 0.02, sum:Math.abs(c.o + c.i + c.f - c.net) < 0.02, o:c.o }; });
  ok(cf && cf.ok && cf.sum && cf.o !== 0, 'IAS 7 statement of cash flows reconciles opening to closing cash');
  t = await page.evaluate(() => { view = 'reports'; try{ reportTab = 'balance'; }catch(e){} return reportBalanceSheet(); });
  ok(/Statement of Cash Flows/.test(t) && /operating activities/.test(t), 'Balance sheet report carries the statement of cash flows');
  const ls = await page.evaluate(async () => { const L = u95Leases(); L.push({ id:'ls_t', name:'Warehouse — Al Quoz', start:'2025-01-01', months:36, pay:10000, rate:6, rentL:'ae_rent' }); const S = u95LeaseSched(L[L.length - 1]);
    await u95PostLeaseStart('ls_t'); await u95PostLeaseYear('ls_t', '2025-26'); const ll = state.ledgers.find(x => x.name===U95_LL), rou = state.ledgers.find(x => x.name===U95_ROU);
    const r = { pv:S.pv, liab:-ledgerBalanceAsOf(ll.id, '2025-12-31'), exp:r2(S.rows[11].close), rou:ledgerBalanceAsOf(rou.id, '2025-12-31'), rexp:r2(S.pv - 12 * S.rows[0].dep), vs:state.vouchers.filter(v => /^ls_t\|/.test(v.u95Lease || '')).length };
    state.vouchers = state.vouchers.filter(v => !/^ls_t\|/.test(v.u95Lease || '')); uaeCorp().leases = L.filter(x => x.id!=='ls_t'); return r; });
  ok(Math.abs(ls.pv - 328710.24) < 1 && ls.vs===2 && Math.abs(ls.liab - ls.exp) < 1 && Math.abs(ls.rou - ls.rexp) < 1, `IFRS 16: lease liability ${ls.pv} at start; after 2025 liability ${ls.liab.toFixed(2)}, right-of-use ${ls.rou.toFixed(2)}`);
  const cons = await page.evaluate(async () => { const C = u95Group(); C.group = [{ id:'co_sademo', pct:80, fx:0.98 }]; const r = await u95BuildGroup('2025-26'); C.group = []; delete C.groupRes['2025-26'];
    const s = r.parts.find(p => !p.parent); return { n:r.parts.length, nci:Math.abs(r.cons.nciP - r2(s.profit * 0.98 * 0.2)) < 1, tg:r.tg.members.length, rev:r.cons.rev > r.parts[0].rev }; });
  ok(cons.n===2 && cons.nci && cons.tg===1 && cons.rev, 'Consolidation: subsidiary added at 80% with a rate to AED; non-controlling interest; tax group only for 95%+ UAE companies');
  // ---------- company compliance ----------
  t = await viewTxt('uaecorp', 'group'); ok(/Accounting framework/.test(t) && /Leases \(IFRS 16\)/.test(t) && /consolidation and corporate tax group/.test(t) && /Share classes/.test(t), 'Company Compliance → Group, leases & IFRS');
  t = await viewTxt('uaecorp', 'laws'); ok(/Decree-Law No\. 20 of 2025/.test(t) && /PDPL/.test(t), 'Laws: 2025 Companies Law amendments and the PDPL');
  const exo = await page.evaluate(() => { const was = currentCompany.exciseTrn; currentCompany.exciseTrn = '100987654300023'; const o = uaeCorpObligations().find(x => x.id==='excise'); currentCompany.exciseTrn = was; return o && o.due; });
  ok(/-15$/.test(exo || ''), 'Excise-registered business gets the monthly excise return (by the 15th)');
  const ob = await page.evaluate(() => uaeCorpObligations().map(o => o.id)); ok(ob.includes('ccl25') && ob.includes('pdpl') && !ob.includes('dmtt'), 'Calendar: review the MoA (2025 amendments), personal-data duties');
  // ---------- payroll ----------
  const pay = await page.evaluate(() => { const p = uaeCorp().profile, was = p.authority; p.authority = 'difc'; const D = u95Dews('2026-11-30'); view = 'payroll'; payrollSubTab = 'statutory'; UAE_PAY.tab = 'pension'; render(); const t = document.getElementById('app').textContent; p.authority = was;
    const s = u95LeavePay('sick', 50, 100), m = u95LeavePay('mat', 60, 100); return { n:D.rows.length, rates:[...new Set(D.rows.map(x => x.rate))], ok:D.rows.every(x => Math.abs(x.amt - x.basic * x.rate / 100) < 0.02 && (x.y >= 5 ? x.rate===8.33 : x.rate===5.83)), t:/DEWS — DIFC Employee Workplace Savings/.test(t), s, m }; });
  ok(pay.n > 0 && pay.ok && pay.t, `DIFC DEWS: 5.83% of basic under 5 years, 8.33% after (${pay.rates.join(' / ')})`);
  ok(pay.s.full===15 && pay.s.half===30 && pay.s.unpaid===5 && pay.s.cut===2000 && pay.m.full===45 && pay.m.half===15 && pay.m.cut===750, 'Sick pay 15 full / 30 half / rest unpaid; maternity 45 full / 15 half');
  t = await viewTxt('payroll', 'leave'); ok(/Sick and maternity leave pay/.test(t), 'Leave tab: sick and maternity calculator');
  // ---------- whole app ----------
  const bal = await page.evaluate(() => state.vouchers.filter(v => Math.abs((v.entries || []).reduce((s, e) => s + (+e.dr || 0) - (+e.cr || 0), 0)) > 0.01).length);
  ok(bal===0, 'Every voucher still balances');
  for(const [v, s] of [['vat','home'],['vat','register'],['uaecorp','home'],['einv','']]){ const x = await viewTxt(v, s); ok(!/Could not build this screen/.test(x), `${v}/${s || '-'} renders`); }
  ok(clean(errors).length===0, 'No page errors: ' + clean(errors).slice(0, 3).join(' | '));
  console.log(`h95 UAE all sizes: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})();
let t0;
