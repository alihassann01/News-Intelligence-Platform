import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { LiveUpdatesProvider } from './context/LiveUpdatesProvider';
import Notifications from './pages/Notifications';
import { AuthProvider } from './context/AuthContext';
import { RequireAuth, RequireRole } from './components/RequireAuth';
import Home from './pages/Home';
import HallOfFame from './pages/HallOfFame';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Profile from './pages/Profile';
import StoryFeed from './pages/StoryFeed';
import StoryDetail from './pages/StoryDetail';
import FactCheckDashboard from './pages/FactCheckDashboard';
import SourceManager from './pages/SourceManager';
import ManualImport from './pages/ManualImport';

const router = createBrowserRouter([
  {
    path: '/',
    element: <Home />,
  },
  {
    path: '/login',
    element: <Login />,
  },
  {
    path: '/signup',
    element: <Signup />,
  },
  {
    element: <RequireAuth />,
    children: [
      { path: '/notifications', element: <Notifications /> },
      { path: '/profile', element: <Profile /> },
      { path: '/stories', element: <StoryFeed /> },
      { path: '/hall-of-fame', element: <HallOfFame /> },
      { path: '/stories/:id', element: <StoryDetail /> },
      { path: '/stories/:id/claims', element: <StoryDetail comparisonPage /> },
      {
        element: <RequireRole roles={['Fact-Checker']} title="Fact-Checker access required"
          message="An administrator can assign the Fact-Checker role." />,
        children: [{ path: '/fact-check', element: <FactCheckDashboard /> }],
      },
      {
        element: <RequireRole roles={['Admin']} title="Administrator access required"
          message="An administrator can manage news sources and run ingestion." />,
        children: [{ path: '/admin/sources', element: <SourceManager /> }],
      },
      {
        element: <RequireRole roles={['Admin', 'Fact-Checker']} title="Article import access required"
          message="Administrators and Fact-Checkers can import articles." />,
        children: [{ path: '/articles/import', element: <ManualImport /> }],
      },
    ],
  },
]);

function App() {
  return (
    <AuthProvider>
      <LiveUpdatesProvider>
        <RouterProvider router={router} />
      </LiveUpdatesProvider>
    </AuthProvider>
  );
}

export default App;
