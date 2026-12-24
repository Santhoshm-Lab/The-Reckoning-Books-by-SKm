// h47 — RB Admin "Money": every subscription amount and financial figure, plus editing the Pro plans; greets the Administrator.
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h46.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out47';
fs.mkdirSync(OUT, { recursive: true });
const HAS_OLD = require('./harness').hasBefore(BEFORE, AFTER);
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
const TODAY = '2026-12-04';
function seed(){
  const day = (d) => new Date(Date.parse(TODAY+'T10:00:00Z') + d*86400000).toISOString(), ymd = d => day(d).slice(0,10);
  const sub = (plan, exp, extra) => ({ role:'support', plan:'paid', planExpiry: exp, subscription:{ source:'razorpay', status:'active', plan, ...(extra||{}) } });
  return {
    users: { ad:{id:'ad',name:'Santhosh Kumar',username:'admin',email:'admin@reckoningbooks.local',role:'admin',plan:'lifetime'},
      a:{id:'a',name:'Meena Iyer',username:'meena',...sub('monthly', ymd(20))}, b:{id:'b',name:'Arun Prakash',username:'arun',...sub('monthly', ymd(3))},
      c:{id:'c',name:'Fathima Rahman',username:'fathima',...sub('yearly', ymd(200))}, d:{id:'d',name:'Kiran Rao',username:'kiran',...sub('monthly', ymd(-1))},
      e:{id:'e',name:'Old Pro',username:'old',role:'user',plan:'free',subscription:{ source:'razorpay', status:'expired', plan:'monthly', expiredAt: new Date(Date.now() - 10*86400000).toISOString() }}, // the app counts “last 30 days” from the real clock, not from TODAY
      f:{id:'f',name:'Gift Lifetime',username:'gift',role:'support',plan:'lifetime'},
      u1:{id:'u1',name:'Ravi Kumar',username:'ravi',role:'user',plan:'free'} },
    usernames:{ admin:{email:'admin@reckoningbooks.local'} },
    supportTickets:{
      p1:{id:'p1',type:'subscription_payment',userId:'a',userName:'Meena Iyer',paymentId:'pay_M1',status:'resolved',approved:true,approvedAt:day(-2),amountReceived:299,planApplied:'monthly',validUntil:ymd(20)},
      p2:{id:'p2',type:'subscription_payment',userId:'c',userName:'Fathima Rahman',paymentId:'pay_F1',status:'resolved',approvedAt:day(-3),approved:true,amountReceived:1999,planApplied:'yearly',validUntil:ymd(200)},
      p3:{id:'p3',type:'subscription_payment',userId:'b',userName:'Arun Prakash',paymentId:'pay_A1',status:'resolved',approved:true,approvedAt:'2026-11-07T10:00:00Z',amountReceived:299,planApplied:'monthly',validUntil:ymd(3)},
      p4:{id:'p4',type:'subscription_payment',userId:'d',userName:'Kiran Rao',paymentId:'pay_K1',status:'resolved',approved:true,approvedAt:'2026-09-05T10:00:00Z',amountReceived:299,planApplied:'monthly'},
      p5:{id:'p5',type:'subscription_payment',userId:'e',userName:'Old Pro',paymentId:'pay_O1',status:'resolved',approved:true,approvedAt:'2026-03-10T10:00:00Z',amountReceived:299,planApplied:'monthly'},
      r1:{id:'r1',type:'subscription_payment',userId:'u1',userName:'Ravi Kumar',paymentId:'pay_BAD',status:'closed',rejected:true,rejectedAt:day(-1)},
      w1:{id:'w1',type:'subscription_payment',userId:'u1',userName:'Ravi Kumar',paymentId:'pay_NEW',status:'open',createdAt:day(0)} },
    settings:{ subscription:{ enabled:true, mode:'manual', plans:{ monthly:{ amount:299, days:30 }, yearly:{ amount:1999, days:365 } }, supportSeats:5, graceDays:1, payLinks:{ monthly:'https://rzp.io/rzp/m', yearly:'https://rzp.io/rzp/y' } } },
  };
}
async function boot(file){
  const h = await open(file, { viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true, deviceScaleFactor:2 }, query:'?app=admin', initScript:(t)=>{ window.__liveMock = true; window.__subToday = t; }, initArg: TODAY });
  await h.page.evaluate((s)=>{ Object.assign(__fsStore, JSON.parse(s));
    const auth = firebase.auth(); auth.signInWithEmailAndPassword = async (email)=>{ const u = { uid:'ad', email, async reauthenticateWithCredential(){} }; auth.currentUser = u; return { user:u }; }; }, JSON.stringify(seed()));
  await h.page.fill('#authUsername','admin'); await h.page.fill('#authPassword','x'); await h.page.click('#authSubmitBtn'); await h.page.waitForTimeout(1400); await h.page.evaluate(() => { if(document.getElementById('rbaLock') && typeof RBL_ACT!=='undefined') RBL_ACT.skip(); }); await h.page.waitForTimeout(150);
  return h;
}
const wait = (p, ms) => p.waitForTimeout(ms || 400);
const txt = (page, sel) => page.evaluate((s)=>(document.querySelector(s)||{}).textContent||'', sel);
const shot = async (page, n) => { await page.evaluate(()=>{ toastStack.splice(0); renderToastHost(); }); await wait(page, 250); await page.screenshot({ path:`${OUT}/${n}.png` }); };

