import axios from 'axios';

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 30000,
  withCredentials: true,
  withXSRFToken: true,
  headers: { Accept: 'application/json' },
});

let csrfRequest = null;
const ensureCsrfCookie = () => {
  if (!csrfRequest) {
    const apiBase = new URL(import.meta.env.VITE_API_URL, window.location.origin);
    const appBase = apiBase.pathname.replace(/\/api\/?$/, '');
    csrfRequest = axios.get(`${apiBase.origin}${appBase}/sanctum/csrf-cookie`, {
      withCredentials: true,
      withXSRFToken: true,
    }).catch((error) => {
      csrfRequest = null;
      throw error;
    });
  }
  return csrfRequest;
};

client.interceptors.request.use((config) => {
  config.withCredentials = true;
  config.withXSRFToken = true;
  const method = (config.method || 'get').toLowerCase();
  if (['post', 'put', 'patch', 'delete'].includes(method) && !config.url?.includes('/sanctum/csrf-cookie')) {
    return ensureCsrfCookie().then(() => config);
  }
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
