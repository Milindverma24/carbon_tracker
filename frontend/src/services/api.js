import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';

const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 second timeout to prevent hanging requests
});

const AUTH_ENDPOINTS = ['/api/auth/login', '/api/auth/refresh', '/api/auth/register', '/api/auth/demo', '/api/auth/logout'];
const isAuthEndpoint = (url = '') => AUTH_ENDPOINTS.some((path) => url.includes(path));

/** Seconds since the epoch at which a JWT expires, or null if it can't be read. */
function expiryOf(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(payload));
    return typeof exp === 'number' ? exp : null;
  } catch {
    return null;
  }
}

/** True if the access token has expired or will within 30 seconds. */
function expiresSoon(token) {
  const exp = expiryOf(token);
  return exp !== null && exp * 1000 - Date.now() < 30_000;
}

// ── Token refresh ─────────────────────────────────────────────────────────────
// One refresh at a time: every request that needs a new token waits for the same call.
// The server rotates the refresh token on each use, so two parallel refreshes would race.
let refreshPromise = null;

/** Resolves to a usable access token. `rejected` is a token the server just refused, never to be reused. */
function refreshSession(rejected = null) {
  if (!refreshPromise) {
    refreshPromise = doRefresh(rejected).finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

async function doRefresh(rejected) {
  // Another tab may have refreshed already: use its token rather than spending the refresh token again.
  const current = localStorage.getItem('token');
  if (current && current !== rejected && !expiresSoon(current)) return current;

  const refreshToken = localStorage.getItem('refreshToken');
  if (!refreshToken) throw new Error('No refresh token');
  try {
    const res = await axios.post(`${BASE_URL}/api/auth/refresh`, { refreshToken }, { timeout: 30000 });
    if (!(res.status === 200 && res.data?.success)) throw new Error('Token refresh was refused');
    const { accessToken, refreshToken: newRefreshToken } = res.data.data;
    localStorage.setItem('token', accessToken);
    if (newRefreshToken) localStorage.setItem('refreshToken', newRefreshToken);
    return accessToken;
  } catch (err) {
    // Refused because another tab rotated the refresh token in the meantime: use the new session.
    const latest = localStorage.getItem('token');
    if (localStorage.getItem('refreshToken') !== refreshToken && latest && latest !== rejected && !expiresSoon(latest)) return latest;
    throw err;
  }
}

/** True when the server answered the refresh and said no (as opposed to a network problem). */
const refreshWasRejected = (err) => !!err?.response || err?.message === 'No refresh token' || err?.message === 'Token refresh was refused';

// ── Request Interceptor ───────────────────────────────────────────────────────
// Attaches the access token. If it is about to expire, refreshes it first, so requests
// don't go out with a stale token, fail with 401 and have to be sent again.
api.interceptors.request.use(async (config) => {
  let token = localStorage.getItem('token');
  if (token && !isAuthEndpoint(config.url) && expiresSoon(token) && localStorage.getItem('refreshToken')) {
    try {
      token = await refreshSession();
    } catch (err) {
      if (refreshWasRejected(err)) {
        clearSessionAndRedirect();
        throw err;
      }
      // Network trouble: send the request anyway and let the 401 handling below deal with it.
    }
  }
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  return config;
});

// ── Response Interceptor ──────────────────────────────────────────────────────
// A 401 means the access token was rejected (expired early, or the clock is off). Refresh once
// and send the request again; if the refresh is refused, the session is over.
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status !== 401 || !originalRequest || originalRequest._retry || isAuthEndpoint(originalRequest.url)) {
      return Promise.reject(error);
    }
    originalRequest._retry = true;

    if (!localStorage.getItem('refreshToken')) {
      clearSessionAndRedirect();
      return Promise.reject(error);
    }

    // Sent with an old token that has been replaced since: just send it again with the new one.
    const sentWith = String(originalRequest.headers?.Authorization || '').replace('Bearer ', '');
    const current = localStorage.getItem('token');
    let token = current && current !== sentWith ? current : null;

    if (!token) {
      try {
        token = await refreshSession(sentWith);
      } catch (refreshError) {
        clearSessionAndRedirect();
        return Promise.reject(refreshError);
      }
    }
    originalRequest.headers['Authorization'] = `Bearer ${token}`;
    return api(originalRequest);
  }
);

/**
 * Clears all auth state from localStorage and redirects to login.
 * Used when token refresh fails or no refresh token is available.
 */
function clearSessionAndRedirect() {
  // No tokens left means the person signed out themselves (a request that was still in flight
  // came back 401). That isn't an expired session, so don't send them to the sign-in page.
  const hadSession = localStorage.getItem('token') || localStorage.getItem('refreshToken');
  localStorage.removeItem('token');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('user');
  // Use replace to prevent back button returning to authenticated page
  if (hadSession && !window.location.pathname.includes('/login')) {
    window.location.replace('/login?session=expired');
  }
}

/** Human-readable message from an Axios error (ApiResponse message or first validation error). */
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error?.response) {
    return error?.code === 'ECONNABORTED'
      ? 'The server took too long to respond. Please try again.'
      : "Can't reach the server. Check your connection and try again.";
  }
  const data = error.response.data;
  if (data?.data && typeof data.data === 'object' && !Array.isArray(data.data)) {
    const first = Object.values(data.data)[0];
    if (typeof first === 'string') return first;
  }
  if (typeof data?.message === 'string' && data.message) return data.message;
  return fallback;
}

export default api;
