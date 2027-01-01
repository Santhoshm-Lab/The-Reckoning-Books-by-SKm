// h97 — the AI Accountant is its own row at the top of the side menu, above Dashboard, for every country; it is no
// longer inside "Vouchers & Entry" (also for a layout saved earlier with it there). Arabic / Russian are an option.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true }; await ensureSkDemoCompany(); await loadCompanies(); });
  ok(await page.evaluate(() => (/^h9[7-9]/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD))), 'Build h97');
  const side = () => page.evaluate(() => { const nav = document.getElementById('appSidebar'); const tabs = [...nav.querySelectorAll('button.navtab[data-tab]')].map(b => b.dataset.tab);
    const inGroup = !!nav.querySelector('.nav-section-group [data-tab="ai"]'); const vt = nav.querySelector('.nav-section-group [data-tab="voucher"]'), vg = vt && vt.closest('.nav-section-group');
    return { first: tabs.slice(0, 2).join(','), inGroup, vouchers: vg ? [...vg.querySelectorAll('[data-tab]')].map(b => b.dataset.tab).join(',') : '', ai: tabs.filter(t => t==='ai').length }; });
  const ids = ['co_skdemo','co_demo','co_sademo','co_rudemo','co_kedemo','co_bwdemo','co_ghdemo','co_ngdemo','co_usdemo','co_ukdemo','co_iedemo'];
  for (const id of ids) {
    await page.evaluate(async id => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id===id)))); tourStep = -1; modal = null; view = 'dashboard'; render(); }, id);
    const s = await side();
    ok(s.first==='ai,dashboard' && !s.inGroup && s.ai===1 && s.vouchers.startsWith('voucher,') && !s.vouchers.includes('ai'), `${id}: AI Accountant above Dashboard, not in Vouchers & Entry (${s.first} | vouchers: ${s.vouchers})`);
  }
  // a layout saved before h97 with the AI Accountant inside Vouchers & Entry
  const saved = await page.evaluate(async () => { saveSidebarLayout({ groups:[{ id:'vouchers', label:'Vouchers & Entry', moduleIds:['ai','voucher','pos','daybook','calendar'], builtin:true }, { id:'mine', label:'My group', moduleIds:['ai','reports'] }] }); render(); const nav = document.getElementById('appSidebar');
    return { first: [...nav.querySelectorAll('button.navtab[data-tab]')].slice(0, 2).map(b => b.dataset.tab).join(','), inGroup: !!nav.querySelector('.nav-section-group [data-tab="ai"]'), n: nav.querySelectorAll('[data-tab="ai"]').length }; });
  ok(saved.first==='ai,dashboard' && !saved.inGroup && saved.n===1, 'Saved older layout: AI Accountant still shown once, above Dashboard');
  ok(await page.evaluate(async () => { document.querySelector('#appSidebar [data-tab="ai"]').click(); await new Promise(r => setTimeout(r, 50)); return view==='ai'; }), 'Clicking it opens the AI Accountant');
  ok(clean(errors).length===0, 'No page errors: ' + clean(errors).slice(0, 3).join(' | '));
  console.log(`h97 AI Accountant on top: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})();
