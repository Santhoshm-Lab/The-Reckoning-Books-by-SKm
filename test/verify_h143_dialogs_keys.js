// h143 (RB-09, RB-14, RB-21): the keyboard stays in an open pop-up, single letters do not throw anybody out of a started entry, and questions are
// asked in the app's own box with buttons that say what happens.
const { open, sourceOf } = require('./harness'), { books, counter } = require('./voucher-books'); const FILE = process.env.RB_FILE || process.argv[2];
const { ok, end } = counter(), J = JSON.stringify; const see = (page, f, a) => page.evaluate(f, a).catch(e => ({ error: e.message.split('\n')[0] }));
(async () => {
  // no browser box anywhere in the code
  const src = sourceOf(FILE).replace(/^\s*\/\/.*$/gm, ''), left = (src.match(/(?<![\w.$])(?:window\.)?(?:confirm|prompt|alert)\((?=[`'"(\w])/g) || []).length;
  ok(() => left === 0, 'the code has no browser question box left', left);
  const { browser, page, errors } = await books(FILE); let r; await page.evaluate(() => { window.__asksReal = 1; });
  await page.evaluate(() => { window.top1 = () => { const V = [...document.querySelectorAll('.modal-overlay,[aria-modal="true"]')].filter(x => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden'); return V[V.length - 1]; }; window.inTop = () => { const d = top1(); return !!d && !!document.activeElement && d.contains(document.activeElement); }; });
  // Tab stays inside, both ways, in every pop-up that opens from a button of the app
  await page.evaluate(() => fresh()); const L = [...new Set([...sourceOf(FILE).matchAll(/\bmodal ?===? ?['"`](\w+)['"`]|['"`](\w+)['"`]===?modal\b/g)].map(m => m[1] || m[2]))]; // the release keeps the code in files of its own, with the name first
  const bad = [], none = []; let n = 0;
  for (const m of L) {
    const o = await see(page, async m => { document.querySelectorAll('.rb-ask').forEach(x => x.remove()); modal = null; view = 'dashboard'; try { render(); modal = m; render(); } catch (e) { modal = null; render(); return { no: 'needs data' }; } await wait(15); const d = top1(); if (!d) { modal = null; return { no: 'not a pop-up' }; } return { f: d.querySelectorAll('button,input,select,textarea,a[href]').length }; }, m);
    if (o.no || o.error || !o.f) { none.push(m); continue; } n++; let out = 0;
    const steps = Math.min(30, o.f + 3); for (let i = 0; i < steps; i++) { await page.keyboard.press('Tab'); if (!await page.evaluate(() => inTop())) out++; } for (let i = 0; i < steps; i++) { await page.keyboard.press('Shift+Tab'); if (!await page.evaluate(() => inTop())) out++; } if (out) bad.push(m + ':' + out);
  }
  ok(() => n >= 25 && !bad.length, `Tab and Shift+Tab stay inside (${n} pop-ups tried; ${none.length} need data of their own)`, { bad, none });
  // Escape and the way back
  r = await see(page, async () => { modal = null; view = 'ledgers'; render(); await wait(50); const b = document.querySelector('#openNewLedgerBtn, [data-open-new-ledger], #newLedgerBtn') || [...document.querySelectorAll('#mainContent button')].find(x => /New Ledger/i.test(x.textContent)); if (!b) return 'no button'; b.setAttribute('data-t-from', '1'); b.focus(); b.click(); await wait(80); return !!modal; });
  await page.keyboard.press('Escape'); await page.waitForTimeout(80); r = { opened: r, now: await page.evaluate(() => ({ modal, el: (document.activeElement.textContent || '').trim().slice(0, 30) })) };
  ok(() => r.opened === true && !r.now.modal && /New Ledger/i.test(r.now.el), 'Escape closes, and the button that opened it has the keyboard again', r);
  // one box on top of another
  r = await see(page, async () => { modal = 'quickAddLedger'; render(); await wait(30); window.__ans = 'none'; rbAsk('First line\n\nMore about it', { ok: 'Delete rule', no: 'Keep it', danger: true }).then(v => { __ans = v; }); await wait(20); const b = document.querySelector('.rb-ask'), a = document.activeElement.textContent; return { a, btn: [...b.querySelectorAll('button')].map(x => x.textContent), role: b.getAttribute('role'), named: document.getElementById(b.getAttribute('aria-labelledby')).textContent }; });
  let o = 0; for (let i = 0; i < 6; i++) { await page.keyboard.press(i % 2 ? 'Tab' : 'Shift+Tab'); if (!await page.evaluate(() => !!document.activeElement.closest('.rb-ask'))) o++; } await page.keyboard.press('Escape'); await page.waitForTimeout(30);
  r.after = await page.evaluate(() => ({ ans: __ans, modal, back: inTop() })); ok(() => !o && r.a === 'Keep it' && J(r.btn) === '["Keep it","Delete rule"]' && r.role === 'alertdialog' && r.named === 'First line' && r.after.ans === false && r.after.modal === 'quickAddLedger' && r.after.back, 'a question over a pop-up: only the question gets the keys, Escape answers no and the pop-up stays', { o, ...r });
  // a real one: deleting an attachment-like thing asks, and nothing happens before the answer
  r = await see(page, async () => { const o = {}; await fresh(); state.costCenters = [{ id: 'cc1', name: 'Head Office', code: 'HO' }]; await fresh(); fill('Payment', 1000); hit(); await until(() => state.vouchers.length > 1, 3000); const same = state.vouchers.length; fill('Payment', 1000); hit(); o.q = await until(() => { const b = document.querySelector('.rb-ask'); return b && b.textContent.replace(/\s+/g, ' ').trim(); }, 2500); o.n = state.vouchers.length === same; document.querySelector('.rb-ask [data-ask="no"]').click(); await wait(100); o.no = state.vouchers.length === same && view === 'voucher'; hit(); await until(() => document.querySelector('.rb-ask'), 2000); document.querySelector('.rb-ask [data-ask="ok"]').click(); await until(() => state.vouchers.length === same + 1, 3000); o.yes = state.vouchers.length - same; return o; });
  ok(() => /same|duplicate|already/i.test(r.q) && /Save anyway/.test(r.q) && /Go back/.test(r.q) && r.n && r.no && r.yes === 1, 'the duplicate warning: names both choices, "Go back" saves nothing, "Save anyway" saves once', r);
  r = await see(page, async () => { const a = rbAsk('Your name', { ok: 'Save', input: 'Old' }); const i = document.querySelector('.rb-ask-i'); i.value = 'New'; i.form.requestSubmit(); const x = await a, b = rbAsk('Date', { ok: 'Save', input: '2026-05-01', type: 'date' }), t = document.querySelector('.rb-ask-i').type; document.querySelector('[data-ask="no"]').click(); return [x, t, await b]; });
  ok(() => J(r) === '["New","date",null]', 'a question with a field gives the text, a date field for dates, and null when cancelled', r);
  // RB-14
  const type = async t => { for (const c of t) await page.keyboard.press(c); await page.waitForTimeout(60); return page.evaluate(() => view); };
  await page.evaluate(async () => { document.querySelectorAll('.rb-ask').forEach(x => x.remove()); modal = null; await fresh(); fill('Payment', 700); document.activeElement && document.activeElement.blur(); }); await page.waitForTimeout(80);
  r = await type('Cash'); ok(() => r === 'voucher', 'typing "Cash" on a started voucher, with no field chosen, does nothing', r);
  await page.evaluate(() => { vform = null; modal = null; view = 'dashboard'; render(); document.activeElement && document.activeElement.blur(); }); r = await type('l'); ok(() => r === 'ledgers', 'with nothing started the letter still opens its screen', r);
  r = await see(page, async () => { rbKeysSet(false); render(); document.activeElement && document.activeElement.blur(); return 1; }); const off = await type('d'); await page.evaluate(() => { typeof rbKeysSet === 'function' && rbKeysSet(true); }); const on = await type('d'); ok(() => off === 'ledgers' && on === 'dashboard', 'the letters can be switched off (WCAG 2.1.4)', { r, off, on });
  r = await see(page, async () => { view = 'voucher'; vform = null; render(); await wait(60); const i = document.querySelector('.lp-input'); i.focus(); i.click(); await wait(30); const a = !!document.querySelector('.lp-list'); view = 'cfo'; render(); await wait(30); return [a, !!document.querySelector('.lp-list')]; });
  ok(() => J(r) === '[true,false]', 'an open ledger list closes with its screen', r);
  await browser.close(); end(errors);
})();
