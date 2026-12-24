// h123 — the installed app opens on Log in, the browser still opens on the front page; the closed phone menu casts no shadow.
const path = require('path'); const { open } = require('./harness');
const FILE = process.env.RB_FILE || process.argv[2] || path.join(__dirname, '..', 'index.html');
let pass = 0, fail = 0; const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const at = p => p.evaluate(() => ({ s:screen, login:!!document.querySelector('.fx-login'), front:!!document.getElementById('landingNavBurger') }));
const phone = { viewport:{ width:412, height:860 }, secure:true };
async function web(){
  const { browser, page, errors } = await open(FILE, phone); await page.waitForSelector('#landingNavBurger', { timeout:30000 }); let r = await at(page); ok(r.s==='landing' && r.front, 'a browser opens on the front page', r);
  const m = () => page.evaluate(() => { const c = getComputedStyle(document.getElementById('landingMobileMenu')); return [c.visibility, c.boxShadow]; });
  // the menu slides for 0.28 s; a busy machine draws that later, so wait for the end of it instead of a fixed time
  const settled = v => page.waitForFunction(v => getComputedStyle(document.getElementById('landingMobileMenu')).visibility === v, v, { timeout:10000 }).catch(() => {});
  r = await m(); ok(r[0]==='hidden' && r[1]==='none', 'the closed menu is hidden and casts no shadow', r); await page.click('#landingNavBurger'); await settled('visible'); r = await m(); ok(r[0]==='visible' && r[1]!=='none', 'the menu opens', r);
  await page.click('#landingMobileMenuClose'); await settled('hidden'); r = await m(); ok(r[0]==='hidden' && r[1]==='none', 'and closes again', r);
  ok(!errors.filter(e => !/ERR_|Failed to load|favicon/.test(e)).length, 'no page errors (browser)', errors); await browser.close();
}
async function app(name, initScript){
  const { browser, page, errors } = await open(FILE, { ...phone, initScript }); await page.waitForSelector('.fx-login, #landingNavBurger', { timeout:30000 }); await page.waitForTimeout(300);
  let r = await at(page); ok(r.s==='login' && r.login && !r.front, name + ' opens on Log in', r);
  await page.click('#authModeSwitchSignup'); await page.waitForTimeout(200); ok(await page.evaluate(() => authMode==='signup' && screen==='login'), name + ': Sign up is there'); await page.evaluate(() => { authMode = 'login'; renderLogin(); });
  await page.click('#backToLandingLink'); await page.waitForTimeout(300); r = await at(page); ok(r.s==='landing' && r.front, name + ': the front page is one tap away', r);
  await page.evaluate(() => renderLanding()); r = await at(page); ok(r.front, name + ': it stays there on a redraw', r);
  await page.evaluate(() => { rbSeeFront = false; currentUser = null; screen = 'landing'; renderLanding(); }); r = await at(page); ok(r.s==='login' && r.login, name + ': signed out later, Log in again', r);
  ok(!errors.filter(e => !/ERR_|Failed to load|favicon/.test(e)).length, 'no page errors (' + name + ')', errors); await browser.close();
}
(async () => {
  await Promise.all([web(), app('the Play app', () => { try{ sessionStorage.setItem('rb_play_app', '1'); }catch(e){} }), app('an installed web app', () => { window.__rbAppShell = true; })]);
  console.log(`h123 app first screen: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
