'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, clearApiCache, getStoredToken, setStoredToken } from './api';

const AuthContext = createContext(null);
const USER_CACHE_KEY = 'ctc_intern_user_cache';

function readCachedUser() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(USER_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_err) {
    return null;
  }
}

function writeCachedUser(user) {
  if (typeof window === 'undefined') return;
  try {
    if (user) {
      window.sessionStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
    } else {
      window.sessionStorage.removeItem(USER_CACHE_KEY);
    }
  } catch (_err) {}
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async (overrideToken) => {
    const activeToken = overrideToken !== undefined ? overrideToken : getStoredToken();
    if (!activeToken) {
      setUser(null);
      setToken(null);
      writeCachedUser(null);
      setLoading(false);
      return null;
    }

    try {
      const me = await apiFetch('/api/auth/me', { token: activeToken, noCache: true });
      setToken(activeToken);
      setUser(me);
      writeCachedUser(me);
      return me;
    } catch (_err) {
      setStoredToken(null);
      writeCachedUser(null);
      setToken(null);
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const activeToken = getStoredToken();
    const cachedUser = activeToken ? readCachedUser() : null;
    if (activeToken && cachedUser) {
      setToken(activeToken);
      setUser(cachedUser);
      setLoading(false);
      refreshUser(activeToken);
    } else {
      refreshUser(activeToken);
    }
  }, [refreshUser]);

  const login = useCallback(async ({ identifier, secret, role }) => {
    const result = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { identifier, secret, role },
    });
    setStoredToken(result.token);
    setToken(result.token);
    if (result.user) {
      setUser(result.user);
      writeCachedUser(result.user);
      setLoading(false);
    }
    return result.user;
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    writeCachedUser(null);
    clearApiCache();
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
