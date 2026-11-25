import axios from 'axios';

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 30000,
  headers: { Accept: 'application/json' },
});

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    const isAuthCheck = url.includes('/auth/login') || url.includes('/auth/me');
    const publicPaths = ['/', '/login', '/register', '/forgot-password', '/reset-password', '/verify'];
    const isPublicPage = publicPaths.includes(window.location.pathname) || window.location.pathname.startsWith('/portfolio');

    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      if (!isAuthCheck && !isPublicPage) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Backward-compatibility no-op function for any existing callers
export function clearGetCache() {}

export default client;
