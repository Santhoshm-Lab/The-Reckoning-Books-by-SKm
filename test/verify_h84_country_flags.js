// h84 — each country's own flag colours on its Tax / Company screens (UK and Ireland had the USA theme; Kenya, Botswana, Ghana the UAE one).
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out84'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true };
    await ensureSkDemoCompany(); await loadCompanies(); });
  const cases = [['co_ukdemo','gbtax','gb-hero','🇬🇧','uk_tax'], ['co_ukdemo','gbcorp','gb-hero','🇬🇧','uk_corp'], ['co_iedemo','gbtax','ie-hero','🇮🇪','ie_tax'], ['co_iedemo','gbcorp','ie-hero','🇮🇪','ie_corp'], ['co_ukstdemo','gbtax','gb-hero','🇬🇧','ukst_tax'], ['co_iestdemo','gbtax','ie-hero','🇮🇪','iest_tax'],
    ['co_kedemo','aftax','ke-hero','🇰🇪','ke_tax'], ['co_bwdemo','aftax','bw-hero','🇧🇼','bw_tax'], ['co_ghdemo','aftax','gh-hero','🇬🇭','gh_tax'], ['co_usdemo','ustax','us-hero','🇺🇸','us_tax']];
  for(const [id, v, cls, flag, shot] of cases){
    const r = await page.evaluate(async ([id, v]) => { const c = companies.find(x => x.id===id); if(!c) return null; await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null; view = v; if(typeof giUi!=='undefined') giUi.vt = 'home'; if(typeof gicUi!=='undefined') gicUi.vt = 'home'; render(); window.scrollTo(0, 0);
      const h = document.querySelector('.uae-hero'); if(!h) return { none:true }; const b = getComputedStyle(h, '::before').backgroundImage, bg = getComputedStyle(h).backgroundImage; return { cls:h.className, flag:(h.querySelector('.uae-flag') || {}).textContent, before:b, bg, us:/178, 34, 52/.test(b) }; }, [id, v]);
    ok(r && !r.none && r.cls.includes(cls) && r.flag.includes(flag) && (cls==='us-hero' || !r.cls.includes('us-hero')) && (cls==='us-hero' || !r.us), `${id} ${v}: ${cls} with ${flag} (got ${r && r.cls}; USA stripes ${r && r.us})`);
    await page.waitForTimeout(80); await page.screenshot({ path:`${OUT}/t_${shot}.png`, clip:{ x:180, y:60, width:1260, height:300 } });
  }
  const uae = await page.evaluate(async () => { const c = companies.find(x => x.id==='co_uaedemo'); if(!c) return 'none'; await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null; view = 'vat'; render(); const h = document.querySelector('.uae-hero'); return h ? h.className : 'no hero'; });
  ok(uae === 'uae-hero' || uae === 'none' || uae === 'no hero', `UAE keeps its own theme (${uae})`);
  const e = clean(errors); await browser.close();
  ok(!e.length, 'no errors ' + e.slice(0, 3).join(' | '));
  console.log(`h84 country flags: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
