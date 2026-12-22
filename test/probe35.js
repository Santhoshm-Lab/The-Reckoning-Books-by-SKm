const { open } = require('./harness');
(async () => {
  const f = process.argv[2];
  const { browser, page, errors } = await open(f, { query:'?apiKey=x&oobCode=abc&mode=signIn', initScript: () => {
    window.__emailLink = true;
    try{ localStorage.setItem('reckoningBooksBySKm:pendingSignupDraft', JSON.stringify({ name:'Asha R', username:'asha', mobile:'9876500001', email:'asha@example.com', sentAt: Date.now() })); }catch(e){}
  }});
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => ({ screen, authMode, pv: !!pendingVerifyUser, step: document.querySelector('.step-label')?.textContent, pw: !!document.getElementById('authPassword'), err: verifyLinkError }));
  console.log(JSON.stringify(r), errors);
  await page.screenshot({ path:(process.env.RB_OUT || '/home/claude/rb') + '/probe35.png' });
  await browser.close();
})();
