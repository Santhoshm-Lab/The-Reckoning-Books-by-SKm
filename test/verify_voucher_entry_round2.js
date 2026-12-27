// Voucher entry round 2 (Dec 2026): fixed numbering with a gap check, recycle bin, lock after GST filing / IRN,
// drafts, grid entry, bulk edit, bill auto-match with short-payment write-off, cheque printing,
// cash denominations with a daily cash tally, and memo vouchers.
const { open, press } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true }; await ensureSkDemoCompany(); await loadCompanies();
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_skdemo')))); tourStep = -1; modal = null;
    currentCompany.lockDate = null; currentCompany.approvalSettings = { enabled:false, threshold:0, types:[] };
    window.__printed = []; printHTMLDocument = html => { window.__printed.push(html); };
  });
  const blank = { entries:[{ ledgerId:'', dr:0, cr:0, side:'dr' }, { ledgerId:'', dr:0, cr:0, side:'cr' }], gst:{ party:'', taxableLedger:'', amount:'', rate:18, supply:'intra', items:[] } };
  const openForm = async (f) => { await page.evaluate(f => { try{ vxClose(); }catch(e){} modal = null; view = 'voucher'; vform = f ? JSON.parse(f) : null; render(); }, f ? JSON.stringify(f) : null); await sleep(60); };
  const save = async () => { await press(page, '#saveVoucher'); await sleep(900); };
  const payForm = (amount, narration, extra) => Object.assign({ type:'Payment', date:'2026-12-21', narration, mode:'single', single:{ ledgerA:'l_cash', ledgerB:'sk_iexp_elec', amount } }, JSON.parse(JSON.stringify(blank)), extra || {});
  const firestoreSafe = () => page.evaluate(() => { const bad = []; const walk = (o, p) => { if(o===undefined){ bad.push(p); return; } if(o && typeof o==='object') Object.keys(o).forEach(k => walk(o[k], p + '.' + k)); }; walk(JSON.parse(JSON.stringify(state.vEntry, (k, v) => v===undefined ? '__U__' : v)), 'vEntry'); return JSON.stringify(state.vEntry).includes('__U__') ? ['undefined'] : bad; });

  // ---- 1. fixed numbering ----
  const n0 = await page.evaluate(() => { const nov = state.vouchers.filter(v => v.type==='Sales' && v.date >= '2026-08-01' && v.date <= '2026-08-31').sort((a, b) => a.date.localeCompare(b.date)); return { id: nov[1].id, no: salesVoucherInvoiceNumber(nov[1]), count: state.vouchers.length }; });
  await page.evaluate(() => vxOpen('numbering')); await sleep(80);
  ok(/Switch on fixed numbering/.test(await page.textContent('#vxOverlay')), 'Numbering sheet offers to switch on fixed numbering');
  await press(page, '[data-vx-ov="serSave"]'); await sleep(300);
  const n1 = await page.evaluate(id => ({ on: vxSeriesOn(), no: salesVoucherInvoiceNumber(state.vouchers.find(v => v.id===id)), next: vxNextNo('Payment', '2026-12-21'), txt: document.getElementById('vxOverlay').textContent }), n0.id);
  ok(n1.on && n1.no===n0.no, `Switching on keeps today's invoice number (${n1.no})`);
  ok(/Gap and duplicate check/.test(n1.txt) && /PMT\/26-27\//.test(n1.next), `Next payment number shown (${n1.next}) with a gap check`);
  // back-date a new invoice into August: the existing August numbers must not move
  await page.evaluate(async () => { const v = { id: uid('v'), date:'2026-08-02', type:'Sales', narration:'Back-dated invoice', entries:[{ ledgerId:'sk_sundeb1', dr:1000, cr:0 }, { ledgerId:'sk_sales', dr:0, cr:1000 }], createdAt: new Date().toISOString() }; state.vouchers.push(v); await saveVouchers(); logVoucherAudit('create', v.id, null, voucherAuditSnapshot(v)); window.__bd = v.id; });
  const n2 = await page.evaluate(id => ({ old: salesVoucherInvoiceNumber(state.vouchers.find(v => v.id===id)), fresh: salesVoucherInvoiceNumber(state.vouchers.find(v => v.id===window.__bd)) }), n0.id);
  ok(n2.old===n0.no && n2.fresh && n2.fresh!==n0.no, `A back-dated invoice gets the next number (${n2.fresh}); older numbers stay (${n2.old})`);
  await openForm(payForm(1200, 'Electricity bill — numbering test'));
  const nextShown = await page.textContent('.vx-no-pill');
  ok(nextShown.includes(n1.next), `Voucher form shows "Next no. ${n1.next}"`);
  await save();
  const n3 = await page.evaluate(() => { const v = state.vouchers.find(x => x.narration==='Electricity bill — numbering test'); return { id: v.id, no: vxNoOf(v.id) }; });
  ok(n3.no===n1.next, `Saved voucher keeps that number (${n3.no})`);

  // ---- 2. recycle bin ----
  await page.evaluate(() => { view = 'daybook'; daybookSearchQuery = 'numbering test'; render(); });
  await sleep(120);
  ok(await page.$('[data-vx-dbtool="bin"]') !== null, 'Day Book has a Recycle bin button');
  const dbNo = await page.evaluate(id => { const tr = document.querySelector(`[data-edit-voucher="${id}"]`).closest('tr'); return tr.querySelector('.vx-no')?.textContent || ('DBG ' + view + ' ' + tr.innerHTML.slice(0, 300) + ' n=' + document.querySelectorAll(`[data-edit-voucher="${id}"]`).length); }, n3.id);
  ok(dbNo===n3.no, `Day Book shows the voucher number (${dbNo})`);
  await press(page, `[data-delete-voucher="${n3.id}"]`); await sleep(700);
  const b1 = await page.evaluate(id => ({ gone: !state.vouchers.some(v => v.id===id), bin: vx2().bin.find(b => b.v.id===id), next: vxNextNo('Payment', '2026-12-21') }), n3.id);
  ok(b1.gone && b1.bin && b1.bin.no===n3.no && b1.bin.by, 'Deleted voucher goes to the recycle bin with its number and who deleted it');
  ok(b1.next!==n3.no, `The deleted number is not reused (next is ${b1.next})`);
  const gap = await page.evaluate(() => vxGapReport().find(g => g.prefix==='PMT/26-27/'));
  ok(gap && gap.deleted.length===1, 'Gap check lists the deleted number');
  await page.evaluate(() => { daybookSearchQuery = ''; vxOpen('bin'); }); await sleep(80);
  await press(page, `[data-vx-restore="${n3.id}"]`); await sleep(500);
  const b2 = await page.evaluate(id => ({ back: state.vouchers.some(v => v.id===id), no: vxNoOf(id), bin: vx2().bin.some(b => b.v.id===id) }), n3.id);
  ok(b2.back && b2.no===n3.no && !b2.bin, 'Restore puts the voucher back with the same id and number');
  const pr = await page.evaluate(() => { const sv = state.salaryVouchers[0]; if(!sv) return null; const v = state.vouchers.find(x => x.id===sv.voucherId); if(!v) return null; vx2().bin.unshift({ v: JSON.parse(JSON.stringify(v)), no:'', at: new Date().toISOString(), by:'x', payroll:true }); vxOpen('bin'); return !document.querySelector(`[data-vx-restore="${v.id}"]`); });
  ok(pr===true, 'Payroll vouchers in the bin have no Restore button');
  await page.evaluate(() => { vx2().bin = vx2().bin.filter(b => !b.payroll); vxClose(); });

  // ---- 3. lock after filing ----
  const lk = await page.evaluate(async () => {
    const v = state.vouchers.find(x => x.type==='Sales' && x.date >= '2026-08-01' && x.date <= '2026-08-31');
    gstccData().returns['GSTR-1|2026-08'] = { status:'filed', filedOn:'2026-11-11' };
    const why = vxFiledLock(v);
    const opened = openVoucherForEditing(v.id);
    const p = state.vouchers.find(x => x.type==='Payment' && x.date >= '2026-08-01' && x.date <= '2026-08-31');
    const irnV = state.vouchers.find(x => x.type==='Sales' && x.date >= '2026-09-01');
    einvRegister()[irnV.id] = { irn:'a'.repeat(64), ackNo:'1', ackDt:'2026-12-02' };
    return { id: v.id, why, opened, pay: vxFiledLock(p), irn: vxFiledLock(irnV), irnId: irnV.id };
  });
  ok(/GSTR-1 for August 2026/.test(lk.why) && lk.opened===false, `Sales voucher in a filed GSTR-1 can't be opened for editing (${lk.why})`);
  ok(lk.pay==='', 'A payment in the same month is not locked');
  ok(/IRN/.test(lk.irn), 'A voucher with an e-invoice IRN is locked');
  ok(await page.evaluate(() => toastStack.some(t => /can't be changed/.test(t.msg) && /credit note/.test(t.msg) && t.action)), 'Locked toast suggests a credit note and offers a rate-difference note');
  await page.evaluate(() => { view = 'daybook'; daybookDateFilter = ''; daybookSearchQuery = ''; daybookLimit = 100000; render(); });
  await sleep(150);
  const lockPill = await page.evaluate(id => { const b = document.querySelector(`[data-edit-voucher="${id}"]`); return b ? /filed/.test(b.closest('tr').textContent) : null; }, lk.id);
  ok(lockPill===true, 'Day Book marks locked vouchers 🔒 filed');
  const del = await page.evaluate(async id => { const b = document.querySelector(`[data-delete-voucher="${id}"]`); if(!b) return 'nobtn'; b.click(); await new Promise(r => setTimeout(r, 500)); return state.vouchers.some(v => v.id===id); }, lk.id);
  ok(del===true, 'Delete is refused for a locked voucher');
  const bd = await page.evaluate(async ids => { bulkVoucherSelection.clear(); ids.forEach(i => bulkVoucherSelection.add(i)); render(); await new Promise(r => setTimeout(r, 60)); const b = document.querySelector('[data-bulk-action="delete"][data-bulk-kind="voucher"]'); if(!b) return 'nobar'; b.click(); await new Promise(r => setTimeout(r, 800)); return { locked: state.vouchers.some(v => v.id===ids[0]), other: state.vouchers.some(v => v.id===ids[1]), inBin: vx2().bin.some(x => x.v.id===ids[1]) }; }, [lk.id, b1.bin.v.id]);
  ok(bd!=='nobar' && bd.locked && !bd.other && bd.inBin, 'Bulk delete leaves the locked voucher alone and bins the rest');
  await page.evaluate(id => vxRestore(id), b1.bin.v.id); await sleep(300);
  const lkForm = await page.evaluate(id => { const v = state.vouchers.find(x => x.id===id); vform = { id: v.id, type: v.type, date: v.date, narration: v.narration, entries: v.entries.map(e => ({ ...e })), gst:{ items: [] } }; return voucherFormIssues().some(x => x.blocking && /Locked/.test(x.msg)); }, lk.id);
  ok(lkForm, 'An open edit of a locked voucher cannot be saved');
  await page.evaluate(() => { vxStore().rules.lockFiled = false; });
  ok(await page.evaluate(id => vxFiledLock(state.vouchers.find(v => v.id===id))==='', lk.id), 'The lock can be switched off in settings');
  await page.evaluate(irn => { vxStore().rules.lockFiled = true; delete gstccData().returns['GSTR-1|2026-08']; delete einvRegister()[irn]; vform = null; }, lk.irnId);

  // ---- 4. drafts ----
  await openForm(payForm(2750, 'Draft: electricity for the godown'));
  await page.fill('#vnarr', 'Draft: electricity for the godown'); await sleep(2900);
  const d1 = await page.evaluate(() => ({ n: vxMyDrafts().length, state: document.getElementById('vxDraftState')?.textContent, saved: vxMyDrafts()[0] && vxMyDrafts()[0].form.narration }));
  ok(d1.n===1 && /Draft saved/.test(d1.state) && /godown/.test(d1.saved), 'An unfinished voucher saves itself as a draft');
  await press(page, '#vxPark'); await sleep(200);
  const d2 = await page.evaluate(() => ({ narr: vform && vform.narration, btn: document.querySelector('[data-vx-tool2="drafts"]')?.textContent }));
  ok(!d2.narr && /Drafts \(1\)/.test(d2.btn), 'Park clears the form and the Drafts button shows (1)');
  await press(page, '[data-vx-tool2="drafts"]'); await sleep(100);
  await press(page, '[data-vx-draft-open]'); await sleep(200);
  const d3 = await page.evaluate(() => ({ narr: vform.narration, amt: vform.single.amount }));
  ok(/godown/.test(d3.narr) && Number(d3.amt)===2750, 'Resume brings the draft back into the form');
  await save();
  ok(await page.evaluate(() => vxMyDrafts().length===0 && state.vouchers.some(v => /godown/.test(v.narration))), 'Saving the voucher removes its draft');

  // ---- 5. grid entry ----
  await openForm(null);
  await press(page, '[data-vx-tool2="grid"]'); await sleep(100);
  const before5 = await page.evaluate(() => state.vouchers.length);
  const fillRow = async (i, dr, cr, amt, narr) => { await page.fill(`[data-vx-g="${i}"][data-f="dr"]`, dr); await page.fill(`[data-vx-g="${i}"][data-f="cr"]`, cr); await page.fill(`[data-vx-g="${i}"][data-f="amt"]`, amt); await page.fill(`[data-vx-g="${i}"][data-f="narr"]`, narr); };
  await fillRow(0, 'Office Rent', 'Cash-in-Hand', '15000', 'Grid: December rent');
  await fillRow(1, 'Electricity Expense', 'Cash-in-Hand', '2,340', 'Grid: power bill');
  await fillRow(2, 'Electricty Exp', 'Cash-in-Hand', '500', 'Grid: typo row');
  const g1 = await page.evaluate(() => ({ count: document.getElementById('vxGridCount').textContent, bad: document.querySelectorAll('.vx-grid tr.is-bad').length }));
  ok(/2 ready/.test(g1.count) && /1 to fix/.test(g1.count) && g1.bad===1, `Grid checks each row as you type (${g1.count.trim()})`);
  await page.focus('[data-vx-g="2"][data-f="narr"]'); await page.keyboard.press('Enter'); await sleep(150);
  ok(await page.evaluate(() => vxOv.rows.length===4 && vxOv.rows[3].type==='Payment'), 'Enter on the last box adds a new row that carries the type down');
  await page.focus('[data-vx-g="0"][data-f="amt"]'); await page.keyboard.press('Control+Enter'); await sleep(800);
  const g2 = await page.evaluate(b => ({ added: state.vouchers.length - b, rent: state.vouchers.find(v => v.narration==='Grid: December rent'), left: vxOv && vxOv.rows.length, nums: state.vouchers.filter(v => /^Grid:/.test(v.narration)).map(v => vxNoOf(v.id)) }), before5);
  ok(g2.added===2 && g2.rent && g2.rent.entries.find(e => e.ledgerId==='sk_iexp_rent').dr===15000, 'Ctrl+Enter posts the 2 good rows as Payment vouchers');
  ok(g2.left===1 && g2.nums.every(Boolean), `The row to fix stays in the grid; posted vouchers are numbered (${g2.nums.join(', ')}) left=${g2.left}`);
  await page.evaluate(() => vxClose());

  // ---- 6. bulk edit ----
  const ids6 = await page.evaluate(() => state.vouchers.filter(v => /^Grid:/.test(v.narration)).map(v => v.id));
  await page.evaluate(ids => { modal = null; vform = null; view = 'daybook'; bulkVoucherSelection.clear(); ids.forEach(i => bulkVoucherSelection.add(i)); render(); }, ids6); await sleep(100);
  ok(await page.$('[data-vx-dbtool="bulk"]') !== null, 'Bulk bar has "Edit selected"');
  await press(page, '[data-vx-dbtool="bulk"]'); await sleep(100);
  await page.selectOption('#vxBulkFrom', 'l_cash'); await page.selectOption('#vxBulkTo', 'l_bank'); await sleep(80);
  ok(/2 vouchers will change/.test(await page.textContent('#vxBulkPrev')), 'Bulk edit previews how many vouchers change');
  await press(page, '[data-vx-ov="bulkApply"]'); await sleep(600);
  const be = await page.evaluate(ids => ids.every(id => state.vouchers.find(v => v.id===id).entries.some(e => e.ledgerId==='l_bank') && !state.vouchers.find(v => v.id===id).entries.some(e => e.ledgerId==='l_cash')), ids6);
  ok(be, 'Replace ledger: Cash → Bank on both vouchers');
  const nb = await page.evaluate(async ids => { bulkVoucherSelection.clear(); ids.forEach(i => bulkVoucherSelection.add(i)); vxOpen('bulk', { op:'narr', nmode:'append', text:'(checked)' }); await new Promise(r => setTimeout(r, 50)); document.querySelector('[data-vx-ov="bulkApply"]').click(); await new Promise(r => setTimeout(r, 500)); return ids.map(id => state.vouchers.find(v => v.id===id).narration); }, ids6);
  ok(nb.every(n => /\(checked\)$/.test(n)), 'Narration: text added at the end of each');
  const audit = await page.evaluate(id => (state.voucherAuditLog || []).filter(a => a.voucherId===id && a.action==='update').length, ids6[0]);
  ok(audit >= 2, 'Each bulk change is in the audit trail');

  // ---- 7. auto-match and short-payment write-off ----
  const am = await page.evaluate(() => { const bills = vxOpenBills('sk_sundeb1'); return { n: bills.length, tot: r2(bills.reduce((s, b) => s + b.open, 0)), first: bills[0] && bills[0].open }; });
  ok(am.n >= 1 && am.tot > 0, `Open invoices found for Rahul Enterprises (${am.n}, ₹${am.tot})`);
  await openForm(Object.assign({ type:'Receipt', date:'2026-12-21', narration:'', mode:'single', single:{ ledgerA:'l_bank', ledgerB:'sk_sundeb1', amount: Math.round((am.first - 6) * 100) / 100 } }, JSON.parse(JSON.stringify(blank))));
  const m1 = await page.evaluate(() => ({ txt: document.getElementById('vxMatch')?.textContent || '', hidden: document.getElementById('vxMatch')?.hidden }));
  ok(!m1.hidden && /open invoice/.test(m1.txt) && /Short by ₹6\.00/.test(m1.txt), 'Receipt shows the bills it clears and spots a ₹6 short payment');
  await press(page, '[data-vx-writeoff]'); await sleep(200);
  const m2 = await page.evaluate(() => ({ mode: vform.mode, disc: vform.entries.find(e => (ledgerOf(e.ledgerId) || {}).name==='Discount Allowed'), party: vform.entries.find(e => e.ledgerId==='sk_sundeb1') }));
  ok(m2.mode==='double' && m2.disc && m2.disc.dr===6 && Math.abs(m2.party.cr - am.first) < 0.005, 'Write-off adds Discount Allowed Dr ₹6 and clears the full invoice');
  await openForm(Object.assign({ type:'Receipt', date:'2026-12-21', narration:'', mode:'single', single:{ ledgerA:'l_bank', ledgerB:'sk_sundeb1', amount: 10 } }, JSON.parse(JSON.stringify(blank))));
  await press(page, '[data-vx-settle="0"]'); await sleep(150);
  const m3 = await page.evaluate(() => ({ amt: vform.single.amount, narr: vform.narration }));
  ok(Math.abs(Number(m3.amt) - am.first) < 0.005 && /Received against/.test(m3.narr), `"Up to here" sets the amount to ₹${m3.amt} and fills the narration`);
  const big = await page.evaluate(() => { vform.single.amount = 1; refreshVoucherInlineState(); return /Short by/.test(document.getElementById('vxMatch').textContent); });
  ok(!big, 'No write-off is offered when the gap is above the limit');

  // ---- 8. cheque printing ----
  const cq = await page.evaluate(async () => { const v = { id: uid('v'), date:'2026-12-21', type:'Payment', narration:'Cheque test', entries:[{ ledgerId:'sk_sundcr1', dr:125430.5, cr:0 }, { ledgerId:'l_bank', dr:0, cr:125430.5 }], createdAt: new Date().toISOString() }; state.vouchers.push(v); await saveVouchers(); logVoucherAudit('create', v.id, null, voucherAuditSnapshot(v)); const h = vxChequeHtml(Object.assign(vxChequeInfo(v), { acPayee:true })); return { id: v.id, info: vxChequeInfo(v), h }; });
  ok(cq.info.payee==='Om Traders' && /A\/c Payee/.test(cq.h) && /21122026/.test(cq.h) && /\*\*1,25,430\.50\/-/.test(cq.h), 'Cheque has payee (without "(Creditor)"), date boxes, A/c Payee and **1,25,430.50/-');
  ok(/One Lakh Twenty Five Thousand Four Hundred Thirty/i.test(cq.h) && /203mm 93mm/.test(cq.h), 'Amount in words on a 203 × 93 mm CTS leaf');
  await page.evaluate(() => { view = 'daybook'; daybookSearchQuery = 'Cheque test'; render(); }); await sleep(120);
  const chqBtn = await page.$$eval('button', bs => bs.filter(b => b.textContent==='🖨 Cheque').length);
  ok(chqBtn===1, 'Day Book shows a Cheque button on the bank payment');
  await page.evaluate(id => vxOpen('cheque', { vid:id }), cq.id); await sleep(150);
  await page.fill('#vxChqDx', '2.5'); await sleep(60);
  await press(page, '[data-vx-ov="chqPrint"]'); await sleep(300);
  const cq2 = await page.evaluate(id => ({ printed: window.__printed.length, left: /left:20\.5mm/.test(window.__printed[window.__printed.length - 1] || ''), lay: vx2().cheque && vx2().cheque.l_bank, meta: vxMeta(id).cheque }), cq.id);
  ok(cq2.printed===1 && cq2.left && cq2.lay.dx===2.5 && cq2.meta, 'Print uses the saved nudge for this bank and records the print');
  await page.evaluate(() => { vxClose(); daybookSearchQuery = ''; });

  // ---- 9. cash denominations and tally ----
  await openForm(payForm(1880, 'Petty cash — denominations'));
  ok(await page.$('#vxDenomBox') !== null, 'Cash voucher offers note counting');
  await page.evaluate(() => document.getElementById('vxDenomBox').open = true);
  await page.fill('[data-vx-dn="500"]', '3'); await page.fill('[data-vx-dn="200"]', '2'); await page.fill('[data-vx-dn="10"]', '3'); await sleep(80);
  const dn = await page.textContent('#vxDenomSum');
  ok(/Total ₹1,930\.00/.test(dn) && /more than the voucher by ₹50\.00/.test(dn), 'Note count totals ₹1,930 and shows it is ₹50 more');
  await press(page, '[data-vx-denom-use]'); await sleep(120);
  ok(await page.evaluate(() => Number(vform.single.amount)===1930), '"Use as the amount" sets ₹1,930');
  await save();
  const dn2 = await page.evaluate(() => { const v = state.vouchers.find(x => x.narration==='Petty cash — denominations'); return v && vxMeta(v.id) && vxMeta(v.id).denoms; });
  ok(dn2 && dn2[500]===3 && dn2[200]===2 && dn2[10]===3, 'Note counts are kept with the saved voucher');
  await page.evaluate(() => vxOpen('tally', { date:'2026-12-21' })); await sleep(100);
  const book = await page.evaluate(() => vxCashBookBalance('l_cash', '2026-12-21'));
  const n500 = Math.floor(book / 500), rest = Math.round((book - n500 * 500) * 100) / 100;
  await page.fill('[data-vx-tl="500"]', String(n500)); await sleep(80);
  const t1 = await page.textContent('#vxTallySum');
  ok(rest < 0.005 ? /matches the books/.test(t1) : /Short by ₹/.test(t1), `Cash tally compares the count with the books (₹${book})`);
  await press(page, '[data-vx-ov="tallySave"]'); await sleep(200);
  ok(await page.evaluate(() => { const t = vx2().tallies['2026-12-21|l_cash']; return !!t && t.counts[500] > 0 && typeof t.diff==='number'; }), 'The day\'s count is saved');
  await page.evaluate(() => vxClose());

  // ---- 10. memo vouchers ----
  const before10 = await page.evaluate(() => state.vouchers.length);
  const plBefore = await page.evaluate(() => ledgerBalance('sk_iexp_rent'));
  await openForm(payForm(40000, 'Memo: proposed rent increase', { single:{ ledgerA:'l_bank', ledgerB:'sk_iexp_rent', amount:40000 } }));
  await page.check('#vxMemo'); await sleep(120);
  ok(/Save as memo/.test(await page.textContent('#saveVoucher')), 'Ticking "Memo only" turns Save into "Save as memo"');
  await press(page, '#saveVoucher'); await sleep(600);
  const me = await page.evaluate(b => ({ added: state.vouchers.length - b, memos: vx2().memos.length, rent: ledgerBalance('sk_iexp_rent') }), before10);
  ok(me.added===0 && me.memos===1 && me.rent===plBefore, 'Memo is kept aside: no voucher posted and balances unchanged');
  await page.evaluate(() => vxOpen('memos')); await sleep(100);
  const mt = await page.textContent('#vxOverlay');
  ok(/What if all of these were posted/.test(mt) && /Profit would go down by ₹40,000\.00/.test(mt), 'Memo register shows the what-if: profit down by ₹40,000');
  await press(page, '[data-vx-memo-post]'); await sleep(200);
  ok(await page.evaluate(() => vform && vform.vxFromMemo && vform.entries.length===2), 'Post as a real voucher opens it in the form');
  await save();
  const me2 = await page.evaluate(b => ({ added: state.vouchers.length - b, memos: vx2().memos.length }), before10);
  ok(me2.added===1 && me2.memos===0, 'After saving, the voucher is posted and the memo is removed');

  // ---- storage ----
  ok((await firestoreSafe()).length===0, 'Nothing undefined is sent to Firestore');
  await page.evaluate(() => { vxStore().presets.push({ id:'p1', name:'x', form:{ type:'Sales', gst:{ items:[{ itemId: undefined, name:'Custom' }] } } }); return vxSave(); });
  ok((await firestoreSafe()).length===0, 'Presets with custom items no longer carry undefined values');
  await page.evaluate(() => { vxStore().presets = vxStore().presets.filter(p => p.id!=='p1'); });

  // ---- phone layout ----
  await page.setViewportSize({ width:390, height:844 });
  await page.evaluate(() => vxOpen('grid', { rows:[vxGridRowBlank(null)] })); await sleep(100);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  ok(ov, 'Grid sheet does not widen the page on a phone');
  await page.evaluate(() => vxClose());

  const errs = clean(errors);
  ok(errs.length===0, 'No page errors: ' + errs.join(' | '));
  console.log(`voucher entry round 2: ${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
