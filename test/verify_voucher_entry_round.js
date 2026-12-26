// Voucher entry round (Dec 2026): last-rate memory, bulk import, auto-reversing journals,
// "what this voucher will do", presets (Alt+1…9), comments on approvals, rate-difference notes,
// smart narration, mistake checks, and the bill-copy rule with the missing-bills list.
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
  });
  const openForm = async (f) => { await page.evaluate(f => { modal = null; view = 'voucher'; vform = f ? JSON.parse(f) : null; render(); }, f ? JSON.stringify(f) : null); await sleep(60); };
  const save = async () => { await press(page, '#saveVoucher'); await sleep(900); };

  // ---- 1. last-rate memory ----
  const lr = await page.evaluate(() => {
    const v = state.vouchers.filter(x => x.type==='Sales' && x.items && x.items.some(i => i.itemId && i.rate > 0)).sort((a, b) => b.date.localeCompare(a.date))[0];
    const party = vxSplitVoucher(v).party, it = v.items.find(i => i.itemId && i.rate > 0);
    const hist = vxRateHistory(party, it, 'Sales');
    vform = { type:'Sales', date:'2026-12-21', narration:'', entries:[{ ledgerId:'', dr:0, cr:0, side:'dr' }, { ledgerId:'', dr:0, cr:0, side:'cr' }], gst:{ party, taxableLedger:'sk_sales', amount:'', rate:18, supply:'intra', items:[{ itemId:it.itemId, name:it.name, qty:2, rate:r2(hist[0].rate * 1.5), disc:0 }] } };
    view = 'voucher'; render();
    const box = document.querySelector('.vx-lastrate');
    return { n: hist.length, last: hist[0].rate, chips: box ? box.querySelectorAll('[data-vx-rate]').length : 0, warn: box ? /50% above/.test(box.textContent) : false,
      issue: voucherFormIssues().some(x => x.tone==='warn' && /50% above the last rate/.test(x.msg)) };
  });
  ok(lr.n >= 1 && lr.chips===lr.n, `Last rates shown under the item line for this party (${lr.chips} chips)`);
  ok(lr.warn && lr.issue, 'Rate 50% above the last rate: flagged on the line and beside Save');
  await press(page, '[data-vx-rate="0"]'); await sleep(80);
  const lr2 = await page.evaluate(() => ({ rate: vform.gst.items[0].rate, warn: !!document.querySelector('.vx-lastrate .vx-warn-tag') }));
  ok(lr2.rate===lr.last && !lr2.warn, `Clicking a last-rate chip uses that rate (${lr2.rate}) and clears the warning`);

  // ---- 4. what this voucher will do ----
  await openForm({ type:'Payment', date:'2026-12-21', narration:'Office rent for December', mode:'single', single:{ ledgerA:'l_cash', ledgerB:'sk_iexp_rent', amount:5000 }, entries:[{ ledgerId:'', dr:0, cr:0, side:'dr' }, { ledgerId:'', dr:0, cr:0, side:'cr' }], gst:{ party:'', taxableLedger:'', amount:'', rate:18, supply:'intra', items:[] } });
  const imp = await page.evaluate(() => { const cash = ledgerBalance('l_cash'); return { txt: document.getElementById('vxImpact').textContent, cash, after: fmt(Math.abs(cash - 5000)) }; });
  ok(/Cash-in-Hand/.test(imp.txt) && imp.txt.includes(imp.after), `Preview shows Cash-in-Hand going to ₹${imp.after}`);
  ok(/Profit goes down by ₹5,000/.test(imp.txt), 'Preview shows profit going down by ₹5,000');
  await page.fill('#singleAmount', '7000'); await sleep(80);
  ok(/Profit goes down by ₹7,000/.test(await page.textContent('#vxImpact')), 'Preview updates live as the amount changes');
  await openForm({ type:'Sales', date:'2026-12-21', narration:'', entries:[{ ledgerId:'sk_sundeb1', dr:11800, cr:0, side:'dr' }, { ledgerId:'sk_sales', dr:0, cr:10000, side:'cr' }, { ledgerId:'l_ocgst', dr:0, cr:900, side:'cr' }, { ledgerId:'l_osgst', dr:0, cr:900, side:'cr' }], gst:{ party:'sk_sundeb1', taxableLedger:'sk_sales', amount:'', rate:18, supply:'intra', items:[{ itemId:'i_sk_widgetA', name:'Widget A', qty:3, rate:800, disc:0 }] } });
  const imp2 = await page.textContent('#vxImpact');
  ok(/GST payable goes up by ₹1,800/.test(imp2) && /Rahul Enterprises/.test(imp2) && /owes you/.test(imp2), 'Sales preview: party balance and GST payable +₹1,800');
  ok(/Widget A: .* in stock → /.test(imp2), 'Sales preview: stock left for the item');

  // ---- 9. mistake checks ----
  const mk = await page.evaluate(() => {
    const msgs = () => voucherFormIssues().filter(x => x.tone==='warn').map(x => x.msg);
    vform = { type:'Sales', date:'2026-12-21', narration:'', entries:[{ ledgerId:'sk_sundeb1', dr:11800.4, cr:0, side:'dr' }, { ledgerId:'sk_sales', dr:0, cr:10000.4, side:'cr' }, { ledgerId:'l_ocgst', dr:0, cr:900, side:'cr' }, { ledgerId:'l_osgst', dr:0, cr:900, side:'cr' }], gst:{ party:'sk_sundeb1', taxableLedger:'sk_sales', amount:'', rate:12, supply:'intra', items:[{ itemId:'i_sk_widgetA', name:'Widget A', qty:3, rate:800, disc:0 }] } };
    const a = msgs();
    vform = { type:'Payment', date:'2026-12-21', narration:'Paid', mode:'double', entries:[{ ledgerId:'sk_sales', dr:2000, cr:0, side:'dr' }, { ledgerId:'l_cash', dr:0, cr:2000, side:'cr' }], gst:{ items:[] }, single:{} };
    const b = msgs();
    vform = { type:'Journal', date:'2026-12-21', narration:'Office rent for December', mode:'double', entries:[{ ledgerId:'sk_curl', dr:2000, cr:0, side:'dr' }, { ledgerId:'sk_sales', dr:0, cr:2000, side:'cr' }], gst:{ items:[] }, single:{} };
    const c = msgs();
    const paid = state.vouchers.filter(v => v.type==='Payment' && v.date >= '2026-04-01' && v.date <= '2027-03-31').reduce((s, v) => s + v.entries.filter(e => e.ledgerId==='sk_sundcr1').reduce((x, e) => x + e.dr, 0), 0);
    state.taxDeductions = (state.taxDeductions || []).filter(t => t.partyLedgerId!=='sk_sundcr1');
    vform = { type:'Payment', date:'2026-12-21', narration:'Payment to Om Traders', mode:'single', single:{ ledgerA:'l_bank', ledgerB:'sk_sundcr1', amount: Math.max(35000, 100001 - paid) }, entries:[], gst:{ items:[] }, tax:{ enabled:false } };
    const d = msgs();
    vform.tax = { enabled:true, sectionCode:'194C', rate:1 };
    const e = msgs();
    return { a, b, c, d, e };
  });
  ok(mk.a.some(m => /Widget A \(HSN 8471\) is set up at 18% GST, but this voucher uses 12%/.test(m)), 'GST rate not matching the item’s HSN set-up is flagged');
  ok(mk.a.some(m => /40 paise and no Round Off line/.test(m)), 'Round-off left out is flagged');
  ok(mk.b.some(m => /Payment debits “Sales Account”, an income ledger/.test(m)), 'Payment debiting an income ledger is flagged');
  ok(mk.c.some(m => /Narration says “rent” but “Sales Account” is an income ledger — should it be “Office Rent”\?/.test(m)), 'Rent posted to sales is flagged with the right ledger suggested');
  ok(mk.d.some(m => /Om Traders .*TDS limit for contractors \(.*194C\)\. Check whether TDS applies/.test(m)), `TDS threshold crossed for the party is flagged (${mk.d.join(' | ').slice(0, 160)})`);
  ok(!mk.e.some(m => /TDS limit/.test(m)), 'No TDS warning once TDS is switched on for the voucher');

  // ---- 3. auto-reversing journal ----
  await openForm({ type:'Journal', date:'2026-11-30', narration:'Salary payable for November', mode:'double', entries:[{ ledgerId:'sk_iexp_salaries', dr:45000, cr:0, side:'dr' }, { ledgerId:'sk_saldedpay', dr:0, cr:45000, side:'cr' }], gst:{ party:'', taxableLedger:'', amount:'', rate:18, supply:'intra', items:[] } });
  ok(await page.$eval('#vxAutoRevDate', e => e.value)==='2026-12-01', 'Auto-reverse defaults to the 1st of next month');
  await page.check('#vxAutoRev'); await save();
  const ar = await page.evaluate(() => {
    const v = state.vouchers.find(x => x.narration==='Salary payable for November'); const m = vxMeta(v.id); const rev = m && m.autoRev && state.vouchers.find(x => x.id===m.autoRev.revId);
    return { vid: v.id, rev: rev && { date: rev.date, type: rev.type, e: rev.entries, narr: rev.narration, back: vxMeta(rev.id).revOf===v.id } };
  });
  ok(ar.rev && ar.rev.date==='2026-12-01' && ar.rev.type==='Journal' && /^Reversal of: Salary payable/.test(ar.rev.narr) && ar.rev.back, `Reversal posted on 1 Dec 2026 and linked (${JSON.stringify(ar.rev && { d: ar.rev.date, n: ar.rev.narr })})`);
  ok(ar.rev && ar.rev.e.find(e => e.ledgerId==='sk_iexp_salaries').cr===45000 && ar.rev.e.find(e => e.ledgerId==='sk_saldedpay').dr===45000, 'Reversal swaps Dr and Cr');
  await page.evaluate(id => { openVoucherForEditing(id); vform.entries[0].dr = 50000; vform.entries[1].cr = 50000; render(); }, ar.vid); await sleep(60);
  ok(await page.$eval('#vxAutoRev', e => e.checked), 'Editing the journal shows auto-reverse switched on');
  await save();
  const ar2 = await page.evaluate(id => { const m = vxMeta(id); const rev = state.vouchers.find(x => x.id===m.autoRev.revId); return rev.entries.find(e => e.ledgerId==='sk_iexp_salaries').cr; }, ar.vid);
  ok(ar2===50000, `Changing the journal updates its reversal (${ar2})`);
  await page.evaluate(id => { openVoucherForEditing(id); render(); }, ar.vid); await sleep(60);
  await page.uncheck('#vxAutoRev'); await save();
  const gone = await page.evaluate(id => { const revs = state.vouchers.filter(x => /^Reversal of: Salary payable for November/.test(x.narration)); return revs.length; }, ar.vid);
  ok(gone===0, 'Switching auto-reverse off removes the reversal');

  // ---- 5. presets ----
  await openForm({ type:'Payment', date:'2026-12-21', narration:'Office rent for December', mode:'double', entries:[{ ledgerId:'sk_iexp_rent', dr:25000, cr:0, side:'dr' }, { ledgerId:'l_bank', dr:0, cr:25000, side:'cr' }], gst:{ party:'', taxableLedger:'', amount:'', rate:18, supply:'intra', items:[] } });
  await page.evaluate(() => { window.prompt = () => 'Monthly rent'; });
  await press(page, '#vxPresetSave'); await sleep(200);
  const ps = await page.evaluate(() => vxStore().presets.map(p => ({ n: p.name, keep: p.keepAmounts, e: p.entries.length })));
  ok(ps.length===1 && ps[0].n==='Monthly rent' && ps[0].keep && ps[0].e===2, `Preset saved from the form (${JSON.stringify(ps)})`);
  ok(/Alt\+1/.test(await page.textContent('.vx-presets')), 'Preset chip shows its Alt+1 key');
  await openForm(null);
  await press(page, '#vnarr'); await page.keyboard.press('Alt+1'); await sleep(150);
  const pa = await page.evaluate(() => ({ t: vform.type, e: vform.entries.filter(e => e.ledgerId).map(e => e.ledgerId + ':' + (e.dr || e.cr)), n: vform.narration }));
  ok(pa.t==='Payment' && pa.e.join()==='sk_iexp_rent:25000,l_bank:25000' && pa.n==='Office rent for December', `Alt+1 fills the form from the preset (${JSON.stringify(pa)})`);

  // ---- 8. smart narration ----
  const sn = await page.evaluate(() => {
    const now = new Date().toISOString();
    state.vouchers.push({ id:'v_sn1', date:'2026-10-05', type:'Purchase', narration:'Bill No. 0041 from Prime Vendors for October 2026', entries:[{ ledgerId:'sk_purch', dr:1000, cr:0 }, { ledgerId:'sk_sundcr2', dr:0, cr:1000 }], createdAt:now });
    state.vouchers.push({ id:'v_sn2', date:'2026-11-05', type:'Purchase', narration:'Bill No. 0042 from Prime Vendors for November 2026', entries:[{ ledgerId:'sk_purch', dr:1000, cr:0 }, { ledgerId:'sk_sundcr2', dr:0, cr:1000 }], createdAt:now });
    vform = { type:'Journal', date:'2026-12-21', narration:'', mode:'double', entries:[{ ledgerId:'sk_sundcr2', dr:0, cr:0, side:'dr' }, { ledgerId:'', dr:0, cr:0, side:'cr' }], gst:{ party:'', items:[] } };
    view = 'voucher'; render();
    return { chips: Array.from(document.querySelectorAll('[data-vx-narr]')).map(b => b.textContent), fill: vxFillNarration('Rent for Aug 2026 paid on 05/08/2026', '2026-12-21', null) };
  });
  ok(sn.chips[0]==='Bill No. 0043 from Prime Vendors for December 2026', `Past narration for the party, next bill no. and this month filled in (${sn.chips[0]})`);
  ok(sn.fill==='Rent for Dec 2026 paid on 21/12/2026', `Dates and months follow the voucher date (${sn.fill})`);
  await press(page, '[data-vx-narr="0"]'); await sleep(60);
  ok(await page.$eval('#vnarr', e => e.value)==='Bill No. 0043 from Prime Vendors for December 2026', 'Clicking a suggestion fills the narration');
  await page.fill('#vnarr', 'xyz'); await page.dispatchEvent('#vnarr', 'input'); await sleep(60);
  ok((await page.$$('[data-vx-narr]')).length===0, 'Suggestions hide when the typed text does not match');

  // ---- 10. bill copy rule + missing bills ----
  await page.evaluate(async () => { const r = vxStore().rules; r.billOn = true; r.billAbove = 10000; r.billTypes = ['Payment','Purchase','Journal']; await vxSave(); });
  await openForm({ type:'Payment', date:'2026-12-21', narration:'Courier charges', mode:'single', single:{ ledgerA:'l_cash', ledgerB:'sk_dexp', amount:12000 }, entries:[{ ledgerId:'', dr:0, cr:0, side:'dr' }, { ledgerId:'', dr:0, cr:0, side:'cr' }], gst:{ party:'', taxableLedger:'', amount:'', rate:18, supply:'intra', items:[] } });
  const b1 = await page.evaluate(() => ({ dis: document.getElementById('saveVoucher').disabled, msg: voucherBlockingIssues().map(x => x.msg).join('|') }));
  ok(b1.dis && /Attach the bill copy — required for Payment vouchers from ₹10,000/.test(b1.msg), 'Bill copy required: Save is blocked until a bill is attached');
  await page.check('#vxNoBill'); await sleep(60);
  ok(!(await page.$eval('#saveVoucher', e => e.disabled)), '“No bill right now” lets it save (as a warning)');
  await save();
  const b2 = await page.evaluate(() => { const v = state.vouchers.find(x => x.narration==='Courier charges'); const m = vxMeta(v.id); return { id: v.id, att: m.att, nb: m.noBill }; });
  ok(b2.att===0 && b2.nb, 'Saved voucher is marked as missing its bill');
  await page.evaluate(() => { state.vouchers.push({ id:'v_oldbill', date:'2026-12-15', type:'Purchase', narration:'Old purchase bill', entries:[{ ledgerId:'sk_purch', dr:15000, cr:0 }, { ledgerId:'sk_sundcr1', dr:0, cr:15000 }], createdAt:new Date().toISOString() }); view = 'voucher'; vform = null; render(); });
  await press(page, '[data-vx-tool="bills"]'); await sleep(100);
  const ml = await page.textContent('#vxOverlay');
  ok(/Courier charges/.test(ml) && /missing \(to follow\)/.test(ml), 'Missing bills list for the month shows the voucher');
  ok(/not checked/.test(ml) && !!(await page.$('[data-vx-ov="billCheck"]')), 'Older vouchers show “not checked” with a button to check them');
  await press(page, '[data-vx-ov="billCheck"]'); await sleep(600);
  ok(!/not checked/.test(await page.textContent('#vxOverlay')), 'Checking attachments resolves every voucher in the list');
  await press(page, '[data-vx-attach="' + b2.id + '"]'); await sleep(200);
  ok(await page.evaluate(id => modal==='attachments' && attachmentsVoucherId===id && !document.getElementById('vxOverlay'), b2.id), '📎 Attach opens that voucher’s attachments');
  await page.evaluate(() => { modal = null; render(); const r = vxStore().rules; r.billOn = false; });

  // ---- 2. bulk import ----
  await page.evaluate(() => { view = 'voucher'; vform = null; render(); });
  await press(page, '[data-vx-tool="import"]'); await sleep(80);
  const csv = ['Voucher No,Date,Type,Ledger,Debit,Credit,Narration',
    '101,02/12/2026,Payment,Office Rent,"25,000",,Rent for December', '101,,,HDFC Bank - Current A/c,,25000,',
    '102,2026-12-03,Receipt,HDFC Bank - Current A/c,50000,,From Nova Corp', '102,,,Nova Corp,,50000,',
    '103,2026-12-04,Journal,Electricty Exp,3000,,Power bill accrued', '103,,,Outstanding Audit Fees,,3000,',
    '104,2026-12-05,Journal,Salaries,1000,,Unbalanced', '104,,,Cash-in-Hand,,900,',
    '105,31/13/2026,Payment,Office Rent,100,,Bad date', '105,,,Cash-in-Hand,,100,'].join('\n');
  await page.fill('#vxImpPaste', csv); await press(page, '[data-vx-ov="impPaste"]'); await sleep(120);
  const im1 = await page.evaluate(() => ({ map: vxOv.imp.map, list: vxImpBuild().map(v => ({ no: v.no, t: v.type, d: v.date, i: v.issues })), txt: document.getElementById('vxOverlay').textContent }));
  ok(im1.map.no===0 && im1.map.date===1 && im1.map.type===2 && im1.map.ledger===3 && im1.map.dr===4 && im1.map.cr===5 && im1.map.narration===6, `Columns mapped automatically (${JSON.stringify(im1.map)})`);
  ok(im1.list.length===5 && im1.list[0].d==='2026-12-02' && im1.list[0].i.length===0 && im1.list[1].i.length===0, 'Lines grouped by voucher no.; dd/mm dates and “25,000” amounts read');
  ok(im1.list[2].i.some(x => /Ledger “Electricty Exp” not found/.test(x)), 'Unknown ledger flagged');
  ok(im1.list[3].i.some(x => /Not balanced/.test(x)) && im1.list[4].i.some(x => /Can't read the date/.test(x)), 'Unbalanced voucher and bad date flagged');
  ok(/Suggested: Electricity Expense/.test(im1.txt), 'A suggestion is offered for the unknown ledger');
  await press(page, '[data-vx-ov="impAcceptSug"]'); await sleep(80);
  const im2 = await page.evaluate(() => vxImpBuild().filter(v => !v.issues.length).length);
  ok(im2===3, `After fixing the ledger, 3 vouchers are ready (${im2})`);
  const before = await page.evaluate(() => state.vouchers.length);
  await press(page, '[data-vx-ov="impPost"]'); await sleep(500);
  const im3 = await page.evaluate(b => ({ n: state.vouchers.length - b, last: state.vouchers.slice(-3).map(v => v.type + ':' + v.date + ':' + voucherAmount(v)), audit: state.voucherAuditLog.slice(0, 3).every(e => e.action==='create'), txt: document.getElementById('vxOverlay').textContent }), before);
  ok(im3.n===3 && im3.last.join()==='Payment:2026-12-02:25000,Receipt:2026-12-03:50000,Journal:2026-12-04:3000', `3 vouchers posted with the right types, dates and amounts (${im3.last})`);
  ok(im3.audit && /3 vouchers posted/.test(im3.txt), 'Import is in the audit trail and confirmed');
  // the same file again: duplicates are left out unless ticked
  await press(page, '[data-vx-ov="impReset"]'); await sleep(60);
  await page.fill('#vxImpPaste', csv); await press(page, '[data-vx-ov="impPaste"]'); await press(page, '[data-vx-ov="impAcceptSug"]'); await sleep(100);
  const im4 = await page.evaluate(() => ({ warns: vxImpBuild().filter(v => v.warns.length).length, btn: document.querySelector('[data-vx-ov="impPost"]').textContent.trim() }));
  ok(im4.warns===3 && im4.btn==='Post 0 vouchers', `Re-importing the same rows: 3 look like duplicates and are left out (${im4.btn})`);
  await press(page, '[data-vx-ov="close"]');
  // pairs layout (one row per voucher), undo
  await press(page, '[data-vx-tool="import"]'); await sleep(60);
  await page.fill('#vxImpPaste', 'Date\tDebit Ledger\tCredit Ledger\tAmount\tNarration\n2026-12-10\tInternet & Telephone\tCash-in-Hand\t1499\tBroadband December\n2026-12-11\tHDFC Bank - Current A/c\tCash-in-Hand\t20000\tCash deposited');
  await press(page, '[data-vx-ov="impPaste"]'); await sleep(80);
  const im5 = await page.evaluate(() => vxImpBuild().map(v => v.type + ':' + v.issues.length));
  ok(im5.join()==='Payment:0,Contra:0', `One-row-per-voucher layout: type worked out from cash/bank (${im5})`);
  const b5 = await page.evaluate(() => state.vouchers.length);
  await press(page, '[data-vx-ov="impPost"]'); await sleep(400);
  await press(page, '[data-vx-ov="impUndo"]'); await sleep(400);
  ok(await page.evaluate(b => state.vouchers.length===b, b5), 'Undo removes the imported vouchers');
  await press(page, '[data-vx-ov="close"]');

  // ---- 7. rate-difference note ----
  const sv = await page.evaluate(() => {
    const v = { id:'v_rd1', date:'2026-12-10', type:'Sales', narration:'Invoice INV-501 to Nova Corp', createdAt:new Date().toISOString(),
      entries:[{ ledgerId:'sk_sundeb2', dr:11800, cr:0 }, { ledgerId:'sk_sales', dr:0, cr:10000 }, { ledgerId:'l_ocgst', dr:0, cr:900 }, { ledgerId:'l_osgst', dr:0, cr:900 }],
      items:[{ itemId:'i_sk_widgetA', name:'Widget A', qty:10, rate:1000, disc:0 }] };
    state.vouchers.push(v); openVoucherForEditing(v.id); render(); return v.id;
  });
  await sleep(60);
  await press(page, '#vxRateDiffBtn'); await sleep(80);
  await page.fill('.vx-rd-rate[data-i="0"]', '950'); await sleep(80);
  ok(/Credit Note.*₹500.*tax ₹90.*₹590/.test(await page.textContent('#vxRdSummary')), 'Rate down ₹50 × 10: credit note ₹500 + tax ₹90 = ₹590');
  await press(page, '[data-vx-ov="rdMake"]'); await sleep(100);
  const rd = await page.evaluate(() => ({ t: vform.type, e: vform.entries.map(e => e.ledgerId + ':' + (e.dr ? 'Dr' + e.dr : 'Cr' + e.cr)), n: vform.narration, of: vform.vxRateDiffOf }));
  ok(rd.t==='Credit Note' && rd.e.join()==='sk_sales:Dr500,l_ocgst:Dr45,l_osgst:Dr45,sk_sundeb2:Cr590' && rd.of==='v_rd1', `Credit note entries reverse sales and output GST (${rd.e})`);
  ok(/Rate difference against invoice dated 10\/12\/2026 \(Invoice INV-501 to Nova Corp\): Widget A ₹1,000→₹950/.test(rd.n), `Narration links back to the invoice (${rd.n})`);
  await save();
  const rd2 = await page.evaluate(() => { const cn = state.vouchers.find(x => x.type==='Credit Note' && /INV-501/.test(x.narration)); return { cn: !!cn, link: cn && vxMeta(cn.id).rateDiffOf, back: (vxMeta('v_rd1').rateDiffs || []).includes(cn && cn.id) }; });
  ok(rd2.cn && rd2.link==='v_rd1' && rd2.back, 'Saved credit note is linked to the invoice both ways');
  await page.evaluate(() => { openVoucherForEditing('v_rd1'); render(); }); await sleep(60);
  ok(/Linked notes: Credit Note/.test(await page.textContent('.vx-links')), 'The invoice shows its linked note');
  const up = await page.evaluate(() => { const p = vxRateDiffPlan(state.vouchers.find(x => x.id==='v_rd1'), 200); return p.type + ':' + p.entries.map(e => e.ledgerId + ':' + (e.dr ? 'Dr' + e.dr : 'Cr' + e.cr)).join(','); });
  ok(up==='Sales:sk_sundeb2:Dr236,sk_sales:Cr200,l_ocgst:Cr18,l_osgst:Cr18', `Rate up makes a supplementary invoice (${up})`);

  // ---- 6. comments with maker-checker ----
  await page.evaluate(() => { window.__sdi = isSharedDemoId; isSharedDemoId = () => false; currentCompany.approvalSettings = { enabled:true, threshold:1000, types:[] }; currentUser = { id:'u1', name:'Maker One', username:'maker', role:'user' }; view = 'voucher'; vform = null; render(); });
  await openForm({ type:'Payment', date:'2026-12-21', narration:'Advance to Om Traders', mode:'single', single:{ ledgerA:'l_bank', ledgerB:'sk_sundcr1', amount:5000 }, entries:[{ ledgerId:'', dr:0, cr:0, side:'dr' }, { ledgerId:'', dr:0, cr:0, side:'cr' }], gst:{ party:'', taxableLedger:'', amount:'', rate:18, supply:'intra', items:[] } });
  ok(!!(await page.$('#vxNoteDraft')), 'A maker sees “Note for the approver”');
  await page.fill('#vxNoteDraft', 'Urgent — supplier needs this today'); await save();
  const cm = await page.evaluate(() => { const pv = state.pendingVouchers.find(p => p.narration==='Advance to Om Traders'); return { id: pv && pv.id, notes: pv ? vxNotes(pv.id).map(n => n.byName + ':' + n.text) : [] }; });
  ok(cm.id && cm.notes.join()==='Maker One:Urgent — supplier needs this today', `Note travels with the voucher sent for approval (${cm.notes})`);
  await page.evaluate(() => { currentUser = { ...__fsStore.users.ad, isAdmin:true }; modal = 'approvals'; render(); });
  await sleep(100);
  ok(/Urgent — supplier needs this today/.test(await page.textContent('[data-vx-thread="' + cm.id + '"]')), 'Approver sees the note in the Approvals list');
  await page.fill('#vxNoteIn-' + cm.id, 'OK — bill copy received'); await press(page, '[data-vx-note-add="' + cm.id + '"]'); await sleep(150);
  ok(/OK — bill copy received/.test(await page.textContent('[data-vx-thread="' + cm.id + '"]')), 'Approver can reply in the thread');
  await press(page, '[data-approve-voucher="' + cm.id + '"]'); await sleep(400);
  const cm2 = await page.evaluate(id => { const v = state.vouchers.find(x => x.narration==='Advance to Om Traders'); return { posted: !!v, notes: v ? vxNotes(v.id).map(n => n.text) : [], old: !!vxMeta(id) }; }, cm.id);
  ok(cm2.posted && cm2.notes.length===3 && cm2.notes[2]==='✓ Approved and posted' && !cm2.old, `Thread moves to the posted voucher on approval (${cm2.notes})`);
  await page.evaluate(() => { currentUser = { id:'u1', name:'Maker One', username:'maker', role:'user' }; modal = null; });
  await openForm({ type:'Payment', date:'2026-12-21', narration:'Second advance', mode:'single', single:{ ledgerA:'l_bank', ledgerB:'sk_sundcr2', amount:4000 }, entries:[{ ledgerId:'', dr:0, cr:0, side:'dr' }, { ledgerId:'', dr:0, cr:0, side:'cr' }], gst:{ party:'', taxableLedger:'', amount:'', rate:18, supply:'intra', items:[] } });
  await save();
  const pv2 = await page.evaluate(() => (state.pendingVouchers.find(p => p.narration==='Second advance') || {}).id);
  await page.evaluate(() => { currentUser = { ...__fsStore.users.ad, isAdmin:true }; modal = 'approvals'; render(); }); await sleep(100);
  await page.fill('#vxNoteIn-' + pv2, 'Duplicate of the earlier advance'); await press(page, '[data-reject-voucher="' + pv2 + '"]'); await sleep(400);
  const rj = await page.evaluate(id => ({ gone: !state.pendingVouchers.some(p => p.id===id), notes: vxNotes(id).map(n => n.text), log: (state.automationLog || []).slice(0, 4).some(l => /Rejection reason: Duplicate/.test(l.text || '')) }), pv2);
  ok(rj.gone && rj.notes.join('|')==='Duplicate of the earlier advance|✕ Rejected' && rj.log, `Rejection keeps the reason (${rj.notes})`);
  await page.evaluate(() => { modal = null; isSharedDemoId = window.__sdi; currentCompany.approvalSettings = { enabled:false, threshold:0, types:[] }; render(); });
  // comment box on a posted voucher
  const posted = await page.evaluate(() => state.vouchers.find(x => x.narration==='Advance to Om Traders').id);
  await page.evaluate(id => { openVoucherForEditing(id); render(); }, posted); await sleep(60);
  ok(/Urgent — supplier needs this today/.test(await page.textContent('.vx-thread')), 'Comments show on the posted voucher’s edit screen');

  // ---- persistence ----
  const per = await page.evaluate(async () => { await vxSave(); const d = __fsStore.companies && __fsStore.companies.co_skdemo; return !!(d && d.vEntry && d.vEntry.presets && d.vEntry.presets.length===1); });
  ok(per, 'Presets, links and comments are saved with the company');

  // ---- phone layout renders ----
  await page.setViewportSize({ width:390, height:844 });
  await openForm(null); await sleep(80);
  const ph = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, presets: !!document.querySelector('.vx-presets') }));
  ok(ph.presets && ph.w <= 392, `Voucher form fits a phone screen (${ph.w}px)`);

  const errs = clean(errors);
  ok(!errs.length, 'No page errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`voucher entry round: ${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
