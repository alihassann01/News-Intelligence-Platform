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
| `/stories` | Public | Lists stories with search, topic filters, sorting, and pagination |
| `/stories/:id` | Public | Shows reports and linked source revisions in order |
| `/stories/:id/claims` | Public | Compares sourced claims and shows published verdicts |
| `/hall-of-fame` | Signed in | Lists approved stories with a published explainer |
| `/notifications` | Signed in | Shows in-app updates and, where eligible, follows |
| `/fact-check` | Fact-Checker | Shows the review queue and Hall of Fame review updates |
| `/admin/sources` | Admin | Configures sources and shows persistent ingestion runs and security events |
| `/articles/import` | Admin or Fact-Checker | Imports an article through an active Manual source |

## Hosted frontend

The [public Stories feed](https://news-intelligence-platform-1-ic4f.onrender.com/stories) is hosted on Render. Build with `VITE_API_BASE_URL=https://news-intelligence-platform-518w.onrender.com/api`, serve `dist` as a static site, and rewrite `/*` to `/index.html` for direct navigation. The backend must include the frontend origin in `CORS_ORIGINS`.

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

Readers and Fact-Checkers can follow stories from the detail page and topics from the feed filter. The navigation shows the unread count. The Updates page supports paging, read-one and read-all, and links directly to the corresponding timeline or claims section. Readers and Fact-Checkers can also view and manage their story and topic follows there. Socket.IO uses the API origin with the current account token. The client reloads the relevant REST data when an event arrives, on reconnect, and on focus.

## Editorial interface

The shared navigation, feed, story timeline, review queue, and account and source forms use the design tokens in src/styles/index.css. Featured story placement follows the existing latest-activity order on page one. The design uses system fonts and local CSS.

## Administration

Use **Sources** as an Admin to find an account by its exact email and change its role alongside source and ingestion workflows. Readers and Fact-Checkers can reach their relevant story, update, and review links from their profile.

## Hall of Fame and story filters

Hall of Fame displays eligible stories after Admin approval and Fact-Checker publication of an explainer. An Admin opens the story and expands **Assess story impact** to enter the documented consequences, reach, urgency, explanation, and evidence URL. When Gemini screening is enabled, qualifying stories arrive as private suggestions in Administration. Approving an assessment notifies Fact-Check and queues automatic drafting. Published Hall of Fame stories are ranked by severity, urgency, reach, and activity. Topic and time filters work independently. The full story feed keeps its popularity and coverage filters.

## Story explainers

Fact-Checkers can draft and publish four cited sections from a story page. Saving a draft is private, and editing a draft leaves the published explainer in place until a Fact-Checker publishes again. To enable AI drafting, set GEMINI_API_KEY in server/.env and restart the API. The model defaults to gemini-3.5-flash-lite. The app sends stored report excerpts to Gemini and supplies the matching article URLs in the editor. The API request uses no web search tools. Review each source before publishing.

## Story claims

Open Claim comparison from a story to see a dedicated comparison page at /stories/:id/claims. The Story timeline link returns to the article history. When another story carries a conflicting value with the same comparable subject, metric, unit, and reference date, both comparison pages show the pair. Reports must come from independent origins and be published within 72 hours of one another. Verdicts belong to the original story and value. Story details show source excerpts linked to article versions, normalized values, automatic and effective scores, and review history. Same-origin corrections appear in the timeline and under the revised value. Expand the score breakdown for source and corroboration inputs. Readers can flag an individual source directly from the comparison cards.

To reproduce a multi-source comparison, import distinct Manual article URLs with the same headline and matching publication times into two distinct origin groups. Use the same claim subject, metric and explicit reference date, with different values. A new version under the same source and article URL with a changed value creates a correction. Readers and Fact-Checkers can flag an individual claim with a reason. Only Fact-Checkers can publish reviews.

## Release verification

Frontend lint and production build passed. Browser verification covered public feed, detail, and comparison pages, Hall of Fame sign-in, and the editorial review and publication flow on isolated data. A signed-out browser also loaded Stories on Render and was redirected to login from Hall of Fame.
