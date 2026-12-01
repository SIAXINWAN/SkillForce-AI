import { createContext, useContext, useEffect, useRef, useState } from 'react';
import client, { clearGetCache } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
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

  const saveSession = async (data, onProgress) => {
    localStorage.setItem('token', data.token);
    if (onProgress) onProgress(85);

    setUser(data.user);
    if (onProgress) onProgress(95);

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

    if (onProgress) onProgress(100);
    return data.user;
  };

  const login = async (email, password, onProgress) => {
    if (onProgress) onProgress(25);
    const res = await client.post('/auth/login', { email, password });
    if (onProgress) onProgress(50);
    return saveSession(res.data.data, onProgress);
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
    try {
      await client.post('/auth/logout');
    } catch {
      /* token may inactive，ignore */
    }
    localStorage.removeItem('token');
    clearGetCache();
    setUser(null);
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