# API Documentation

## Overview

This document defines the complete API contract for the News Intelligence Platform.

## Base URL
```
http://localhost:5000/api
```

The deployed API base URL is `https://news-intelligence-platform-518w.onrender.com/api`. The [deployed frontend](https://news-intelligence-platform-1-ic4f.onrender.com) is allowed through the backend CORS setting.

## Service probes

`GET /health` checks API liveness. `GET /ready` verifies that the database can accept transaction-backed traffic. It returns 200 with `{"status":"ready"}` for a writable replica set or sharded cluster, or 503 with `{"status":"unavailable"}` otherwise. Both probes are public and omit database connection details.

## Authentication (Week 2)

New tokens expire after two hours by default. Set JWT_EXPIRES_IN to override the default. Existing tokens retain the expiration issued with them. Login and signup share a per-IP limit of 20 requests in 15 minutes per server instance. A limited request returns 429 with Retry-After.

Responses include a server-generated `X-Request-ID` header. Ingestion runs triggered by a request, failed sign-ins, and denied access use the same request ID in the Admin history.

All authenticated endpoints require a JWT token in the Authorization header:
```
Authorization: Bearer <token>
```

---

## Endpoints

### Health Check

**GET /health**

Check server operational status.

Response (200):
```json
{
  "status": "ok",
  "timestamp": "2025-01-15T10:30:00.000Z"
}
```

---

### Authentication (Week 2)

#### Sign Up

**POST /auth/signup**

Register a new Reader account. An Admin can grant the Fact-Checker role after signup. If the request specifies any role other than Reader, the API returns 403.

Request Body:
```json
{
  "name": "Ali Hassan",
  "email": "ali@example.com",
  "password": "Password123"
}
```

Response (201):
```json
{
  "token": "jwt-token-here",
  "user": {
    "id": "user-id",
    "name": "Ali Hassan",
    "email": "ali@example.com",
    "role": "Reader"
  }
}
```

#### Login

**POST /auth/login**

Authenticate existing user.

Request Body:
```json
{
  "email": "ali@example.com",
  "password": "password123"
}
```

Response (200):
```json
{
  "token": "jwt-token-here",
  "user": {
    "id": "user-id",
    "name": "Ali Hassan",
    "email": "ali@example.com",
    "role": "Reader"
  }
}
```

#### Get Current User

**GET /auth/me**

Retrieve the authenticated user's profile.

Authentication: Required

Response (200):
```json
{
  "user": {
    "id": "user-id",
    "name": "Ali Hassan",
    "email": "ali@example.com",
    "role": "Reader"
  }
}
```

#### Update User Role

#### Find an Account

**GET /auth/users/lookup?email=reader%40example.test**

Admin only. Finds an account by normalized exact email and returns its name, email, ID and current role. Invalid input returns 400. A missing account returns 404. Use the returned ID to change the role.

**PUT /auth/users/:id/role**

Change another user's role (Admin only). Admins cannot change their own role.

Authentication: Required (Admin role)

Request Body:
```json
{
  "role": "Reader|Fact-Checker|Admin"
}
```

Response (200):
```json
{
  "user": {
    "id": "user-id",
    "name": "Zakir",
    "email": "zakir@example.com",
    "role": "Fact-Checker"
  }
}
```

Public signup creates a Reader. An existing Admin uses this endpoint to assign Fact-Checker or Admin roles and cannot change their own role.

---

### Stories (Week 3)

#### Get All Stories

**GET /stories**

Guests can browse the story list, story details and claim comparisons. The Hall of Fame listing (sort=impact) and explainer endpoints require authentication.

Retrieve a paginated list of stories, newest activity first. Activity comes from article ingestion and revision recording. Legacy stories use their stored update time or first-seen time. A valid Bearer token is required.

Query Parameters:
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 20)
- `sort` (optional) accepts latest, followed, covered, or impact. Followed counts current direct story follows created in the selected period and returns followerCount. Covered counts distinct publishers and returns sourceCount. Ties use latest activity and then story ID.
- `period` (optional) accepts all, day, week, month, or year. The time filters include stories active in the past 1, 7, 30, or 365 days respectively. These combine with topic and headline search.
- `search` (optional): Literal title search, up to 100 characters
- `topic` (optional): Topic ID from the response's `topics` list. Omit to show all topics. Older uncategorized stories are available under `general`.

