// Looks, text size, movement and the appearance window: readable in every look, kept on the device, nothing in the books touched.
// Contrast is worked out here with the WCAG formula, from the colours the page really uses.
const { kit } = require('./h145-kit');
const lin = c => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4, L = h => { const n = parseInt(h.slice(1), 16); return 0.2126 * lin(n >> 16) + 0.7152 * lin(n >> 8 & 255) + 0.0722 * lin(n & 255); };
const ratio = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
(async () => {
  const k = await kit(process.argv[2], { viewport: { width: 1366, height: 768 } }), { page: p, eq, ok, done } = k;
  ok(Math.abs(ratio('#000000', '#ffffff') - 21) < 0.01 && Math.abs(ratio('#777777', '#ffffff') - 4.48) < 0.01, 'the contrast formula of this test gives the known values');
  await p.evaluate(async () => { await shop([IT('a')], [BUY('2026-04-05', 'a', 10, 100), SELL('2026-06-10', 'a', 4, 150)]); window.logs = (await db1()).voucherAuditLog.filter(x => x.action !== 'seal').length; show('dashboard'); window.pick = (k, a) => { if (!document.getElementById('xpWin')) xpOpenSet(); document.querySelector(`#xpWin [data-xp="${k}"]${a === undefined ? '' : `[data-a="${a}"]`}`).click(); }; window.vars = () => { const c = getComputedStyle(document.documentElement); return Object.fromEntries(XP_V.map(v => [v, c.getPropertyValue('--' + v).trim().replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3')])); }; });
  await eq('a device without a choice gets the standard look (ivory since h178), and nothing is stored for it', ['ivory', null, null], () => [document.documentElement.getAttribute('data-look'), localStorage.getItem('rb_xpb'), localStorage.getItem('rb_xp')]);
  await eq('the window offers eight looks', 8, () => { xpOpenSet(); return document.querySelectorAll('.xp-look').length; });
  const TX = ['ink', 'ink-soft', 'ink-faint', 'accent1', 'accent2', 'credit', 'debit', 'gold-ink', 'info'], BG = ['bg', 'surface', 'surface-strong', 'field'];
  for (const [l, dark] of [['orig', 0], ['ivory', 0], ['blue', 0], ['champ', 0], ['mid', 1], ['royal', 1], ['oled', 1], ['high', 0], ['high', 1]]) {
    const r = await p.evaluate(([l, dark]) => { xpSet({ mode: dark ? 'dark' : 'light' }); if (darkMode !== !!dark) toggleTheme(); if (l !== 'orig') pick('look', l); else xpSet({ lt: 'orig', dk: 'orig' }); return { v: vars(), look: document.documentElement.getAttribute('data-look'), dark: darkMode, bg: getComputedStyle(document.body).backgroundColor }; }, [l, dark]), n = `${l}${l === 'high' ? dark ? ' dark' : ' light' : ''}`;
    const need = l === 'high' ? 7 : 4.5, low = []; for (const t of TX) for (const b of BG) if (/^#/.test(r.v[t]) && /^#/.test(r.v[b]) && ratio(r.v[t], r.v[b]) < need) low.push(`${t} on ${b} ${ratio(r.v[t], r.v[b]).toFixed(2)}`);
    ok(!low.length, `${n}: every text colour has at least ${need} to 1 on every ground`, low);
    const pair = [['on-fill', 'accent1'], ['credit', 'credit-bg'], ['debit', 'debit-bg'], ['info', 'info-bg']].filter(([a, b]) => /^#/.test(r.v[a]) && /^#/.test(r.v[b]) && ratio(r.v[a], r.v[b]) < 4.5); ok(!pair.length, `${n}: buttons and coloured labels are readable`, pair);
    if (l !== 'orig') ok(r.look === l && r.dark === !!dark, `${n}: the press really changes the page`, [r.look, r.dark]);
  }
  await eq('the chosen look is there in the first lines after the page is opened again', ['#0a0d0b', 'dark'], async () => { pick('look', 'oled'); const b = JSON.parse(localStorage.getItem('rb_xpb')); return [/--surface:(#\w+)/.exec(b.k)[1], b.m || 'dark']; });
  await eq('the light screen keeps its own look while the dark one has another', ['ivory', 'oled'], () => { pick('look', 'ivory'); return [xpP().lt, xpP().dk]; });
  await eq('the button for light and dark still works and shows the look of each', ['oled', 'ivory'], () => { const L = () => document.documentElement.getAttribute('data-look'); toggleTheme(); const a = L(); toggleTheme(); return [a, L()]; });
  await eq('the picked look is marked for a screen reader', ['ivory'], () => { xpOpenSet(); return [...document.querySelectorAll('.xp-look[aria-pressed="true"]')].map(b => b.dataset.a); });
  await eq('"Follow this device" follows the device', [false, true, false], async () => { pick('mode', 'auto'); return [darkMode, xpP().mode === 'auto', matchMedia('(prefers-color-scheme: dark)').matches]; });
  await p.emulateMedia({ colorScheme: 'dark' }); await eq('and changes when the device changes', [true, 'oled'], async () => { for (let i = 0; i < 100 && !darkMode; i++) await wait(50); return [darkMode, document.documentElement.getAttribute('data-look')]; });
  await eq('"usual settings" in the dark view brings the first dark look back and leaves nothing behind', [true, null, null, 1, ''], () => { const d = darkMode; pick('reset'); return [d, ...(() => { return [document.documentElement.getAttribute('data-look'), localStorage.getItem('rb_xpb'), xpP().ts, document.documentElement.style.getPropertyValue('--bg')]; })()]; });
  await p.evaluate(() => pick('mode', 'auto')); await p.emulateMedia({ colorScheme: 'light' }); await eq('and back when the device turns light', [false, 'ivory'], async () => { for (let i = 0; i < 100 && darkMode; i++) await wait(50); return [darkMode, document.documentElement.getAttribute('data-look')]; });
  await eq('"usual settings" in the light view gives the usual look (ivory) and leaves nothing behind', [false, 'ivory', null, 1, '#f8f8f3'], () => { const d = darkMode; pick('reset'); return [d, document.documentElement.getAttribute('data-look'), localStorage.getItem('rb_xpb'), xpP().ts, document.documentElement.style.getPropertyValue('--bg')]; });
  await eq('an unknown or broken stored choice falls back to the usual look', ['orig', 'orig', 1, ''], () => { localStorage.setItem('rb_xp', JSON.stringify({ lt: 'nothing', dk: 'ivory', ts: 9, mode: 'x' })); xpMem = null; const q = xpP(), r = [q.lt, q.dk, q.ts, q.mode]; localStorage.removeItem('rb_xp'); xpMem = null; xpApply(); return r; });
  // text size
  await eq('the largest text is 1.3 times the usual', [1.3, 1.3], () => { const z = () => ['.navtab', '#mainContent h1'].map(s => { const e = document.querySelector(s); return e ? parseFloat(getComputedStyle(e).fontSize) : 0; }), a = z(); pick('ts', '1.3'); const b = z(); return b.map((x, i) => a[i] ? Math.round(x / a[i] * 100) / 100 : 1.3); });
  for (const [v, r] of [['dashboard'], ['voucher'], ['daybook'], ['ledgers'], ['inventory'], ['parties'], ['reports', 'trialBalance'], ['reports', 'balanceSheet'], ['settings']]) await eq(`largest text: ${r || v} stays inside the window`, true, ([v, r]) => { xpShut(); show(v, r || null); return document.documentElement.scrollWidth <= innerWidth; }, [v, r]);
  await p.setViewportSize({ width: 390, height: 844 }); for (const [v, r] of [['dashboard'], ['voucher'], ['daybook'], ['ledgers'], ['reports', 'trialBalance']]) await eq(`largest text on a phone: ${r || v} stays inside the window`, true, ([v, r]) => { show(v, r || null); return document.documentElement.scrollWidth <= innerWidth; }, [v, r]);
  await eq('the appearance window fits the phone with the largest text', true, () => { xpOpenSet(); document.getAnimations().forEach(a => a.finish()); const c = document.querySelector('.xp-card').getBoundingClientRect(), b = document.getElementById('xpB'); return c.left >= 0 && c.right <= innerWidth && c.bottom <= innerHeight + 1 && b.scrollWidth <= b.clientWidth + 1; });
  await p.setViewportSize({ width: 1366, height: 768 }); await eq('normal text size takes everything back', ['', null], () => { pick('ts', '1'); return [document.documentElement.style.getPropertyValue('--ts'), document.documentElement.getAttribute('data-ts')]; });
  // movement
  await eq('less movement stops every glide', true, () => { pick('sw', 'still'); const s = getComputedStyle(document.querySelector('.modal-card')); return [s.animationDuration, s.transitionDuration].every(x => x.split(',').every(y => parseFloat(y) <= 0.001)); });
  await eq('and is off again', false, () => { pick('sw', 'still'); return document.documentElement.classList.contains('xp-still'); });
  // the window itself
  await eq('switches say on and off', ['false', 'true'], () => { const s = () => document.getElementById('xpsw-tabs').getAttribute('aria-checked'), a = s(); pick('sw', 'tabs'); const b = s(); pick('sw', 'tabs'); return [a, b]; });
  await eq('the focus stays on the pressed switch', 'xpsw-tabs', () => { document.getElementById('xpsw-tabs').focus(); pick('sw', 'tabs'); const r = document.activeElement.id; pick('sw', 'tabs'); return r; });
  await p.keyboard.press('Escape'); await eq('Escape closes the window', true, () => !document.getElementById('xpWin'));
  await eq('the window opens from the menu of the person', true, () => { const h = sidebarUserMenu(); return /data-xp="set"/.test(h); });
  await eq('the books are exactly as before', [2, 2, 0], async () => { const d = await db1(); return [state.vouchers.length, d.vouchers.length, d.voucherAuditLog.filter(x => x.action !== 'seal').length - logs]; });
  await eq('only looks are kept on the device, nothing from the books', true, () => { const s = ['rb_xp', 'rb_xpb'].map(x => localStorage.getItem(x) || '').join(); return !/Demo|Customer|1000|600/.test(s); });
  // the first page: one main area, and links a finger can press
  await eq('the first page has one main area and footer links of 24 pixels or more', [1, true], () => { currentCompany = null; screen = 'landing'; renderLanding(); const L = [...document.querySelectorAll('.landing-footer-col a')]; return [document.querySelectorAll('main,[role="main"]').length, L.length > 5 && L.every(e => e.getBoundingClientRect().height >= 24)]; });
  await done();
})();
