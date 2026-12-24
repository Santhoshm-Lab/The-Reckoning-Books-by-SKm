// h124 — a shorter landing page: who it is for, key features, Plan & Control, four AI parts in tabs, room for a YouTube video.
// Run: RB_FILE=/path/index.html node test/verify_h124_landing_shorter.js
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource|landing-video/i.test(e));
const land = page => page.evaluate(() => { try{ localStorage.setItem('rb_landing_country', 'in'); }catch(e){} landingCountry = null; currentUser = null; screen = 'landing'; renderLanding(); });
const ID = 'AbCdEfGhI_1';
(async () => {
  // ---- 1. computer: order, words, links
  let { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await land(page); await page.waitForTimeout(500);
  const L = await page.evaluate(() => ({ order:[...document.querySelectorAll('.landing-page .landing-section[id], .lp-ai')].map(e => e.id).filter(id => !['ask','analyst'].includes(id)).join(),
    text:document.querySelector('.landing-page').textContent, who:document.getElementById('who').innerText, ctl:document.getElementById('control').innerText, h:document.documentElement.scrollHeight,
    dead:[...document.querySelectorAll('.landing-page a[href^="#"]')].map(a => a.getAttribute('href').slice(1)).filter(id => !document.getElementById(id)),
    ids:[...document.querySelectorAll('[id]')].map(e => e.id).filter((x, i, a) => a.indexOf(x) !== i), em:getComputedStyle(document.querySelector('#who h2 em')).fontStyle }));
  ok(L.order === (await page.evaluate(() => LANDING_VIDEO ? 'video,' : '')) + 'who,features,control,ai,countries,whats-new,modules,how-it-works,security,faq', 'page order: ' + L.order);
  ok(L.h < 900 * 14, `the page stays short: ${(L.h / 900).toFixed(1)} computer screens`);
  ok(L.dead.length === 0 && L.ids.length === 0, 'every link has a place to go and no id is used twice: ' + L.dead.concat(L.ids).join(' '));
  ok(['Shops & traders','Factories & manufacturers','Services & consultants','Accountants & CA firms','Startups & small companies','Growing groups','Owner','Store keeper','Your CA or auditor'].every(t => L.who.includes(t)), 'it says which businesses and which people it is for');
  ok(['Financial OS','Compliance OS','AI CFO','Firm Mode'].every(t => L.ctl.includes(t)) && /₹10,00,000/.test(L.ctl) && /₹6,20,000/.test(L.ctl), 'Plan & Control shows the four screens, and the sample adds up: 10,00,000 − 3,80,000 = 6,20,000');
  const mods = await page.evaluate(() => LANDING_MODULE_CATEGORIES.flatMap(c => c.modules.map(m => m.name)));
  ok(['Financial OS','Compliance OS','AI CFO','Firm Mode','Accountant Dashboard','Spend Control','Approvals','Filing Reminders in Your Phone','E-Invoicing Hub','Customer Page','Loyalty Points','Forex Revaluation','Sealed Voucher History','Team Entries Without Loss','Move from Tally','Company Team Access'].every(n => mods.includes(n)), 'the full list has the features that were missing');
  ok(new Set(mods).size === mods.length, 'no feature is listed twice');
  ok(!/admin panel|group admin|command cent|unhackable|roadmap|solo/i.test(L.text) && !/skm/i.test(L.text), 'no internal words on the public page');
  ok(L.em === 'normal', 'headings are not slanted');

  // ---- 2. AI tabs
  const vis = () => page.evaluate(() => ['voice','ask','analyst','ai-agents'].filter(id => document.getElementById(id).getBoundingClientRect().height > 0).join());
  ok(await vis() === 'voice', 'only the first AI part is open');
  for (const id of ['ask','analyst','ai-agents','voice']) { await page.click(`[data-lp-ai="${id}"]`); await page.waitForTimeout(700); ok(await vis() === id, `the ${id} tab opens its part`); ok(await page.evaluate(id => [...document.querySelectorAll('#' + id + ' .reveal, #' + id + ' .reveal-stagger')].filter(e => { const r = e.getBoundingClientRect(); return r.height && r.top < innerHeight - 80 && r.bottom > 80; }).every(e => +getComputedStyle(e).opacity > .3), id), `${id}: its text is not left invisible`); }
  await page.focus('[data-lp-ai="voice"]'); await page.keyboard.press('ArrowRight');
  ok(await vis() === 'ask' && await page.evaluate(() => document.activeElement.dataset.lpAi === 'ask' && document.activeElement.getAttribute('aria-selected') === 'true'), 'arrow keys move between the tabs');
  await page.evaluate(() => document.querySelector('.landing-footer-main a[href="#analyst"]').click()); await page.waitForTimeout(1200);
  ok(await vis() === 'analyst' && await page.evaluate(() => { const t = document.getElementById('ai').getBoundingClientRect().top; return t > -10 && t < 200; }), 'a link to the analyst opens its tab and goes there');
  await page.evaluate(() => lxSetCountry('gb')); await page.waitForTimeout(300);
  ok(await vis() === 'analyst' && await page.evaluate(() => /£/.test(document.getElementById('control').textContent) && /VAT return/.test(document.getElementById('control').textContent) && !/₹/.test(document.getElementById('control').textContent)), 'changing the country keeps the open tab and changes the sample money');

  // ---- 3. feature list and the sideways strip
  const cards = () => page.evaluate(() => [...document.querySelectorAll('.landing-mod-card')].filter(c => c.offsetParent).length);
  ok(await cards() === 8, 'the feature list starts with 8 on a computer');
  await page.click('#landingModMore'); ok(await cards() === 16 && await page.evaluate(() => !document.getElementById('landingModMore').offsetParent), '“Show all” opens the rest and goes away');
  await page.fill('#landingModSearch', 'tally'); ok(await cards() >= 2 && await page.evaluate(() => [...document.querySelectorAll('.landing-mod-card')].some(c => c.offsetParent && /Move from Tally/.test(c.textContent))), 'searching “tally” finds Move from Tally');
  await page.evaluate(() => { document.getElementById('lpRail').style.scrollBehavior = 'auto'; document.querySelector('[data-lp-rail="1"]').click(); }); await page.waitForTimeout(900);
  ok(await page.evaluate(() => document.getElementById('lpRail').scrollLeft > 300), 'the arrow moves the New this season strip');

  // ---- 4. video: hidden without a link, YouTube only after pressing play
  ok(await page.evaluate(() => LANDING_VIDEO === '' ? !document.getElementById('video') : !!lpVideoId(LANDING_VIDEO) && document.querySelector('#video [data-lp-video]').dataset.lpVideo === lpVideoId(LANDING_VIDEO) && !document.querySelector('#video iframe')), 'the video part shows only when a link is set, and that link is a proper YouTube link');
  ok(await page.evaluate(ID => [`https://youtu.be/${ID}`, `https://youtu.be/${ID}?si=xyz`, `https://www.youtube.com/watch?v=${ID}&t=5s`, `https://www.youtube.com/watch?app=desktop&v=${ID}`, `https://www.youtube.com/shorts/${ID}`, ` ${ID} `].every(u => lpVideoId(u) === ID), ID), 'every usual kind of YouTube link works');
  ok(await page.evaluate(ID => ['', 'hello', 'https://evil.example/watch?v=' + ID, 'javascript:alert(1)', 'https://youtu.be/"><script>'].every(u => lpVideoId(u) === ''), ID), 'anything else is ignored');
  const V = await page.evaluate(ID => { document.getElementById('video')?.remove(); document.getElementById('who').insertAdjacentHTML('beforebegin', lpVideoSection('https://youtu.be/' + ID)); const b = document.getElementById('video'), was = !!b.querySelector('iframe'); b.querySelector('[data-lp-video]').click(); const f = b.querySelector('iframe'); return { was, src:f.src, ref:f.referrerPolicy, title:f.title, r:f.getBoundingClientRect().width / f.getBoundingClientRect().height, csp:document.querySelector('meta[http-equiv="Content-Security-Policy"]').content }; }, ID);
  ok(!V.was && V.src.startsWith('https://www.youtube-nocookie.com/embed/' + ID) && V.ref === 'strict-origin-when-cross-origin' && V.title, 'YouTube is loaded only after the visitor presses play');
  ok(Math.abs(V.r - 16 / 9) < .02 && /frame-src[^;]*https:\/\/www\.youtube-nocookie\.com/.test(V.csp), 'the player has the right shape and the page is allowed to show it');
  ok(clean(errors).length === 0, 'computer: no errors ' + clean(errors).slice(0, 2).join(' | '));
  await browser.close();

  // ---- 5. phone, dark
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:390, height:844 }, ctx:{ isMobile:true, hasTouch:true } }));
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await land(page); await page.waitForTimeout(500);
  const P = await page.evaluate(() => ({ h:document.documentElement.scrollHeight / 844, w:document.documentElement.scrollWidth, tabs:[...document.querySelectorAll('.lp-tab')].every(b => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().height >= 44),
    dead:[...document.querySelectorAll('.landing-mobile-menu a')].map(a => a.getAttribute('href').slice(1)).filter(id => !document.getElementById(id)), bg:getComputedStyle(document.querySelector('.lp-card')).backgroundColor, n:[...document.querySelectorAll('.landing-mod-card')].filter(c => c.offsetParent).length }));
  ok(P.h < 21 && P.w <= 391, `phone: ${P.h.toFixed(1)} screens and no sideways scroll`);
  ok(P.tabs && P.dead.length === 0 && P.n === 5, 'phone: AI tabs fit, menu links work, the feature list starts with 5');
  ok(P.bg !== 'rgb(255, 255, 255)', 'dark theme: cards are dark');
  await page.evaluate(() => { document.getElementById('landingNavBurger').click(); document.querySelector('.landing-mobile-menu a[href="#ask"]').click(); }); await page.waitForTimeout(1200);
  ok(await page.evaluate(() => document.getElementById('ask').getBoundingClientRect().height > 0 && !document.getElementById('landingMobileMenu').classList.contains('open')), 'phone: the menu link opens the Ask Your Books tab and closes the menu');
  ok(clean(errors).length === 0, 'phone: no errors ' + clean(errors).slice(0, 2).join(' | '));
  await browser.close();
  console.log(`h124 landing: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
