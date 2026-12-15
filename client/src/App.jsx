import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { RequireAuth, RequireFactChecker } from './components/RequireAuth';
import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Profile from './pages/Profile';
import StoryFeed from './pages/StoryFeed';
import StoryDetail from './pages/StoryDetail';
import FactCheckDashboard from './pages/FactCheckDashboard';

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
      { path: '/profile', element: <Profile /> },
      { path: '/stories', element: <StoryFeed /> },
      { path: '/stories/:id', element: <StoryDetail /> },
      {
        element: <RequireFactChecker />,
        children: [{ path: '/fact-check', element: <FactCheckDashboard /> }],
      },
    ],
  },
]);

function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}

export default App;
