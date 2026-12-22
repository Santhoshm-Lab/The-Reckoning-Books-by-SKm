// h70 — E-Invoicing Hub for India (IRP), UAE (PINT AE / ASP), Kenya (eTIMS), Ghana (E-VAT) and Botswana (BURS e-billing).
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out70'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const IRN = 'a'.repeat(32) + '0123456789abcdef0123456789abcdef';
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 } });
  await page.evaluate(async () => {
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Asha Free', username:'asha', role:'user', plan:'free' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); await loadFeatureFlags(); await loadCompanies();
    window.__dl = []; uaeDownload = (n, t) => { window.__dl.push({ n, t }); };
  });
  // ---- 1. every demo company: the module is there, with sample data and the right file
  const DEMOS = { co_skdemo:'India', co_demo:'UAE', co_kedemo:'Kenya', co_ghdemo:'Ghana', co_bwdemo:'Botswana' };
  for(const [id, c] of Object.entries(DEMOS)){
    const r = await page.evaluate(async (id) => {
      await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id===id)))); tourStep=-1; modal=null; goToTab('einv'); await new Promise(r => setTimeout(r, 250));
      const nav = [...document.querySelectorAll('#appSidebar .navtab')].map(b => b.dataset.tab).includes('einv');
      const hub = einvDemoHub(), reg = einvRegime(hub), list = einvList(hub), need = list.filter(x => x.need), k = einvCounts(hub, reg, list);
      const f = need.length ? einvFile(need[0].v) : null;
      const head = (document.querySelector('.masthead h1, .masthead-title, h1') || {}).textContent || '';
      return { nav, head:document.getElementById('app').textContent.includes('E-Invoicing'), ro:isReadOnlyMode(), need:need.length, k, file:f && f.name, text:f ? f.text.slice(0, 4000) : '', score:einvReadiness().score, rec:document.querySelectorAll('[data-einv-edit]').length };
    }, id);
    ok(r.nav && r.head, `${c}: E-Invoicing is in the sidebar and opens`);
    ok(r.need > 0 && r.k.approved > 0, `${c}: sample e-invoices in the demo (need ${r.need}, approved ${r.k.approved}, rejected ${r.k.rejected})`);
    ok(r.ro, `${c}: demo stays view-only`);
    const t = r.text;
    const fileOk = c==='India' ? /"Version": "1.1"/.test(t) && /"DocDtls"/.test(t) && /"ItemList"/.test(t)
      : c==='UAE' ? /urn:peppol:pint:billing-1@ae-1/.test(t) && /<cbc:InvoiceTypeCode>380/.test(t)
      : c==='Kenya' ? /"taxRtB": 16/.test(t) && /"itemList"/.test(t) && /"bhfId": "00"/.test(t)
      : c==='Ghana' ? /"levyAmountA"/.test(t) && /"flag": "INVOICE"/.test(t) && /"currency": "GHS"/.test(t)
      : /DRAFT/.test(t) && /"currency": "BWP"/.test(t);
    ok(fileOk, `${c}: the e-invoice file is in the right layout (${r.file})`);
    ok(r.score > 0, `${c}: readiness score ${r.score}%`);
    await page.screenshot({ path:`${OUT}/t_${c.toLowerCase()}_home.png` });
  }
  // demo: invoices list, QR, read-only buttons
  const d = await page.evaluate(async () => {
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_skdemo')))); tourStep=-1; modal=null; goToTab('einv');
    einvUi.tab='list'; einvUi.st='all'; einvUi.per='365'; render(); await new Promise(r => setTimeout(r, 250));
    const rows = document.querySelectorAll('.einv-tbl tr').length, rec = document.querySelectorAll('[data-einv-edit]').length, qr = document.querySelector('[data-einv-qr]');
    window.__dl = []; document.querySelector('[data-einv-dl]').click(); await new Promise(r => setTimeout(r, 100));
    if(qr) qr.click(); await new Promise(r => setTimeout(r, 150));
    const box = !!document.querySelector('#einvQrBox svg'); document.getElementById('einvQrBox')?.remove();
    return { rows, rec, box, dl:window.__dl.length };
  });
  ok(d.rows > 5 && d.rec===0, 'demo Invoices list shows the invoices with no Record / Reject buttons (view-only)');
  ok(d.dl===1 && d.box, 'the e-invoice file still downloads in the demo, and the QR code opens');
  await page.screenshot({ path:`${OUT}/t_india_list.png` });

  // ---- 2. a user's own Kenya company: record, reject, cancel, settings — saved
  const ke = await page.evaluate(async () => {
    const src = JSON.parse(JSON.stringify(__fsStore.companies.co_kedemo)); Object.assign(src, { id:'co_ke_own', name:'Wanjiku Traders', ownerId:'u1', groupId:null }); delete src.demoVersion;
    const sales = src.vouchers.filter(v => v.type==='Sales' && v.vat && v.vat.cu).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3); sales.forEach(v => { delete v.vat.cu; });
    __fsStore.companies.co_ke_own = src; await loadCompanies();
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_ke_own')))); tourStep=-1; modal=null; goToTab('einv');
    einvUi.tab='list'; einvUi.st='act'; einvUi.per='365'; render(); await new Promise(r => setTimeout(r, 200));
    const before = document.querySelectorAll('[data-einv-edit][data-m="rec"]').length;
    const ids = sales.map(v => v.id);
    document.querySelector(`[data-einv-edit="${ids[0]}"][data-m="rec"]`).click(); await new Promise(r => setTimeout(r, 80));
    document.getElementById('einvRef').value = 'KRACU0100004521/777001'; document.getElementById('einvQr').value = 'https://etims.kra.go.ke/verify/777001';
    document.querySelector(`[data-einv-save="${ids[0]}"]`).click(); await new Promise(r => setTimeout(r, 250));
    document.querySelector(`[data-einv-edit="${ids[1]}"][data-m="rej"]`).click(); await new Promise(r => setTimeout(r, 80));
    document.getElementById('einvWhy').value = 'Item classification code not found'; document.querySelector(`[data-einv-mark="${ids[1]}"]`).click(); await new Promise(r => setTimeout(r, 250));
    window.__dl = []; document.querySelector(`[data-einv-dl="${ids[2]}"]`).click(); await new Promise(r => setTimeout(r, 250));
    const doc = __fsStore.companies.co_ke_own, v0 = doc.vouchers.find(v => v.id===ids[0]);
    const hub = doc.einvHub || {}, html = invoiceHTMLForVoucher(ids[0]);
    const st = ids.map(id => { const x = einvList().find(y => y.v.id===id); return einvStatus(x, einvHub()).st; });
    einvUi.tab='settings'; render(); await new Promise(r => setTimeout(r, 120));
    document.getElementById('einvProv').value = 'eTIMS OSCU — Acme Integrator'; document.getElementById('einvBranch').value = '01'; document.getElementById('einvSaveCfg').click(); await new Promise(r => setTimeout(r, 200));
    return { before, cu:v0 && v0.vat && v0.vat.cu, st, recs:Object.keys(hub.recs || {}).length, why:(hub.recs || {})[ids[1]] && hub.recs[ids[1]].why, dl:window.__dl.length, printCu:/KRACU0100004521\/777001/.test(html || ''), printQr:/einv-pblock[\s\S]*<svg/.test(html || ''), cfg:(__fsStore.companies.co_ke_own.einvHub || {}).cfg, bhf:JSON.parse(einvFile(state.vouchers.find(v => v.id===ids[2])).text).bhfId };
  });
  ok(ke.before >= 3, 'own Kenya company: sales without a CU number need action: ' + ke.before);
  ok(ke.cu==='KRACU0100004521/777001' && ke.st[0]==='approved', 'recording the eTIMS CU number saves it on the sale and marks it approved');
  ok(ke.st[1]==='rejected' && /classification/.test(ke.why || ''), 'a rejection is kept with its reason');
  ok(ke.st[2]==='generated' && ke.dl===1, 'downloading the file marks the invoice “File made”');
  ok(ke.printCu && ke.printQr, 'the tax invoice prints the CU number and the QR code');
  ok(ke.cfg && ke.cfg.provider==='eTIMS OSCU — Acme Integrator' && ke.cfg.branch==='01' && ke.bhf==='01', 'settings are saved, and the branch ID goes into the eTIMS file');
  await page.evaluate(() => { einvUi.tab='list'; einvUi.st='all'; render(); }); await page.waitForTimeout(200);
  await page.screenshot({ path:`${OUT}/t_kenya_own_list.png` });

  // ---- 3. own UAE company: reference + CSV import + print
  const ae = await page.evaluate(async () => {
    const src = JSON.parse(JSON.stringify(__fsStore.companies.co_demo)); Object.assign(src, { id:'co_ae_own', name:'Gulf Trading LLC', ownerId:'u1', groupId:null }); delete src.demoVersion;
    __fsStore.companies.co_ae_own = src; await loadCompanies();
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_ae_own')))); tourStep=-1; modal=null; goToTab('einv');
    const reg0 = einvRegime();
    einvUi.tab='settings'; render(); await new Promise(r => setTimeout(r, 100));
    document.getElementById('einvMode').value = 'yes'; document.getElementById('einvFrom').value = '2026-07-01'; document.getElementById('einvProv').value = 'Sample ASP'; document.getElementById('einvSaveCfg').click(); await new Promise(r => setTimeout(r, 200));
    const need = einvList().filter(x => x.need).sort((a, b) => b.v.date.localeCompare(a.v.date));
    const ok1 = await einvRecord(need[0].v.id, { ref:'5f1c2a3b-0d4e-4f5a-9b6c-7d8e9f0a1b2c', ack:'Delivered', ackDt:'2026-12-01', qr:'' });
    const csv = `Invoice no,Reference,Status,Date\n${einvNo(need[1].v)},ASP-0001,Delivered,2026-12-02\n${einvNo(need[2].v)},ASP-0002,Delivered,2026-12-02\nNOPE/1,ASP-9,,`;
    await einvImport(csv, 'responses.csv');
    const st = need.slice(0, 3).map(x => einvStatus(x, einvHub()).st), html = invoiceHTMLForVoucher(need[0].v.id) || '';
    return { soon:reg0.st, ok1, st, saved:Object.keys((__fsStore.companies.co_ae_own.einvHub || {}).recs || {}).length, print:/UAE e-invoicing — ASP message ID \/ e-invoice UUID:[\s\S]*5f1c2a3b/.test(html) };
  });
  ok(ae.soon==='soon', 'UAE company below the threshold: e-invoicing shown as coming (mandatory 1 Jul 2027)');
  ok(ae.ok1 && ae.st.every(s => s==='approved') && ae.saved >= 3, 'UAE: references from the ASP are recorded by hand and from a CSV of responses');
  ok(ae.print, 'UAE: the e-invoice reference prints on the tax invoice');

  // ---- 4. own India company: IRN checks, register, print
  const ind = await page.evaluate(async (IRN) => {
    const src = JSON.parse(JSON.stringify(__fsStore.companies.co_skdemo)); Object.assign(src, { id:'co_in_own', name:'Asha Industries', ownerId:'u1', groupId:null }); delete src.demoVersion;
    const cust = src.ledgers.find(l => /Rahul Enterprises/.test(l.name)); cust.gstin = src.gstin; cust.state = 'Maharashtra';
    __fsStore.companies.co_in_own = src; await loadCompanies();
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_in_own')))); tourStep=-1; modal=null; goToTab('einv');
    einvHub().cfg.mode = 'yes'; einvHub().cfg.from = '2017-04-01';
    const need = einvList().filter(x => x.need).sort((a, b) => b.v.date.localeCompare(a.v.date)), vid = need[0].v.id;
    const bad = await einvRecord(vid, { ref:'12345' }), msg = einvUi.msg;
    const good = await einvRecord(vid, { ref:IRN, ack:'112610000012345', ackDt:'2026-12-05 10:20:00', qr:'eyJhbGciOiJSUzI1NiJ9.eyJkYXRhIjoiIn0.sig' });
    const reg = (__fsStore.companies.co_in_own.einvoiceRegister || {})[vid], html = invoiceHTMLForVoucher(vid) || '';
    return { need:need.length, bad, msg, good, reg:reg && reg.irn, st:einvStatus(need[0], einvHub()).st, print:html.includes(IRN), checks:einvChecks(need[1] || need[0]).map(c => c.t) };
  }, IRN);
  ok(ind.need > 0, 'India: B2B invoices to customers with a GSTIN need an IRN: ' + ind.need);
  ok(!ind.bad && /64 characters/.test(ind.msg), 'India: a wrong IRN is refused with a clear message');
  ok(ind.good && ind.reg===IRN && ind.st==='approved' && ind.print, 'India: the IRN goes into the IRN register and prints on the tax invoice');

  // ---- 5. AI Accountant + phone
  const ai = await page.evaluate(() => { const a = aiChatAnswer('How is our e-invoicing going?'); return a && a.text; });
  ok(/GST e-invoicing/.test(ai || '') && /approved/.test(ai || ''), 'the AI Accountant answers e-invoicing questions: ' + String(ai).slice(0, 80));
  await page.setViewportSize({ width:390, height:844 });
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_ghdemo')))); tourStep=-1; modal=null; goToTab('einv'); einvUi.tab='list'; einvUi.st='all'; render(); });
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'the hub fits a phone screen');
  await page.screenshot({ path:`${OUT}/t_ghana_phone.png` });
  ok(await page.evaluate(() => (/^h(7\d|[89]\d)/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD))), 'build label h70 or later');
  const errs = errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
  ok(!errs.length, 'no script errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`h70 e-invoicing hub: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
