import { apiClient } from '../api/axiosClient';
import type {
  AuthResponse,
  LoginPayload,
  RegisterPayload,
  User,
  VerifyOtpPayload,
  ResendOtpPayload,
  SendRegistrationOtpPayload,
  GoogleAuthPayload,
} from '../types/auth.types';
import { tokenStorage } from '../utils/storage';

export const authService = {
  async login(payload: LoginPayload): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>('/api/auth/login', payload);
    const data = response.data;
    if (data.accessToken) {
      tokenStorage.setTokens(data.accessToken, data.refreshToken);
      if (data.user) {
        tokenStorage.setUser(data.user);
      }
    }
    return data;
  },

  async verifyOtp(payload: VerifyOtpPayload): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>('/api/auth/verify-otp', payload);
    const data = response.data;
    if (data.accessToken) {
      tokenStorage.setTokens(data.accessToken, data.refreshToken);
      if (data.user) {
        tokenStorage.setUser(data.user);
      }
    }
    return data;
  },

  async resendOtp(payload: ResendOtpPayload): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>('/api/auth/resend-otp', payload);
    return response.data;
  },

  async sendRegistrationOtp(payload: SendRegistrationOtpPayload): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>('/api/auth/send-registration-otp', payload);
    return response.data;
  },

  async register(payload: RegisterPayload): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>('/api/auth/register', payload);
    const data = response.data;
    if (data.accessToken) {
      tokenStorage.setTokens(data.accessToken, data.refreshToken);
      if (data.user) {
        tokenStorage.setUser(data.user);
      }
    }
    return data;
  },

  async googleAuth(payload: GoogleAuthPayload): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>('/api/auth/google', payload);
    const data = response.data;
    if (data.accessToken) {
      tokenStorage.setTokens(data.accessToken, data.refreshToken);
      if (data.user) {
        tokenStorage.setUser(data.user);
      }
    }
    return data;
  },

  async getCurrentUser(): Promise<User> {
    const response = await apiClient.get<User>('/api/auth/me');
    if (response.data) {
      tokenStorage.setUser(response.data);
    }
    return response.data;
  },

  async logout(): Promise<void> {
    try {
      const refreshToken = tokenStorage.getRefreshToken();
      await apiClient.post('/api/auth/logout', { refreshToken });
    } catch {
      // Soft fail on network issues during logout
    } finally {
      tokenStorage.clearAuth();
    }
  },
};
