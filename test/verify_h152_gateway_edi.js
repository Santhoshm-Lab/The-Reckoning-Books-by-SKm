// h152 — the companies page: the EDI button is easy to see, has its name, and nothing in the bar is cut off.
const { open } = require('./harness'); const FILE = process.env.RB_FILE || process.argv[2] || require('path').join(__dirname, '../index.html');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const USERS = { admin:{ id:'ad', name:'Admin', username:'admin', role:'admin', plan:'free' }, free:{ id:'u1', name:'Meena S', username:'meena', role:'user', plan:'free' } };
const SUB = { enabled:true, plans:{ monthly:{ amount:299, days:30 }, yearly:{ amount:2999, days:365 } }, supportSeats:5, graceDays:1, payLinks:{ monthly:'https://rzp.io/rzp/m', yearly:'https://rzp.io/rzp/y' } };
const show = (page, who, lang, n) => page.evaluate(async ([u, lang, n, sub]) => { const S = __fsStore; (S.users = S.users || {})[u.id] = u; (S.settings = S.settings || {}).subscription = sub; currentUser = { ...u, isAdmin:u.role === 'admin' };
  rbLang = lang; rbTrMap = null; rbTrStart(); await loadSubscriptionSettings(); subProfileLoadedFor = ''; await subEnsureProfile(true); ediPending.clear(); if (n) ediPending.set('x', n); diOpen = false; screen = 'gateway'; renderGateway(); ediPaint(); }, [USERS[who], lang, n, SUB]);
const look = page => page.evaluate(() => {
  const rgb = c => { const x = Object.assign(document.createElement('canvas'), { width:1, height:1 }).getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; };
  const lum = c => { const [r, g, b] = rgb(c).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }, ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const top = document.querySelector('.fx-gw-top'), bar = top.querySelector('.menubar'), b = top.querySelector('[data-edi-entry]'), cs = getComputedStyle(b), name = b.querySelector('.edi-name'), badge = b.querySelector('[data-edi-count]');
  const all = [...top.querySelectorAll('.mb-i,.sub-top-pill,.ux-admin-entry,[data-edi-entry],#gwUserAvatarBtn')].filter(e => e.offsetHeight), R = all.map(e => e.getBoundingClientRect()), T = top.getBoundingClientRect(), q = badge.getBoundingClientRect();
  return { solid:rgb(cs.backgroundColor)[3] === 255, stands:ratio(cs.backgroundColor, getComputedStyle(top).backgroundColor), text:ratio(cs.color, cs.backgroundColor), name:name.offsetHeight ? name.textContent.trim() : '', label:b.getAttribute('aria-label') || '', pill:!!top.querySelector('.sub-top-pill'),
    cut:all.filter((e, i) => R[i].left < -1 || R[i].right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 8).map(e => e.id || e.className), over:R.some((a, i) => R.some((c, j) => j > i && a.left < c.right - 1 && c.left < a.right - 1)), scroll:bar.scrollWidth - bar.clientWidth, badge:badge.textContent, badgeIn:!badge.textContent || (q.top >= T.top && q.right <= innerWidth && q.top >= bar.getBoundingClientRect().top - 1) };
});
(async () => {
  await Promise.all([[1366, 700], [800, 700], [390, 780], [360, 640]].map(async ([width, height]) => {
    const { browser, page, errors } = await open(FILE, { viewport:{ width, height }, ...(width < 700 ? { ctx:{ isMobile:true, hasTouch:true } } : {}) });
    for (const who of ['admin', 'free']) for (const lang of ['en', 'ta', 'hi']) { await show(page, who, lang, lang === 'en' ? 3 : 0); await page.waitForTimeout(150); const r = await look(page), m = `${width} ${who} ${lang}: `, s = ' ' + JSON.stringify(r);
      ok(r.solid && r.stands >= 7 && r.text >= 7, m + 'the button stands out from the bar and is easy to read' + s); ok(width < 700 ? !r.name && r.label.length > 5 : r.name === { en:'EDI', ta:'பரிமாற்றம்', hi:'विनिमय' }[lang], m + 'it has its name' + s);
      ok(!r.cut.length && !r.over && r.scroll <= 1, m + 'nothing in the bar is cut off or covered' + s); ok(r.badge === (lang === 'en' ? '3' : '') && r.badgeIn, m + 'the number of new messages is complete' + s); if (who === 'free') ok(r.pill, m + 'checked together with Get Pro'); }
    if (width < 700) { // the page's own fonts did not arrive: a wide backup font still has to fit
      const st = await page.addStyleTag({ content:".fx-gw-top,.fx-gw-top *{font-family:'DejaVu Sans',Verdana,sans-serif !important}" });
      for (const who of ['admin', 'free']) for (const lang of ['en', 'ta', 'hi']) { await show(page, who, lang, 3); await page.waitForTimeout(100); const r = await look(page); ok(!r.cut.length && !r.over && r.scroll <= 1 && r.badgeIn, `${width} ${who} ${lang}: a wide backup font fits too ` + JSON.stringify([r.cut, r.over, r.scroll, r.badgeIn])); }
      await st.evaluate(e => e.remove()); }
    await show(page, 'admin', 'en', 0); await page.click('.fx-gw-top [data-edi-entry]'); await page.waitForSelector('#dxExchangeOpen', { timeout:8000 }).catch(() => {}); ok(await page.evaluate(() => diOpen && !!document.querySelector('#dxExchangeOpen')), width + ': it opens the EDI centre');
    const e = errors.filter(x => !/Blocked script execution|net::ERR|Failed to load resource/.test(x)); ok(!e.length, width + ': no errors ' + e.slice(0, 2)); await browser.close();
  }));
  console.log(`h152 gateway EDI: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
