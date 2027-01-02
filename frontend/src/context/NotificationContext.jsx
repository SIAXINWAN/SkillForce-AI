import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import client from '../api/client';
import { useAuth } from './AuthContext';

const NotificationContext = createContext({ unread: 0, refresh: () => {} });

const POLL_MS = 60000;

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(async () => {
    if (!user) {
      setUnread(0);
      return;
    }

    const endpoint = user.role === 'company'
      ? '/company/notifications/unread-count'
      : user.role === 'student'
        ? '/student/notifications/unread-count'
        : null;

    if (!endpoint) {
      setUnread(0);
      return;
    }

    try {
      const res = await client.get(endpoint);
      setUnread(res.data.data.count);
    } catch {
      /* ignore: the bell is not critical */
    }
  }, [user]);

  useEffect(() => {
    const initialRefresh = setTimeout(refresh, 0);
    const timer = setInterval(refresh, POLL_MS);
    window.addEventListener('focus', refresh);

    return () => {
      clearTimeout(initialRefresh);
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  return (
    <NotificationContext.Provider value={{ unread, refresh }}>
      {children}
    </NotificationContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useNotifications = () => useContext(NotificationContext);