import axios from 'axios';

// The session itself lives in an HttpOnly cookie that JavaScript cannot read.
// The only secret we hold is the CSRF token, and only in memory.
let csrfToken = null;
let onUnauthorized = null;

export const setCsrfToken = (token) => {
  csrfToken = token;
};

export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

const SAFE_METHODS = ['get', 'head', 'options'];

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const method = (config.method || 'get').toLowerCase();
  if (csrfToken && !SAFE_METHODS.includes(method)) {
    config.headers['X-CSRF-Token'] = csrfToken;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    // A 401 from a normal request means the session ended. Auth calls handle their own 401s.
    if (status === 401 && !url.startsWith('/auth/') && onUnauthorized) {
      onUnauthorized();
    }
    return Promise.reject(error);
  },
);

export default api;