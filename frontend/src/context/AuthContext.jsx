import { createContext, useContext, useEffect, useState } from 'react';
import client, { clearGetCache } from '../api/client';

const AuthContext = createContext(null);

async function preloadDashboard(userId) {
  try {
    const response = await client.get('/dashboard');
    sessionStorage.setItem(`dashboard-stats-${userId}`, JSON.stringify(response.data.data.stats));
  } catch (error) {
    console.error('Dashboard data could not be preloaded.', error);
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

  const saveSession = async (data) => {
    localStorage.setItem('token', data.token);
    setUser(data.user);
    await preloadDashboard(data.user.id);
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

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}


// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);