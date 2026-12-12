import React, { useEffect, useRef, useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { Role } from '../../types/auth.types';
import { logGoogleAuthStage, startGoogleAuthTrace } from '../../utils/googleAuthDiagnostics';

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

interface GoogleAuthNativePlugin {
  signIn: (options: { serverClientId: string }) => Promise<{ idToken: string }>;
}

const GoogleAuthNative = registerPlugin<GoogleAuthNativePlugin>('GoogleAuth');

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
    role?: Role;
    phone?: string;
    termsAccepted?: boolean;
  }) => Promise<void>;
  onError: (message: string) => void;
}

let gsiInitializedClientId: string | null = null;
let activeGsiCallback: ((res: GoogleCredentialResponse) => void) | null = null;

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

  const btnContainerRef = useRef<HTMLDivElement | null>(null);
  const inFlightRef = useRef(false);

  const [loading, setLoading] = useState(false);
  const [gsiReady, setGsiReady] = useState(false);

  const latestPropsRef = useRef({ role, phone, termsAccepted, onTokenReceived, onError, disabled });
  latestPropsRef.current = { role, phone, termsAccepted, onTokenReceived, onError, disabled };

  // Web: Initialize Google Identity Services button
  useEffect(() => {
    if (isNative || !webClientId) return;

    let cancelled = false;
    let pollTimer: number | null = null;

    const tryInitGsi = (): boolean => {
      if (cancelled) return false;
      const gsi = window.google?.accounts?.id;
      const container = btnContainerRef.current;
      if (!gsi || !container) return false;

      activeGsiCallback = (res: GoogleCredentialResponse) => {
        if (inFlightRef.current || latestPropsRef.current.disabled) return;
        startGoogleAuthTrace('web', mode);
        logGoogleAuthStage('GOOGLE_CALLBACK_RECEIVED', { hasCredential: Boolean(res.credential) });
        if (!res.credential) {
          latestPropsRef.current.onError('Google sign-in was cancelled or returned no credential.');
          return;
        }
        logGoogleAuthStage('ID_TOKEN_RECEIVED', { tokenLength: res.credential.length });
        inFlightRef.current = true;
        setLoading(true);
        void (async () => {
          try {
            await latestPropsRef.current.onTokenReceived({
              idToken: res.credential,
              role: latestPropsRef.current.role,
              phone: latestPropsRef.current.phone,
              termsAccepted: latestPropsRef.current.termsAccepted,
            });
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Google sign-in failed. Please try again.';
            latestPropsRef.current.onError(msg);
          } finally {
            inFlightRef.current = false;
            setLoading(false);
          }
        })();
      };

      if (gsiInitializedClientId !== webClientId) {
        gsi.initialize({
          client_id: webClientId,
          callback: (res: GoogleCredentialResponse) => {
            activeGsiCallback?.(res);
          },
        });
        gsiInitializedClientId = webClientId;
      }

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

  // Capacitor Android: Native Credential Manager Sign-In (no browser redirect)
  const handleNativeGoogleClick = async () => {
    if (disabled || loading || inFlightRef.current) return;
    if (!webClientId) {
      onError('Google Web Client ID (VITE_GOOGLE_CLIENT_ID) is not configured.');
      return;
    }

    startGoogleAuthTrace('android-native', mode);
    inFlightRef.current = true;
    setLoading(true);
    try {
      logGoogleAuthStage('GOOGLE_AUTH_OPENED');
      const result = await GoogleAuthNative.signIn({ serverClientId: webClientId });
      logGoogleAuthStage('GOOGLE_CALLBACK_RECEIVED', { hasToken: Boolean(result?.idToken) });
      if (!result?.idToken) {
        onError('Google sign-in did not return an ID token.');
        return;
      }
      logGoogleAuthStage('ID_TOKEN_RECEIVED', { tokenLength: result.idToken.length });
      await latestPropsRef.current.onTokenReceived({
        idToken: result.idToken,
        role: latestPropsRef.current.role,
        phone: latestPropsRef.current.phone,
        termsAccepted: latestPropsRef.current.termsAccepted,
      });
    } catch (err: unknown) {
      const errObj = err as { code?: string; message?: string } | undefined;
      logGoogleAuthStage('GOOGLE_CALLBACK_RECEIVED', { status: 'ERROR', errorCode: errObj?.code || 'UNKNOWN' });
      if (errObj?.code === 'CANCELLED') {
        onError('Google sign-in was cancelled.');
      } else {
        onError(errObj?.message || 'Google sign-in failed on this device.');
      }
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  };

  if (!webClientId) {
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
              ? 'Signing in with Google...'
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
