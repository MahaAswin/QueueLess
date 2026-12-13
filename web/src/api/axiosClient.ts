import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { tokenStorage } from '../utils/storage';
import type { AuthResponse } from '../types/auth.types';
import { getApiBaseUrl } from './config';
import { loadingTracker } from '../services/loadingTracker';

const BASE_URL = getApiBaseUrl();
const REFRESH_TIMEOUT_MS = 20_000;

interface TrackedRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _tracked?: boolean;
  _reqId?: string;
  _startedAt?: number;
}

let requestSequence = 0;

function sanitizeEndpointPath(url?: string): string {
  if (!url) return '/';
  const withoutBase = url.startsWith(BASE_URL) && BASE_URL ? url.slice(BASE_URL.length) : url;
  return withoutBase.split('?')[0] || '/';
}

function finalizeTrackedRequest(
  config: TrackedRequestConfig | undefined,
  outcome: 'SUCCESS' | 'HTTP_ERROR' | 'TIMEOUT' | 'CANCELLED' | 'NETWORK_ERROR' | 'SETUP_ERROR',
  httpStatus?: number
): void {
  const durationMs =
    typeof config?._startedAt === 'number'
      ? Math.round(performance.now() - config._startedAt)
      : -1;
  const method = (config?.method || 'GET').toUpperCase();
  const path = sanitizeEndpointPath(config?.url);

  if (config?._tracked) {
    loadingTracker.stopRequest(config._reqId);
    config._tracked = false;
  } else if (!config) {
    loadingTracker.stop();
  }

  const statusPart = typeof httpStatus === 'number' ? ` status=${httpStatus}` : '';
  console.info(
    `[QueueLessAPI] method=${method} path=${path} outcome=${outcome}${statusPart} durationMs=${durationMs}`
  );
}

export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 120000, // 120 seconds to safely accommodate Render free tier cold starts
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Request Interceptor: Attach JWT Bearer Token & Notify Loading Tracker
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const trackedConfig = config as TrackedRequestConfig;
    const isSilent = config.headers?.['X-Silent-Loading'] === 'true' || config.url?.includes('/api/health');

    trackedConfig._startedAt = performance.now();
    if (!isSilent) {
      const reqId = `req_${++requestSequence}`;
      trackedConfig._reqId = reqId;
      trackedConfig._tracked = true;
      loadingTracker.startRequest(reqId);
    }

    const token = tokenStorage.getAccessToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => {
    const cfg = error?.config as TrackedRequestConfig | undefined;
    finalizeTrackedRequest(cfg, 'SETUP_ERROR');
    return Promise.reject(error);
  }
);

// Response Interceptor: Handle Token Expiration and Refresh Queue
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (token) {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

apiClient.interceptors.response.use(
  (response) => {
    finalizeTrackedRequest(response.config as TrackedRequestConfig, 'SUCCESS', response.status);
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as TrackedRequestConfig | undefined;

    if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
      finalizeTrackedRequest(originalRequest, 'CANCELLED');
      return Promise.reject(error);
    }

    if (error.code === 'ECONNABORTED' || /timeout/i.test(error.message || '')) {
      finalizeTrackedRequest(originalRequest, 'TIMEOUT');
      return Promise.reject(error);
    }

    if (!error.response) {
      finalizeTrackedRequest(originalRequest, 'NETWORK_ERROR');
      return Promise.reject(error);
    }

    finalizeTrackedRequest(originalRequest, 'HTTP_ERROR', error.response.status);

    if (error.response.status !== 401 || !originalRequest) {
      return Promise.reject(error);
    }

    const requestUrl = originalRequest.url || '';

    // Auth endpoints should never trigger refresh interceptor
    const isAuthEndpoint =
      requestUrl.includes('/api/auth/login') ||
      requestUrl.includes('/api/auth/register') ||
      requestUrl.includes('/api/auth/google') ||
      requestUrl.includes('/api/auth/refresh') ||
      requestUrl.includes('/api/auth/logout');

    if (isAuthEndpoint || originalRequest._retry) {
      return Promise.reject(error);
    }

    const refreshToken = tokenStorage.getRefreshToken();
    if (!refreshToken) {
      tokenStorage.clearAuth();
      try {
        sessionStorage.setItem('queueless_session_expired_msg', 'Your session has expired. Please sign in again.');
      } catch {
        // Ignore storage errors
      }
      window.dispatchEvent(
        new CustomEvent('queueless:session-expired', {
          detail: { reason: 'Your session has expired. Please sign in again.' },
        })
      );
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise<string>((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      })
        .then((token) => {
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${token}`;
          }
          originalRequest._tracked = false;
          originalRequest._reqId = undefined;
          return apiClient(originalRequest);
        })
        .catch((err) => Promise.reject(err));
    }

    originalRequest._retry = true;
    isRefreshing = true;

    const refreshStart = performance.now();
    try {
      const response = await axios.post<AuthResponse>(
        `${BASE_URL}/api/auth/refresh`,
        { refreshToken },
        {
          timeout: REFRESH_TIMEOUT_MS,
          headers: { 'Content-Type': 'application/json' },
        }
      );

      console.info(
        `[QueueLessAPI] method=POST path=/api/auth/refresh outcome=SUCCESS status=${response.status} durationMs=${Math.round(
          performance.now() - refreshStart
        )}`
      );

      const data = response.data;
      if (data && data.accessToken) {
        tokenStorage.setTokens(data.accessToken, data.refreshToken || refreshToken);
        if (data.user) {
          tokenStorage.setUser(data.user);
        }

        processQueue(null, data.accessToken);

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${data.accessToken}`;
        }

        originalRequest._tracked = false;
        originalRequest._reqId = undefined;
        return apiClient(originalRequest);
      } else {
        throw new Error('Refresh response missing token');
      }
    } catch (refreshErr) {
      const refreshStatus = axios.isAxiosError(refreshErr) ? refreshErr.response?.status : undefined;
      const refreshOutcome = axios.isAxiosError(refreshErr) && (refreshErr.code === 'ECONNABORTED' || /timeout/i.test(refreshErr.message || ''))
        ? 'TIMEOUT'
        : refreshStatus
          ? 'HTTP_ERROR'
          : 'NETWORK_ERROR';
      console.warn(
        `[QueueLessAPI] method=POST path=/api/auth/refresh outcome=${refreshOutcome}${
          refreshStatus ? ` status=${refreshStatus}` : ''
        } durationMs=${Math.round(performance.now() - refreshStart)}`
      );

      processQueue(refreshErr, null);
      tokenStorage.clearAuth();
      try {
        sessionStorage.setItem(
          'queueless_session_expired_msg',
          'Your session expired or could not be refreshed. Please sign in again.'
        );
      } catch {
        // Ignore storage errors
      }
      window.dispatchEvent(
        new CustomEvent('queueless:session-expired', {
          detail: { reason: 'Your session expired or could not be refreshed. Please sign in again.' },
        })
      );
      return Promise.reject(refreshErr);
    } finally {
      isRefreshing = false;
    }
  }
);
