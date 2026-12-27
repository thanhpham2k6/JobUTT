import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  axiosClient,
  NormalizedApiError,
  setAuthInvalidHandler,
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
} from '../api/axiosClient';
import { ApiSuccessResponse, AuthPayload, SafeUser, UserRole } from '../types/api';

interface AuthContextValue {
  user: SafeUser | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<SafeUser>;
  register: (payload: {
    email: string;
    password: string;
    full_name: string;
    role: Extract<UserRole, 'CANDIDATE' | 'HR'>;
  }) => Promise<AuthPayload>;
  refreshUser: () => Promise<SafeUser | null>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY)
  );
  const [user, setUser] = useState<SafeUser | null>(() => {
    if (!token) return null;
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as SafeUser;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(Boolean(token));
  const initializedRef = useRef(false);

  const persistAuth = useCallback((nextToken: string, nextUser: SafeUser) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
    setLoading(false);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async (): Promise<SafeUser | null> => {
    const savedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!savedToken) {
      setLoading(false);
      return null;
    }
    try {
      const res = await axiosClient.get<ApiSuccessResponse<SafeUser>>('/auth/me');
      if (localStorage.getItem(TOKEN_STORAGE_KEY) !== savedToken) return null;
      const freshUser = res.data.data;
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(freshUser));
      setUser(freshUser);
      return freshUser;
    } catch (err) {
      const shouldLogout =
        err instanceof NormalizedApiError &&
        (err.status === 401 ||
          (err.status === 403 &&
            (err.code === 'ACCOUNT_LOCKED' || err.code === 'EMAIL_NOT_VERIFIED')));
      if (shouldLogout && localStorage.getItem(TOKEN_STORAGE_KEY) === savedToken) {
        logout();
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    setAuthInvalidHandler(() => {
      logout();
    });
    return () => setAuthInvalidHandler(null);
  }, [logout]);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    if (token) {
      void refreshUser();
    } else {
      setLoading(false);
    }
  }, [token, refreshUser]);

  const login = useCallback(
    async (email: string, password: string): Promise<SafeUser> => {
      const res = await axiosClient.post<ApiSuccessResponse<AuthPayload & { access_token: string }>>('/auth/login', {
        email,
        password,
      });
      persistAuth(res.data.data.access_token, res.data.data.user);
      return res.data.data.user;
    },
    [persistAuth]
  );

  const register = useCallback(
    async (payload: {
      email: string;
      password: string;
      full_name: string;
      role: Extract<UserRole, 'CANDIDATE' | 'HR'>;
    }): Promise<AuthPayload> => {
      const res = await axiosClient.post<ApiSuccessResponse<AuthPayload>>(
        '/auth/register',
        payload
      );
      const auth = res.data.data;
      if (auth.access_token) persistAuth(auth.access_token, auth.user);
      else logout();
      return auth;
    },
    [persistAuth, logout]
  );

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, register, refreshUser, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được sử dụng bên trong AuthProvider');
  return ctx;
}
