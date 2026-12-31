# Server part (not installed)

Checks postings, approvals, month locks and automatic entries on a server. It is **not** part of a website release and
nothing in the app depends on it. Installing it needs a paid Firebase plan and the owner's decision.

- `extract.js` takes the accounting and storage rules out of `index.html` into `functions/core.js`, so there is one version of them. Run it after a change of those rules. `test/verify_h174_server_core.js` fails when it was forgotten.
- `functions/` holds the addresses (`index.js`), the rules (`engine.js`) and the reading and writing of packed books (`store.js`).
- `rules/` holds the proposed database rules, one index and their tests. The owner publishes rules by hand.

Local tests, with made-up books only:

    cd server/functions && npm install && cd ../..
    java -jar <firestore emulator>.jar --host 127.0.0.1 --port 8089 &
    FIRESTORE_EMULATOR_HOST=127.0.0.1:8089 GCLOUD_PROJECT=demo-rb node server/test.mjs
    node server/rules/test.mjs
