import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import type { Role } from '../../types/auth.types';

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    cancel_on_tap_outside?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      text?: 'signin_with' | 'signup_with' | 'continue_with';
      width?: number;
      shape?: 'rectangular' | 'pill';
    }
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

interface GoogleSignInButtonProps {
  mode: 'login' | 'register';
  role?: Role;
  phone?: string;
  termsAccepted?: boolean;
  disabled?: boolean;
  onTokenReceived: (payload: {
    idToken?: string;
    code?: string;
    codeVerifier?: string;
    redirectUri?: string;
    role?: Role;
    phone?: string;
    termsAccepted?: boolean;
  }) => Promise<void>;
  onError: (message: string) => void;
}

const ANDROID_REDIRECT_URI = 'com.queueless.app://oauth/callback';

function base64UrlEncode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function generatePkcePair(): Promise<{ verifier: string; challenge: string }> {
  const randomBytes = new Uint8Array(32);
  window.crypto.getRandomValues(randomBytes);
  const verifier = base64UrlEncode(randomBytes.buffer);
  const data = new TextEncoder().encode(verifier);
  const digest = await window.crypto.subtle.digest('SHA-256', data);
  const challenge = base64UrlEncode(digest);
  return { verifier, challenge };
}

export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({
  mode,
  role,
  phone,
  termsAccepted,
  disabled = false,
  onTokenReceived,
  onError,
}) => {
  const isNative = Capacitor.isNativePlatform();
  const webClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
  const androidClientId = (import.meta.env.VITE_GOOGLE_ANDROID_CLIENT_ID || webClientId).trim();

  const btnContainerRef = useRef<HTMLDivElement | null>(null);
  const inFlightRef = useRef(false);
  const pkceRef = useRef<{ verifier: string; state: string } | null>(null);

  const [loading, setLoading] = useState(false);
  const [gsiReady, setGsiReady] = useState(false);

  const latestPropsRef = useRef({ role, phone, termsAccepted, onTokenReceived, onError, disabled });
  latestPropsRef.current = { role, phone, termsAccepted, onTokenReceived, onError, disabled };

  // Web: Initialize Google Identity Services button
  useEffect(() => {
    if (isNative || !webClientId) return;

    let cancelled = false;
    let pollTimer: number | null = null;

    const tryInitGsi = () => {
      if (cancelled) return;
      const gsi = window.google?.accounts?.id;
      const container = btnContainerRef.current;
      if (!gsi || !container) return false;

      gsi.initialize({
        client_id: webClientId,
        callback: async (res: GoogleCredentialResponse) => {
          if (inFlightRef.current || latestPropsRef.current.disabled) return;
          if (!res.credential) {
            latestPropsRef.current.onError('Google sign-in was cancelled or returned no credential.');
            return;
          }
          inFlightRef.current = true;
          setLoading(true);
          try {
            await latestPropsRef.current.onTokenReceived({
              idToken: res.credential,
              role: latestPropsRef.current.role,
              phone: latestPropsRef.current.phone,
              termsAccepted: latestPropsRef.current.termsAccepted,
            });
          } finally {
            inFlightRef.current = false;
            setLoading(false);
          }
        },
      });

      container.innerHTML = '';
      gsi.renderButton(container, {
        theme: 'outline',
        size: 'large',
        text: mode === 'register' ? 'signup_with' : 'continue_with',
        width: Math.min(360, container.offsetWidth || 340),
        shape: 'rectangular',
      });
      setGsiReady(true);
      return true;
    };

    if (!tryInitGsi()) {
      pollTimer = window.setInterval(() => {
        if (tryInitGsi() && pollTimer !== null) {
          window.clearInterval(pollTimer);
        }
      }, 250);
    }

    return () => {
      cancelled = true;
      if (pollTimer !== null) window.clearInterval(pollTimer);
    };
  }, [isNative, webClientId, mode]);

  // Capacitor Android: Handle deep-link OAuth callback from system browser / Chrome Custom Tabs
  useEffect(() => {
    if (!isNative) return;

    const listenerPromise = CapacitorApp.addListener('appUrlOpen', async ({ url }) => {
      if (!url || !url.startsWith(ANDROID_REDIRECT_URI)) return;
      if (inFlightRef.current) return;

      try {
        const parsed = new URL(url);
        const errorParam = parsed.searchParams.get('error');
        const code = parsed.searchParams.get('code');
        const returnedState = parsed.searchParams.get('state');
        const pending = pkceRef.current;
        pkceRef.current = null;

        if (errorParam) {
          setLoading(false);
          latestPropsRef.current.onError(
            errorParam === 'access_denied'
              ? 'Google sign-in was cancelled.'
              : `Google authentication failed: ${errorParam}`
          );
          return;
        }

        if (!code || !pending || returnedState !== pending.state) {
          setLoading(false);
          latestPropsRef.current.onError('Invalid OAuth state or missing authorization code. Please try again.');
          return;
        }

        inFlightRef.current = true;
        setLoading(true);
        await latestPropsRef.current.onTokenReceived({
          code,
          codeVerifier: pending.verifier,
          redirectUri: ANDROID_REDIRECT_URI,
          role: latestPropsRef.current.role,
          phone: latestPropsRef.current.phone,
          termsAccepted: latestPropsRef.current.termsAccepted,
        });
      } catch {
        latestPropsRef.current.onError('Failed to process Google authentication callback.');
      } finally {
        inFlightRef.current = false;
        setLoading(false);
      }
    });

    return () => {
      listenerPromise.then((h) => h.remove()).catch(() => {});
    };
  }, [isNative]);

  const handleNativeGoogleClick = async () => {
    if (disabled || loading || inFlightRef.current) return;
    if (!androidClientId) {
      onError('Google Android OAuth Client ID is not configured.');
      return;
    }

    try {
      setLoading(true);
      const { verifier, challenge } = await generatePkcePair();
      const stateBytes = new Uint8Array(16);
      window.crypto.getRandomValues(stateBytes);
      const state = base64UrlEncode(stateBytes.buffer);
      pkceRef.current = { verifier, state };

      const params = new URLSearchParams({
        client_id: androidClientId,
        redirect_uri: ANDROID_REDIRECT_URI,
        response_type: 'code',
        scope: 'openid email profile',
        code_challenge: challenge,
        code_challenge_method: 'S256',
        state,
        prompt: 'select_account',
      });

      const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
      const browserPlugin = (Capacitor as unknown as { Plugins?: { Browser?: { open: (opts: { url: string }) => Promise<void> } } }).Plugins?.Browser;
      if (browserPlugin?.open) {
        await browserPlugin.open({ url: authUrl });
      } else {
        window.open(authUrl, '_system');
      }
    } catch {
      setLoading(false);
      onError('Unable to launch Google sign-in in system browser.');
    }
  };

  if (!isNative && !webClientId) {
    return null;
  }

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      {isNative ? (
        <button
          type="button"
          onClick={handleNativeGoogleClick}
          disabled={disabled || loading}
          style={{
            width: '100%',
            height: 44,
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--color-border)',
            backgroundColor: '#FFFFFF',
            color: '#1F2937',
            fontSize: 14,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            cursor: disabled || loading ? 'not-allowed' : 'pointer',
            opacity: disabled || loading ? 0.65 : 1,
            boxShadow: 'var(--shadow-xs)',
          }}
        >
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
          </svg>
          <span>
            {loading
              ? 'Connecting to Google...'
              : mode === 'register'
                ? 'Sign up with Google'
                : 'Continue with Google'}
          </span>
        </button>
      ) : (
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div
            ref={btnContainerRef}
            style={{
              width: '100%',
              minHeight: 42,
              display: 'flex',
              justifyContent: 'center',
              opacity: disabled || loading ? 0.6 : 1,
              pointerEvents: disabled || loading ? 'none' : 'auto',
            }}
          />
          {(!gsiReady || loading) && (
            <span style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 4 }}>
              {loading ? 'Verifying Google sign-in...' : 'Loading Google sign-in...'}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
