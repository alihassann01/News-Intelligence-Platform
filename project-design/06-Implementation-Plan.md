# News Intelligence Platform implementation plan

This plan extends the existing React, Express, and MongoDB application. Use the [SRS](05-Software-Requirements-Specification.pdf) for acceptance criteria, the [SDS](02-Software-Design-Specification.pdf) for the target architecture, and the [prototype](04-Interactive-Prototype.html) for UI flow. This file is the working backlog. Check off an item after its PR and acceptance evidence are available.

## Starting point

| Existing work | How to build on it |
| --- | --- |
| Express app, authentication middleware, User model, JWT and bcrypt | Keep the routes and core implementation. Correct role assignment, validation, session defaults, and seed behavior in place. |
| RSS parser, ingestion service, Article and Story models, search and pagination | Wrap the existing parser in the RSS adapter. Improve the existing ingestion and clustering services incrementally. Preserve existing IDs and story URLs. |
| Claim extraction, conflict detection, flag and verdict routes | Keep the public route shapes where practical. Replace incorrect rule internals behind the service and preserve existing records for migration. |
| React auth context, navigation, feed, detail, and profile | Extend the current pages and API client. Add shared authorization and UI states as features reach them. |
| Zakir’s Week 4 branch at `c29db3c` | Use its claims API client, ClaimCard and story integration. Correct the review dashboard’s first-page limit, swallowed errors, and stale state before treating it as finished. |
| Local changes on `fix/post-week4-audit` | Preserve the seven existing edits. Review the patch by concern and carry proven changes into feature PRs with regression coverage. Verify the populated article ID edge case before accepting the duplicate-link change. |
| Jest, Supertest, lockfiles and project logs | Reuse the test harness. Add replica-set fixtures only where transaction behavior needs exercising. Extend the existing bug and progress logs. |

At planning time local `main` points to `100f541`. The last audit run recorded 80 passing backend tests and a successful frontend build. Frontend lint reported 11 errors and one warning. Re-run the checks on the branch used for the first PR and record the starting results. Treat the Week 4 frontend as an integration dependency for claim UI, while backend role work can proceed from `main`.

## Decisions to use during implementation

- An observation belongs to one article version. A claim group contains comparable observations. Each distinct normalized value in that group has a stable value ID. A conflict decision addresses a pair of observations or values. A verdict addresses one value explicitly. UI cards and API responses carry both the group and value IDs.
- New accounts are Readers. Admins grant roles, and only Fact-Checkers issue verdicts. Reader and Fact-Checker capabilities include flagging and following. Signed-in Admins can read stories and manage the system. Use a two-hour JWT default and authorize protected requests with the current database role.
- Keep the existing auth, stories, sources, flag and verdict route paths. Add the SDS routes as needed. Update the client and tests in the same PR as a breaking response or permission change. Publish target request and response examples in `docs/API.md` as each feature lands.
- Use the SRS defaults of 72 hours and 0.40 for story matching, 0.60 for claim matching, and 0.90 for same-source duplicate candidates. Store configurable rule defaults in one place. Use publication time for clustering, activity time for feed order, and UTC for stored times and quota boundaries.
- Use one deterministic development story about Riverside District. Northbank Wire and Civic Desk independently report 24 households, an explicitly syndicated copy adds no new origin, and Harbor Bulletin revises its figure from 34 to 31. Keep the source delivery clock injectable so replaying the fixture produces the same result. Do calculations from full precision and round once at the end.

## Delivery sequence

```mermaid
flowchart LR
  A["M0 Baseline"] --> B["M1 Roles and validation"]
  A --> C["M2 Ingestion and story timeline"]
  B --> D["M3 Claims and review"]
  C --> D
  C --> E["M4 Following and live updates"]
  D --> E
  E --> F["M5 Release checks"]
```

Ali owns all remaining backend, frontend, testing, and release work. Keep the completed Week 4 frontend and its original attribution in Git. UI work can use fixtures once the endpoint contract is defined. Before merging, review the diff, rerun its checks, and validate the feature against real local APIs. Zakir reviews and can merge Ali's pull requests. Record completed reviews in GitHub.

### M0 · Establish the baseline

| Work item | Owner | Acceptance |
| --- | --- | --- |
| [ ] **B1. Record baseline and branches** | Ali | Record commit, commands and test results in the progress log. Inspect the audit diff and Week 4 branch separately. Create feature work from a clean checkout or worktree without discarding local changes. |
| [ ] **B2. Use one reproducible setup** | Ali | Document the supported Node.js version and local or Atlas MongoDB replica-set setup. Use existing lockfiles with `npm ci`. Keep seed fixtures in a dedicated test/demo database. Keep real credentials out of logs, fixtures and Git. |
| [ ] **B3. Establish frontend and review baseline** | Ali | Run lint and build. Isolate lint cleanup from feature changes where practical. Define the response shapes for story summaries, claim values, errors and queue pagination. |

