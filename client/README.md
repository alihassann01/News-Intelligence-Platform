# News Intelligence Platform - Frontend

React-based frontend for the News Intelligence Platform, built with Vite and styled with Tailwind CSS.

## Dependencies

- **React** 18.x - UI library
- **Vite** 4.x - Build tool and development server
- **React Router** 7.x - Client-side routing
- **Tailwind CSS** 3.x - Utility-first CSS framework
- **axios** 1.x - HTTP client for API communication

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables:
   - Copy `.env.example` to `.env`
   - Set `VITE_API_BASE_URL=http://localhost:5000/api`

## Commands

- **Development server** (port 5173):
  ```bash
  npm run dev
  ```
- **Production build:**
  ```bash
  npm run build
  ```
- **Preview build:**
  ```bash
  npm run preview
  ```
- **Lint:**
  ```bash
  npm run lint
  ```

## Routing Structure

| Path | Component | Status |
|------|-----------|--------|
| `/` | Home | ✅ Live |
| `/login` | Login | ✅ Wired to `POST /api/auth/login` |
| `/signup` | Signup | ✅ Wired to `POST /api/auth/signup` |
| `/profile` | Profile | ✅ Shows name, email, role badge |
| `/stories` | StoryFeed | ✅ Fetches real stories, pagination, search |
| `/stories/:id` | StoryDetail | ✅ Fetches story with articles list |
| `/fact-check` | FactCheckDashboard | ✅ Real claims list, verdict submission |

## Project Structure

```
client/
├── src/
│   ├── api/
│   │   ├── auth.js          # axios instance + auth calls (signup, login, getMe)
│   │   └── stories.js       # getStories, getStory
│   │   └── claims.js        # getStoryClaims, flagClaim, setVerdict
│   ├── context/
│   │   └── AuthContext.jsx  # Global auth state, token persistence
│   ├── pages/
│   │   ├── Home.jsx
│   │   ├── Login.jsx
│   │   ├── Signup.jsx
│   │   ├── Profile.jsx
│   │   ├── StoryFeed.jsx
│   │   ├── StoryDetail.jsx
│   │   └── FactCheckDashboard.jsx
│   ├── components/
│   │   ├── Navigation.jsx   # Auth-aware nav (login/logout, user name)
│   │   ├── StoryCard.jsx    # Story title, relative date, article/claim counts
│   │   └── ClaimCard.jsx    # Verdict badge, credibility bar, flag button, verdict controls
│   ├── styles/
│   │   └── index.css
│   ├── App.jsx
│   └── main.jsx
├── public/
├── .env.example
└── package.json
```

## Auth Flow

- On login/signup the JWT is stored in `localStorage`
- `AuthContext` reads the token on page load and calls `GET /api/auth/me` to restore the session
- Every axios request automatically attaches `Authorization: Bearer <token>` via a request interceptor
- Logging out clears the token and resets user state

## Integration Status

| Feature | Status |
|---------|--------|
| Routing and navigation | ✅ Week 1 |
| Tailwind CSS styling | ✅ Week 1 |
| Login / Signup forms wired to API | ✅ Week 2 |
| JWT token storage and session restore | ✅ Week 2 |
| Auth-aware Navigation (login/logout UI) | ✅ Week 2 |
| Profile page | ✅ Week 2 |
| Story Feed (fetch, paginate, search) | ✅ Week 3 |
| Story Detail page | ✅ Week 3 |
| Claims list on Story Detail | ✅ Week 4 |
| ClaimCard (verdict badge, credibility bar, flag, verdict controls) | ✅ Week 4 |
| Fact-Check Dashboard (real claims, verdict submission) | ✅ Week 4 |
| Notifications | ⏳ Week 5 |
| Admin panel | ⏳ Week 5 |
