import { Link, useNavigate } from 'react-router-dom';
import { useLiveUpdates } from '../context/useLiveUpdates';
import { useAuth } from '../context/useAuth';

export default function Navigation() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { unreadCount } = useLiveUpdates();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <nav className="bg-blue-600 text-white">
      <div className="container mx-auto px-4">
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="flex items-center">
            <Link to="/" className="text-xl font-bold hover:text-blue-200 transition-colors">
              News Intelligence Platform
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <Link
              to="/"
              className="px-3 py-2 rounded-md hover:bg-blue-700 transition-colors"
            >
              Home
            </Link>
            <Link
              to="/stories"
              className="px-3 py-2 rounded-md hover:bg-blue-700 transition-colors"
            >
              Stories
            </Link>
            {user?.role === 'Fact-Checker' && (
              <Link
                to="/fact-check"
                className="px-3 py-2 rounded-md hover:bg-blue-700 transition-colors"
              >
                Fact Check
              </Link>
            )}

            {user?.role === 'Admin' && (
              <Link to="/admin/sources" className="rounded px-3 py-2 hover:bg-blue-700">Sources</Link>
            )}
            {['Admin', 'Fact-Checker'].includes(user?.role) && (
              <Link to="/articles/import" className="rounded px-3 py-2 hover:bg-blue-700">Import article</Link>
            )}

            {user ? (
              <>
                <Link to="/notifications" className="rounded px-3 py-2 hover:bg-blue-700">
                  Notifications{unreadCount > 0 ? ' (' + unreadCount + ')' : ''}
                </Link>
                <Link
                  to="/profile"
                  className="px-3 py-2 rounded-md hover:bg-blue-700 transition-colors"
                >
                  {user.name}
                </Link>
                <button
                  onClick={handleLogout}
                  className="px-3 py-2 rounded-md bg-blue-800 hover:bg-blue-900 transition-colors"
                >
                  Log Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3 py-2 rounded-md hover:bg-blue-700 transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  className="px-3 py-2 rounded-md bg-white text-blue-600 hover:bg-blue-100 transition-colors font-medium"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
