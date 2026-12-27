// h144: what the start does. The libraries for Excel, reading pictures and slides are not needed by the front page and wait until the
// company list or a company is open; they are still there when they are needed. The front page is prepared in short steps.
const path = require('path'), fs = require('fs'); const { open, sourceOf } = require('./harness');
const FILE = process.env.RB_FILE || process.argv[2] || path.join(__dirname, '..', 'index.html');
let pass = 0, fail = 0; const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
(async () => {
  const html = fs.readFileSync(FILE, 'utf8'), src = sourceOf(FILE), LIB = /xlsx\.full\.min\.js|tesseract\.min\.js|pptxgen\.bundle\.js/;
  ok(![...html.matchAll(/<script[^>]*src="([^"]+)"/g)].some(m => LIB.test(m[1])), 'the page itself names none of the three libraries');
  ok(/sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR\/D3A991F/.test(src) && /sha384-qb0Xhi7LLYpvW1HCK6oMrmDLSY9sy7vwm6ZlV6KjtrlL9yg30\+YN4neTwnmX\+Kp8/.test(src), 'the two seals that prove the files are unchanged are kept');
  const { browser, page, errors } = await open(FILE, { noLibs:true }); const asked = []; page.on('request', r => { const m = r.url().match(LIB); if (m) asked.push(m[0]); });
  const names = () => page.evaluate(() => [...document.querySelectorAll('script[src]')].map(s => s.src.split('/').pop()).filter(n => /xlsx\.full|tesseract|pptxgen/.test(n)));
  await page.waitForTimeout(1500); ok((await names()).length === 0, 'the front page loads none of them', await names());
  ok(await page.evaluate(() => { const n = document.querySelector('#landingNav'), G = document.querySelector('#lnGlobe .ln-cv'); return !!n && !!G && G.width > 0; }), 'the front page, its bar and its globe are there');
  ok(await page.evaluate(() => { window.scrollTo(0, 400); return new Promise(r => setTimeout(() => r(document.querySelector('#landingNav').classList.contains('scrolled')), 250)); }), 'the bar still changes when the page is scrolled');
  await page.evaluate(async () => { __fsStore.users = { u1:{ id:'u1', name:'Priya', username:'priya', role:'user' } }; __fsStore.companies = { c1:{ id:'c1', name:'Alpha', ownerId:'u1', country:'India', fyStart:'2026-04-01' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false }; await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(companies[0]))); });
  await page.waitForFunction(() => document.querySelectorAll('script[src*="xlsx.full"],script[src*="tesseract"],script[src*="pptxgen"]').length === 3, null, { timeout:15000 }).catch(() => {});
  let n = await names(); ok(n.length === 3 && /xlsx/.test(n[0]), 'they come by themselves once a company is open, Excel first', n);
  await page.evaluate(() => { render(); render(); }); await page.waitForTimeout(300); n = await names(); ok(n.length === 3, 'only once each', n);
  ok(await page.evaluate(() => rbLibs(true).then(() => true)), 'who needs one at once can wait for it');
  ok(!errors.length, 'no page errors', errors); await browser.close();
  console.log(`h144 start: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('  FAIL', e.message.slice(0, 600)); console.log(`h144 start: ${pass} passed, ${fail + 1} failed`); process.exit(1); });
