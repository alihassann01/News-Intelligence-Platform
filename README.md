# News Intelligence Platform

A full-stack news intelligence system for aggregating articles, tracking evolving stories, detecting conflicting claims, and enabling community-driven fact-checking.

## Team Members
- Ali Hassan (Backend) - GitHub: @alihassann01
- Zakir (Frontend)

## Tech Stack
Backend: Node.js + Express + MongoDB
Frontend: React + Vite + Tailwind

## Monorepo Structure
```
News Intelligence platfrom2/
├── server/          # Backend (Node.js + Express + MongoDB)
│   ├── config/      # Database and app configuration
│   ├── models/      # Mongoose models
│   ├── middleware/  # Error handling
│   ├── utils/       # Custom error classes
│   └── tests/       # Jest test suites
├── client/          # Frontend (React + Vite + Tailwind)
│   ├── src/
│   │   ├── pages/       # Route components
│   │   ├── components/  # Reusable UI components
│   │   └── styles/      # Tailwind CSS
│   └── public/
└── docs/            # Wireframes and specifications
```

## Setup

### Backend (server/)
1. `cd server && npm install`
2. Create `server/.env` with `MONGODB_URI`
3. `npm run dev` (runs on port 5000)

### Frontend (client/)
1. `cd client && npm install`
2. Create `client/.env` from `.env.example`
3. `npm run dev` (runs on port 5173)

### Running Both Concurrently
From the root directory:
```bash
# Terminal 1
cd server && npm run dev

# Terminal 2
cd client && npm run dev
```

## Team Responsibilities
- **Ali Hassan**: Backend development (server/, API endpoints, database models, authentication)
- **Zakir**: Frontend development (client/, UI components, routing, Tailwind styling)

## Week 1 Status
- Backend complete (18 commits) - Ali Hassan
- Frontend complete (14 tasks) - Zakir
