// Backup & Restore covers the whole company: every module, settings, edit history, archived years and attachments, in all
// 11 countries, and what is restored is saved (still there after reopening). Older files don't blank newer modules, a failed
// save changes nothing, and owner / team / passwords / locks are never changed by a file.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || require('path').join(__dirname, '..', 'index.html');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const seed = page => page.evaluate(async () => {
  try{ localStorage.setItem('reckoningBooksBySKm:tourDone', '1'); }catch(e){}
  __fsStore.users = { u1:{ id:'u1', name:'Asha', username:'asha', role:'admin', plan:'paid', email:'asha@example.com' } };
  currentUser = { ...__fsStore.users.u1, isAdmin:true };
  await ensureSkDemoCompany(); await ensureGiDemoCompanies();
  window.J = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(q => [q, x[q]])) : x);
  window.cp = v => JSON.parse(JSON.stringify(v));
  window.raw = async id => (await db.collection('companies').doc(id).get()).data();
  window.demos = (await db.collection('companies').get()).docs.map(d => d.data()).filter(c => isSharedDemoId(c.id));
  window.own = async (src, id, extra) => { const c = { ...cp(src), id, name:'Demo Trading Co.', ownerId:'u1', groupId:null, ...extra }; delete c.sharedDemo; delete c.demoVersion; await db.collection('companies').doc(id).set(c); return c; };
  window.enter = async id => { await loadCompanies(); await enterCompanyApp(companies.find(c => c.id === id)); tourStep = -1; modal = null; view = 'dashboard'; render(); };
  __fsStore.users.u1.role = 'user'; currentUser = { ...__fsStore.users.u1, isAdmin:false };
});
(async () => {
  // ---------- 1. every module is on the list, and survives backup → loss → restore → reopen, with and without compact storage ----------
  for (const rbz of [false, true]) {
    const tag = rbz ? 'compact storage: ' : '';
    const { browser, page, errors } = await open(FILE, { rbz, secure:true });
    await seed(page);
    const r = await page.evaluate(async () => {
      const o = {}, src = demos.find(c => c.id === 'co_skdemo');
      await own(src, 'c1', { teamMemberIds:['t1'], teamMembers:{ t1:{ name:'T' } }, memberPermissions:{ m1:{ voucher:'view' } }, payrollOverrideHash:{ hash:'h', salt:'s' }, invoiceSettings:{ prefix:'DT-' }, gstFiling:{ freq:'M' }, spendPolicy:{ cap:5 }, lockDate:'2020-03-31' });
      await enter('c1');
      o.unlisted = Object.keys(state).filter(k => !(k in buildCompanyBackup()));
      // put something recognisable in every field
      const lists = Object.keys(state).filter(k => Array.isArray(state[k])), maps = Object.keys(state).filter(k => state[k] && typeof state[k] === 'object' && !Array.isArray(state[k]));
      const w = {}; maps.forEach(k => { w[k] = { ...cp(state[k]), zzMark:{ keep:'yes ' + k } }; });
      ['stockAdjustments','stockTransfers','cycleCounts','landedCostAllocations','customerPriceOverrides','scenarios','quotations','taxDeductions','pendingVouchers','bankRules'].forEach(k => { if(!state[k].length) w[k] = [{ id:'mk_' + k, date:'2026-04-05', name:k, type:'Payment', entries:[], lines:[], items:[], charges:[], allocations:[], vouchers:[], match:{ field:'desc', mode:'exact', value:'x' } }]; });
      Object.assign(w, { docVaultSalt:'c2FsdA==', docVaultIter:600000, docVaultCheck:{ iv:'aXY=', ct:'Y3Q=' }, docVaultVerifier:null });
      w.archivedFYs = [{ fy:'2021-22', archivedAt:'2024-01-01T00:00:00Z', voucherCount:1 }];
      const ref = db.collection('companies').doc('c1');
      await ref.update(w);
      await ref.collection('archives').doc('2021-22').set({ fy:'2021-22', vouchers:[{ id:'av1', date:'2021-05-01', type:'Payment', entries:[] }], voucherCount:1, stockAdjustments:[], ledgerOpeningSnapshot:{ a:1 }, itemOpeningSnapshot:{} });
      await ref.collection('attachments').doc('at1').set({ voucherId:src.vouchers[0].id, filename:'bill.pdf', mimeType:'application/pdf', size:3, dataUrl:'data:application/pdf;base64,QUJD', uploadedAt:'2026-01-01' });
      await enter('c1');
      logVoucherAudit('create', 'v0', null, { type:'Payment', date:'2026-04-01', total:1, entries:[] }); await auditSealQueue;
      const want = cp(await raw('c1'));
      const file = cp(await buildFullCompanyBackup());
      o.fileArch = (file.archives || []).length; o.fileAtt = (file.attachments || []).length;
      const S = JSON.stringify(file); o.secret = ['ownerId','teamMembers','teamMemberIds','memberPermissions','payrollOverrideHash'].filter(k => k in file || k in file.companySettings);
      o.stateMissing = [...lists, ...maps].filter(k => J(file[k]) !== J(state[k]));
      // lose everything, and leave other things in its place
      const bad = {}; lists.forEach(k => { if(k !== 'voucherAuditLog') bad[k] = k === 'ledgers' ? cp(want.ledgers.slice(0, 3)) : []; }); maps.forEach(k => { bad[k] = { junk:{ stay:'no' } }; });
      await ref.update({ ...bad, invoiceSettings:{ prefix:'XX-', junk:1 }, archivedFYs:[], docVaultSalt:null });
      delete __fsStore['companies/c1/archives']['2021-22']; delete __fsStore['companies/c1/attachments'].at1;
      await enter('c1');
      const res = await restoreCompanyBackup(cp(file)); o.ok = res.ok; o.att = res.attachments;
      const same = d => [...lists, ...maps, 'docVaultSalt', 'docVaultIter', 'docVaultCheck', 'invoiceSettings', 'gstFiling', 'spendPolicy', 'archivedFYs', 'lockDate'].filter(k => k !== 'voucherAuditLog' && k !== 'vSeals' && J(d[k]) !== J(want[k] === undefined ? file[k] : want[k]));
      o.savedDiff = same(await raw('c1'));
      o.access = J([want.ownerId, want.teamMemberIds, want.teamMembers, want.memberPermissions, want.payrollOverrideHash]) === J((d => [d.ownerId, d.teamMemberIds, d.teamMembers, d.memberPermissions, d.payrollOverrideHash])(await raw('c1')));
      await enter('c1'); // reopen
      const again = buildCompanyBackup(); o.reopenDiff = lists.concat(maps).filter(k => k !== 'voucherAuditLog' && k !== 'vSeals' && J(again[k]) !== J(file[k]));
      o.arch = (await loadArchivedFY('2021-22') || {}).voucherCount; await loadAttachmentsForVoucher(src.vouchers[0].id); o.attBack = (attachmentsCache[src.vouchers[0].id] || []).map(a => a.dataUrl);
      o.log = state.voucherAuditLog.map(e => e.action); const vc = await verifyAuditChain(); o.chain = vc.issues.length; o.sealed = vc.sealed;
      const rowE = state.voucherAuditLog[0]; o.logText = auditTrailChange(rowE); reportAuditTrail();
      // saving a company setting must not put old books back
      state.vouchers.push({ id:'vNew', date:'2026-04-09', type:'Payment', entries:[] }); await saveVouchers(); currentCompany.posAlwaysPrint = true; await saveCompanyMeta(currentCompany);
      const d = await raw('c1'); o.kept = d.vouchers.some(v => v.id === 'vNew') && d.posAlwaysPrint === true;
      return o;
    });
    ok(!r.unlisted.length, tag + 'every module is in the backup: ' + r.unlisted);
    ok(!r.stateMissing.length, tag + 'with its contents: ' + r.stateMissing);
    ok(r.fileArch === 1 && r.fileAtt === 1, tag + 'archived years and attachments are in the file');
    ok(!r.secret.length, tag + 'owner, team and payroll password are not in the file: ' + r.secret);
    ok(r.ok && r.att === 1, tag + 'the restore reports success');
    ok(!r.savedDiff.length, tag + 'every module and setting is saved exactly as it was: ' + r.savedDiff);
    ok(!r.reopenDiff.length, tag + 'and is still there after reopening: ' + r.reopenDiff);
    ok(r.access, tag + 'owner, team, permissions and payroll password are untouched');
    ok(r.arch === 1 && r.attBack[0] === 'data:application/pdf;base64,QUJD', tag + 'the archived year and the attachment open again');
    ok(r.log[0] === 'restore' && r.log.includes('create') && !r.chain && r.sealed === 2, tag + 'the edit history is kept, sealed, and shows the restore: ' + r.log.slice(0, 3) + ' / ' + r.chain);
    ok(/Restored from the backup of/.test(r.logText), tag + 'in plain words: ' + r.logText);
    ok(r.kept, tag + 'saving a setting afterwards does not bring old vouchers back');
    ok(!errors.length, tag + 'no page errors: ' + errors.slice(0, 2));
    await browser.close();
  }

  // ---------- 2. all 11 countries ----------
  {
    const { browser, page, errors } = await open(FILE, { secure:true }); await seed(page);
    const list = await page.evaluate(() => { const by = {}; demos.forEach(c => { const k = c.country || 'India'; by[k] = by[k] || c.id; }); return Object.entries(by); });
    ok(list.length === 11, 'eleven countries of sample books: ' + list.length);
    for (const [country, id] of list) {
      const r = await page.evaluate(async id => {
        const src = demos.find(c => c.id === id), me = 'own_' + id; await own(src, me); await enter(me);
        const file = cp(await buildFullCompanyBackup()), want = J(cp(await raw(me)));
        // restore it into a new, nearly empty company of another country
        const other = src.country === 'India' ? 'Kenya' : 'India';
        await db.collection('companies').doc('n_' + id).set({ id:'n_' + id, name:'New', ownerId:'u1', groupId:null, country:other }); await enter('n_' + id);
        const res = await restoreCompanyBackup(file); await enter('n_' + id); view = 'reports'; render(); view = 'dashboard'; render();
        const a = buildCompanyBackup(), skip = { voucherAuditLog:1, vSeals:1 /* made again: see seals */, _exportedAt:1, companyName:1 };
        const s = x => { const y = { ...x.companySettings }; delete y.financialHealthStreak; return y; };
        return { ok:res.ok, diff:Object.keys(file).filter(k => !skip[k] && !['companySettings','archives','attachments'].includes(k) && J(a[k]) !== J(file[k])), set:J(s(a)) === J(s(file)), country:currentCompany.country, want:src.country || 'India', name:currentCompany.name, n:state.vouchers.length, seals:state.vSeals.length === state.vouchers.length + 1 && (m => state.vouchers.every(v => m.get(v.id) === vsealOf(v)))(new Map(state.vSeals.map(x => [x.id, x.h]))) };
      }, id);
      ok(r.ok && !r.diff.length && r.set && r.country === r.want && r.name === 'New' && r.n > 0 && r.seals, country + ': everything moves to another company: ' + JSON.stringify(r));
    }
    ok(!errors.length, 'countries: no page errors: ' + errors.slice(0, 2));
    await browser.close();
  }

  // ---------- 3. older files, failures, locks, view-only, the screen ----------
  {
    const { browser, page, errors } = await open(FILE, { secure:true }); await seed(page);
    const r = await page.evaluate(async () => {
      const o = {}, src = demos.find(c => c.id === 'co_skdemo');
      await own(src, 'c2', { vEntry:{ numbering:{ a:1 } }, modx:{ ev:[1] }, uaeTax:{ filed:{ q:1 } }, invoiceSettings:{ prefix:'P' }, lockDate:'2026-03-31', closedFYs:['2024-25'], approvalSettings:{ enabled:true, threshold:10, types:['Payment'] } });
      await enter('c2'); const file = cp(await buildFullCompanyBackup());
      const old = cp(file); ['_backupVersion','companySettings','archives','attachments','voucherAuditLog','pendingVouchers','uaeTax','uaeCorp','afTax','afCorp','aiBook','vEntry','modx','docVaultIter','docVaultCheck'].forEach(k => delete old[k]); old.vouchers = old.vouchers.slice(0, 2);
      await restoreCompanyBackup(old); const d = await raw('c2');
      o.old = d.vouchers.length === 2 && d.vEntry.numbering.a === 1 && d.modx.ev.length === 1 && d.uaeTax.filed.q === 1 && d.invoiceSettings.prefix === 'P';
      const loose = cp(file); Object.assign(loose.companySettings, { lockDate:'', closedFYs:[], approvalSettings:{ enabled:false }, ownerId:'evil', teamMemberIds:['evil'], frozen:true, payrollOverridePassword:'x', 'zs_vouchers':{ s:[] } }); loose.ownerId = 'evil'; loose.voucherAuditLog = [];
      const logN = state.voucherAuditLog.length; await restoreCompanyBackup(loose); const e = await raw('c2');
      o.locks = e.lockDate === '2026-03-31' && e.closedFYs.join() === '2024-25' && e.approvalSettings.enabled === true;
      o.owner = e.ownerId === 'u1' && !(e.teamMemberIds || []).includes('evil') && !e.frozen && !e.payrollOverridePassword && !('zs_vouchers' in e);
      o.logKept = logN > 0 && e.voucherAuditLog.length === logN + 1;
      // a failed save changes nothing and says so
      const P = Object.getPrototypeOf(db.collection('companies').doc('c2')), up = P.update, was = J(state.vouchers), wasDb = J((await raw('c2')).vouchers); P.update = async () => { throw new Error('offline'); };
      const f = cp(file); f.vouchers = []; const res = await restoreCompanyBackup(f); P.update = up;
      o.failed = res.ok === false && /not been changed/.test(res.error) && J(state.vouchers) === was && J((await raw('c2')).vouchers) === wasDb;
      // edit history belongs to one company
      await own(src, 'c3', {}); await enter('c3'); o.noLeak = state.voucherAuditLog.length === (src.voucherAuditLog || []).length;
      // unreadable archive → no file; unreadable attachments → a file that says so
      currentCompany.archivedFYs = [{ fy:'2019-20' }]; o.archErr = await buildFullCompanyBackup().then(() => 'made', x => x.message); currentCompany.archivedFYs = [];
      const Q = Object.getPrototypeOf(db.collection('companies/c3/attachments')), cget = Q.get, QP = Object.getPrototypeOf(Q), qget = QP.get; const bad = async function(){ if(String(this.path || this._p || '').includes('attachments')) throw new Error('denied'); return (cget || qget).apply(this, arguments); };
      if(Object.prototype.hasOwnProperty.call(Q, 'get')) Q.get = bad; else QP.get = bad;
      const m = await buildFullCompanyBackup(); o.attErr = m.attachmentsMissing === true && !('attachments' in m); if(Object.prototype.hasOwnProperty.call(Q, 'get')) Q.get = cget; else QP.get = qget;
      // encrypted round trip, with a big attachment
      const big = { ...file, attachments:[{ id:'b', voucherId:'x', dataUrl:'A'.repeat(3e6) }] }, env = await encryptBackupEnvelope(big, 'a long passphrase 1'); o.enc = J(await decryptBackupEnvelope(env, 'a long passphrase 1')) === J(big);
      const v = J(state.vouchers); adminViewOnlyCompanyId = 'c3'; const ro = await restoreCompanyBackup(file); adminViewOnlyCompanyId = null; o.ro = ro.ok === false && J(state.vouchers) === v;
      window.__file = file; return o;
    });
    ok(r.old, 'an older file restores its books and leaves the newer modules and settings as they are');
    ok(r.locks, 'a restore never undoes a lock date, a closed year or voucher approval');
    ok(r.owner, 'a changed file cannot set the owner, team, frozen state or passwords');
    ok(r.logKept, 'or erase the edit history');
    ok(r.failed, 'a failed save changes nothing and says so');
    ok(r.noLeak, "one company's edit history does not appear in another");
    ok(/2019-20 could not be read/.test(r.archErr), 'an unreadable archived year stops the backup: ' + r.archErr);
    ok(r.attErr, 'unreadable attachments are reported');
    ok(r.enc, 'an encrypted backup with a large attachment opens again');
    ok(r.ro, 'view-only access cannot restore');
    // through the screen
    await page.evaluate(() => { __file.vouchers = __file.vouchers.slice(0, 5); modal = 'backup'; render(); });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#downloadBackupBtn')]);
    const got = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8')); ok(got._backupVersion === 2 && Array.isArray(got.attachments) && Array.isArray(got.archives), 'the Download button gives the complete file');
    await page.setInputFiles('#restoreFileInput', { name:'b.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(await page.evaluate(() => __file))) });
    await page.waitForFunction(() => !document.getElementById('restoreConfirmBtn').disabled);
    ok(/5 vouchers, 0 attachments/.test(await page.textContent('#restorePreview')), 'the preview says what is in it: ' + await page.textContent('#restorePreview'));
    if (process.env.OUT) await page.screenshot({ path: process.env.OUT + '/backup_full.png' });
    await page.click('#restoreConfirmBtn'); await page.waitForFunction(() => modal === null);
    ok(await page.evaluate(async () => state.vouchers.length === 5 && (await raw('c3')).vouchers.length === 5), 'and the Restore button puts it back and saves it');
    // the automatic daily file: everything but attachments
    const auto = await page.evaluate(async () => { let text = ''; const h = { name:'F', queryPermission:async () => 'granted', getFileHandle:async () => ({ createWritable:async () => ({ write:async t => { text = t; }, close:async () => {} }) }), entries:async function*(){}, removeEntry:async () => {} };
      abSupported = () => true; abGetHandle = async () => h; const p = abPrefs(); p.enabled = true; abSavePrefs(p); const done = await abRun(true), f = JSON.parse(text || '{}'); return done && f._backupVersion === 2 && !!f.companySettings && Array.isArray(f.archives) && !('attachments' in f); });
    ok(auto, 'the automatic daily backup holds the books, settings and archived years');
    ok(errors.filter(e => !/offline|denied/.test(e)).length === 0, 'no page errors: ' + errors.slice(0, 3));
    await browser.close();
  }
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
