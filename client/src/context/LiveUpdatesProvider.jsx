import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { io } from 'socket.io-client';
import { useAuth } from './useAuth';
import { LiveUpdatesContext } from './useLiveUpdates';
import { getUnreadCount } from '../api/notifications';
import { useApiResource } from '../hooks/useApiResource';

const initialState = {
  connected: false, catchup: 0, feed: 0, notifications: 0, stories: new Map()
};

function LiveSession({ children, active }) {
  const [state, setState] = useState(initialState);
  const unread = useApiResource(active ? getUnreadCount : null, state.catchup + ':' + state.notifications);

  useEffect(() => {
    if (!active) return;
    const api = new URL(import.meta.env.VITE_API_BASE_URL || '/api', window.location.origin);
    const socket = io(api.origin, {
      auth: (send) => send({ token: localStorage.getItem('token') }),
      reconnectionDelayMax: 5000
    });
    const seen = new Set();
    const fresh = (id) => {
      if (seen.has(id)) return false;
      seen.add(id);
      if (seen.size > 256) seen.delete(seen.values().next().value);
      return true;
    };
    const catchUp = () => setState((existing) => ({ ...existing, catchup: existing.catchup + 1 }));
    socket.on('connect', () => setState((existing) => ({
      ...existing, connected: true, catchup: existing.catchup + 1
    })));
    const disconnectedState = (existing) => ({ ...existing, connected: false, catchup: existing.catchup + 1 });
    const disconnected = () => setState(disconnectedState);
    socket.on('disconnect', disconnected);
    socket.on('connect_error', () => setState((existing) => existing.connected ? disconnectedState(existing) : existing));

    socket.on('story:changed', ({ eventId, storyId }) => {
      if (!fresh(eventId)) return;
      setState((existing) => {
        const stories = new Map(existing.stories);
        stories.delete(storyId);
        stories.set(storyId, eventId);
        if (stories.size > 100) stories.delete(stories.keys().next().value);
        return { ...existing, stories, feed: existing.feed + 1 };
      });
    });

    socket.on('notification:created', ({ id }) => {
      if (fresh('notification:' + id)) {
        setState((existing) => ({ ...existing, notifications: existing.notifications + 1 }));
      }
    });

    const onVisible = () => {
      if (document.visibilityState === 'visible') catchUp();
    };
    const timer = setInterval(onVisible, 30_000);
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [active]);

  return (
    <LiveUpdatesContext.Provider value={{ ...state, unreadCount: unread.data?.unreadCount, reloadUnread: unread.reload }}>
      {children}
    </LiveUpdatesContext.Provider>
  );
}

LiveSession.propTypes = { children: PropTypes.node.isRequired, active: PropTypes.bool.isRequired };

export function LiveUpdatesProvider({ children }) {
  const { user } = useAuth();
  return <LiveSession key={user?.id ?? 'guest'} active={Boolean(user)}>{children}</LiveSession>;
}

LiveUpdatesProvider.propTypes = { children: PropTypes.node.isRequired };
