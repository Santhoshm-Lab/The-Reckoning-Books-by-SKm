// h85 — country flags drawn as pictures from the embedded flag font (Windows shows flag emoji as letters such as "GB").
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out85'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
async function fontsOf(page, cdp, sel){
  const { root } = await cdp.send('DOM.getDocument', { depth:-1 }); const q = await cdp.send('DOM.querySelectorAll', { nodeId:root.nodeId, selector:sel }), out = [];
  for(const id of q.nodeIds.slice(0, 12)){ try{ const r = await cdp.send('CSS.getPlatformFontsForNode', { nodeId:id }); out.push(r.fonts.map(f => f.familyName + (f.isCustomFont ? '*' : '')).join('+')); }catch(e){ out.push('err'); } }
  return out;
}
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  const cdp = await page.context().newCDPSession(page); await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
  await page.evaluate(() => document.fonts.ready); await page.waitForFunction(() => window.RB_FLAGS_READY === true, null, { timeout:10000 }).catch(() => {});
  // the landing page "Books for" switch
  await page.addStyleTag({ content:'*{content-visibility:visible!important}' }); await page.evaluate(() => { const el = document.querySelector('.lx-switch'); if(el) el.scrollIntoView({ block:'center' }); }); await page.waitForTimeout(500); // both rows of flags are drawn, also the one below the window
  const L = await fontsOf(page, cdp, '.lx-switch .lx-flag'), n = await page.evaluate(() => document.querySelectorAll('.lx-switch .lx-flag').length);
  ok(n >= 8 && L.length >= 8 && L.every(f => /Twemoji|RB Flags/i.test(f) && /\*/.test(f)), `landing "Books for": all ${n} flags drawn from the embedded flag font (${L.slice(0, 3).join(' | ')})`);
  const sw = await page.$('.lx-switch'); if(sw) await sw.screenshot({ path:OUT + '/t_books_for.png' });
  const reg = await page.evaluate(() => [...document.fonts].filter(f => /U\+1F1E6/i.test(f.unicodeRange)).map(f => f.family.replace(/["']/g, '') + ':' + f.status));
  ok(['RB Flags','Inter','Bricolage Grotesque','Manrope'].every(fm => reg.some(r => r.startsWith(fm + ':'))), `flag font registered under the app's font names (${reg.join(', ')})`);
  // inside the app: UK / Ireland hero flags, country chip
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true }; await ensureSkDemoCompany(); await loadCompanies();
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id === 'co_iedemo')))); tourStep = -1; modal = null; view = 'gbtax'; giUi.vt = 'home'; render(); window.scrollTo(0, 0); });
  await page.waitForTimeout(300);
  const H = await fontsOf(page, cdp, '.uae-hero .uae-flag');
  ok(H.length === 1 && /Twemoji|RB Flags/i.test(H[0]), `Ireland Tax Centre hero flag drawn as a picture (${H[0]})`);
  await page.screenshot({ path:OUT + '/t_ie_hero.png', clip:{ x:180, y:0, width:1260, height:320 } });
  // Create Company country buttons
  const cc = await page.evaluate(() => (typeof giCoCountryButtons==='function') ? 1 : 0);
  const e = clean(errors); await browser.close();
  ok(!e.length, 'no errors ' + e.slice(0, 3).join(' | '));
  console.log(`h85 flag pictures: ${pass} passed, ${fail} failed`); void cc;
  process.exit(fail ? 1 : 0);
})();
