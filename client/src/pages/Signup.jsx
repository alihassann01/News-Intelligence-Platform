import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Navigation from '../components/Navigation';
import { signup } from '../api/auth';
import { useAuth } from '../context/AuthContext';
import { getAuthReturn } from '../context/authReturn';

function Signup() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { saveAuth } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await signup(name, email, password);
      saveAuth(res.data.token, res.data.user);
      navigate(getAuthReturn(state), { replace: true });
    } catch (err) {
      const msg = err.response?.data?.message || 'Sign up failed. Please try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Navigation />
      <div className="container mx-auto p-8">
        <div className="max-w-md mx-auto">
          <h1 className="text-3xl font-bold mb-6">Sign Up</h1>

          {error && (
            <div className="mb-4 p-3 bg-red-100 text-red-700 border border-red-300 rounded">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="border rounded p-6 w-full">
            <div className="mb-4">
              <label htmlFor="name" className="block mb-2 font-medium">
                Name
              </label>
              <input
                type="text"
                id="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full border rounded px-3 py-2"
              />
            </div>
            <div className="mb-4">
              <label htmlFor="email" className="block mb-2 font-medium">
                Email
              </label>
              <input
                type="email"
                id="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border rounded px-3 py-2"
              />
            </div>
            <div className="mb-4">
              <label htmlFor="password" className="block mb-2 font-medium">
                Password
              </label>
              <input
                type="password"
                id="password"
                required
                minLength={8}
                pattern={String.raw`(?=.*[A-Z])(?=.*[a-z])(?=.*\d).{8,}`}
                aria-describedby="password-requirements"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border rounded px-3 py-2"
              />
              <p id="password-requirements" className="mt-1 text-sm text-gray-500">
                Use at least 8 characters with an uppercase letter, a lowercase letter, and a number.
              </p>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 text-white rounded px-4 py-2 hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Creating account…' : 'Sign Up'}
            </button>
            <p className="mt-4 text-center">
              Already have an account?{' '}
              <Link to="/login" state={state} className="text-blue-600 hover:underline">
                Login
              </Link>
            </p>
          </form>
        </div>
      </div>
    </>
  );
}

export default Signup;
