# News Intelligence Platform - Frontend

React-based frontend for the News Intelligence Platform, built with Vite and styled with Tailwind CSS.

## Dependencies

- **React** 18.x - UI library
- **Vite** 4.x - Build tool and development server
- **React Router** 6.x - Client-side routing
- **Tailwind CSS** 3.x - Utility-first CSS framework
- **axios** 1.x - HTTP client for API communication

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables:
   - Copy `.env.example` to `.env`
   - Set `VITE_API_BASE_URL` to your backend API endpoint (default: `http://localhost:5000/api`)

## Commands

- **Development server** (runs on port 5173):
  ```bash
  npm run dev
  ```

- **Build for production**:
  ```bash
  npm run build
  ```

- **Preview production build**:
  ```bash
  npm run preview
  ```

- **Lint code**:
  ```bash
  npm run lint
  ```

## Routing Structure

The application uses React Router with the following routes:

- `/` - Home page with platform introduction
- `/login` - User login (UI only, pending Week 2 backend integration)
- `/signup` - User registration (UI only, pending Week 2 backend integration)
- `/stories` - Story feed displaying news stories
- `/fact-check` - Fact-check dashboard for claims and verdicts

## Project Structure

```
client/
├── src/
│   ├── pages/           # Route components
│   │   ├── Home.jsx
│   │   ├── Login.jsx
│   │   ├── Signup.jsx
│   │   ├── StoryFeed.jsx
│   │   └── FactCheckDashboard.jsx
│   ├── components/      # Reusable UI components
│   │   └── Navigation.jsx
│   ├── styles/          # Global styles
│   │   └── index.css
│   ├── App.jsx          # Router configuration
│   └── main.jsx         # Application entry point
├── public/              # Static assets
├── .env.example         # Environment variable template
└── package.json         # Dependencies and scripts
```

## Development Notes

- **Authentication pages** (Login, Signup) are UI-only skeletons. Forms currently log to console and await backend integration in Week 2.
- All styling uses Tailwind CSS utility classes - no custom CSS files required.
- The frontend is configured to communicate with the backend API at the base URL specified in environment variables.

## Integration Status

- ✅ Routing and navigation
- ✅ Page skeletons and layouts
- ✅ Tailwind CSS styling
- ⏳ Backend API integration (Week 2)
- ⏳ Authentication flow (Week 2)
- ⏳ Data fetching and state management (Week 2)
