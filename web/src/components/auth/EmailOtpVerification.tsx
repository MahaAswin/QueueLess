import React, { useState, useEffect, useRef } from 'react';
import { Mail, ArrowLeft, RefreshCw, AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Button } from '../ui/Button';
import { authService } from '../../services/authService';
import type { AuthResponse, EmailOtpPurpose } from '../../types/auth.types';
import { getApiErrorMessage } from '../../utils/errors';

export interface EmailOtpVerificationProps {
  email: string;
  maskedEmail?: string;
  purpose: EmailOtpPurpose;
  initialCooldown?: number;
  onSuccess: (response: AuthResponse) => void;
  onBack: () => void;
  title?: string;
  subtitle?: string;
}

export const EmailOtpVerification: React.FC<EmailOtpVerificationProps> = ({
  email,
  maskedEmail,
  purpose,
  initialCooldown = 60,
  onSuccess,
  onBack,
  title = 'Verify Your Email',
  subtitle,
}) => {
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState<number>(initialCooldown);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [isResending, setIsResending] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // 60-Second Resend Countdown Timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const interval = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [cooldown]);

  // Focus the first empty digit on mount
  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  const handleDigitChange = (index: number, value: string) => {
    setErrorMessage(null);
    setInfoMessage(null);

    // Filter only numeric characters
    const numericChar = value.replace(/\D/g, '').slice(-1);

    const nextDigits = [...digits];
    nextDigits[index] = numericChar;
    setDigits(nextDigits);

    // Auto-advance to next input if digit entered
    if (numericChar && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!digits[index] && index > 0) {
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pastedData) return;

    const nextDigits = [...digits];
    for (let i = 0; i < 6; i++) {
      nextDigits[i] = pastedData[i] || '';
    }
    setDigits(nextDigits);

    const focusIdx = Math.min(pastedData.length, 5);
    inputRefs.current[focusIdx]?.focus();
  };

  const fullOtp = digits.join('');
  const isOtpComplete = fullOtp.length === 6;

  const handleVerify = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isOtpComplete || isVerifying) return;

    setIsVerifying(true);
    setErrorMessage(null);
    setInfoMessage(null);

    try {
      const response = await authService.verifyOtp({
        email,
        otp: fullOtp,
        purpose,
      });
      onSuccess(response);
    } catch (err: any) {
      const msg = getApiErrorMessage(err, 'Verification failed. Please check the code and try again.');
      setErrorMessage(msg);
      // If error, focus on last digit or select all
      inputRefs.current[5]?.focus();
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || isResending) return;

    setIsResending(true);
    setErrorMessage(null);
    setInfoMessage(null);

    try {
      const res = await authService.resendOtp({
        email,
        purpose,
      });
      const newCooldown = res.cooldownSeconds || 60;
      setCooldown(newCooldown);
      setDigits(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
      setInfoMessage('A fresh verification code has been dispatched to your email.');
    } catch (err: any) {
      const msg = getApiErrorMessage(err, 'Could not resend code. Please try again.');
      setErrorMessage(msg);
    } finally {
      setIsResending(false);
    }
  };

  const displayMaskedEmail = maskedEmail || email;

  const defaultSubtitle = purpose === 'SHOP_REGISTRATION'
    ? `We've sent a 6-digit confirmation code to ${displayMaskedEmail}. Enter it below to verify your shop ownership.`
    : purpose === 'SHOP_OWNER_LOGIN'
    ? `A 6-digit shop owner verification code was sent to ${displayMaskedEmail}.`
    : `Please enter the 6-digit code sent to ${displayMaskedEmail} to sign in.`;

  return (
    <div style={{ animation: 'fadeIn 0.25s ease' }}>
      {/* Header with Back button */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <button
          type="button"
          onClick={onBack}
          disabled={isVerifying}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            background: 'none',
            border: 'none',
            color: 'var(--color-text-muted)',
            fontSize: 13,
            fontWeight: 600,
            cursor: 'pointer',
            padding: '4px 0',
          }}
        >
          <ArrowLeft size={16} />
          <span>Back</span>
        </button>

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: '4px 10px',
            backgroundColor: 'var(--color-primary-bg, #E8F5EE)',
            color: 'var(--color-primary-dark, #0F5132)',
            borderRadius: 20,
            fontSize: 11.5,
            fontWeight: 700,
          }}
        >
          <ShieldCheck size={13} />
          <span>Secure Email OTP</span>
        </div>
      </div>

      {/* Title & Email Badge */}
      <div style={{ marginBottom: 24, textAlign: 'center' }}>
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: '50%',
            backgroundColor: '#F0FDF4',
            border: '1.5px solid #BBF7D0',
            color: '#0F5132',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 14px auto',
          }}
        >
          <Mail size={22} />
        </div>
        <h2 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 6px 0', color: 'var(--color-text-main)' }}>
          {title}
        </h2>
        <p style={{ color: 'var(--color-text-muted)', fontSize: 13.5, lineHeight: 1.5, margin: 0 }}>
          {subtitle || defaultSubtitle}
        </p>
      </div>

      {/* Info Notice */}
      {infoMessage && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 14px',
            backgroundColor: '#F0FDF4',
            border: '1px solid #BBF7D0',
            borderRadius: 8,
            color: '#166534',
            fontSize: 12.5,
            fontWeight: 600,
            marginBottom: 18,
          }}
        >
          <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
          <span>{infoMessage}</span>
        </div>
      )}

      {/* Error Notice */}
      {errorMessage && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 14px',
            backgroundColor: '#FEF2F2',
            border: '1px solid #FCA5A5',
            borderRadius: 8,
            color: '#991B1B',
            fontSize: 12.5,
            fontWeight: 600,
            marginBottom: 18,
          }}
        >
          <AlertCircle size={16} style={{ flexShrink: 0 }} />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* 6-Digit Segmented OTP Input Form */}
      <form onSubmit={handleVerify}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: 8,
            marginBottom: 24,
          }}
        >
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={1}
              value={digit}
              onChange={(e) => handleDigitChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onPaste={handlePaste}
              disabled={isVerifying}
              aria-label={`Digit ${index + 1}`}
              style={{
                width: 'clamp(40px, 12vw, 48px)',
                height: 52,
                textAlign: 'center',
                fontSize: 22,
                fontWeight: 700,
                fontFamily: 'monospace',
                borderRadius: 10,
                border: digit
                  ? '2px solid var(--color-primary, #0F5132)'
                  : errorMessage
                  ? '2px solid #DC2626'
                  : '1.5px solid var(--color-border, #E5E7EB)',
                backgroundColor: digit ? '#FAF7F0' : '#FFFFFF',
                color: 'var(--color-text-main, #111827)',
                outline: 'none',
                boxShadow: digit ? '0 2px 6px rgba(15, 81, 50, 0.15)' : 'none',
                transition: 'all 0.15s ease',
              }}
            />
          ))}
        </div>

        {/* Action Button */}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          isLoading={isVerifying}
          loadingText="Verifying Code..."
          disabled={!isOtpComplete || isVerifying}
          style={{ width: '100%', marginBottom: 16 }}
        >
          Verify & Sign In
        </Button>
      </form>

      {/* Resend OTP Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          fontSize: 13,
          color: 'var(--color-text-muted)',
          marginTop: 8,
        }}
      >
        <span>Didn't receive the email?</span>
        {cooldown > 0 ? (
          <span style={{ fontWeight: 600, color: 'var(--color-primary-deep, #0F5132)' }}>
            Resend in {cooldown}s
          </span>
        ) : (
          <button
            type="button"
            onClick={handleResend}
            disabled={isResending}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--color-primary, #0F5132)',
              fontWeight: 700,
              cursor: 'pointer',
              padding: 0,
              textDecoration: 'underline',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            {isResending && <RefreshCw size={12} className="animate-spin" />}
            <span>Resend Code</span>
          </button>
        )}
      </div>

      <p style={{ margin: '18px 0 0 0', textAlign: 'center', fontSize: 11.5, color: '#9CA3AF' }}>
        Code expires in 5 minutes. Please check your spam folder if not received.
      </p>
    </div>
  );
};
