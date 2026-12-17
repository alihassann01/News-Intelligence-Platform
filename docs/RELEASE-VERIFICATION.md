# News Intelligence Platform

**SEL-311 Software Construction · Project report and release verification**

Bahria University, H-11 Campus · BSE-5 (Morning) · Team Muskeeters

| Member | Roll number |
| --- | --- |
| Ali Hassan | 09-131242-017 |
| Muhammad Zakir | 09-131242-071 |

[GitHub repository](https://github.com/alihassann01/News-Intelligence-Platform) · [Implementation plan](../project-design/06-Implementation-Plan.md) · [SRS](../project-design/05-Software-Requirements-Specification.pdf) · [SDS](../project-design/02-Software-Design-Specification.pdf)

## Problem and users

News coverage of one event often appears as unrelated articles. Early figures can change, and syndicated versions can make one source look like several. The platform groups reports into a story, retains the timeline and article versions, compares sourced claims, and explains its automatic support scores.

A Reader browses, flags claims, and follows stories or topics. A Fact-Checker reviews flags and conflicts and publishes a value-specific verdict with evidence. An Admin appoints roles and manages sources and ingestion. The API authorizes writes using the current account role.

## Architecture and software construction

React renders the feed, timeline, comparisons, review queue, and notification inbox. Express defines the HTTP and Socket.IO boundaries. Ingestion, claims, review, and outbox services apply application rules. Mongoose models persist state in MongoDB. Transaction-backed writes protect the links between article, version, claim, and outbox event. The notification worker delivers one row per recipient and event, then emits IDs so clients can refresh trusted data from the API.

| Concept | Where it appears |
| --- | --- |
| Encapsulation | `flagClaim` in `server/src/services/claimFlagging.js` owns quota and flag persistence so the controller handles request validation and response only. |
| Collections and iteration | `compareObservations` in `server/src/services/claimComparison.js` groups comparable values in maps and counts each independent origin once. |
| Inheritance and polymorphism | RSS, JSON, and manual adapters extend `SourceAdapter` in `server/src/services/sourceAdapters.js`. Ingestion calls `adapter.fetchArticles()` through that shared contract. |
| Error handling | `server/src/middleware/errorHandler.js` turns domain and input errors into stable HTTP responses. Transactional failures roll back state. |
| Cohesion and coupling | Routes delegate to services. Follows and notifications use event IDs and story IDs. They do not duplicate comparison or verdict logic. |

A Story relates to many Articles, an Article has many ArticleVersions, and observations link claims to versions and sources. ClaimReview stores immutable decisions. Follow tracks a user’s story or topic preference. OutboxEvent and Notification connect committed changes with their recipients. The complete architecture, class, and data diagrams are in the [SDS](../project-design/02-Software-Design-Specification.pdf).

### Refactoring example

The original flag controller computed the daily limit by filtering flags on the chosen claim. Splitting validation from transactional persistence fixed the cross-claim quota and made duplicate requests predictable. The excerpts below show the change in responsibility. [Before and after commit](https://github.com/alihassann01/News-Intelligence-Platform/commit/58ef9b6)

**Before · controller filtered the embedded list**

```javascript
const since = new Date();
since.setHours(0, 0, 0, 0);
const userFlagsToday = claim.flags
  ? claim.flags.filter(
      (f) =>
        f.user.toString() === req.user._id.toString() &&
        new Date(f.flaggedAt) >= since
    ).length
  : 0;
```

**After · controller delegates the operation**

```javascript
const flagCount = await flagClaim(req.params.id, req.user._id, reason.trim());
res.json({ message: 'Claim flagged successfully', flagCount });
```

The service reserves one slot in the user's UTC quota, enforces uniqueness by user and claim, saves the flag, and increments the count in a single transaction.

## v1.1.0 verification

The [tagged rollout](https://github.com/alihassann01/News-Intelligence-Platform/tree/v1.1.0) is commit ba48838. It adds guest Stories browsing and the two-stage Hall of Fame editorial workflow.

| Check | Verified result |
| --- | --- |
| Backend unit and integration tests | 164 passed across 16 suites on temporary MongoDB databases. |
| Client | Lint and production build passed. |
| Browser workflow | Isolated browser testing covered Admin approval, private editing, and Fact-Checker publication. The scheduled Gemini workflow was tested with mocked responses. |
| Live browser | The [deployed Stories feed](https://news-intelligence-platform-1-ic4f.onrender.com/stories) loaded without a session. Hall of Fame redirected the same visitor to sign-in. |
| API and notifications | [Deployed readiness](https://news-intelligence-platform-518w.onrender.com/api/ready) returned 200. Isolated WebSocket checks verified authenticated, role-targeted delivery and a single durable notification. |
| Performance | Local benchmark with 1,000 stories returned 16 ms p95 for the feed and 145 ms p95 for article processing over 30 samples. |

The original release checks below document the v1.0 baseline.

## Executed acceptance cases

The release regression run passed 154 tests across 15 Jest suites. Frontend lint and production build passed. The checks ran on Windows on 16 December 2026 with a temporary MongoDB replica set unless noted. Earlier milestone evidence and its commits are in the [progress log](../PROGRESS_LOG.md).

| Case and input | Expected | Actual and evidence |
| --- | --- | --- |
| Register with invalid data | Validation error | 400 in auth route tests. |
| Register while supplying a privileged role | Reader-only policy enforced | Privileged requests rejected in auth route tests. |
| Submit wrong sign-in credentials | Sign-in denied | 401 in auth route tests. |
| Send malformed JSON | Clear validation error | 400 with a generic parser response in health route tests. |
| Request readiness without MongoDB | Unavailable | 503 in health route test. |
| Request readiness with standalone MongoDB | Unavailable | 503 on a writable standalone MongoDB instance. |
| Start with a fresh replica-set database | Available | 200 for liveness and readiness in the clean-install smoke test. |
| Run the migration CLI without `--apply` on a fresh database | Read-only inventory | Zero candidates and no new collections in the clean-install smoke test. |
| Replay an older canonical URL variant | Preserve article identity | Migration repaired the lookup and kept the article ID. |
| Present two legacy URLs that normalize to one key | Refuse automatic merge | Migration reported a blocker and performed zero writes. |
| Replay unchanged legacy article evidence | Backfill safely and preserve history | Existing version and claim IDs remained, observations appeared, and no outbox event was created. |
| Import the same article twice | No duplicate article or article event | One save followed by a skip in notification route tests. |
| Combine ratings of 80 and 60 plus a syndicated copy | Automatic score 68 | Claim comparison tests and Riverside browser walkthrough showed 68. |
| Receive a later same-origin correction | Retain earlier report and show correction | Riverside browser showed both counts and the correction. |
| Flag six different claims on the same UTC day | First five accepted | Concurrent claim test returned five 200 responses and one 429. |
| Submit the same flag twice at once | Count one flag | Concurrent route test returned 200 and 409, and count stayed at one. |
| Publish as a Reader or Admin | Verdict denied | 403 for both roles in claim route tests. |
| Save two competing comparison decisions | Reject the stale write | One 200 and one 409; stored history kept the decision. |
| Follow the story and topic and publish one verdict | One notification; open story updates | Two Chrome profiles showed score 100 and unread count 1 after the verdict. |
| Disconnect Socket.IO and publish a second verdict | REST catch-up on reconnect | The missed verdict appeared after reconnect, with correct unread count. |
| Open a socket with an invalid or expired token | Deny or disconnect | Invalid connection rejected and short-lived token disconnected at expiry. |
| Use the story page at 360 px | Fit viewport and operate a follow control by keyboard | Chrome showed no horizontal overflow. Space unfollowed and refollowed the story. |
| Read one notification and then read all | Unread badge reflects both actions | Two-browser walkthrough and private notification API tests passed. |

## Performance and limits

Run `npm.cmd run bench:release` from `server/`. The fixture uses 1,000 stories with 500 eligible clustering candidates, one warm-up, and 30 samples. It runs on an Intel Core i5-8350U with Node v26.15.0 and a one-node MongoDB replica set. The story feed measured **33 ms p95** and single-item processing measured **244 ms p95**, excluding external fetching. The measured browser verdict and badge update appeared after **934 ms** with the default one-second outbox poll. This was a local two-session observation, with timing starting at verdict submission.

Automatic comparison requires matching normalized subject, metric, reference date, and unit. Paraphrases may need review. Live delivery was verified with a single API instance. The migration was rehearsed against representative legacy fixtures. Run the dry audit against a restored deployment copy before rollout.

## Defects and changes

The [bug log](../BUG_LOG.md) records symptoms, causes, fixes, and verification. Examples include role escalation at signup, partial ingestion on retry, per-claim flag quotas, legacy URL aliases, and missing legacy observations. [Authentication fix](https://github.com/alihassann01/News-Intelligence-Platform/pull/11) · [Ingestion fix](https://github.com/alihassann01/News-Intelligence-Platform/pull/12) · [Flag fix](https://github.com/alihassann01/News-Intelligence-Platform/commit/58ef9b6) · [Migration fixes](https://github.com/alihassann01/News-Intelligence-Platform/commit/e47e33c)

## Screens and prototype comparison

The [interactive design source](../project-design/04-Interactive-Prototype.html) contains the seven prototype screens. The running implementation keeps the timeline, claim values, review queue, and notifications. It places claim comparison directly on the story detail page, uses a topic-filter control for topic follows, and shows read status and counts in a separate Notifications page. The production navigation uses blue styling and shows authenticated role-specific actions.

![Riverside story in the running application at 360 px](screenshots/riverside-mobile.png)

## Contributions and version control

| Member | Visible work in repository history |
| --- | --- |
| Ali Hassan | Backend foundation, ingestion, claims and review, and the current implementation and release work across M1–M5. |
| Muhammad Zakir | Frontend foundation, auth screens, and story feed and detail work visible in the early feature branches and progress log. |

The history at readiness commit `71d3174` contains 44 non-merge commits under the recorded Ali aliases and 24 under the recorded Zakir aliases. These are Git author counts at that snapshot. Milestone PRs [#11](https://github.com/alihassann01/News-Intelligence-Platform/pull/11), [#12](https://github.com/alihassann01/News-Intelligence-Platform/pull/12), [#13](https://github.com/alihassann01/News-Intelligence-Platform/pull/13), and [#14](https://github.com/alihassann01/News-Intelligence-Platform/pull/14) are merged. Use the PR history for individual review records. Instructor collaborator access was unavailable to verify during this release check.

## Handoff

Use the [README](../README.md) for clean installation, MongoDB replica-set setup, migrations, and the local verification commands. Keep the original data backup and validate a restored copy before running a migration. The source snapshot and accompanying PDFs form the local handoff. The accepted M5 commit was tagged [v1.0](https://github.com/alihassann01/News-Intelligence-Platform/tree/v1.0) at 37b0634. The updated submission uses [v1.1.0](https://github.com/alihassann01/News-Intelligence-Platform/tree/v1.1.0) at ba48838.
