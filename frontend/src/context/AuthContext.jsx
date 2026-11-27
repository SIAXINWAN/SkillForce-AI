import { createContext, useContext, useEffect, useState } from 'react';
import client, { clearGetCache } from '../api/client';

const AuthContext = createContext(null);

async function preloadDashboard(userId) {
  try {
    const response = await client.get('/dashboard');
    sessionStorage.setItem(`dashboard-data-${userId}`, JSON.stringify(response.data.data));
    return response.data.data;
  } catch (error) {
    console.error('Dashboard data could not be preloaded.', error);
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem('token'));

  useEffect(() => {
    if (!localStorage.getItem('token')) {
      return;
    }
    
    client
      .get('/auth/me')
      .then(async (res) => {
        setUser(res.data.data);
        await preloadDashboard(res.data.data.id);
      })
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false));
  }, []);

  const saveSession = async (data, onProgress) => {
    localStorage.setItem('token', data.token);
    setUser(data.user);
    if (onProgress) onProgress(70);
    await preloadDashboard(data.user.id);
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