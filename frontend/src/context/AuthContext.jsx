import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import client, { clearGetCache } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem('token'));
  const restoreRequestRef = useRef(null);

  useEffect(() => {
    if (!localStorage.getItem('token')) return undefined;

    let active = true;
    if (!restoreRequestRef.current) {
      restoreRequestRef.current = client
        .get('/auth/me')
        .then((res) => res.data.data)
        .catch(() => {
          localStorage.removeItem('token');
          return null;
        });
    }

    restoreRequestRef.current.then((restoredUser) => {
      if (!active) return;
      if (restoredUser) setUser(restoredUser);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleStorageChange = (event) => {
      if (event.key !== 'token') return;

      queryClient.clear();
      clearGetCache();
      if (!event.newValue) {
        setUser(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      client.get('/auth/me')
        .then((res) => setUser(res.data.data))
        .catch(() => {
          localStorage.removeItem('token');
          setUser(null);
        })
        .finally(() => setLoading(false));
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [queryClient]);

  const saveSession = async (data) => {
    queryClient.clear();
    clearGetCache();
    localStorage.setItem('token', data.token);

    setUser(data.user);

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

  const register = async (payload) => {
    const res = await client.post('/auth/register', payload);
    return saveSession(res.data.data);
  };

  const verifyRegistrationOtp = async (payload) => {
    const res = await client.post('/auth/register/verify-otp', payload);
    return saveSession(res.data.data);
  };

  const logout = async () => {
    const token = localStorage.getItem('token');
    queryClient.clear();
    clearGetCache();
    localStorage.removeItem('token');
    setUser(null);
    try {
      if (token) {
        await client.post('/auth/logout', {}, { headers: { Authorization: `Bearer ${token}` } });
      }
    } catch {
      /* token may inactive，ignore */
    }
  };

  const updateUser = (patch) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, verifyRegistrationOtp, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}


// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
