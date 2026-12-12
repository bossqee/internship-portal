export const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/+$/, '');

const DEFAULT_CACHE_TTL_MS = 15000;
const getCache = new Map();
const inflightGets = new Map();

let activeRequests = 0;
const loadingListeners = new Set();

function emitLoadingChange() {
  for (const listener of loadingListeners) {
    try {
      listener(activeRequests);
    } catch (_err) {}
  }
}

export function subscribeApiLoading(listener) {
  loadingListeners.add(listener);
  listener(activeRequests);
  return () => {
    loadingListeners.delete(listener);
  };
}

export function clearApiCache(prefix) {
  if (!prefix) {
    getCache.clear();
    return;
  }
  for (const key of getCache.keys()) {
    if (key.includes(prefix)) {
      getCache.delete(key);
    }
  }
}

export function getStoredToken() {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem('ctc_intern_token');
}

export function setStoredToken(token) {
  clearApiCache();
  if (typeof window === 'undefined') return;
  if (token) {
    window.localStorage.setItem('ctc_intern_token', token);
  } else {
    window.localStorage.removeItem('ctc_intern_token');
  }
}

export async function apiFetch(path, options = {}) {
  const {
    method = 'GET',
    body,
    headers = {},
    token: explicitToken,
    noCache = false,
    cacheTtl = DEFAULT_CACHE_TTL_MS,
  } = options;

  const upperMethod = String(method || 'GET').toUpperCase();
  const token = explicitToken !== undefined ? explicitToken : getStoredToken();
  const cacheKey = `${token || 'anon'}:${path}`;

  if (upperMethod === 'GET' && !noCache && cacheTtl > 0) {
    const cached = getCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
    if (inflightGets.has(cacheKey)) {
      return inflightGets.get(cacheKey);
    }
  }

  const requestHeaders = { ...headers };
  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  let requestBody = body;
  if (body && !(body instanceof FormData) && typeof body !== 'string') {
    requestHeaders['Content-Type'] = 'application/json';
    requestBody = JSON.stringify(body);
  }

  const runFetch = async () => {
    activeRequests += 1;
    emitLoadingChange();
    try {
      const res = await fetch(`${API_BASE}${path}`, {
        method: upperMethod,
        headers: requestHeaders,
        body: requestBody,
      });

      let payload = null;
      try {
        payload = await res.json();
      } catch (_err) {
        payload = null;
      }

      if (!res.ok || (payload && payload.ok === false)) {
        const message = payload?.error?.message || `เกิดข้อผิดพลาดในการเชื่อมต่อ (${res.status})`;
        const err = new Error(message);
        err.status = res.status;
        throw err;
      }

      const data = payload ? payload.data : null;

      if (upperMethod === 'GET') {
        if (!noCache && cacheTtl > 0) {
          getCache.set(cacheKey, { data, expiresAt: Date.now() + cacheTtl });
        }
      } else {
        clearApiCache();
      }

      return data;
    } finally {
      activeRequests = Math.max(0, activeRequests - 1);
      emitLoadingChange();
    }
  };

  if (upperMethod === 'GET' && !noCache && cacheTtl > 0) {
    const promise = runFetch().finally(() => {
      inflightGets.delete(cacheKey);
    });
    inflightGets.set(cacheKey, promise);
    return promise;
  }

  return runFetch();
}
