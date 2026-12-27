// h142: a voucher is stored exactly as it was when Save was pressed, once, and never with unequal sides.
const { books, counter, TYPES } = require('./voucher-books'); const FILE = process.env.RB_FILE || process.argv[2];
const { ok, end } = counter(), errs = [];
async function part(rbz) {
  const { browser, page, errors } = await books(FILE, { rbz }), tag = rbz ? '[packed] ' : '[plain] ';
  let r;
  // 1. ₹5,000 is saved, ₹90,000 is typed while it is saving (three seconds)
  await page.evaluate(async () => { await fresh(); fill('Payment', 5000); __fsLag = 3000; });
  await page.click('#saveVoucher'); await page.waitForTimeout(600);
  r = await page.evaluate(() => ({ b: btn(), glad: glad() }));
  ok(r.b && r.b.off && /…/.test(r.b.t) && !r.glad.length, tag + 'while saving: the button says so and nothing claims success', r);
  const typed = await page.evaluate(() => { const el = document.querySelector('.e-dr[data-i="0"]'); el.focus(); return document.activeElement === el; });
  if (typed) await page.keyboard.type('90000');
  ok(!typed, tag + 'while saving: the amount box can’t be typed in');
  await page.evaluate(() => retype(90000)); await page.waitForTimeout(3600); await page.evaluate(() => until(() => !vform, 9000));
  r = await page.evaluate(async () => { __fsLag = 0; const a = (await db1()).vouchers.filter(v => v.id !== 'old1').map(sums), m = state.vouchers.filter(v => v.id !== 'old1').map(sums); state.vouchers.push(V('next1', 10)); await saveVouchers(); const d = await db1(); await reopen(); return { a, m, after: d.vouchers.filter(v => !['old1', 'next1'].includes(v.id)).map(v => [...sums(v), v.narration]), tb: tb(d.vouchers), again: tb(state.vouchers) }; });
  ok(JSON.stringify(r.a) === '[[5000,5000]]', tag + '₹5,000 typed over with ₹90,000 during a three-second save: ₹5,000 = ₹5,000 is stored', r);
  ok(JSON.stringify(r.after) === '[[5000,5000,"Typed Payment"]]' && r.tb === 0 && r.again === 0, tag + 'it is still so after the next save and after reopening, and the Trial Balance agrees', r);
  // 2. every voucher type, new and edited, with a change made during the save
  for (const kind of ['new', 'edited']) {
    r = await page.evaluate(async ({ TYPES, kind }) => {
      const out = [];
      for (const type of TYPES) {
        await fresh({ co: { vouchers: [V('old1', 1000), V('ed1', 2000, { type })] } });
        if (kind === 'new') fill(type, 5000); else { openVoucherForEditing('ed1'); vform.mode = 'double'; if (!vform.entries || vform.entries.length < 2) vform.entries = V('x', 2000).entries; vform.entries.forEach(e => { if (e.dr) e.dr = 5000; if (e.cr) e.cr = 5000; }); vform.narration = 'Typed ' + type; view = 'voucher'; render(); }
        __fsLag = 150; const b = document.getElementById('saveVoucher'); b.click(); await wait(60); retype(90000); await wait(1100); __fsLag = 0;
        state.vouchers.push(V('next1', 10)); await saveVouchers(); await reopen();
        const mine = state.vouchers.filter(v => kind === 'new' ? !['old1', 'ed1', 'next1'].includes(v.id) : v.id === 'ed1');
        if (mine.length !== 1 || mine[0].type !== type || mine[0].narration !== 'Typed ' + type || sums(mine[0]).join() !== '5000,5000' || tb(state.vouchers)) out.push([type, mine.map(v => [v.type, v.narration, ...sums(v)]), tb(state.vouchers)]);
      }
      return out;
    }, { TYPES, kind });
    ok(!r.length, tag + `all eight types, ${kind}: stored as they were when Save was pressed`, r);
  }
  // 3. many presses, one voucher
  await page.evaluate(async () => { await fresh(); fill('Payment', 5000); __fsLag = 500; });
  await page.evaluate(() => { const b = document.getElementById('saveVoucher'); for (let i = 0; i < 6; i++) { b.disabled = false; b.click(); } });
  await page.waitForTimeout(rbz ? 2600 : 1600); await page.evaluate(() => until(async () => (await quiet(() => trail())).some(e => e.action === 'create'), 9000)); await page.waitForTimeout(700); // time for a second one, if there were one
  r = await page.evaluate(() => quiet(async () => { const d = await db1(); return { n: d.vouchers.length, log: d.voucherAuditLog.filter(e => e.action === 'create').length, all: d.voucherAuditLog.map(e => e.action).join() }; }));
  ok(r.n === 2 && r.log === 1, tag + 'six quick clicks on Save: one voucher, one line in the edit history', r);
  await page.evaluate(async () => { await fresh(); fill('Receipt', 5000); __fsLag = 500; }); await page.focus('#vnarr');
  for (const k of ['Control+Enter', 'Control+Enter', 'Alt+s', 'Control+Enter', 'Alt+s', 'Enter']) await page.keyboard.press(k);
  await page.waitForTimeout(rbz ? 2600 : 1600);
  r = await page.evaluate(() => quiet(async () => (await db1()).vouchers.map(v => sums(v).join())));
  ok(r.length === 2 && r[1] === '5000,5000', tag + 'quick keyboard saving: one voucher', r);
  // 4. live totals may not switch the button on again, Clear may not empty the form that is being saved
  await page.evaluate(async () => { await fresh(); fill('Journal', 5000); __fsLag = 700; document.getElementById('saveVoucher').click(); });
  r = await page.evaluate(async () => { await wait(100); try { renderTotalsOnly(); updateSingleEntryPreview(); } catch (e) { } const off = btn().off; document.getElementById('resetVoucher').click(); await wait(60); const kept = !!vform && vform.entries.some(e => e.dr); render(); await wait(30); const still = btn(); await wait(2600); return { off, kept, still, n: await quiet(async () => (await db1()).vouchers.length) }; });
  ok(r.off && r.kept && r.still && r.still.off && r.n === 2, tag + 'saving can’t be unlocked by the running totals, Clear or a repaint', r);
  // 5. single-entry form
  r = await page.evaluate(async () => { await fresh(); fill('Payment', 0, { mode: 'single', single: { ledgerA: 'l_bank', ledgerB: 'l_rent', amount: 5000 }, tax: { enabled: false } }); render(); __fsLag = 300; document.getElementById('saveVoucher').click(); await wait(100); if (vform && vform.single) vform.single.amount = 90000; await wait(1500); __fsLag = 0; state.vouchers.push(V('next1', 10)); await saveVouchers(); await reopen(); return state.vouchers.filter(v => !['old1', 'next1'].includes(v.id)).map(v => sums(v).join()); });
  ok(r.join() === '5000,5000', tag + 'the single-entry form too', r);
  // 6. approval: handed in, changed meanwhile, then approved
  r = await page.evaluate(async () => {
    await fresh({ co: { approvalSettings: { enabled: true, threshold: 100, types: [] } } }); fill('Payment', 5000); __fsLag = 300; const b = document.getElementById('saveVoucher'); for (let i = 0; i < 3; i++) { b.disabled = false; b.click(); } await wait(100); retype(90000); await wait(1600); __fsLag = 0;
    await saveVouchers(); await savePendingVouchers(); const a = await db1(), p = a.pendingVouchers.map(v => [...sums(v), v.narration].join()); currentUser = { ...currentUser, id: 'u1', role: 'support' };
    const pv = state.pendingVouchers[0]; if (!pv) return { p, a: a.vouchers.length }; __fsLag = 300; const x = approvePendingVoucher(pv.id), y = approvePendingVoucher(pv.id); await wait(80); pv.entries[0].dr = 90000; await x; await y; await wait(300); __fsLag = 0; await saveVouchers(); const d = await db1();
    return { p, posted: d.vouchers.filter(v => v.id !== 'old1').map(v => sums(v).join()), left: d.pendingVouchers.length, log: d.voucherAuditLog.filter(e => e.action === 'create').length };
  });
  ok(JSON.stringify(r.p) === '["5000,5000,Typed Payment"]', tag + 'a voucher handed in for approval is kept as it was, once', r);
  ok(JSON.stringify(r.posted) === '["5000,5000"]' && r.left === 0 && r.log === 1, tag + 'approving it (twice at once) posts it once, as it was', r);
  // 7. several savers at the same time
  r = await page.evaluate(async () => { await fresh(); fill('Payment', 5000); __fsLag = 300; document.getElementById('saveVoucher').click(); await wait(50); const a = await aiPostVoucher('Journal', '2026-12-21', 'Second saver', [{ ledgerId: 'l_rent', dr: 70 }, { ledgerId: 'l_bank', cr: 70 }]); const s1 = saveVouchers(); state.vouchers.push(V('c3', 30)); const s2 = saveVouchers(); await s1; await s2; await wait(1500); __fsLag = 0; await reopen(); return { list: state.vouchers.map(v => sums(v).join()).sort(), tb: tb(state.vouchers) }; });
  ok(JSON.stringify(r.list) === '["1000,1000","30,30","5000,5000","70,70"]' && r.tb === 0, tag + 'three savers at once: every voucher once, all balanced', r);
  // 8. another company is opened while saving
  r = await page.evaluate(async () => { await fresh(); fill('Payment', 5000); __fsLag = 400; document.getElementById('saveVoucher').click(); await wait(60); await go('co2'); view = 'ledgers'; render(); await wait(2400); const v2 = view; __fsLag = 0; const a = await db1('co1'), b = await db1('co2'); return { a: a.vouchers.map(v => sums(v).join()), b: b.vouchers.map(v => v.id), mem: state.vouchers.map(v => v.id), view: v2, co: currentCompany.id, logA: a.voucherAuditLog.filter(e => e.action === 'create').length, logB: b.voucherAuditLog.length, notIn2: JSON.stringify(b).includes('Typed Payment') }; });
  ok(r.a.join('|') === '1000,1000|5000,5000' && r.b.join() === 'two1' && r.mem.join() === 'two1' && !r.notIn2, tag + 'another company opened while saving: the voucher is in its own company only', r);
  ok(r.view === 'ledgers' && r.co === 'co2' && r.logA === 1 && r.logB === 0, tag + 'the screen opened meanwhile stays, and the edit history line goes to the right company', r);
  // 9. the last check before writing: nothing that is wrong gets stored, whoever asks
  r = await page.evaluate(async () => {
    const out = {}, tryIt = async (name, v, co) => { await fresh({ co }); let threw = false, res; state.vouchers.push(v); try { res = await saveVouchers(); } catch (e) { threw = true; } const d = await db1(); out[name] = { stored: d.vouchers.length, mem: state.vouchers.length, told: said.some(x => /not saved|could ?n[o’']t|can’t/i.test(x)), glad: glad().length }; };
    await tryIt('unequal', V('b1', 10, { entries: [{ ledgerId: 'l_rent', dr: 90000, cr: 0 }, { ledgerId: 'l_bank', dr: 0, cr: 5000 }] }));
    await tryIt('nan', V('b2', 10, { entries: [{ ledgerId: 'l_rent', dr: NaN, cr: 0 }, { ledgerId: 'l_bank', dr: 0, cr: NaN }] }));
    await tryIt('infinite', V('b3', 10, { entries: [{ ledgerId: 'l_rent', dr: Infinity, cr: 0 }, { ledgerId: 'l_bank', dr: 0, cr: Infinity }] }));
    await tryIt('ledger', V('b4', 10, { entries: [{ ledgerId: 'l_gone', dr: 10, cr: 0 }, { ledgerId: 'l_bank', dr: 0, cr: 10 }] }));
    await tryIt('date', V('b5', 10, { date: '' }));
    await tryIt('locked', V('b6', 10), { lockDate: '2026-12-15' });
    return out;
  });
  for (const k of Object.keys(r)) ok(r[k].stored === 1 && r[k].mem === 1 && r[k].told && !r[k].glad, tag + 'last check before writing refuses: ' + k, r[k]);
  // 10. paise: many small lines that only differ by the way computers add
  r = await page.evaluate(async () => { await fresh(); const n = 30, e = []; for (let i = 0; i < n; i++) e.push({ ledgerId: 'l_rent', dr: 0.1, cr: 0 }); e.push({ ledgerId: 'l_bank', dr: 0, cr: 3 }); state.vouchers.push(V('p1', 1, { entries: e })); try { await saveVouchers(); } catch (x) { } const d = await db1(), v = d.vouchers.find(x => x.id === 'p1'); return v ? [v.entries.length, v.entries[0].dr, v.entries[30].cr] : null; });
  ok(r && r.join() === '31,0.1,3', tag + 'thirty lines of 0.10 against 3.00 are equal, and stored unchanged', r);
  // 11. an old voucher that does not balance is left as it is, and does not stop the others
  r = await page.evaluate(async () => { const bad = V('hist', 1, { entries: [{ ledgerId: 'l_rent', dr: 900, cr: 0 }, { ledgerId: 'l_bank', dr: 0, cr: 850 }] }); await fresh({ co: { vouchers: [V('old1', 1000), bad] } }); const before = JSON.stringify((await db1()).vouchers.find(v => v.id === 'hist')); fill('Payment', 5000); document.getElementById('saveVoucher').click(); await wait(900); const d = await db1(); return { same: JSON.stringify(d.vouchers.find(v => v.id === 'hist')) === before, n: d.vouchers.length }; });
  ok(r.same && r.n === 3, tag + 'an old unequal voucher stays untouched and new ones can still be saved', r);
  // 12. foreign currency: every line is rounded on its own, the two sides stay equal
  r = await page.evaluate(async () => { await fresh({ co: { currencies: [{ id: 'usd', code: 'USD', symbol: '$', name: 'US Dollar', rate: 83.337 }] } }); fill('Journal', 10.01, { currency: 'usd', fxRate: 83.337, entries: [{ ledgerId: 'l_rent', dr: 10.01, cr: 0, side: 'dr' }, { ledgerId: 'l_purc', dr: 10.01, cr: 0, side: 'dr' }, { ledgerId: 'l_cust', dr: 10.01, cr: 0, side: 'dr' }, { ledgerId: 'l_bank', dr: 0, cr: 30.03, side: 'cr' }] }); document.getElementById('saveVoucher').click(); await until(async () => (await db1()).vouchers.length > 1, 3000); const v = (await db1()).vouchers[1]; return v ? { dr: Math.round(v.entries.reduce((s, e) => s + e.dr * 100, 0)), cr: Math.round(v.entries.reduce((s, e) => s + e.cr * 100, 0)), two: v.entries.every(e => [e.dr, e.cr].every(n => Number(n.toFixed(2)) === n)), f: v.foreignAmount } : { said }; });
  ok(r.dr === r.cr && r.dr > 250000 && r.two && Math.abs(r.f - 30.03) < 0.001, tag + 'foreign currency: rounding never leaves the two sides unequal', r);
  errs.push(...errors); await browser.close();
}
(async () => { await Promise.all([part(false), part(true)]); end(errs); })();
