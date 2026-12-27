// In-memory stand-in for the Firebase compat SDK, served in place of gstatic's scripts during tests.
(function(){
  const store = window.__fsStore = window.__fsStore || {};
  const clone = v => deep(v);
  const FV = { _fv:true };
  const FieldValue = {
    serverTimestamp: () => ({ ...FV, t:'ts' }), delete: () => ({ ...FV, t:'del' }),
    arrayUnion: (...a) => ({ ...FV, t:'au', a }), arrayRemove: (...a) => ({ ...FV, t:'ar', a }), increment: n => ({ ...FV, t:'inc', n }),
  };
  function applyFV(prev, v){
    if(!v || typeof v!=='object' || !v._fv) return v;
    if(v.t==='ts') return new Date().toISOString();
    if(v.t==='au') return [...(Array.isArray(prev)?prev:[]), ...v.a.filter(x=>!(prev||[]).includes(x))];
    if(v.t==='ar') return (Array.isArray(prev)?prev:[]).filter(x=>!v.a.includes(x));
    if(v.t==='inc') return (Number(prev)||0) + v.n;
    return undefined;
  }
  function merge(a, b){
    const out = { ...(a||{}) };
    for(const [k, v] of Object.entries(b||{})){
      if(v && typeof v==='object' && v._fv){ const r = applyFV(out[k], v); if(r===undefined) delete out[k]; else out[k] = r; }
      else if(v && typeof v==='object' && !Array.isArray(v) && Object.getPrototypeOf(v)===Object.prototype) out[k] = merge(out[k] && typeof out[k]==='object' && !Array.isArray(out[k]) ? out[k] : {}, v);
      else out[k] = clone(v);
    }
    return out;
  }
  // Firestore's own classes (DocumentReference, Query, DocumentSnapshot …) as real classes, so code that
  // patches their prototypes (the app's storage compression, RBZ) installs the same way as on the real SDK.
  class MockBlob { constructor(u8){ this._u8 = new Uint8Array(u8); } toUint8Array(){ return new Uint8Array(this._u8); } toBase64(){ let s = ''; for(const b of this._u8) s += String.fromCharCode(b); return btoa(s); } static fromUint8Array(u8){ return new MockBlob(u8); } }
  class FieldPath { constructor(...parts){ this.parts = parts; } }
  const deep = v => { if(v===undefined) return undefined; if(v instanceof MockBlob) return v; if(v instanceof Uint8Array) return new Uint8Array(v); if(Array.isArray(v)) return v.map(x => x===undefined || typeof x==='function' ? null : deep(x)); if(v && typeof v==='object'){ if(v instanceof Date) return v.toISOString(); if(typeof v.toJSON==='function' && !v._fv) return deep(v.toJSON()); const o = {}; for(const [k, x] of Object.entries(v)) if(x!==undefined && typeof x!=='function') o[k] = deep(x); return o; } return v; };
  const coll = p => (store[p] = store[p] || {});
  const getPath = (o, p) => p.split('.').reduce((a, k) => a==null ? undefined : a[k], o);
  class DocumentSnapshot {
    constructor(p, id){ const d = coll(p)[id]; this.id = id; this.exists = !!d; this._d = d; this.ref = new DocumentReference(p, id); this.metadata = { hasPendingWrites:false, fromCache:false }; }
    data(){ return this._d===undefined ? undefined : deep(this._d); }
    get(f){ return getPath(this._d || {}, typeof f==='string' ? f : (f && f.parts || []).join('.')); }
  }
  class QueryDocumentSnapshot extends DocumentSnapshot {}
  const snapDoc = (p, id) => new DocumentSnapshot(p, id);
  window.__fsWrites = window.__fsWrites || [];
  // Opt-in network delay (window.__fsLag = ms): reads, writes and first snapshots wait like real Firestore does.
  const lag = () => window.__fsLag ? new Promise(r => setTimeout(r, window.__fsLag)) : Promise.resolve();
  // Opt-in live listeners (window.__liveMock = true): onSnapshot fires again after every write to that collection.
  const liveSubs = window.__liveSubs = [];
  const fire = p => { if(!window.__liveMock) return; setTimeout(() => liveSubs.filter(x => x.p === p).forEach(x => { try{ x.fn(); }catch(e){ console.warn(e); } }), 0); };
  const sub = (p, fn) => { if(!window.__liveMock) return () => {}; const o = { p, fn }; liveSubs.push(o); return () => { const i = liveSubs.indexOf(o); if(i >= 0) liveSubs.splice(i, 1); }; };
  // update(ref, fieldPath, value, …) and update(ref, {a:…}) both become one object
  const upd = args => { if(args.length===1) return args[0]; const o = {}; for(let i = 0; i < args.length; i += 2){ const f = args[i], parts = f instanceof FieldPath ? f.parts : String(f).split('.'); let cur = o; parts.slice(0, -1).forEach(k => { cur = cur[k] = cur[k] || {}; }); cur[parts[parts.length-1]] = args[i+1]; } return o; };
  // Like the real SDK: each named field (or a.b path) is replaced whole; only set(…, {merge:true}) merges maps.
  function applyUpdate(doc, args){
    const out = deep(doc), pairs = [];
    if(args.length===1) for(const k of Object.keys(args[0])) pairs.push([k.split('.'), args[0][k]]);
    else for(let i = 0; i < args.length; i += 2) pairs.push([args[i] instanceof FieldPath ? args[i].parts : String(args[i]).split('.'), args[i+1]]);
    for(const [parts, v] of pairs){
      let cur = out; parts.slice(0, -1).forEach(k => { cur = cur[k] = cur[k] && typeof cur[k]==='object' ? cur[k] : {}; });
      const last = parts[parts.length-1], r = v && v._fv ? applyFV(cur[last], v) : deep(v);
      if(r===undefined) delete cur[last]; else cur[last] = r;
    }
    return out;
  }
  function doSet(r, v, o){ const p = r._p, id = r.id; window.__fsWrites.push({ op:'set', path:p+'/'+id, v:deep(v), merge:!!(o&&o.merge) }); coll(p)[id] = (o && o.merge) ? merge(coll(p)[id], v) : merge({}, v); fire(p); }
  function doUpdate(r, args){ const p = r._p, id = r.id, v = upd(args); if(!coll(p)[id]) throw Object.assign(new Error('not-found'), { code:'not-found' }); window.__fsWrites.push({ op:'update', path:p+'/'+id, v:deep(v) }); coll(p)[id] = applyUpdate(coll(p)[id], args); fire(p); }
  function doDelete(r){ delete coll(r._p)[r.id]; fire(r._p); }
  // Like the real SDK: nothing is written if a document that was read has changed meanwhile -- it runs again.
  async function transaction(fn){
    for(let n = 0; n < 5; n++){
      const seen = [], ops = [];
      const res = await fn({ get: async r => { await lag(); may('get', r.path); const s = snapDoc(r._p, r.id); seen.push(s); return s; }, set: (r, v, o) => { may('write', r.path); ops.push(() => doSet(r, v, o)); }, update: (r, ...a) => { may('write', r.path); ops.push(() => doUpdate(r, a)); }, delete: r => { ops.push(() => doDelete(r)); } });
      await lag();
      if(window.__fsOffline) throw Object.assign(new Error('offline'), { code:'unavailable' });
      if(seen.some(s => coll(s.ref._p)[s.id]!==s._d)) continue;
      ops.forEach(o => o()); return res;
    }
    throw Object.assign(new Error('contention'), { code:'failed-precondition' });
  }
  // Another person's browser changes a document (tests of two people in one company).
  window.__fsOther = (path, fn) => { const i = path.lastIndexOf('/'), p = path.slice(0, i), id = path.slice(i + 1); const d = deep(coll(p)[id]); coll(p)[id] = fn(d) || d; fire(p); };
  // Opt-in refusals (window.__fsDeny = (op, path) => true): stands for the database rules saying no.
  const may = (op, path) => { if(window.__fsDeny && window.__fsDeny(op, path)) throw Object.assign(new Error('Missing or insufficient permissions.'), { code:'permission-denied' }); };
  // Opt-in "no connection" (window.__fsHold = true): like the real SDK, set() and update() stay open until it is back.
  const held = async () => { while(window.__fsHold) await new Promise(r => setTimeout(r, 40)); };
  class DocumentReference {
    constructor(p, id){ this.id = id; this._p = p; this.path = p + '/' + id; }
    async get(){ await lag(); may('get', this.path); return snapDoc(this._p, this.id); }
    async set(v, o){ await lag(); if(window.__fsHold) await held(); may('write', this.path); doSet(this, v, o); }
    async update(...args){ await lag(); if(window.__fsHold) await held(); may('write', this.path); doUpdate(this, args); }
    async delete(){ may('write', this.path); delete coll(this._p)[this.id]; fire(this._p); }
    collection(sub){ return new CollectionReference(this.path + '/' + sub); }
    onSnapshot(a, b){ const cb = typeof a==='function' ? a : b, p = this._p, id = this.id; setTimeout(() => cb(snapDoc(p, id)), window.__fsLag || 0); return sub(p, () => cb(snapDoc(p, id))); }
    isEqual(o){ return !!o && o.path===this.path; }
  }
  class Query {
    constructor(p, filters, ord, lim){ this._p = p; this._f = filters || []; this._o = ord; this._l = lim; }
    _run(){
      const p = this._p, filters = this._f, ord = this._o, lim = this._l;
      let rows = Object.keys(coll(p)).map(id => new QueryDocumentSnapshot(p, id)).filter(s => filters.every(([f, op, v]) => {
        const x = getPath(s._d || {}, f);
        return op==='==' ? x===v : op==='!=' ? x!==v : op==='>' ? x>v : op==='>=' ? x>=v : op==='<' ? x<v : op==='<=' ? x<=v : op==='in' ? v.includes(x) : op==='array-contains' ? (x||[]).includes(v) : true;
      }));
      if(ord) rows.sort((a, b) => (ord[1]==='desc' ? -1 : 1) * String(getPath(a._d || {}, ord[0])).localeCompare(String(getPath(b._d || {}, ord[0]))));
      if(lim) rows = rows.slice(0, lim);
      return { docs: rows, empty: !rows.length, size: rows.length, forEach: fn => rows.forEach(fn), docChanges: () => [], metadata:{ hasPendingWrites:false, fromCache:false } };
    }
    where(f, op, v){ return new Query(this._p, [...this._f, [f, op, v]], this._o, this._l); }
    orderBy(f, dir){ return new Query(this._p, this._f, [f, dir], this._l); }
    limit(n){ return new Query(this._p, this._f, this._o, n); }
    async get(o){ await lag(); if(window.__offline && o && o.source==='server') throw Object.assign(new Error('Failed to get documents from server.'), { code:'unavailable' }); may('list', this._p); return this._run(); }
    onSnapshot(a, b){ const cb = typeof a==='function' ? a : b; setTimeout(() => cb(this._run()), window.__fsLag || 0); return sub(this._p, () => cb(this._run())); }
  }
  class CollectionReference extends Query {
    constructor(p){ super(p); this.id = p.split('/').pop(); this.path = p; }
    doc(id){ return new DocumentReference(this._p, id || ('auto_' + Math.random().toString(36).slice(2, 10))); }
    async add(v){ const id = 'auto_' + Math.random().toString(36).slice(2, 10); coll(this._p)[id] = merge({}, v); fire(this._p); return new DocumentReference(this._p, id); }
  }
  const docRef = (p, id) => new DocumentReference(p, id);
  const collRef = p => new CollectionReference(p);
  const fs = {
    collection: p => collRef(p), doc: path => { const i = path.lastIndexOf('/'); return docRef(path.slice(0, i), path.slice(i + 1)); },
    batch: () => { const ops = []; return { set: (r, v, o) => ops.push(() => r.set(v, o)), update: (r, ...a) => ops.push(() => r.update(...a)), delete: r => ops.push(() => r.delete()), commit: async () => { for(const o of ops) await o(); } }; },
    runTransaction: transaction,
    enablePersistence: async () => {}, settings: () => {}, enableNetwork: async () => {}, disableNetwork: async () => {},
  };
  const authListeners = [];
  const auth = {
    currentUser: window.__mockUser || null, languageCode: 'en',
    onAuthStateChanged: cb => { authListeners.push(cb); setTimeout(() => cb(window.__mockUser || null), 0); return () => {}; },   // __mockUser (opt-in): a session restored from the last visit
    onIdTokenChanged: cb => { setTimeout(() => cb(null), 0); return () => {}; },
    setPersistence: async () => {}, signOut: async () => {}, useDeviceLanguage: () => {},
    signInWithEmailAndPassword: async () => { throw Object.assign(new Error('test'), { code:'auth/test' }); },
    createUserWithEmailAndPassword: async () => { throw Object.assign(new Error('test'), { code:'auth/test' }); },
    sendPasswordResetEmail: async () => {}, isSignInWithEmailLink: () => !!window.__emailLink,
    signInWithEmailLink: async (email, link) => { if (window.__emailLinkFail) throw Object.assign(new Error('x'), { code: window.__emailLinkFail }); const u = { uid:'e1', email, providerData:[{ providerId:'password', email }], async updatePassword(p){ window.__pwSet = p; }, async delete(){ window.__deleted = true; } }; window.__elUser = u; return { user: u }; }, sendSignInLinkToEmail: async (email, acs) => { (window.__sentLinks = window.__sentLinks || []).push({ email, url: acs && acs.url }); }, signInWithPopup: async () => { throw new Error('test'); }, getRedirectResult: async () => ({ user:null }),
  };
  const soft = o => new Proxy(o, { get: (t, k) => (k in t || typeof k === 'symbol') ? t[k] : (() => Promise.resolve(null)) });
  const functionsApi = { httpsCallable: name => async data => { if(window.__fnCall) return { data: await window.__fnCall(name, data) }; throw Object.assign(new Error('functions/not-found'), { code:'functions/not-found' }); } };
  const app = { name:'[DEFAULT]', options:{}, auth: () => soft(auth), firestore: () => fs, functions: () => functionsApi, delete: async () => {} };
  const firebase = window.firebase = {
    apps: [], SDK_VERSION: '10.14.1-test',
    initializeApp: (cfg, name) => { const a = { ...app, name: name || '[DEFAULT]', options: cfg || {}, auth: () => soft({ ...auth }) }; if(!name){ app.options = cfg; firebase.apps.push(app); return app; } firebase.apps.push(a); return a; },
    app: () => app, auth: () => soft(auth), firestore: () => fs, functions: () => functionsApi,
  };
  firebase.firestore.FieldValue = FieldValue;
  Object.assign(firebase.firestore, { DocumentReference, DocumentSnapshot, QueryDocumentSnapshot, Query, CollectionReference, Blob: MockBlob, FieldPath });
  firebase.firestore.Timestamp = { now: () => ({ toDate: () => new Date(), toMillis: () => Date.now() }), fromDate: d => ({ toDate: () => d, toMillis: () => d.getTime() }) };
  firebase.auth.Auth = { Persistence: { LOCAL:'local', SESSION:'session', NONE:'none' } };
  firebase.auth.GoogleAuthProvider = function(){ this.addScope = () => {}; this.setCustomParameters = () => {}; };
  firebase.auth.EmailAuthProvider = { credential: (email, password) => ({ providerId:'password', email, password }) };
})();
