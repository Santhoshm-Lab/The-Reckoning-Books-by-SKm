// When a company's books can't be read, the app must never show it as an empty company: the next save would replace the
// real books. It stays where it was, says so, and offers "Try again". Covers opening, switching, Refresh, Back, the Group
// Admin windows, chat shortcuts and a missing storage piece.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || require('path').join(__dirname, '..', 'index.html');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const seed = page => page.evaluate(async () => {
  try{ localStorage.setItem('reckoningBooksBySKm:tourDone', '1'); }catch(e){}
  __fsStore.users = { u1:{ id:'u1', name:'Asha', username:'asha', role:'user', plan:'paid', email:'asha@example.com' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
  const big = n => Array.from({ length:n }, (_, i) => ({ id:'v' + i, date:'2026-04-05', type:'Payment', narration:'Entry ' + i + ' ' + 'x'.repeat(40), entries:[{ ledgerId:'cash', dr:0, cr:i + 1 }, { ledgerId:'sales', dr:i + 1, cr:0 }] }));
  window.N = window.__big ? 6000 : 3;
  for(const [id, name] of [['a', 'Alpha Traders'], ['b', 'Beta Traders']]) await db.collection('companies').doc(id).set({ id, name, ownerId:'u1', groupId:null, country:'India', ledgers:JSON.parse(JSON.stringify(DEFAULT_LEDGERS)), vouchers:big(N), pendingVouchers:[{ id:'p' + id, type:'Payment', date:'2026-04-05', entries:[] }] });
  window.P = Object.getPrototypeOf(db.collection('companies').doc('a')); window.realGet = P.get;
  window.breakGet = id => { P.get = async function(){ if(this.path === 'companies/' + id) throw Object.assign(new Error('unavailable'), { code:'unavailable' }); return realGet.apply(this, arguments); }; };
  window.mend = () => { P.get = realGet; };
  window.count = async id => ((await realGet.call(db.collection('companies').doc(id))).data().vouchers || []).length;
  window.dlg = () => { const b = document.getElementById('coOpenFailBg'); return b ? b.innerText : ''; };
  window.co = id => companies.find(c => c.id === id);
  await loadCompanies(); screen = 'gateway'; renderGateway();
});
(async () => {
  const { browser, page, errors } = await open(FILE); await seed(page);
  // ---------- opening from the company list ----------
  let r = await page.evaluate(async () => { breakGet('a'); const w = __fsWrites.length; const res = await enterCompanyApp(co('a')); await saveVouchers().catch(() => {});
    return { res, screen, cur:!!currentCompany, dlg:dlg(), writes:__fsWrites.slice(w).filter(x => x.path.startsWith('companies/')).length, n:await count('a'), skel:!!document.querySelector('.skel-tab') }; });
  ok(r.res === false && r.screen === 'gateway' && !r.cur && !r.skel, 'a company that cannot be loaded is not opened: ' + JSON.stringify(r));
  ok(/Could not open Alpha Traders/.test(r.dlg) && /Nothing in it has changed/.test(r.dlg) && /Try again/.test(r.dlg), 'and the person is told: ' + r.dlg);
  ok(r.writes === 0 && r.n === 3, 'nothing is written to it');
  if (process.env.OUT) await page.screenshot({ path: process.env.OUT + '/load_fail.png' });
  await page.click('#coOpenRetryBtn'); await page.waitForTimeout(300);
  ok(/Could not open/.test(await page.evaluate(() => dlg())), 'Try again while still offline shows the message again');
  await page.evaluate(() => mend()); await page.click('#coOpenRetryBtn'); await page.waitForFunction(() => screen === 'app');
  ok(await page.evaluate(() => currentCompany.id === 'a' && state.vouchers.length === 3 && !dlg()), 'Try again opens it, with all its books, once the connection is back');

  // ---------- switching companies ----------
  r = await page.evaluate(async () => { state.vouchers.push({ id:'new1', date:'2026-04-06', type:'Payment', entries:[] }); breakGet('b'); const res = await enterCompanyApp(co('b')); const o = { res, id:currentCompany.id, n:state.vouchers.length, dlg:dlg(), app:screen };
    await saveVouchers(); o.a = await count('a'); o.b = await count('b'); document.getElementById('coOpenCloseBtn').click(); o.closed = !dlg(); mend(); return o; });
  ok(r.res === false && r.id === 'a' && r.app === 'app' && r.n === 4 && /Beta Traders/.test(r.dlg) && r.closed, 'a failed switch leaves the first company open: ' + JSON.stringify(r));
  ok(r.a === 4 && r.b === 3, 'and saves still go to the right company');
  r = await page.evaluate(async () => { let go; P.get = async function(){ if(this.path === 'companies/b') await new Promise(x => { go = x; }); return realGet.apply(this, arguments); };
    const p = enterCompanyApp(co('b')); await new Promise(x => setTimeout(x, 50)); state.vouchers.push({ id:'new2', date:'2026-04-06', type:'Payment', entries:[] }); await saveVouchers(); const mid = [await count('a'), await count('b')]; go(); const res = await p; mend(); return { mid, res, id:currentCompany.id, n:state.vouchers.length }; });
  ok(r.mid[0] === 5 && r.mid[1] === 3 && r.res && r.id === 'b' && r.n === 3, 'a save while another company is loading does not land in it: ' + JSON.stringify(r));
  r = await page.evaluate(async () => { let go; P.get = async function(){ if(this.path === 'companies/a') await new Promise((x, y) => { go = y; }); return realGet.apply(this, arguments); };
    const p = enterCompanyApp(co('a')); await new Promise(x => setTimeout(x, 50)); const q = await enterCompanyApp(co('b')); go(new Error('late')); const res = await p; mend(); return { q, res, id:currentCompany.id, dlg:dlg() }; });
  ok(r.q === true && r.res === false && r.id === 'b' && !r.dlg, 'the company chosen last wins, without a late message: ' + JSON.stringify(r));

  // ---------- Refresh ----------
  r = await page.evaluate(async () => { breakGet('b'); await refreshCurrentSession(); const o = { n:state.vouchers.length, id:currentCompany.id, t:document.body.innerText.includes('Could not refresh') }; await saveVouchers(); mend(); o.b = await count('b'); await db.collection('companies').doc('b').update({ vouchers:[...state.vouchers, { id:'other', date:'2026-04-07', type:'Payment', entries:[] }] }); await refreshCurrentSession(); o.after = state.vouchers.length; return o; });
  ok(r.n === 3 && r.id === 'b' && r.b === 3 && r.t, 'a failed Refresh keeps the books on screen and says so: ' + JSON.stringify(r));
  ok(r.after === 4, 'a good Refresh brings in new entries');

  // ---------- Back / Forward, Group Admin windows, chat shortcuts ----------
  r = await page.evaluate(async () => { breakGet('a'); await restoreHistorySnapshot({ screen:'app', companyId:'a', view:'daybook' }); const o = { back:[currentCompany.id, state.vouchers.length, /Alpha/.test(dlg())] }; document.getElementById('coOpenCloseBtn').click();
    groupAdminCompanyModalType = null; await openAdminCompanyModal(co('a'), 'approvals'); o.grp = [currentCompany.id, groupAdminCompanyModalType];
    let approved = 0; const real = approvePendingVoucher; approvePendingVoucher = async () => { approved++; }; ledgerDetailId = null; modal = null; await dxOpenCard({ c:'a', k:'ledger', r:'cash' }); o.card = [currentCompany.id, modal]; approvePendingVoucher = real; mend(); document.getElementById('coOpenFailBg')?.remove();
    await restoreHistorySnapshot({ screen:'app', companyId:'a', view:'daybook' }); o.ok = [currentCompany.id, view, state.vouchers.length]; return o; });
  ok(r.back.join() === 'b,4,true', 'Back to a company that cannot be loaded keeps the open one: ' + r.back);
  ok(r.grp[0] === 'b' && r.grp[1] === null, 'the Group Admin window does not open on empty books: ' + r.grp);
  ok(r.card[0] === 'b' && r.card[1] === null, 'a chat card does not act on the wrong company: ' + r.card);
  ok(r.ok.join() === 'a,daybook,5', 'Back works normally otherwise: ' + r.ok);

  // ---------- deleted company, unreadable contents ----------
  r = await page.evaluate(async () => { const c = { ...co('a'), id:'gone', name:'Gone Co' }; const w = __fsWrites.length, res = await enterCompanyApp(c); const o = { res, d:dlg(), made:!!__fsStore.companies.gone, w:__fsWrites.length - w }; document.getElementById('coOpenFailBg').remove();
    let threw = false; const v = J => state.vouchers.length; const before = v(); breakGet('a'); try{ await loadState(); }catch(e){ threw = true; } mend(); o.direct = threw && v() === before; return o; });
  ok(r.res === false && /could not be found/.test(r.d) && !/Try again/.test(r.d) && !r.made && !r.w, 'a deleted company is not opened or re-created: ' + JSON.stringify(r));
  ok(r.direct, 'loading never blanks what is in memory');
  const bad = errors.filter(e => !/Refresh failed: Error: unavailable/.test(e)); ok(!bad.length, 'no page errors: ' + bad.slice(0, 3)); await browser.close();

  // ---------- compact storage: a list piece that cannot be read ----------
  {
    const { browser, page, errors } = await open(FILE, { rbz:true, initScript:() => { window.__big = true; } }); await seed(page);
    const r = await page.evaluate(async () => { await RBZ.flush('companies/a'); const k = 'companies/a/rbchunks', all = __fsStore[k] || {}, id = Object.keys(all).find(x => x.startsWith('vouchers')), keep = all[id]; const o = { pieces:Object.keys(all).length };
      delete all[id]; o.res = await enterCompanyApp(co('a')); o.dlg = /Could not open/.test(dlg()); o.cur = !!currentCompany; all[id] = keep; o.again = await enterCompanyApp(co('a')); o.n = state.vouchers.length; return o; });
    ok(r.pieces > 1 && r.res === false && r.dlg && !r.cur, 'compact storage: a missing piece stops the company from opening: ' + JSON.stringify(r));
    ok(r.again === true && r.n === 6000, 'and it opens in full when the piece is back');
    ok(!errors.length, 'compact storage: no page errors: ' + errors.slice(0, 3)); await browser.close();
  }
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
