import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, getAuthToken, refreshSession, setAuthToken } from '../api';

export interface User {
  id: string;
  email: string;
  phone: string;
  role: 'WORKER' | 'EMPLOYER' | 'ADMIN' | 'SUPER_ADMIN' | 'RECRUITMENT_PARTNER';
  status: 'ACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION';
  created_at: string;
}

interface AuthContextType {
  user: User | null;
  profile: any | null;
  loading: boolean;
  login: (identifier: string, pass: string) => Promise<void>;
  loginWithOtp: (challengeId: string, code: string) => Promise<void>;
  register: (data: any) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshUser = async () => {
    // Access token is short-lived; try a silent refresh via the HttpOnly cookie
    if (!getAuthToken()) await refreshSession();
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      return;
    }
    try {
      const data = await api.getMe();
      setUser(data.user);
      setProfile(data.profile);
    } catch (err) {
      console.error('Session validation failed:', err);
      setAuthToken(null);
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (identifier: string, pass: string) => {
    const res = await api.login({ identifier, password: pass });
    setAuthToken(res.token);
    setUser(res.user);
    setProfile(res.profile);
  };

  const loginWithOtp = async (challengeId: string, code: string) => {
    const res = await api.verifyOtp(challengeId, code);
    setAuthToken(res.token);
    setUser(res.user);
    setProfile(res.profile);
  };

  const register = async (data: any) => {
    const res = await api.register(data);
    setAuthToken(res.token);
    setUser(res.user);
    // After register, reload user & profile
    await refreshUser();
  };

  const logout = () => {
    api.logout().catch(() => {});
    setAuthToken(null);
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, profile, loading, login, loginWithOtp, register, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
