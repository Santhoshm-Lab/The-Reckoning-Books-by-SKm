// Public Play certificate fingerprints. Check the published build as well as the source.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const expected = [
  "40:98:2F:A6:C6:BF:F4:FF:72:20:E2:73:93:5C:37:6B:D9:9A:1C:4E:A4:00:C5:53:45:9F:98:4B:BD:D9:00:31",
  "3C:74:3A:41:65:64:0D:63:7A:36:1E:5E:B6:27:99:94:12:DF:20:9D:5C:15:72:2C:E6:FC:98:C3:16:44:B4:E1",
  "3D:DF:54:A1:A8:01:16:EC:EA:0D:19:4C:19:F6:A6:60:F8:C1:EB:DC:0E:8C:89:18:42:2A:CF:D1:EF:F1:37:9D",
  "7A:78:C4:C0:51:93:86:C2:CC:96:3E:FD:27:2B:9B:18:50:45:55:11:8B:86:0F:2C:0E:47:77:F6:36:05:99:0E"
];
const source = path.join(__dirname, '..', '.well-known', 'assetlinks.json');
const page = process.env.RB_FILE || process.argv[2] || path.join(__dirname, '..', 'dist', 'index.html');
const built = path.join(path.dirname(fs.realpathSync(page)), '.well-known', 'assetlinks.json');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const entries = read(built);
assert.deepEqual(entries, read(source), 'Build must preserve Android verification data');
const link = entries.find(s => s.target?.namespace === 'android_app' &&
  s.target.package_name === 'app.web.reckoning_books.twa' &&
  s.relation.includes('delegate_permission/common.handle_all_urls'));
assert.ok(link, 'Missing Reckoning Books Android association');
const certs = link.target.sha256_cert_fingerprints;
assert.equal(new Set(certs).size, certs.length);
for (const cert of certs) assert.match(cert, /^(?:[A-F0-9]{2}:){31}[A-F0-9]{2}$/);
for (const cert of expected) assert.ok(certs.includes(cert), 'Missing registered signer ' + cert.slice(0, 8));
console.log('PASS Android package, relation, signing certificates and build output');
