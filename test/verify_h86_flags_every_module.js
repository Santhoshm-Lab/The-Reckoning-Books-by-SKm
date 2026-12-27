// h86 — every country module (tax, company law, e-invoicing, payroll / statutory) shows only the open company's own flag and colours.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out86'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const FLAG = { in:'🇮🇳', ae:'🇦🇪', gb:'🇬🇧', ie:'🇮🇪', ke:'🇰🇪', bw:'🇧🇼', gh:'🇬🇭', us:'🇺🇸' };
const STRIPE = { in:/255, 153, 51/, ae:/0, 115, 47/, gb:/200, 16, 46/, ie:/255, 136, 62/, ke:/187, 0, 0/, bw:/117, 170, 219/, gh:/252, 209, 22/, us:/178, 34, 52/ };
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true }; await ensureSkDemoCompany(); await loadCompanies(); });
  const C = [['co_skdemo','in',['gst','roc','einv','payroll']], ['co_demo','ae',['vat','uaecorp','einv','payroll']], ['co_kedemo','ke',['aftax','afcorp','einv','payroll']], ['co_bwdemo','bw',['aftax','afcorp','einv','payroll']], ['co_ghdemo','gh',['aftax','afcorp','einv','payroll']],
    ['co_usdemo','us',['ustax','uscorp','einv','payroll']], ['co_ukdemo','gb',['gbtax','gbcorp','einv','payroll']], ['co_iedemo','ie',['gbtax','gbcorp','einv','payroll']], ['co_ukstdemo','gb',['gbtax','gbcorp','einv','payroll']], ['co_iestdemo','ie',['gbtax','gbcorp','einv','payroll']]];
  for(const [id, cc, views] of C){
    for(const v of views){
      const r = await page.evaluate(async ([id, v, FLAG]) => {
        const c = companies.find(x => x.id===id); if(!c) return { none:true };
        if(!currentCompany || currentCompany.id!==id){ await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null; }
        view = v; if(v==='payroll') payrollSubTab = 'statutory'; if(typeof giUi!=='undefined') giUi.vt = 'home'; if(typeof gicUi!=='undefined') gicUi.vt = 'home'; render(); window.scrollTo(0, 0);
        const app = document.getElementById('app'), txt = app ? app.textContent : '', found = Object.entries(FLAG).filter(([, f]) => txt.includes(f)).map(([k]) => k);
        const heroes = [...document.querySelectorAll('#app .uae-hero')].map(h => getComputedStyle(h, "::before")).filter(s => s.display !== "none" && s.content !== "none").map(s => s.backgroundImage);
        return { cc:document.body.dataset.rbCc, found, heroes, view };
      }, [id, v, FLAG]);
      if(r.none){ ok(false, `${id} missing`); continue; }
      ok(r.cc===cc && r.found.every(k => k===cc) && r.heroes.every(b => STRIPE[cc].test(b)), `${id} ${v}: body ${r.cc}; flags shown [${r.found.join(',') || '—'}]; ${r.heroes.length} hero(es) in ${cc.toUpperCase()} colours`);
      if(v==='einv') await page.screenshot({ path:`${OUT}/t_einv_${id}.png`, clip:{ x:180, y:60, width:1260, height:300 } });
    }
  }
  const e = clean(errors); await browser.close();
  ok(!e.length, 'no errors ' + e.slice(0, 3).join(' | '));
  console.log(`h86 flags in every module: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
