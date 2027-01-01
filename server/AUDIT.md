# The history that the server writes

Each posting, approval, month lock, automatic entry, test of a connection and export writes one line under
`companies/{id}/events`, in the same database step as the change. If the line cannot be written, the change is not stored.

| Need | How |
|---|---|
| Only adding | The database rules let nobody change or remove a line. The server code only creates lines. |
| Who may read | People who can edit the company. People who may only look cannot. |
| Own reference | The line has its own number and mark. The number of the entry stands in `ref`. |
| Finding changes | Lines are numbered without a gap and each carries the mark (SHA-256) of the one before. `checkHistory` and a nightly run compare all of them with `audit/head`. |
| How long | `keep` holds the first day on which a line may go: ten years after it was written, never under eight. Nothing is removed unless an outside store holds a copy. |
| Taking out | `askExport`, `decideExport`, `takeExport`. With the rule of two people another person has to agree. A file can be taken once, within a day. |
| Alert | `serverStatus/audit` counts failures. The log holds the word `AUDIT-ALERT`, so an alert can be set on it in Google Cloud. |
| Older history | The history inside the app stays as it is and stays readable. Lines of the app and lines of the server are kept apart by `src`. |

**What this does not do:** somebody with owner rights in the Firebase project can still change stored data and could also work out
new marks for all later lines. To rule that out, copies have to go to a store that even the owner cannot change for a set time.

## Outside store (not set up)

`functions/audit.js` has `setSink({ id, put(companyId, lines) })`. `put` has to answer with a reference, and only after the lines are
stored for good. The nightly run then copies new lines and only then marks them as copied.

A store that fits is, for example, a Cloud Storage bucket with a **locked** retention policy in another project. It costs money, and a
locked policy cannot be taken back or shortened. That is the owner's decision. Nothing of it is switched on here.
