import axios from 'axios';
import { apiClient } from '../api/axiosClient';
import { getApiBaseUrl } from '../api/config';
import { logGoogleAuthStage } from '../utils/googleAuthDiagnostics';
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
    const effectiveBaseUrl = getApiBaseUrl() || '(relative-origin)';
    logGoogleAuthStage('BACKEND_REQUEST_STARTED', {
      backendUrl: effectiveBaseUrl,
      endpoint: '/api/auth/google',
    });
    try {
      const response = await apiClient.post<AuthResponse>('/api/auth/google', payload);
      const data = response.data;
      logGoogleAuthStage('BACKEND_RESPONSE_RECEIVED', {
        httpStatus: response.status,
        authStatus: data.status,
      });
      if (data.accessToken) {
        tokenStorage.setTokens(data.accessToken, data.refreshToken);
        if (data.user) {
          tokenStorage.setUser(data.user);
        }
        logGoogleAuthStage('JWT_STORED', { authStatus: data.status });
      }
      return data;
    } catch (err: unknown) {
      const httpStatus = axios.isAxiosError(err) ? (err.response?.status ?? 'NETWORK_OR_TIMEOUT') : 'UNKNOWN';
      const errorCode = axios.isAxiosError(err) ? (err.code || 'AXIOS_ERROR') : 'ERROR';
      logGoogleAuthStage('BACKEND_RESPONSE_RECEIVED', {
        httpStatus: String(httpStatus),
        errorCode,
      });
      throw err;
    }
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
