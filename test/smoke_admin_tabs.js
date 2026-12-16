const { open } = require('./harness');
(async () => { let bad = 0;
  for (const f of ['/home/claude/rb/index.before.html', '/home/claude/rb/index.html']) {
    const { browser, page, errors } = await open(f);
    await page.evaluate(async () => { __fsStore.users = { ad:{ id:'ad', name:'Admin', role:'admin', plan:'free' } }; currentUser = { id:'ad', name:'Admin', role:'admin', plan:'free', isAdmin:true }; users=[__fsStore.users.ad]; screen='gateway'; modal='adminPanel'; renderGateway(); });
    for (const t of ['overview','users','companies','analytics','newsletter','support','billing','settings','auditLog']) { await page.click(`[data-admin-tab="${t}"]`); await page.waitForTimeout(300); }
    await page.evaluate(() => { modal = null; renderGateway(); });
    console.log(f.split('/').pop(), 'admin tabs ok, errors:', errors.length, errors.slice(0,3)); bad += errors.length; await browser.close();
  } process.exit(bad ? 1 : 0); })();
