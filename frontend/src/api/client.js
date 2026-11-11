import axios from 'axios';

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 15000,
  headers: { Accept: 'application/json' },
});

// Keep visited pages instant while still refreshing data periodically.
const GET_CACHE_TTL = 5 * 60 * 1000;
const getCache = new Map();

function cacheKey(url, params) {
  if (!params) return url;
  return `${url}?${Object.keys(params).sort().map((key) => (
    `${encodeURIComponent(key)}=${encodeURIComponent(JSON.stringify(params[key]))}`
  )).join('&')}`;
}

function clearGetCache() {
  getCache.clear();
}

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

client.interceptors.response.use(
  (response) => {
    if (response.config.method !== 'get') clearGetCache();
    return response;
  },
  (error) => {
    const isLogin = error.config?.url?.includes('/auth/login');
    if (error.response?.status === 401 && !isLogin) {
      localStorage.removeItem('token');
      if (window.location.pathname !== '/login') window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

const originalGet = client.get.bind(client);
client.get = async (url, config = {}) => {
  const canCache = !config.skipCache
    && !config.responseType
    && !url.includes('/auth/me');
  if (!canCache) return originalGet(url, config);

  const key = cacheKey(url, config.params);
  const cached = getCache.get(key);
  if (cached && Date.now() - cached.createdAt < GET_CACHE_TTL) {
    return { ...cached.response, config: { ...cached.response.config, ...config } };
  }

  const response = await originalGet(url, config);
  getCache.set(key, { createdAt: Date.now(), response });
  return response;
};

export { clearGetCache };
export default client;