import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import client from '../api/client';

const NotificationContext = createContext({ unread: 0, refresh: () => {} });

const POLL_MS = 60000;

export function NotificationProvider({ children }) {
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const res = await client.get('/student/notifications/unread-count');
      setUnread(res.data.data.count);
    } catch {
      /* ignore: the bell is not critical */
    }
  }, []);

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