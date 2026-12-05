import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AdminPermission, Language, UserRole } from '@localbook/shared';
import { apiRequest, setAccessToken } from '../services/api';
import { useI18n } from './I18nContext';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  avatarUrl?: string | null;
  role: UserRole;
  adminPermissions: AdminPermission[];
  preferredLanguage: Language;
  emailVerifiedAt?: string | null;
  onboardingCompleted: boolean;
  interests?: string[];
  subscription?: {
    id: string;
    status: string;
    billingInterval: string;
    currentPeriodEnd: string;
    cancelAtPeriodEnd: boolean;
    plan: {
      id: string;
      tier: string;
      name: string;
      nameAm: string;
      maxListings: number;
      maxServicesPerListing: number;
      maxPhotosPerListing: number;
      analyticsEnabled: boolean;
    };
  } | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    role: 'CUSTOMER' | 'BUSINESS_OWNER';
    phone?: string;
    preferredLanguage: Language;
  }) => Promise<AuthUser>;
  loginWithGoogle: (credential: string, role?: 'CUSTOMER' | 'BUSINESS_OWNER') => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { setLanguage } = useI18n();

  const syncUserLanguage = useCallback(
    (u: AuthUser | null) => {
      if (u?.preferredLanguage === 'am' || u?.preferredLanguage === 'en') {
        setLanguage(u.preferredLanguage);
      }
    },
    [setLanguage],
  );

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await apiRequest<AuthUser>('/auth/me');
      setUser(data);
      syncUserLanguage(data);
    } catch {
      setUser(null);
      setAccessToken(null);
    }
  }, [syncUserLanguage]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{ user: AuthUser; accessToken: string }>('/auth/refresh', {
          method: 'POST',
          skipAuthRefresh: true,
        });
        if (!active) return;
        setAccessToken(res.data.accessToken);
        const meRes = await apiRequest<AuthUser>('/auth/me');
        if (!active) return;
        setUser(meRes.data);
        syncUserLanguage(meRes.data);
      } catch {
        if (active) {
          setAccessToken(null);
          setUser(null);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [syncUserLanguage]);

  const login = async (email: string, password: string) => {
    const res = await apiRequest<{ user: AuthUser; accessToken: string }>('/auth/login', {
      method: 'POST',
      body: { email, password },
      skipAuthRefresh: true,
    });
    setAccessToken(res.data.accessToken);
    const meRes = await apiRequest<AuthUser>('/auth/me');
    setUser(meRes.data);
    syncUserLanguage(meRes.data);
    return meRes.data;
  };

  const register = async (input: {
    name: string;
    email: string;
    password: string;
    role: 'CUSTOMER' | 'BUSINESS_OWNER';
    phone?: string;
    preferredLanguage: Language;
  }) => {
    const res = await apiRequest<{ user: AuthUser; accessToken: string }>('/auth/register', {
      method: 'POST',
      body: input,
      skipAuthRefresh: true,
    });
    setAccessToken(res.data.accessToken);
    const meRes = await apiRequest<AuthUser>('/auth/me');
    setUser(meRes.data);
    syncUserLanguage(meRes.data);
    return meRes.data;
  };

  const loginWithGoogle = async (credential: string, role?: 'CUSTOMER' | 'BUSINESS_OWNER') => {
    const res = await apiRequest<{ user: AuthUser; accessToken: string }>('/auth/google', {
      method: 'POST',
      body: { credential, role },
      skipAuthRefresh: true,
    });
    setAccessToken(res.data.accessToken);
    const meRes = await apiRequest<AuthUser>('/auth/me');
    setUser(meRes.data);
    syncUserLanguage(meRes.data);
    return meRes.data;
  };

  const logout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST', skipAuthRefresh: true });
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, isLoading, login, register, loginWithGoogle, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
