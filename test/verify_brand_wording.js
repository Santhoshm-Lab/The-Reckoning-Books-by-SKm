// "The Reckoning Books" everywhere, demo companies named "Demo Trading Co. (… Model)", and the top menu of the
// landing page. The stored demo companies must not be rewritten for the new wording, and nobody's own data changes.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || process.argv[2] || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m); };
const TEXT = () => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n, o = []; while (n = w.nextNode()) if (/skm/i.test(n.data) && !/^(SCRIPT|STYLE)$/.test(n.parentElement.tagName)) o.push(n.data.trim().slice(0, 80)); return o; };
(async () => {
  await Promise.all([
    (async () => { // stored copies with the old wording
      const { browser, page, errors } = await open(FILE);
      const R = await page.evaluate(async () => {
        try { localStorage.setItem('reckoningBooksBySKm:tourDone', '1'); } catch (e) {}
        const out = {}; __fsStore.users = { a1:{ id:'a1', name:'Asha', username:'asha', role:'admin' } }; currentUser = { ...__fsStore.users.a1, isAdmin:true };
        await ensureSkDemoCompany(); await loadCompanies(); const ids = SHARED_DEMO_COMPANY_IDS.slice(); out.n = ids.length;
        out.freshOld = ids.filter(id => /SKm|SKMG|SKM UAE|@skm-/.test(JSON.stringify(__fsStore.companies[id])));
        out.names = companies.filter(c => isSharedDemoId(c.id)).map(c => c.name);
        // back to how they were stored before, with an edit made by the Administrator
        ids.forEach(id => { const c = __fsStore.companies[id]; c.name = c.name.replace('Demo Trading Co.', 'SKm Group of Companies'); c.mailingName = 'SKm Holdings Ltd'; c.email = 'accounts@skm-uae.example'; c.ledgers[0].name = 'SKm Advisory'; c.vouchers[0].narration = 'Paid SKm Holdings Ltd — my own edit'; });
        __fsStore.companies.mine = { id:'mine', name:'SKm Traders', ownerId:'a1', ledgers:[{ id:'l1', name:'SKm Holdings', group:'cash', opening:0 }], vouchers:[] };
        const before = JSON.stringify(ids.filter(id => id !== SK_DEMO_COMPANY_ID).map(id => __fsStore.companies[id])), indiaV = JSON.stringify(__fsStore.companies[SK_DEMO_COMPANY_ID].vouchers);
        await ensureSkDemoCompany(); await loadCompanies(); await new Promise(r => setTimeout(r, 200));
        out.kept = before === JSON.stringify(ids.filter(id => id !== SK_DEMO_COMPANY_ID).map(id => __fsStore.companies[id])) && indiaV === JSON.stringify(__fsStore.companies[SK_DEMO_COMPANY_ID].vouchers);
        out.list = companies.filter(c => isSharedDemoId(c.id)).map(c => c.name + '|' + c.mailingName + '|' + c.email); out.own = companies.find(c => c.id === 'mine').name;
        await enterCompanyApp(companies.find(c => c.id === 'co_demo')); modal = null; render(); out.open = [currentCompany.name, state.ledgers[0].name, state.vouchers.map(v => v.narration).find(x => /my own edit/.test(x))];
        await enterCompanyApp(companies.find(c => c.id === 'mine')); out.ownOpen = [currentCompany.name, state.ledgers[0].name];
        out.tags = ['SKm Group of Companies', 'Demo Trading Co.', 'Demo Trading Co. (Indian Model)', 'SKm Group of Companies (UAE Model)'].map(rbDemoCoShort); return out;
      });
      ok(R.n >= 13 && R.names.length === R.n && R.names.every(n => /^Demo Trading Co\. \(.+ Model\)$/.test(n)), `all ${R.n} demo companies are named “Demo Trading Co. (… Model)”: ` + R.names.filter(n => !/^Demo Trading Co\. \(.+ Model\)$/.test(n)).join());
      ok(!R.freshOld.length, 'new demo companies are written without the old wording ' + R.freshOld);
      ok(R.kept, 'an Administrator sign-in does not rebuild stored demo companies because of the old name (edits are kept)');
      ok(R.list.length === R.n && R.list.every(x => !/skm/i.test(x)) && /Demo Holdings Ltd\|accounts@demo-uae\.example/.test(R.list[1]), 'stored old wording is shown as the new wording in the company list');
      ok(R.open[0] === 'Demo Trading Co. (UAE Model)' && R.open[1] === 'Demo Advisory' && /Paid Demo Holdings Ltd/.test(R.open[2]), 'and inside the opened demo company: ' + R.open);
      ok(R.own === 'SKm Traders' && R.ownOpen.join() === 'SKm Traders,SKm Holdings', 'a customer’s own company and ledger names are never changed');
      ok(R.tags.join() === 'India demo,India demo,India demo,UAE demo', 'older demo visits in the log are still recognised');
      ok(!errors.length, 'no errors ' + errors.slice(0, 2)); await browser.close(); })(),
    (async () => { // what people see
      const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
      await page.evaluate(() => { currentUser = null; screen = 'landing'; renderLanding(); }); const land = await page.evaluate(TEXT);
      await page.click('#landingLoginBtn'); await page.waitForTimeout(500); const login = [await page.evaluate(() => screen), await page.evaluate(TEXT)];
      const app = await (async () => { await page.evaluate(async () => { try { localStorage.setItem('reckoningBooksBySKm:tourDone', '1'); } catch (e) {} __fsStore.users = { u1:{ id:'u1', name:'Asha', username:'asha', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1 }; await ensureSkDemoCompany(); await loadCompanies(); screen = 'gateway'; renderGateway(); }); const g = await page.evaluate(TEXT);
        await page.evaluate(async () => { await enterCompanyApp(companies.find(c => c.id === 'co_skdemo')); modal = null; tourStep = -1; render(); }); const a = await page.evaluate(TEXT), bar = await page.evaluate(() => document.querySelector('.tp-word').textContent + ' / ' + document.querySelector('.tp-name').textContent); return { g, a, bar }; })();
      ok(!land.length && login[0] === 'login' && !login[1].length, 'landing and login pages: ' + [...land, ...login[1]].join(' | '));
      ok(!app.g.length && !app.a.length, 'company list and dashboard: ' + [...app.g, ...app.a].join(' | '));
      ok(app.bar === 'The Reckoning Books / Demo Trading Co. (Indian Model)', 'top bar: ' + app.bar);
      ok(!errors.length, 'no errors ' + errors.slice(0, 2)); await browser.close(); })(),
    (async () => { // top menu
      const { browser, page } = await open(FILE, { viewport:{ width:1440, height:900 } }); const bad = [], few = [];
      for (const l of ['en', 'ta', 'hi']) { await page.evaluate(l => { currentUser = null; screen = 'landing'; rbSetLang(l); renderLanding(); }, l);
        for (const w of [1920, 1600, 1440, 1366, 1280, 1200, 1100, 1030]) { await page.setViewportSize({ width:w, height:900 }); await page.waitForTimeout(120);
          const r = await page.evaluate(() => { const n = document.getElementById('landingNav').getBoundingClientRect(), sel = document.querySelector('#landingNav select').getBoundingClientRect(); return { out:[...document.querySelectorAll('#landingNav .btn,#landingNav select')].some(e => { const x = e.getBoundingClientRect(); return x.width && (x.right > n.right - 6 || x.left < n.left); }), sel:sel.width, links:[...document.querySelectorAll('.landing-nav-links a')].filter(a => { const x = a.getBoundingClientRect(), p = a.parentElement.getBoundingClientRect(); return x.width && x.top < p.bottom - 5; }).length }; });
          if (r.out || r.sel < 60) bad.push(l + w + JSON.stringify(r)); if (l === 'en' && w >= 1200 && r.links < 6) few.push(w + ':' + r.links); } }
      ok(!bad.length, 'top menu: every button stays inside the bar and the language box is readable, 3 languages × 8 widths ' + bad.join(' ')); ok(!few.length, 'top menu: all six links show in English from 1200 px ' + few.join(' ')); await browser.close(); })(),
  ]);
  console.log(`brand wording: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
