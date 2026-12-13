import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, ArrowRight, CloudLightning, Sparkles, Store, UserCheck } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { getRoleHomeRoute, isRouteAllowedForRole } from '../../utils/auth';
import { logGoogleAuthStage } from '../../utils/googleAuthDiagnostics';
import { getApiErrorMessage } from '../../utils/errors';
import { AuthErrorModal, type AuthErrorCategory } from '../../components/auth/AuthErrorModal';
import { EmailOtpVerification } from '../../components/auth/EmailOtpVerification';
import { ShopApprovalStatusCard } from '../../components/auth/ShopApprovalStatusCard';
import { GoogleSignInButton } from '../../components/auth/GoogleSignInButton';
import { SuspendedAccountScreen } from './SuspendedAccountScreen';
import type { AuthResponse, EmailOtpPurpose, GoogleAuthPayload } from '../../types/auth.types';

type AuthStep = 'CREDENTIALS' | 'OTP_VERIFICATION' | 'SHOP_PENDING' | 'SHOP_REJECTED' | 'SUSPENDED';

export const LoginPage: React.FC = () => {
  const { login, googleLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [authStep, setAuthStep] = useState<AuthStep>('CREDENTIALS');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSeconds, setSubmitSeconds] = useState(0);

  // OTP Journey State
  const [otpEmail, setOtpEmail] = useState('');
  const [otpMaskedEmail, setOtpMaskedEmail] = useState('');
  const [otpPurpose, setOtpPurpose] = useState<EmailOtpPurpose>('CUSTOMER_LOGIN');
  const [otpCooldown, setOtpCooldown] = useState(60);
  const [suspendedEmail, setSuspendedEmail] = useState('');

  // Shop Approval Journey State
  const [shopStatusData, setShopStatusData] = useState<{
    shopName?: string;
    shopStatus?: 'PENDING' | 'INACTIVE' | 'REJECTED';
    message?: string;
  }>({});

  const [errorModal, setErrorModal] = useState<{
    isOpen: boolean;
    category: AuthErrorCategory;
    title: string;
    message: string;
  }>({
    isOpen: false,
    category: 'INVALID_CREDENTIALS',
    title: '',
    message: '',
  });

  const emailInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  // Auto-transition to OTP if redirected from registration or unverified session
  useEffect(() => {
    const state = location.state as any;
    if (state?.email) {
      setEmail(state.email);
    }
    if (state?.verifyRequired && state?.email) {
      setOtpEmail(state.email);
      setOtpMaskedEmail(state.maskedEmail || state.email);
      setOtpPurpose(state.role === 'SHOP_OWNER' ? 'SHOP_OWNER_LOGIN' : 'CUSTOMER_LOGIN');
      setOtpCooldown(state.cooldownSeconds || 60);
      setAuthStep('OTP_VERIFICATION');
    }
    try {
      const expiredMsg = sessionStorage.getItem('queueless_session_expired_msg');
      if (expiredMsg) {
        sessionStorage.removeItem('queueless_session_expired_msg');
        setErrorModal({
          isOpen: true,
          category: 'INVALID_CREDENTIALS',
          title: 'Session Expired',
          message: expiredMsg,
        });
      }
    } catch {
      // Ignore storage errors
    }
  }, [location.state]);

  useEffect(() => {
    let timer: any = null;
    if (isSubmitting) {
      setSubmitSeconds(0);
      timer = setInterval(() => {
        setSubmitSeconds((s) => s + 1);
      }, 1000);
    } else {
      setSubmitSeconds(0);
    }
    return () => clearInterval(timer);
  }, [isSubmitting]);

  const from = (location.state as any)?.from?.pathname || null;

  const handleAuthResponse = (response: AuthResponse, fallbackEmail = '') => {
    const resolvedEmail = response.email || fallbackEmail;

    if (response.status === 'SUSPENDED' || response.status === 'PERMANENTLY_BANNED') {
      setSuspendedEmail(resolvedEmail);
      setAuthStep('SUSPENDED');
      return;
    }

    if (response.status === 'EMAIL_VERIFICATION_REQUIRED') {
      setOtpEmail(resolvedEmail);
      setOtpMaskedEmail(response.maskedEmail || resolvedEmail);
      setOtpPurpose(response.role === 'SHOP_OWNER' ? 'SHOP_OWNER_LOGIN' : 'CUSTOMER_LOGIN');
      setOtpCooldown(response.cooldownSeconds || 60);
      setAuthStep('OTP_VERIFICATION');
      return;
    }

    if (response.status === 'SHOP_PENDING_APPROVAL') {
      setShopStatusData({
        shopName: response.shopName,
        shopStatus: 'PENDING',
        message: response.message,
      });
      setAuthStep('SHOP_PENDING');
      return;
    }

    if (response.status === 'SHOP_REJECTED') {
      setShopStatusData({
        shopName: response.shopName,
        shopStatus: 'INACTIVE',
        message: response.message,
      });
      setAuthStep('SHOP_REJECTED');
      return;
    }

    if (response.user) {
      const roleHome = getRoleHomeRoute(response.user.role);
      const targetPath = (from && isRouteAllowedForRole(from, response.user.role))
        ? from
        : roleHome;

      navigate(targetPath, { replace: true });
      logGoogleAuthStage('NAVIGATION_COMPLETED', { targetPath });
    }
  };

  const handleGoogleAuth = async (payload: GoogleAuthPayload) => {
    try {
      setIsSubmitting(true);
      const response = await googleLogin(payload);
      handleAuthResponse(response);
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Google sign-in failed. Please try again.');
      setErrorModal({
        isOpen: true,
        category: 'INVALID_CREDENTIALS',
        title: 'Google Sign-In Failed',
        message: msg,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    const trimmedEmail = email.trim();

    // 1. Client-side Pre-Validation for immediate, specific feedback
    if (!trimmedEmail) {
      setFieldErrors({ email: 'Please enter your email address' });
      setErrorModal({
        isOpen: true,
        category: 'VALIDATION_ERROR',
        title: 'Email Address Required',
        message: 'Please enter your email address to sign in to your QueueLess account.',
      });
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setFieldErrors({ email: 'Please enter a valid email address' });
      setErrorModal({
        isOpen: true,
        category: 'EMAIL_NOT_FOUND',
        title: 'Invalid Email Format',
        message: 'The email address format looks incorrect. A valid email should look like "name@example.com".',
      });
      return;
    }

    if (!password) {
      setFieldErrors({ password: 'Please enter your password' });
      setErrorModal({
        isOpen: true,
        category: 'VALIDATION_ERROR',
        title: 'Password Required',
        message: 'Please enter your password to sign in to your QueueLess account.',
      });
      return;
    }

    // 2. Perform Login Request
    try {
      setIsSubmitting(true);
      const response = await login({ email: trimmedEmail, password });
      handleAuthResponse(response, trimmedEmail);
    } catch (err: unknown) {
      const axiosError = axios.isAxiosError(err) ? err : null;
      const responseData = axiosError?.response?.data as { message?: string; error?: string } | undefined;
      const rawMessage = responseData?.message || responseData?.error || '';
      const status = axiosError?.response?.status;
      const lowerMsg = rawMessage.toLowerCase();

      // Network / Cold start timeout
      if (!axiosError?.response) {
        const isTimeout = axiosError?.code === 'ECONNABORTED' || axiosError?.message?.includes('timeout');
        setErrorModal({
          isOpen: true,
          category: 'NETWORK_ERROR',
          title: isTimeout ? 'Server Taking Longer to Respond' : 'Connection Error',
          message: isTimeout
            ? 'The server took too long to respond. The free-tier cloud instance may be waking up from sleep. Please wait a moment and try again.'
            : 'Unable to reach the QueueLess server. Please check your network connection and try again.',
        });
        return;
      }

      // 1. Email Delivery / SMTP Failure (Status 503 or EMAIL_DELIVERY_FAILED)
      if (
        status === 503 ||
        responseData?.error === 'EMAIL_DELIVERY_FAILED' ||
        lowerMsg.includes('unconfigured') ||
        lowerMsg.includes('smtp') ||
        lowerMsg.includes('unable to deliver') ||
        lowerMsg.includes('verification email')
      ) {
        setErrorModal({
          isOpen: true,
          category: 'EMAIL_DELIVERY_ERROR',
          title: 'Unable to Send Verification Code',
          message:
            'We couldn’t send your verification code email right now due to a temporary service delay. Please wait a moment and try again.',
        });
        return;
      }

      // 2. Account Suspended / Banned
      const respAny = responseData as any;
      if (
        status === 403 ||
        respAny?.error === 'ACCOUNT_SUSPENDED' ||
        respAny?.status === 'SUSPENDED' ||
        respAny?.status === 'PERMANENTLY_BANNED' ||
        lowerMsg.includes('suspended') ||
        lowerMsg.includes('permanently banned')
      ) {
        setSuspendedEmail(trimmedEmail);
        setAuthStep('SUSPENDED');
        return;
      }

      // 3. Password Incorrect
      if (
        responseData?.error === 'INCORRECT_PASSWORD' ||
        lowerMsg.includes('incorrect password') ||
        lowerMsg.includes('bad credentials')
      ) {
        setFieldErrors({ password: 'Incorrect password. Please try again.' });
        setErrorModal({
          isOpen: true,
          category: 'WRONG_PASSWORD',
          title: 'Incorrect Password',
          message: 'The password you entered is incorrect. Please check your password and try again.',
        });
        return;
      }

      // 4. Email / Account Not Found (Explicit checks only - no broad "email" substring match!)
      if (
        responseData?.error === 'ACCOUNT_NOT_FOUND' ||
        lowerMsg.includes('no account found') ||
        lowerMsg.includes('no account registered') ||
        lowerMsg.includes('user not found') ||
        lowerMsg.includes('no user account')
      ) {
        setFieldErrors({ email: 'No account found with this email' });
        setErrorModal({
          isOpen: true,
          category: 'EMAIL_NOT_FOUND',
          title: 'Incorrect Email Address',
          message: `We couldn't find a QueueLess account registered with "${trimmedEmail}". Please check for spelling mistakes or create a new account.`,
        });
        return;
      }

      // 5. General 401 / Invalid Credentials
      if (status === 401) {
        setFieldErrors({
          email: 'Please check your email',
          password: 'Please check your password',
        });
        setErrorModal({
          isOpen: true,
          category: 'INVALID_CREDENTIALS',
          title: 'Sign In Failed',
          message: rawMessage || 'The email address or password you entered is incorrect. Please check both fields and try again.',
        });
        return;
      }

      // General fallback
      const friendlyMsg = getApiErrorMessage(err, 'Unable to sign in. Please verify your credentials and try again.');
      setErrorModal({
        isOpen: true,
        category: 'INVALID_CREDENTIALS',
        title: 'Sign In Failed',
        message: friendlyMsg,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOtpSuccess = (response: AuthResponse) => {
    // If shop owner with pending approval shop:
    if (response.status === 'SHOP_PENDING_APPROVAL') {
      setShopStatusData({
        shopName: response.shopName,
        shopStatus: 'PENDING',
        message: response.message,
      });
      setAuthStep('SHOP_PENDING');
      return;
    }

    // If shop owner with rejected shop:
    if (response.status === 'SHOP_REJECTED') {
      setShopStatusData({
        shopName: response.shopName,
        shopStatus: 'INACTIVE',
        message: response.message,
      });
      setAuthStep('SHOP_REJECTED');
      return;
    }

    // Verified & Approved: Navigate to role home
    const role = response.user?.role || (otpPurpose === 'SHOP_OWNER_LOGIN' ? 'SHOP_OWNER' : 'CUSTOMER');
    const roleHome = getRoleHomeRoute(role);
    const targetPath = (from && isRouteAllowedForRole(from, role)) ? from : roleHome;
    navigate(targetPath, { replace: true });
  };

  const handleTryAgain = () => {
    if (errorModal.category === 'EMAIL_NOT_FOUND') {
      emailInputRef.current?.focus();
      emailInputRef.current?.select();
    } else if (errorModal.category === 'WRONG_PASSWORD') {
      setPassword('');
      passwordInputRef.current?.focus();
    } else {
      passwordInputRef.current?.focus();
    }
  };

  // ============================================================
  // CONDITIONAL RENDER: SUSPENDED / BANNED SCREEN
  // ============================================================
  if (authStep === 'SUSPENDED') {
    return (
      <SuspendedAccountScreen
        email={suspendedEmail || email.trim()}
        onBackToLogin={() => setAuthStep('CREDENTIALS')}
      />
    );
  }

  // ============================================================
  // CONDITIONAL RENDER: OTP VERIFICATION SCREEN
  // ============================================================
  if (authStep === 'OTP_VERIFICATION') {
    return (
      <EmailOtpVerification
        email={otpEmail || email.trim()}
        maskedEmail={otpMaskedEmail}
        purpose={otpPurpose}
        initialCooldown={otpCooldown}
        onSuccess={handleOtpSuccess}
        onBack={() => setAuthStep('CREDENTIALS')}
      />
    );
  }

  // ============================================================
  // CONDITIONAL RENDER: SHOP PENDING REVIEW SCREEN
  // ============================================================
  if (authStep === 'SHOP_PENDING') {
    return (
      <ShopApprovalStatusCard
        status="PENDING"
        shopName={shopStatusData.shopName}
        email={otpEmail || email}
        message={shopStatusData.message}
        onBackToLogin={() => setAuthStep('CREDENTIALS')}
      />
    );
  }

  // ============================================================
  // CONDITIONAL RENDER: SHOP REJECTED SCREEN
  // ============================================================
  if (authStep === 'SHOP_REJECTED') {
    return (
      <ShopApprovalStatusCard
        status="REJECTED"
        shopName={shopStatusData.shopName}
        email={otpEmail || email}
        message={shopStatusData.message}
        onBackToLogin={() => setAuthStep('CREDENTIALS')}
      />
    );
  }

  // ============================================================
  // DEFAULT RENDER: STANDARD CREDENTIALS FORM
  // ============================================================
  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h2 style={{ fontSize: 26, fontWeight: 800, marginBottom: 8, color: 'var(--color-text-main)' }}>
          Welcome back
        </h2>
        <p style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>
          Enter your credentials to access your QueueLess account.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <Input
          ref={emailInputRef}
          label="Email Address"
          type="email"
          placeholder="e.g. user@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (fieldErrors.email) {
              setFieldErrors((prev) => ({ ...prev, email: undefined }));
            }
          }}
          error={fieldErrors.email}
          leftIcon={<Mail size={17} />}
          autoComplete="email"
        />

        <Input
          ref={passwordInputRef}
          label="Password"
          type="password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (fieldErrors.password) {
              setFieldErrors((prev) => ({ ...prev, password: undefined }));
            }
          }}
          error={fieldErrors.password}
          leftIcon={<Lock size={17} />}
          autoComplete="current-password"
        />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          isLoading={isSubmitting}
          loadingText="Signing In..."
          style={{ width: '100%', marginTop: 8 }}
          icon={<ArrowRight size={17} />}
        >
          Sign In
        </Button>

        {isSubmitting && submitSeconds >= 2 && (
          <div
            style={{
              marginTop: 12,
              padding: '10px 14px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-tint, #F0FDF4)',
              border: '1px solid var(--color-tint-border, #BBF7D0)',
              color: 'var(--color-primary, #0F5132)',
              fontSize: 12.5,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              animation: 'fadeIn 0.25s ease',
            }}
          >
            <CloudLightning size={16} className="pulse-lightning" style={{ flexShrink: 0 }} />
            <span>
              {submitSeconds >= 5
                ? 'Waking up secure cloud server. Hang tight!'
                : 'Connecting to QueueLess server... Please wait a moment.'}
            </span>
          </div>
        )}
      </form>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '20px 0 16px' }}>
        <div style={{ flex: 1, height: 1, backgroundColor: 'var(--color-border)' }} />
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>
          or
        </span>
        <div style={{ flex: 1, height: 1, backgroundColor: 'var(--color-border)' }} />
      </div>

      <GoogleSignInButton
        mode="login"
        disabled={isSubmitting}
        onTokenReceived={handleGoogleAuth}
        onError={(msg) =>
          setErrorModal({
            isOpen: true,
            category: 'INVALID_CREDENTIALS',
            title: 'Google Sign-In Cancelled',
            message: msg,
          })
        }
      />

      <div style={{ marginTop: 28, textAlign: 'center', fontSize: 14, color: 'var(--color-text-muted)' }}>
        Don't have an account?{' '}
        <Link to="/register" style={{ fontWeight: 600, color: 'var(--color-primary)' }}>
          Create an Account
        </Link>
      </div>

      <div
        style={{
          marginTop: 22,
          padding: '16px 18px',
          borderRadius: 'var(--radius-xl)',
          background: 'linear-gradient(135deg, #FFFFFF 0%, #F0FDF4 100%)',
          border: '1.5px solid #BBF7D0',
          boxShadow: '0 8px 20px -6px rgba(15, 81, 50, 0.12)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 800, color: '#0F5132' }}>
            <Sparkles size={15} color="#16A34A" />
            <span>Try Interactive Demo</span>
          </div>
          <span
            style={{
              fontSize: 10,
              fontWeight: 800,
              padding: '2px 8px',
              borderRadius: 9999,
              backgroundColor: '#FEF3C7',
              color: '#92400E',
              border: '1px solid #FCD34D',
              letterSpacing: '0.4px',
            }}
          >
            NO SIGN-IN
          </span>
        </div>

        <p style={{ fontSize: 12.5, color: 'var(--color-text-muted)', margin: '0 0 12px', lineHeight: 1.45 }}>
          Explore shops, browse products, and experience ordering without creating an account.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
          <Link
            to="/demo"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              padding: '9px 12px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: '#0F5132',
              color: '#FFFFFF',
              fontSize: 12.5,
              fontWeight: 700,
              textDecoration: 'none',
              boxShadow: '0 2px 6px rgba(15, 81, 50, 0.2)',
            }}
          >
            <UserCheck size={14} />
            <span>Customer Demo</span>
            <ArrowRight size={13} />
          </Link>
          <Link
            to="/demo/merchant"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              padding: '9px 12px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: '#FFFBEB',
              color: '#92400E',
              border: '1.5px solid #F59E0B',
              fontSize: 12.5,
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            <Store size={14} />
            <span>Shop Owner Demo</span>
            <ArrowRight size={13} />
          </Link>
        </div>
      </div>

      {/* Relevant Separate Pop-Up Error Modal */}
      <AuthErrorModal
        isOpen={errorModal.isOpen}
        onClose={() => setErrorModal((prev) => ({ ...prev, isOpen: false }))}
        category={errorModal.category}
        title={errorModal.title}
        message={errorModal.message}
        emailEntered={email.trim()}
        onTryAgain={handleTryAgain}
        onNavigateRegister={() => navigate('/register')}
      />
    </div>
  );
};
