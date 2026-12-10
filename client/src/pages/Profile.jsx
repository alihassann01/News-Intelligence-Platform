import { useNavigate } from 'react-router-dom';
import Navigation from '../components/Navigation';
import { useAuth } from '../context/AuthContext';

const ROLE_BADGE = {
  Admin: 'bg-red-100 text-red-700',
  'Fact-Checker': 'bg-green-100 text-green-700',
  Reader: 'bg-blue-100 text-blue-700',
};

function Profile() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) {
    return (
      <>
        <Navigation />
        <div className="container mx-auto p-8">
          <p className="text-gray-600">
            You're not logged in.{' '}
            <button
              onClick={() => navigate('/login')}
              className="text-blue-600 hover:underline"
            >
              Log in
            </button>
          </p>
        </div>
      </>
    );
  }

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <>
      <Navigation />
      <div className="container mx-auto p-8">
        <div className="max-w-md mx-auto">
          <h1 className="text-3xl font-bold mb-6">Your Profile</h1>
          <div className="border rounded p-6">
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
