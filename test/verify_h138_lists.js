// h138 — the lists at the top of index.html: text sizes, corners, shadows, movement, layers and colours of the app come from them.
// New values typed by hand are refused: tools/style-limit.json holds the most that may exist, and it may only go down.
// Also: one way to write a date and one way to shorten an amount, for every country.
const fs = require('fs'), path = require('path'); const { open, sourceOf } = require('./harness'), { count } = require('../tools/style-count');
const FILE = process.env.RB_FILE || process.argv[2] || path.join(__dirname, '..', 'index.html');
let pass = 0, fail = 0; const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 900)); } };
(async () => {
  const src = sourceOf(FILE), now = count(src), max = require('../tools/style-limit.json');
  for(const k of Object.keys(max)) ok(now[k] <= max[k], `${k}: ${now[k]} in the styles, at most ${max[k]} allowed. Use a value from the lists at the top of index.html (tools/style-count.js --where shows the places)`, now.where[k]);
  ok(count('<style>.a{font-size:13.5px;border-radius:9px;box-shadow:0 1px 2px #123456;transition:color .37s}</style><body>').text===1, 'the counter sees a size outside the list');
  { const c = count('<style>.a{font-size:14px;border-radius:8px;box-shadow:var(--sh-menu);transition:color var(--d1)}</style><body>'); ok(!c.text && !c.corners && !c.shadows && !c.times, 'and lets the lists through', c); }
  for(const v of ['--sh-menu', '--sh-pop', '--d1', '--d2', '--d3', '--ease', '--z-bar', '--z-menu', '--info', '--gold-on']) ok(new RegExp(v + ':').test(src), 'the list names ' + v);

  const { browser, page, errors } = await open(FILE, { viewport:{ width:1360, height:900 }, secure:true }); await page.clock.setFixedTime(new Date('2026-12-23T09:00:00Z'));
  const r = await page.evaluate(async () => {
    __fsStore.users = { u1:{ id:'u1', name:'Asha', username:'asha', role:'user', plan:'paid', planExpiry:'2099-01-01' } }; currentUser = { ...__fsStore.users.u1 }; try{ localStorage.setItem('reckoningBooksBySKm:tourDone', '1'); }catch(e){}
    await ensureSkDemoCompany(); await loadFeatureFlags(); await loadCompanies(); const o = {};
    for(const id of ['co_skdemo', 'co_usdemo', 'co_demo', 'co_kedemo', 'co_ukdemo']){ const c = companies.find(x => x.id===id); await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null;
      const x = o[id] = { short:rbDate('2026-09-30', 'short'), full:rbDate('2026-09-30'), bad:rbDate('not a date'), none:rbDate(''), big:rbShort(134134940), neg:rbShort(-2996000), small:rbShort(940), old:[humanDate('2026-09-30'), fmtDateShort ? fmtDateShort('2026-09-30') : ''], small11:[] };
      for(const v of ['dashboard', 'voucher', 'daybook', 'ledgers', 'reports', 'parties', 'fos', 'cos']){ view = v; render(); for(const e of document.querySelectorAll('.rb-top *, #mainContent *')){ if(e.closest('svg') || !e.offsetWidth || ![...e.childNodes].some(n => n.nodeType===3 && n.data.trim())) continue; const z = parseFloat(getComputedStyle(e).fontSize); if(z < 11.99) x.small11.push(v + ' ' + String(e.className).slice(0, 30) + ' ' + z); } } }
    return o; });
  for(const id in r) ok(!r[id].small11.length, `${id}: no words under 12 px on the everyday screens`, r[id].small11.slice(0, 8));
  ok(r.co_skdemo.full==='30 Sep 2026' && r.co_demo.full==='30 Sep 2026' && r.co_ukdemo.full==='30 Sep 2026', 'dates are day, month, year', r); ok(r.co_usdemo.full==='Sep 30, 2026', 'in America the month comes first', r.co_usdemo.full);
  ok(r.co_skdemo.bad==='not a date' && r.co_skdemo.none==='', 'what is not a date stays as it is');
  ok(r.co_skdemo.old.join()==='30 September 2026,30 Sep 2026' && r.co_usdemo.old.join()==='September 30, 2026,Sep 30, 2026', 'the older helpers follow the same order', [r.co_skdemo.old, r.co_usdemo.old]);
  ok(r.co_skdemo.big==='₹13.41 Cr' && r.co_usdemo.big==='$134.13M' && /^AED\s?134\.13M$/.test(r.co_demo.big), 'short amounts use crore in India and million elsewhere', [r.co_skdemo.big, r.co_usdemo.big, r.co_demo.big, r.co_kedemo.big]);
  ok(/^−/.test(r.co_skdemo.neg) && /29\.96 L$/.test(r.co_skdemo.neg), 'a real minus sign', r.co_skdemo.neg);
  ok(!errors.length, 'no errors on the page', errors.slice(0, 3)); await browser.close();
  console.log(`h138 lists: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
