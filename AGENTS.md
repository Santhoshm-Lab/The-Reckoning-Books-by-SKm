# Working rules for coding assistants

Several assistants work on this repository. These rules keep their work from colliding. The owner's own message always comes first.

## Before you start

1. Fetch the newest `main` and read the open pull requests. Someone else may be in the middle of a change.
2. Tell the owner if open work touches the same area, and wait for an answer.
3. Start a new branch from the newest `main`: `claude/<topic>` or `codex/<topic>`.

## One app file, one editor at a time

- `index.html` holds the whole app and is the only app file to edit. `tools/build.js` makes `dist/` from it; never edit or commit `dist/`.
- Only one assistant changes `index.html` at a time. Reviews, research and texts can go on beside it.
- Do not change, rebase or delete another assistant's branch.
- When another pull request is merged first, bring your branch up to date with `main` and run the tests again.

## Version number

`RB_BUILD` in `index.html` shows the version, for example `h149 · 28 Dec 2026`. A change to the app takes the next free number. Choose it last, after checking `main` and the open pull requests.

## Build and test

```bash
npm ci --prefix tools
node tools/build.js
node tools/run-tests.js --part 1/8
```

- Run parts 1/8 to 8/8 before asking for a merge. One test: `node tools/run-tests.js --only <part of the file name>`.
- Tests use a stand-in for Firebase. Never test against live data.
- Add a test for every fix. Do not weaken or delete a test to make it pass.
- Report results as they are, failures included.

## Release

- A merge into `main` releases the website by itself once all tests pass.
- Ask the owner before each push, merge and release, unless the request already says so. An approval counts only in the chat where it was given.
- Merge one pull request at a time and wait until it is live.
- After a release, open the live site and check the version.
- A website release does not publish Firestore rules. Tell the owner when they change.
- Ask before changing sign-in, permissions, database rules, prices or payment steps.

## The app

- Improve what exists; add no new module unless the owner asks for one.
- Content must not fade, flash or jump after a click.
- New text needs every language the app offers.
- Tax rules carry their start date, so earlier periods keep the rule of their time.
- Use sample data only in tests, pictures and examples.

## This repository is public

Keep commits, pull requests, tests and comments neutral. No customer names, private details, keys, passwords or internal reports.

## When you finish

Leave the owner a short note: what was asked, what is done, branch and pull request, version, test results, whether it is live, and what is still open.
