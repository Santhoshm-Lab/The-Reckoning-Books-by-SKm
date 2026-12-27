// Step 5G: every screen and tab fits its window, from a small phone to a wide monitor, also zoomed in, right to left and in long words.
const { demos } = require('./demos'); const path = require('path');
const FILE = path.resolve(process.env.RB_FILE || process.argv[2] || "index.html"); let pass = 0, fail = 0; const ok = (c, m, x) => { if (c) { pass++; console.log('  ok  ', m); } else { fail++; console.log('  FAIL', m, x ? JSON.stringify(x).slice(0, 900) : ''); } };
const SETS = [['320 px, Russian', 320, 'co_rudemo', 'ru'], ['390 px, Arabic', 390, 'co_demo', 'ar'], ['768 px, Arabic', 768, 'co_demo', 'ar'], ['683 px (1366 at 200% zoom)', 683, 'co_skdemo', 'en'], ['1024 px, Tamil', 1024, 'co_skdemo', 'ta'], ['1920 px', 1920, 'co_usdemo', 'en']];
async function one([name, w, co, lang]) {
  const r = await demos(FILE, { viewport: { width: w, height: 800 } });
  const x = await r.page.evaluate(async ([co, lang]) => {
    await demo(co); if (lang !== 'en') { rbSetLang(lang); await wait(700); } const F = {}, W = innerWidth; let n = 0;
    const seen = e => e.checkVisibility({ visibilityProperty: true }), held = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)) return true; return false; };
    const scan = k => { n++; const over = document.documentElement.scrollWidth - W; if (over > 1) F['page wider: ' + k] = over;
      for (const e of document.querySelectorAll('#mainContent :is(button,input,select,h1,h2,h3,p,td,th,a)')) { const b = e.getBoundingClientRect(); if (b.width && (b.right > W + 1 || b.left < -1) && seen(e) && !held(e)) F[k + ' | ' + e.tagName + ' ' + (e.innerText || '').slice(0, 30)] = [Math.round(b.left), Math.round(b.right)]; } };
    const tabs = () => [...document.querySelectorAll('#mainContent :is([role=tab],.vtype-tabs button,.mx-tab,.rb-tabs button)')].filter(e => !e.disabled);
    for (const v of ['dashboard', ...SIDEBAR_MODULE_ORDER].filter((x, i, a) => a.indexOf(x) === i && !isModuleHidden(x))) { goToTab(v); await wait(30); scan(v); const m = Math.min(tabs().length, 12); for (let i = 1; i < m; i++) { const t = tabs()[i]; if (t) { t.click(); await wait(20); scan(v + '#' + i); } } }
    return { n, F }; }, [co, lang]);
  await r.browser.close(); const f = Object.entries(x.F); ok(x.n > 80 && !f.length, `${name}: ${x.n} screens fit their window`, { n: x.n, faults: f.length, first: f.slice(0, 6) });
}
(async () => { const q = SETS.slice(); await Promise.all([0, 1, 2].map(async () => { while (q.length) await one(q.shift()); })); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); })().catch(e => { console.log('ERR', e.message.slice(0, 400)); process.exit(1); });
