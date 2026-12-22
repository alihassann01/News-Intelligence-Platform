# News Intelligence Platform

A full-stack news intelligence system for aggregating articles, tracking evolving stories, detecting conflicting claims, and enabling community-driven fact-checking.

## Live demo and release

- [Open the public Stories feed](https://news-intelligence-platform-1-ic4f.onrender.com/stories)
- [Check API readiness](https://news-intelligence-platform-518w.onrender.com/api/ready)
- [v1.1.0 source](https://github.com/alihassann01/News-Intelligence-Platform/tree/v1.1.0) at commit ba48838
- [Original v1.0 assignment release](https://github.com/alihassann01/News-Intelligence-Platform/tree/v1.0)

## Team Members
- **Ali Hassan** (Backend foundation and current implementation) — GitHub: @alihassann01
- **Zakir** (Frontend foundation and PR reviewer) — GitHub: @zakirwali1122-debug

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js + Express + MongoDB (Mongoose) |
| Auth | JWT (two-hour default) + bcryptjs |
| Frontend | React 18 + Vite + Tailwind CSS |
| HTTP and live updates | axios + Socket.IO |
| Testing | Jest + Supertest + mongodb-memory-server |

## Project layout

- [server](server/) contains the Express API, MongoDB models, services, administrative scripts, and backend tests.
- [client](client/) contains the React application, routing, and API clients.
- [docs](docs/) contains the API contract and wireframes.
- [project-design](project-design/) contains the requirements, design, interactive prototype, and [implementation plan](project-design/06-Implementation-Plan.md).

## Local setup

Use a supported Node.js LTS release that meets the server dependencies' Node.js 20.19 minimum, plus a local or hosted MongoDB instance. The commands below use `npm.cmd` for Windows PowerShell. Use `npm` in shells without the PowerShell script-policy error.

### Backend

From the repository root:

```powershell
Set-Location server
npm.cmd ci
if (-not (Test-Path .env)) { Copy-Item ../.env.example .env }
```

Copy the template only when creating a new configuration. Set `MONGODB_URI` and `JWT_SECRET` in `server/.env`, then run `npm.cmd run dev`. The API defaults to port 5000. Ingestion, claim reviews, and notification delivery require a MongoDB replica set or sharded cluster. Atlas deployments already provide a supported topology. For a local replica set named rs0, use mongodb://localhost:27017/news-intelligence?replicaSet=rs0. Check `http://localhost:5000/api/health` for liveness and `http://localhost:5000/api/ready` for a writable transaction-capable database.

### Browser origins and authentication

Set `CORS_ORIGINS` in `server/.env` to a comma-separated list of permitted frontend origins. Development defaults allow localhost and 127.0.0.1 on ports 5173 and 5174. Production has no cross-origin allowlist unless configured. JWTs default to two hours when `JWT_EXPIRES_IN` is unset. Login and signup share a limit of 20 requests per IP per 15 minutes per server instance.

### Frontend

From the repository root in another terminal:

```powershell
Set-Location client
npm.cmd ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd run dev
```

Use the template for a new configuration. The client defaults to `http://localhost:5173` and the environment template sets the API base URL to `http://localhost:5000/api`. If Vite selects a different port, open the URL it prints and add that origin to the API allowlist if required.

### Bootstrap the first Admin

Set `SEED_ADMIN_NAME`, `SEED_ADMIN_EMAIL`, and `SEED_ADMIN_PASSWORD` in `server/.env`. From `server/`, run `npm.cmd run seed:admin`. Reusing the same Admin email is safe. An email already assigned to a non-Admin account requires review through the ordinary role management workflow.

### Review privileged accounts before deployment

From the server folder, run `npm.cmd run audit:roles` against the database you intend to deploy. This read-only inventory lists Admin and Fact-Checker accounts. Keep its output private because it contains account emails. Confirm each appointment and demote any unapproved account using the existing Admin role endpoint. Verify that an authorized Admin remains available before rollout.

The two-hour default does not shorten tokens issued earlier. If you need to invalidate existing sessions at rollout, coordinate a JWT_SECRET rotation across all API instances, then restart them together. Users will need to sign in again. Test the process on a disposable database and environment first.

## API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/health` | None | Liveness check |
| GET | `/api/ready` | None | Readiness check for a writable replica set or sharded cluster |
| POST | `/api/auth/signup` | None | Register as a Reader |
| POST | `/api/auth/login` | None | Login, returns JWT |
| GET | `/api/auth/me` | Bearer | Current user profile |
| PUT | `/api/auth/users/:id/role` | Admin | Promote user role |
| GET | `/api/sources` | Admin | List news sources |
| POST | `/api/sources` | Admin | Add news source |
| PATCH | `/api/sources/:id` | Admin | Edit source metadata or active state |
| POST | `/api/sources/:id/ingest` | Admin | Ingest articles from a pull source |
| GET | `/api/ingestion-runs` | Admin | View persistent ingestion run history |
| GET | `/api/security-events` | Admin | View sanitized sign-in and access events |
| GET | `/api/stories` | Public, except `sort=impact` | List stories with search, sorting, and pagination. Hall of Fame requires a session. |
| GET | `/api/stories/:id` | Public | Story detail with articles and timeline |
| GET | `/api/stories/:id/claims` | Public | Claims and comparisons for a story |
| PUT, DELETE | `/api/stories/:id/impact` | Admin | Assess impact, approve an eligible story, or clear the assessment |
| GET | `/api/stories/:id/explainer` | Bearer | Read published explainer. Fact-Checkers also receive the private draft. |
| PUT, POST | `/api/stories/:id/explainer` and its research and publish routes | Fact-Checker | Save, research, or publish an explainer |
| POST | `/api/claims/:id/flag` | Reader or Fact-Checker | Flag a claim once within the five-per-UTC-day quota |
| GET | `/api/claim-review/queue` | Fact-Checker | List pending flags and candidate conflicts |
| POST | `/api/claim-review/comparisons/:id` | Fact-Checker | Record a comparison decision |
| POST | `/api/claims/:id/verdict` | Fact-Checker | Record an evidence-backed verdict on a selected value |
| GET | `/api/follows` | Reader or Fact-Checker | List your story and topic follows |
| PUT, DELETE | `/api/follows/:kind/:target` | Reader or Fact-Checker | Follow or unfollow |
| GET | `/api/notifications` | Bearer | List your notifications |
| GET | `/api/notifications/unread-count` | Bearer | Get your unread count |
| PATCH | `/api/notifications/:id/read` | Bearer | Mark one notification read |
| PATCH | `/api/notifications/read-all` | Bearer | Mark all of your notifications read |

See [API documentation](docs/API.md) for request and response details.

## Render deployment

Configure both Render services from `main`. The frontend is a Static Site with root `client`, build command `npm ci && npm run build`, publish directory `dist`, and a rewrite from `/*` to `/index.html`. Set `VITE_API_BASE_URL=https://news-intelligence-platform-518w.onrender.com/api` before building the client.

The backend is a Node Web Service with root `server`, build command `npm ci --omit=dev`, start command `npm start`, and health check `/api/ready`. Configure `NODE_ENV=production`, `CORS_ORIGINS=https://news-intelligence-platform-1-ic4f.onrender.com`, and private `MONGODB_URI` and `JWT_SECRET` values. Allow the service's outbound IP ranges in Atlas. Configure `GEMINI_API_KEY` and `EDITORIAL_AI_ENABLED=true` on the backend if scheduled editorial assistance is enabled. Free Render instances can sleep, pausing background work until the service wakes.

## Release verification

The v1.1.0 code passed 164 backend tests in 16 suites, frontend lint, and the frontend production build. A signed-out browser confirmed that Stories loads on Render and Hall of Fame redirects to sign-in.

Run `npm.cmd test -- --runInBand` and `npm.cmd run bench:release` from `server/`. Run `npm.cmd run lint` and `npm.cmd run build` from `client/`. To reproduce the live check, sign in as a Reader and a Fact-Checker in separate browser profiles. Follow the same story and topic as the Reader, publish an evidence-backed verdict as the Fact-Checker, and confirm the update and single notification in the Reader session.

See the [release report](docs/RELEASE-VERIFICATION.md) for the test table, setup, screenshots, and performance sample.

![Updated Stories feed on the deployed site, viewed without signing in](docs/screenshots/stories-live.png)

## Legacy data rehearsal

From `server/`, point `MONGODB_URI` to a restored copy on a replica set. Keep the API stopped during replay so scheduled ingestion and delivery cannot race with the migration. Preserve a backup before testing any write.

```powershell
npm.cmd run migrate:legacy
npm.cmd run migrate:legacy -- --apply --limit 100
npm.cmd run migrate:legacy -- --apply --limit 100 --after <last-reported-nextAfter>
npm.cmd run migrate:legacy
```

The default run scans without creating indexes or writing records. It reports URL aliases, unsupported ratings, inconsistent references and versions, legacy verdict totals, and missing evidence. Resolve blockers on the copy before applying. Resume at the last successful `nextAfter` after an interruption. A final dry run without a cursor checks the entire copy. Compare source and account records, story claim counts, article links, and the timeline before and after.

The migration restores canonical article URLs, missing links, and version-linked evidence from stored article text while keeping existing user, story, article, and claim IDs. Legacy verdicts remain on the original claims. Source ratings remain stored as fractions and are shown on the 0–100 scale where applicable. Historical replay suppresses notifications. For rollback, stop the API, restore the prior application and compatible settings, and restore the verified backup if data recovery is required.

## M4 following and live notifications

- As a Reader or Fact-Checker, open a story and select **Follow story**. To follow a topic, select it in the Stories filter and choose **Follow topic**. Select the same control again to unfollow.
- Open **Updates** in the navigation to see new articles, conflicts, and verdicts for your follows. Use the read controls to clear the unread badge, and **Open story** to view an update.
- Use one API instance for live broadcasts. When using a reverse proxy, route `/socket.io/`, including WebSocket upgrades, to the API. The server's CORS settings also apply to the live connection. If a connection drops, the browser reloads current data on reconnect and refreshes periodically while visible.

## M3 claim comparison and review

- Open a story to see comparable values, sourced excerpts, automatic support, verdict history, and corrections on the article timeline.
- As a Reader, submit a reason under **Flag this claim**. As a Fact-Checker, open **Fact-Check** to see the oldest pending flags and candidate conflicts, review their evidence, and publish a verdict or comparison decision.
- Set origin groups on independent sources so the system can distinguish them from syndicated copies. Automatic comparisons require a supported measurement, an explicit ISO reference date, and a matching normalized metric phrase. Observations without sufficient context can still appear as individual claims.

## M2 workflow

- Open `/stories` to browse by activity, filter by topic, or view linked article versions.
- Admins can open `/admin/sources` to create sources, edit credibility ratings and origin groups, and check the result of a manual ingestion run.
- Admins and Fact-Checkers can open `/articles/import` to submit an article using an active Manual source. An Admin creates and activates Manual sources in the source manager.
- In `/admin/sources`, select Ingestion runs or Security events under Operations history. Use Refresh history to see new scheduled outcomes.

### Scheduled ingestion

The API schedules active RSS and JSON sources after the configured interval and waits for each cycle to finish before scheduling the next. The default interval is 15 minutes. Set `INGESTION_INTERVAL_MS=1000` in a disposable test setup to use a one-second interval. Set `INGESTION_SCHEDULER_ENABLED=false` to disable automatic pulls while keeping manual controls available. Manual sources are always handled through article import.

Run history stores per-article counts, status, and sanitized failure codes. Admins can use the request ID in a history entry to correlate it with a request. Ingestion still requires a MongoDB replica set or sharded cluster. In a multi-instance deployment, enable the scheduler on one instance to avoid redundant polling.

## M1 status and verification

M1 was merged into main in PR #11. Public signup creates a Reader, Admins assign roles, and Fact-Checkers publish verdicts. At M1, Stories required sign-in. PR #17 later opened the Stories feed, timeline, and claim comparison to visitors. Protected pages still return signed-in users to their original destination.

| Check | Command | M1 result |
|------|---------|-----------|
| Backend tests from `server/` | `npm.cmd test -- --runInBand` | 88 tests passed across 9 suites |
| Frontend build from `client/` | `npm.cmd run build` | Passed |
| Frontend lint from `client/` | `npm.cmd run lint` | 9 existing errors and 1 existing warning |

Browser checks with simulated API responses also passed for sign-in errors, protected story links, role restrictions, session expiry, and logout. See the [progress log](PROGRESS_LOG.md) for verification history and the [bug log](BUG_LOG.md) for open issues. See the [implementation plan](project-design/06-Implementation-Plan.md) for milestone status.


### Browse stories as a guest

The Stories feed, story timelines, and claim comparisons are open to visitors. Sign in to follow stories, flag claims, open Hall of Fame, or use editorial tools.

### Hall of Fame editorial review

An Admin reviews the impact assessment with its evidence before sending a qualifying story to Fact-Check. Fact-Check receives an in-app notification. A Fact-Checker reviews and publishes the story explainer before the story appears in Hall of Fame. The explainer covers what happened, causes and background, the timeline, and impacts, with source links.

Admins can open a story timeline, expand **Assess story impact**, and choose **Generate with Gemini**. Review the linked report, edit the five fields, regenerate, or discard the draft. Only **Save and approve if eligible** saves it. Manual generation requires a server-side GEMINI_API_KEY and works independently of the automatic scan. Each admin gets five attempts per hour per API instance, subject to Gemini quota.

To enable automatic Gemini assistance, set EDITORIAL_AI_ENABLED=true in the server/.env file alongside the existing GEMINI_API_KEY and restart the API. The worker reviews new or updated stories with stored articles, up to 12 screening attempts per UTC day. It sends qualifying suggestions to Admin Updates and drafts up to six approved stories per UTC day. Drafting uses up to six stored article excerpts and sends a second Fact-Check notification when the draft is ready. The limits bound automatic attempts on a single API instance. Gemini plan and quota settings still apply. Admin approval and manual Fact-Check editing work with the worker disabled.
