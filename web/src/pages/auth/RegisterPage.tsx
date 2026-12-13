import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Mail, Lock, ArrowRight, AlertCircle, Store, CloudLightning, X, ShieldCheck, Percent, Sparkles, UserCheck } from 'lucide-react';
import { TermsModal } from '../../components/terms/TermsModal';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { PhoneInput, COUNTRIES, type CountryOption } from '../../components/ui/PhoneInput';
import { GoogleSignInButton } from '../../components/auth/GoogleSignInButton';
import { getApiErrorMessage } from '../../utils/errors';
import { getRoleHomeRoute } from '../../utils/auth';
import { logGoogleAuthStage } from '../../utils/googleAuthDiagnostics';
import type { GoogleAuthPayload } from '../../types/auth.types';

export const RegisterPage: React.FC = () => {
  const { register, googleLogin } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState<CountryOption>(COUNTRIES[0]); // Default to India (+91)
  const [nationalNumber, setNationalNumber] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'CUSTOMER' | 'SHOP_OWNER'>('CUSTOMER');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [isTermsModalOpen, setIsTermsModalOpen] = useState(false);
  const [activePolicyModal, setActivePolicyModal] = useState<'privacy' | 'brokerage' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSeconds, setSubmitSeconds] = useState(0);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanNumber = nationalNumber.trim().replace(/[^\d]/g, '');

    if (!fullName || !email || !cleanNumber || !password) {
      setErrorMsg('Please fill in all required fields.');
      return;
    }

    if (!termsAccepted || !privacyAccepted) {
      setErrorMsg('Please review and accept both the Terms & Brokerage Policy and the Privacy Policy before registering.');
      return;
    }

    if (cleanNumber.length < 7 || cleanNumber.length > 14) {
      setErrorMsg('Please enter a valid phone number (between 7 and 14 digits).');
      return;
    }

    const fullPhoneNumber = `${country.code}${cleanNumber}`;

    try {
      setIsSubmitting(true);
      await register({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: fullPhoneNumber,
        password,
        role,
        termsAccepted: true,
      });

      // Navigate to login with OTP verification active
      navigate('/login', {
        replace: true,
        state: {
          email: email.trim(),
          verifyRequired: true,
          role,
          message: 'Account created! Please enter the 6-digit verification code sent to your email.',
        },
      });
    } catch (err: unknown) {
      setErrorMsg(getApiErrorMessage(err, 'Registration failed. Please verify your details and try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleRegister = async (payload: GoogleAuthPayload) => {
    setErrorMsg(null);
    if (!termsAccepted || !privacyAccepted) {
      setErrorMsg('Please review and accept both the Terms & Brokerage Policy and the Privacy Policy before registering with Google.');
      return;
    }

    const cleanNumber = nationalNumber.trim().replace(/[^\d]/g, '');
    const optionalPhone = cleanNumber.length >= 7 && cleanNumber.length <= 14
      ? `${country.code}${cleanNumber}`
      : undefined;

    try {
      setIsSubmitting(true);
      const response = await googleLogin({
        ...payload,
        role,
        phone: optionalPhone,
        termsAccepted: true,
      });

      if (response.status === 'EMAIL_VERIFICATION_REQUIRED') {
        navigate('/login', {
          replace: true,
          state: {
            email: response.email,
            maskedEmail: response.maskedEmail,
            verifyRequired: true,
            role: response.role || role,
            cooldownSeconds: response.cooldownSeconds,
            message: response.message || 'Please enter the 6-digit verification code sent to your email.',
          },
        });
        logGoogleAuthStage('NAVIGATION_COMPLETED', { targetPath: '/login', authStatus: response.status });
        return;
      }

      if (response.user) {
        const targetPath = getRoleHomeRoute(response.user.role);
        navigate(targetPath, { replace: true });
        logGoogleAuthStage('NAVIGATION_COMPLETED', { targetPath, authStatus: response.status });
      }
    } catch (err: unknown) {
      setErrorMsg(getApiErrorMessage(err, 'Google sign-up failed. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h2 style={{ fontSize: 26, fontWeight: 800, marginBottom: 8, color: 'var(--color-text-main)' }}>
          Create Account
        </h2>
        <p style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>
          Join QueueLess for zero-wait pickups and streamlined orders.
        </p>
      </div>

      {/* Role Selector Tabs */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 8,
          padding: 4,
          backgroundColor: 'var(--color-surface-subtle)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-md)',
          marginBottom: 20,
        }}
      >
        <button
          type="button"
          onClick={() => {
            setRole('CUSTOMER');
            setTermsAccepted(false);
            setPrivacyAccepted(false);
          }}
          style={{
            padding: '8px 12px',
            borderRadius: 'var(--radius-sm)',
            fontSize: 13.5,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            backgroundColor: role === 'CUSTOMER' ? 'var(--color-surface)' : 'transparent',
            color: role === 'CUSTOMER' ? 'var(--color-primary-deep)' : 'var(--color-text-muted)',
            boxShadow: role === 'CUSTOMER' ? 'var(--shadow-xs)' : 'none',
            border: role === 'CUSTOMER' ? '1px solid var(--color-border)' : '1px solid transparent',
          }}
        >
          <User size={16} />
          <span>Customer</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setRole('SHOP_OWNER');
            setTermsAccepted(false);
            setPrivacyAccepted(false);
          }}
          style={{
            padding: '8px 12px',
            borderRadius: 'var(--radius-sm)',
            fontSize: 13.5,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            backgroundColor: role === 'SHOP_OWNER' ? 'var(--color-surface)' : 'transparent',
            color: role === 'SHOP_OWNER' ? 'var(--color-primary-deep)' : 'var(--color-text-muted)',
            boxShadow: role === 'SHOP_OWNER' ? 'var(--shadow-xs)' : 'none',
            border: role === 'SHOP_OWNER' ? '1px solid var(--color-border)' : '1px solid transparent',
          }}
        >
          <Store size={16} />
          <span>Shop Owner</span>
        </button>
      </div>

      {errorMsg && (
        <div
          style={{
            backgroundColor: 'var(--color-error-bg)',
            border: '1px solid var(--color-error-border)',
            borderRadius: 'var(--radius-md)',
            padding: '12px 14px',
            marginBottom: 20,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            color: 'var(--color-error)',
            fontSize: 13.5,
          }}
        >
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <Input
          label="Full Name"
          type="text"
          placeholder="e.g. Rahul Sharma"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          leftIcon={<User size={17} />}
          required
        />

        <Input
          label="Email Address"
          type="email"
          placeholder="name@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          leftIcon={<Mail size={17} />}
          required
        />

        <PhoneInput
          label="Phone Number"
          selectedCountryIso={country.iso}
          onCountryChange={(selected) => setCountry(selected)}
          nationalNumber={nationalNumber}
          onNationalNumberChange={(cleanNum) => setNationalNumber(cleanNum)}
          required
        />

        <Input
          label="Password (min. 6 characters)"
          type="password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          leftIcon={<Lock size={17} />}
          required
          minLength={6}
        />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, margin: '14px 0 18px 0' }}>
          <label
            htmlFor="terms-checkbox"
            style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 12.5, color: 'var(--color-text-muted)', lineHeight: 1.45, cursor: 'pointer' }}
          >
            <input
              type="checkbox"
              id="terms-checkbox"
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
              required
              style={{ marginTop: 2, cursor: 'pointer', width: 16, height: 16, flexShrink: 0 }}
            />
            <span>
              I have read the <strong>Important Information Before You Join QueueLess</strong> and agree to the{' '}
              <button
                type="button"
                onClick={() => setIsTermsModalOpen(true)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  color: 'var(--color-primary)',
                  fontWeight: 600,
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  fontSize: 12.5,
                }}
              >
                {role === 'SHOP_OWNER' ? 'Shop Owner Agreement' : 'Customer Terms of Service'}
              </button>
              {' '}and{' '}
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setActivePolicyModal('brokerage');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  color: 'var(--color-primary)',
                  fontWeight: 600,
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  fontSize: 12.5,
                }}
              >
                Brokerage &amp; Refund Policy
              </button>
              .
            </span>
          </label>

          <label
            htmlFor="privacy-checkbox"
            style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 12.5, color: 'var(--color-text-muted)', lineHeight: 1.45, cursor: 'pointer' }}
          >
            <input
              type="checkbox"
              id="privacy-checkbox"
              checked={privacyAccepted}
              onChange={(e) => setPrivacyAccepted(e.target.checked)}
              required
              style={{ marginTop: 2, cursor: 'pointer', width: 16, height: 16, flexShrink: 0 }}
            />
            <span>
              I consent to the{' '}
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setActivePolicyModal('privacy');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  color: 'var(--color-primary)',
                  fontWeight: 600,
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  fontSize: 12.5,
                }}
              >
                Privacy Policy
              </button>
              {' '}and understand how QueueLess processes my personal, order, and verification data.
            </span>
          </label>
        </div>

        <TermsModal
          isOpen={isTermsModalOpen}
          onClose={() => setIsTermsModalOpen(false)}
          role={role}
          onAccept={() => setTermsAccepted(true)}
          showAcceptButton
        />

        {activePolicyModal && (
          <div
            role="dialog"
            aria-modal="true"
            onKeyDown={(e) => {
              if (e.key === 'Escape') setActivePolicyModal(null);
            }}
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.55)',
              backdropFilter: 'blur(4px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
              padding: 16,
            }}
          >
            <button
              type="button"
              aria-label="Close policy modal"
              tabIndex={-1}
              onClick={() => setActivePolicyModal(null)}
              style={{
                position: 'fixed',
                inset: 0,
                width: '100%',
                height: '100%',
                background: 'transparent',
                border: 'none',
                padding: 0,
                cursor: 'default',
              }}
            />
            <div
              style={{
                position: 'relative',
                zIndex: 1,
                backgroundColor: '#FFFFFF',
                borderRadius: 18,
                maxWidth: 560,
                width: '100%',
                maxHeight: '85dvh',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                boxShadow: '0 24px 48px rgba(15, 23, 42, 0.22)',
                border: '1px solid #E5E7EB',
              }}
            >
              <div
                style={{
                  padding: '16px 20px',
                  borderBottom: '1px solid #E5E7EB',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  backgroundColor: '#FAF7F0',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      backgroundColor: '#ECFDF5',
                      color: '#0F5132',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {activePolicyModal === 'privacy' ? <ShieldCheck size={19} /> : <Percent size={19} />}
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800, color: '#0F172A' }}>
                      {activePolicyModal === 'privacy' ? 'QueueLess Privacy Policy' : 'Brokerage & Refund Policy'}
                    </h3>
                    <p style={{ margin: 0, fontSize: 12, color: '#64748B' }}>
                      {activePolicyModal === 'privacy'
                        ? 'How we collect, protect, and unlock your contact data'
                        : 'Platform brokerage fees, loyalty waivers, and refund rules'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setActivePolicyModal(null)}
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748B', padding: 4 }}
                >
                  <X size={18} />
                </button>
              </div>

              <div style={{ padding: '18px 20px', overflowY: 'auto', fontSize: 13.5, color: '#334155', lineHeight: 1.6 }}>
                {activePolicyModal === 'privacy' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div>
                      <strong style={{ color: '#0F172A' }}>1. Information We Collect</strong>
                      <ul style={{ margin: '6px 0 0 0', paddingLeft: 18 }}>
                        <li>Account details: full name, email, phone number, role, and policy acceptance timestamp.</li>
                        <li>Order &amp; verification data: order items, pickup slot times, QR/OTP verification status, and brokerage references.</li>
                        <li>Shop onboarding data: store name, address, GPS coordinates, and verification documents for admin approval.</li>
                      </ul>
                    </div>
                    <div>
                      <strong style={{ color: '#0F172A' }}>2. Contact Privacy &amp; Controlled Unlock</strong>
                      <ul style={{ margin: '6px 0 0 0', paddingLeft: 18 }}>
                        <li>Your phone number and email remain masked until <strong>both</strong> customer and shop owner brokerage payments are verified.</li>
                      </ul>
                    </div>
                    <div>
                      <strong style={{ color: '#0F172A' }}>3. Security &amp; Credential Protection</strong>
                      <ul style={{ margin: '6px 0 0 0', paddingLeft: 18 }}>
                        <li>Passwords and OTPs are hashed with BCrypt and never stored or logged in plaintext.</li>
                      </ul>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div>
                      <strong style={{ color: '#0F172A' }}>1. Dual-Tier Platform Brokerage</strong>
                      <ul style={{ margin: '6px 0 0 0', paddingLeft: 18 }}>
                        <li>Customers pay <strong>0.50%</strong> platform brokerage and shop owners pay <strong>1.00%</strong> after order acceptance.</li>
                        <li>Actual order amounts are settled directly between customer and shop at pickup.</li>
                      </ul>
                    </div>
                    <div>
                      <strong style={{ color: '#0F172A' }}>2. Refunds &amp; Cancellations</strong>
                      <ul style={{ margin: '6px 0 0 0', paddingLeft: 18 }}>
                        <li>Eligible brokerage refunds are processed automatically through Cashfree according to platform cancellation rules.</li>
                      </ul>
                    </div>
                  </div>
                )}
              </div>

              <div
                style={{
                  padding: '14px 20px',
                  borderTop: '1px solid #E5E7EB',
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: 10,
                  backgroundColor: '#FFFFFF',
                }}
              >
                <Button type="button" variant="outline" size="sm" onClick={() => setActivePolicyModal(null)}>
                  Close
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    if (activePolicyModal === 'privacy') {
                      setPrivacyAccepted(true);
                    } else {
                      setTermsAccepted(true);
                    }
                    setActivePolicyModal(null);
                  }}
                >
                  I Understand &amp; Accept
                </Button>
              </div>
            </div>
          </div>
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          isLoading={isSubmitting}
          loadingText="Creating Account..."
          style={{ width: '100%', marginTop: 8 }}
          icon={<ArrowRight size={17} />}
        >
          Create {role === 'SHOP_OWNER' ? 'Shop Owner' : 'Customer'} Account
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
                ? 'Waking up secure cloud server (Render free tier). Hang tight!'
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
        mode="register"
        role={role}
        termsAccepted={termsAccepted && privacyAccepted}
        disabled={isSubmitting}
        onTokenReceived={handleGoogleRegister}
        onError={(msg) => setErrorMsg(msg)}
      />

      <div style={{ marginTop: 28, textAlign: 'center', fontSize: 14, color: 'var(--color-text-muted)' }}>
        Already have an account?{' '}
        <Link to="/login" style={{ fontWeight: 600, color: 'var(--color-primary)' }}>
          Sign In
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
    </div>
  );
};