M1 was merged into main in PR #11. A1 through A3 are delivered. A4 provides a read-only inventory command tested against fixture accounts. Review the deployment database and approved role assignments before rollout. Verification passed 88 backend tests, the production build, and browser checks against the built UI with simulated API responses. M2 passed 130 backend tests and merged into main in PR #12. M3 merged into main in PR #13. The full suite passed 144 backend tests across 13 suites. The production frontend build and lint passed. The Riverside gate passed in Chrome against the API and a temporary replica set, including Reader flagging and a persisted Fact-Checker verdict with evidence.

### M1 · Secure the existing workflows

| Work item | Owner | Implementation and acceptance |
| --- | --- | --- |
| [ ] **A1. Secure signup and admin seeding** · FR-01, FR-03 | Ali | Accept public Reader signup only. Reject privileged role assignment, require explicit seed settings and remove password output. Align README and env examples with the script. Update role tests to use genuinely assigned fixture accounts. |
| [ ] **A2. Match session and error contracts** · FR-02, FR-03, FR-20 | Ali | Set two-hour JWT default. Validate body types, identifiers and bounds before queries. Map malformed input, auth failures and conflicts to the documented statuses and redact unexpected errors. Configure browser origins and throttling. Keep `GET /api/health` available for liveness. |
| [ ] **A3. Coordinate auth in the React app** · FR-01–03 | Ali | Remove role selection from signup, guard role-specific routes and navigation, and handle logout and expired sessions. Update the stories client in the same integration PR that makes story and claim reads authenticated. Verify linked story URLs still work after signing in. |
| [ ] **A4. Review existing privileged accounts** · FR-03 | Ali | Prepare an inventory for Admin review. Confirm legitimately appointed reviewers and define how to invalidate old privilege-bearing sessions at rollout. Apply any real account or credential change only through that rollout. |

**Gate.** Reader cannot self-promote or publish a verdict. Admin can appoint a reviewer and cannot self-demote. A Fact-Checker can reach the existing authorized workflow. Invalid inputs return clear responses. Signup, login, profile and sign-out still work in the browser.

### M2 · Make ingestion and story browsing reliable

| Work item | Owner | Implementation and acceptance |
| --- | --- | --- |
| [ ] **I1. Add source adapters and admin contract** · FR-04–06, FR-20–21 | Ali | Wrap the existing RSS parser. Add the documented JSON format and manual adapter behind `fetchArticles()`. Validate source URLs and normalized article inputs. Support rating and origin group edits. Use controlled fixture inputs for adapter tests. |
| [ ] **I2. Make the pipeline resumable** · FR-07 | Ali | Add canonical identity, material fingerprint, article revision and processing state. Use unique keys, atomic relationship writes and transactions for linked records. Use a recoverable source lease for overlapping runs. Report successful, skipped and failed items at run level. Restart after an injected mid-item failure and verify one completed record set. |
| [ ] **I3. Improve clustering and feed order** · FR-08–09 | Ali | Replace first-match keyword counting with best-match Jaccard over unique terms and publication time. Add stable tie-breaking, topic and last activity. Use one consistent story linkage strategy with compatibility for existing references. Return older articles and revisions in timeline order. |
| [ ] **I4. Wire source tools, feed and timeline** · FR-04–09, FR-21 | Ali | Extend StoryFeed and StoryDetail with topic filtering, activity sort and timeline states. Add Admin source/rating controls, run status and manual import access for authorized roles. Cancel stale fetches and show actionable errors and empty states. |
| [ ] **I5. Turn on scheduled ingestion** · FR-05, FR-21 | Ali | Call the same service from the scheduler and manual entry points. Use a configurable 15-minute default. A disabled or failed source leaves other sources able to finish. Record sanitized run outcomes and provide a safe test interval. |

**Gate.** Replaying RSS and JSON fixtures plus a manual item gives a stable timeline. Repeated ingestion skips unchanged data, a material revision keeps its original version, and a failed source does not stop the others. The existing story feed remains usable.

### M3 · Ship claim comparison and human review

