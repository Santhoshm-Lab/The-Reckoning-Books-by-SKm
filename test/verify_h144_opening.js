// h144 (RB-11): a company with several years opens straight on its figures, no question over the opening. The year is the one used last
// in that company, otherwise the current year if it has entries, otherwise the newest one with entries. It is changed with the year button.
const path = require('path'); const { open } = require('./harness');
const FILE = process.env.RB_FILE || process.argv[2] || path.join(__dirname, '..', 'index.html');
let pass = 0, fail = 0; const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
(async () => {
  const { browser, page, errors } = await open(FILE, { fyOpen:true });
  const setUp = (years, id) => page.evaluate(async ([years, id]) => { __fsStore.users = { u1:{ id:'u1', name:'Priya', username:'priya', role:'user' } }; __fsStore.companies = { [id]:{ id, name:'Alpha Traders', ownerId:'u1', country:'India', fyStart:'2023-04-01' } };
    const L = [{ id:'cash', name:'Cash', group:'cash', opening:0 }, { id:'cap', name:'Capital', group:'cap', opening:0 }];
    const V = years.map((d, i) => ({ id:'v' + i, date:d, type:'Receipt', no:i + 1, narration:'', entries:[{ ledgerId:'cash', dr:100 * (i + 1), cr:0 }, { ledgerId:'cap', dr:0, cr:100 * (i + 1) }] }));
    currentUser = { ...__fsStore.users.u1, isAdmin:false }; currentCompany = JSON.parse(JSON.stringify(__fsStore.companies[id])); state = Object.assign(state, { ledgers:L, vouchers:V }); window.__keep = { L, V };
    const o = readCompanyBooks; if (!window.__rb) { window.__rb = 1; window.__o = o; } await loadCompanies(); }, [years, id]);
  const enter = () => page.evaluate(async () => { const { L, V } = window.__keep, c = JSON.parse(JSON.stringify(companies[0])); tourStep = -1; currentCompany = null; screen = 'gateway'; const was = loadState; loadState = async function () { const r = await was.apply(this, arguments); state.ledgers = L.map(x => ({ ...x })); state.vouchers = V.map(v => JSON.parse(JSON.stringify(v))); return r; }; try { await enterCompanyApp(c); } finally { loadState = was; } await new Promise(r => setTimeout(r, 200)); return { modal, activeFY, screen, badge:(document.getElementById('fyBadgeBtn') || {}).textContent, over:!!document.querySelector('.modal-overlay') }; });
  const now = await page.evaluate(() => { const d = new Date(), y = d.getMonth() < 3 ? d.getFullYear() - 1 : d.getFullYear(); return y; }), lab = y => `${y}-${String(y + 1).slice(2)}`;
  await setUp([`${now - 2}-05-10`, `${now - 1}-05-10`, `${now}-05-10`], 'c1'); let r = await enter();
  ok(r.screen === 'app' && !r.modal && !r.over, 'three years of entries: nothing lies over the company', r); ok(r.activeFY === lab(now) && (r.badge || '').includes(lab(now)), 'it opens on the current year and the button says so', r);
  await page.click('#fyBadgeBtn'); ok(await page.evaluate(() => modal === 'fyPicker'), 'one click on the year button shows the years');
  await page.click(`[data-select-fy="${lab(now - 1)}"]`); ok(await page.evaluate(() => activeFY + '|' + modal) === lab(now - 1) + '|null', 'a click on a year shows it'); r = await enter(); ok(r.activeFY === lab(now - 1) && !r.modal, 'next time the company opens on the year used last', r);
  await page.click('#fyBadgeBtn'); await page.click('[data-select-fy="__all__"]'); r = await enter(); ok(r.activeFY === null && !r.modal && /All years/i.test(r.badge), '"all years" is remembered too', r);
  await page.click('#fyBadgeBtn'); await page.selectOption('#fyOpenSel', 'now'); await page.click(`[data-select-fy="${lab(now - 2)}"]`); r = await enter(); ok(r.activeFY === lab(now), 'set to "the current year", the year used last is not taken', r);
  await page.click('#fyBadgeBtn'); await page.selectOption('#fyOpenSel', 'all'); await page.click('#modalClose'); r = await enter(); ok(r.activeFY === null && !r.modal, 'set to "all years"', r);
  await page.evaluate(() => localStorage.removeItem('rb_fy_open'));
  await setUp([`${now - 3}-05-10`, `${now - 2}-06-10`], 'c2'); r = await enter(); ok(r.activeFY === lab(now - 2) && !r.modal, 'no entries in the current year: the newest year with entries', r);
  await setUp([`${now}-05-10`, `${now}-06-10`], 'c3'); r = await enter(); ok(r.activeFY === null && !r.modal, 'one year of entries: everything is shown, as before', r);
  await setUp([`${now - 1}-05-10`, `${now}-06-10`], 'c4'); await page.evaluate(n => localStorage.setItem('rb_fy_c4', n), lab(now - 5)); r = await enter(); ok(r.activeFY === lab(now), 'a remembered year that has no entries any more is not used', r);
  ok(!errors.length, 'no page errors', errors); await browser.close();
  console.log(`h144 opening: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('  FAIL', e.message.slice(0, 600)); console.log(`h144 opening: ${pass} passed, ${fail + 1} failed`); process.exit(1); });
