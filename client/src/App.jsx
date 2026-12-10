import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import StoryFeed from './pages/StoryFeed';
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
    path: '/stories',
    element: <StoryFeed />,
  },
  {
    path: '/fact-check',
    element: <FactCheckDashboard />,
  },
]);

function App() {
  return <RouterProvider router={router} />;
}

export default App;