(async()=>{
  { const { browser, page } = await boot(BEFORE);
    ok(/Santhosh/.test(await txt(page, '.ra-hero')) && !(await txt(page, '.ra-nav')).includes('Money'), 'before: greeted the owner by name; no money screen');
    await page.click('.ra-nav button:nth-child(2)'); await shot(page, 'before_payments'); await browser.close(); }
  const { browser, page, errors } = await boot(AFTER);
  // ---------- greeting ----------
  const hero = await txt(page, '.ra-hero');
  ok(/Good (morning|afternoon|evening), Administrator/.test(hero) && !/Santhosh/.test(hero), 'home: “Good …, Administrator” (the owner’s name is not shown)');
  ok(/₹2,298/.test(await txt(page, '.ra-tiles')) && /₹765/.test(await txt(page, '.ra-tiles')), 'home: received this month ₹2,298 and MRR ₹765 at a glance');
  await page.click('.ra-nav button:nth-child(5)');
  ok(/Administrator/.test(await txt(page, '.ra-profile b')) && !/Santhosh/.test(await txt(page, '.ra-profile')), 'More: profile says Administrator');
  // ---------- Money ----------
  await page.click('.ra-nav button:nth-child(2)'); await wait(page);
  ok(await page.evaluate(()=>rbaPayView==='waiting') && /pay_NEW/.test(await txt(page, '.ra-main')), 'Money opens on Requests while a payment is waiting');
  await page.click('[data-rba="payView"][data-v="overview"]'); await wait(page);
  const m = await txt(page, '.ra-main');
  ok(/Received in December/.test(m) && /₹2,298/.test(m), 'this month: ₹299 + ₹1,999 = ₹2,298');
  ok(/vs November \(₹299\)/.test(m) && /▲ 669%/.test(m), 'compared with last month (₹299, ▲669%)');
  ok(await page.$$eval('.ra-bars rect', r=>r.length)===6, 'six-month bar chart');
  ok(/₹765/.test(m) && /Monthly recurring/.test(m), 'MRR = 2 monthly × ₹299 + 1 yearly × ₹1,999 ÷ 12 = ₹765 (the account in grace is not counted)');
  ok(/₹9,180/.test(m), 'yearly run-rate ₹9,180');
  ok(/₹2,896/.test(m) && /FY 2026–27/.test(m), 'this financial year from 1 April (the March payment is last year): ₹2,896');
  ok(/₹3,195/.test(m) && /5 payments/.test(m), 'all time ₹3,195 from 5 payments');
  ok(/3ActivePro/.test(m.replace(/\s+/g,'')) && /2Monthly/.test(m.replace(/\s+/g,'')) && /1Yearly/.test(m.replace(/\s+/g,'')), 'subscribers: 3 active (2 monthly, 1 yearly)');
  ok(/Renewals due in 30 days\s*2 · ₹598/.test(m), 'renewals due in 30 days: 2, ₹598');
  ok(/In grace period\s*1/.test(m) && /Pro ended \(last 30 days\)\s*1/.test(m) && /Paid \/ lifetime given by you\s*1/.test(m), 'grace 1 · ended 1 · given by you 1');
  ok(/Arun Prakash/.test(m) && /grace · 1 d over/.test(m), 'renewals list (soonest first, grace flagged)');
  await shot(page, 'after_1_money_overview');
  // history
  await page.click('[data-rba="payView"][data-v="history"]'); await wait(page);
  ok(/2 approved · 1 rejected/.test(await txt(page, '.ra-total')) && /₹2,298/.test(await txt(page, '.ra-total')), 'history, this month: 2 approved, 1 rejected, ₹2,298');
  await page.click('[data-rba="payRange"][data-v="all"]'); await wait(page);
  ok(/₹3,195/.test(await txt(page, '.ra-total')), 'history, all: ₹3,195');
  await page.fill('#rbaPayQ', 'kiran'); await wait(page, 200);
  ok((await page.$$('.ra-main .ra-card .ra-row')).length===1 && await page.inputValue('#rbaPayQ')==='kiran', 'search by name');
  await page.fill('#rbaPayQ', ''); await wait(page, 200);
  await shot(page, 'after_2_history');
  // plans
  await page.click('[data-rba="payView"][data-v="plans"]'); await wait(page);
  ok(await page.inputValue('#rbaSubMoAmt')==='299' && await page.inputValue('#rbaSubYrLink')==='https://rzp.io/rzp/y', 'plans show the current prices and links');
  await shot(page, 'after_3_plans');
  await page.fill('#rbaSubMoLink', 'rzp.io/no-https'); await page.click('[data-rba="savePlans"]'); await wait(page, 500);
  ok(/must start with https/.test(await txt(page, '#toastHost')) && await page.evaluate(()=>__fsStore.settings.subscription.payLinks.monthly==='https://rzp.io/rzp/m'), 'a bad link is refused (same check as the desktop)');
  await page.fill('#rbaSubMoLink', 'https://rzp.io/rzp/m'); await page.fill('#rbaSubMoAmt', '349'); await page.fill('#rbaSubGrace', '3');
  await page.click('[data-rba="savePlans"]'); await wait(page, 700);
  const saved = await page.evaluate(()=>__fsStore.settings.subscription);
  ok(saved.plans.monthly.amount===349 && saved.graceDays===3 && saved.plans.yearly.amount===1999 && saved.mode==='manual', 'Save plans: Monthly ₹349, 3 grace days saved; the rest kept');
  ok(await page.evaluate(()=>Object.values(__fsStore.auditLog||{}).some(a=>a.action==='Subscription plans updated' && /monthly ₹349/.test(a.detail))), 'Audit Log entry, same as the desktop');
  ok(await page.evaluate(()=>subSettings.plans.monthly.amount===349) && await page.inputValue('#rbaSubMoAmt')==='349', 'the whole app uses the new price at once');
  await page.click('#rbaSubEnabled'); await page.click('[data-rba="savePlans"]'); await wait(page, 600);
  ok(await page.evaluate(()=>__fsStore.settings.subscription.enabled===false) && /nobody can buy Pro/.test(await txt(page, '.ra-main')), 'switching off “Taking Pro subscriptions” works');
  // requests still work from Money
  await page.click('[data-rba="payView"][data-v="waiting"]'); await wait(page);
  await page.fill('#rbaRecv_w1', '349'); await wait(page, 100);
  ok(/= Pro Monthly, 30 days/.test(await txt(page, '#rbaHint_w1')), 'requests: ₹349 now means Monthly');
  ok(errors.length===0, 'no script errors: ' + errors.join(' | '));
  await page.evaluate(()=>{ document.documentElement.setAttribute('data-theme','dark'); rbaPayView='overview'; rbaRepaint(); }); await shot(page, 'after_4_money_dark');
  await page.click('.ra-nav button:nth-child(1)'); await shot(page, 'after_5_home');
  await browser.close();
  // ---------- desktop Billing tab still saves through the same function ----------
  { const { browser, page, errors } = await open(AFTER, { initScript:(t)=>{ window.__subToday = t; }, initArg: TODAY });
    await page.evaluate(async (s)=>{ Object.assign(__fsStore, JSON.parse(s)); currentUser = { ...__fsStore.users.ad, isAdmin:true }; screen='gateway'; renderGateway(); await loadSubscriptionSettings(); await uxOpenAdmin('billing'); }, JSON.stringify(seed()));
    await page.waitForTimeout(800);
    await page.fill('#subYearlyAmt', '2499'); await page.click('#subSaveBtn'); await page.waitForTimeout(600);
    ok(await page.evaluate(()=>__fsStore.settings.subscription.plans.yearly.amount===2499), 'desktop Billing: Save still works (shared function)');
    ok(errors.length===0, 'desktop: no script errors ' + errors.join(' | ')); await browser.close(); }
  console.log(`h47 RB Admin money: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
