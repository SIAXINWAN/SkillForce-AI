import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import client, { clearGetCache } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [sessionChecked, setSessionChecked] = useState(false);
  const restoreRequestRef = useRef(null);

  useEffect(() => {
    // Remove bearer tokens persisted by earlier client versions; auth now uses HttpOnly sessions.
    localStorage.removeItem('token');
  }, []);

  const restoreSession = useCallback(async () => {
    if (sessionChecked) return user;
    if (restoreRequestRef.current) return restoreRequestRef.current;
    setLoading(true);
    restoreRequestRef.current = client.get('/auth/me')
      .then((res) => {
        setUser(res.data.data);
        return res.data.data;
      })
      .catch(() => {
        setUser(null);
        return null;
      })
      .finally(() => {
        setSessionChecked(true);
        setLoading(false);
      });
    return restoreRequestRef.current;
  }, [sessionChecked, user]);

  const saveSession = async (data) => {
    queryClient.clear();
    clearGetCache();
    setUser(data.user);
    setSessionChecked(true);
    restoreRequestRef.current = Promise.resolve(data.user);

    // Prefetch dashboard data immediately upon login so dashboard renders instantly
    try {
      const res = await client.get('/dashboard');
      if (res.data && res.data.data) {
        const cacheKey = `dashboard-data-${data.user.id}`;
        sessionStorage.setItem(cacheKey, JSON.stringify(res.data.data));
      }
    } catch {
      // Ignore prefetch errors on login
    }

    return data.user;
  };

  const login = async (email, password) => {
    const res = await client.post('/auth/login', { email, password });
    return saveSession(res.data.data);
  };

  const verifyRegistrationOtp = async (payload) => {
    const res = await client.post('/auth/register/verify-otp', payload);
    return saveSession(res.data.data);
  };

  const logout = async () => {
    queryClient.clear();
    clearGetCache();
    try {
      await client.post('/auth/logout');
    } catch {
      /* The server session may already be expired; clear local UI state regardless. */
    } finally {
      setUser(null);
      setSessionChecked(true);
      restoreRequestRef.current = Promise.resolve(null);
    }
  };

  const updateUser = (patch) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  return (
    <AuthContext.Provider value={{ user, loading, restoreSession, login, verifyRegistrationOtp, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}


// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
