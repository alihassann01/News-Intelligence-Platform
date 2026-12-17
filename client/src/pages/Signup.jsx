import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Navigation from '../components/Navigation';
import { signup } from '../api/auth';
import { useAuth } from '../context/useAuth';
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
      <div className="editorial-shell auth-shell">
        <div className="auth-panel">
          <h1 className="editorial-title auth-title">Sign Up</h1>

          {error && (
            <div className="mb-4 p-3 bg-red-100 text-red-700 border border-red-300 rounded">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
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
                className="editorial-field"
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
                className="editorial-field"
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
                className="editorial-field"
              />
              <p id="password-requirements" className="mt-1 text-sm text-gray-500">
                Use at least 8 characters with an uppercase letter, a lowercase letter, and a number.
              </p>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="editorial-button w-full justify-center"
            >
              {loading ? 'Creating account…' : 'Sign Up'}
            </button>
            <p className="mt-4 text-center">
              Already have an account?{' '}
              <Link to="/login" state={state} className="editorial-link">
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
