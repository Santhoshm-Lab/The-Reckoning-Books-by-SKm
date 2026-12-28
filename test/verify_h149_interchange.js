const {kit}=require('./h145-kit');
const assert=require('node:assert/strict');
(async()=>{
 const {browser,page,errors}=await kit(process.env.RB_FILE||process.argv[2]);
 try{
  page.on('pageerror',e=>console.log(e.message.slice(0,160)));
  await page.evaluate(async()=>{
    await fresh({user:{groupOwnerId:'lead'}});
    diOpen=true;diTab='group';dxTopic='general';diInputDraft='Keep this draft';render();diRerender();
  });
  await page.click('#dxExchangeOpen');
  assert.deepEqual(await page.evaluate(()=>{
    const xml='<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"><ID>INV3</ID></Invoice>';
    const edi="UNH+3+INVOIC:D:96A:UN'BGM+381+CN1'UNT+3+3'";
    const x12='ST*810*0111~BIG*20261221*I1~TDS*1234~SE*4*0111~';
    const bad=['<!DOCTYPE Invoice>'+xml,edi+edi,x12.replace('SE*4','SE*5'),x12.replace('1221','0230'),'{}','ST*999*1~SE*2*1~'];
    return [rbTradeRead(xml).number,rbTradeRead(edi).kind,rbTradeRead(x12).amount,bad.every(s=>{try{rbTradeRead(s);return false;}catch(e){return true;}})];
  }),['INV3','credit','12.34',true]);
  await page.click('#trNew');
  await page.fill('#trForm [name=number]','PO-77');
  await page.fill('#trForm [name=to]','Books & <img>');
  await page.click('#trAdd');
  await page.fill('[aria-label="Description"]','Paper');
  await page.fill('[aria-label="Quantity"]','5');
  await page.fill('[aria-label="Line total"]','50');
  await page.fill('#trForm [name=currency]','INR');
  await page.fill('#trForm [name=amount]','50');
  await page.click('#trForm .trGo');
  assert.equal(await page.locator('#rbTrade img').count(),0);
  await page.click('#trStage');
  await page.waitForSelector('#rbTrade',{state:'detached'});
  assert.deepEqual(await page.evaluate(()=>[diInputDraft,diPendingAttachments.length,currentCompany.vouchers.length,dxView(dxActiveParts().threadId).msgs.filter(m=>m.attachments?.length).length]),['Keep this draft',1,1,0]);
  await page.setViewportSize({width:360,height:740});
  await page.evaluate(()=>{
    const t=dxActiveParts().threadId;
    const msg={id:'doc',senderId:'other',attachments:[diPendingAttachments[0]],createdAt:new Date().toISOString()};
    diMessages[t]=[msg,{...msg,id:'private',topic:'another'},{...msg,id:'deleted'},{id:'del',senderId:'other',ev:{type:'delete',target:'deleted'}},{...msg,id:'failed',_status:'failed'}];
    delete dxViewCache[t];
  });
  await page.click('#dxExchangeOpen');
  assert.equal(await page.locator('#trList button').count(),1);
  await page.click('#trList button');
  assert.match(await page.innerText('#rbTrade'),/Paper/);
  await page.click('#trAck');
  assert.equal(await page.inputValue('#trForm [name=reference]'),'PO-77');
  await page.fill('#trForm [name=number]','R1');
  await page.click('#trForm .trGo');
  assert.equal(await page.locator('[data-link]').count(),1);
  assert.ok(await page.$eval('#rbTrade',el=>el.scrollWidth<=el.clientWidth+1));
  await page.click('#trBack');
  await page.setInputFiles('#trPick',[1,2].map(i=>({name:i+'.edi',mimeType:'text/plain',buffer:Buffer.from('ST*850*0001~BEG*00*SA*P1**20261222~SE*3*0001~')})));
  await page.waitForFunction(()=>document.querySelector('#trSide')?.value==='Local' && document.querySelectorAll('#trList [data-row]').length===3);
  await page.selectOption('#trSide','Review');
  assert.equal(await page.locator('#trList button').count(),2);
  await page.click('#trList button:first-child');
  assert.equal(await page.locator('#trStage').count(),0);
  await page.evaluate(()=>{dxTopic='another';diRerender();});
  await page.waitForSelector('#rbTrade',{state:'detached'});
  assert.equal(errors?.length||0,0);
  console.log('PASS Data Interchange Centre');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
