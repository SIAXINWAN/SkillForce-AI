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

let onMutationCallback = null;
export function registerMutationInvalidator(cb) {
  onMutationCallback = cb;
}

client.interceptors.response.use(
  (response) => {
    const method = (response.config?.method || '').toLowerCase();
    const url = response.config?.url || '';
    if (
      onMutationCallback &&
      ['post', 'put', 'patch', 'delete'].includes(method) &&
      !url.includes('/auth/') &&
      !url.includes('/review-rubrics')
    ) {
      onMutationCallback(url);
    }
    return response;
  },
  (error) => {
    const url = error.config?.url || '';
    if (error.response?.status === 503 && error.response?.data?.maintenance) {
      window.dispatchEvent(new CustomEvent('talentry:maintenance', { detail: error.response.data }));
    }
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
