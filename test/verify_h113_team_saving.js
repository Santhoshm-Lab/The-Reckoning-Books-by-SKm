// h113 — two people in one company: nothing is lost, the other person's entries appear without a refresh,
// and when both change the same record both versions are kept.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out113'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || process.argv[2] || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
async function run(rbz){
  const tag = rbz ? 'compressed: ' : 'plain: ';
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 }, secure:true, rbz, initScript:() => { window.__liveMock = true; } });
  const until = (fn, a) => page.waitForFunction(fn, a, { timeout:6000 }).then(() => true, () => false);
  await page.evaluate(async () => {
    __fsStore.users = { u1:{ id:'u1', name:'Asha', username:'asha', role:'user', plan:'paid', planExpiry:'2099-01-01' } }; currentUser = { ...__fsStore.users.u1 };
    window.mk = (id, amt, o) => ({ id, date:'2026-12-20', type:'Receipt', narration:id, createdAt:new Date().toISOString(), entries:[{ ledgerId:'l_cash', dr:amt, cr:0 }, { ledgerId:'k_s', dr:0, cr:amt }], ...(o || {}) });
    __fsStore.companies = { co1:{ id:'co1', name:'Demo Trading Co.', ownerId:'u1', country:'India', fyStart:'2026-04-01', booksFrom:'2026-04-01', currencySymbol:'₹', phone:'1', ledgers:[{ id:'l_cash', name:'Cash', group:'cash', opening:0 }, { id:'k_s', name:'Sales', group:'sales', opening:0 }],
      vouchers:Array.from({ length:30 }, (_, i) => mk('old' + i, i + 1)) } };
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone', '1'); }catch(e){}
    await loadCompanies(); await enterCompanyApp(companies.find(c => c.id==='co1')); tourStep = -1; modal = null; view = 'daybook'; render();
    window.db1 = async () => (await db.collection('companies').doc('co1').get()).data();
    // Bilal's browser saves: his change is made to what is stored at that moment
    window.other = async fn => { const d = await db1(); fn(d); __fsOther('companies/co1', c => { for(const k of Object.keys(c)) if(/^zs?_/.test(k)) delete c[k]; Object.assign(c, d, { tw:{ r:((c.tw || {}).r || 0) + 1, u:'u2', n:'Bilal', d:'other' } }); return c; }); };
    window.said = []; const t = toast; toast = (m, o) => { said.push(m); return t(m, o); };
  });
  await page.waitForTimeout(1200);
  // 1. appears without a refresh
  await page.evaluate(() => other(d => { d.vouchers.push(mk('B1', 777)); }));
  ok(await until(() => state.vouchers.some(v => v.id==='B1') && /B1/.test(document.getElementById('app').innerText)), tag + 'a teammate’s entry appears on the Day Book by itself');
  ok(await until(() => said.some(x => /Bilal added 1 entry/.test(x))), tag + 'and a short message names them');
  // 2. both add at the same instant (Bilal's save lands before the live update is handled)
  let r = await page.evaluate(async () => { state.vouchers.push(mk('A2', 5)); const p = saveVouchers(); other(d => { d.vouchers.push(mk('B2', 6)); }); await p; await new Promise(r => setTimeout(r, 300)); state.vouchers.push(mk('A3', 5)); await saveVouchers(); const d = (await db1()).vouchers.map(v => v.id); return { d, s:state.vouchers.map(v => v.id) }; });
  ok(['A2', 'B2', 'A3', 'B1'].every(x => r.d.includes(x) && r.s.includes(x)) && r.d.length===34 && new Set(r.d).size===34, tag + 'both people’s entries are kept', r.d.slice(-6));
  // 3. same entry changed by both
  r = await page.evaluate(async () => { said.length = 0; __liveMock = false; await other(d => { d.vouchers.find(v => v.id==='old3').narration = 'Bilal wrote this'; }); const v = state.vouchers.find(v => v.id==='old3'); v.narration = 'Asha wrote this'; await saveVouchers(); __liveMock = true; await new Promise(r => setTimeout(r, 300));
    const d = await db1(); return { db:d.vouchers.filter(v => v.id==='old3').map(v => v.narration), clash:(d.teamClash || []).map(c => [c.theirs.narration, c.theirsBy, c.by]), said, bar:!!document.getElementById('teamClashBar') }; });
  ok(r.db.join()==='Asha wrote this' && JSON.stringify(r.clash)===JSON.stringify([['Bilal wrote this', 'Bilal', 'Asha']]) && r.said.some(x => /both changed the same entry/.test(x)), tag + 'both versions are kept and the person is told', r);
  await page.evaluate(() => { document.activeElement && document.activeElement.blur(); render(); });
  ok(await page.$('#teamClashBar button') !== null, tag + 'the Day Book shows a reminder');
  if(await page.$('#teamClashBar button')){
    await page.click('#teamClashBar button'); await page.waitForSelector('#teamClashBg .tm-row'); if(!rbz) await page.screenshot({ path:OUT + '/both.png' });
    const txt = await page.innerText('#teamClashBg'); ok(/Bilal wrote this/.test(txt) && /Asha wrote this/.test(txt), tag + 'the window shows both versions', txt.slice(0, 300));
    await page.click('#teamClashBg [data-tm="use"]'); ok(await until(async () => state.vouchers.find(v => v.id==='old3').narration==='Bilal wrote this' && !(currentCompany.teamClash || []).length), tag + 'their version can be put in the books');
    r = await page.evaluate(async () => { await new Promise(r => setTimeout(r, 200)); const d = await db1(); return [d.vouchers.find(v => v.id==='old3').narration, (d.teamClash || []).length]; }); ok(r[0]==='Bilal wrote this' && r[1]===0, tag + '…and it is saved', r);
    await page.keyboard.press('Escape'); ok(!(await page.$('#teamClashBg')), tag + 'Escape closes the window');
  }
  // 4. deleted there, untouched here: gone; deleted here, changed there: kept
  r = await page.evaluate(async () => { await other(d => { d.vouchers = d.vouchers.filter(v => v.id!=='old4'); }); await new Promise(r => setTimeout(r, 300)); const gone = !state.vouchers.some(v => v.id==='old4');
    __liveMock = false; await other(d => { d.vouchers.find(v => v.id==='old6').narration = 'changed there'; }); state.vouchers = state.vouchers.filter(v => v.id!=='old6'); await saveVouchers(); __liveMock = true; const d = await db1();
    return { gone, dbGone:!d.vouchers.some(v => v.id==='old4'), kept:(d.vouchers.find(v => v.id==='old6') || {}).narration, here:(state.vouchers.find(v => v.id==='old6') || {}).narration }; });
  ok(r.gone && r.dbGone && r.kept==='changed there' && r.here==='changed there', tag + 'deleting: a plain delete is followed, a delete never wins over a change', r);
  // 5. settings-style records and company details
  r = await page.evaluate(async () => { __liveMock = false; await other(d => { d.phone = '222'; d.cosx = { ...(d.cosx || {}), ev:{ b:{ ref:'B' } } }; }); currentCompany.address = 'Asha Street'; await saveCompanyMeta(currentCompany); state.cosx = { ...(state.cosx || {}), ev:{ ...((state.cosx || {}).ev || {}), a:{ ref:'A' } } }; await uaeSaveField('cosx'); __liveMock = true;
    const d = await db1(); return [d.phone, d.address, Object.keys(d.cosx.ev).sort().join(), currentCompany.phone, Object.keys(state.cosx.ev).sort().join()]; });
  ok(r.join('|')==='222|Asha Street|a,b|222|a,b', tag + 'company details and settings changed by both are both kept', r);
  // 6. typing is never disturbed
  await page.evaluate(() => { view = 'daybook'; modal = null; render(); }); const box = await page.$('#app .module-search input'); await box.click(); await page.keyboard.type('hel');
  await page.evaluate(() => other(d => { d.vouchers.push(mk('B9', 9)); })); await page.waitForTimeout(700); await page.keyboard.type('lo');
  r = await page.evaluate(() => [document.activeElement && document.activeElement.value, state.vouchers.some(v => v.id==='B9')]); ok(r[0]==='hello' && r[1], tag + 'an update while typing keeps the text and the cursor', r);
  await page.evaluate(() => { document.activeElement.blur(); const i = document.querySelector('#app .module-search input'); if(i){ i.value = ''; i.dispatchEvent(new Event('input', { bubbles:true })); } });
  // 7. the entry open in the form is changed by someone else
  r = await page.evaluate(async () => { said.length = 0; await new Promise(r => setTimeout(r, 300)); vform = { id:'old8', type:'Receipt', date:'2026-12-20', entries:[] }; await other(d => { d.vouchers.find(v => v.id==='old8').narration = 'Bilal 8'; }); await new Promise(r => setTimeout(r, 300)); const warned = said.some(x => /Bilal just changed the entry you have open/.test(x));
    const i = state.vouchers.findIndex(v => v.id==='old8'); state.vouchers[i] = { ...state.vouchers[i], narration:'Asha 8' }; vform = null; await saveVouchers(); await new Promise(r => setTimeout(r, 200)); const d = await db1(); return { warned, now:d.vouchers.find(v => v.id==='old8').narration, kept:(d.teamClash || []).map(c => c.theirs.narration) }; });
  ok(r.warned && r.now==='Asha 8' && r.kept.join()==='Bilal 8', tag + 'someone changes the entry that is open in the form: warned, and theirs is kept', r);
  // 8. fixed numbering: the same number twice
  r = await page.evaluate(async () => { said.length = 0; await vxSeriesSwitchOn(); await new Promise(r => setTimeout(r, 200)); __liveMock = false; const n = vxNextNo('Receipt', '2026-12-20');
    await other(d => { d.vouchers.push(mk('BN', 1, { createdAt:'2026-12-23T01:00:00.000Z' })); d.vEntry.meta.BN = { no:n }; }); state.vouchers.push(mk('AN', 1, { createdAt:'2099-01-01T00:00:00.000Z' })); vxMeta('AN', true).no = n; await saveVouchers(); await vxSave(); __liveMock = true; await new Promise(r => setTimeout(r, 300));
    const b = [...document.querySelectorAll('.toast-action')].find(x => /next number/.test(x.textContent)); if(b) b.click(); await new Promise(r => setTimeout(r, 400)); const d = await db1(); return { warned:!!b, a:d.vEntry.meta.AN.no, b:d.vEntry.meta.BN.no, n }; });
  ok(r.warned && r.b===r.n && r.a!==r.n && r.a, tag + 'the same number used twice: the later entry gets the next one', r);
  // 9. automatic entries are posted once when two people open the company together
  r = await page.evaluate(async () => { currentCompany.autoPostSettings = { enabled:true, ceiling:100000 }; const t = () => ({ id:'rt1', name:'Rent', type:'Payment', ledgerA:'k_s', ledgerB:'l_cash', amount:500, frequency:'monthly', nextDueDate:'2026-12-01', active:true, autoPost:true });
    state.recurringTemplates = [t()]; const n = runAutoPostDueTemplates(); const a = state.vouchers.filter(v => v.fromRecurring==='rt1').map(v => v.id); state.vouchers = state.vouchers.filter(v => v.fromRecurring!=='rt1'); state.recurringTemplates = [t()]; runAutoPostDueTemplates(); const b = state.vouchers.filter(v => v.fromRecurring==='rt1').map(v => v.id); return { n, a, b }; });
  ok(r.n >= 1 && r.a.join()===r.b.join(), tag + 'an automatic entry has the same id on every computer', r);
  // 10. no internet, then back
  r = await page.evaluate(async () => { await new Promise(r => setTimeout(r, 400)); __fsOffline = true; state.vouchers.push(mk('OFF', 3)); const p = saveVouchers(); await new Promise(r => setTimeout(r, 500)); const st = syncStatus; await other(d => { d.vouchers.push(mk('ONB', 3)); }); __fsOffline = false; await p; for(let i = 0; i < 60 && syncStatus==='saving'; i++) await new Promise(r => setTimeout(r, 100)); /* the numbering is stored a moment later */ const d = (await db1()).vouchers.map(v => v.id); return { st, off:d.includes('OFF'), on:d.includes('ONB'), end:syncStatus }; });
  ok(r.st==='saving' && r.off && r.on && r.end==='saved', tag + 'internet lost and back: both entries are saved', r);
  // 11. restore replaces, and is not merged; the kept versions are not part of a backup
  r = await page.evaluate(async () => { const f = JSON.parse(JSON.stringify(buildCompanyBackup())); const priv = 'teamClash' in f.companySettings || 'tw' in f.companySettings; f.vouchers = f.vouchers.slice(0, 3); const x = await restoreCompanyBackup(f); const d = await db1(); state.vouchers.push(mk('AR', 1)); const p = saveVouchers(); other(c => { c.vouchers.push(mk('BR', 1)); }); await p; await new Promise(r => setTimeout(r, 300)); return { ok:x.ok, n:d.vouchers.length, after:(await db1()).vouchers.length, here:state.vouchers.length, priv }; });
  ok(r.ok && r.n===3 && r.after===5 && r.here===5 && !r.priv, tag + 'a restore replaces the books and saving together works afterwards', r);
  // 12. leaving the company stops the updates
  r = await page.evaluate(async () => { const c = RBZ.team.cur; currentCompany = null; await other(d => { d.vouchers.push(mk('LATE', 1)); }); await new Promise(r => setTimeout(r, 300)); return [!!c, state.vouchers.some(v => v.id==='LATE'), !!RBZ.team.cur]; });
  ok(r[0] && !r[1] && !r[2], tag + 'nothing arrives after leaving the company', r);
  const bad = errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e)); ok(!bad.length, tag + 'no page errors', bad.slice(0, 3));
  await browser.close();
}
(async () => {
  await Promise.all([run(false), run(true)]);
  console.log(`h113 team saving: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
