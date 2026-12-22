const { open } = require('./harness');
(async () => {
  const { browser, page, errors } = await open('/home/claude/rb/index.html');
  console.log(await page.evaluate(() => screen));
  await page.evaluate(async () => {
    __fsStore['users'] = { u1: { id:'u1', name:'Ravi Kumar', username:'ravi', email:'ravi@example.com', role:'user', plan:'free' } };
    __fsStore['settings'] = { subscription: { enabled:true, payLinks:{ monthly:'https://rzp.io/rzp/month1', yearly:'https://rzp.io/rzp/year1' } } };
    currentUser = { id:'u1', name:'Ravi Kumar', username:'ravi', email:'ravi@example.com', role:'user', plan:'free', isAdmin:false };
    await loadSubscriptionSettings(); screen = 'gateway'; renderGateway(); openSubscribe('GST');
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: (process.env.RB_OUT || '/home/claude/rb') + '/probe.png' });
  console.log(errors);
  await browser.close();
})();
