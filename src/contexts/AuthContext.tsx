import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, AUTH_TOKEN_KEY } from '@/services/api';

export type UserRole =
  | 'SUPER_ADMIN'
  | 'WHITE_LABEL_ADMIN'
  | 'REFERRAL_PARTNER'
  | 'CLIENT_ADMIN'
  | 'CLIENT_USER';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  partnerId?: string | null;
  clientId?: string | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (email: string, password: string, turnstileToken?: string) => Promise<AuthUser>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = async () => {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }
    try {
      const { data } = await api.get<{ user: AuthUser }>('/api/auth/me');
      setUser(data.user);
    } catch {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (email: string, password: string, turnstileToken?: string) => {
    const { data } = await api.post<{ token: string; user: AuthUser }>('/api/auth/login', {
      email,
      password,
      ...(turnstileToken ? { turnstileToken } : {}),
    });
    localStorage.setItem(AUTH_TOKEN_KEY, data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider.');
  }
  return ctx;
}