Response (200):
```json
{
  "stories": [
    {
      "id": "story-id",
      "title": "Breaking News Title",
      "firstSeenAt": "2025-01-15T08:00:00.000Z",
      "lastActivityAt": "2025-01-15T09:10:00.000Z",
      "topic": "public-safety",
      "articleCount": 15,
      "claimCount": 3
    }
  ],
  "topics": [{ "id": "public-safety", "label": "Public safety" }],
  "pagination": {
    "currentPage": 1,
    "totalPages": 5,
    "totalItems": 100
  }
}
```

#### Get Story by ID

**GET /stories/:id**

Retrieve a story with its articles, topic, activity time, and chronological timeline. A valid Bearer token is required.

An article matched to an existing story also includes an optional `storyMatch` object with its similarity score and shared terms.

Timeline entries include an article ID, source, title, publication time, display time, version number and a short excerpt. A `report` uses its publication time when available. A `revision` uses the time the version was recorded and links to the previous entry via `previousEntryId`. A revision records a material source edit. Claim-level correction classification is handled separately.

Response (200):
```json
{
  "story": {
    "id": "story-id",
    "title": "Story Title",
    "firstSeenAt": "2025-01-15T08:00:00.000Z",
    "lastActivityAt": "2025-01-15T09:10:00.000Z",
    "topic": "general",
    "claimCount": 3,
    "timeline": [
      {
        "id": "version-id",
        "kind": "report",
        "articleId": "article-id",
        "versionNumber": 1,
        "title": "Article Title",
        "url": "https://example.com/article",
        "source": { "name": "BBC News", "credibilityScore": 0.95 },
        "publishedDate": "2025-01-15T09:00:00.000Z",
        "occurredAt": "2025-01-15T09:00:00.000Z",
        "excerpt": "Article excerpt"
      }
    ],
    "articles": [
      {
        "id": "article-id",
        "title": "Article Title",
        "url": "https://example.com/article",
        "source": {
          "name": "BBC News",
          "credibilityScore": 0.95
        },
        "publishedDate": "2025-01-15T09:00:00.000Z"
      }
    ]
  }
}
```

---

### Assess story impact

Admin-only POST /stories/:id/impact/preview takes no body and returns an unsaved draft with consequence, reach, urgency, reason and evidenceUrl from up to six recent stored reports. It never approves or queues a story. Five requests per admin per hour per instance. Missing evidence returns 400, quota limits 429, invalid provider output 502 and unavailable credentials 503.

Admins can send PUT /stories/:id/impact with consequence, reach, urgency, reason, and evidenceUrl. Accepted consequence values are limited, substantial, and severe. Reach is limited, regional, or widespread. Urgency is ongoing, developing, or immediate. The reason is limited to 500 characters and evidenceUrl must be a valid HTTP(S) URL.

Severe consequences qualify with regional or widespread reach, or with immediate urgency. Substantial consequences require both widespread reach and immediate urgency. Saving an eligible assessment records Admin approval and notifies Fact-Check. GET /stories?sort=impact returns eligible stories with a Fact-Checker explainer published after approval. Sort priority is consequences, urgency, reach, then story activity. Readers receive the evidence and reason once the approved story has a published explainer. Admins can see a private impactSuggestion on GET /stories/:id when Gemini shortlists it. Admins can clear an assessment or dismiss a suggestion with DELETE /stories/:id/impact.

---

### Explainers

A signed-in request to `GET /stories/:id/explainer` returns the published explainer. Fact-Checkers also receive the private draft. A Fact-Checker saves all four cited sections with `PUT /stories/:id/explainer`, can request Gemini suggestions with `POST /stories/:id/explainer/research`, and publishes a saved version with `POST /stories/:id/explainer/publish`. A changed or missing version returns 409. Published explainers appear in Hall of Fame only for stories with current eligible Admin approval.

