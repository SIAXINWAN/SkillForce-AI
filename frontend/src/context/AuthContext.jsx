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
  const restoreAttemptRef = useRef(0);

  useEffect(() => {
    // Remove bearer tokens persisted by earlier client versions; auth now uses HttpOnly sessions.
    localStorage.removeItem('token');
  }, []);

  const restoreSession = useCallback(async () => {
    if (sessionChecked) return user;
    if (restoreRequestRef.current) return restoreRequestRef.current;
    setLoading(true);
    const attempt = ++restoreAttemptRef.current;
    restoreRequestRef.current = client.get('/auth/me', { timeout: 10000 })
      .then((res) => {
        setUser(res.data.data);
        return res.data.data;
      })
      .catch((error) => {
        setUser(null);
        // A definitive 401 means the server session expired. Other failures
        // (offline/server restart) should not be mistaken for a logout.
        if (error.response?.status !== 401) {
          throw error;
        }
        return null;
      })
      .finally(() => {
        if (restoreAttemptRef.current === attempt) {
          setSessionChecked(true);
          setLoading(false);
          restoreRequestRef.current = null;
        }
      });
    return restoreRequestRef.current;
  }, [sessionChecked, user]);

  const retryRestoreSession = useCallback(() => {
    setSessionChecked(false);
    setLoading(false);
    restoreRequestRef.current = null;
    return restoreSession();
  }, [restoreSession]);

  const saveSession = async (data) => {
    queryClient.clear();
    clearGetCache();
    setUser(data.user);
    setSessionChecked(true);
    restoreRequestRef.current = Promise.resolve(data.user);

    // Load dashboard data while the login screen is still showing its progress.
    // DashboardPage reads this cache immediately after navigation.
    try {
      const response = await client.get('/dashboard');
      if (response.data?.data) {
        sessionStorage.setItem(`dashboard-data-${data.user.id}`, JSON.stringify(response.data.data));
      }
    } catch {
      // Login should still succeed if dashboard analytics are temporarily unavailable.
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
    <AuthContext.Provider value={{ user, loading, sessionChecked, restoreSession, retryRestoreSession, login, verifyRegistrationOtp, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}


// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
