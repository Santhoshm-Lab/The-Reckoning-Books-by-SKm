// h88 — India-only wording stays in India: AI inbox (TDS / advance tax), "GST Ready" badge, FY help, UAN/ESI note, chat, health score.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const BAD = /Universal Account|Insured Person|TDS may be missed|Advance tax due|GST Ready|In India this is 1 April|UAN and ESI|GSTR-2B|GST returns filed|GST &(amp;)? Tax Copilot|No GST on/;
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true }; await ensureSkDemoCompany(); await loadCompanies(); });
  const C = [['co_demo','ae'],['co_kedemo','ke'],['co_bwdemo','bw'],['co_ghdemo','gh'],['co_usdemo','us'],['co_ukdemo','gb'],['co_iedemo','ie'],['co_ukstdemo','gb'],['co_iestdemo','ie']];
  for(const [id, cc] of C){
    const r = await page.evaluate(async ([id]) => {
      await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id===id)))); tourStep = -1; modal = null;
      const txt = {}; const app = () => document.getElementById('app').textContent;
      view = 'dashboard'; render(); txt.dash = app();
      view = 'ai'; aiTab = 'home'; render(); txt.ai = app();
      view = 'payroll'; payrollSubTab = 'employees'; employeeDraft = JSON.parse(JSON.stringify((state.employees||[])[0] || {})); render(); txt.emp = app();
      const d = document.createElement('div'); d.innerHTML = rbDisplayCurrency(employeeDraftForm()); txt.form = d.textContent;
      txt.formAttrs = [...d.querySelectorAll('[placeholder],[title]')].map(e => (e.getAttribute('placeholder')||'') + ' ' + (e.getAttribute('title')||'')).join(' | ');
      view = 'payroll'; payrollSubTab = 'payslips'; render(); txt.slips = [...document.querySelectorAll('#app .panel')].filter(p => p.offsetParent).map(p => p.textContent).join(' ');
      const badge = financialHealthBadges().find(b => b.id==='gst');
      const keys = aiInbox().map(i => i.key);
      const chat = aiChatAnswer('is advance tax due?'), chat2 = aiChatAnswer('show missed TDS');
      const hp = aiHealth().parts.find(p => p.k==='gst');
      return { txt, badge, keys, chat:chat && chat.text, chat2:chat2 && chat2.text, hp:hp && hp.label, fy:rbFyHelp88(currentCompany.country) };
    }, [id]);
    for(const [k, s] of Object.entries(r.txt)){ const m = s.match(BAD); ok(!m, `${id} ${k}: no India-only text${m ? ' — found "' + m[0] + '"' : ''}`); }
    ok(r.badge && /^(VAT|Sales Tax) Ready$/.test(r.badge.label) && (cc!=='us' || r.badge.label==='Sales Tax Ready'), `${id} badge ${r.badge && r.badge.label}`);
    ok(!r.keys.some(k => /^(tds|advtax|2b)\|/.test(k)), `${id} inbox has no TDS / advance tax / 2B items: ${r.keys.join(',')}`);
    ok(/Indian rules/.test(r.chat || '') && /Indian rules/.test(r.chat2 || ''), `${id} chat points TDS / advance tax to the country's rules`);
    ok(/^(VAT|Sales tax) returns filed$/.test(r.hp || ''), `${id} health part ${r.hp}`);
    ok(!/India/.test(r.fy), `${id} FY help: ${r.fy}`);
  }
  // FY help per country, India unchanged
  const fy = await page.evaluate(() => [rbFyHelp88('India'), rbFyHelp88(''), rbFyHelp88(RB_GB), rbFyHelp88(RB_IE), rbFyHelp88(RB_GH), rbFyHelp88('United States of America')]);
  ok(fy[0]==='In India this is 1 April.' && fy[1]==='In India this is 1 April.', 'India FY help unchanged');
  ok(/6 April/.test(fy[2]) && /Irish/.test(fy[3]) && /GRA/.test(fy[4]) && /US businesses/.test(fy[5]), 'UK / Ireland / Ghana / US FY help: ' + fy.slice(2).join(' | '));
  // the wizard shows it
  const wiz = await page.evaluate(() => { const sv = coform; coform = { ...coform, country:RB_GB }; const d = document.createElement('div'); d.innerHTML = coStepBooks(); coform = sv; return d.textContent; });
  ok(/6 April/.test(wiz) && !/In India this is 1 April/.test(wiz), 'company wizard (UK) shows the UK FY help');
  // India keeps its wording
  const ind = await page.evaluate(async () => {
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_skdemo')))); tourStep = -1; modal = null;
    const b = financialHealthBadges().find(x => x.id==='gst'); const d = document.createElement('div'); d.innerHTML = employeeDraftForm();
    view = 'payroll'; payrollSubTab = 'payslips'; render();
    return { label:b.label, note:/UAN and ESI Number feed/.test(d.textContent), stat:/Statutory Tax Report \(PF \/ ESI \/ PT \/ TDS\)/.test(document.getElementById('app').textContent), hp:aiHealth().parts.find(p => p.k==='gst').label, chat:(aiChatAnswer('is advance tax due?') || {}).text || '' };
  });
  ok(ind.label==='GST Ready' && ind.note && ind.stat && ind.hp==='GST returns filed' && !/Indian rules/.test(ind.chat), 'India unchanged: ' + JSON.stringify(ind));
  const e = clean(errors); await browser.close();
  ok(!e.length, 'no errors ' + e.slice(0, 3).join(' | '));
  console.log(`h88 no India text outside India: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