| Work item | Owner | Implementation and acceptance |
| --- | --- | --- |
| [x] **C1. Add sourced observations and stable values** · FR-10–11 | Ali | Keep useful extraction rules as a baseline. Normalize excerpts, units, dates, entity, metric and reference period. Group only comparable observations. Preserve raw excerpt and source. Leave uncertain comparisons pending. Compute pair conflicts in either arrival order and show same-origin corrections on the timeline. |
| [x] **C2. Calculate explainable scores** · FR-12 | Ali | Calculate automatic support by value and independent origin, including Unscored. Return inputs, automatic score and effective verdict score separately. Recompute after relevant evidence, source rating and verdict changes. The fixture with ratings 80 and 60 yields 68 and its syndicated copy adds no credit. |
| [x] **C3. Fix flag persistence and add the review queue** · FR-13–14 | Ali | Extract quota and flag persistence from the controller into a review service. Store daily quota and unique user/claim flags transactionally. Return oldest-first paginated queue and retain conflict decision history. Verify repeat sends, the sixth flag on another claim, concurrent writes, UTC reset and competing review decisions. Capture real before/after code for the report. |
| [x] **C4. Publish value-specific verdict history** · FR-15 | Ali | Keep the existing verdict route and require a stable value ID, verdict, evidence URL and note. Store immutable reviewer, value and timestamp history. Handle stale writes and keep old evidence visible. Only Fact-Checkers may publish. |
| [x] **C5. Integrate and finish Week 4 UI** · FR-10–15 | Ali | Extend the existing story view and Fact-Check Dashboard with source-by-source comparisons, score explanations, flag reasons, and verdict forms tied to a value. Load pending reviews from a paginated queue endpoint. Handle empty, failed, stale, and protected states. |

**Gate.** The Riverside timeline, independent sources, candidate conflict, correction and score are visible. A Reader submits a real flag. A Fact-Checker reviews the matching item, selects the value, attaches evidence, and publishes a verdict. Refreshing preserves the decision and score explanation.

Automatic matching uses a single supported measurement and an exact normalized subject, metric phrase, unit, and ISO reference date. Paraphrases and unsupported statements may need manual triage. The review queue currently recomputes candidates from stored observations before pagination, so performance with a large evidence history remains to be measured.

### M4 · Add follows, notifications and live behavior

| Work item | Owner | Implementation and acceptance |
| --- | --- | --- |
| [x] **L1. Store story and topic follows** · FR-16 | Ali | Use unique ownership keys, list your own follows, and make repeat follow/unfollow operations safe. |
| [x] **L2. Persist notifications through the outbox** · FR-17–18 | Ali | Emit durable events after meaningful article, conflict or verdict changes. Deduplicate recipients across overlapping follows and worker retries. Add paginated list, unread count, and read-one/read-all endpoints. Scope each mutation to the signed-in user. |
| [x] **L3. Connect Socket.IO and recover on reconnect** · FR-19 | Ali | Authenticate socket joins and emit IDs only after data commits. In the browser, refetch affected views and use REST catch-up on reconnect. Check role or session expiration, missed updates, duplicate events and focus behavior. |
| [x] **L4. Integrate following and notifications UI** · FR-16–19 | Ali | Connect follow/unfollow actions, unread badge, notifications view, read controls and story deep links. Present a clear disconnected or retry state. |

**Gate.** In two signed-in browsers, an evidence-backed verdict appears without a refresh and produces one notification for a user following through both story and topic. After disconnecting and reconnecting, the user sees missed updates and the correct unread state.

The gate passed in two isolated Chrome profiles against a temporary MongoDB replica set. One user followed both the Riverside story and topic. The verdict and badge updated in the open story, with one notification. Blocking the live connection missed the next verdict; reconnecting recovered it through REST. Socket checks rejected an invalid token and disconnected a short-lived session at expiry. The current deployment uses one API instance for live delivery.

### M5 · Verify, migrate and submit

| Work item | Owner | Acceptance |
| --- | --- | --- |
| [x] **R1. Validate migration and recovery** · NFR-05–06 | Ali | Test data changes on a representative copy. Inventory duplicate URLs and incompatible legacy fields before adding indexes. Backfill additive fields in batches with dry-run counts and resumable progress. Preserve user, story and article IDs. Reprocess representative legacy stories and reconcile counts and links. |
| [x] **R2. Verify browser UX and release checks** · NFR-01–04, NFR-07 | Ali | Run Jest/Supertest, frontend lint/build, API integration tests and the two-browser demo. Check keyboard, 360 px and desktop views, permissions, reconnect, readiness on a clean setup, and documented performance fixtures. Record actual timings; distinguish external fetch latency from processing time. |
| [ ] **R3. Finish evidence and handoff** · NFR-08 | Ali | Complete the test table, bug log, before/after refactoring, README/database setup and screenshots compared with the prototype. Include the instructor’s design-tool link, check collaborator access, and record completed contributions and any reviews actually performed. Package the final PDFs, source and setup materials. Tag the accepted release `v1.0`. |

