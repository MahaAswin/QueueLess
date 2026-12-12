import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import type { User, Role, LoginPayload, RegisterPayload, AuthResponse, VerifyOtpPayload, GoogleAuthPayload } from '../types/auth.types';
import { authService } from '../services/authService';
import { tokenStorage } from '../utils/storage';

interface AuthContextType {
  user: User | null;
  role: Role | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<AuthResponse>;
  googleLogin: (payload: GoogleAuthPayload) => Promise<AuthResponse>;
  verifyOtp: (payload: VerifyOtpPayload) => Promise<AuthResponse>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => Promise<void>;
  checkAuthSession: () => Promise<boolean>;
  hasRole: (requiredRoles: Role | Role[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => tokenStorage.getUser());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => !!tokenStorage.getAccessToken());
  const [isLoading, setIsLoading] = useState<boolean>(() => !tokenStorage.getAccessToken() || !tokenStorage.getUser());

  const checkAuthSession = useCallback(async (): Promise<boolean> => {
    const token = tokenStorage.getAccessToken();
    if (!token) {
      setUser(null);
      setIsAuthenticated(false);
      setIsLoading(false);
      return false;
    }

    try {
      const currentUser = await authService.getCurrentUser();
      if (currentUser) {
        setUser(currentUser);
        setIsAuthenticated(true);
        setIsLoading(false);
        return true;
      } else {
        tokenStorage.clearAuth();
        setUser(null);
        setIsAuthenticated(false);
        setIsLoading(false);
        return false;
      }
    } catch {
      tokenStorage.clearAuth();
      setUser(null);
      setIsAuthenticated(false);
      setIsLoading(false);
      return false;
    }
  }, []);

  useEffect(() => {
    checkAuthSession();

    const handleSessionExpired = () => {
      setUser(null);
      setIsAuthenticated(false);
      setIsLoading(false);
    };

    window.addEventListener('queueless:session-expired', handleSessionExpired);
    return () => {
      window.removeEventListener('queueless:session-expired', handleSessionExpired);
    };
  }, [checkAuthSession]);

  const login = useCallback(async (payload: LoginPayload): Promise<AuthResponse> => {
    setIsLoading(true);
    try {
      const response = await authService.login(payload);
      if (response.user && response.accessToken) {
        setUser(response.user);
        setIsAuthenticated(true);
      }
      setIsLoading(false);
      return response;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const googleLogin = useCallback(async (payload: GoogleAuthPayload): Promise<AuthResponse> => {
    setIsLoading(true);
    try {
      const response = await authService.googleAuth(payload);
      if (response.user && response.accessToken) {
        setUser(response.user);
        setIsAuthenticated(true);
      }
      setIsLoading(false);
      return response;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const verifyOtp = useCallback(async (payload: VerifyOtpPayload): Promise<AuthResponse> => {
    setIsLoading(true);
    try {
      const response = await authService.verifyOtp(payload);
      if (response.user && response.accessToken) {
        setUser(response.user);
        setIsAuthenticated(true);
      }
      setIsLoading(false);
      return response;
    } catch (error) {
      setIsLoading(false);
      throw error;
    }
  }, []);

  const register = useCallback(async (payload: RegisterPayload): Promise<User> => {
    setIsLoading(true);
    try {
      const response = await authService.register(payload);
      if (response.user && response.accessToken) {
        setUser(response.user);
        setIsAuthenticated(true);
      }
      setIsLoading(false);
      return response.user || ({ ...payload, id: 'temp' } as User);
    } catch (error) {
      setIsLoading(false);
      throw error;
    }
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    try {
      await authService.logout();
    } finally {
      setUser(null);
      setIsAuthenticated(false);
      setIsLoading(false);
    }
  }, []);

  const role = user?.role || null;

  const hasRole = useCallback(
    (requiredRoles: Role | Role[]): boolean => {
      if (!user) return false;
      const allowed = Array.isArray(requiredRoles) ? requiredRoles : [requiredRoles];
      return allowed.includes(user.role);
    },
    [user]
  );

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      role,
      isAuthenticated,
      isLoading,
      login,
      googleLogin,
      verifyOtp,
      register,
      logout,
      checkAuthSession,
      hasRole,
    }),
    [user, role, isAuthenticated, isLoading, login, googleLogin, verifyOtp, register, logout, checkAuthSession, hasRole]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
