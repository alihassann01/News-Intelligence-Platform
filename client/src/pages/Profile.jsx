import { Link, useNavigate } from 'react-router-dom';
import Navigation from '../components/Navigation';
import { useAuth } from '../context/useAuth';

const ROLE_BADGE = {
  Admin: 'bg-red-100 text-red-700',
  'Fact-Checker': 'bg-green-100 text-green-700',
  Reader: 'bg-blue-100 text-blue-700',
};

function Profile() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <>
      <Navigation />
      <div className="editorial-shell auth-shell">
        <div className="auth-panel">
          <h1 className="editorial-title auth-title">Your Profile</h1>
          <div className="space-y-3">
            <div className="mb-4">
              <p className="text-sm text-gray-500 mb-1">Name</p>
              <p className="font-medium">{user.name}</p>
            </div>
            <div className="mb-4">
              <p className="text-sm text-gray-500 mb-1">Email</p>
              <p className="font-medium">{user.email}</p>
            </div>
            <div className="mb-6">
              <p className="text-sm text-gray-500 mb-1">Role</p>
              <span
                className={`inline-block px-2 py-1 text-sm rounded font-medium ${
                  ROLE_BADGE[user.role] || 'bg-gray-100 text-gray-700'
                }`}
              >
                {user.role}
              </span>
            </div>
            <nav aria-label="Account actions" className="flex flex-wrap gap-2">
              <Link className="editorial-outline" to="/stories">Browse stories</Link>
              {user.role === 'Admin' && <Link className="editorial-outline" to="/admin/sources">Administration</Link>}
              {user.role === 'Fact-Checker' && <Link className="editorial-outline" to="/fact-check">Review queue</Link>}
              {user.role !== 'Admin' && <Link className="editorial-outline" to="/notifications">Updates and follows</Link>}
            </nav>
            <button
              onClick={handleLogout}
              className="w-full border border-red-500 text-red-500 rounded px-4 py-2 hover:bg-red-50 transition-colors"
            >
              Log Out
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

export default Profile;
