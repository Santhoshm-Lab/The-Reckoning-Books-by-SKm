// The day of the tests. Most test files hold entries of 2026 and ask for "this month" or "this year", so they need a day that fits.
// run-tests.js loads this file before each test: Node and every page then start at 23 December 2026, 09:00 UTC, and the time runs on
// from there. Without it, every new month or year would stop a release although nothing is wrong with the app.
//   RB_TODAY=real node tools/run-tests.js          with the real date, to see what a new month or year does to the app
//   RB_TODAY=2027-04-01T09:00:00Z node tools/…     with another day
// A page that sets its own clock (page.clock) keeps it.
const day = process.env.RB_TODAY || '2026-12-23T09:00:00Z';
if (day !== 'real' && !globalThis.__rbClock) {
  const by = Date.parse(day) - Date.now(); if (isNaN(by)) throw new Error('RB_TODAY is not a date: ' + day);
  const shift = by => { const D = Date; if (D.__rb) return; const now = () => D.now() + by;
    const N = function (...a) { return new.target ? Reflect.construct(D, a.length ? a : [now()], new.target === N ? D : new.target) : new D(now()).toString(); };
    N.prototype = D.prototype; N.now = now; N.parse = D.parse; N.UTC = D.UTC; N.__rb = true; Object.defineProperty(N, 'name', { value: 'Date' }); Object.defineProperty(N, 'length', { value: 7 }); D.prototype.constructor = N; globalThis.Date = N; };
  globalThis.__rbClock = by; shift(by);
  try { const pw = require('playwright'), src = `(${shift})(${by})`;
    for (const k of ['chromium', 'firefox', 'webkit']) { const T = pw[k], go = T.launch.bind(T); T.launch = async o => { const b = await go(o), ctx = b.newContext.bind(b), pg = b.newPage.bind(b); b.newContext = async x => { const c = await ctx(x); await c.addInitScript(src); return c; }; b.newPage = async x => { const p = await pg(x); await p.addInitScript(src); return p; }; return b; }; }
  } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
}
