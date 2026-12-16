import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { AuthContext } from './useAuth';
import { getMe, SESSION_EXPIRED_EVENT } from '../api/auth';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState(false);
  const [expired, setExpired] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const expireSession = () => {
      setUser(null);
      setExpired(true);
      setSessionError(false);
      setLoading(false);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, expireSession);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, expireSession);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const isCurrent = () => !controller.signal.aborted && localStorage.getItem('token') === token;
    getMe(controller.signal)
      .then(({ data }) => {
        if (isCurrent()) setUser(data.user);
      })
      .catch(() => {
        if (isCurrent()) setSessionError(true);
      })
      .finally(() => {
        if (isCurrent()) setLoading(false);
      });
    return () => controller.abort();
  }, [attempt]);

  const retrySession = () => {
    setSessionError(false);
    setLoading(true);
    setAttempt((count) => count + 1);
  };

  const saveAuth = (token, userData) => {
    localStorage.setItem('token', token);
    setUser(userData);
    setExpired(false);
    setSessionError(false);
    setLoading(false);
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
    setExpired(false);
    setSessionError(false);
    setLoading(false);
  };

  return (
    <AuthContext.Provider value={{ user, loading, sessionError, expired, retrySession, saveAuth, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

AuthProvider.propTypes = { children: PropTypes.node.isRequired };