### Claims and fact-check review

#### Get Story Claims

**GET /stories/:id/claims**

Visitors and signed-in users can read the following fields. Flagging a claim and submitting a verdict still require the relevant authenticated role.

| Field | Contents |
|-------|----------|
| `claims` | Individual claims with IDs, articles, flag counts, and observations. Older claims can have empty observations until articles are replayed. Historical claim-level verdict and conflict fields remain available. |
| `groups` | Groups with a stable `id`, `subject`, `metric`, reference `date`, `unit`, and `values`. Each value has a stable `id`, an exact decimal string in `value`, its observations, score, and review history. |
| `relatedComparisons` | Cross-story pairs with different values from independent origins. Both pages return the same pair ID. Each side includes its own story and value history. |
| `comparisons` | Candidate conflicts between different values backed by independent origins. Each has an `id`, `groupId`, two `valueIds`, `evidence`, `createdAt`, and review `history`. |
| `corrections` | Later reports from the same origin that changed a comparable value, with `previous` and `current` evidence. |
| `pending` | Observation IDs where required context is missing or ambiguous. |

Observations include the raw excerpt, normalized measurements, the source and its configured origin group, and the article and version IDs. Automatic comparison requires a single supported measurement, an explicit ISO reference date, and a matching normalized subject and metric phrase. Paraphrases may require human review. Duplicated origin groups contribute once. Without rated independent evidence the automatic score is `null`. The score exposes `meanReliability` on a 0 to 100 scale, `independentOrigins`, `automatic`, and `effective`. A new verdict overrides the effective score of its value only.

#### Flag Claim

**POST /claims/:id/flag**

Readers and Fact-Checkers can flag a claim once with a trimmed reason of 1 to 500 characters. Each user can flag at most five claims per UTC day across the platform. A duplicate returns 409 and an exhausted quota returns 429. Flag writes require a MongoDB replica set or sharded cluster.

```json
{ "reason": "Compare this figure with the district register." }
```

A successful request returns 200 with `message` and the updated `flagCount`.

#### Get Review Queue

**GET /claim-review/queue?page=1**

Fact-Checker only. Returns `items` and `pagination` with `currentPage`, `totalPages`, and `totalItems`. Items are sorted oldest first, 20 per page. Each item identifies its `type` (flag or comparison), `id`, `storyId`, `storyTitle`, `text`, and `createdAt`. Flag items include `claimId`, oldest pending `reason`, and pending `flagCount`. A comparison leaves the queue after a decision. Flags on a claim that predate its latest value verdict leave the queue.

#### Decide a Candidate Conflict

**POST /claim-review/comparisons/:id**

Fact-Checker only. Decisions are `Confirmed` or `Rejected`. Use review version 0 for a new decision or the latest history version to revise it.

```json
{
  "storyId": "70a000000000000000000001",
  "decision": "Rejected",
  "note": "The reports use different counting methods.",
  "expectedVersion": 0
}
```

Returns 200 with `review`. A stale version returns 409.

#### Publish a Value Verdict

**POST /claims/:id/verdict**

Fact-Checker only. Select a value ID whose observations include the specified claim. Verdicts are `Verified` (effective score 100), `Disputed` (40), and `Debunked` (0). An HTTP(S) evidence URL and a trimmed note of 1 to 1000 characters are required.

```json
{
  "valueId": "cc232c8c464cb15c43b12bbaef2d1c04",
  "verdict": "Verified",
  "evidenceUrl": "https://example.org/district-register",
  "note": "The published register confirms this figure.",
  "expectedVersion": 0
}
```

Returns 200 with `valueId` and `review`. Each review includes the decision, version, note, reviewer, and review timestamp. Value verdicts also include the evidence URL. The API keeps earlier versions in the story evidence history. A stale version returns 409.

---

### News Sources (Week 2 - Admin Only)

#### Get All Sources

**GET /sources**

Retrieve list of news sources.

Authentication: Required (Admin role)

Response (200):
```json
{
  "sources": [
    {
      "id": "source-id",
      "name": "BBC News",
      "type": "RSS",
      "url": "https://feeds.bbci.co.uk/news/rss.xml",
      "credibilityScore": 0.95,
      "isActive": true
    }
  ]
}
```

