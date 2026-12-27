// One way of writing dates and money per country (RB-15). Every sample company is walked: no 2026-09-30, no 2026-09, no "Sept",
// no minus after the currency and no plain hyphen before it, and the day and month in the country's own order.
//   node test/verify_h143_money_dates.js [index.html]
const path = require('path'), { demos } = require('./demos'), { sourceOf } = require('./harness'), { check } = require('../tools/date-check');
const FILE = path.resolve(process.argv[2] || path.join(__dirname, '../index.html'));
let pass = 0, fail = 0; const ok = (c, m, x) => { c ? pass++ : fail++; console.log(`${c ? 'ok   ' : 'FAIL '} ${m}${c || !x ? '' : ' — ' + x}`); };
const walk = async (cos, reports) => {
  const r = await demos(FILE, { viewport:{ width:1440, height:900 } });
  const M = await r.page.evaluate(async ([cos, reports]) => {
    const CUR = '(?:[₹$£€₽₦]|\\b(?:AED|KSh|GH₵|SAR|P(?= ?[-−]?\\d)))', MON = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*', out = {};
    const P = { 'year-month-day':/(?<![\w./-])(?:19|20)\d\d-\d\d-\d\d(?![\w-])/, 'year-month':/(?<![\w./-])20\d\d-(?:0[1-9]|1[0-2])(?![\d\w-])/, 'minus after the currency':new RegExp(CUR + ' ?[-−–]\\s?\\d'), 'hyphen before the currency':new RegExp('(?<![\\w)\\d])-' + CUR + '\\s?\\d'), 'Sept':/\bSept\b/ };
    const usO = new RegExp('\\b\\d{1,2} ' + MON + ',? 20\\d\\d\\b'), gbO = new RegExp('\\b' + MON + ' \\d{1,2}, 20\\d\\d\\b');
    for (const c of cos) {
      await demo(c); const Q = { ...P, 'order of day and month': rbIsUs() ? usO : gbO }, name = c.slice(3); let shown = 0;
      const scan = w => { const t = document.createTreeWalker(document.getElementById('app') || document.body, 4); while (t.nextNode()) { const n = t.currentNode, e = n.parentElement; if (!/\d|Sept/.test(n.data) || e.closest('script,style,textarea,pre,code') || !e.offsetParent) continue; shown++; const s = n.data.replace(/ASU 20\d\d-\d\d/g, '').replace(/\s+/g, ' '); for (const k in Q) { const g = Q[k].exec(s); if (g) (out[k] = out[k] || new Set()).add(`${name}/${w}: ${s.slice(Math.max(0, g.index - 25), g.index + 25).trim()}`); } } };
      for (const v of ['dashboard', ...SIDEBAR_MODULE_ORDER].filter((x, i, a) => a.indexOf(x) === i && !isModuleHidden(x))) {
        goToTab(v); await wait(15); scan(v); if (!/^(dashboard|ai|payroll|cos|intax|ustax|uscorp|gbtax|gbcorp|aftax|afcorp|vat|cfo)$/.test(v)) continue;
        const T = () => [...document.querySelectorAll('#mainContent :is([role=tab],.mx-tab,.rb-tabs button)')].filter(e => !e.disabled), m = Math.min(T().length, 12); for (let i = 1; i < m; i++) { const t = T()[i]; if (t) { t.click(); await wait(8); scan(v); } }
      }
      if (reports) for (const d of [...(goToTab('reports'), await wait(60), document.querySelectorAll('[data-open-report]'))].map(e => e.dataset.openReport).filter((x, i, a) => a.indexOf(x) === i && x !== 'securityCentre')) { goToTab('reports'); reportsSelected = d; render(); await wait(8); scan('report ' + d); }
      reportsSelected = null; out.seen = (out.seen || 0) + shown;
    }
    return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v instanceof Set ? [...v] : v]));
  }, [cos, reports]);
  const errors = r.errors.slice(); if (cos.includes('co_usdemo')) M.unit = await r.page.evaluate(async () => { const f = () => [rbDate('2026-09-05'), rbMon('2026-09'), rbMon('2026-09', 'long'), rbWhen('2026-09-05', { weekday:'short', day:1, month:'short', year:1 }), rbWhen(new Date(2026, 8, 5, 14, 7), { time:1 }), rbMon('all'), rbWhen('nothing'), aiDateLabel('2026-09-05'), abFmtD('2026-09-05')].join(' | '); await demo('co_skdemo'); const a = f(), ma = rbMoney(-1234.5); await demo('co_usdemo'); const b = f(); return { a, b, ma, u:usMoney(-1234.5), g:giM(-5), k:afMoney(-70356.95).replace(/^−\S+/, '−X') }; }).catch(e => ({ a:e.message }));
  await r.browser.close(); return { M, errors };
};
(async () => {
  const R = await Promise.all([walk(['co_skdemo', 'co_usdemo'], true), walk(['co_ukdemo', 'co_iedemo', 'co_iestdemo', 'co_ukstdemo'], false), walk(['co_demo', 'co_kedemo', 'co_rudemo'], false), walk(['co_ngdemo', 'co_sademo', 'co_bwdemo', 'co_ghdemo'], false)]);
  ok(R.reduce((s, r) => s + (r.M.seen || 0), 0) > 9000, `the screens of 13 sample companies were read (${R.reduce((s, r) => s + (r.M.seen || 0), 0)} texts with a number)`);
  for (const k of ['year-month-day', 'year-month', 'minus after the currency', 'hyphen before the currency', 'Sept', 'order of day and month']) { const L = R.flatMap(r => r.M[k] || []); ok(!L.length, `${k}: on no screen`, `${L.length} places, such as ${L.slice(0, 4).join(' ¦ ')}`); }
  const u = R[0].M.unit || {}; ok(u.a === '5 Sep 2026 | Sep 2026 | September 2026 | Sat, 5 Sep 2026 | 5 Sep 2026, 02:07 pm | all |  | 5 Sep 2026 | 5 Sep 2026', 'India: 5 Sep 2026, everywhere the same way', u.a);
  ok(u.b === 'Sep 5, 2026 | Sep 2026 | September 2026 | Sat, Sep 5, 2026 | Sep 5, 2026, 02:07 pm | all |  | Sep 5, 2026 | Sep 5, 2026', 'United States, straight after an Indian company: Sep 5, 2026', u.b);
  ok(u.ma === '−₹1,234.50' && u.u === '−$1,234.50' && /^−\S+5\.00$/.test(u.g) && /^−X 70,356\.95$/.test(u.k), 'the minus stands before the currency', JSON.stringify(u));
  let L = ['tools/date-check.js did not run']; try { L = check(sourceOf(FILE)); } catch (e) { L = [e.message]; } ok(!L.length, 'the build check finds no date or amount written by hand', `${L.length}: ${L.slice(0, 3).join(' ¦ ').slice(0, 400)}`);
  ok(!R.some(r => r.errors.length), 'no errors on the page', R.flatMap(r => r.errors).slice(0, 2).join(' ¦ '));
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL ', e.message.slice(0, 400)); process.exit(1); });
