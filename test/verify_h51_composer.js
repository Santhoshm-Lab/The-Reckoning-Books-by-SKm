// h51 — RB Admin chat box laid out like WhatsApp: tools on the left inside a wide message pill, one round button (🎤 / ➤), recording floats above.
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h50.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out51';
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const SEED = JSON.stringify({
  users: { ad:{ id:'ad', name:'Santhosh Kumar', username:'admin', email:'admin@reckoningbooks.local', role:'admin', plan:'lifetime', diLastSeen:{} }, sup:{ id:'sup', name:'Meena Support', username:'meena', role:'support', groupName:"Meena's team", diLastSeen:{} } },
  usernames: { admin:{ email:'admin@reckoningbooks.local' } },
  interchangeThreads: { admin_sup:{ id:'admin_sup', type:'admin', groupOwnerId:'sup', supportName:'Meena Support', lastSenderId:'sup', lastMessageText:'check', updatedAt:new Date().toISOString() } },
  interchangeMessages: { m1:{ threadId:'admin_sup', threadType:'admin', groupOwnerId:'sup', senderId:'sup', senderName:'Meena Support', senderRole:'support', text:'check', attachments:[], topic:'general', createdAt:new Date(Date.now()-60000).toISOString() } },
});
function init(seed){ window.__liveMock = true; window.__fsStore = JSON.parse(seed);
  try{ navigator.mediaDevices.getUserMedia = async () => ({ getTracks: () => [{ stop(){} }] }); }catch(e){}
  window.MediaRecorder = class { constructor(){ this.mimeType='audio/webm'; this.state='inactive'; } static isTypeSupported(){ return true; } start(){ this.state='recording'; } stop(){ this.state='inactive'; this.ondataavailable && this.ondataavailable({ data:new Blob([new Uint8Array(3000)], { type:'audio/webm' }) }); setTimeout(()=>this.onstop && this.onstop(), 10); } }; }
async function chat(file){
  const h = await open(file, { viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true, deviceScaleFactor:2 }, query:'?app=admin', secure:true, initScript:init, initArg:SEED });
  const { page } = h;
  await page.evaluate(() => { const a = firebase.auth(); a.signInWithEmailAndPassword = async (email) => { const u = { uid:'ad', email }; a.currentUser = u; return { user:u }; }; });
  await page.fill('#authUsername','admin'); await page.fill('#authPassword','x'); await page.click('#authSubmitBtn'); await page.waitForTimeout(1200);
  await page.evaluate(() => { if(document.getElementById('rbaLock')) RBL_ACT.skip(); }); await page.waitForTimeout(800);
  await page.click('.ra-nav button:nth-child(3)'); await page.click('[data-rba="chat"][data-v="sup"]'); await page.waitForTimeout(800);
  return h;
}
const box = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if(!e) return null; const r = e.getBoundingClientRect(); return { x:r.x, y:r.y, w:r.width, h:r.height, vis: getComputedStyle(e).display!=='none' }; }, sel);
(async () => {
  { const { browser, page } = await chat(BEFORE); await page.screenshot({ path:`${OUT}/before_composer.png`, clip:{ x:0, y:735, width:412, height:180 } }); await browser.close(); }
  const { browser, page, errors } = await chat(AFTER);
  const pill = await box(page, '.ra-wa-pill'), ta = await box(page, '#rbaChatInput'), mic = await box(page, '.ra-wa .ra-mic'), send = await box(page, '.ra-wa .ra-send');
  const tools = await page.evaluate(() => [...document.querySelectorAll('.ra-wa-tools .ra-wa-ic')].map(e => { const r = e.getBoundingClientRect(); return { x:r.x, vis:getComputedStyle(e).display!=='none' }; }));
  ok(tools.length === 3 && tools.every(t => t.vis && t.x < ta.x), '⚡ 📎 📷 sit at the left, inside the message box');
  ok(ta.w >= 180, `typing space is wide (${Math.round(ta.w)} px)`);
  ok(await page.evaluate(() => { const t = document.getElementById('rbaChatInput'); return t.scrollHeight <= t.clientHeight + 2; }), '“Message” fits on one line (no wrapping)');
  ok(mic.vis && !send.vis && mic.x > pill.x + pill.w, 'empty box: round 🎤 on the right');
  await page.screenshot({ path:`${OUT}/after_1_empty.png`, clip:{ x:0, y:735, width:412, height:180 } });
  await page.fill('#rbaChatInput', 'Hello Meena, your 3 seats are added. Please check and tell me if anything else is needed today.');
  const s2 = await box(page, '.ra-wa .ra-send'), m2 = await box(page, '.ra-wa .ra-mic'), tools2 = await page.evaluate(() => [...document.querySelectorAll('.ra-wa-tools .ra-wa-ic')].filter(e => getComputedStyle(e).display!=='none').length), ta2 = await box(page, '#rbaChatInput');
  ok(s2.vis && !m2.vis, 'typing: the button turns into ➤ send');
  ok(tools2 === 2, 'typing: 📷 steps aside (⚡ and 📎 stay), so the text gets more room');
  ok(ta2.h > ta.h + 10, 'the box grows for longer messages');
  await page.screenshot({ path:`${OUT}/after_2_typing.png`, clip:{ x:0, y:695, width:412, height:220 } });
  await page.click('.ra-wa .ra-send'); await page.waitForTimeout(700);
  ok(await page.evaluate(() => Object.values(__fsStore.interchangeMessages).some(m => /3 seats are added/.test(m.text))) && !await page.evaluate(() => document.querySelector('.ra-wa').classList.contains('has-text')), 'sent; box back to 🎤');
  await page.click('.ra-wa .ra-mic'); await page.waitForTimeout(1200);
  const fl = await box(page, '.ra-recfloat .rb-rec'), wa = await box(page, '.ra-wa');
  ok(fl && fl.y + fl.h <= wa.y + 2 && await page.evaluate(() => document.querySelector('.ra-wa').classList.contains('is-rec')), 'recording floats above the box; mic turns red');
  await page.screenshot({ path:`${OUT}/after_3_recording.png`, clip:{ x:0, y:640, width:412, height:275 } });
  await page.click('.ra-wa .ra-mic'); await page.waitForTimeout(800);
  ok(await page.evaluate(() => Object.values(__fsStore.interchangeMessages).some(m => (m.attachments||[]).some(a => a.voice))) && !await page.$('.ra-recfloat'), 'tap 🎤 again (or Send) to send the voice message');
  ok(errors.length === 0, 'no errors ' + errors.join(' | '));
  await browser.close();
  console.log(`h51 composer: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
