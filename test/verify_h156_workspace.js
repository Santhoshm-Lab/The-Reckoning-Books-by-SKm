// Workspace, forecast and review actions with a simulated company.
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
    const checkFit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.click('#deskOpen');
    assert.equal(await page.locator('#deskMode option').count(),7);
    await page.selectOption('#deskMode','1');
    await checkFit();
    assert.ok(await page.locator('[data-desk-go="daybook"]').first().isVisible());
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#deskPanel:modal').count(),0);
    await page.click('#deskOpen');
    assert.equal(await page.inputValue('#deskMode'),'1');
    await page.locator('[data-desk-go="daybook"]').first().click();
    assert.equal(await page.evaluate(()=>view),'daybook');
    const results=await page.evaluate(()=>{
      const own=deskPrefs(), other=deskKey(), old=currentCompany;
      currentCompany={...old,id:'another'};
      const isolated=deskKey()!==other && !deskPrefs().recent.length;
      currentCompany=old;
      const plan=[{end:'2026-12-30',inn:100,close:200},{end:'2027-01-06',inn:80,close:75}];
      return [own.recent[0],isolated,deskRun(plan,50,10).map(w=>w.close),plan[1].close,
        deskAllowed('__proto__'),deskMatch({status:'done'},'owner'),deskMatch({status:'soon',owner:''},'owner')];
    });
    assert.deepEqual(results,['daybook',true,[140,-35],75,false,false,true]);
    await page.evaluate(()=>goToTab('fos'));
    await page.click('#deskPlan summary');
    const rate=page.getByRole('slider',{name:'Receipts collected'});
    await rate.press('ArrowLeft');
    assert.equal(await rate.getAttribute('aria-valuetext'),'95%');
    await rate.press('End');
    const original=await page.evaluate(()=>JSON.stringify(aiCash13()));
    await page.fill('#deskCost','100');
    assert.equal(await page.locator('#deskResult b').nth(1).innerText(),await page.evaluate(()=>fosM(r2(aiCash13().weeks[12].close-1300))));
    await page.click('#deskReset');
    assert.equal(await page.evaluate(()=>JSON.stringify(aiCash13())),original);
    await checkFit();
    await page.evaluate(()=>{cosUi.tab='cc';goToTab('cos')});
    await page.click('[data-cos-f="owner"]');
    assert.equal(await page.getAttribute('[data-cos-f="owner"]','aria-pressed'),'true');
    await page.evaluate(()=>{goToTab('voucher');vform.mode='double';vform.entries=[{ledgerId:'l_cash',dr:51,cr:0},{ledgerId:'l_bank',dr:0,cr:51}];render()});
    const before=await page.evaluate(()=>state.vouchers.length);
    await page.click('#deskCheck summary');
    await page.locator('#deskCheck .desk-lines b').first().waitFor();
    assert.equal(await page.evaluate(()=>state.vouchers.length),before);
    await page.setViewportSize({width:1366,height:800});
    await page.evaluate(()=>{view='reports';reportsSelected='trialBalance';render()});
    await page.click('#deskFocus');
    assert.equal(await page.locator('#appSidebar').isVisible(),false);
    await page.click('#deskFocus');
    assert.equal(await page.locator('#appSidebar').isVisible(),true);
    await page.setViewportSize({width:360,height:800});
    await page.evaluate(()=>{
      view='calendar'; render();
      const row=calendarEventRow({type:'invoiceDue',severity:'due',date:aiToday(),title:'Sample invoice',ledgerId:'l_cust',amount:60,detail:'Sample customer'});
      const box=document.createElement('div');box.id='sampleRow';box.innerHTML=row;
      document.querySelector('#mainContent').prepend(box);
    });
    const row=page.locator('#sampleRow');
    assert.equal(await row.locator('button button,[role=button] button').count(),0);
    assert.equal(await row.locator('button[data-cal-event-nav]').count(),1);
    for(const selector of ['[data-cal-event-nav]','[data-cal-event-pay-type]','[data-cal-event-dismiss]']){
      const hit=await row.locator(selector).evaluate(b=>{
        b.scrollIntoView({block:'center'});
        const r=b.getBoundingClientRect();
        return r.width>=44 && r.height>=44 && b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      });
      assert.ok(hit,selector);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS h156 workspace, isolation, cash scenarios, follow-up, voucher review and focus');
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
