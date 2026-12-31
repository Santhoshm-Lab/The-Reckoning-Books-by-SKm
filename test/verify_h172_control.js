// h172 — the control layer of the assistants: evidence, drafts, two people, changes after approval, pause, retries,
// reversal, learning, and no posting on its own.
const { kit } = require('./h145-kit');
(async () => {
  const k = await kit(process.argv[2]), { page, eq } = k;
  await page.evaluate(() => {
    window.D = (m, d) => `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    window.SG = (x = {}) => ({ key: 'k' + Math.random(), ag: 'book', kind: 'entry', title: 'Pay the rent', why: 'The same payment was made last month', ev: [{ t: 'Last month', v: '5,000' }], lvl: 'strong', act: { type: 'Payment', date: D(12, 10), narr: 'Rent December', lines: [['l_rent', 5000, 0], ['l_cash', 0, 5000]] }, ...x });
    window.book = () => state.vouchers.length; window.cash = () => r2(ledgerBalanceAsOf('l_cash', D(12, 31)) - ledgerOf('l_cash').opening);
  });
  await page.evaluate(async () => { await shop([], [JV(D(4, 1), 'l_cash', 'l_cap', 50000)]); });

  console.log('A draft is not an entry');
  await eq('a suggestion changes nothing in the books', [1, 50000, 'draft'], async () => { const s = await gvPut(SG(), 'draft'); window.S = s && s.id; return [book(), cash(), gvSg(S).st]; });
  await eq('it says why, on what, and how sure', ['The same payment was made last month', 1, 'strong'], () => { const s = gvSg(S); return [s.why, s.ev.length, s.lvl]; });
  await eq('no percentages are invented', false, () => { document.body.insertAdjacentHTML('beforeend', `<div id="tq">${gvLvl('strong')}${gvLvl('fair')}${gvLvl('weak')}</div>`); const t = document.getElementById('tq').innerText; document.getElementById('tq').remove(); return /%/.test(t); });
  await eq('approved and posted: 5,000 of rent, once', [2, 45000, 5000, 'posted'], async () => { await gvSend(S); if (gvSg(S).st !== 'ok') await gvApprove(S); await gvPost(S); return [book(), cash(), r2(ledgerBalanceAsOf('l_rent', D(12, 31))), gvSg(S).st]; });
  await eq('pressing again posts nothing', [2, 45000], async () => { await gvPost(S); await gvPost(S); return [book(), cash()]; });
  await eq('the entry says where it came from', true, () => { const v = state.vouchers.find(x => x.gvS === S); return !!v && v.id === gvSg(S).vid; });
  await eq('the record names the person, the step and the entry', true, () => { const l = gvB().log.filter(x => x.sg === S || (x.src || []).includes(S) || x.vid === gvSg(S).vid); return l.length > 0 && l.every(x => x.at && x.by); });

  console.log('Two clicks, a slow line and a failed write');
  await eq('two clicks at the same moment: one entry', [3, 40000], async () => { const s = await gvPut(SG(), 'draft'); await gvSend(s.id); if (gvSg(s.id).st !== 'ok') await gvApprove(s.id); await Promise.all([gvPost(s.id), gvPost(s.id)]); return [book(), cash()]; });
  await eq('the write fails: no entry, and it is not shown as posted', [3, 40000, true], async () => { const s = await gvPut(SG(), 'draft'); window.F = s.id; await gvSend(F); if (gvSg(F).st !== 'ok') await gvApprove(F); __fsDeny = true; try { await gvPost(F); } catch (e) {} finally { __fsDeny = false; } return [book(), cash(), gvSg(F).st !== 'posted']; });
  await eq('the next try works, once', [4, 35000], async () => { await gvPost(F); return [book(), cash()]; });

  console.log('What is approved is what gets posted');
  await eq('a policy asks for approval from 1,000 on', 1000, async () => { gvB().pol.push({ id: 'p0', v: 1, from: D(1, 1), apprAbove: 1000 }); gvMemo.k = ''; await gvSave(); return gvPol().apprAbove; });
  await eq('a draft above it is not posted without approval', 4, async () => { const s = await gvPut(SG(), 'draft'); await gvPost(s.id); await gvDrop(s.id); return book(); });
  await eq('a change after the approval cancels it', [true, 4], async () => { const s = await gvPut(SG(), 'draft'); window.G = s.id; await gvSend(G); if (gvSg(G).st !== 'ok') await gvApprove(G); const a = rbCopy(gvSg(G).act); a.lines = [['l_rent', 9000, 0], ['l_cash', 0, 9000]]; await gvEdit(G, a, 'new rent'); return [gvSg(G).st !== 'ok', book()]; });
  await eq('without a new approval nothing is posted', 4, async () => { await gvPost(G); return book(); });
  await eq('unequal sides are refused', [true, 4], async () => { const s = await gvPut(SG({ act: { type: 'Payment', date: D(12, 10), narr: 'x', lines: [['l_rent', 5000, 0], ['l_cash', 0, 4000]] } }), 'draft'), bad = gvCheck(gvSg(s.id) || s); await gvSend(s.id); await gvApprove(s.id); await gvPost(s.id); return [bad.length > 0, book()]; });
  await eq('a deleted ledger is refused', [true, 4], async () => { const s = await gvPut(SG({ act: { type: 'Payment', date: D(12, 10), narr: 'x', lines: [['l_gone', 5000, 0], ['l_cash', 0, 5000]] } }), 'draft'); const bad = gvCheck(gvSg(s.id) || s); await gvPost(s.id); return [bad.length > 0, book()]; });
  await eq('a locked period is refused at the last moment', [4, true], async () => { const s = await gvPut(SG(), 'draft'); await gvSend(s.id); if (gvSg(s.id).st !== 'ok') await gvApprove(s.id); currentCompany.lockDate = D(12, 31); await gvPost(s.id); const n = book(), st = gvSg(s.id).st; delete currentCompany.lockDate; return [n, st !== 'posted']; });

  await eq('two people: nobody approves what they prepared', ['sent', 4], async () => { gvB().pol[0].maker = 'yes'; gvMemo.k = ''; const s = await gvPut(SG(), 'draft'); await gvSend(s.id); await gvApprove(s.id); await gvPost(s.id); const r = [gvSg(s.id).st, book()]; gvB().pol[0].maker = 'no'; gvMemo.k = ''; await gvReject(s.id, 'test'); return r; });

  console.log('Pause');
  await eq('everything is paused: an approved draft is not posted', [4, true], async () => { const s = await gvPut(SG(), 'draft'); window.P = s.id; await gvSend(P); if (gvSg(P).st !== 'ok') await gvApprove(P); await gvPause('all', true, 'check'); await gvPost(P); return [book(), !!gvPaused('book')]; });
  await eq('only one assistant is paused', [false, true], async () => { await gvPause('all', false, ''); await gvPause('a_bank', true, 'x'); const r = [!!gvPaused('book'), !!gvPaused('bank')]; await gvPause('a_bank', false, ''); return r; });
  await eq('after the pause a person can post it', 5, async () => { await gvPost(P); return book(); });

  console.log('Taking back');
  await eq('a reversal is a new entry with the sides changed', [6, 30000 + 5000, 'rev', true], async () => { await gvReverse(P, 'paid twice'); const v = state.vouchers.find(x => x.revOf === gvSg(P).vid); return [book(), cash(), gvSg(P).st, !!v && v.entries.find(e => e.ledgerId === 'l_cash').dr === 5000]; });
  await eq('it is taken back only once', 6, async () => { await gvReverse(P, 'again'); return book(); });

  console.log('Learning');
  await eq('a rejected suggestion teaches nothing', 0, async () => { const s = await gvPut(SG({ learn: ['ACME RENT DEC', 'ACME', 'l_rent'] }), 'draft'); await gvReject(s.id, 'wrong'); return gvB().lrn.filter(x => !x.x).length; });
  await eq('an approved and posted one does, once', 1, async () => { const s = await gvPut(SG({ learn: ['ACME RENT DEC', 'ACME', 'l_rent'] }), 'draft'); await gvSend(s.id); if (gvSg(s.id).st !== 'ok') await gvApprove(s.id); await gvPost(s.id); return gvB().lrn.filter(x => !x.x && x.l === 'l_rent').length; });
  await eq('what was learned can be taken away', 0, () => { gvForget('ACME RENT DEC', 'ACME', 'l_rent'); return gvB().lrn.filter(x => !x.x && x.l === 'l_rent').length; });
  await eq('another company knows nothing of it', [0, 0], async () => { await go('co2'); return [gvB().lrn.length, gvB().sg.length]; });

  console.log('Levels and rights');
  await eq('no assistant posts on its own by default', true, () => Object.keys(GV_AG).every(a => gvLv(a) <= 2 && GV_AG[a][3] < 4));
  await eq('the policy of a date is the one that was valid then', [500, 900], async () => { const g = gvB(); g.pol = []; g.pol.push({ id: 'p1', from: D(1, 1), v: 1, limit: 500 }, { id: 'p2', from: D(12, 1), v: 2, limit: 900 }); gvMemo.k = ''; return [gvPol(D(6, 1)).limit, gvPol(D(12, 5)).limit]; });
  await k.done();
})();
