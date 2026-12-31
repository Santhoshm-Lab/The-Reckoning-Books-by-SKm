// h176 — stages of production: units and costs move from stage to stage, the age of the work, and a plan with real hours.
// Every expected figure is worked out by hand in the comment beside it. The day of the test is Wednesday, 23 December 2026.
const { kit } = require('./h145-kit');
(async () => {
  const k = await kit(process.argv[2]), { page, eq } = k;
  await page.evaluate(() => {
    window.D = (m, d) => `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    window.LIST = (id, itemId, makes, parts, x) => ({ id, itemId, name: 'List ' + itemId, makes, items: Object.entries(parts).map(([i, q]) => ({ itemId: i, qty: q })), extras: [], active: true, st: 'ok', v: 1, ...x });
    window.fab = async (items, vouchers, lists, o = {}) => { await shop(items, vouchers, { ...o, co: { ...(o.co || {}), mfg: { boms: lists, runs: [], ...(o.mfg || {}) } } }); };
    window.ORDER = async (bomId, qty, x) => { const o = await mfoMake({ bomId, qty, wh: defaultWarehouseId(), start: D(5, 1), ...x }); if (typeof o === 'string' || !o) return o; await mfoStep(o.id, 'ok'); await mfoStep(o.id, 'rel'); return o.id; };
    window.STEP = async (oid, kind, d, x, opt) => { const r = await mfoPost(oid, { k: kind, d, ...x }, opt); return typeof r === 'string' ? r : r ? 'ok' : r; };
    window.MV = async (oid, f, t, q, d, x) => { const r = await pxMove(oid, { f, t, q, d, ...x }); return typeof r === 'string' ? r : r ? 'ok' : r; };
    window.led = n => { const l = state.ledgers.find(x => x.name === n); return l ? r2(ledgerBalanceAsOf(l.id, '2026-12-31')) : null; };
    window.ST = (id, ...K) => pxWip(id).A.map(s => K.length === 1 ? s[K[0]] : K.map(q => s[q]));
    window.S3 = [{ n: 'Cutting', wc: '' }, { n: 'Assembly', wc: '' }, { n: 'Packing', wc: '' }];
    window.ME = null; window.as = (id, role) => { ME = ME || currentUser; currentUser = id ? { ...ME, id, name: 'Person ' + id, username: id, role } : ME; gvMemo.k = ''; };
    window.SEG = (P, id) => P.R.find(r => r.o.id === id).bars.map(b => pxJoin(b.seg));
  });
  const one = () => page.evaluate(async () => { await fab([IT('raw', { itype: 'raw', openingQty: 1000, openingRate: 100 }), IT('fg', { itype: 'fin', rate: 250 })], [], [LIST('b1', 'fg', 1, { raw: 1 })]); await pxRtSave('fg', S3); });

  console.log('Stages of a product');
  await one();
  await eq('three stages are kept with their own keys', [['s1', 'Cutting'], ['s2', 'Assembly'], ['s3', 'Packing']], () => pxRoute('fg').L.map(s => [s.k, s.n]));
  await eq('two stages with one name are refused', 'Two stages have the same name', () => pxRtSave('fg', [{ n: 'A' }, { n: 'a' }]));
  await eq('hours without a machine or people are refused', 'A stage with hours needs a work place or a kind of work', () => pxRtSave('fg', [{ n: 'A', run: 1 }]));
  await eq('a negative number is refused', 'Numbers must be zero or more', () => pxRtSave('fg', [{ n: 'A', set: -1 }]));

  console.log('Material 10,000 in stage 1, labour 3,000 in stage 2, overhead 2,000 in stage 3, 100 units');
  await page.evaluate(async () => { window.O = await ORDER('b1', 100); });
  await eq('the released order keeps its stages', 3, () => mfoOrd(O).rt.length);
  await eq('units must start in the first stage', 'Start units in the first stage first', () => MV(O, 's1', 's2', 10, D(5, 2)));
  await eq('100 units start', 'ok', () => MV(O, '', 's1', 100, D(5, 2)));
  await eq('no more than ordered', 'Only 0 are still open on this order', () => MV(O, '', 's1', 1, D(5, 2)));
  await eq('material for stage 1', 'ok', () => STEP(O, 'issue', D(5, 3), { stg: 's1', L: [{ itemId: 'raw', q: 100 }] }));
  await eq('stage 1 holds 10,000', [10000, 0, 0], () => ST(O, 'bal'));
  await eq('a stage cannot be left out', 'A stage cannot be left out', () => MV(O, 's1', 's3', 100, D(5, 4)));
  await eq('all units go to stage 2 and take the 10,000 with them', ['ok', [[0, 0], [100, 10000], [0, 0]]], async () => [await MV(O, 's1', 's2', 100, D(5, 4)), ST(O, 'rem', 'bal')]);
  await eq('moving posts no entry and keeps the order at 10,000', [1, 10000, 10000], () => [state.vouchers.filter(v => v.mfo === O).length, mfoWip(O), led('Work in Progress')]);
  await eq('labour of 3,000 in stage 2', ['ok', 13000], async () => [await STEP(O, 'labour', D(5, 5), { stg: 's2', L: [{ kind: 'work', h: 30, r: 100 }] }), pxWip(O).A[1].bal]);
  await eq('finished goods wait until units reach the last stage', 'Only 0 units have reached the last stage “Packing”', () => STEP(O, 'out', D(5, 5), { q: 100 }));
  await eq('stage 3 gets 13,000 and 2,000 overhead', ['ok', 'ok', [0, 0, 15000]], async () => [await MV(O, 's2', 's3', 100, D(5, 6)), await STEP(O, 'ovh', D(5, 7), { stg: 's3', b: 'units', q: 100, r: 20 }), ST(O, 'bal')]);
  await eq('own costs of the stages: 10,000, 3,000, 2,000', [10000, 3000, 2000], () => ST(O, 'cost'));
  await eq('100 finished: 15,000 together, 150 each, nothing left', ['ok', 15000, 150, 0, [0, 0, 0]], async () => [await STEP(O, 'out', D(5, 8), { q: 100 }), mfoDone(O).cost, mfoCost(O).unit, mfoWip(O), ST(O, 'bal')]);

  await eq('material may be used before the units start: 10,000 stay in stage 1 with 100 units', ['ok', 'ok', 100, 10000], async () => { const o = await ORDER('b1', 100), a = await STEP(o, 'issue', D(5, 2), { L: [{ itemId: 'raw', q: 100 }] }), b = await MV(o, '', 's1', 100, D(5, 3)), s = pxWip(o).A[0]; return [a, b, s.rem, s.bal]; });
  console.log('Costs of 20,000, finished goods of 12,000: 8,000 stay');
  await one();
  // 200 pieces of material at 100 for 100 units; 60 units go through: 60% of 20,000 = 12,000
  await page.evaluate(async () => { mfgS().boms[0].items[0].qty = 2; window.O = await ORDER('b1', 100); await MV(O, '', 's1', 100, D(6, 1)); await STEP(O, 'issue', D(6, 1), { L: [{ itemId: 'raw', q: 200 }] }); await MV(O, 's1', 's2', 60, D(6, 5)); await MV(O, 's2', 's3', 60, D(6, 6)); });
  await eq('60 units took 12,000 along, 8,000 stay in stage 1', [[40, 8000], [0, 0], [60, 12000]], () => ST(O, 'rem', 'bal'));
  await eq('they are finished at 12,000 and 8,000 are in progress', ['ok', 12000, 8000, 8000], async () => [await STEP(O, 'out', D(6, 7), { q: 60 }), led('Finished Goods'), mfoWip(O), led('Work in Progress')]);
  await eq('what is left stands in stage 1', [[40, 8000], [0, 0], [0, 0]], () => ST(O, 'rem', 'bal'));
  await eq('on 3 June all 20,000 were in stage 1', [20000, 0, 0], () => pxWip(O, D(6, 3)).A.map(s => s.bal));
  await eq('the order cannot be finished while 40 are in a stage', '40 units are still in a stage. Move them on or record them as rejected first.', async () => { await MV(O, 's1', 's2', 1, D(6, 8)); await MV(O, 's2', 's3', 1, D(6, 8)); return (await STEP(O, 'out', D(6, 9), { q: 1, last: true })).replace('39', '40'); });
  await eq('taking the finished goods back brings 12,000 back to the last stage', [20000, 20000, 61], async () => { const p = mfoOps(O).find(x => x.k === 'out'); await STEP(O, 'rev', D(6, 10), { of: p.id, note: 'Wrong count' }); const W = pxWip(O); return [mfoWip(O), W.bal, W.A[2].rem]; });

  console.log('Rejected units, rework, steps taken back');
  await one();
  await page.evaluate(async () => { window.O = await ORDER('b1', 50); await MV(O, '', 's1', 50, D(7, 1)); await STEP(O, 'issue', D(7, 1), { L: [{ itemId: 'raw', q: 50 }] }); });
  await eq('10 rejected need a reason', 'Say why', () => MV(O, 's1', 's2', 40, D(7, 2), { rej: 10 }));
  await eq('40 good units carry the whole 5,000', ['ok', [[0, 10, 0], [40, 0, 5000], [0, 0, 0]]], async () => [await MV(O, 's1', 's2', 40, D(7, 2), { rej: 10, why: 'Cracks' }), ST(O, 'rem', 'rej', 'bal')]);
  await eq('5 go back for rework with 625', ['ok', [[5, 625], [35, 4375], [0, 0]]], async () => [await MV(O, 's2', 's1', 5, D(7, 3), { why: 'Paint' }), ST(O, 'rem', 'bal')]);
  await eq('not more than are there', 'Only 35 units are in this stage', () => MV(O, 's2', 's3', 36, D(7, 4)));
  await eq('an earlier date than the last step is refused', 'A later step is recorded already. Choose a later date.', () => MV(O, 's2', 's3', 1, D(7, 2)));
  await eq('the last step can be taken back', [true, [[0, 0], [40, 5000], [0, 0]]], async () => { const m = pxMoves(O).slice(-1)[0]; return [!!await pxUnmove(m.id), ST(O, 'rem', 'bal')]; });
  await eq('an earlier one cannot', [false, 3], async () => { const m = pxMoves(O)[0]; return [await pxUnmove(m.id), pxMoves(O).length]; });
  await eq('40 finished with the 10 rejected: the order is complete', ['ok', 'done', 5000, 0], async () => { await MV(O, 's2', 's3', 40, D(7, 5)); return [await STEP(O, 'out', D(7, 6), { q: 40, rej: 10 }), mfoOrd(O).st, r2(mfoDone(O).cost + mfoSum(O, 'out', p => p.loss)), mfoWip(O)]; });
  await eq('the same step number is taken once', ['ok', 'This step is recorded already', 1], async () => { window.O = await ORDER('b1', 5); const a = await MV(O, '', 's1', 5, D(8, 1), { id: 'same' }), b = await MV(O, '', 's1', 5, D(8, 1), { id: 'same' }); return [a, b, pxMoves(O).length]; });
  await eq('a locked month is refused', 'In a locked period', async () => { currentCompany.lockDate = D(8, 31); const r = await MV(O, 's1', 's2', 1, D(8, 10)); currentCompany.lockDate = ''; return r; });
  await eq('a failed save leaves everything as it was', [false, [5, 0, 0]], async () => { __fsDeny = true; const r = await MV(O, 's1', 's2', 2, D(9, 1)); __fsDeny = false; return [!!(r === 'ok'), ST(O, 'rem')]; });
  await eq('costs that come after the goods follow them', [[0, 0], [5, 500], [0, 0]], async () => { await MV(O, 's1', 's2', 5, D(9, 2)); await STEP(O, 'issue', D(9, 3), { stg: 's1', L: [{ itemId: 'raw', q: 5 }] }); return ST(O, 'rem', 'bal'); });
  await eq('a smaller order than the units started is refused', '5 units were started already', () => mfoEdit(O, { qty: 4, start: D(8, 1) }));

  console.log('An order without stages works as before');
  await page.evaluate(async () => { await fab([IT('raw', { itype: 'raw', openingQty: 100, openingRate: 10 }), IT('fg', { itype: 'fin' })], [], [LIST('b1', 'fg', 1, { raw: 1 })]); window.O = await ORDER('b1', 100); await STEP(O, 'issue', D(10, 1), { L: [{ itemId: 'raw', q: 100 }] }); });
  await eq('half finished takes half the cost', ['ok', 500, 500], async () => [await STEP(O, 'out', D(10, 2), { q: 50 }), mfoWip(O), pxWip(O).bal]);
  await eq('it is one piece of work with 50 units', [[50, 500]], () => ST(O, 'rem', 'bal'));
  await eq('it can still not be moved', 'This order has no stages', () => MV(O, '', 's1', 1, D(10, 3)));

  console.log('How old the work is');
  await one();
  // on 23 December: 23 Dec = 0 days, 10 Dec = 13, 1 Dec = 22, 10 Nov = 43, 10 Oct = 74, 1 Sep = 113
  await page.evaluate(async () => { window.OS = []; for (const [m, d] of [[12, 23], [12, 10], [12, 1], [11, 10], [10, 10], [9, 1]]) { const id = await ORDER('b1', 10); OS.push(id); await MV(id, '', 's1', 10, D(m, d)); await STEP(id, 'issue', D(m, d), { L: [{ itemId: 'raw', q: 10 }] }); } });
  await eq('one order in each age group, 1,000 each', [1000, 1000, 1000, 1000, 1000, 1000], () => pxAll().reduce((a, x) => { x.s.B.forEach((b, i) => { a[i] = (a[i] || 0) + b.v; }); return a; }, []));
  await eq('names of the groups', ['0–7', '8–15', '16–30', '31–60', '61–90', '> 90'], () => pxBkN());
  await eq('stages, orders and ledger agree', [6000, 6000, 6000], () => [r2(pxAll().reduce((s, x) => s + x.s.bal, 0)), r2(mfoS().ords.reduce((s, o) => s + mfoWip(o.id), 0)), led('Work in Progress')]);
  await eq('five orders stand still for more than 7 days', [5, 113], () => [pxStalled().length, pxStalled()[0].days]);
  await eq('moving on starts a new age in the next stage', [0, 113], async () => { const id = OS[5]; await MV(id, 's1', 's2', 4, D(12, 23)); const W = pxWip(id); return [W.A[1].age, W.A[0].age]; });
  await eq('first in, first out: 6 units of 1 September and 4 new ones', [[6, 600], [0, 0]], async () => { const id = OS[5]; const o = mfoOrd(id); const W = pxWip(id); return [[W.A[0].B[5].q, W.A[0].B[5].v], [W.A[0].B[0].q, W.A[0].B[0].v]]; });
  await eq('own limits can be set', ['0–10', '11–20', '> 20'], async () => { GV_DO.pxSet(); await gvFm.o.go({ at: 8, still: 10, age: '10, 20' }); const r = pxBkN(); pxS().cal.age = null; xpShut(); return r; });
  await eq('limits in the wrong order are refused', 'Enter whole days, each larger than the one before', async () => { GV_DO.pxSet(); const r = await gvFm.o.go({ at: 8, still: 10, age: '20, 10' }); xpShut(); return r; });
  // June: 100 units came into Cutting, 60 went on
  await eq('the table of a period adds up', true, () => pxFlow(D(9, 1), D(12, 31)).every(r => Math.abs(r.open + r.in - r.out - r.rej - r.rw - r.rem) < 1e-6 && Math.abs(r2(r.vo + r.cost + r.got - r.sent) - r.vc) < 0.01));

  console.log('Two hundred random steps: units and costs are never lost or doubled');
  await eq('units and costs agree after every step', [[], true], async () => { await fab([IT('raw', { itype: 'raw', openingQty: 100000, openingRate: 7.37 }), IT('fg', { itype: 'fin' })], [], [LIST('b1', 'fg', 1, { raw: 1 })]); await pxRtSave('fg', S3); let s = 7; const rnd = n => { s = (s * 1103515245 + 12345) % 2147483648; return s % n; }, ids = []; for (let i = 0; i < 4; i++) ids.push(await ORDER('b1', 97 + i * 13)); const bad = []; let n = 0;
    for (let i = 0; i < 200; i++) { const id = ids[rnd(4)], o = mfoOrd(id), W = pxWip(id), a = rnd(3), q = 1 + rnd(20), d = D(5 + Math.floor(i / 40), 1 + Math.floor((i % 40) / 1.5)), z = rnd(7); let r; if (z === 0) r = await MV(id, '', 's1', q, d); else if (z === 1 || z === 2) r = await MV(id, 's' + (a + 1), 's' + (a + 2), Math.min(q, W.A[a].rem) || q, d, { rej: rnd(4) === 0 ? 1 : 0, why: 'x' }); else if (z === 3 && a) r = await MV(id, 's' + (a + 1), 's' + a, 1, d, { why: 'again' }); else if (z === 4) r = await STEP(id, 'issue', d, { stg: 's' + (a + 1), L: [{ itemId: 'raw', q }] }, { extra: 1, force: 1 }); else if (z === 5) r = await STEP(id, 'labour', d, { stg: 's' + (a + 1), L: [{ kind: 'work', h: q, r: 13.33 }] }); else r = await STEP(id, 'out', d, { q: Math.min(q, W.A[2].rem) || q }); if (r === 'ok') n++;
      const X = pxWip(id), D2 = mfoDone(id), units = rbQ6(X.rem + D2.q + D2.rej + X.rejLeft); if (Math.abs(units - X.start) > 1e-6) bad.push(['units', i, z, units, X.start]); if (X.gap) bad.push(['cost', i, z, X.gap]); if (X.A.some(x => x.rem < -1e-6 || x.bal < -0.02)) bad.push(['below', i]); }
    const tot = r2(ids.reduce((s, id) => s + pxWip(id).bal, 0)); if (Math.abs(tot - led('Work in Progress')) > 0.01) bad.push(['ledger', tot, led('Work in Progress')]); return [bad.slice(0, 5), n > 90]; });

  console.log('One machine with 8 hours, two orders of 6 hours');
  const plant = x => page.evaluate(async x => { await fab([IT('raw', { itype: 'raw', openingQty: 10000, openingRate: 1 }), IT('fg', { itype: 'fin' }), IT('fh', { itype: 'fin' })], [], [LIST('b1', 'fg', 1, { raw: 1 }), LIST('b2', 'fh', 1, { raw: 1 })]); Object.assign(mfoS(), { wcs: [{ id: 'w1', n: 'Lathe', n1: 1, hrs: 8, sh: 1, rate: 100, down: [] }, { id: 'w2', n: 'Press', n1: 1, hrs: 8, sh: 1, rate: 100, down: [] }] }); Object.assign(pxS(), x.s || {}); Object.assign(mfoS().cal, x.cal || {}); gvMemo.k = ''; const r = await pxRtSave('fg', x.r); if (r !== true && typeof r === 'string') throw Error(r); window.A1 = await ORDER('b1', 6, { start: D(12, 23), ...(x.a || {}) }); window.A2 = await ORDER('b1', 6, { start: D(12, 23), ...(x.b || {}) }); }, x);
  await plant({ r: [{ n: 'Turning', wc: 'w1', run: 1 }] });
  await eq('the first order has 8:00 to 14:00', [[[8, 14]]], () => SEG(pxPlan(), A1));
  await eq('the second one gets the last 2 hours and 4 hours on the next day', [[[14, 16], [32, 36]]], () => SEG(pxPlan(), A2));
  await eq('the machine never has two orders at once', [], () => pxClash(pxPlan()));
  await eq('it is ready on 24 December', D24(24), () => pxPlan().R.find(r => r.o.id === A2).end);
  await eq('every page uses the same plan', true, () => mfoPlan() === pxPlan());
  await eq('a day off moves the rest to the 26th', [[[14, 16], [80, 84]]], async () => { mfoS().cal.hol = [D(12, 24), D(12, 25)]; gvMemo.k = ''; const r = SEG(pxPlan(), A2); mfoS().cal.hol = []; gvMemo.k = ''; return r; });
  await eq('a repair of a whole day too', [[[14, 16], [56, 60]]], async () => { mfoWc('w1').down = [{ from: D(12, 24), to: D(12, 24), h: 0 }]; gvMemo.k = ''; const r = SEG(pxPlan(), A2); mfoWc('w1').down = []; gvMemo.k = ''; return r; });
  await eq('5 hours of repair leave 3 on that day', [[[14, 16], [32, 35], [56, 57]]], async () => { mfoWc('w1').down = [{ from: D(12, 24), to: D(12, 24), h: 5 }]; gvMemo.k = ''; const r = SEG(pxPlan(), A2); mfoWc('w1').down = []; gvMemo.k = ''; return r; });
  await eq('with two machines both start at 8:00', [[[[8, 14]]], [[[8, 14]]], [0, 1]], () => { const P = pxPlan({ wc: { w1: { n1: 2 } } }); return [SEG(P, A1), SEG(P, A2), P.R.map(r => r.bars[0].u)]; });
  await eq('with two shifts both are ready on the first day', [[[14, 20]]], () => SEG(pxPlan({ wc: { w1: { sh: 2 } } }), A2));
  await eq('a trial changes nothing', [1, 1, [[[14, 16], [32, 36]]]], () => [mfoWc('w1').n1, mfoWc('w1').sh, SEG(pxPlan(), A2)]);
  await eq('a higher priority goes first', [[[[14, 16], [32, 36]]], [[[8, 14]]]], () => { const P = pxPlan({ ord: { [A2]: { pri: 1 } } }); return [SEG(P, A1), SEG(P, A2)]; });
  await eq('by date: the order that is due earlier goes first', [[[8, 14]]], () => SEG(pxPlan({ rule: 'due', ord: { [A2]: { due: D(12, 24) } } }), A2));
  await eq('hours done on the machine are not planned again', [[[8, 12]]], async () => { await MV(A1, '', 's1', 6, D(12, 23)); await STEP(A1, 'issue', D(12, 23), { L: [{ itemId: 'raw', q: 6 }] }); await pxMove(A1, { f: 's1', q: 0, rej: 2, why: 'x', d: D(12, 23) }); return SEG(pxPlan(), A1); });

  console.log('Several stages, waiting, moving, preparing, people');
  // Turning 2 h preparing + 6 × 0.5 h = 5 h; 3 h moving; 1 h waiting; Pressing 6 × 0.5 = 3 h
  await plant({ r: [{ n: 'Turning', wc: 'w1', set: 2, run: 0.5, move: 3 }, { n: 'Pressing', wc: 'w2', run: 0.5, queue: 1 }], b: { start: '2027-03-01' } });
  await eq('8 to 13, then 4 hours of moving and waiting, then from 8 on the next day', [[[8, 13]], [[32, 35]]], () => SEG(pxPlan(), A1));
  await eq('a stage never starts before the one before is ready', true, () => pxPlan().R.every(r => r.bars.every((b, i) => !i || b.a >= r.bars[i - 1].b - 1e-9)));
  await eq('an order with a later start waits for it: 68 days on', 68 * 24 + 8, () => SEG(pxPlan(), A2)[0][0][0]);
  await plant({ s: { lc: [{ id: 'c1', n: 'Welder', cnt: 1, hrs: 8, rate: 200 }] }, r: [{ n: 'Welding', wc: 'w1', run: 1, cat: 'c1', ppl: 1 }], b: {} });
  await eq('two machines but one welder: one after the other', [[[14, 16], [32, 36]]], () => SEG(pxPlan({ wc: { w1: { n1: 2 } } }), A2));
  await eq('no welder is in two places', 0, () => { const P = pxPlan({ wc: { w1: { n1: 2 } } }), L = P.R.flatMap(r => r.bars.flatMap(b => b.seg.map(s => [s[0], s[1], s[2][0]]))); let n = 0; L.forEach((a, i) => L.forEach((b, j) => { if (i < j && a[2] === b[2] && a[0] < b[1] - 1e-9 && b[0] < a[1] - 1e-9) n++; })); return n; });
  await eq('two welders and two machines: both at once', [[[8, 14]]], () => SEG(pxPlan({ wc: { w1: { n1: 2 } }, lc: { c1: { cnt: 2 } } }), A2));
  await eq('a stage that needs more people than there are is said so', ['ppl', true], () => { pxRoute('fg'); mfoOrd(A1).rt[0].ppl = 3; gvMemo.k = ''; const r = pxPlan().R.find(x => x.o.id === A1); mfoOrd(A1).rt[0].ppl = 1; gvMemo.k = ''; return [r.bad, r.never]; });

  console.log('As late as possible, late orders, confirming');
  await plant({ r: [{ n: 'Turning', wc: 'w1', run: 1 }], a: { due: '2026-12-30' }, b: { due: '2026-12-30' } });
  // 30 December is day 7: the first order takes 10–16 on that day, the second 8–10 and four hours of the 29th
  await eq('backwards from the date', [[[[178, 184]]], [[[156, 160], [176, 178]]]], () => { const P = pxPlan({ dir: 'b' }); return [SEG(P, A1), SEG(P, A2)]; });
  await eq('both are in time', 0, () => pxPlan({ dir: 'b' }).late);
  await eq('without enough time it starts today and says so', [1, true, [[[8, 10], [32, 36]]]], () => { const P = pxPlan({ dir: 'b', ord: { [A1]: { due: D(12, 23) }, [A2]: { due: D(12, 23) } } }), r = P.R.find(x => x.o.id === A2); return [+r.tight, r.late, SEG(P, A2)]; });
  await eq('a trial shows what gets later', [[0, 1], 1], () => { const D1 = pxDiff(pxPlan(), pxPlan({ ord: { [A1]: { due: D(12, 23), pri: 4 } } })); return [D1.late, D1.L.find(x => x.o.id === A1).d]; });
  await eq('confirming keeps the plan and changes the order', [true, 4, 1, 'pri'], async () => { const r = await pxKeep({ ord: { [A1]: { pri: 4 } } }, 'Test'); return [!!r, mfoOrd(A1).pri, pxS().pls.length, pxS().cal.rule]; });
  await eq('the order knows its planned hours', [14], () => [pxPl(A1).b[0][3]]);
  await eq('a trial with more machines cannot be confirmed as it is', 'string', async () => typeof await pxKeep({ wc: { w1: { n1: 2 } } }));
  await eq('somebody without the right cannot confirm', false, async () => { currentCompany.teamMembers = { u3: { permissions: { voucher: true } } }; as('u3', 'user'); const r = await pxKeep({}); as(); return !!r; });
  await eq('missing material with an order that arrives: it starts then', ['2026-12-28', D24(28)], async () => { state.purchaseOrders.push({ id: 'po1', no: 1, date: D(12, 20), partyLedgerId: 'l_sup', neededBy: D(12, 28), status: 'open', items: [{ itemId: 'raw', qty: 20000, rate: 1 }] }); state.stockAdjustments.push({ id: 'x', itemId: 'raw', date: D(12, 1), qty: -10000, rate: 1 }); rbDataVersion++; gvMemo.k = ''; const r = pxPlan().R.find(x => x.o.id === A2); return [r.mat, r.from]; });

  console.log('The pages');
  await eq('plan, stages, age and order open without an error', true, async () => { const u = gvUi(); goToTab('mfg'); for (const v of ['list', 'time', 'wc', 'cal']) { u.mf = 'plan'; u.f.mpv = v; gvDraw(); } u.f.mpv = 'list'; u.mf = 'wip'; gvDraw(); u.mf = 'ord'; u.mo = A1; gvDraw(); const h = document.body.textContent; return /Stages/.test(h) && /Turning/.test(h) && !/undefined|NaN/.test(document.querySelector('.gv-pg').textContent); });
  await eq('the trial form shows the effect at once', true, async () => { GV_DO.pxTry('pri~f'); gvFm.v.O[0] = { o: A2, pri: '1' }; const h = gvFm.o.side(gvFm.v); xpShut(); return /With the change/.test(h); });
  await eq('3 forms of an order offer the stages', [true, true, true], async () => { const r = []; for (const k of ['moIs', 'moLb', 'moMc']) { GV_DO[k](A1); r.push(!!gvFm && gvFm.F.some(f => f[0] === 'stg')); xpShut(); await new Promise(q => setTimeout(q, 80)); } return r; });
  await k.done();
})();
function D24(d) { return '2026-12-' + d; }
