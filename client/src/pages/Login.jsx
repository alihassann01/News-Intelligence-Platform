import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Navigation from '../components/Navigation';
import { login } from '../api/auth';
import { useAuth } from '../context/useAuth';
import { getAuthReturn } from '../context/authReturn';

function Login() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { saveAuth } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await login(email, password);
      saveAuth(res.data.token, res.data.user);
      navigate(getAuthReturn(state), { replace: true });
    } catch (err) {
      const msg = err.response?.data?.message || 'Login failed. Please try again.';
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
          <h1 className="editorial-title auth-title">Login</h1>

          {state?.expired && <p className="mb-4" role="status">Your session expired. Sign in again to continue.</p>}

          {error && (
            <div className="mb-4 p-3 bg-red-100 text-red-700 border border-red-300 rounded">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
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
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="editorial-field"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="editorial-button w-full justify-center"
            >
              {loading ? 'Logging in…' : 'Login'}
            </button>
            <p className="mt-4 text-center">
              Don&apos;t have an account?{' '}
              <Link to="/signup" state={state} className="editorial-link">
                Sign up
              </Link>
            </p>
          </form>
        </div>
      </div>
    </>
  );
}

export default Login;
