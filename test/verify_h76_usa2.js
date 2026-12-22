// h76 — United States round 2: local rates & taxability, 1120 schedules, international, group & state, credits, property / excise /
// unclaimed, MACRS conventions & recapture; pay runs, paid-leave programs, local taxes, garnishments, PTO, ACA, NACHA / EFW2 / IRIS;
// ASC 606 / 842 / 718 / 326 / 830 and consolidation.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out76'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  const U = await page.evaluate(() => ({
    mq5:usMacrsPct(5, 'mq', 4), mq10:usMacrsPct(10, 'mq', 2), hy7:usMacrsPct(7, 'hy'), bs:usBlackScholes(100, 100, 1, 20, 5, 0), aba:[usAbaOk('123456780'), usAbaOk('123456789')],
    pa:usStatePerPeriod('PA', 5000, 12, {}), az:usStatePerPeriod('AZ', 5000, 26, {}), ilAllow:usStatePerPeriod('IL', 5000, 12, { usStAllow:2 }) < usStatePerPeriod('IL', 5000, 12, {}),
    phl:[usLocalCalc({ usLocal:'phl' }, 1000, 26, [], 0, '2026-06-30').ee, usLocalCalc({ usLocal:'phl' }, 1000, 26, [], 0, '2026-07-01').ee, usLocalCalc({ usLocal:'phl', usLocalNr:true }, 1000, 26, [], 0, '2026-07-01').ee],
    garn:usGarnCalc({ id:'g' }, 1000, 52), tax:[usTaxability('grocery','CA'), usTaxability('saas','TX'), usTaxability('clothing','PA'), usTaxability('saas','CA'), usTaxability('grocery','TN')],
    cr:[usCrAmt({ type:'x_mod', qty:1000 }, 2026).amt, usCrAmt({ type:'x_mod', qty:1000 }, 2031).amt, usCrAmt({ type:'x_blade', qty:1000 }, 2028).amt, usCrAmt({ type:'itc', qty:100000, pwa:true, dc:true }, 2026).amt, usCrAmt({ type:'itc', qty:100000, pwa:false }, 2026).amt, usCrAmt({ type:'wotc', qty:2 }, 2026).amt],
    intl:[US_INTL(2025).d250, US_INTL(2026).d250, US_INTL(2026).ftc, US_INTL(2026).beat, US_INTL(2026).fd250, US_INTL(2026).qbai] }));
  ok(U.mq5.join() === '5,38,22.8,13.68,10.94,9.58', 'MACRS mid-quarter 5-year, 4th quarter = Pub. 946 Table A-5: ' + U.mq5.join());
  ok(U.mq10.join() === '12.5,17.5,14,11.2,8.96,7.17,6.55,6.55,6.55,6.55,2.46', 'mid-quarter 10-year, 2nd quarter matches Table A-3 (±0.01)');
  ok(Math.abs(U.bs - 10.45) < 0.02, 'Black-Scholes call S=K=100, 1 year, 20% vol, 5% rate = 10.45 (got ' + U.bs + ')');
  ok(U.aba[0] && !U.aba[1], 'ABA routing check digit');
  ok(U.pa === 153.5 && U.az === 100 && U.ilAllow, `state formulas: PA 3.07% flat (${U.pa}), AZ A-4 default 2% (${U.az}), IL allowances lower withholding`);
  ok(U.phl.join() === '37.4,37.35,34.25', 'Philadelphia wage tax 3.74% → 3.735% from 1 Jul 2026; non-resident 3.425% (' + U.phl.join() + ')');
  ok(U.tax.join() === 'E,P,E,E,R:4', 'taxability: CA groceries exempt, TX SaaS partly (80%), PA clothing exempt, CA SaaS exempt, TN groceries 4%');
  ok(U.cr.join() === '10000,5000,0,40000,6000,0', '§45X modules $10/kWh, 50% in 2031, wind blades end 2027; §48E 30%+10% / 6% base; WOTC lapsed for 2026 hires: ' + U.cr.join());
  ok(U.intl.join() === '0.5,0.4,0.9,10.5,0.3334,false', 'OBBBA: §250 50% → 40% (NCTI), deemed-paid 90%, BEAT 10.5%, FDDEI 33.34%, QBAI removed from 2026');
  // ---- demo company
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true };
    await ensureSkDemoCompany(); await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id === 'co_usdemo')))); tourStep = -1; modal = null; });
  await page.waitForTimeout(400);
  const D = await page.evaluate(async () => { const out = { bad:[] };
    for(const [v, tabs, ui] of [['ustax', US_TABS, usUi], ['uscorp', USC_TABS.concat(US76_GAAP_TABS), uscUi]]) for(const [k] of tabs){ ui.vt = k; view = v; render(); await new Promise(r => setTimeout(r, 15)); if(/Could not build/.test(document.getElementById('app').textContent)) out.bad.push(v + ':' + k); }
    view = 'payroll'; payrollSubTab = 'statutory'; for(const [k] of US76_PTABS){ US76_UI.ptab = k; render(); await new Promise(r => setTimeout(r, 15)); if(/Could not build/.test(document.getElementById('app').textContent)) out.bad.push('pay:' + k); }
    let dr = 0, cr = 0; state.vouchers.forEach(v => (v.entries || []).forEach(e => { dr += +e.dr || 0; cr += +e.cr || 0; })); out.tb = Math.round((dr - cr) * 100) / 100;
    const f = usFyList().find(x => x.start === '2025-01-01'), f6 = usFyList().find(x => x.start === '2026-01-01'), e = usCtEstimate(f), I5 = us76Intl(f, e.ti0), I6 = us76Intl(f6, 1e9);
    out.est = { lines:(e.h76 || {}).lines || [], credits:e.credits, ti0:e.ti0, gbc:e.h76.C.gbc, allowed:e.h76.C.allowed, limit:e.h76.C.limit };
    out.i5 = { incl:I5.incl, gUp:I5.gUp, d250:I5.d250, ndtir:I5.ndtir, ftc:I5.ftc }; out.i6 = { incl:I6.incl, d250:I6.d250, ndtir:I6.ndtir, cr:I6.cr960d, beat:I6.beat.on };
    out.rd = usRd(f); out.grp = (() => { const G = us76Group(f); return { cti:G.cti, n:G.mem.filter(m => m.ok).length, elim:G.elim }; })();
    const G = usGaap(f), g = usCtEstimate(f); out.schL = Math.round(G.now.ta - G.now.tl - G.now.stock - G.now.re);
    usUi.vt = 'sched'; usUi.fy = '2025-01-01'; view = 'ustax'; render(); out.m3 = /Taxable income per return/.test(document.getElementById('app').textContent) && /M-3 required/.test(document.getElementById('app').textContent);
    out.city = us76CityTaxes(f, e.ti).map(x => [x.k, x.tax]);
    // disposals: sell a 5-year asset bought in 2024 for more than its tax basis
    state.fixedAssets = (state.fixedAssets || []).concat([{ id:'tz1', name:'Test truck', cost:100000, purchaseDate:'2023-05-10', active:false, disposalDate:'2025-08-01', disposalProceeds:60000, disposalProfitLoss:20000 }]);
    usTax().dep.tz1 = { cls:'5', bonus:0 }; const X = usDisposals(f).find(d => d.a.id==='tz1'); out.disp = X ? { acc:X.acc, gain:X.gain, ord:X.ord, s1231:X.s1231, diff:X.diff } : null;
    state.fixedAssets = state.fixedAssets.filter(a => a.id!=='tz1');
    return out; });
  ok(!D.bad.length, 'every US Tax Center, Company Compliance and payroll tab renders: ' + D.bad.join(', '));
  ok(Math.abs(D.tb) < 0.01, 'USA Model trial balance still agrees with paid-leave deductions in its payroll (' + D.tb + ')');
  ok(Math.abs(D.i5.incl - 2225600) < 1 && Math.abs(D.i5.gUp - 729800) < 1 && Math.abs(D.i5.d250 - 1477700) < 1, `2025 GILTI: inclusion ${D.i5.incl} after 10% QBAI return, gross-up ${D.i5.gUp}, §250 50% ${D.i5.d250}`);
  ok(D.i6.ndtir === 0 && D.i6.incl > D.i5.incl && Math.abs(D.i6.d250 / (D.i6.incl + 729800) - 0.4) < 0.001 && D.i6.beat === false, `2026 NCTI: no QBAI return, §250 40% (${D.i6.d250}), deemed-paid credit 90% (${D.i6.cr}); BEAT not met below $500M`);
  ok(D.est.lines.some(l => /GILTI inclusion/.test(l[0])) && D.est.lines.some(l => /§250 deduction for FDII/.test(l[0])) && D.est.lines.some(l => /Stock compensation/.test(l[0])), 'international, FDII and stock-comp differences flow into Form 1120 automatically');
  ok(D.rd.method === 'asc' && Math.abs(D.rd.credit - Math.round((1650000 - (1400000 + 1100000 + 900000) / 3 * 0.5) * 0.14 * 100) / 100) < 0.02, `§41 ASC research credit ${D.rd.credit}`);
  ok(D.est.allowed <= D.est.limit + 0.01 && D.est.allowed > 0, `§38(c) limit applied: credits ${D.est.gbc} → allowed ${D.est.allowed} (limit ${D.est.limit})`);
  ok(D.grp.n === 2 && D.grp.elim === 45000 && D.grp.cti > 0, `consolidated return: 2 includible members, $45,000 intercompany deferral, CTI ${D.grp.cti}`);
  ok(Math.abs(D.schL) <= 2 && D.m3, 'Schedule L balances; Schedule M-3 required (assets over $10M) and ties to taxable income');
  ok(D.city.some(x => x[0] === 'nyc' && x[1] > 0), 'NYC business corporation tax on allocated income');
  ok(D.disp && Math.abs(D.disp.acc - 61600) < 1 && D.disp.gain === 21600 && D.disp.ord === 21600 && D.disp.s1231 === 0 && D.disp.diff === 1600, `Form 4797: 5-yr asset, tax depreciation ${D.disp && D.disp.acc} (20% + 32% + half of 19.2% in the year of sale), gain ${D.disp && D.disp.gain} all §1245 recapture; book-tax difference ${D.disp && D.disp.diff}`);
  // ---- payroll actions
  const act = async (n, sel) => { await page.evaluate(([n, sel]) => { const b = document.querySelector(sel || `[data-u76-act="${n}"]`); if(b) b.click(); }, [n, sel]); await page.waitForTimeout(500); };
  await page.evaluate(() => { view = 'payroll'; payrollSubTab = 'statutory'; US76_UI.ptab = 'runs'; render(); }); await page.waitForTimeout(150);
  await act('runNew'); await page.screenshot({ path: OUT + '/t_pay_run.png', fullPage:true }); await act('runPost');
  const R = await page.evaluate(() => { const T = usTax(), r = T.runs[T.runs.length - 1], v = state.vouchers.find(x => x.id===r.posted), N = usNacha(r), L = N.text.trim().split('\r\n');
    const ny = r.lines.find(l => l.calc.us.ws==='NY'), ca = r.lines.find(l => l.calc.us.ws==='CA'), w941 = us941(usQuarterOf(r.payDate.slice(0,7))).wages, garn = r.lines.reduce((s, l) => s + l.calc.us.garn, 0);
    return { posted:!!v, bal:v ? Math.round(v.entries.reduce((s, e) => s + e.dr - e.cr, 0) * 100) : null, P:r.lines[0].calc.us.P, n:N.n, len:[...new Set(N.text.split('\r\n').filter(Boolean).map(x => x.length))], mult10:N.text.split('\r\n').filter(Boolean).length % 10, hdr:L[0][0] + L[1][0] + L[2][0],
      ca:ca && { sdi:ca.calc.us.sdi, w:ca.calc.us.ficaW }, ny:ny && ny.calc.us.pfml.map(p => p.k), w941, garn, pto:Object.values(T.pto).some(b => b.bal > 0) }; });
  ok(R.posted && R.bal === 0 && R.P === 26, 'biweekly pay run (26 periods) posts one balanced payroll journal');
  ok(R.ca && Math.abs(R.ca.sdi - Math.round(R.ca.w * 0.013 * 100) / 100) < 0.02 && R.ny && R.ny.join() === 'NY DBL,NY PFL', 'CA SDI 1.3% on all wages; NY disability + paid family leave');
  ok(R.garn === 420, 'child-support order withheld ($420)');
  ok(R.n === 7 && R.len.join() === '94' && R.mult10 === 0 && R.hdr === '156', 'NACHA file: 94-character records, blocked to 10, header / batch / entries');
  ok(R.w941 > 0 && R.pto, 'Form 941 includes pay-run wages; PTO accrues when the run posts');
  const E = await page.evaluate(() => { const ss = {}; usW2(2025).forEach((w, i) => { ss[w.e.id] = '98765432' + i; }); const A = usEfw2(2025, ss); usTax().efw2.user = 'AB12CD34'; const F = usEfw2(2025, ss), L = F.text.split('\r\n').filter(Boolean), w = usW2(2025)[0];
    return { e1:A.errs.length, e2:F.errs.length, lens:[...new Set(L.map(x => x.length))], types:L.map(x => x.slice(0,2)).join(''), box1:+L[2].slice(187,198) / 100, w2:w.b1, ssnKept: JSON.stringify(usTax()).includes('98765432'), iris:usIrisCsv(2025).split('\n').length }; });
  ok(E.e1 === 1 && E.e2 === 0 && E.lens.join() === '512' && /^RARE(RW)+RTRF$/.test(E.types), 'EFW2: RA / RE / RW… / RT / RF, every record 512 characters; needs the BSO user ID');
  ok(Math.abs(E.box1 - E.w2) < 0.01 && !E.ssnKept, `EFW2 RW box 1 at positions 188–198 = W-2 box 1 (${E.box1}); SSNs are not stored`);
  ok(E.iris >= 3, 'IRIS 1099 upload CSV built');
  const A = await page.evaluate(() => { const a = usAca(2026); return { rows:a.rows.length, ale:a.ale, aff:a.A.aff, code:a.rows[0] && a.rows[0].m[11].l14 }; });
  ok(A.rows > 0 && A.aff === 9.96 && A.ale === false && A.code, 'ACA: 1095-C codes by month; 2026 affordability 9.96%; demo is not an ALE');
  // ---- GAAP engines
  for(const [vt, a] of [['rev','rev606'],['lease','lease842'],['sbc','sbc718'],['cecl','cecl']]){ await page.evaluate(v => { view = 'uscorp'; uscUi.vt = v; render(); }, vt); await page.waitForTimeout(120); await act(a); }
  const G = await page.evaluate(() => { const vs = state.vouchers.filter(v => v.us606 || v.us842 || v.us718 || v.us326), C = usCorp(), k1 = us606(C.rev[0], '2026-11-30'), L = C.leases.map(l => us842(l, '2026-11-30')), end = us842(C.leases[0], '2031-12-31'), K = usConsol();
    return { n:vs.length, bal:vs.every(v => Math.abs(v.entries.reduce((s, e) => s + e.dr - e.cr, 0)) < 0.01), k1:{ rec:k1.rec, billed:k1.billed, liab:k1.liab, asset:k1.asset }, cls:L.map(x => x.short ? 's' : x.fin ? 'f' : 'o').join(''), endL:end.L, endR:end.R,
      sbc:usSbcCum('2026-11-30'), posted:C.posted.sbc, cecl:usCecl('2026-11-30').diff, k:{ check:K.check, nci:K.tot.nci, gw:K.tot.gw, nciNi:K.nciNi, cta:K.tot.cta, eq:K.eqInc } }; });
  ok(G.n === 4 && G.bal, 'ASC 606 / 842 / 718 / 326 journals post and balance');
  ok(Math.abs(G.k1.rec - (900000 + 600000 * 23 / 36 + 240000)) < 1 && G.k1.billed === 1200000, `ASC 606: licence at a point in time, support ratably (23 of 36 months), services 80% complete → recognised ${G.k1.rec}`);
  ok(G.cls === 'ofs' && Math.abs(G.endL) < 1 && Math.abs(G.endR) < 1, 'ASC 842: office operating, forklifts finance (purchase option), short-term expensed; liability and ROU run to zero at the end');
  ok(G.sbc > 0 && Math.abs(G.posted - G.sbc) < 0.01, `ASC 718: stock comp ${G.sbc} recognised and posted to APIC`);
  ok(Math.abs(G.cecl) < 0.01, 'ASC 326: allowance trued up to the aging × loss-rate estimate');
  ok(Math.abs(G.k.check) < 1 && G.k.nci > 0 && G.k.gw > 0 && G.k.nciNi > 0 && G.k.eq === 240000, `consolidation balances: goodwill ${G.k.gw}, NCI ${G.k.nci}, NCI income ${G.k.nciNi}, equity-method income ${G.k.eq}, CTA ${G.k.cta}`);
  // ---- voucher calculator learns jurisdictions + categories
  const V = await page.evaluate(async () => { view = 'voucher'; vform = { type:'Sales', date:aiToday(), entries:[], narration:'' }; vform.ustc = null; render(); await new Promise(r => setTimeout(r, 50)); return { jur:!!document.getElementById('usCJur'), cat:!!document.getElementById('usCCat') }; });
  ok(V.jur && V.cat, 'sales voucher: city / ZIP jurisdiction and product category pickers');
  // ---- screens
  for(const [v, k, n] of [['ustax','intl','intl'],['ustax','credits','credits'],['ustax','sched','sched'],['uscorp','consol','consol'],['uscorp','lease','lease']]){ await page.evaluate(([v, k]) => { view = v; if(v==='ustax') usUi.vt = k; else uscUi.vt = k; render(); window.scrollTo(0, 0); }, [v, k]); await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/t_${n}.png` }); }
  await page.setViewportSize({ width:390, height:844 }); await page.evaluate(() => { view = 'ustax'; usUi.vt = 'intl'; render(); }); await page.waitForTimeout(200);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth); await page.screenshot({ path: OUT + '/t_mobile_intl.png' });
  ok(ov <= 400, 'phone width: no horizontal page scroll (' + ov + ')');
  const errs = errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
  ok(!errs.length, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`h76 USA round 2: ${pass} passed, ${fail} failed`); await browser.close(); process.exit(fail ? 1 : 0);
})();