#### Add News Source

**POST /sources**

Add a new news source configuration. RSS and API sources require a feed URL. Manual sources can omit it. The existing credibilityScore scale remains 0 to 1.

Authentication: Required (Admin role)

Request Body:
```json
{
  "name": "BBC News",
  "type": "RSS",
  "url": "https://feeds.bbci.co.uk/news/rss.xml",
  "credibilityScore": 0.95,
  "originGroup": "BBC"
}
```

Response (201):
```json
{
  "source": {
    "id": "source-id",
    "name": "BBC News",
    "type": "RSS",
    "url": "https://feeds.bbci.co.uk/news/rss.xml",
    "credibilityScore": 0.95,
    "isActive": true
  }
}
```

#### Update News Source

**PATCH /sources/:id**

Update one or more of isActive, credibilityScore, or originGroup. Send null for originGroup to clear it. Unspecified fields retain their stored values.

Authentication: Required (Admin role)

Request Body:
```json
{
  "isActive": false,
  "originGroup": "BBC"
}
```

Response (200):
```json
{
  "source": {
    "id": "source-id",
    "name": "BBC News",
    "type": "RSS",
    "url": "https://feeds.bbci.co.uk/news/rss.xml",
    "credibilityScore": 0.95,
    "isActive": false
  }
}
```

#### Ingest News Source

**POST /sources/:id/ingest**

Trigger ingestion for an RSS or API source. Fetches articles, groups them into stories, and extracts claims. Manual sources return 400 on this endpoint. Both pull adapters require public HTTP(S) destinations, recheck redirects, and limit a response to 2 MiB with a ten-second request deadline.

For `type: "API"`, the source URL must return this JSON structure:

```json
{
  "articles": [
    {
      "title": "City council issues restoration update",
      "url": "https://example.com/council/update",
      "content": "The council confirmed that 26 homes were restored.",
      "publishedDate": "2025-01-10T09:00:00Z"
    }
  ]
}
```

API and manual articles require a title of up to 300 characters, an HTTP(S) article URL, nonblank text of up to 50,000 characters, and an ISO 8601 publication timestamp with a timezone. The timestamp cannot be in the future. RSS entries may omit a body or publication date. Invalid items in a valid feed increment `summary.errors` while other entries continue to process. Article, revision, story and claim writes for each valid item commit together. Repeating the same content skips it, including when only a URL fragment, date, or whitespace changed. A material title or body change from the original source creates a version and preserves the earlier snapshot. An older, previously stored version is skipped if it appears again. Replaying a legacy article without a version repairs its story and claims when possible.

Ingestion requires a MongoDB replica set or sharded cluster and returns 503 on a standalone database. A concurrent run for the same source returns 409. Failed or interrupted workers release the source lease or leave it to expire before a retry.

Authentication: Required (Admin role)

Response (200):
```json
{
  "message": "Ingestion complete",
  "summary": {
    "saved": 12,
    "skipped": 3,
    "errors": 0,
    "claimsExtracted": 28
  }
}
```

---

### Manual Article Import

**GET /articles/import-sources**

Authentication: Required (Admin or Fact-Checker role). Returns the ID and name of each active Manual source for use in the import form. An empty `sources` array means an Admin needs to activate a Manual source.

**POST /articles/import**

Authentication: Required (Admin or Fact-Checker role). Supply an existing active source of type `Manual`. Import uses the same article processing as RSS and JSON, without fetching the article URL.

```json
{
  "sourceId": "507f1f77bcf86cd799439011",
  "title": "City council issues restoration update",
  "url": "https://example.com/council/update",
  "content": "The council confirmed that 26 homes were restored.",
  "publishedDate": "2025-01-10T09:00:00Z"
}
```

Returns 201 when a new article or revision is saved or a legacy article is repaired. Returns 200 when the current or a previously stored version is unchanged. Both responses include the ingestion `summary`. Returns 400 for invalid input or an inactive or non-Manual source, and 404 for a source that does not exist.

