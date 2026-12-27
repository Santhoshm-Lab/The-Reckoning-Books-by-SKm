// h142: a save that fails never looks like one that worked; what was typed stays, and trying again stores it once.
const { books, prepare, counter } = require('./voucher-books'); const FILE = process.env.RB_FILE || process.argv[2];
const { ok, end } = counter(), errs = [], J = JSON.stringify;
const press = page => page.evaluate(() => hit());
const see = (page, f) => page.evaluate(f).catch(e => ({ error: e.message.split('\n')[0] }));
async function refused(rbz) {
  const { browser, page, errors } = await books(FILE, { rbz }), tag = rbz ? '[packed] ' : '[plain] '; let r;
  // 1. a new voucher is refused by the database
  await page.evaluate(async () => { window.J0 = () => JSON.stringify(state.vouchers); await fresh(); window.t0 = J0(); fill('Payment', 5000); __fsLag = 100; __fsDeny = (op, p) => op === 'write' && p === 'companies/co1'; });
  await press(page); await page.waitForTimeout(1300);
  r = await see(page, () => quiet(async () => { const d = await db1(); return { glad: glad(), said, b: btn(), note: note(), sync: sync(), view, form: vform && [vform.narration, ...vform.entries.map(e => e.dr || e.cr)], mem: J0() === t0, n: d.vouchers.length, log: d.voucherAuditLog.length + (state.voucherAuditLog || []).length }; }));
  ok(() => !r.glad.length && !/✓/.test(r.b ? r.b.t : ''), tag + 'refused by the database: no message of success anywhere', { glad: r.glad, b: r.b });
  ok(() => r.said.filter(x => /not saved/i.test(x)).length === 1 && /not saved/i.test(r.note) && /not saved/i.test(r.sync), tag + 'it says “not saved” once, beside the button and in the side menu', { said: r.said, note: r.note, sync: r.sync });
  ok(() => r.view === 'voucher' && J(r.form) === '["Typed Payment",5000,5000]' && r.b && r.b.t === 'Try again' && !r.b.off, tag + 'what was typed is still there, with “Try again”', r);
  ok(() => r.mem && r.n === 1 && r.log === 0, tag + 'no phantom voucher in the books and no line in the edit history', r);
  // 2. trying again: refused once more, then allowed, then stored once
  await press(page); await page.waitForTimeout(900);
  await page.evaluate(() => { __fsDeny = null; }); await press(page); await page.waitForTimeout(rbz ? 2600 : 1700);
  r = await see(page, () => quiet(async () => { const d = await db1(); await until(async () => (await db1()).voucherAuditLog.length); return { v: d.vouchers.map(v => sums(v).join()), log: (await db1()).voucherAuditLog.map(e => e.action), glad: glad().length, sync: sync(), form: !!vform && (vform.entries || []).some(e => +e.dr || +e.cr) }; })); // the next empty voucher may be open
  ok(() => J(r.v) === '["1000,1000","5000,5000"]' && J(r.log) === '["create"]' && r.glad >= 1 && !r.form && !/not saved/i.test(r.sync), tag + 'after two failures the third try stores one voucher, with one line in the edit history', r);
  // 3. the amount is corrected after a failure
  r = await see(page, async () => { await fresh(); fill('Sales', 5000); __fsDeny = (op, p) => op === 'write' && p === 'companies/co1'; hit(); await wait(700); __fsDeny = null; vform.entries[0].dr = 6000; vform.entries[1].cr = 6000; render(); const b = btn(); hit(); await until(async () => (await db1()).vouchers.length > 1); return { b, v: (await db1()).vouchers.map(v => sums(v).join()) }; });
  ok(() => J(r.v) === '["1000,1000","6000,6000"]' && !r.b.off, tag + 'a corrected amount after a failure is the one stored', r);
  // 4. an edit is refused
  await page.evaluate(async () => { await fresh(); openVoucherForEditing('old1'); vform.mode = 'double'; vform.entries.forEach(e => { if (e.dr) e.dr = 7000; if (e.cr) e.cr = 7000; }); render(); __fsDeny = (op, p) => op === 'write' && p === 'companies/co1'; });
  await press(page); await page.waitForTimeout(900);
  r = await see(page, () => quiet(async () => { const d = await db1(); return { glad: glad(), mem: state.vouchers.map(v => sums(v).join()), st: d.vouchers.map(v => sums(v).join()), form: vform && vform.id, amt: vform && vform.entries.map(e => e.dr || e.cr), log: (state.voucherAuditLog || []).length }; }));
  ok(() => !r.glad.length && J(r.mem) === '["1000,1000"]' && J(r.st) === '["1000,1000"]' && r.form === 'old1' && J(r.amt) === '[7000,7000]' && !r.log, tag + 'a refused edit: books as before, typed change kept, no edit history', r);
  await page.evaluate(() => { __fsDeny = null; }); await press(page); await page.waitForTimeout(1500);
  r = await see(page, async () => { await until(async () => (await db1()).voucherAuditLog.length); const d = await db1(); return { v: d.vouchers.map(v => sums(v).join()), log: d.voucherAuditLog.map(e => [e.action, e.before && e.before.total, e.after && e.after.total].join()) }; });
  ok(() => J(r.v) === '["7000,7000"]' && J(r.log) === '["update,1000,7000"]', tag + 'the edit again: stored once, and the history shows 1,000 → 7,000', r);
  // 5. approval is refused: still waiting, not posted
  r = await see(page, async () => { const pv = { ...V('pv1', 5000), submittedBy: 'u9', submittedByName: 'Bilal' }; await fresh({ user: { role: 'support' }, co: { approvalSettings: { enabled: true, threshold: 100 }, pendingVouchers: [pv] } }); let n = 0; __fsDeny = (op, p) => op === 'write' && p === 'companies/co1' && ++n > 0; try { await approvePendingVoucher('pv1'); } catch (e) { } await wait(300); const mem = [state.vouchers.length, state.pendingVouchers.length], g = glad(), log = (state.voucherAuditLog || []).length; __fsDeny = null; const mid = await db1(); await approvePendingVoucher('pv1'); await until(async () => (await db1()).voucherAuditLog.length); const d = await db1(); return { g, mem, log, mid: [mid.vouchers.length, mid.pendingVouchers.length], end: [d.vouchers.length, d.pendingVouchers.length, d.voucherAuditLog.length] }; });
  ok(() => !r.g.length && J(r.mem) === '[1,1]' && !r.log && J(r.mid) === '[1,1]', tag + 'a refused approval: still waiting, not posted, no success', r);
  ok(() => J(r.end) === '[2,0,1]', tag + 'approved again: posted once', r);
  // 6. handing in for approval is refused
  r = await see(page, async () => { await fresh({ co: { approvalSettings: { enabled: true, threshold: 100 } } }); fill('Payment', 5000); __fsDeny = (op, p) => op === 'write' && p === 'companies/co1'; hit(); await wait(700); const a = { glad: glad(), mem: state.pendingVouchers.length, form: !!vform, b: btn(), auto: (state.automationLog || []).length }; __fsDeny = null; hit(); await wait(1200); return { a, n: (await db1()).pendingVouchers.length }; });
  ok(() => !r.a.glad.length && r.a.mem === 0 && r.a.form && r.a.b.t === 'Try again' && !r.a.auto && r.n === 1, tag + 'handing in for approval is refused: said so, form kept, then handed in once', r);
  errs.push(...errors); await browser.close();
}
async function offline(rbz) {
  const { browser, ctx, page, errors } = await books(FILE, { rbz }), tag = rbz ? '[packed] ' : '[plain] '; let r;
  // 7. the connection drops while saving, and comes back
  await page.evaluate(async () => { await fresh(); fill('Payment', 5000); __fsHold = true; __fsOffline = true; });
  await ctx.setOffline(true); await press(page); await page.waitForTimeout(900);
  r = await see(page, () => ({ glad: glad(), b: btn(), sync: sync(), note: note(), view, form: !!vform }));
  ok(() => !r.glad.length && r.form && r.view === 'voucher' && r.b && r.b.off && /offline/i.test(r.sync) && /connection/i.test(r.note), tag + 'no connection: “offline”, waiting, no message of success', r);
  await ctx.setOffline(false); await page.evaluate(() => { __fsHold = false; __fsOffline = false; });
  r = await see(page, async () => { await until(async () => !vform, 9000); await wait(300); const d = await db1(); return { v: d.vouchers.map(v => sums(v).join()), glad: glad().length, sync: sync(), tb: tb(d.vouchers) }; });
  ok(() => J(r.v) === '["1000,1000","5000,5000"]' && r.glad >= 1 && !/offline|wait/i.test(r.sync) && r.tb === 0, tag + 'connection back: stored once, then it says so', r);
  // 8. online but the answer takes long
  r = await see(page, async () => { await fresh(); if (typeof rbSlowMs !== 'undefined') rbSlowMs = 400; fill('Payment', 5000); __fsLag = 1500; hit(); await wait(200); const a = sync(); await wait(700); const b = sync(), g = glad().length; await until(() => !vform, 9000); __fsLag = 0; await until(() => !/waiting|saving/i.test(sync()), 6000); return { a, b, g, c: sync(), n: (await db1()).vouchers.length }; });
  ok(() => /saving/i.test(r.a) && /waiting/i.test(r.b) && !r.g && r.n === 2 && !/waiting|saving/i.test(r.c), tag + 'a slow answer: Saving, then Waiting, then saved', r);
  // 9. one list fails, another one is saved afterwards: the warning stays until it is put right
  r = await see(page, async () => { await fresh(); view = 'ledgers'; render(); __fsDeny = (op, p) => op === 'write' && p === 'companies/co1'; state.ledgers.push({ id: 'l_new', name: 'New one', group: 'iexp', opening: 0 }); const x = await saveLedgers(); __fsDeny = null; const y = await saveItems(); const a = sync(), n1 = (await db1()).ledgers.some(l => l.id === 'l_new'); const el = document.getElementById('sidebarSyncStatus'); el.click(); await wait(900); return { x, y, a, n1, b: sync(), n2: (await db1()).ledgers.some(l => l.id === 'l_new'), glad: glad().length }; });
  ok(() => r.x === false && r.y === true && /not saved/i.test(r.a) && !r.n1 && r.n2 && !/not saved/i.test(r.b), tag + 'a list that was not saved stays marked, and a click on the mark saves it', r);
  // 9b. a real screen: the new ledger was refused, so “created” is not said; afterwards the button in the message stores it
  r = await see(page, async () => { await fresh(); __fsDeny = (op, p) => op === 'write' && p === 'companies/co1'; const seen = () => [...document.querySelectorAll('#toastHost .toast-msg')].map(x => x.textContent); toastStack.slice().forEach(t => dismissToast(t.id)); state.ledgers.push({ id: 'l_x', name: 'X', group: 'iexp', opening: 0 }); await saveLedgers(); toast('✓ Ledger created', { type: 'success' }); await saveLedgers(); toast('Ledger updated'); const a = seen(); __fsDeny = null; [...document.querySelectorAll('#toastHost .toast-action')].find(b => /try again/i.test(b.textContent)).click(); await wait(700); toast('Ledger created'); return { a, b: seen(), n: (await db1()).ledgers.some(l => l.id === 'l_x'), sync: sync() }; });
  ok(() => J(r.a) === '["Could not save ledgers"]' && r.b.includes('Ledger created') && r.n && !/not saved/i.test(r.sync), tag + 'a refused list: one message, no word of success, and “Try again” in the message stores it', r);
  // 9c. a phone: one message for a refused voucher, all of it above the bottom bar and not squeezed
  await page.setViewportSize({ width: 390, height: 800 }); await page.waitForTimeout(200);
  r = await see(page, async () => { await fresh(); render(); toastStack.slice().forEach(t => dismissToast(t.id)); __fsDeny = (op, p) => op === 'write' && p === 'companies/co1'; fill('Payment', 5000); hit(); vxSave(); await until(() => vform && !rbBusy() && toastStack.some(t => t.type === 'error'), 5000); await wait(400); const b = [...document.querySelectorAll('#toastHost .toast-item')].map(x => x.getBoundingClientRect()), nav = document.querySelector('.rb-bnav').getBoundingClientRect(); __fsDeny = null; const out = { n: b.length, text: document.querySelector('#toastHost .toast-msg').textContent, above: b.every(x => x.bottom <= nav.top && x.left >= 0 && x.right <= innerWidth), w: Math.round(b[0].width), h: Math.round(b[0].height) }; hit(); await until(() => !vform, 5000); await vxSave(); out.n2 = (await db1()).vouchers.length; return out; });
  ok(() => r.n === 1 && r.n2 === 2 && r.above && r.w > 250 && r.h < 56 && /still here/.test(r.text), tag + 'on a phone: one message, above the bottom bar', r); await page.setViewportSize({ width: 1300, height: 900 });
  // 10. another company is opened during a save that then fails
  r = await see(page, async () => { await fresh(); fill('Payment', 5000); __fsLag = 500; __fsDeny = (op, p) => op === 'write' && p === 'companies/co1'; hit(); await wait(60); await go('co2'); view = 'ledgers'; render(); await wait(2600); const a = { said: said.slice(), glad: glad(), co: currentCompany.id, mem: state.vouchers.length }; __fsLag = 0; __fsDeny = null; a.s1 = (await db1('co1')).vouchers.length; a.s2 = (await db1('co2')).vouchers.length; said.length = 0; await go('co1'); await wait(500); a.back = said.slice(); const t = [...document.querySelectorAll('button')].find(b => /open it/i.test(b.textContent)); if (t) t.click(); await wait(300); a.form = vform && [vform.narration, ...vform.entries.map(e => e.dr || e.cr)]; const s = document.getElementById('saveVoucher'); if (s) hit(); await until(async () => (await db1('co1')).vouchers.length > 1, 3000); a.end = (await db1('co1')).vouchers.map(v => sums(v).join()); return a; });
  ok(() => !r.glad.length && r.said.some(x => /not saved/i.test(x) && /Demo Trading Co\./.test(x)) && r.co === 'co2' && r.mem === 1 && r.s1 === 1 && r.s2 === 1, tag + 'another company opened during a save that fails: told which company, neither one is changed', r);
  ok(() => J(r.form) === '["Typed Payment",5000,5000]' && J(r.end) === '["1000,1000","5000,5000"]', tag + 'back in the first company the voucher is offered again and stored once', r);
  // 11. leaving the page
  r = await see(page, async () => { const leave = () => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; }; await fresh(); await wait(700); const idle = leave(); fill('Payment', 5000); __fsDeny = (op, p) => op === 'write' && p === 'companies/co1'; hit(); await wait(700); const failed = leave(); return { idle, failed }; });
  ok(() => !r.idle && r.failed, tag + 'closing the page asks first while something is not saved', r);
  // 12. the page is closed all the same: the voucher is offered on the next visit
  await page.reload(); await page.waitForFunction(() => typeof renderGateway === 'function' && typeof screen !== 'undefined' && screen !== 'loading');
  await page.evaluate(rbz => { try { if (!rbz) RBZ.enabled = false; } catch (e) { } return typeof __rbWant === 'function' ? Promise.all([__rbWant('rest'), __rbWant('words'), __rbWant('tahi')]).then(() => { }) : undefined; }, !!rbz); await prepare(page);
  r = await see(page, async () => { const keep = {}; for (let i = 0; i < localStorage.length; i++) keep[localStorage.key(i)] = localStorage.getItem(localStorage.key(i)); const was = Storage.prototype.removeItem; Storage.prototype.removeItem = function (k) { if (k !== 'rb_unsaved') return was.call(this, k); }; await fresh(); Storage.prototype.removeItem = was; await wait(500); const t = [...document.querySelectorAll('button')].find(b => /open it/i.test(b.textContent)); if (t) t.click(); await wait(300); const form = vform && [vform.narration, ...vform.entries.map(e => e.dr || e.cr)]; const s = document.getElementById('saveVoucher'); if (s) hit(); await until(async () => (await db1()).vouchers.length > 1, 3000); await wait(700); const n = (await db1()).vouchers.length; await reopen(); await wait(400); return { form, n, left: localStorage.getItem('rb_unsaved') }; });
  ok(() => J(r.form) === '["Typed Payment",5000,5000]' && r.n === 2 && !r.left, tag + 'after closing the page the voucher is offered on the next visit, stored once, and then forgotten', r);
  errs.push(...errors); await browser.close();
}
(async () => { await Promise.all([refused(false), refused(true), offline(false), offline(true)]); end(errs); })();
