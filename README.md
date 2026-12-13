# News Intelligence Platform

A full-stack news intelligence system for aggregating articles, tracking evolving stories, detecting conflicting claims, and enabling community-driven fact-checking.

## Team Members
- **Ali Hassan** (Backend) — GitHub: @alihassann01
- **Zakir** (Frontend) — GitHub: @zakirwali1122-debug

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js + Express + MongoDB (Mongoose) |
| Auth | JWT (7-day tokens) + bcryptjs |
| Frontend | React 18 + Vite + Tailwind CSS |
| HTTP Client | axios |
| Testing | Jest + Supertest + mongodb-memory-server |

## Monorepo Structure

```
News Intelligence platfrom2/
├── server/                  # Backend (Ali Hassan)
│   ├── src/
│   │   ├── config/          # Database connection
│   │   ├── controllers/     # Route handlers
│   │   ├── middleware/      # Auth, error handling
│   │   ├── models/          # Mongoose models
│   │   ├── routes/          # Express routers
│   │   ├── services/        # Feed fetcher, ingestion, story grouper
│   │   └── utils/           # Custom errors, token generator
│   ├── scripts/             # Admin seed script
│   └── tests/               # Jest test suites
├── client/                  # Frontend (Zakir)
│   └── src/
│       ├── api/             # axios API calls
│       ├── context/         # AuthContext
│       ├── pages/           # Route components
│       └── components/      # Reusable UI components
└── docs/                    # API spec, wireframes
```

## Setup

### Backend
```bash
cd server
npm install
# Create server/.env (copy from .env.example, fill in MONGODB_URI and JWT_SECRET)
npm run dev        # runs on port 5000
```

### Frontend
```bash
cd client
npm install
# Create client/.env with VITE_API_BASE_URL=http://localhost:5000/api
npm run dev        # runs on port 5173
```

### Bootstrap first Admin
```bash
cd server
# Add ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME to server/.env first
npm run seed:admin
```

## API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/health` | None | Liveness check |
| POST | `/api/auth/signup` | None | Register (Reader or Fact-Checker) |
| POST | `/api/auth/login` | None | Login, returns JWT |
| GET | `/api/auth/me` | Bearer | Current user profile |
| PUT | `/api/auth/users/:id/role` | Admin | Promote user role |
| GET | `/api/sources` | Admin | List news sources |
| POST | `/api/sources` | Admin | Add news source |
| PATCH | `/api/sources/:id` | Admin | Toggle source active state |
| POST | `/api/sources/:id/ingest` | Admin | Ingest articles from source |
| GET | `/api/stories` | None | List stories (paginated, searchable) |
| GET | `/api/stories/:id` | None | Story detail with articles |

## Weekly Progress

| Week | Ali (Backend) | Zakir (Frontend) |
|------|--------------|-----------------|
| 1 | Node/Express/MongoDB foundation, 6 models, Jest tests | Vite + React setup, routing, Tailwind, page skeletons |
| 2 | JWT auth, role-based access, source management, 40 tests | Login/signup wired to API, AuthContext, Profile page |
| 3 | RSS ingestion, story grouper, stories API, admin seed, 54 tests | Story Feed (fetch/paginate/search), Story Detail page |
| 4 | Claims, conflict detection, flag + verdict routes, 80 tests | Claims UI, Fact-Check Dashboard *(done)* |
| 5 | Notifications | Notification bell, Admin panel *(planned)* |
| 6 | CORS, rate limiting, polish | Token expiry handling, role-based nav polish *(planned)* |
