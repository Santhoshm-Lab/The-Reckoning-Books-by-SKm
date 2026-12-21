// Backup & Restore — the "Automatic daily backup" card sits inside the window (it used to share a class name with the
// floating Ask Your Books panel and covered the Restore part). Also: the Demo for Learning shelf names all 11 countries.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || require('path').join(__dirname, '..', 'index.html');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
(async () => {
  for (const [name, viewport] of [['computer', { width:1366, height:900 }], ['phone', { width:390, height:844 }]]) {
    const { browser, page, errors } = await open(FILE, { viewport });
    await page.evaluate(async () => {
      try{ localStorage.setItem('reckoningBooksBySKm:tourDone', '1'); }catch(e){}
      __fsStore.users = { u1:{ id:'u1', name:'Asha', username:'asha', role:'admin', plan:'paid', email:'asha@example.com' } };
      currentUser = { ...__fsStore.users.u1, isAdmin:true };
      await ensureSkDemoCompany(); if(typeof ensureGiDemoCompanies === 'function') await ensureGiDemoCompanies(); await loadCompanies();
      __fsStore.users.u1.role = 'user'; currentUser = { ...__fsStore.users.u1, isAdmin:false };
      const c = JSON.parse(JSON.stringify(companies.find(x => x.id === 'co_skdemo'))); c.ownerId = 'u1';
      await enterCompanyApp(c); Object.assign(currentCompany, { id:'co_mine', name:'Demo Trading Co.' }); readOnlySnapshot = null;
      companies.push(currentCompany); tourStep = -1; modal = 'backup'; render();
    });
    await page.waitForTimeout(500);
    const b = await page.evaluate(() => {
      const btn = document.getElementById('abChooseBtn') || document.getElementById('abEnableRemindBtn');
      const card = btn.closest('.bk-auto-panel, .ab-panel'), box = card && card.closest('.modal-card'), file = box && box.querySelector('input[type=file]');
      const r = e => { const x = e.getBoundingClientRect(); return [x.left, x.top, x.right, x.bottom]; };
      const hit = (a, z) => a[0] < z[2] && z[0] < a[2] && a[1] < z[3] && z[1] < a[3];
      const others = box ? [...box.querySelectorAll('button,input')].filter(e => !card.contains(e) && e.getBoundingClientRect().width) : [];
      return { card:!!card, pos:card && getComputedStyle(card).position, inside:!!box && r(card)[0] >= r(box)[0] - 1 && r(card)[2] <= r(box)[2] + 1,
        file:!!file, covers:card ? others.filter(e => hit(r(card), r(e))).map(e => e.id || e.type) : ['?'] };
    });
    ok(b.card && b.pos === 'static', name + ': the daily backup card is part of the window, not floating: ' + b.pos);
    ok(b.inside, name + ': the card stays within the window');
    ok(b.file && !b.covers.length, name + ': it covers none of the other buttons or the Restore file picker: ' + b.covers.join(','));
    // the Ask Your Books panel keeps its own floating style
    const q = await page.evaluate(() => { const d = document.createElement('div'); d.className = 'ab-panel'; document.body.appendChild(d); const p = getComputedStyle(d).position; d.remove(); return p; });
    ok(q === 'fixed', name + ': Ask Your Books still floats');
    if (process.env.OUT) await page.screenshot({ path: process.env.OUT + '/backup_' + name + '.png' });
    const g = await page.evaluate(() => { currentCompany = null; modal = null; screen = 'gateway'; gatewayActiveFolder = null; gwDemoShelfOpen = true; renderGateway();
      const h = document.getElementById('gwDemoShelf'); return { text:h && h.querySelector('p').textContent, n:new Set(companies.filter(c => isSharedDemoId(c.id)).map(c => c.country)).size }; });
    ok(/all 11 countries/.test(g.text || ''), name + ': the shelf says all 11 countries: ' + g.text);
    if (name === 'computer') ok(g.n === 11, 'and there really are 11 countries of sample books: ' + g.n);
    if (process.env.OUT) await page.screenshot({ path: process.env.OUT + '/gw_' + name + '.png' });
    ok(!errors.length, name + ': no page errors: ' + errors.slice(0, 3).join(' | '));
    await browser.close();
  }
  console.log(`backup panel: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
