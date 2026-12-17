import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useLiveUpdates } from '../context/useLiveUpdates';
import { useAuth } from '../context/useAuth';

export default function Navigation() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { unreadCount } = useLiveUpdates();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="masthead">
      <div className="masthead-inner">
        <Link to="/" className="brand" aria-label="News Intelligence Platform home">
          <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
          <span>News Intelligence</span>
        </Link>
        <nav aria-label="Main navigation" className="primary-nav">
          <Link to="/stories" aria-current={pathname.startsWith("/stories") ? "page" : undefined}>Stories</Link>
          <NavLink to="/hall-of-fame">Hall of Fame</NavLink>
          {user?.role === 'Fact-Checker' && <NavLink to="/fact-check">Fact Check</NavLink>}
          {user?.role === 'Admin' && <NavLink to="/admin/sources">Sources</NavLink>}
          {['Admin', 'Fact-Checker'].includes(user?.role) &&
            <NavLink to="/articles/import">Import article</NavLink>}
          {user && <NavLink to="/notifications">Updates
            {unreadCount > 0 && <span className="unread-count">{unreadCount}</span>}
          </NavLink>}
        </nav>
        <div className="account-nav">
          {user ? (
            <>
              <NavLink to="/profile" className="account-name" title={user.name}><span>{user.name}</span><span>Account</span></NavLink>
              <button type="button" onClick={handleLogout} className="masthead-action">Log out</button>
            </>
          ) : (
            <>
              <NavLink to="/login">Sign in</NavLink>
              <NavLink to="/signup" className="masthead-action">Create account</NavLink>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
