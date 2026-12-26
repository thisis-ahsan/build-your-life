import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, setToken, getToken } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!getToken()) {
        if (active) setLoading(false);
        return;
      }
      try {
        const { user: loaded } = await authApi.me();
        if (active) setUser(loaded);
      } catch {
        setToken(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  const login = useCallback(async (email, password) => {
    const result = await authApi.login({ email, password });
    setToken(result.token);
    setUser(result.user);
    return result.user;
  }, []);

  const register = useCallback(async (email, password, timezone) => {
    const result = await authApi.register({ email, password, timezone });
    setToken(result.token);
    setUser(result.user);
    return result.user;
  }, []);

  const updateUser = useCallback((updated) => {
    setUser((current) => ({ ...current, ...updated }));
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout().catch(() => {});
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, updateUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
