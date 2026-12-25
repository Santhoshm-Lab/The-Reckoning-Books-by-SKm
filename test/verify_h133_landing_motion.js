// h133 — landing page: a turning globe with a small bill, the six parts with real screens, movement while scrolling. Run: RB_FILE=/path/index.html node test/verify_h133_landing_motion.js
const { open } = require('./harness'), fs = require('fs'), path = require('path');
const FILE = process.env.RB_FILE || path.join(__dirname, '..', 'index.html');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource|landing-(video|screens)/i.test(e));
const land = (p, k = 'in', o = {}) => p.evaluate(([k, o]) => { if (o.dark) document.documentElement.setAttribute('data-theme', 'dark'); if (o.lang) { rbLang = o.lang; rbTrStart(); } lnS.seen = false; lnS.picked = ''; localStorage.setItem('rb_landing_country', k); landingCountry = null; currentUser = null; screen = 'landing'; renderLanding(); }, [k, o]);
const pic = p => p.evaluate(() => { const c = document.querySelector('.ln-cv'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0, n = 0; for (let i = 3; i < d.length; i += 4) { if (d[i]) n++; h = (h * 31 + d[i - 1] + d[i - 2] * 3 + d[i]) | 0; } return { h, n }; });
const bill = p => p.evaluate(() => document.getElementById('lnBill').innerText.replace(/\s+/g, ' '));
async function desktop() {
  const { browser, page, errors } = await open(FILE, { viewport: { width: 1366, height: 768 } }); await land(page); await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.querySelector('.landing-page').classList.contains('ln-in') && document.querySelectorAll('.ln-w').length > 10), 'the page comes in with movement');
  ok(/^🇮🇳 ?India Sample|India Sample/.test(await bill(page)) && /₹1,00,000 CGST 9% ₹9,000 SGST 9% ₹9,000 Total ₹1,18,000/.test(await bill(page)), 'the bill starts on the visitor’s country and adds up: ' + await bill(page));
  const a = await pic(page); await page.waitForTimeout(400); const b = await pic(page); ok(a.n > 5000 && a.h !== b.h, 'the globe is drawn and turns');
  ok(await page.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(); return r('#landingHeroSignupBtn').bottom < innerHeight && r('#lxSwitchHero').bottom < innerHeight && r('#lxSwitchHero').height < 50 && r('.ln-bill').left > r('.landing-hero-ctas .btn.secondary').right && document.documentElement.scrollWidth <= innerWidth; }), 'the button, the globe and all countries in one row are on the first screen, nothing overlaps');
  await page.waitForTimeout(4200);
  ok(!/India/.test(await bill(page)) && await page.evaluate(() => !document.querySelector('.ln-in') && lnS.k !== 'in' && document.querySelector('.ln-here').dataset.lxCountry === lnS.k && lxCountry().k === 'in' && localStorage.getItem('rb_landing_country') === 'in' && document.querySelector('#lxSwitchHero .is-on').dataset.lxCountry === 'in'), 'the globe travels on by itself, but the visitor’s own country stays chosen: ' + await bill(page));
  await page.click('#lxSwitchHero [data-lx-country="gb"]'); await page.waitForTimeout(1500); const g = await bill(page);
  ok(/UK Sample Consulting services £1,000 VAT 20% £200 Total £1,200/.test(g) && await page.evaluate(() => Math.abs(lnS.lon + .1) < 1 && Math.abs(lnS.lat - 51.5) < 1), 'a press on UK turns the globe there and shows its bill: ' + g);
  await page.evaluate(() => { lnS.at -= 9; }); await page.waitForTimeout(500); ok(await page.evaluate(() => lnS.k === 'gb' && !lnS.tour), 'after a press it stays on that country');
  // every country: a place on the globe and a bill that adds up
  const all = await page.evaluate(() => LX_COUNTRIES.map(c => { const d = document.createElement('div'); d.innerHTML = lnBillHtml(c.k); const v = [...d.querySelectorAll('p b')].map(b => Math.round(Number(b.textContent.replace(/^[^\d]*/, '').replace(/,/g, '')) * 100)); return { k: c.k, place: !!lnPlace(c.k), sum: v.slice(0, -1).reduce((s, x) => s + x, 0) === v[v.length - 1], n: v.length, t: d.textContent }; }));
  ok(all.length === 11 && all.every(x => x.place && x.sum && x.n >= 3), 'all 11 countries are on the globe and every bill adds up: ' + all.filter(x => !x.place || !x.sum).map(x => x.k).join());
  ok(!all.some(x => /ZATCA|FATOORA|e-?invoice/i.test(x.t)), 'the bill makes no e-invoicing promise');
  // pause, remembered; rest
  await page.click('.ln-pause'); await page.waitForTimeout(150); const p1 = await pic(page); await page.waitForTimeout(400); const p2 = await pic(page);
  ok(p1.h === p2.h && p1.n > 5000 && await page.evaluate(() => /Start/.test(document.activeElement.getAttribute('aria-label')) && lmOff() && !lnS.raf && !document.querySelector('.ln-play')), 'pause stops everything and is remembered');
  await page.click('#lxSwitchHero [data-lx-country="ke"]'); await page.waitForTimeout(150); ok(/Kenya/.test(await bill(page)), 'a country can still be chosen while paused'); await page.click('.ln-pause'); await page.waitForTimeout(200); ok(await page.evaluate(() => !lmOff() && !!lnS.raf), 'and it can be started again');
  await page.evaluate(() => { lnS.used = performance.now() - 181000; }); await page.waitForTimeout(150); ok(await page.evaluate(() => !lnS.raf), 'it rests when nobody is there'); await page.mouse.move(300, 300); await page.waitForTimeout(80); ok(await page.evaluate(() => !!lnS.raf), 'and wakes up again');
  // the six parts
  await page.evaluate(() => document.getElementById('features').scrollIntoView({ behavior: 'instant' })); await page.waitForTimeout(500); ok(await page.evaluate(() => !lnS.raf), 'the globe rests while it is off the screen');
  const part = () => page.evaluate(() => ({ on: [...document.querySelectorAll('.ln-part')].findIndex(p => p.classList.contains('is-on')), shot: [...document.querySelectorAll('.ln-shot')].findIndex(p => p.classList.contains('is-on')), h: document.getElementById('features').offsetHeight, wait: document.querySelector('.ln-tour').classList.contains('ln-wait') }));
  await page.mouse.move(5, 300); const s0 = await part(); await page.waitForTimeout(5400); const s1 = await part(); ok(s0.on === 0 && s1.on === 1 && s1.shot === 1 && s0.h === s1.h && !s0.wait, 'the next part opens by itself and the page does not jump: ' + JSON.stringify([s0, s1]));
  await page.click('[data-ln-part="5"]'); await page.waitForTimeout(5400); const s2 = await part(); ok(s2.on === 5 && s2.shot === 5 && s2.h === s0.h && await page.evaluate(() => document.querySelector('[data-ln-part="5"]').getAttribute('aria-expanded') === 'true' && document.querySelectorAll('#features [aria-expanded="true"]').length === 1 && getComputedStyle(document.getElementById('lnMore5')).visibility === 'visible' && getComputedStyle(document.getElementById('lnMore0')).visibility === 'hidden'), 'a press opens a part and it stays open');
  const pics = await page.evaluate(() => [...document.querySelectorAll('.ln-shot img')].map(i => [i.getAttribute('src'), i.alt, i.loading])); ok(pics.length === 6 && pics.every(q => q[1].length > 10 && q[2] === 'lazy' && /^\/landing-screens\/[a-z]+\.webp$/.test(q[0])), 'six pictures with words for screen readers') ;
  ok(await page.evaluate(() => !document.getElementById('whats-new') && document.documentElement.scrollHeight < 10800), 'the page is shorter than before');
  await page.evaluate(() => renderLanding()); ok(await page.evaluate(() => !document.querySelector('.ln-on,.ln-in') && document.querySelectorAll('.ln-pause').length === 1 && document.querySelectorAll('.ln-cv').length === 1), 'drawn again: no second entrance and only one globe');
  await page.evaluate(() => { screen = 'login'; authMode = 'login'; renderLogin(); }); await page.waitForTimeout(200); ok(await page.evaluate(() => !document.querySelector('.ln-cv') && (!lnS.raf || !lnS.stop) && !!document.querySelector('.lm-cv')), 'it ends when the page is left, and the login globe works'); await page.waitForTimeout(200); ok(await page.evaluate(() => !lnS.raf), 'nothing keeps running');
  ok(clean(errors).length === 0, 'computer: no errors ' + clean(errors).slice(0, 2).join(' | ')); await browser.close();
}
async function first() { // a first visit: everything that comes in while scrolling must end up visible, also when a country is chosen on the way
  for (const pick of [false, true]) {
    const { browser, page, errors } = await open(FILE, { viewport: { width: 1366, height: 768 } }); await land(page); await page.waitForTimeout(300); if (pick) await page.click('#lxSwitchHero [data-lx-country="gb"]');
    const hid = () => page.evaluate(() => [...document.querySelectorAll('.ln-up,.landing-section h2 .ln-w')].filter(e => e.offsetParent && +getComputedStyle(e).opacity < .95).length), before = await hid();
    await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 600) { scrollTo({ top: y, behavior: 'instant' }); await new Promise(r => setTimeout(r, 90)); } }); await page.waitForTimeout(1500); const after = await hid();
    ok(before > 15 && after === 0 && await page.evaluate(() => document.querySelector('.landing-page').classList.contains('ln-on')), `first visit${pick ? ', country chosen' : ''}: parts come in and all end up visible (${before} → ${after})`);
    ok(clean(errors).length === 0, 'first visit: no errors'); await browser.close();
  }
}
async function calm() { // devices that ask for less motion
  const { browser, page, errors } = await open(FILE, { viewport: { width: 1366, height: 768 }, ctx: { reducedMotion: 'reduce' } }); await land(page, 'ae'); await page.waitForTimeout(300); const a = await pic(page); await page.waitForTimeout(500); const b = await pic(page);
  ok(a.h === b.h && a.n > 5000 && /UAE/.test(await bill(page)) && await page.evaluate(() => !document.querySelector('.ln-in,.ln-on,.ln-play') && !document.querySelector('.ln-pause').offsetParent && !lnS.raf), 'everything stands still when the device asks for less motion');
  await page.click('#lxSwitchHero [data-lx-country="sa"]'); await page.waitForTimeout(150); const c = await pic(page); ok(c.h !== b.h && /Saudi Arabia/.test(await bill(page)), 'a country can still be chosen'); await page.evaluate(() => document.querySelector('[data-ln-part="2"]').click()); ok(await page.evaluate(() => document.querySelectorAll('.ln-part')[2].classList.contains('is-on')), 'and a part can still be opened');
  ok(clean(errors).length === 0, 'calm: no errors'); await browser.close();
}
async function sizes() {
  for (const [w, h, o] of [[1920, 1080, {}], [1024, 768, {}], [768, 1024, { dark: 1 }], [390, 844, {}], [360, 640, { lang: 'ta' }], [320, 640, { lang: 'hi', dark: 1 }], [1280, 720, { lang: 'ta' }], [1366, 768, { lang: 'hi' }]]) {
    const m = w < 500, { browser, page, errors } = await open(FILE, { viewport: { width: w, height: h }, ctx: m ? { isMobile: true, hasTouch: true } : {} }); await land(page, 'us', o); await page.waitForTimeout(700); const n = `${w}×${h} ${o.lang || 'en'}${o.dark ? ' dark' : ''}`;
    const r = await page.evaluate(() => { const B = q => { const e = document.querySelector(q); return e.getBoundingClientRect(); }, burger = document.querySelector('.landing-nav-burger'), bl = B('.ln-bill'), pa = B('.ln-pause'), bd = document.getElementById('lnBill'); return { sw: document.documentElement.scrollWidth, iw: innerWidth, burger: !burger.offsetParent || burger.getBoundingClientRect().right <= innerWidth, bill: bl.left >= 0 && bl.right <= innerWidth && bl.right < pa.left && [...bd.querySelectorAll('p,.ln-cc')].every(p => p.scrollWidth <= p.clientWidth + 1), tap: document.querySelector('[data-ln-part]').offsetHeight >= 44, cta: document.getElementById('landingHeroSignupBtn').getBoundingClientRect().bottom < innerHeight }; });
    ok(r.sw <= r.iw && r.burger, `${n}: no sideways scroll, menu button in place (${r.sw}/${r.iw})`); ok(r.bill && r.tap && r.cta, `${n}: the bill fits, the buttons are big enough, “Create your free account” is on the first screen ${JSON.stringify(r)}`);
    if (o.lang) ok(await page.evaluate(l => { const t = document.querySelector('.ln-lead').innerText + document.getElementById('lnBill').innerText, re = l === 'ta' ? /[஀-௿]/ : /[ऀ-ॿ]/; return re.test(document.querySelector('.landing-hero-sub').textContent) && re.test(document.querySelector('.ln-tot').textContent) && re.test(document.querySelector('.ln-cc').textContent) && re.test(document.querySelector('.ln-screens figcaption').textContent) && !/Consulting|Debits|Total/.test(t); }, o.lang), `${n}: the new words are translated`);
    ok(clean(errors).length === 0, `${n}: no errors ${clean(errors).slice(0, 2).join(' | ')}`); await browser.close();
  }
}
const FILES = fs.readdirSync(path.join(__dirname, '..', 'landing-screens'));
ok(['core', 'tax', 'stock', 'sales', 'payroll', 'reports'].every(n => FILES.includes(n + '.webp') && fs.statSync(path.join(__dirname, '..', 'landing-screens', n + '.webp')).size < 90000), 'the six picture files are there and small');
(async () => { await Promise.all([desktop, first, calm, sizes].map(f => f().catch(e => ok(false, `${f.name} stopped: ${String(e.message).split('\n')[0]}`)))); console.log(`h133 landing motion: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); })();
