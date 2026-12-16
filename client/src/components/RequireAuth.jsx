import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import PropTypes from 'prop-types';
import { useAuth } from '../context/AuthContext';
import Navigation from './Navigation';

export function RequireAuth() {
  const location = useLocation();
  const { user, loading, sessionError, expired, retrySession, logout } = useAuth();

  if (loading) {
    return <p className="p-8" role="status">Checking your session...</p>;
  }
  if (sessionError) {
    return (
      <div className="container mx-auto p-8">
        <p role="alert">We could not verify your session. Please try again.</p>
        <button className="mt-3 text-blue-600 underline" onClick={retrySession}>Retry</button>
        <button className="ml-4 text-blue-600 underline" onClick={logout}>Sign in again</button>
      </div>
    );
  }
  if (!user) {
    const from = location.pathname + location.search + location.hash;
    return <Navigate to="/login" replace state={{ from, expired }} />;
  }
  return <Outlet />;
}

export function RequireRole({ roles, title, message }) {
  const { user } = useAuth();

  if (roles.includes(user.role)) return <Outlet />;

  return (
    <>
      <Navigation />
      <main className="container mx-auto p-8">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-2">{message}</p>
        <Link className="mt-4 inline-block text-blue-600 underline" to="/stories">Browse stories</Link>
      </main>
    </>
  );
}

RequireRole.propTypes = {
  roles: PropTypes.arrayOf(PropTypes.string).isRequired,
  title: PropTypes.string.isRequired,
  message: PropTypes.string.isRequired,
};
