const { open } = require('./harness');
(async () => {
  const { browser, page, errors } = await open('/home/claude/rb/index.html', { viewport:{ width:360, height:640 }, ctx:{ deviceScaleFactor:3, isMobile:true, hasTouch:true }, allowFonts:true });
  const O = (process.env.RB_OUT || '/home/claude/rb') + '/play/shots/';
  await page.evaluate(async () => {
    __fsStore.users = { u1:{ id:'u1', name:'Santhosh Kumar', username:'santhosh', role:'admin', plan:'lifetime' } };
    currentUser = { ...__fsStore.users.u1, isAdmin:true };
    await ensureSkDemoCompany();
    const c = JSON.parse(JSON.stringify(__fsStore.companies.co_skdemo));
    c.id = 'c1'; c.name = 'Sri Lakshmi Traders'; c.ownerId = 'u1'; c.groupId = null;
    __fsStore.companies.c1 = c;
    const c2 = JSON.parse(JSON.stringify(c)); c2.id='c2'; c2.name='Lakshmi Exports LLP'; __fsStore.companies.c2 = c2; delete __fsStore.companies.co_skdemo;
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    await loadFeatureFlags(); await loadCompanies(); screen='gateway'; modal=null; renderGateway();
  });
  await page.waitForTimeout(900);
  await page.screenshot({ path: O+'1_gateway.png' });
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(__fsStore.companies.c1))); }); await page.waitForTimeout(700);
  await page.evaluate(() => { const b=[...document.querySelectorAll('button')].find(x=>/FY 2026-27/.test(x.textContent)); if(b) b.click(); }); await page.waitForTimeout(600);
  await page.evaluate(() => { document.querySelectorAll('button').forEach(b=>{ if(/^Skip tour$/.test(b.textContent.trim())) b.click(); }); }); await page.waitForTimeout(500);
  await page.evaluate(() => { const el=[...document.querySelectorAll('.section-title')].find(e=>/Overview/i.test(e.textContent)); if(el) el.scrollIntoView({block:'start'}); });
  await page.waitForTimeout(3500); await page.screenshot({ path: O+'2_dashboard.png' });
  await page.evaluate(() => { view='reports'; reportsSelected=null; render(); window.scrollTo(0,0); }); await page.waitForTimeout(600);
  await page.evaluate(() => { const el=[...document.querySelectorAll('.section-title')].find(e=>/Core Financial/i.test(e.textContent)); if(el) el.scrollIntoView({block:'start'}); });
  await page.waitForTimeout(300); await page.screenshot({ path: O+'3_reports.png' });
  await page.evaluate(() => { view='reports'; reportsSelected='balanceSheet'; render(); window.scrollTo(0,0); }); await page.waitForTimeout(800);
  await page.screenshot({ path: O+'4_balance_sheet.png' });
  await page.evaluate(() => { reportsSelected=null; view='voucher'; render(); window.scrollTo(0,0); }); await page.waitForTimeout(700);
  await page.screenshot({ path: O+'5_voucher.png' });
  await page.evaluate(() => { view='gst'; render(); window.scrollTo(0,0); }); await page.waitForTimeout(800);
  await page.screenshot({ path: O+'6_gst.png' });
  console.log(errors.slice(0,5));
  await browser.close();
})();
