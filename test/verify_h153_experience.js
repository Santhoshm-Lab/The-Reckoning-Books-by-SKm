// Exercise the public form and the main workspace against the local Firebase stand-in.
const assert = require('node:assert/strict');
const { open } = require('./harness');
(async () => {
  const { page, browser, errors } = await open(process.env.RB_FILE || process.argv[2], { secure:true, viewport:{width:360,height:800} });
  try {
    page.setDefaultTimeout(12000);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.evaluate(()=>{ screen='login'; renderLogin(); });
    assert.equal(await page.locator('.fx-login [role=main]').count(),1);
    assert.ok(await page.evaluate(()=>document.querySelector('#authSubmitBtn').getBoundingClientRect().bottom<=innerHeight));
    await page.evaluate(async()=>{
      __fsStore.users={u1:{id:'u1',name:'Demo',username:'demo',role:'user',plan:'paid',planExpiry:'2099-01-01'}};
      currentUser={...__fsStore.users.u1};
      localStorage.setItem('reckoningBooksBySKm:tourDone','1');
      await ensureSkDemoCompany(); await loadFeatureFlags(); await loadCompanies();
      await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c=>c.id==='co_skdemo'))));
      tourStep=-1; modal=null; view='dashboard'; render();
    });
    const slider=page.locator('[data-cash-week]');
    await slider.waitFor();
    for(const [key,i] of [['End',13],['Home',0],['ArrowRight',1]]){
      await slider.press(key);
      assert.equal(await slider.inputValue(),String(i));
      assert.equal(await page.locator('.rb-forecast b').innerText(),await page.evaluate(i=>{
        const w=aiCash13(), week=w.weeks[i-1];
        return uaeDate(i?week.end:aiToday())+' · '+fosM(i?week.close:w.cash);
      },i));
    }
    for(const width of [360,768,1366]){
      await page.setViewportSize({width,height:800});
      await page.evaluate(()=>{view='dashboard';render()});
      assert.ok(await page.locator('.rb-top [data-edi-entry]').isVisible());
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    await page.locator('#rekoBtn').click();
    await page.fill('#rekoInput','test');
    await page.click('#rekoDock .rb-clear');
    assert.equal(await page.inputValue('#rekoInput'),'');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'rekoInput');
    await page.click('[data-reko-x]');
    await page.evaluate(()=>{view='reports';reportsSelected=null;render()});
    const group=page.locator('#rbReportGroup');
    await group.selectOption('0');
    assert.equal(await page.locator('.report-group:not(.rc-filtered)').count(),1);
    await page.fill('#reportsFindInput','__unknown__');
    assert.ok(await page.locator('#reportsFindEmpty').isVisible());
    await page.click('#rbReportReset');
    assert.equal(await group.inputValue(),'');
    assert.equal(await page.inputValue('#reportsFindInput'),'');
    assert.ok(await page.locator('.report-group:not(.rc-filtered)').count()>1);
    await page.evaluate(()=>{view='voucher';render()});
    assert.ok(await page.locator('.ledger-entries-table input[inputmode=decimal]').count()>=2);
    assert.deepEqual(errors,[]);
    console.log('PASS login, cash cursor, responsive frame, Reko, report filters and voucher fields');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
