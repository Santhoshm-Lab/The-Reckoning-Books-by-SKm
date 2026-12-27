// h144 — every screen: each box to fill in has a name, nothing runs off the side at any width, buttons are big enough to press.
const { demos } = require('./demos'); const { counter } = require('./voucher-books'); const FILE = process.env.RB_FILE || process.argv[2]; const { ok, end } = counter();
const SIZES = [[320, 640], [390, 844], [844, 390], [768, 1024], [1024, 768], [1366, 768], [1440, 900], [2560, 1440]];
const look = async (co, sizes) => { const r = await demos(FILE, { viewport:{ width:sizes[0][0], height:sizes[0][1] } }); const o = { errors:r.errors, x:[] };
  for (const [w, h] of sizes) { await r.page.setViewportSize({ width:w, height:h }); o.x.push(await r.page.evaluate(async ([co, w]) => { if (!currentCompany || currentCompany.id !== co) await demo(co); const wide = [], small = [], bare = []; let n = 0;
    for (const v of ['dashboard', ...SIDEBAR_MODULE_ORDER, 'R:trialBalance', 'R:balanceSheet'].filter((x, i, a) => a.indexOf(x) === i)) { if (v[1] === ':') { view = 'reports'; reportsSelected = v.slice(2); render(); } else { reportsSelected = null; goToTab(v); } await wait(60); n++;
      if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) wide.push(v);
      document.querySelectorAll('#mainContent button').forEach(b => { const q = b.getBoundingClientRect(); if (q.width && q.height && getComputedStyle(b).display !== 'inline' && (q.height < 23.5 || q.width < 23.5)) small.push(v + ' ' + b.outerHTML.slice(0, 70)); });
      document.querySelectorAll('#mainContent :is(input,select,textarea)').forEach(e => { if (e.type !== 'hidden' && !e.hidden && e.getAttribute('aria-hidden') !== 'true' && !(e.labels && e.labels.length) && !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby') && !e.title) bare.push(v + ' ' + (e.id || e.className)); }); }
    return { w, n, wide, small:[...new Set(small.map(s => s.replace(/data-a=.*/, '')))].slice(0, 12), bare:bare.slice(0, 6) }; }, [co, w]).catch(e => ({ w, n:0, wide:[e.message], small:[], bare:[] }))); }
  await r.browser.close(); return o; };
Promise.all([look('co_skdemo', SIZES.slice(0, 3)), look('co_usdemo', SIZES.slice(3, 6)), look('co_demo', SIZES.slice(6))]).then(R => { const E = [];
  for (const r of R) { E.push(...r.errors); for (const x of r.x) { ok(() => x.n > 20 && !x.wide.length, `${x.w} px: no screen runs off the side`, x); ok(() => !x.bare.length, `${x.w} px: every box has a name`, x.bare); ok(() => !x.small.length, `${x.w} px: every button is at least 24 px`, x.small); } } end(E); });
