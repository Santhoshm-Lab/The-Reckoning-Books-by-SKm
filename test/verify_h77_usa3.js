// h77 — United States round 3: §163(j), DRD, 1125-A / E, UNICAP, LIFO, §162(m) / §280G, UTPs, state modifications & NOLs, 1042 / FATCA,
// Pillar Two, E&P / PTEP, other 1099s; multi-state payroll, localities, CA / NJ / OR methods, state filings & RS files, W-2c / 941-X, RSU vest,
// fringes, 401(k) testing & 5500; ASC 805 / 350 / 815 / 820 / 360 / 450 / 280 / 260 and voucher currencies.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out77'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  const U = await page.evaluate(() => ({ nj:usStatePerPeriod('NJ', 8000, 12, {}), caLow:usStatePerPeriod('CA', 1400, 12, {}), ca:usStatePerPeriod('CA', 8000, 12, {}), or:usStatePerPeriod('OR', 8000, 12, {}), tx:usStatePerPeriod('TX', 8000, 12, {}),
    nol:[usStNolLimit('PA', 2025, 1000), usStNolLimit('PA', 2026, 1000), usStNolLimit('CA', 2025, 2e6), usStNolLimit('CA', 2025, 5e5), usStNolLimit('IL', 2025, 2e6), usStNolLimit('GA', 2025, 1000)],
    utp:usUtpCalc({ claimed:100, outcomes:'100:30,80:30,50:40' }), g280:us280g({ pay:900000, base:250000 }), dcf:usDcf({ cf:100, g:0, wacc:10, tg:0 }), s350:us350({ gw:500, carrying:3000, fv:2700 }), i360:us360({ carrying:1000, undisc:900, fv:700 }),
    p2:usP2({ p2inc:20e6, p2tax:2e6, p2pay:10e6, p2tan:10e6, p2rev:100e6 }, 2027), parse:usParseSplit('ny:60, NJ:40,ZZ:5') }));
  ok(Math.abs(U.nj - 366.67) < 0.01, 'New Jersey NJ-WT table A: $96,000 a year single → $366.67 a month (got ' + U.nj + ')');
  ok(U.caLow === 0 && U.ca > 0 && U.tx === 0, `California DE 44 Method B: low-income exemption (0 on $16,800), ${U.ca} on $8,000 a month`);
  ok(Math.abs(U.or - 568.89) < 0.02, 'Oregon formula with federal tax subtraction (got ' + U.or + ')');
  ok(U.nol.join() === '400,500,0,500000,500000,800', 'state NOL limits: PA 40% → 50% (2026), CA suspended at $1M+, IL $500k cap, others 80%: ' + U.nol.join());
  ok(U.utp.rec === 80 && U.utp.utb === 20, 'ASC 740-10: largest amount over 50% cumulative probability recognised (80 of 100)');
  ok(U.g280.hit && U.g280.excess === 650000 && U.g280.excise === 130000, '§280G: 3× base test, excess over 1× base, 20% excise');
  ok(Math.abs(U.dcf - 1000) < 0.5 && U.s350.imp === 300 && U.i360.loss === 300, 'DCF perpetuity check; ASC 350 one-step impairment (capped at goodwill); ASC 360 two-step loss');
  ok(U.p2.etr === 10 && U.p2.topPct === 5 && U.p2.top > 0 && !U.p2.safe, `Pillar Two: ETR 10% → 5% top-up on income over the carve-out (${U.p2.top})`);
  ok(JSON.stringify(U.parse) === '[["NY",60],["NJ",40]]', 'work-split parsing ignores unknown states');
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true };
    await ensureSkDemoCompany(); await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id === 'co_usdemo')))); tourStep = -1; modal = null; });
  await page.waitForTimeout(400);
  const D = await page.evaluate(async () => { const out = { bad:[] };
    for(const [v, tabs, ui] of [['ustax', US_TABS, usUi], ['uscorp', USC_TABS.concat(US76_GAAP_TABS), uscUi]]) for(const [k] of tabs){ ui.vt = k; usUi.fy = '2025-01-01'; view = v; render(); await new Promise(r => setTimeout(r, 15)); if(/Could not build/.test(document.getElementById('app').textContent)) out.bad.push(v + ':' + k); }
    view = 'payroll'; payrollSubTab = 'statutory'; for(const [k] of US76_PTABS){ US76_UI.ptab = k; render(); await new Promise(r => setTimeout(r, 15)); if(/Could not build/.test(document.getElementById('app').textContent)) out.bad.push('pay:' + k); }
    const f = usFyList().find(x => x.start === '2025-01-01'), e = usCtEstimate(f); out.lines = (e.h76 || {}).lines.map(l => l[0]);
    const T = usTax(), k = f.start; T.j163[k] = { gr:50e6, bieAdj:3000000 }; const J = us163j(f); out.j = { small:J.small, lim:J.limit, dis:J.disallowed, ok:Math.abs(J.disallowed - (J.bie + J.cf - J.limit)) < 0.01 }; const e2 = usCtEstimate(f); out.jLine = e2.h76.lines.some(l => /163\(j\)/.test(l[0]) && l[1] > 0); delete T.j163[k];
    out.fp = T.fpay.map(x => us1042Row(x, 2025)).map(r => [r.rate, r.wh]);
    const E = usEandP(f); out.ep = E.map(x => [x.fromPtep, x.from245]);
    out.ca = e.stateTax.find(s => s.code==='CA'); out.ca = out.ca && { bonusAdd:out.ca.mods.bonusAdd, dec:out.ca.mods.dec, form:out.ca.form };
    const A = us805(usCorp().acqs[0], '2025-12-31'); out.gw = A.gw; out.dtl = A.dtl;
    return out; });
  ok(!D.bad.length, 'every tab renders: ' + D.bad.join(', '));
  ok(['Dividends-received deduction','§162(m)'].every(t => D.lines.some(l => l.includes(t))), 'DRD and §162(m) flow into Form 1120');
  ok(D.j.small === false && D.j.dis > 0 && D.j.ok && D.jLine, `§163(j): over the gross-receipts test, interest above interest income + 30% ATI disallowed (${D.j.dis}) and added back`);
  ok(D.fp.join('|') === '0,0|0,0|30,9000', '1042: German royalty treaty 0%, services abroad not US-source, no W-8 → 30%');
  ok(D.ep[0][0] === 400000 && D.ep[0][1] === 0, 'CFC distribution comes out of previously taxed earnings first (§959)');
  ok(D.ca && D.ca.dec && D.ca.bonusAdd > 0 && /Form 100/.test(D.ca.form), `California decouples from bonus depreciation (add-back ${D.ca && D.ca.bonusAdd}); Form 100`);
  ok(Math.abs(D.gw - 2585300) < 1 && Math.abs(D.dtl - 615300) < 1, `ASC 805: GridSense goodwill ${D.gw} after a $615,300 DTL on the stock-deal step-up`);
  // ---- payroll
  const P = await page.evaluate(async () => { const T = usTax(), E = state.employees.filter(e => !e.exitDate), out = {};
    const base = { id:'zz', usFs:'single', usState:'NY', salary:{ basic:8000 } }, calc = x => usPayCalc({ ...base, ...x }, { basic:8000 }, '2026-03', { P:12, date:'2026-03-31' }).us;
    const a = calc({}), b = calc({ usResState:'NJ' }), c = calc({ usState:'PA', usResState:'NJ', usRecip:true }), d = calc({ usState:'OH', usLocal:'dub', usLocRes:'cmh' }), g = calc({ usState:'PA', usPaRes:1, usPaNr:1.5 });
    out.multi = { ny:a.sit, resNJ:b.sitBy, recip:c.sitBy, oh:d.loc, pa:g.loc };
    view = 'payroll'; payrollSubTab = 'statutory'; US76_UI.ptab = 'runs'; render();
    document.getElementById('u76RunFreq').value = 'biweekly'; await US76_ACT.runNew(); const r = T.runs[T.runs.length - 1]; await US76_ACT.runPost({ dataset:{ run:r.id } });
    const v = state.vouchers.find(x => x.id===r.posted); out.run = { posted:!!v, bal: v ? Math.round(v.entries.reduce((s, e) => s + e.dr - e.cr, 0) * 100) : null, imp:r.tot.imp, gross:r.tot.gross };
    const W = usW2((r.payDate || '2026').slice(0, 4)); out.c = (W.find(w => w.e.id===E[0].id) || {}).c; out.b10 = (W.find(w => w.e.id===E[1].id) || {}).b10;
    const ev = usRsuEvents(2026); out.ev = ev.length; const done = ev.filter(x => x.date <= aiToday()); if(done[0]){ T.rsuPx[done[0].g.id + '|2026'] = 15; const ev2 = usRsuEvents(2026).find(x => x.key===done[0].key); await US76_ACT.rsuPost({ dataset:{ y:'2026', key:ev2.key } }); const rr = T.runs.find(x => x.rsuKey===ev2.key), vv = rr && state.vouchers.find(x => x.id===rr.posted); out.rsu = { posted:!!vv, bal: vv ? Math.round(vv.entries.reduce((s, e) => s + e.dr - e.cr, 0) * 100) : null, val:ev2.value, fit:rr && rr.lines[0].calc.us.fit, k:rr && rr.lines[0].calc.us.k401 }; }
    await US76_ACT.w2snap({ dataset:{ y:'2026' } }); const snapN = T.w2snap[2026].length; await US76_ACT.runNew(); const r2_ = T.runs[T.runs.length - 1]; await US76_ACT.runPost({ dataset:{ run:r2_.id } }); US76_UI.ptab = 'fix'; render(); out.w2c = document.querySelectorAll('.u76-t tbody tr').length > 0 && /Previously reported/.test(document.getElementById('app').textContent) && snapN > 0;
    const ssns = {}; usW2(2025).forEach((w, i) => { ssns[w.e.id] = '91122334' + i; }); T.efw2.user = 'AB12CD34'; const F = usStateW2File(2025, 'CA', ssns); out.rs = { lens:F.lens, n:F.n, rv:/\r\nRV/.test(F.text) };
    const X = usPlanTest(2025); out.plan = { rows:X.rows.length, form:X.form, adp:[X.adpH, X.adpN, X.adpLim] };
    return out; });
  console.log('OH/PA', P.multi.oh, P.multi.pa); ok(P.multi.ny > 0 && P.multi.resNJ && P.multi.resNJ.NY > 0 && P.multi.resNJ.NJ >= 0 && P.multi.recip && P.multi.recip.NJ > 0 && !P.multi.recip.PA, `multi-state: NY work + NJ resident credit ${JSON.stringify(P.multi.resNJ)}; PA–NJ reciprocity withholds NJ only`);
  ok(Math.abs(P.multi.oh - 200) < 0.01 && Math.abs(P.multi.pa - 120) < 0.01, `Ohio resident Columbus 2.5% less Dublin 2.0% credit → $40 on top of Dublin’s $160; PA Act 32 higher rate 1.5% → $120`);
  ok(P.run.posted && P.run.bal === 0 && P.run.imp > 0, `pay run with imputed fringe income (${P.run.imp}) posts a balanced journal`);
  ok(P.c > 0 && P.b10 > 0, `W-2 box 12 C group-term life ${P.c}, box 10 dependent care ${P.b10}`);
  ok(!P.rsu || (P.rsu.posted && P.rsu.bal === 0 && Math.abs(P.rsu.fit - P.rsu.val * 0.22) < 1 && P.rsu.k === 0), `RSU vest: ${P.ev} events; supplemental 22%, no 401(k) deferral, net-settlement journal balances ${JSON.stringify(P.rsu)}`);
  ok(P.w2c, 'W-2s saved as filed; later payroll shows W-2c differences');
  ok(P.rs.lens.join() === '512' && P.rs.n > 0 && P.rs.rv, `California W-2 file: RS records for ${P.rs.n} employees + RV total, all 512 characters`);
  ok(P.plan.rows > 0 && /5500-SF/.test(P.plan.form), `401(k) ADP ${P.plan.adp.join(' / ')}; ${P.plan.form}`);
  // ---- GAAP postings
  const G = await page.evaluate(async () => { const C = usCorp(), out = {}; US76_UI.asof = '2026-11-30';
    await US76_ACT.acqPost({ dataset:{ id:C.acqs[0].id } }); await US76_ACT.amortPost(); await US76_ACT.gwPost(); await US76_ACT.derivPost(); await US76_ACT.impPost(); await US76_ACT.utpPost();
    const tags = ['us805','us805a','us815','us360']; const vs = state.vouchers.filter(v => tags.some(t => v[t]) || /ASC 740-10/.test(v.narration || '')); out.n = vs.length; out.bal = vs.every(v => Math.abs(v.entries.reduce((s, e) => s + e.dr - e.cr, 0)) < 0.01);
    out.fwd = us815(C.derivs[1]).fv; out.utb = -usBal('us_utb', aiToday()); out.cont = -usBal('us_conting', aiToday()); out.imp = usBal('us_impair', aiToday());
    const f = usFyList().find(x => x.start === '2026-01-01'), e = usCtEstimate(f); out.lines = e.h76.lines.map(l => l[0]);
    const sg = usSegments(f); out.seg = { n:sg.L.length, rev:sg.totRev }; const X = usEps(f); out.eps = { b:X.b, d:X.d, inc:X.inc.length, dil:X.diluted >= X.basic };
    state.vouchers.push({ id:'fxt1', date:'2026-10-01', type:'Sales', currency:'EUR', fxRate:1.10, foreignAmount:1000, narration:'EUR sale', entries:[{ ledgerId:state.ledgers.find(l => l.group==='sundeb').id, dr:1100, cr:0 }, { ledgerId:state.ledgers.find(l => usBucket(l)==='sales').id, dr:0, cr:1100 }], createdAt:'x' });
    const a = usFxVouchers('2026-11-30').find(z => z.ccy==='EUR'); out.fx1 = a && a.d; await US76_ACT.fxV(); const b = usFxVouchers('2026-11-30').find(z => z.ccy==='EUR'); out.fx2 = b && b.d;
    return out; });
  ok(G.n >= 5 && G.bal, `ASC 805 / 350 / 815 / 360 / 450 / 740-10 journals post and balance (${G.n})`);
  ok(Math.abs(G.fwd + 20000 / (1 + 0.045 * 3 / 12)) < 50 && G.fwd < 0, 'FX forward (sell EUR at 1.12, forward 1.17) is a liability: ' + G.fwd);
  ok(Math.abs(G.utb - 94495) < 2000 && G.cont === 175000 && G.imp === 490000, `UTB liability ${G.utb}; warranty accrual $175,000; Building B impairment $490,000`);
  ok(['Impairment losses','loss contingencies','derivative'].every(t => G.lines.some(l => l.toLowerCase().includes(t.toLowerCase()))), 'impairment, contingency and derivative differences flow to Form 1120 / M-3');
  ok(G.seg.n >= 1 && G.seg.rev > 0 && G.eps.inc >= 1 && G.eps.dil, `segments built (${G.seg.n}); diluted EPS ${G.eps.d} with ${G.eps.inc} instruments`);
  ok(Math.abs(G.fx1 - 60) < 0.01 && Math.abs(G.fx2) < 0.01, 'EUR voucher at 1.10 remeasured at 1.16 → $60 unrealised gain posted, then nil');
  for(const [v, k] of [['ustax','deduct'],['ustax','foreign'],['uscorp','ma'],['uscorp','seg']]){ await page.evaluate(([v, k]) => { view = v; if(v==='ustax'){ usUi.vt = k; usUi.fy = '2025-01-01'; } else uscUi.vt = k; render(); window.scrollTo(0,0); }, [v, k]); await page.waitForTimeout(150); await page.screenshot({ path:`${OUT}/t_${k}.png`, fullPage:true }); }
  await page.evaluate(() => { view = 'payroll'; payrollSubTab = 'statutory'; US76_UI.ptab = 'multi'; render(); }); await page.waitForTimeout(150); await page.screenshot({ path:`${OUT}/t_pay_multi.png`, fullPage:true });
  await page.setViewportSize({ width:390, height:844 }); await page.evaluate(() => { view = 'ustax'; usUi.vt = 'deduct'; render(); }); await page.waitForTimeout(150);
  ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 400, 'phone width: no horizontal page scroll');
  const errs = errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e)); ok(!errs.length, 'no console errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`h77 USA round 3: ${pass} passed, ${fail} failed`); await browser.close(); process.exit(fail ? 1 : 0);
})();
