// h78 — United States round 4: owners, Form 4626, capital gains, methods, state detail, customs, sales-tax extras; timesheets & regular rate,
// CA overtime, NRAs / totalization / shadow payroll, payroll admin; ASC 606 / 340-40, 842 modifications / lessor / SLB, 718 conditions / ESPP,
// 715 / 470 / 810 / 330 / 740-270, direct cash flows, equity roll-forward and the 10-K / 10-Q pack.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out78'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  const U = await page.evaluate(() => ({ ca1:usHoursSplit([10,10,10,10,10,0,0], true), ca7:usHoursSplit([8,8,8,8,8,8,10], true), fl7:usHoursSplit([8,8,8,8,8,8,10], false),
    rr:(() => { const l = usRunLine({ freq:'weekly' }, { id:'t', usHourly:20, usState:'TX' }, { days:'10,10,10,10,10,0,0', ndb:100 }); return [l.reg, l.otPay, l.bonus, l.hrs, l.rr]; })(),
    caPrem:(() => { const l = usRunLine({ freq:'weekly' }, { id:'t', usHourly:20, usState:'CA' }, { days:'13,8,8,8,8,0,0', meal:1 }); return [l.reg, l.otPay, l.dt]; })(),
    tsr:usTsrMc({ S0:20, vol:45, r:4.2, T:3, th:0, thPay:50, tg:25, mx:60, mxPay:200 }), x715:us715({ pboBeg:1000, assetsBeg:800, service:50, disc:5, eroa:6, actualRet:40, contrib:30, benefits:20, actLoss:10, aociBeg:0 }),
    x470:us470({ carrying:1000, oldRate:1, oldPay:100, oldN:12, newPay:80, newN:12, fees:0, newRate:1 }), x810:[us810({ eqRisk:true, power:true, oblig:true }).cons, us810({ eqRisk:true, oblig:true }).cons, us810({ own:60 }).cons] }));
  ok(U.ca1.reg === 40 && U.ca1.ot === 10 && U.ca1.dt === 0, 'California: 10-hour days → 2 h a day at 1.5×');
  ok(U.ca7.reg === 40 && U.ca7.ot === 16 && U.ca7.dt === 2 && U.fl7.ot === 18 && U.fl7.dt === 0, `California 7th consecutive day (1.5× first 8, 2× beyond; 48 straight → 40): ${JSON.stringify(U.ca7)}; FLSA weekly only: ${JSON.stringify(U.fl7)}`);
  ok(U.rr.join() === '1000,110,100,50,22', 'FLSA regular rate includes the non-discretionary bonus: ($1,000 + $100) ÷ 50 h = $22 → OT premium $110');
  ok(U.caPrem[2] === 1 && U.caPrem[0] > 13 * 20 + 32 * 20, 'California 13-hour day → 1 h at 2×; missed meal period premium paid at the regular rate');
  ok(U.tsr > 0 && U.tsr < 40, 'TSR Monte Carlo gives a fair value per target unit: ' + U.tsr);
  ok(U.x715.int === 50 && U.x715.exp === 48 && U.x715.npbc === 52 && U.x715.funded === -240, 'ASC 715: service + interest − expected return = $52; funded status −$240');
  ok(U.x470.ext && U.x810.join() === 'true,false,true', 'ASC 470-50 10% test → extinguishment; ASC 810 VIE primary beneficiary / voting control');
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true };
    await ensureSkDemoCompany(); await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id === 'co_usdemo')))); tourStep = -1; modal = null;
    window.__dl = []; uaeDownload = (n, t) => window.__dl.push([n, t]); window.__pr = ''; printHTMLDocument = h => { window.__pr = h; }; });
  await page.waitForTimeout(400);
  const D = await page.evaluate(async () => { const out = { bad:[] };
    for(const [v, tabs, ui] of [['ustax', US_TABS, usUi], ['uscorp', USC_TABS.concat(US76_GAAP_TABS), uscUi]]) for(const [k] of tabs){ ui.vt = k; usUi.fy = '2025-01-01'; view = v; render(); await new Promise(r => setTimeout(r, 15)); if(/Could not build/.test(document.getElementById('app').textContent)) out.bad.push(v + ':' + k); }
    view = 'payroll'; payrollSubTab = 'statutory'; for(const [k] of US76_PTABS){ US76_UI.ptab = k; render(); await new Promise(r => setTimeout(r, 15)); if(/Could not build/.test(document.getElementById('app').textContent)) out.bad.push('pay:' + k); }
    const f = usFyList().find(x => x.start === '2025-01-01'), e = usCtEstimate(f); out.lines = e.h76.lines.map(l => [l[0], l[1]]);
    out.cap = usCapital(f).disallowed; out.m = usMethods(f); out.afsi = us4626(f);
    currentCompany.usEntity = 'scorp'; const O = usOwners(f); out.own = { n:O.rows.length, inc:O.inc, sum:Math.round(O.rows.reduce((a, r) => a + r.share, 0)) }; delete currentCompany.usEntity;
    const T = usTax(), im = usImport(T.imports[0], 2026); out.im = im; out.st = usStateMore(f); out.pl = [T.pl86.NY, T.pl86.FL];
    const e1 = { id:'nr', usFs:'single', usState:'TX', salary:{ basic:6000 } }, a = usPayCalc(e1, { basic:6000 }, '2026-03', { P:12, date:'2026-03-31' }), b = usPayCalc({ ...e1, usNra:true }, { basic:6000 }, '2026-03', { P:12, date:'2026-03-31' }), c = usPayCalc({ ...e1, usFicaEx:'fj' }, { basic:6000 }, '2026-03', { P:12, date:'2026-03-31' });
    out.nra = [a.us.fit, b.us.fit, c.us.ss, c.us.med, c.us.futa, c.net > a.net];
    return out; });
  ok(!D.bad.length, 'every tab renders: ' + D.bad.join(', '));
  ok(D.cap === 80000 && D.lines.some(l => /Net capital loss/.test(l[0]) && l[1] === 80000), 'corporate capital loss ($80,000) is not deductible and carries back 3 / forward 5');
  ok(D.m.m481 === 40000 && D.m.bonus === 50000 && D.lines.some(l => /§481\(a\)/.test(l[0])) && D.lines.some(l => /2½ months/.test(l[0])), '§481(a) +$160,000 spread over 4 years; $50,000 of bonuses unpaid at 2½ months added back');
  ok(D.afsi.afsi !== 0 && D.afsi.applies === false, `Form 4626 AFSI ${D.afsi.afsi}: not an applicable corporation`);
  ok(D.own.n >= 2 && Math.abs(D.own.sum - D.own.inc) <= 2, `S corporation: ${D.own.n} shareholders share ${D.own.inc} pro rata`);
  ok(Math.abs(D.im.duty - 314880) < 0.01 && D.im.mpf === 651.5 && Math.abs(D.im.hmf - 1025) < 0.01, 'customs: 3.4% MFN + 25% §301 + 10% IEEPA = $314,880; MPF capped at $651.50; HMF 0.125%');
  ok(D.pl[0].serv && D.st.fr.length === 0 && D.st.tbPct === 0, 'P.L. 86-272 flags; Texas has no throwback or net-worth tax');
  ok(D.nra[1] > D.nra[0] && D.nra[2] === 0 && D.nra[3] === 0 && D.nra[4] === 0 && D.nra[5], `nonresident alien withholding higher (${D.nra[0]} → ${D.nra[1]}); F-1 student exempt from FICA and FUTA`);
  const G = await page.evaluate(async () => { const C = usCorp(), T = usTax(), out = {}; US76_UI.asof = '2026-11-30';
    const k2 = C.rev.find(x => x.id==='k2'); out.tp = us606(k2, '2026-11-30').P.reduce((a, p) => a + p.alloc, 0);
    out.l1 = (() => { const X = us842(C.leases.find(x => x.id==='l1'), '2026-11-30'); return { remeas:X.remeas, L:X.L, n:X.n, end:us842(C.leases.find(x => x.id==='l1'), '2031-12-31').L }; })();
    out.espp = usEspp(C.espp[0], '2026-11-30'); out.sbcHas = usSbcCum('2026-11-30') > C.sbc.reduce((a, g) => a + us718(g, '2026-11-30').cum, 0);
    const g = { ...C.sbc[0], perf:'not' }; out.perf = us718(g, '2026-11-30').cum;
    const n0 = state.vouchers.length; await US76_ACT.ccPost(); await US76_ACT.lease842(); await US76_ACT.lessorPost(); await US76_ACT.penPost({ dataset:{ i:'0' } }); await US76_ACT.nrvPost(); await US76_ACT.intPost(); await US76_ACT.importPost({ dataset:{ id:T.imports[0].id } }); await US76_ACT.sbc718();
    const vs = state.vouchers.slice(n0); out.n = vs.length; out.bal = vs.every(v => Math.abs(v.entries.reduce((s, e) => s + e.dr - e.cr, 0)) < 0.01); out.nrv = -usBal('us_inv_res', '2026-12-31'); out.mod = vs.some(v => v.us842m);
    const f = usFyList().find(x => x.start === '2026-01-01'), D = usDirectCf(f), cash = d => usGroupBal(l => ['cash','bank'].includes(l.group), d); out.cf = [D.net, r2(cash(f.end) - cash(usAddDays(f.start, -1)))];
    const R = usEquityRf(f), Gq = usGaap(f); out.eq = [r2(R.e.cs + R.e.apic + R.e.re + R.e.aoci), Gq.now.eq];
    await US76_ACT.secPack({ dataset:{ k:'10-K' } }); out.pr = /Form 10-K/.test(window.__pr) && /Remaining performance obligations/.test(window.__pr);
    await US76_ACT.nhCsv(); await US76_ACT.garnCsv({ dataset:{ run:'' } }); out.dl = window.__dl.map(x => x[0]);
    return out; });
  ok(Math.abs(G.tp - (960000 + 24000)) < 1, 'ASC 606: $48,000 variable consideration constrained to 50% → transaction price $984,000');
  ok(G.l1.remeas > 0 && Math.abs(G.l1.end) < 1 && G.l1.n > 84, `ASC 842 modification: HQ lease extended — liability remeasured +${G.l1.remeas}; runs to zero over the new term (${G.l1.n} months)`);
  ok(G.espp.fv > 0.15 * 13.5 && G.sbcHas && G.perf === 0, `ESPP look-back fair value ${G.espp.fv}/share included in stock comp; performance award not probable → no expense`);
  ok(G.n >= 7 && G.bal && G.mod && Math.abs(G.nrv - 75000) < 0.01, `contract costs, lease remeasurement, lessor income, pension, NRV ($75,000), interim tax, customs and stock comp post balanced journals (${G.n})`);
  ok(Math.abs(G.cf[0] - G.cf[1]) < 1, `direct-method cash flow equals the change in cash (${G.cf.join(' / ')})`);
  ok(Math.abs(G.eq[0] - G.eq[1]) < 1, `equity roll-forward ends at balance-sheet equity (${G.eq.join(' / ')})`);
  ok(G.pr && G.dl.some(n => /garnishment/.test(n)), '10-K pack prints with notes; garnishment remittance / new-hire files build');
  for(const [v, k] of [['ustax','customs'],['ustax','adjust'],['uscorp','filing'],['uscorp','more']]){ await page.evaluate(([v, k]) => { view = v; if(v==='ustax'){ usUi.vt = k; usUi.fy = '2025-01-01'; } else { uscUi.vt = k; usUi.fy = '2026-01-01'; } render(); window.scrollTo(0,0); }, [v, k]); await page.waitForTimeout(150); await page.screenshot({ path:`${OUT}/t_${k}.png`, fullPage:true }); }
  await page.setViewportSize({ width:390, height:844 }); await page.evaluate(() => { view = 'ustax'; usUi.vt = 'customs'; render(); }); await page.waitForTimeout(150);
  ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 400, 'phone width: no horizontal page scroll');
  const errs = errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e)); ok(!errs.length, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`h78 USA round 4: ${pass} passed, ${fail} failed`); await browser.close(); process.exit(fail ? 1 : 0);
})();
