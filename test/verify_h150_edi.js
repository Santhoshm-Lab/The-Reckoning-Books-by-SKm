const {kit}=require('./h145-kit');
const assert=require('node:assert/strict');
(async()=>{
 let phase='launch';
 const watchdog=setTimeout(()=>{console.error('Timed out during '+phase);process.exit(1);},45000);
 const {browser,page,errors}=await kit(process.env.RB_FILE||process.argv[2]);
 try{
  await page.evaluate(async()=>{
    await fresh({user:{groupOwnerId:'lead'}});
    diOpen=false;render();
  });
  phase='navigation';await page.click('#rekoBtn');
  assert.equal(await page.locator('#rekoDock [data-reko-go]').count(),0);
  assert.equal(await page.locator('#rekoDock #rekoInput').count(),1);
  await page.click('#rekoDock [data-reko-x]');
  for(const width of [1366,360]){
    phase='EDI at width '+width;
    await page.setViewportSize({width,height:800});
    const btn=page.locator('.rb-top [data-edi-entry]');
    assert.equal(await btn.isVisible(),true);
    await btn.click();
    await page.waitForSelector('#dxExchangeOpen');
    assert.match(await page.innerText('#dxExchangeOpen'),/Electronic Data Interchange Centre/);
    await page.click('#diCloseBtn');
  }
  phase='notifications';
  assert.deepEqual(await page.evaluate(()=>{
    const orig=diNotifyNewMessage,calls=[];
    diNotifyNewMessage=t=>calls.push(t.lastMessageText);
    try{
      const row={updatedAt:'2026-12-23',lastSenderId:'lead',ediMessageId:'1',ediSequence:{lead:1},lastMessageText:'a'};
      ediNotice('group_lead',row,false);
      const next={...row,ediMessageId:'2',ediSequence:{lead:2},lastMessageText:'b'};
      ediNotice('group_lead',next,true);ediNotice('group_lead',next,true);
      ediNotice('group_lead',{...next,ediMessageId:'4',ediSequence:{lead:4}},true);
      ediNotice('group_lead',{...next,ediMessageId:'5',lastSenderId:currentUser.id,ediSequence:{lead:4,[currentUser.id]:1}},true);
      return [calls,ediPending.get('group_lead')];
    }finally{diNotifyNewMessage=orig;}
  }),[['b','2 new messages'],3]);
  assert.deepEqual(await page.evaluate(()=>{
    const rows=[{total:'0.1'},{total:'0.2'}];
    return ['0.30','0.29'].map(amount=>ediMismatch({amount,items:rows}));
  }),[false,true]);
  phase='voice';
  assert.deepEqual(await page.evaluate(()=>{
    const orig=window.SpeechRecognition, save={...rbv}, received=[];
    try{
      window.SpeechRecognition=class{start(){}};
      Object.assign(rbv,{on:true,interim:'',st:'listening',hold:false});
      rbvListenBrowser(rbv.gen,text=>received.push(text));
      const r=rbv.rec, result=(transcript,isFinal)=>Object.assign([{transcript}],{isFinal});
      r.onresult({results:[result('show',true),result('sales',true)]});r.onend();
      rbv.interim='';rbvListenBrowser(rbv.gen,text=>received.push(text));
      const second=rbv.rec;
      second.onresult({results:[result('record',true),result('payment',false)]});second.onend();
      return [received,rbv.note.includes('incomplete')];
    }finally{window.SpeechRecognition=orig;Object.assign(rbv,save);}
  }),[['show sales'],true]);
  phase='admin ownership';
  const ownership=await page.evaluate(async()=>{
    const threadId='admin_lead',first={threadId,threadType:'admin',groupOwnerId:'lead',senderId:currentUser.id,senderRole:'admin',createdAt:'2026-12-22T09:00:00Z',text:'Hello'};
    const reply={...first,senderId:'lead',senderRole:'support',createdAt:'2026-12-22T10:00:00Z',text:'Hi'};
    const userAllowed=ediOwnChat(threadId,[first]);
    currentUser.role='admin';diOpen=true;diActiveAdminThreadId='lead';
    const result=[userAllowed,ediOwnChat(threadId,[reply]),ediOwnChat('group_lead',[first]),ediOwnChat(threadId,[first,reply])];
    __fsStore.interchangeMessages={one:first,two:reply};
    diMessages[threadId]=[first,reply];
    window.removal=ediDeleteMine();
    return result;
  });
  assert.deepEqual(ownership,[false,false,false,true]);
  phase='confirm delete for me';
  await page.click('.rb-ask [data-ask="ok"]');
  assert.deepEqual(await page.evaluate(async()=>{
    await window.removal;
    const id='admin_lead';
    return [Object.keys(__fsStore.interchangeMessages).length,dxView(id).msgs.length,ediInInbox({id,updatedAt:'2026-12-22T10:00:00Z'}),ediInInbox({id,updatedAt:'2026-12-23T12:00:00Z'})];
  }),[2,0,false,true]);
  phase='cleanup';assert.deepEqual(errors,[]);
  console.log('PASS EDI navigation, alerts, ownership, amount checks and Reko speech');
 }finally{await browser.close();clearTimeout(watchdog);}
})().catch(e=>{console.error(e);process.exit(1)});
