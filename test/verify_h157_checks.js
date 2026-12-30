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
    await page.click('#bookReview summary');
    await page.locator('#bookSignals section').first().waitFor();
    await checkFit();
    const res=await page.evaluate(()=>{
      const v={date:'2026-04-01',type:'Payment',entries:[{ledgerId:'a',dr:50},{ledgerId:'b',cr:50}]};
      const l=[{id:'a'},{id:'b'}];
      const issues=bookChecks([v,{...v,entries:v.entries.slice().reverse()},{...v,deleted:true},{...v,date:'2026-04-02'},{...v,entries:v.entries.slice(1)}],l);
      return [issues.map(x=>x.why),bookChecks([v],l.slice(1))[0].why,abAnswer('Which rules need review?').sources,abAnswer('Which filings need evidence?').title,document.querySelector('#bookSignals').innerText];
    });
    assert.deepEqual(res[0],['Check both entries against the receipt','Check the debit and credit lines']);
    assert.equal(res[1],'Check ledger assignments');
    assert.match(res[2].join(' '),/Compliance OS/);
    assert.match(res[3],/Missing evidence/);
    assert.match(res[4],/Cash buffer/);
    await page.keyboard.press('Escape');
    const order={schema:'trb.exchange/1',kind:'order',date:'2026-04-01',number:'PO1',from:'A',to:'B',amount:'123.450000',currency:'INR'};
    const invoice={...order,kind:'invoice',number:'INV1',reference:'PO1',from:'B',to:'A',amount:'123.45'};
    const statuses=await page.evaluate(([o,i])=>{
      const match=(r,others=[o])=>tradeComparisons([...others,r]).at(-1).status;
      return [match(i),match({...i,currency:'GBP'}),match({...i,amount:'123.450001'}),match({...i,from:'C'}),match(i,[o,o]),match({...i,reference:''}),match({...o,kind:'payment',number:'P',reference:'INV1'},[i]),match({...i,kind:'credit',number:'C',reference:'INV1'},[i]),match({...i,kind:'dispatch'}),match({...o,kind:'ack',number:'A',reference:'INV1'},[i])];
    },[order,invoice]);
    assert.deepEqual(statuses,['Header totals agree','Different currencies','Different amounts','No matching document','Multiple matches','Missing reference','Header totals agree','Reference only','Reference only','Reference only']);
    for(const lang of ["ta","hi","ar","ru","en"]){
      const result=await page.evaluate(lang=>{rbLang=lang;rbTrBuild();const q=rekoT("Which rules need review?");return [q,bookReply(q)?.sources?.length];},lang);
      assert.equal(result[1],1,lang);if(lang!=="en")assert.notEqual(result[0],"Which rules need review?",lang);
    }
    const before=await page.evaluate(()=>{diOpen=true;rbTradeOpen();return JSON.stringify(state.vouchers);});
    await page.setInputFiles('#trPick',[order,invoice,{...invoice,number:'INV2',amount:'30'}].map((x,n)=>({name:n+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))})));
    await page.waitForFunction(()=>document.querySelectorAll('#trList [data-row]').length===3);
    await page.click('#trMatch');
    assert.equal(await page.locator('#trComparison strong').count(),2);
    await page.click('#trOnly');
    assert.equal(await page.innerText('#trComparison strong'),'Different amounts');
    assert.ok(await page.evaluate(()=>{const el=document.querySelector('#rbTrade');return el.scrollWidth<=el.clientWidth+1;}));
    await page.click('[data-other]');
    assert.match(await page.innerText('#rbTrade main h3'),/PO1/);
    assert.equal(await page.evaluate(()=>JSON.stringify(state.vouchers)),before);
    assert.deepEqual(errors,[]);
    console.log('PASS read-only voucher checks, rule sources and document matching');
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
