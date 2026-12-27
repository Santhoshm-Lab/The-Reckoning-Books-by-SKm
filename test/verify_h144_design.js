// h144 — one look for every module (RB-31, RB-32, RB-33): a short list of colours, layers and movements; the Dashboard on one screen;
// the company name in full; line icons; no emoji; figures that belong together in one frame; a low title row and one row of filters on phones.
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process'); const { open } = require('./harness');
const FILE = process.env.RB_FILE || process.argv[2] || path.join(__dirname, '..', 'index.html'), SRC = process.env.RB_SRC || path.join(__dirname, '..', 'index.html');
let pass = 0, fail = 0; const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 900)); } };
(async () => {
  // ---- 1. the list of values ----
  const css = fs.readFileSync(SRC, 'utf8').split('<body')[0]; let L = {}; try { const t = execFileSync('node', [path.join(__dirname, '..', 'tools', 'style-count.js'), SRC], { encoding:'utf8' }); L = Object.fromEntries([...t.matchAll(/(\w+): (\d+)/g)].map(m => [m[1], +m[2]])); } catch (e) {}
  ok(L.colours <= 100, 'one hundred colours or fewer', L); ok(L.layers <= 8, 'eight layers or fewer', L); ok(!/transition(-property)?: *all\b/.test(css), 'no rule moves "all"');
  const cv = [...new Set([...css.slice(css.indexOf('--ease:')).matchAll(/cubic-bezier\([^)]*\)/g)].map(m => m[0].replace(/\s/g, '')))]; ok(cv.length <= 3, 'three curves', cv);

  const start = async (vp, o2) => { const o = await open(FILE, { viewport:vp, secure:true, ...o2 }); await o.page.clock.setFixedTime(new Date('2026-12-23T09:00:00Z'));
    await o.page.evaluate(async () => { __fsStore.users = { u1:{ id:'u1', name:'Asha', username:'asha', role:'user', plan:'paid', planExpiry:'2099-01-01' } }; currentUser = { ...__fsStore.users.u1 }; try{ localStorage.setItem('reckoningBooksBySKm:tourDone', '1'); }catch(e){}
      await ensureSkDemoCompany(); await loadFeatureFlags(); await loadCompanies(); modal = null; await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_skdemo')))); tourStep = -1; modal = null; render(); window.__go = v => { modal = null; view = v; render(); }; window.__frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 40))); window.__views = [...new Set([...document.querySelectorAll('[data-tab]')].map(b => b.dataset.tab))]; });
    return o; };
  const { browser, page, errors } = await start({ width:1440, height:900 }); let r;

  // ---- 2. the Dashboard on one screen ----
  r = await page.evaluate(async () => { rbUi.dash = 'now'; __go('dashboard'); await __frame(); const M = document.getElementById('mainContent'), n = document.querySelector('.tp-name'); return { h:document.documentElement.scrollHeight, jobs:[...M.querySelectorAll('.today-list .fos-job')].filter(e => e.checkVisibility()).length, more:(M.querySelector('.tlane-more summary') || {}).textContent, n:rbTodo().length, acts:M.querySelectorAll('.dash-actions-row .btn').length, seen:[...M.querySelectorAll('.dash-actions-row .btn')].filter(e => e.checkVisibility()).length, cut:n.scrollWidth - n.clientWidth }; });
  ok(r.h <= 900, 'the whole Dashboard is 900 pixels high or less at 1440 by 900', r); ok(r.jobs === 4 && r.more === `${r.n - 4} more`, 'four jobs, the rest one click away', r); ok(r.acts >= 10 && r.seen < r.acts, 'less used actions wait behind More', r); ok(r.cut <= 0, 'the company name is not cut at 1440', r);
  await page.click('.dash-more > summary', { timeout:1500 }).catch(() => {}); r = await page.evaluate(() => [...document.querySelectorAll('.dash-actions-row .btn')].filter(e => e.checkVisibility()).length); ok(r >= 10, 'More shows every action', r);

  // ---- 3. every module ----
  r = await page.evaluate(async () => { const o = { tall:[], emoji:[], short:[] }, S = /^[−-]?₹[\d.]+( Cr| L|K)$/;
    for (const v of __views) { __go(v); await __frame(); const M = document.getElementById('mainContent'); M.querySelectorAll('.stat,.fos-tile,.ai-kpis>div').forEach(e => { const h = e.getBoundingClientRect().height; if (h > 124) o.tall.push([v, Math.round(h), e.innerText.slice(0, 40)]); });
      const w = document.createTreeWalker(M, 4); let n; while (n = w.nextNode()) { const p = n.parentElement; if (!p || !p.checkVisibility() || p.closest('.rb-emo,svg,select')) continue; if (['gst', 'intax', 'ai'].includes(v) && /(?![\u{1F1E6}-\u{1F1FF}])\p{Extended_Pictographic}/u.test(n.data)) o.emoji.push([v, n.data.trim().slice(0, 50)]); if (S.test(n.data.trim()) && p.matches('b,strong') && !p.closest('[title],[data-tip]')) o.short.push([v, n.data.trim()]); } }
    return o; });
  ok(!r.tall.length, 'no card with a figure is mostly empty', r.tall); ok(!r.emoji.length, 'no emoji in GST, Income Tax and AI Accountant', r.emoji); ok(!r.short.length, 'a shortened amount carries the full one', r.short);

  // ---- 4. Reports: the same line icons as everywhere, opened with the keyboard too ----
  r = await page.evaluate(async () => { __go('reports'); await __frame(); const C = [...document.querySelectorAll('#mainContent .report-card')]; return { n:C.length, icons:C.filter(c => c.querySelectorAll('svg.ux-ic').length >= 1).length, col:new Set(C.map(c => getComputedStyle(c.querySelector('.report-card-art svg')).color)).size, fill:C.filter(c => c.querySelector('.report-card-art [style*="fill"], .report-card-art [fill]')).map(c => c.dataset.openReport), btn:C.filter(c => c.querySelector('button.rc-open')).length, low:Math.max(...C.map(c => Math.round(c.getBoundingClientRect().height))) }; });
  ok(r.n > 10 && r.icons === r.n && r.col === 1 && !r.fill.length, 'every report has a line icon in one colour', r); ok(r.btn === r.n && r.low <= 96, 'each report is a low row with a real button', r);
  await page.focus('[data-open-report="trialBalance"] .rc-open').catch(() => {}); await page.keyboard.press('Enter'); r = await page.evaluate(() => reportsSelected); ok(r === 'trialBalance', 'Enter opens the report', r); await page.evaluate(() => { reportsSelected = null; });
  ok(!errors.length, 'no script errors', errors); await browser.close();

  // ---- 5. sign-up ----
  { const o = await open(FILE, { viewport:{ width:1280, height:800 } }); r = await o.page.evaluate(() => { authMode = 'signup'; screen = 'login'; renderLogin(); return [...document.querySelectorAll('input')].map(i => i.placeholder); }).catch(e => String(e)); ok(Array.isArray(r) && r.some(x => /^e\.g\./.test(x)) && !r.some(x => /Santhosh/i.test(x)), 'the example name in sign-up is nobody in particular', r); await o.browser.close(); }

  // ---- 6. phone ----
  { const o = await start({ width:390, height:844 }, { mobile:true }); r = await o.page.evaluate(async () => { const o = { head:[], chips:[], side:[] }; for (const v of __views) { __go(v); await __frame(); const M = document.getElementById('mainContent'), h = M.querySelector('.masthead'); if (h && h.getBoundingClientRect().height > (v === 'voucher' ? 124 : v === 'dashboard' ? 100 : 76)) o.head.push([v, Math.round(h.getBoundingClientRect().height)]); M.querySelectorAll('.filter-chips').forEach(c => { if (!c.checkVisibility()) return; const T = new Set([...c.children].filter(k => k.checkVisibility()).map(k => Math.round(k.getBoundingClientRect().top / 12))); if (T.size > 1) o.chips.push([v, c.className, T.size]); }); if (document.documentElement.scrollWidth > innerWidth) o.side.push([v, document.documentElement.scrollWidth]); } return o; });
    ok(!r.head.length, 'phone: the title takes one low row', r.head); ok(!r.chips.length, 'phone: filters stay on one line', r.chips); ok(!r.side.length, 'phone: nothing pushes the page sideways', r.side); await o.browser.close(); }
  console.log(`h144 design: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
