# Bug Log

This document tracks bugs found during development, their causes, and their fixes.

---

## Bug #1: Health check URL returned "Cannot GET /health"

**Date:** December 9, 2026
**Reported by:** Ali Hassan
**Severity:** Low
**Status:** FIXED (no code change needed)

### Description
Opening `http://localhost:5000/health` in the browser showed "Cannot GET /health" even though the server was running and connected to MongoDB.

### Root Cause
The health route is registered at `/api/health` in `server/src/app.js`. The request used the wrong path.

### Fix
Requested the correct URL `http://localhost:5000/api/health`. No source code change required.

### Lessons Learned
- Always check the API spec for the exact route path before testing.

---

## Bug #2: Jest coverage thresholds were not enforced

**Date:** December 9, 2026
**Reported by:** Ali Hassan
**Severity:** Medium
**Status:** FIXED

### Description
Running `npm test -- --coverage` did not fail when coverage was below 70%.

### Root Cause
Typo in `server/jest.config.js`: `coverageThresholds` (plural) instead of `coverageThreshold` (singular).

### Fix
Renamed the option to `coverageThreshold` in `jest.config.js`.

### Fixing Commit
[739e62e](https://github.com/alihassann01/News-Intelligence-Platform/commit/739e62e)

---

## Bug #3: node_modules was committed to the repository

**Date:** December 9, 2026
**Reported by:** Ali Hassan
**Severity:** High
**Status:** FIXED

### Description
`server/node_modules/` was committed to Git, bloating the repository.

### Root Cause
Dependencies were installed before `.gitignore` was created.

### Fix
```
git rm -r --cached server/node_modules/
```

### Fixing Commit
[811c573](https://github.com/alihassann01/News-Intelligence-Platform/commit/811c573)

---

## Bug #4: MongoDB driver handshake fails under Jest (empty client metadata)

**Date:** December 10, 2026
**Reported by:** Ali Hassan
**Severity:** High
**Status:** FIXED

### Description
All route tests failed with `MongooseServerSelectionError: Missing required sub-document 'driver' in the client metadata document` when using `mongodb-memory-server`.

### Root Cause
Starting with `mongodb` driver 7.6+, the client metadata handshake is built using `await import('os')`. Jest runs specs in a vm sandbox that rejects dynamic imports, so the metadata document goes out as `{}`. The server refuses the connection. Outside Jest the import works fine.

Reference: [Automattic/mongoose#16596](https://github.com/Automattic/mongoose/issues/16596)

### Fix
Pass the `os` module explicitly via `runtimeAdapters` in `mongoose.connect`:
```javascript
const os = require('os');
await mongoose.connect(uri, { runtimeAdapters: { os } });
```
Applied in `server/tests/db.js`.

### Fixing Commit
[d610190](https://github.com/alihassann01/News-Intelligence-Platform/commit/d610190)

---

## Bug #5: Mongoose 9 async pre-save hook crashes with "next is not a function"

**Date:** December 10, 2026
**Reported by:** Ali Hassan
**Severity:** High
**Status:** FIXED

### Description
Every signup request returned 500. The error was `TypeError: next is not a function` thrown inside the User model's bcrypt pre-save hook.

### Root Cause
In Mongoose 9, async `pre('save')` hooks do not receive a `next` callback. Calling `next()` or `next(err)` throws because the argument is `undefined`.

### Fix
Removed the `next` parameter. The async hook now simply returns or throws:
```javascript
// Before (broken in Mongoose 9)
userSchema.pre('save', async function (next) {
  ...
  next();
});

// After (correct)
userSchema.pre('save', async function () {
  ...
  // just return or throw — Mongoose handles it
});
```

### Fixing Commit
[d610190](https://github.com/alihassann01/News-Intelligence-Platform/commit/d610190)

---

## Bug #6: Story grouper duplicate-article check always fails (ObjectId reference comparison)

**Date:** December 13, 2026
**Reported by:** Ali Hassan (audit)
**Severity:** Medium
**Status:** FIXED in M2 (local, awaiting commit)

### Description
On every ingest, the same article was being added to its story's `articles` array multiple times. Re-ingesting the same source would cause the array to grow indefinitely.

### Root Cause
`story.articles.includes(article._id)` performs a strict reference (`===`) comparison. Mongoose ObjectIds are objects, so two ObjectIds with the same value are never `===` equal. The check always returned `false`, so the article was always pushed again.

### M2 fix
Story linking now uses an atomic MongoDB set update keyed by the article ID. Repairing a legacy article preserves its existing story relationship without appending a duplicate. Verified on a temporary replica set.

---

## Bug #7: Ingestion batch errors were silently swallowed

**Date:** December 13, 2026
**Reported by:** Ali Hassan (audit)
**Severity:** Low
**Status:** FIXED

### Description
When an individual article failed to process during ingestion, the error was caught and `summary.errors` was incremented but nothing was logged. Failed articles were impossible to debug.

### Fix
Added a `console.error` log in the catch block:
```javascript
console.error(`[ingestSource] Failed to process article "${item.url}":`, err.message);
```

### Fixed In
`server/src/services/ingestionService.js` — post Week 4 audit

---

## Bug #8: Error handler logged full stack traces in production

**Date:** December 13, 2026
**Reported by:** Ali Hassan (audit)
**Severity:** Medium
**Status:** FIXED

### Description
`console.error(err)` in the error handler logged the full error object (including stack trace) regardless of `NODE_ENV`. This leaks internal implementation details in production logs.

### Fix
The M1 handler logs a generic failure with a status and error category. Client responses for unexpected failures use a generic message without a stack trace.

### Fixed In
`server/src/middleware/errorHandler.js` — post Week 4 audit

---

## Bug #9: Dead import in claimController (ForbiddenError never used)

**Date:** December 13, 2026
**Reported by:** Ali Hassan (audit)
**Severity:** Low
**Status:** FIXED

### Description
`claimController.js` imported `ForbiddenError` from the errors utility but never used it. Role enforcement is handled by the `authorize` middleware, not the controller.

### Fix
Removed `ForbiddenError` from the import.

### Fixed In
`server/src/controllers/claimController.js` — post Week 4 audit

---

## M1 findings (16 December 2026)

The five fixes below passed local verification and were merged in [PR #11](https://github.com/alihassann01/News-Intelligence-Platform/pull/11).

| ID and issue | How found and cause | Fix and verification |
|--------------|----------------------|----------------------|
| **#10 Privileged role selection at signup** | Code review and auth route tests showed signup accepted the Fact-Checker role. Verdict permissions also included Admins. | Signup always creates a Reader and rejects privileged role requests. The verdict route checks for an appointed Fact-Checker. Auth and claims tests passed. |
| **#11 Admin bootstrap used a default password and printed credentials** | Review of the seed script and README showed a built-in password, password logging, and inconsistent variable names. | Require explicit seed settings and keep credentials out of output. Temporary database checks covered creation, repeat runs, missing configuration, and rejection of an existing Reader email. |
| **#12 API input errors could surface as server failures** | Review of the request handling showed that invalid IDs and malformed request bodies could reach database queries or bypass the intended error mapping. | Validate request shape and IDs at the boundary. Map malformed JSON to 400 and large bodies to 413. Return generic unexpected errors. API regression tests passed. |
| **#13 Expired sessions and direct story links lost the intended page** | The previous client used a request interceptor only and always navigated home after login. | Handle 401 responses for the active session, guard protected routes, and preserve the original story URL through authentication. Browser checks with simulated API responses passed for expiry, redirects and logout. |
| **#14 Story search interpreted input as a regular expression** | Controller review found user search text sent directly as a MongoDB regex. | Escape punctuation and enforce search and pagination bounds. A regression test distinguishes a title with literal parentheses from similar titles. |

## M2 ingestion fixes

### Bug #16: Retrying ingestion could skip partially processed articles

The service inserted an article before linking its story and claims. A retry skipped a URL that was already present even when processing had stopped partway through. Article, revision, story and claim changes now commit in one transaction. A failed claim write rolls back the article, and replay can repair legacy rows without revisions. Verified with an injected failure and retry on a temporary replica set. [Fixing commit](https://github.com/alihassann01/News-Intelligence-Platform/commit/06ae07e)

## M3 fixes

### Bug #15: Flag limit was per claim instead of per user

The flag service stores unique user/claim flags and increments a per-user UTC quota in the same transaction. Tests cover the sixth flag across claims, concurrent submissions, duplicate prevention, and the midnight reset.

Before M3, the controller filtered `claim.flags` by user and server-local day. The new service uses a dated `FlagQuota` row and a unique user/claim index, then creates the flag and increments the claim count transactionally. The previous and updated code are available in the [flag quota fix](https://github.com/alihassann01/News-Intelligence-Platform/commit/58ef9b6).

### Bug #17: Frontend lint failed

The M1 lint run reported nine errors and one warning. I4 added StoryCard prop validation, leaving one provider prop validation error and one Fast Refresh warning in AuthContext. M3 validates the provider props and moves the shared context and hook into their own module. Frontend lint passes without warnings.

## M5 migration fixes

### Bug #18: Legacy article URL fragments could hide an existing article

**Reproduction.** Store an old article at `https://example.test/report#feed` without a canonical URL. Look up `https://example.test/report` through the normal ingestion lookup. The existing article is missed.

**Fix and verification.** The migration writes the canonical URL on the existing article ID. Before writing, it reports canonical collisions as blockers for operator review. A temporary replica-set test covers the missed lookup, migration, successful lookup of the same ID, and failure to modify a colliding pair. [Fixing commit](https://github.com/alihassann01/News-Intelligence-Platform/commit/e47e33c)

### Bug #19: An unchanged versioned article could not recover missing claim evidence

**Reproduction.** Create an older article with a saved version and no version-linked claim observations. Replaying the same article through ingestion takes the duplicate skip path.

**Fix and verification.** The migration extracts missing observations directly from each stored version and records an evidence schema version. It retains existing observations and legacy claims. The replica-set test verifies that unprocessed versions acquire observations, subsequent runs skip processed versions, and historical replay writes no notification events. [Fixing commit](https://github.com/alihassann01/News-Intelligence-Platform/commit/e47e33c)

## Review queue performance

### Bug #20: Loading the review queue queried each story separately

The queue read observations, related documents, and review history separately for every story with observations, then paginated the combined results. Adding more feeds increased database round trips even when the queue had few items. The queue now loads candidate observations and reviewed comparison IDs in batches. It still compares the eligible observations before pagination.

## Deployment issues resolved

### Bug #21: A second local backend could not bind port 5000

Starting another API process while a previous instance remained active caused Nodemon to report a bind failure. The active listener was identified and the duplicate instance stopped. Restarting a single API process restored a 200 health response and let the editorial worker complete a live screening. The resolution was operational.

### Bug #22: The hosted frontend could not submit login

Browser DevTools reported a CORS preflight error. An OPTIONS request from the public frontend confirmed the backend response lacked the matching origin header. The Render backend's `CORS_ORIGINS` was set to the deployed frontend origin. A later signed-out browser successfully loaded Stories through that same cross-origin API. The resolution was a Render environment setting.

## Summary

- **Total logged:** 22
- **Resolved or verified locally:** 22
- **Open among logged bugs:** 0
- **Hosting limitation:** Free Render instances can pause scheduled ingestion and editorial work while the API is idle.
