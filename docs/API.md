# API Documentation

## Overview

This document defines the complete API contract for the News Intelligence Platform.

## Base URL
```
http://localhost:5000/api
```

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

Retrieve a paginated list of stories, newest activity first. Activity comes from article ingestion and revision recording. Legacy stories use their stored update time or first-seen time. A valid Bearer token is required.

Query Parameters:
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 20)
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

### Claims (Week 4)

#### Get Story Claims

**GET /stories/:id/claims**

Retrieve all claims for a story. A valid Bearer token is required.

Newly ingested claim observations include the article and version IDs, the source and any configured origin group, the excerpt and its title or body origin, a heuristic reported subject, and any explicit ISO reference dates. Supported measurements include raw text and an exact normalized decimal string with its unit. An absent measurement or date means the rule-based extractor could not identify supported evidence. A legacy claim can return an empty observations array until replay or a later migration.

Response (200):
```json
{
  "claims": [
    {
      "id": "claim-id",
      "text": "World leaders agreed to cut emissions by 50% by 2030.",
      "credibilityScore": 0.75,
      "flagCount": 2,
      "verdict": "Unverified",
      "verdictBy": null,
      "conflicts": ["conflict-claim-id"],
      "articles": ["article-id"]
    }
  ]
}
```

#### Flag Claim

**POST /claims/:id/flag**

Flag a claim as disputed with a reason of 1 to 500 trimmed characters. The current quota is five flags per user on each claim per server-local calendar day. The user-wide UTC quota and duplicate flag prevention are tracked in the bug log.

Authentication: Required

Request Body:
```json
{
  "reason": "Conflicting information from other sources"
}
```

Response (200):
```json
{
  "message": "Claim flagged successfully",
  "flagCount": 3
}
```

Error (429):
```json
{
  "error": "RateLimitError",
  "message": "Daily flag limit reached (5 flags per day)"
}
```

#### Set Verdict

**POST /claims/:id/verdict**

Assign a verdict to a claim. Fact-Checker only.

Authentication: Required (Fact-Checker role)

Request Body:
```json
{
  "verdict": "True|False|Misleading|Unverified",
  "notes": "Optional verification details"
}
```

Response (200):
```json
{
  "claim": {
    "id": "claim-id",
    "verdict": "True",
    "verdictBy": "user-id",
    "verdictAt": "2025-01-15T10:00:00.000Z"
  }
}
```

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

### Notifications (planned)

The example below describes the intended response. The route is pending.

#### Get User Notifications

**GET /notifications**

Retrieve notifications for the authenticated user.

Authentication: Required

Query Parameters:
- `unreadOnly` (optional): Filter unread notifications (default: false)

Response (200):
```json
{
  "notifications": [
    {
      "id": "notification-id",
      "type": "NEW_STORY|CLAIM_VERDICT|CLAIM_CONFLICT|SYSTEM",
      "message": "New claim verdict: True",
      "relatedStory": "story-id",
      "isRead": false,
      "createdAt": "2025-01-15T10:00:00.000Z"
    }
  ]
}
```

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
- Claim flagging currently limits submissions on the same claim to five per user per server-local calendar day. See [Bug #15](../BUG_LOG.md#bug-15-flag-limit-is-per-claim-instead-of-per-user).
