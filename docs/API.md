# API Documentation

## Overview

This document defines the complete API contract for the News Intelligence Platform.

## Base URL
```
http://localhost:5000/api
```

## Authentication (Week 2)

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

Register a new user account.

Request Body:
```json
{
  "name": "Ali Hassan",
  "email": "ali@example.com",
  "password": "password123",
  "role": "Reader"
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

**Notes on roles at signup:** Only `Reader` and `Fact-Checker` can be self-selected at signup (requesting `Admin` returns 403). Admin accounts are granted by an existing Admin via this endpoint.

---

### Stories (Week 3)

#### Get All Stories

**GET /stories**

Retrieve list of stories with pagination.

Query Parameters:
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 20)
- `search` (optional): Search by title

Response (200):
```json
{
  "stories": [
    {
      "id": "story-id",
      "title": "Breaking News Title",
      "firstSeenAt": "2025-01-15T08:00:00.000Z",
      "articleCount": 15,
      "claimCount": 3
    }
  ],
  "pagination": {
    "currentPage": 1,
    "totalPages": 5,
    "totalItems": 100
  }
}
```

#### Get Story by ID

**GET /stories/:id**

Retrieve detailed story with articles.

Response (200):
```json
{
  "story": {
    "id": "story-id",
    "title": "Story Title",
    "firstSeenAt": "2025-01-15T08:00:00.000Z",
    "claimCount": 3,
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

Retrieve all claims for a story. Public endpoint, no authentication required.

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

Flag a claim as disputed. Max 5 flags per user per day.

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

Assign a verdict to a claim. Fact-Checker or Admin only.

Authentication: Required (Fact-Checker or Admin role)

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

Add a new news source configuration.

Authentication: Required (Admin role)

Request Body:
```json
{
  "name": "BBC News",
  "type": "RSS|API|Manual",
  "url": "https://feeds.bbci.co.uk/news/rss.xml",
  "credibilityScore": 0.95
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

#### Toggle News Source

**PATCH /sources/:id**

Activate or deactivate a news source.

Authentication: Required (Admin role)

Request Body:
```json
{
  "isActive": false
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

Trigger RSS ingestion for a source. Fetches articles, deduplicates, groups into stories, and extracts claims.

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

### Notifications (Week 5)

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
- `429 Too Many Requests` - Rate limit exceeded
- `500 Internal Server Error` - Unexpected server error
- `502 Bad Gateway` - External service error

---

## Rate Limiting

- Flag claims: 5 per day per user
- General API requests: 100 per minute per IP (Week 6)
