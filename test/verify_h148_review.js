const {kit}=require('./h145-kit');
const assert=require('node:assert/strict');
(async()=>{
 const {browser,page,errors}=await kit(process.env.RB_FILE||process.argv[2]);
 try{
  page.on('console',m=>{if(m.type()==='warning' && m.text().includes('Annual review')) console.log(m.text())});
  const year=await page.evaluate(async()=>{
    const sales=Array.from({length:12},(_,n)=>JV(aiAddMonths('2025-04',n)+'-12','l_cust','l_sale',1000,{type:'Sales'}));
    const purchase=JV('2025-07-01','l_purc','l_supp',3000,{type:'Purchase'});
    const payment=PAY('2026-04-05','l_supp','l_bank',3000);
    const ledgers=LL();ledgers.find(l=>l.id==='l_supp').isMSME=true;
    await fresh({co:{country:'India',constitution:'Private Limited Company',gstin:'27ABCDE1234F1Z5',state:'Maharashtra',booksFrom:'2025-04-01',fyStart:'2025-04-01',vouchers:[...sales,purchase,payment],ledgers}});
    view='cos';cosUi.tab='cc';render();
    const r=rbYearBook(2025);
    const gs=r.sheets['GST monthly'],bs=r.sheets.Statements;
    return [r.failures,gs?.length,r.sheets['State coverage']?.length,bs?.[2]?.slice(1,4),bs?.[2]?.[6],r.sheets.MSME?.[1]?.[3],aiMsme43b('2026-03-31').length,aiMsme43b('2026-04-30').length,r.sheets.Withholding?.length,r.sheets.Payroll?.length,r.sheets['Cash scenarios']?.length,rbYearAllowed(),rbIndiaQuestion('Official reference for TDS').sources[1]];
  });
  console.log('Annual review',year);
  assert.deepEqual(year.slice(0,10),[[],13,37,[12000,9000,9000],0,3000,1,0,9,13]);
  assert(year[10]>1 && year[11]);assert.match(year[12],/incometax.gov.in/);
  const run=page.locator('[data-cos=runindia]');
  for(const width of [390,820,1366]){
    await page.setViewportSize({width,height:900});
    await page.locator('[data-rbyear]').selectOption('2025');
    await run.click();
    await page.locator('[data-rbpaper=csv]').waitFor();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  }
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-rbpaper=csv]').click()]);
  assert.match(require('fs').readFileSync(await download.path(),'utf8'),/GST monthly/);
  await page.locator('[data-rbblank]').evaluate(b=>b.closest('details').open=true);
  const [blank]=await Promise.all([page.waitForEvent('download'),page.locator('[data-rbblank]').click()]);
  const rows=require('fs').readFileSync(await blank.path(),'utf8').split(/\r?\n/);
  rows[1]+='0.00';rows[2]+='10.50';
  const upload=rows=>page.locator('[data-rbcompare]').setInputFiles({name:'control.csv',mimeType:'text/csv',buffer:Buffer.from(rows.join('\r\n'))});
  await upload(rows);await page.locator('[data-rbtie] table').waitFor();
  assert.match(await page.locator('[data-rbtie]').innerText(),/Differences 1/);
  await upload(rows.concat(rows[1])); await page.waitForFunction(()=>document.querySelector('[data-rbtie]').innerText.includes('Check the original'));
  const rate=await page.evaluate(()=>{
    const line=['GST','X1','2026-03-31','0011',5], row='GST,0011,2025-04-01,2026-03-31,5,r1,https://example.org,Reviewer,APPROVED';
    const status=(rates,l)=>rbRateRows(rbRateHeader().join(',')+'\n'+rates,[l]).results[1][7];
    return [status(row,line),status(row.replace('APPROVED','DRAFT'),line),status(row+'\n'+row,line),status(row,[...line.slice(0,4),12]),status(row,['GST','X1','2026-04-01','0011',5])];
  });
  assert.deepEqual(rate,['Same rate','No reference','Overlapping rules','Check rate','No reference']);
  const qr=await page.evaluate(async()=>{
    const algorithm={name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'};
    const pair=await crypto.subtle.generateKey(algorithm,true,['sign','verify']);
    const b64=buf=>btoa(String.fromCharCode(...new Uint8Array(buf)));
    const url=buf=>b64(buf).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
    const enc=s=>new TextEncoder().encode(s);
    const key=await rbReviewKey('-----BEGIN PUBLIC KEY-----\n'+b64(await crypto.subtle.exportKey('spki',pair.publicKey))+'\n-----END PUBLIC KEY-----');
    const ref={seller:'GSTIN',no:'1',irn:'a'.repeat(64),type:'INV',date:'11/04/2025',total:1200};
    const doc={SellerGstin:ref.seller,DocNo:ref.no,Irn:ref.irn,DocTyp:ref.type,DocDt:ref.date,TotInvVal:ref.total};
    const content=url(enc(JSON.stringify({alg:'RS256'})))+'.'+url(enc(JSON.stringify({data:JSON.stringify(doc)})));
    const token=content+'.'+url(await crypto.subtle.sign(algorithm.name,pair.privateKey,enc(content)));
    return [await rbCheckQr(key,token,ref),await rbCheckQr(key,token,{...ref,total:1201}),await rbCheckQr(key,token,{...ref,seller:'other'}),await rbCheckQr(key,'',ref)];
  });
  assert.deepEqual(qr,['Matches supplied key and fields','Check date or value','Check document identity','Missing QR']);
  const controls=await page.evaluate(async()=>{
    const snapshot=JSON.parse(JSON.stringify(buildCompanyBackup()));
    const n=state.vouchers.length;
    state.vouchers=[];
    const restored=await restoreCompanyBackup(snapshot);
    const result=[restored.ok,state.vouchers.length===n];
    const quarters=i98BosList({from:'2025-07-01',to:'2025-09-30'});
    const all=i98BosList({from:'2025-04-01',to:'2026-03-31'});
    result.push(quarters.length,quarters[0]?.no===all[3]?.no);
    const p=i98();p.isd={gstin:'27ABCDE1234F1Z5',units:[1,2,3].map(k=>({gstin:'27'+k,turnover:1})),invoices:[{date:'2025-04-02',i:100,c:10,s:10}]};
    result.push(r2(i98Isd('2025-04').dist.reduce((a,b)=>a+b.total,0)));
    state.employees=[{id:'emp',name:'Sample'}];state.salaryVouchers=[{id:'void',employeeId:'emp',month:'2025-06',basic:6000,voided:true}];
    result.push(i98Bonus(2025).rows.length);
    const v=JV('2025-04-27','l_sale','l_cust',10,{type:'Credit Note'});
    state.vouchers.push(v);
    const DocNo=gstDocNumberMaps().cn.get(v.id),Irn='a'.repeat(64);
    const bad=einvImportResponses({DocNo,Irn,SellerGstin:'wrong'}),ok=einvImportResponses({DocNo,Irn,AckNo:'1',DocTyp:'CRN'});
    einvImportResponses({DocNo,Irn});
    result.push(bad.unmatched.length,ok.matched.length,einvRegister()[v.id]?.ackNo);
    return result;
  });
  console.log('Backup and document controls',controls);
  assert.deepEqual(controls,[true,true,3,true,120,0,1,1,'1']);
  const checks=await page.evaluate(async()=>{
    const d={ctin:'27ABCDE1234F1Z5',num:'TEST1',date:'2025-04-12',tax:180,i:180,c:0,s:0,sign:1,kind:'INV',itcavl:true};
    const b={...d,id:'bill',narration:'TEST1'};
    const saved=gst2bBooksRows;
    const match=(books,docs=[d],gstin=d.ctin)=>{gst2bBooksRows=()=>books;return gst2bReconcile({rtnprd:'042025',gstin,docs}).rows[0]};
    const out=[match([b]).status,match([b,{...b,id:'copy'}]).reason,match([{...b,i:0,c:90,s:90}]).reason,match([b],[d,d]).reason,match([b],[d],'wrong').reason];
    gst2bBooksRows=saved;
    out.push(gst2bPeriodBounds('132026'),rbMseWindow('2024-02-15',''),rbMseWindow('2025-04-01',75),rbMseWindow('2025-02-30',10));
    const v={id:'d',date:'2026-05-01',entries:[{ledgerId:'a',dr:15},{ledgerId:'b',cr:15}]};
    out.push(rbYearLedger([v,{...v,id:'copy',entries:[...v.entries].reverse()}],[{id:'a'},{id:'b'}]).exceptions.length);
    currentCompany.bookClose={lockedThrough:'2026-03-31',history:[]};
    out.push(await lockBookPeriod('2026-02'),currentCompany.bookClose.lockedThrough);
    currentUser.id='restricted';out.push(rbYearAllowed());
    await fresh({co:{country:'United Kingdom'}});out.push(rbYearAllowed());
    return out;
  });
  assert.deepEqual(checks,['matched','Multiple candidates','Tax heads differ','Duplicate document','Different GSTIN',null,'2024-03-01','2025-05-16','',1,false,'2026-03-31',false,false]);
  assert.deepEqual(errors,[]); console.log('Annual accounts, matching, exports, role and country checks passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});