### Operations History

**GET /ingestion-runs?page=1**

Authentication: Required (Admin role). Returns `runs` and `pagination` (20 results per page, newest first). Run entries include `id`, `sourceName`, `trigger`, `requestId`, `startedAt`, `finishedAt` when available, and `summary` with the saved, skipped, error, and claim counts. A run can be `running`, `completed`, `partial`, `failed`, or `interrupted`. Failures include a sanitized `errorCode`. The trigger is `scheduled`, `admin`, or `manual-import`.

A run with a lost or expired source lease is shown as interrupted. Already committed counts remain available. Feed URLs, raw remote errors, and lease tokens are excluded from the response.

**GET /security-events?page=1**

Authentication: Required (Admin role). Returns `events` and `pagination` (20 results per page, newest first). Event fields are `id`, `type`, `requestId`, `method`, `route`, and `occurredAt`. Event types are `failed-login` and `access-denied`. Requests are correlated without exposing credentials, submitted emails, or request bodies.

### Follows

Readers and Fact-Checkers can manage their own follows. The account comes from the Bearer token.

| Method | Path | Response |
|--------|------|----------|
| GET | `/follows` | 200 with `follows`, an array of `kind`, `target`, `createdAt`, and `label`. The label is the story title or topic name when available |
| PUT | `/follows/:kind/:target` | 204 after following a story or topic |
| DELETE | `/follows/:kind/:target` | 204 after unfollowing a story or topic |

Use `story` and a story ID, or `topic` and a topic ID returned by `GET /stories`. Repeated PUT and DELETE calls are safe. An unknown story on PUT returns 404. Invalid types or IDs return 400.

### Notifications

All notification endpoints require a Bearer token and operate on the current account.

| Method | Path | Response |
|--------|------|----------|
| GET | `/notifications?page=1` | 200 with `notifications` and `pagination` |
| GET | `/notifications/unread-count` | 200 with `unreadCount` |
| PATCH | `/notifications/:id/read` | 204 for an owned notification, 404 for others |
| PATCH | `/notifications/read-all` | 204 after marking all of the account's current notifications read |

The list returns up to 20 notifications per page in newest-first order. Each entry has `id`, `type`, `message`, `storyId`, `isRead`, and `createdAt`. Pagination includes `currentPage`, `totalPages`, and `totalItems`. Supported types are `NEW_STORY`, `STORY_UPDATE`, `CLAIM_CONFLICT`, `CLAIM_VERDICT`, and `SYSTEM` for existing system records. A user who follows both a story and its topic receives one notification per event. A follow created after an event does not receive that event.

### Live updates

Socket.IO is served on `/socket.io/` on the API origin. Connect with the JWT in handshake `auth.token`. Connections expire with their JWT. The server associates the socket with the account from the token.

| Event | Payload | Audience |
|-------|---------|----------|
| `story:changed` | `{ "eventId": "id", "storyId": "id" }` | Signed-in clients |
| `notification:created` | `{ "id": "id" }` | Notification owner |

Events are invalidation signals for committed data. Clients read fresh data through REST on a matching event, on reconnect, and when the browser regains focus. A missed socket event can be recovered through REST.

---

## Error Responses

All errors follow consistent format:

```json
{
  "error": "ErrorName",
  "message": "Human-readable error description"
}
```

### Error Status Codes

- `400 Bad Request` - Validation errors
- `401 Unauthorized` - Authentication required
- `403 Forbidden` - Insufficient permissions
- `404 Not Found` - Resource not found
- `409 Conflict` - Duplicate resource
- `413 Payload Too Large` - JSON body exceeds the configured limit
- `415 Unsupported Media Type` - Unsupported request encoding or character set
- `429 Too Many Requests` - Rate limit exceeded
- `500 Internal Server Error` - Unexpected server error
- `502 Bad Gateway` - External service error
- `503 Service Unavailable` - Ingestion requires a transaction-capable MongoDB deployment

---

## Rate Limiting

- Login and signup share a limit of 20 requests per IP per 15 minutes per server instance. A limited request returns 429 with `Retry-After`.
