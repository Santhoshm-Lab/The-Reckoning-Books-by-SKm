const assert = require('node:assert/strict');
const {open} = require('./harness');
(async()=>{
 const {browser,page,errors}=await open(process.env.RB_FILE||process.argv[2],{secure:true});
 try{
  await page.emulateMedia({reducedMotion:'reduce'});
  page.setDefaultTimeout(8000);
  const install=page.locator('#landingInstallBtnHero'), login=page.locator('#landingHeroLoginBtn'), menu=page.locator('#landingInstallMenuHero');
  await page.evaluate(()=>{window.downloads=[];triggerDesktopDownload=os=>downloads.push(os);});
  for(const [width,lang] of [[1366,'en'],[390,'hi'],[320,'ta'],[1024,'en']]){
   await page.setViewportSize({width,height:850});
   await page.evaluate(l=>{screen='landing';rbLang=l;rbTrMap=null;renderLanding();rbTrStart();},lang);
   for(const button of [login,install]){
    const box=await button.boundingBox();
    assert.ok(box.height>=44 && box.x>=0 && box.x+box.width<=width+1);
   }
   if(process.env.CAPTURE)await page.locator('.fx-hero-sublinks').screenshot({path:'/tmp/entry'+width+'.png'});
   await install.click();
   assert.equal(await install.getAttribute('aria-expanded'),'true');
   assert.equal(await menu.locator('[data-install-os]').count(),3);
   assert.equal(await menu.locator('[data-browser-install]').isVisible(),false);
   const box=await menu.boundingBox();
   assert.ok(box.x>=0 && box.x+box.width<=width+1);
   if(process.env.CAPTURE)await menu.screenshot({path:'/tmp/menu'+width+'.png'});
   await page.keyboard.press('Escape');
   assert.equal(await menu.isVisible(),false);
   assert.ok(await install.evaluate(e=>document.activeElement===e));
  }
  assert.deepEqual(await page.evaluate(()=>downloads),[]);
  for(const os of ['win','linux']){
   await install.click();
   await menu.locator('[data-install-os="'+os+'"]').click();
  }
  assert.deepEqual(await page.evaluate(()=>downloads),['win','linux']);
  await page.evaluate(()=>{deferredPwaInstallPrompt={prompt:()=>downloads.push('web')};});
  await install.click();
  await menu.locator('[data-browser-install]').click();
  assert.deepEqual(await page.evaluate(()=>downloads),['win','linux','web']);
  await login.click();
  await page.locator('#authSubmitBtn').waitFor();
  assert.deepEqual(errors,[]);
  console.log('Landing actions passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
