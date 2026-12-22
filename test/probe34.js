const { open } = require('./harness');
(async () => {
  const { browser, page, errors } = await open('/home/claude/rb/index.html');
  const r = await page.evaluate(async () => {
    __fsStore.users = { u1:{ id:'u1', name:'Ravi', username:'ravi', role:'user', plan:'free' } };
    __fsStore.companies = { c1:{ id:'c1', name:'Test Co', ownerId:'u1', groupId:null, fyStart:'2026-04-01' } };
    currentUser = { id:'u1', name:'Ravi', username:'ravi', role:'user', plan:'free', isAdmin:false };
    await loadFeatureFlags();
    try{ await enterCompanyApp(JSON.parse(JSON.stringify(__fsStore.companies.c1))); }catch(e){ return 'enter err '+e.message; }
    return [screen, view, document.querySelectorAll('[data-tab]').length];
  });
  console.log(r, errors.slice(0,5));
  await page.waitForTimeout(800);
  await page.screenshot({ path:(process.env.RB_OUT || '/home/claude/rb') + '/probe34.png' });
  await browser.close();
})();
