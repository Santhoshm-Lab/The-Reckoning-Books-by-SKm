// h132 — the login page: a turning globe with the 11 countries and a short entrance, without getting in the way of logging in.
// Run: RB_FILE=/path/index.html node test/verify_h132_login_motion.js
const { open } = require('./harness');
const FILE = process.argv[2] || process.env.RB_FILE || require('path').join(__dirname, '..', 'index.html');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const PC = { viewport:{ width:1366, height:760 } }, PH = { viewport:{ width:390, height:780 }, ctx:{ isMobile:true, hasTouch:true } };
const show = (p, mode) => p.evaluate(m => { lmS.seen = 0; currentUser = null; screen = 'login'; authMode = m || 'login'; renderLogin(); }, mode);
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const pic = p => p.evaluate(() => { const c = document.querySelector('.lm-cv'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0, n = 0; for (let i = 3; i < d.length; i += 4) { if (d[i]) n++; h = (h * 31 + d[i] + d[i - 1]) | 0; } return { h, n }; });

async function desktop() {
  const { browser, page, errors } = await open(FILE, PC); await show(page);
  ok(await page.evaluate(() => document.querySelector('.fx-login').classList.contains('lm-in')), 'the page comes in with movement');
  await page.fill('#authUsername', 'meena'); await page.waitForTimeout(2000);
  ok(await page.inputValue('#authUsername') === 'meena', 'typing works from the first moment and stays');
  ok(await page.evaluate(() => { const n = fdCounts(); return !document.querySelector('.lm-in') && [...document.querySelectorAll('.fd-stats b')].map(b => +b.textContent).join() === [n.mods, n.feats, n.cc, n.ai, n.vt].join(); }), 'the numbers end at the right values');
  const a = await pic(page); await page.waitForTimeout(400); const b = await pic(page); ok(a.n > 500 && a.h !== b.h, 'the globe turns');
  ok(await page.evaluate(() => { const c = document.querySelector('.lm-cv'), s = document.querySelector('.fx-secure'), y = Math.round((s.offsetTop + s.offsetHeight + 1) * c.height / c.clientHeight), d = c.getContext('2d').getImageData(0, 0, c.width, y).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 12) return false; return true; }), 'nothing is drawn behind the form');
  ok(await page.evaluate(() => document.elementFromPoint(...(r => [r.x + r.width / 2, r.y + r.height / 2])(document.getElementById('authSubmitBtn').getBoundingClientRect())).id === 'authSubmitBtn'), 'the Log In button can be pressed');
  const all = await page.evaluate(() => { lmS.stop(); const names = {}, c = document.createElement('canvas'); c.style.cssText = 'position:fixed;left:0;top:0;width:546px;height:760px'; document.body.appendChild(c); const x = c.getContext('2d'), f = x.fillText; let over = 0, box = []; x.fillText = function (t, X, Y) { const w = x.measureText(t).width + 18; if (box.some(o => Math.abs(o[0] - X) < (o[2] + w) / 2 && Math.abs(o[1] - Y) < 20)) over++; box.push([X, Y, w]); names[t] = (names[t] || 0) + 1; return f.apply(this, arguments); }; let ms = performance.now(), n = 0; for (const turn of [0, 1]) for (let lo = 100; lo > -260; lo -= 4) { box = []; lmS.turn = turn; lmS.lon = lo < -180 ? lo + 360 : lo; lmDraw(c, 5, true, 624); n++; } ms = (performance.now() - ms) / n; c.remove(); lmS.turn = 0; lmStart(); return { names:Object.keys(names).sort(), over, ms }; });
  ok(all.names.length === 11 && await page.evaluate(() => LX_COUNTRIES.length === LM_CC.length), 'all 11 countries come by on a laptop: ' + all.names); ok(!all.over, 'no two names lie on each other'); console.log(`  one picture of the globe: ${all.ms.toFixed(1)} ms`);
  ok(await page.evaluate(() => { authError = 'Wrong password'; renderLogin(); return !document.querySelector('.lm-in') && document.querySelectorAll('.lm-cv').length === 1 && document.querySelectorAll('.lm-pause').length === 1; }), 'a wrong password does not play the entrance again');
  await page.click('.lm-pause'); await page.waitForTimeout(150); const p1 = await pic(page); await page.waitForTimeout(400); const p2 = await pic(page);
  ok(p1.h === p2.h && p1.n > 500 && await page.evaluate(() => /Start/.test(document.activeElement.getAttribute('aria-label')) && !document.querySelector('.lm-on') && !lmS.raf), 'pause stops everything and the globe stays visible');
  await page.evaluate(() => renderLogin()); ok(await page.evaluate(() => lmOff() && !lmS.raf), 'pause is remembered'); await page.click('.lm-pause'); await page.waitForTimeout(400); ok(await page.evaluate(() => !lmOff() && !!lmS.raf), 'and it can be started again');
  await page.evaluate(() => { lmS.used = performance.now() - 181000; }); await page.waitForTimeout(150); ok(await page.evaluate(() => !lmS.raf), 'it rests when nobody is there'); await page.mouse.move(300, 300); await page.waitForTimeout(100); ok(await page.evaluate(() => !!lmS.raf), 'and goes on when someone comes back');
  await page.setViewportSize({ width:800, height:760 }); await page.waitForTimeout(200); ok(await page.evaluate(() => !!document.querySelector('.fx-brand .lm-cv') && document.querySelectorAll('.lm-cv').length === 1), 'a narrower window moves the globe to the green band'); await page.setViewportSize(PC.viewport);
  await page.evaluate(() => { screen = 'landing'; renderLanding(); }); await page.waitForTimeout(200); ok(await page.evaluate(() => !lmS.raf && !lmS.stop && !document.querySelector('.lm-cv')), 'it ends when the page is left');
  ok(!clean(errors).length, 'desktop: no errors ' + clean(errors).slice(0, 2)); await browser.close();
}
async function calm() { // devices that ask for less motion
  const { browser, page, errors } = await open(FILE, { ...PC, ctx:{ reducedMotion:'reduce' } }); await show(page); await page.waitForTimeout(200); const a = await pic(page); await page.waitForTimeout(300); const b = await pic(page);
  ok(a.h === b.h && a.n > 500 && await page.evaluate(() => !document.querySelector('.lm-in,.lm-on') && !document.querySelector('.lm-pause').offsetParent), 'the page stands still when the device asks for less motion'); ok(!clean(errors).length, 'calm: no errors'); await browser.close();
}
async function sizes() {
  for (const [n, dev, mini] of [['laptop 1280×600', { viewport:{ width:1280, height:600 } }], ['big 1920×1080', { viewport:{ width:1920, height:1080 } }], ['phone 390×780', PH, 2], ['phone 390×844', { ...PH, viewport:{ width:390, height:844 } }, 4], ['small phone 360×640', { ...PH, viewport:{ width:360, height:640 } }, 0]]) {
    const { browser, page, errors } = await open(FILE, dev);
    for (const lang of ['en', 'ta', 'hi']) for (const m of ['login', 'signup']) { await page.evaluate(l => { rbLang = l; rbTrMap = null; rbTrStart(); }, lang); await show(page, m); await page.waitForTimeout(120);
      const r = await page.evaluate(() => { const c = document.querySelector('.login-card'), s = document.querySelector('.fd-strip'), L = [...document.querySelectorAll('.fd-mini li')].filter(e => e.offsetHeight); return { h:document.documentElement.scrollHeight - innerHeight, w:document.documentElement.scrollWidth - innerWidth, c:c.scrollHeight - c.clientHeight, mini:L.length, low:L.length ? Math.max(...L.map(e => e.getBoundingClientRect().bottom)) - s.getBoundingClientRect().top : -1, cv:document.querySelectorAll('.lm-cv').length }; });
      ok(r.h <= 1 && r.w <= 1 && r.cv === 1 && (lang !== 'en' || r.c <= 1), `${n} ${lang} ${m}: no scrolling ` + JSON.stringify(r)); if (lang === 'en' && m === 'login' && mini !== undefined) ok(r.mini === mini && r.low <= 0, `${n}: the small cards are not cut off ` + JSON.stringify(r)); }
    ok(!clean(errors).length, `${n}: no errors ` + clean(errors).slice(0, 2)); await browser.close();
  }
}
(async () => { await Promise.all([desktop, calm, sizes].map(f => f().catch(e => ok(false, `${f.name} stopped: ${String(e.message).split('\n')[0]}`)))); console.log(`h132 login motion: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); })();
