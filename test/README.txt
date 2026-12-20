Reckoning Books — test files (h98)
1. Put this "test" folder next to index.html in a copy of the repo.
2. Install: npm i playwright  (then: npx playwright install chromium)
3. Run one test:   RB_FILE=/path/to/index.html node test/verify_h98_india_gaps.js
4. Run all:        for t in test/verify_*.js test/smoke_admin_tabs.js test/probe.js; do node $t || echo "FAIL $t"; done
The tests use test/mock-firebase.js in place of Firebase — nothing touches the live database.
harness.js turns storage compression and the country-language switch off unless a test asks (opts.rbz, opts.coLang).
"Before / after" tests (h29–h60) also compare with an old copy of the app (index.hNN.html next to index.html) saved
when that fix was made. Without that copy — or when it is the current app again — they skip the "before" checks and
say so, instead of failing (harness.js hasBefore()).
