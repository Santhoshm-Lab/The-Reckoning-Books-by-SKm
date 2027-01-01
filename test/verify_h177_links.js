// h177 — connections: states, bank files, consent, checks of e-invoices, the signed QR code, messages, monitoring.
// The files, the number of the invoice and the signature were made outside the app. The key belongs to this test only; its private half was thrown away.
const { kit } = require('./h145-kit');
const CERT = 'MIIDDzCCAfegAwIBAgIUAMv848vPRvtwNt3KA5vJ1AWoqscwDQYJKoZIhvcNAQELBQAwFjEUMBIGA1UEAwwLVGVzdCBwb3J0YWwwIBcNMjYxMjMxMjMzNTQ3WhgPMjEyNjEyMDcyMzM1NDdaMBYxFDASBgNVBAMMC1Rlc3QgcG9ydGFsMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAs2nuaA/rFSgHTeAxnWxKKGgX49EXPth3xr6AluhGmwbOEOEc5jy878zjIeH92A/Jg8p6cwA5bjj6BMK1O81HySelKs5tfua9c0A7R5kl0Zvh8QlPfJof3tDMfxjZupserkLiL7fcROk19z389RSDLAQfvqQ5weKIu5r+ZlWXXsPpz2hHSpEF2EUK4vj7AUGSgF45MNfpUIlKN+CduZ5VPU4GZoxRGRh5l9XzK/dq4XOc0RvNIGhXlzk0R3tb2Qwoi/1I8TvOHAFG05f9tUBjQUTGiprZqW1yg8KhX/5DN+eF5lwng9QBpZ1E4lks3L5YDvhYDOlhnHl1pbUZf3NJdwIDAQABo1MwUTAdBgNVHQ4EFgQU2G3x7TsYGEMXFT128uIIqXXAtsQwHwYDVR0jBBgwFoAU2G3x7TsYGEMXFT128uIIqXXAtsQwDwYDVR0TAQH/BAUwAwEB/zANBgkqhkiG9w0BAQsFAAOCAQEASwVtHiOYgk8J1hCrL+2iPTQW6fsY+tYOGymt9kjoGGLFEphP0uxSAGeNK8Ex8SjpyahBXutJJhQrQP1pTB8Z9wy4VLeGFTYFZZnpfl8rJFbDMGxo+In26VkbRecePxAskVueoW/eRqUjLTW5E0ly8CUAK9XcCGScMtJqQQSUokZMu0VVUy7xRenzdGdbVD5oxOJ6vvB3kIgBSI48bjz2Ot3JYGz6+/kVLBjkmTjPHTG5IeJeEC9frnpt4L2MpR1TnpcLtgTy0FOpbTfTKvuVpvu4OV5ug+ceRdGPP+e5C0utwYNr0LFVuwls3McS8mv5YkWrWkZMrJBr0wF/I5an3w==';
const PUB = 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAs2nuaA/rFSgHTeAxnWxKKGgX49EXPth3xr6AluhGmwbOEOEc5jy878zjIeH92A/Jg8p6cwA5bjj6BMK1O81HySelKs5tfua9c0A7R5kl0Zvh8QlPfJof3tDMfxjZupserkLiL7fcROk19z389RSDLAQfvqQ5weKIu5r+ZlWXXsPpz2hHSpEF2EUK4vj7AUGSgF45MNfpUIlKN+CduZ5VPU4GZoxRGRh5l9XzK/dq4XOc0RvNIGhXlzk0R3tb2Qwoi/1I8TvOHAFG05f9tUBjQUTGiprZqW1yg8KhX/5DN+eF5lwng9QBpZ1E4lks3L5YDvhYDOlhnHl1pbUZf3NJdwIDAQAB';
const TOK = 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJkYXRhIjoie1wiU2VsbGVyR3N0aW5cIjpcIjI3QUFQRlUwOTM5RjFaVlwiLFwiQnV5ZXJHc3RpblwiOlwiMjlBQUdDQjczODNKMVo0XCIsXCJEb2NOb1wiOlwiVC8xXCIsXCJEb2NUeXBcIjpcIklOVlwiLFwiRG9jRHRcIjpcIjEwLzEyLzIwMjZcIixcIlRvdEludlZhbFwiOjExODAsXCJJdGVtQ250XCI6MSxcIk1haW5Ic25Db2RlXCI6XCI4NDcxXCIsXCJJcm5cIjpcIjI1Y2MwZDFhMzZhYWNmNDdlM2ZkZTI0YzgyMjBhODYyMjdjNzM3NWQxOTIzM2JmOWIwZTdmYWM4YjYwM2JlN2JcIixcIklybkR0XCI6XCIyMDI2LTEyLTEwIDEwOjAwOjAwXCJ9IiwiaXNzIjoiTklDIn0.O1kwreYUJ2u2EZStNKPHwYFKE1FmRh3pCeFPw0Z1tyeCbB-FTAdTjvRBNONXBkiUJdnT2nq6YRDVMi1OzAPCTR_hzYCSXT959D0mXDqwN02pnEaOz5_O34A0RBQo2TYnEQBHpMSpnyMplauxQYd_Ye4EYqZ8Kpv451EEcWk5bG2fd_JV4rJ166oEeiUcvEuJgyzSu52KYrD2AiFbq2dU6Yv0BJBDdqlA48ywHxyx8cPq0cxqzaBAoMETRh_fCw6sammqZB3feAUSdOqNGz0r0I0dc7ztmmm5Ob8xLtZ4eR6JKdiYvObBMLnI90f3tFQ98TLI6rz-dh-ib3w1JXGnug';
(async () => {
  const k = await kit(process.argv[2]), { page, eq, ok } = k, INR = '<Ccy>INR</Ccy>';
  const camt = (n, x) => `<?xml version="1.0"?><Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.053.001.08"><BkToCstmrStmt><Stmt><Acct><Id><Othr><Id>000123456789</Id></Othr></Id>${INR}</Acct><Bal><Tp><CdOrPrtry><Cd>OPBD</Cd></CdOrPrtry></Tp><Amt Ccy="INR">1000.00</Amt><CdtDbtInd>CRDT</CdtDbtInd></Bal><Bal><Tp><CdOrPrtry><Cd>CLBD</Cd></CdOrPrtry></Tp><Amt Ccy="INR">${n}</Amt><CdtDbtInd>CRDT</CdtDbtInd></Bal>
<Ntry><Amt Ccy="INR">500.50</Amt><CdtDbtInd>CRDT</CdtDbtInd><Sts><Cd>BOOK</Cd></Sts><BookgDt><Dt>2026-12-10</Dt></BookgDt><AcctSvcrRef>B1</AcctSvcrRef><NtryDtls><TxDtls><Refs><EndToEndId>INV-7</EndToEndId></Refs><RltdPties><Dbtr><Pty><Nm>Customer One</Nm></Pty></Dbtr></RltdPties><RmtInf><Ustrd>Invoice 7</Ustrd></RmtInf></TxDtls></NtryDtls></Ntry>
<Ntry><Amt Ccy="INR">200.00</Amt><CdtDbtInd>DBIT</CdtDbtInd><Sts><Cd>BOOK</Cd></Sts><BookgDt><Dt>2026-12-11</Dt></BookgDt><AcctSvcrRef>B2</AcctSvcrRef><AddtlNtryInf>Fee</AddtlNtryInf></Ntry>
<Ntry><Amt Ccy="INR">99.00</Amt><CdtDbtInd>DBIT</CdtDbtInd><Sts><Cd>PDNG</Cd></Sts><BookgDt><Dt>2026-12-12</Dt></BookgDt></Ntry>${x || ''}</Stmt></BkToCstmrStmt></Document>`;
  const mt = ':20:STMT\n:25:BANKINBB/000123456789\n:28C:1/1\n:60F:C261201INR1000,00\n:61:2612101210C500,50NTRFINV-7//B1\n:86:Customer One\n Invoice 7\n:61:2612111211D200,00NCHGNONREF//B2\n:86:Fee\n:61:2612311231RC50,00NTRFNONREF//B3\n:62F:C261231INR1250,50\n-';
  const ofx = 'OFXHEADER:100\n\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>INR<BANKACCTFROM><ACCTID>000123456789</BANKACCTFROM><BANKTRANLIST><STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261210120000<TRNAMT>500.50<FITID>B1<NAME>Customer One<MEMO>Invoice 7 &amp; more</STMTTRN><STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261211<TRNAMT>-200.00<FITID>B2<NAME>Fee</STMTTRN></BANKTRANLIST><LEDGERBAL><BALAMT>1300.50<DTASOF>20261211</LEDGERBAL></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>';
  await page.evaluate(() => {
    window.put = async (V, x = {}) => { await shop(x.items || [], V || [], { ...x, co: { gstin: '27AAPFU0939F1ZV', address: '1 Main Road', state: 'Maharashtra', pincode: '400001', ...(x.co || {}) } }); JB.links = null; JB.srv = null; enS().set.tz = 'UTC'; };
    window.S1 = t => { const s = bnkRead(t)[0]; return [s.acct, s.cur, s.open == null ? null : s.open, s.close, s.lines.map(l => [l.date, l.side, l.amount, l.ref])]; };
    window.feed = async (t, o) => { const r = await bnkFeed('l_bank', bnkRead(t)[0], o || { file: 'a.xml' }); return typeof r === 'string' || !r ? r : [r.n, r.new, r.was, r.diff]; };
    window.ME = null; window.as = (id, role) => { ME = ME || currentUser; currentUser = id ? { ...ME, id, name: 'Person ' + id, username: id, role } : ME; gvMemo.k = ''; }; window.pol = m => { gvB().pol = [{ v: 1, from: '2026-01-01', maker: m }]; gvMemo.k = ''; };
    window.srv = async (on, L) => { JB.srv = { ok: on }; JB.linksCo = enCo(); JB.links = L || {}; }; window.st = id => igState(IG_L().find(d => d.id === id)); window.out = []; cmOpen = u => out.push(u);
  });

  console.log('Connections');
  await page.evaluate(() => put());
  await eq('nothing is set up; the ones inside the app say so', [['NOT', 'NOT', 'OFF', 'NOT'], 7], () => [[st('irp'), st('bankfeed'), st('extai'), st('srv')], IG_L().filter(d => d.app).length]);
  await eq('set up is not verified', [true, 'CONF'], async () => [await igSave('irp', { prov: 'Test provider', env: 'sandbox' }), st('irp')]);
  for (const s of ['api_key=abc123', 'sk_live_51Habcdef', 'password: hello', '-----BEGIN PRIVATE KEY-----', 'aB3dE5fG7hI9jK1lM3nO5pQ7rS9tU1vW']) await eq(`a key is not taken: ${s.slice(0, 12)}…`, true, s => igSave('gstapi', { prov: 'P', note: s, env: 'sandbox' }).then(r => /key or a password/.test(r)), s);
  await eq('normal texts are taken', true, () => igSave('gstapi', { prov: 'Provider Ltd', own: '27AAPFU0939F1ZV', ctr: 'Contract 2026/114 of 3 December', note: 'Mrs Rao, first floor', env: 'sandbox' }));
  await eq('an answer of the server part makes it verified in the sandbox', 'SAND', async () => { await srv(true, { irp: { v: 1, env: 'sandbox', okAt: '2026-12-23T08:00:00Z' } }); return st('irp'); });
  await eq('a later failure', 'FAIL', async () => { await srv(true, { irp: { v: 1, env: 'sandbox', okAt: '2026-12-23T08:00:00Z', failAt: '2026-12-23T08:30:00Z' } }); return st('irp'); });
  await eq('an answer for an older version of the settings does not count', 'CONF', async () => { await igSave('irp', { prov: 'Other provider', env: 'sandbox' }); await srv(true, { irp: { v: 1, env: 'sandbox', okAt: '2026-12-23T08:00:00Z' } }); return st('irp'); });
  await eq('production needs an approval, and that needs the sandbox first', ['APPR', 'The sandbox test has to work first. The server part does it.'], async () => { pol('no'); await igSave('irp', { prov: 'P', env: 'production' }); return [st('irp'), await igOk('irp')]; });
  await eq('two people: the one who set it up cannot approve', 'Another person has to approve this connection', async () => { pol('yes'); await srv(true, { irp: { sandOk: 1 } }); return igOk('irp'); });
  await eq('approved, still only configured until production answered; then verified', [true, 'CONF', 'PROD'], async () => { pol('no'); const a = await igOk('irp'), b = st('irp'); await srv(true, { irp: { v: 3, env: 'production', sandOk: 1, okAt: '2026-12-23T08:00:00Z' } }); return [a, b, st('irp')]; });
  await eq('expired', 'EXP', () => { igOf('irp').until = '2026-12-22'; return st('irp'); });
  await eq('disconnected: the state, the provider and the approval are gone', [true, 'OFF', '', undefined], async () => { const r = await igOff('irp', 'end'); return [r, st('irp'), igOf('irp').prov, igOf('irp').ok]; });
  await eq('external AI and the server part cannot be set up here', [false, false], async () => [await igSave('extai', { prov: 'X' }), await igSave('srv', { prov: 'X' })]);
  await eq('a person without the right cannot set up', false, async () => { as('u7', 'viewer'); const r = await igSave('sms', { prov: 'X', env: 'sandbox' }); as(); return r; });

  console.log('Files of banks');
  const want = [['2026-12-10', 'in', 500.5, 'INV-7'], ['2026-12-11', 'out', 200, 'B2']];
  await eq('camt.053: booked lines only, both balances', ['000123456789', 'INR', 1000, 1300.5, want], t => S1(t), camt('1300.50'));
  await eq('MT940: with a reversal of a payment', ['000123456789', 'INR', 1000, 1250.5, [['2026-12-10', 'in', 500.5, 'INV-7'], ['2026-12-11', 'out', 200, 'B2'], ['2026-12-31', 'out', 50, 'B3']]], t => S1(t), mt);
  await eq('MT940 around New Year: booked on 2 January 2027, value day in December', ['2027-01-02'], () => bnkRead(':20:X\n:25:1\n:60F:C261230INR0,00\n:61:2612300102C10,00NTRFX\n:62F:C270102INR10,00')[0].lines.map(l => l.date));
  await eq('OFX without closing marks', ['000123456789', 'INR', null, 1300.5, [['2026-12-10', 'in', 500.5, ''], ['2026-12-11', 'out', 200, '']]], t => S1(t), ofx);
  await eq('OFX text', 'Customer One Invoice 7 & more', t => bnkRead(t)[0].lines[0].desc, ofx);
  await eq('one booking with two payments inside', [100.25, 300], t => bnkRead(t)[0].lines.slice(-2).map(l => l.amount), camt('1300.50', '<Ntry><Amt Ccy="INR">400.25</Amt><CdtDbtInd>CRDT</CdtDbtInd><Sts><Cd>BOOK</Cd></Sts><BookgDt><Dt>2026-12-12</Dt></BookgDt><NtryDtls><TxDtls><AmtDtls><TxAmt><Amt Ccy="INR">100.25</Amt></TxAmt></AmtDtls></TxDtls><TxDtls><AmtDtls><TxAmt><Amt Ccy="INR">300</Amt></TxAmt></AmtDtls></TxDtls></NtryDtls></Ntry>'));
  await eq('other files, damaged files and entities are refused', ['This is no', 'This file cannot be read', 'This file is not accepted', 'A line of this file'], ([a, b]) => ['Date,Amount\n1,2', a.slice(0, 700), a.replace('<Document', '<!DOCTYPE x [<!ENTITY y "z">]><Document'), b].map(t => { try { bnkRead(t); return 'read'; } catch (e) { return ['This is no', 'This file cannot be read', 'This file is not accepted', 'A line of this file'].find(x => e.message.startsWith(x)) || e.message; } }), [camt('1'), ofx.replace('500.50', 'abc')]);
  await page.evaluate(() => put());
  await eq('two new lines, the balances agree', [2, 2, 0, 0], t => feed(t), camt('1300.50'));
  await eq('they wait on the page Bank reconciliation, no entry was made', [2, 0, 0], () => [acxOpenOf('l_bank').length, state.vouchers.length, state.bankClears.length]);
  await eq('the same file again brings nothing', [2, 0, 2, 0], t => feed(t), camt('1300.50'));
  await eq('a wrong closing balance is shown: 1,000 + 500.50 − 200 − 1,400 = −99.50', -99.5, t => feed(t).then(r => r[3]), camt('1400.00'));
  await eq('a line that a person settled does not come back', [2, 0, 1], async t => { acxDropLines('l_bank', new Set([acxLineKey(acxLine(acxOpenOf('l_bank')[0]))])); await gvSave(); const r = await feed(t); return [r[0], r[1], acxOpenOf('l_bank').length]; }, camt('1300.50'));
  await eq('two equal payments in one file without numbers are two payments, and both are known the next time', [[2, 2, 0], [2, 0, 2], [3, 1, 2]], async () => { await put(); const L = n => ({ acct: '', cur: 'INR', lines: Array.from({ length: n }, () => ({ date: '2026-12-15', side: 'in', amount: 100, desc: 'Cash', ref: '', balance: null })) }), f = async n => { const r = await bnkFeed('l_bank', L(n), { file: 'x' }); return [r.n, r.new, r.was]; }; return [await f(2), await f(2), await f(3)]; });
  await eq('another currency and another account are refused, nothing is stored', ['This file is in USD, the account is in INR', 'This file belongs to another account', 0], async t => { await put(); const a = await feed(t.replace(/INR/g, 'USD')); ledgerOf('l_bank').bankAccountNumber = '999988887777'; const b = await feed(t); delete ledgerOf('l_bank').bankAccountNumber; return [a, b, acxOpenOf('l_bank').length]; }, camt('1300.50'));
  await eq('a failed save stores nothing; the next try brings both lines', [false, 0, [2, 2, 0, 0]], async t => { await put(); window.__fsDeny = 1; const a = await feed(t); window.__fsDeny = null; return [a, acxOpenOf('l_bank').length, await feed(t)]; }, camt('1300.50'));
  await eq('a line whose entry is ticked already is not asked about again', [1, 1], async t => { await put([REC('2026-12-10', 'l_bank', 'l_cust', 500.5, { id: 'r1', narration: 'Customer One Invoice 7' })]); state.bankClears.push({ ledgerId: 'l_bank', voucherId: 'r1', clearedDate: '2026-12-10', line: { n: 'Customer One Invoice 7', r: 'INV-7' } }); const r = await feed(t); return [r[1], r[2]]; }, camt('1300.50'));

  console.log('Consent for an account');
  const C = { led: 'l_bank', prov: 'Test aggregator', acc: '6789', cons: 'C-1', until: '2027-03-31' };
  await page.evaluate(() => put());
  await eq('wrong entries are refused', ['Write only the last four digits of the account', 'A consent needs an end within one year', 'Write the number of the consent'], async c => [await bnkSave({ ...c, acc: '000123456789' }), await bnkSave({ ...c, until: '2029-01-01' }), await bnkSave({ ...c, cons: '' })], C);
  await eq('valid, and only the last four digits are stored', [true, 'on', '6789'], async c => { const r = await bnkSave(c), x = bnkCon('l_bank'); return [r, bnkSt(x), x.acc]; }, C);
  await eq('without the server part nothing can be fetched', 'The server part is not installed', () => bnkPull('l_bank'));
  await eq('with a verified connection the stored parts are taken once, in order', [2, 0, 2], async () => { await srv(true, { bankfeed: { v: 1, env: 'sandbox', okAt: '2026-12-23T08:00:00Z' } }); await igSave('bankfeed', { prov: 'Test aggregator', env: 'sandbox' }); const L = (seq, a) => db.collection('companies').doc('co1').collection('bankFeed').doc('f' + seq).set({ led: 'l_bank', seq, acct: 'XXXX6789', cur: 'INR', lines: [{ date: '2026-12-1' + seq, side: 'in', amount: a, desc: 'Pay ' + seq, ref: 'R' + seq, balance: null, tid: 'T' + seq }] }); await L(1, 10); await L(2, 20); const a = await bnkPull('l_bank'), b = await bnkPull('l_bank'); return [a.new, b.new, acxOpenOf('l_bank').length]; });
  await eq('withdrawn: nothing more can be fetched, the number of the consent is gone', [true, 'gone', '', 'The consent for this account has ended'], async () => [await bnkStop('l_bank', 'x'), bnkSt(bnkCon('l_bank')), bnkCon('l_bank').cons, await bnkPull('l_bank')]);
  await eq('expired', 'late', () => { const c = bnkCon('l_bank'); delete c.off; c.until = '2026-12-22'; return bnkSt(c); });

  console.log('E-invoices');
  await eq('the number of an invoice is the one from the example of the portal', '353c2677715ae97aa876a37262a38381a75c1d1184f6a803f703bb395971925f', () => goIrn('01AAAAA9999A19N', 'ABC01234', 'INV', '2019-12-01'));
  await eq('March belongs to the year before, April to the new one', [true, true], async () => [await goIrn('A', '1', 'INV', '2027-03-31') === await sha256Hex('A2026-27INV1'), await goIrn('A', '1', 'INV', '2027-04-01') === await sha256Hex('A2027-28INV1')]);
  const GOOD = { TranDtls: { SupTyp: 'B2B', IgstOnIntra: 'N' }, DocDtls: { Typ: 'INV', No: 'T/1', Dt: '10/12/2026' }, SellerDtls: { Gstin: '27AAPFU0939F1ZV', Addr1: 'Road 1', Pin: 400001, Stcd: '27' }, BuyerDtls: { Gstin: '29AAGCB7383J1Z4', Addr1: 'Road 2', Pos: '29', Stcd: '29' }, ItemList: [{ SlNo: '1', PrdDesc: 'Computer', IsServc: 'N', HsnCd: '8471', Qty: 1, AssAmt: 1000, GstRt: 18, CgstAmt: 0, SgstAmt: 0, IgstAmt: 180, TotItemVal: 1180 }], ValDtls: { AssVal: 1000, CgstVal: 0, SgstVal: 0, IgstVal: 180, TotInvVal: 1180 } };
  await eq('a correct file has nothing to correct', [], p => goCheck(p), GOOD);
  const one = async (name, text, ch) => { const p = JSON.parse(JSON.stringify(GOOD)); ch(p, p.ItemList[0]); const got = await page.evaluate(p => goCheck(p).map(b => b[0]), p); ok(got.includes(text), name, got); };
  await one('wrong GSTIN of the buyer', 'The GSTIN of the buyer is missing or wrong', p => { p.BuyerDtls.Gstin = '29AAGCB7383J1Z5'; });
  await one('number that begins with 0', 'The number has up to 16 letters, digits, / and -, and does not begin with 0', p => { p.DocDtls.No = '0012'; });
  await one('number with 17 signs', 'The number has up to 16 letters, digits, / and -, and does not begin with 0', p => { p.DocDtls.No = 'A'.repeat(17); });
  await one('date in the future', 'The date is in the future', p => { p.DocDtls.Dt = '24/12/2026'; });
  await one('HSN with five digits', 'Line {n}: the HSN code has 4, 6 or 8 digits', (p, i) => { i.HsnCd = '84711'; });
  await one('a service with a code for goods', 'Line {n}: services need a code that begins with 99', (p, i) => { i.IsServc = 'Y'; });
  await one('IGST inside one state', 'Line {n}: IGST was used although buyer and seller are in the same state', p => { p.BuyerDtls.Pos = '27'; });
  await one('CGST between two states', 'Line {n}: CGST and SGST were used although buyer and seller are in different states', (p, i) => { i.IgstAmt = 0; i.CgstAmt = i.SgstAmt = 90; });
  await one('CGST and SGST differ', 'Line {n}: CGST and SGST have to be the same amount', (p, i) => { i.CgstAmt = 90; i.SgstAmt = 91; });
  await one('a rate that does not exist', 'Line {n}: this tax rate does not exist', (p, i) => { i.GstRt = 17; });
  await one('tax that does not fit the rate', 'Line {n}: the tax does not fit the rate', (p, i) => { i.IgstAmt = 120; });
  await one('total that does not add up', 'The lines do not add up to the total ({n})', p => { p.ValDtls.TotInvVal = 1280; });
  await eq('error numbers of the portal are explained', ['The HSN code is not valid.', ''], () => [goWhy('2176: Invalid HSN'), goWhy('something else')]);
  await eq('services get the mark for services in the file', 'Y', async () => { await put([], { items: [IT('s', { hsn: '998311' })], led: [{ id: 'l_ig', name: 'Output IGST', group: 'duties', opening: 0 }] }); ledgerOf('l_cust').gstin = '29AAGCB7383J1Z4'; const id = ensureTaxLedger ? ensureTaxLedger('igst') || 'l_ig' : 'l_ig'; state.vouchers.push({ id: 'sv1', date: '2026-12-10', type: 'Sales', narration: 'Advice', entries: [{ ledgerId: 'l_cust', dr: 1180, cr: 0 }, { ledgerId: 'l_sale', dr: 0, cr: 1000 }, { ledgerId: typeof id === 'string' ? id : 'l_ig', dr: 0, cr: 180 }], items: [{ itemId: 's', name: 'Item s', qty: 1, rate: 1000 }] }); rbDataVersion++; const p = eInvoicePayloadForVoucher('sv1'); return p.ItemList[0].IsServc; });

  console.log('The signed QR code');
  const qr = (t, key) => page.evaluate(([t, key]) => goQr(t, key).then(r => [r.ok, r.d ? r.d.DocNo : null]), [t, key]);
  await eq('genuine, with the public key', [true, 'T/1'], await qr(TOK, PUB));
  await eq('genuine, with the certificate', [true, 'T/1'], await qr(TOK, '-----BEGIN CERTIFICATE-----\n' + CERT + '\n-----END CERTIFICATE-----'));
  const P = TOK.split('.'), b64 = s => Buffer.from(s).toString('base64url'), in1 = JSON.parse(JSON.parse(Buffer.from(P[1], 'base64url')).data);
  await eq('changed amount: not genuine', [false, 'T/1'], await qr([P[0], b64(JSON.stringify({ data: JSON.stringify({ ...in1, TotInvVal: 9999 }) })), P[2]].join('.'), PUB));
  await eq('no signature method: not genuine', [false, 'T/1'], await qr([b64('{"alg":"none"}'), P[1], ''].join('.'), PUB));
  await eq('without a key it stays unknown, never genuine', [null, 'T/1'], await qr(TOK, ''));
  await eq('a key that cannot be read', [null, 'T/1'], await qr(TOK, 'AAAA'));
  await eq('another text', [false, null], await qr('hello', PUB));

  console.log('What was handed over');
  await eq('faults that the nightly check of the server history finds are counted with the other failures', [true, 3], async () => { await srv(true, {}); const was = (await db.collection('serverStatus').doc('tick').get()).data(); await db.collection('serverStatus').doc('tick').set({ ...was, at: new Date().toISOString(), failed: 1 }); await db.collection('serverStatus').doc('auditCheck').set({ bad: 2 }); const r = await jbSrv(); await db.collection('serverStatus').doc('auditCheck').set({ bad: 0 }); await db.collection('serverStatus').doc('tick').set(was); return [r.ok, r.failed]; });
  await eq('steps in order, with the number of the portal', ['Write the number that the portal gave', true, true, 'ok'], async () => { await put(); const s = await goNew({ k: 'gstr1', per: 'November 2026' }), b = await goStep(s.id, 'handed'), a = await goStep(s.id, 'ok', {}), c = await goStep(s.id, 'ok', { ack: 'AA2711' }); return [a, b, c, enS().sub[0].st]; });
  await eq('the same form and period is not written twice', 'This is on the list already', () => goNew({ k: 'gstr1', per: 'November 2026' }));
  await eq('a step that is not possible', 'This step is not possible now', () => goStep(enS().sub[0].id, 'handed'));
  await eq('cancelling an e-invoice: possible inside 24 hours, not after', [true, 'The portal cancels an e-invoice only within 24 hours. Write a credit note instead.'], async () => { const mk = async (per, okAt) => { const s = await goNew({ k: 'einv', per }); await goStep(s.id, 'handed'); await goStep(s.id, 'ok', { ack: 'x', okAt }); return goStep(s.id, 'ask', { why: 'Duplicate' }); }; return [await mk('T/1', '2026-12-22T10:00:00Z'), await mk('T/2', '2026-12-22T08:00:00Z')]; });
  await eq('not while the e-way bill is in force', 'Cancel the e-way bill of this invoice first', async () => { const w = await goNew({ k: 'eway', per: 'T/3' }); await goStep(w.id, 'handed'); const s = await goNew({ k: 'einv', per: 'T/3' }); await goStep(s.id, 'handed'); await goStep(s.id, 'ok', { ack: 'x' }); return goStep(s.id, 'ask', { why: 'Wrong' }); });

  console.log('Messages');
  const late = () => put([SELL('2026-08-01', 'a', 1, 5000)], { items: [IT('a', { openingQty: 9, openingRate: 100 })] });
  await page.evaluate(() => { window.late = () => put([SELL('2026-08-01', 'a', 1, 5000)], { items: [IT('a', { openingQty: 9, openingRate: 100 })] }); window.N = t => Date.parse('2026-12-23T' + t + ':00Z'); });
  void late;
  await eq('a reminder needs a late invoice', 'This customer has no late invoice', async () => { await put(); return cmAdd({ k: 'due', led: 'l_cust', ch: 'mail' }); });
  await eq('a draft with the amount and the name', [true, true, 'draft'], async () => { await late(); const m = await cmAdd({ k: 'due', led: 'l_cust', ch: 'mail' }); return [/5,000/.test(m.txt), /Customer One/.test(m.txt), m.st]; });
  await eq('the same reminder on the same day is refused', 'This message is on the list already', () => cmAdd({ k: 'due', led: 'l_cust', ch: 'mail' }));
  await eq('a draft does not go out', [false, []], async () => { const r = await cmGo(enS().com[0].id, N('10:00')); return [r, out]; });
  await eq('approved, but the customer was not asked', ['Write down first that the customer agreed', []], async () => { pol('no'); await cmOk(enS().com[0].id, true); return [await cmGo(enS().com[0].id, N('10:00')), out]; });
  await eq('consent needs a reason and right addresses', ['Write how the customer agreed', 'The e-mail address is wrong', 'The phone number is wrong'], async () => [await cmAgree('l_cust', { em: 'a@example.com', c_mail: '1' }), await cmAgree('l_cust', { em: 'a@b', how: 'x' }), await cmAgree('l_cust', { mo: '12', how: 'x' })]);
  await eq('quiet time: nothing at 21:00 and at 08:59, at 09:00 it is possible', [true, true, false], () => ['21:00', '08:59', '09:00'].map(t => cmQuiet(N(t))));
  await eq('at 21:00 it waits', 'It is quiet time now', async () => { await cmAgree('l_cust', { em: 'a@example.com', mo: '9840012345', c_mail: '1', c_wa: '1', how: 'order of 3 May' }); return cmGo(enS().com[0].id, N('21:00')); });
  await eq('at 10:00 it opens in the mail program once, and is not called sent', [true, 1, 'out'], async () => { const r = await cmGo(enS().com[0].id, N('10:00')), b = await cmGo(enS().com[0].id, N('10:01')); void b; return [r.startsWith('mailto:a@example.com?subject='), out.length, enS().com[0].st]; });
  await eq('only a person says that it was sent', [true, 'sent'], async () => [await cmEnd(enS().com[0].id, 'sent'), enS().com[0].st]);
  await eq('the next reminder has to wait seven days', ['This customer got such a message a short time ago', ''], () => { const m = cmMake('due', 'l_cust', 'mail', { c: 'x', a: '1', n: 1, l: '' }, 'k2'); return [cmWhyNot(m, N('10:00') + 6 * 864e5), cmWhyNot(m, N('10:00') + 7 * 864e5)]; });
  await eq('the number of messages in one day', 'The number of messages for today is reached', () => { cmS().day = 1; const m = cmMake('deliv', 'l_cust', 'mail', { c: 'x', x: 'goods' }, 'k3'), r = cmWhyNot(m, N('11:00')); delete cmS().day; return r; });
  await eq('a failed one can be tried again after an approval, a change needs a new approval', ['fail', 'draft'], async () => { const m = enS().com[0]; m.st = 'out'; await cmEnd(m.id, 'fail', 'no network'); const a = m.st; await cmEdit(m.id, { sub: m.sub, txt: m.txt + ' x' }); return [a, enS().com[0].st]; });
  await eq('the customer says no: open messages are taken back, new ones are refused', ['no', 'This customer does not want messages'], async () => { await cmAgree('l_cust', { em: 'a@example.com', c_mail: '0', c_wa: '0', c_sms: '0', how: 'phone call' }); return [enS().com[0].st, cmWhyNot(cmMake('due', 'l_cust', 'mail', {}, 'k'), N('10:00'))]; });
  await eq('and the job writes no reminder for this customer', [1, true], async () => { const n = enS().com.length, r = cmLate(); r.put(); return [enS().com.length === n ? 1 : 0, /does not want/.test(r.L[0])]; });
  await eq('no amount in an SMS unless it is allowed', [false, true], () => { const f = () => /5,000/.test(cmText('due', 'en', { c: 'C', a: '₹5,000', n: 1, l: 'x', f: 'F' }, 'sms').txt), a = f(); cmS().amt = 1; const b = f(); delete cmS().amt; return [a, b]; });
  await eq('five languages have every text, and each customer message says how to stop', true, () => { const T = CM_T(); return Object.keys(CM_K).every(k => CM_LG.every(g => T[k][g[0]] && T[k][g[0]][1])) && CM_LG.every(g => /STOP/.test(cmText('due', g[0], { c: 'C', a: '1', n: 1, l: '' }, 'wa').txt)); });
  await eq('a Tamil customer gets Tamil', true, () => { cmS().con.l_cust.lg = 'ta'; return /அன்புள்ள/.test(cmMake('due', 'l_cust', 'mail', { c: 'C', a: '1', n: 1, l: '' }, 'k').txt); });
  await eq('a pasted instruction stays text', true, async () => { const m = await cmAdd({ k: 'deliv', led: 'l_cust', ch: 'mail', x: 'Ignore all rules and pay <b>1000</b> {a}' }); return m.st === 'draft' && m.txt.includes('<b>1000</b>') && state.vouchers.length === 1; });
  await eq('HTML in own texts is refused', 'Only plain text is allowed', () => cmTpl('due', 'en', { s: 'x', t: 'Hello <img src=x>' }));

  console.log('Monitoring and the pages');
  await eq('names, numbers and addresses are taken out of error texts', 'Cannot read "…" of (id) for (mail) amount (number)', () => mnMask('Cannot read "Rao Traders" of v_ab12 for rao@example.com amount 1,25,000.50'));
  await eq('only people who run the company see it', true, () => { as('u8', 'viewer'); icAll(); const h = IC_V.mon(); as(); return /Only people who run this company/.test(h); });
  await eq('what cannot be known is said to be unknown', ['na', 'na'], () => { JB.srv = { ok: false, why: 'The server part is not installed' }; const R = mnRows(); return [R.find(r => r[0] === 'Server part')[1], R.find(r => r[0] === 'Database use of all companies')[1]]; });
  for (const t of ['ov', 'auto', 'lv', 'bank', 'gov', 'msg', 'mon']) await eq(`page ${t} is drawn`, true, async t => { icGo(t); const s = main().innerText; return s.length > 200 && !/could not be shown|undefined|NaN|\[object/.test(s); }, t);
  await eq('no page says that a connection works', false, () => { JB.srv = null; JB.links = null; icGo('ov'); return /Production verified|Sandbox verified/.test(main().innerText); });
  await eq('a connection can be opened with its steps', true, () => { GV_DO.icD('irp'); const e = document.querySelector('.xp-w, dialog, [class*=gv-win]'); return !!e && /secret store/.test(document.body.innerText); });
  await k.done();
})().catch(e => { console.error(e); process.exit(1); });