The migration rehearsal and release verification passed. The [release report](../docs/RELEASE-VERIFICATION.md) records the test table, fixture timings, and handoff evidence. The release tag follows acceptance on main. Instructor collaborator access is pending independent verification.

## Existing data and rollout

1. Add fields and indexes behind existing readers where possible. Read old and new formats during the transition. Use compatibility serializers so the frontend can still render legacy story and claim records.
2. Carry forward known data. Keep the existing 0–1 source rating in storage and convert to 0–100 at the display and scoring boundary. Flag out-of-range values during the audit. Keep legacy verdicts on their original claims pending an evidence-backed review.
3. Reprocess articles from stored input or controlled copies in a separate environment. Check duplicate URLs, relationship counts and links before enforcing uniqueness. Introduce new write paths only after the dry run and rollback verification.
4. Keep the scheduler and outbox worker disabled during backfill. Enable them after validation so historical imports do not generate follower notifications. For rollback, pause background processing, restore the prior application and compatible config, and use a validated backup if recovery requires data restoration.

## Acceptance evidence to collect

The release test table records input, expected outcome, actual outcome, date and the relevant PR or commit. The cases below are planned. Record results when executed.

| Area | Cases |
| --- | --- |
| Accounts | Invalid email/password, wrong login, self-assigned role rejection, authorized promotion, expired private route, Reader and Admin verdict rejection. |
| Sources and retries | Disabled source, unreachable source alongside a working one, wrong feed format, duplicate delivery, material revision, injected mid-write failure and replay, overlapping runs. |
| Story and claim logic | 72-hour and Jaccard threshold boundaries, feed activity sort, chronologically ordered correction, equivalent units, different reference periods, reversed arrival order, syndicated origin, automatic 68/effective override. |
| Review | Duplicate flag, sixth flag across different claims, concurrent flags, UTC reset, oldest-first queue beyond the first story page, stale comparison decision, value-specific evidence and verdict history. |
| Notifications | Overlapping follows, retry deduplication, per-user ownership, read-one/read-all, unauthorized socket, and reconnect catch-up. |
| Browser and release | 360 px keyboard walkthrough, loading/error/empty states, clean installation, fixture demo with two sessions, measured response/processing/update times. |

## Pull request workflow

- Pick one work item or a coherent slice. Use its ID and linked FRs in the PR description. Include how to run the checks and what existing data or callers it affects.
- Keep code changes, test evidence and the matching API documentation together for contract changes. Pair backend and frontend changes when either side alone would break a normal workflow.
- Use tested, individual commits under your own identity. Add weekly entries to [PROGRESS_LOG.md](../PROGRESS_LOG.md) and link real regression fixes in [BUG_LOG.md](../BUG_LOG.md). The instructor brief still evaluates per-member work and teammate PR reviews. Record the contribution split and review history as they happened.
- Capture any change to agreed roles, scoring, or project scope in the SRS and its acceptance fixtures before changing the implementation. Update the SDS and prototype where the contract or user flow changes.

## First pull request · `fix/secure-signup-and-admin-seed`

**Ali owns the backend and frontend changes.** Start from a clean checkout at the current `main`; preserve the existing audit work. Implement **A1** and the targeted permission restriction that only Fact-Checkers can write verdicts. Hide privileged signup choices in the same PR. Keep the existing auth paths and response format.

1. Add regression checks for Reader-only public registration, privileged requests, Admin promotion of another user, and Fact-Checker-only verdict writes.
2. Update the signup controller, verdict route and signup page. Existing role setup in tests uses fixtures or Admin promotion.
3. Require explicit seed credentials. Ensure missing settings fail before connecting and credential values stay out of output. Align the env template and README.
4. Run the backend tests and frontend build, and report lint against the recorded baseline. Verify regular signup, logout and an Admin-promoted Fact-Checker workflow. Record the test result and send the PR to Zakir for review and merge.

Start M2’s adapter fixture work in a separate branch once the baseline is recorded. The first security PR is deliberately small so the team can validate and merge it before tackling article-version migration.

## Implementation handoff

M1 through M5 are recorded in the [progress log](../PROGRESS_LOG.md). The original M5 snapshot is [v1.0](https://github.com/alihassann01/News-Intelligence-Platform/tree/v1.0). The updated [v1.1.0 source](https://github.com/alihassann01/News-Intelligence-Platform/tree/v1.1.0) adds guest Stories browsing and the Hall of Fame editorial workflow. See the [release verification](../docs/RELEASE-VERIFICATION.md) for the acceptance checks and the [README](../README.md) for the live deployment.
