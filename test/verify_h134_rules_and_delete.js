// h134 — a new group member gets an invitation first (and the app works with older database rules too); deleting a company
// also deletes its attachments and closed years; the first page needs only the first part of the code.
const { open, sourceOf } = require('./harness'), path = require('path'), fs = require('fs');
const FILE = process.env.RB_FILE || process.argv[2] || path.join(__dirname, '..', 'index.html');
let pass = 0, fail = 0; const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } };
(async () => {
  const { browser, page, errors } = await open(FILE, { secure:true, rbz:true });
  // ---- a new member of a group
  const make = old => page.evaluate(async old => {
    const log = window.__log = []; __fsStore.users = { sup:{ id:'sup', name:'Ravi', username:'ravi', role:'support' } }; __fsStore.groupInvites = {}; currentUser = { ...__fsStore.users.sup, isAdmin:true };
    const P = firebase.firestore.DocumentReference.prototype, set = P.set, init = firebase.initializeApp;
    P.set = function(d){ log.push(this.path); if(old && /^groupInvites\//.test(this.path)) return Promise.reject(Object.assign(new Error('Missing or insufficient permissions.'), { code:'permission-denied' }));
      if(/^groupInvites\//.test(this.path)) log.invite = { ...d }; if(/^users\/n1$/.test(this.path)) log.waiting = !!(__fsStore.groupInvites || {}).n1; return set.apply(this, arguments); };
    firebase.initializeApp = (c, n) => ({ auth:() => ({ createUserWithEmailAndPassword: async e => ({ user:{ uid:'n1', email:e } }), signOut: async () => {} }), firestore:() => db, delete: async () => {}, appCheck:() => ({ activate(){} }) });
    try{ const p = await groupCreateUserAccount({ name:'Mala', username:'Mala', mobile:'9', email:'mala@example.com', password:'x' }); await new Promise(r => setTimeout(r, 50));
      return { id:p.id, group:__fsStore.users.n1 && __fsStore.users.n1.groupOwnerId, name:(__fsStore.usernames || {}).mala, order:log.filter(x => /n1|mala/.test(x)), invite:log.invite && log.invite.groupOwnerId, at:!!(log.invite && log.invite.at), waiting:log.waiting, left:Object.keys(__fsStore.groupInvites || {}).length }; }
    finally{ P.set = set; firebase.initializeApp = init; }
  }, old);
  let r = await make(false);
  ok(r.order.join() === 'groupInvites/n1,users/n1,usernames/mala' && r.invite === 'sup' && r.at && r.waiting && r.group === 'sup' && r.left === 0, 'the invitation comes first, is there when the account joins, and is removed afterwards', r);
  r = await make(true); ok(r.id === 'n1' && r.group === 'sup' && r.name && r.left === 0, 'with older rules, which refuse the invitation, the account is made all the same', r);
  // ---- names in messages
  r = await page.evaluate(() => [{ role:'admin', name:'X' }, { role:'user', name:'Asha' }, { role:'user', name:'The Administrator', username:'asha' }, { role:'support', name:'ADMINISTRATOR', username:'administrator1' }].map(diSenderName));
  ok(r.join() === 'Administrator,Asha,asha,User', 'only the Administrator is called that in messages', r);
  // ---- deleting a company
  const del = how => page.evaluate(async how => {
    __fsStore.companies = { c1:{ id:'c1', name:'A', ownerId:'o1' }, c2:{ id:'c2', name:'B', ownerId:'o1' } };
    for(const c of ['c1', 'c2']) for(const [s, n] of [['attachments', 90], ['archives', 2], ['rbchunks', 3]]) for(let i = 0; i < n; i++) await db.collection('companies').doc(c).collection(s).doc(s[0] + i).set({ n:i, voucherId:'v' });
    const n = async c => { const o = []; for(const s of ['attachments', 'archives', 'rbchunks']) o.push((await db.collection('companies').doc(c).collection(s).get()).docs.length); return o.join(); };
    const before = await n('c1'), of = window.fetch, urls = [], Q = firebase.firestore.Query.prototype, P = firebase.firestore.DocumentReference.prototype, au = firebase.auth, asked = [];
    firebase.auth = Object.assign(() => ({ currentUser:{ uid:'o1', getIdToken: async () => 'tok' } }), au);
    window.fetch = async (u, o) => { if(!/runQuery/.test(u)) return of(u, o); urls.push([u, o.headers.Authorization, JSON.parse(o.body).structuredQuery]); if(how !== 'names') throw new TypeError('Failed to fetch');
      const s = JSON.parse(o.body).structuredQuery.from[0].collectionId, L = s === 'attachments' ? 90 : 2; return { ok:true, json: async () => [...Array(L).keys()].map(i => ({ document:{ name:'projects/p/databases/(default)/documents/companies/c1/' + s + '/' + s[0] + i } })).concat([{ readTime:'x' }]) }; };
    const pd = P.delete; let err = '';
    try{ await db.collection('companies').doc('c1').delete(); }catch(e){ err = e.message; } finally{ window.fetch = of; firebase.auth = au; }
    return { before, after:await n('c1'), other:await n('c2'), gone:!__fsStore.companies.c1, url:urls[0], n:urls.length, err };
  }, how);
  for (const how of ['names', 'whole']) { r = await del(how); ok(r.before === '90,2,3' && r.after === '0,0,0' && r.other === '90,2,3' && r.gone && !r.err, `the company goes with its 90 attachments, 2 closed years and list pieces; another company keeps its own (${how})`, r); }
  ok(/projects\/[\w-]+\/databases\/\(default\)\/documents\/companies\/c1:runQuery$/.test(r.url[0]) && r.url[1] === 'Bearer tok' && r.url[2].select.fields[0].fieldPath === '__name__', 'only the names of the attachments are asked for, not the files', r.url);
  r = await page.evaluate(async () => { // no connection: nothing is lost half-way
    __fsStore.companies = { c1:{ id:'c1', name:'A', ownerId:'o1' } }; const c = db.collection('companies').doc('c1'); await c.collection('archives').doc('y').set({ n:1 }); await c.collection('rbchunks').doc('p').set({ n:1 });
    let err = ''; window.__offline = true; try{ await c.delete(); }catch(e){ err = e.code; } finally{ window.__offline = false; }
    return { err, still:!!__fsStore.companies.c1, year:(await c.collection('archives').get()).docs.length, piece:(await c.collection('rbchunks').get()).docs.length }; });
  ok(r.err === 'unavailable' && r.still && r.year === 1 && r.piece === 1, 'without a connection the company stays whole, and the person is told', r);
  // ---- the rules shown in the app
  r = await page.evaluate(() => RECOMMENDED_FIRESTORE_RULES); ok(/match \/groupInvites\/\{uid\}/.test(r) && /function isActive\(\)/.test(r) && r.split('{').length === r.split('}').length && r.split('(').length === r.split(')').length, 'the rules shown in the app are the new ones, and whole');
  ok(!errors.length, 'no errors', errors.slice(0, 3)); await browser.close();
  // ---- the first page: nothing is fetched in a hurry (released form only)
  if (sourceOf(FILE) !== fs.readFileSync(FILE, 'utf8')) for (const q of ['', '?app=play']) { const o = await open(FILE, { secure:true, parts:true, query:q, viewport:{ width:390, height:844 } }); await o.page.waitForTimeout(1500);
    const h = await o.page.evaluate(() => ({ hits:[...__rbHits], screen })); ok(!h.hits.length, `opening ${q || 'the website'} needs only the first part of the code`, h); await o.browser.close(); }
  console.log(`h134 rules and delete: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('  FAIL stopped', e.message); process.exit(1); });
