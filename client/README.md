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
   npm ci
   ```

2. Configure environment variables:
   - Copy `.env.example` to `.env`
   - Set `VITE_API_BASE_URL=http://localhost:5000/api`

## Commands

On Windows PowerShell, use `npm.cmd` if the execution policy blocks `npm.ps1`. Open the URL that Vite prints.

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

## Routes and access

| Route | Access | Behavior |
|-------|--------|----------|
| `/` | Public | Landing page |
| `/login` | Public | Signs in and returns to a previously requested protected page when applicable |
| `/signup` | Public | Creates a Reader account |
| `/profile` | Signed in | Shows account information and logout |
| `/stories` | Signed in | Lists stories by recent activity with search, topic filters, and pagination |
| `/stories/:id` | Signed in | Shows reports and linked source revisions in order |
| `/fact-check` | Fact-Checker | Protected dashboard placeholder in this checkout |
| `/admin/sources` | Admin | Configures sources and shows persistent ingestion runs and security events |
| `/articles/import` | Admin or Fact-Checker | Imports an article through an active Manual source |

## Project Structure

```
client/
├── src/
│   ├── api/
│   │   ├── auth.js          # axios instance + auth calls (signup, login, getMe)
│   │   └── stories.js       # getStories, getStory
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
│   │   └── StoryCard.jsx    # Story title, relative date, article/claim counts
│   ├── styles/
│   │   └── index.css
│   ├── App.jsx
│   └── main.jsx
├── public/
├── .env.example
└── package.json
```

## Sessions

Login and signup store the returned JWT in `localStorage`. On page load, `AuthContext` restores the current account through `GET /api/auth/me`. Protected API requests send a Bearer token. A 401 for the active token clears the session and takes protected pages back to sign-in. A temporary failure while restoring the account offers a retry. Logging out clears the session and opens sign-in.

The Fact-Check link is visible to Fact-Checkers. The same role check also applies when opening the dashboard URL directly. The dashboard lists pending flags and candidate conflicts. Selecting a queue item opens its source evidence. Comparison decisions and value verdicts refresh the story evidence and queue after saving. A verdict requires an evidence URL and a review note.

## Following and notifications

Readers and Fact-Checkers can follow stories from the detail page and topics from the feed filter. The navigation shows the unread count. The Notifications page supports paging, read-one and read-all, and links back to the story. Socket.IO uses the API origin with the current account token. The client reloads the relevant REST data when an event arrives, on reconnect, and on focus.

## Story claims

Story details show source excerpts linked to article versions, normalized values, automatic and effective scores, and review history. Same-origin corrections appear on the article timeline. Readers and Fact-Checkers can flag an individual claim with a reason. Only Fact-Checkers can publish reviews.

## M1 verification

- The production build passed.
- Browser checks with simulated API responses covered sign-in errors, return to a protected story link, Fact-Checker navigation and route access, session expiry, and logout.
- The M1 lint run reported nine errors and one warning. During M2, StoryCard fixes reduced this to one existing error and one warning in `AuthContext.jsx`.
