import React, { useEffect, useRef } from 'react';
import { Mail, Lock, ShieldAlert, WifiOff, AlertCircle, X, ArrowRight, UserPlus } from 'lucide-react';
import { Button } from '../ui/Button';

export type AuthErrorCategory =
  | 'EMAIL_NOT_FOUND'
  | 'WRONG_PASSWORD'
  | 'ACCOUNT_SUSPENDED'
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_DELIVERY_ERROR'
  | 'NETWORK_ERROR'
  | 'VALIDATION_ERROR';

export interface AuthErrorModalProps {
  isOpen: boolean;
  onClose: () => void;
  category: AuthErrorCategory;
  title: string;
  message: string;
  emailEntered?: string;
  onTryAgain?: () => void;
  onNavigateRegister?: () => void;
}

export const AuthErrorModal: React.FC<AuthErrorModalProps> = ({
  isOpen,
  onClose,
  category,
  title,
  message,
  emailEntered,
  onTryAgain,
  onNavigateRegister,
}) => {
  const tryAgainRef = useRef<HTMLButtonElement>(null);

  // Keyboard shortcut (Escape) & auto-focus
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const timer = setTimeout(() => {
      tryAgainRef.current?.focus();
    }, 50);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(timer);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const renderIcon = () => {
    switch (category) {
      case 'EMAIL_NOT_FOUND':
        return (
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 'var(--radius-xl, 16px)',
              backgroundColor: '#FEE2E2',
              color: '#DC2626',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(220, 38, 38, 0.15)',
            }}
          >
            <Mail size={26} strokeWidth={2.2} />
          </div>
        );
      case 'WRONG_PASSWORD':
        return (
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 'var(--radius-xl, 16px)',
              backgroundColor: '#FEF2F2',
              color: '#DC2626',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(220, 38, 38, 0.15)',
            }}
          >
            <Lock size={26} strokeWidth={2.2} />
          </div>
        );
      case 'ACCOUNT_SUSPENDED':
        return (
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 'var(--radius-xl, 16px)',
              backgroundColor: '#FEF3C7',
              color: '#D97706',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(217, 119, 6, 0.15)',
            }}
          >
            <ShieldAlert size={26} strokeWidth={2.2} />
          </div>
        );
      case 'EMAIL_DELIVERY_ERROR':
        return (
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 'var(--radius-xl, 16px)',
              backgroundColor: '#FEF3C7',
              color: '#D97706',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(217, 119, 6, 0.15)',
            }}
          >
            <Mail size={26} strokeWidth={2.2} />
          </div>
        );
      case 'NETWORK_ERROR':
        return (
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 'var(--radius-xl, 16px)',
              backgroundColor: '#FEF2F2',
              color: '#DC2626',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(220, 38, 38, 0.15)',
            }}
          >
            <WifiOff size={26} strokeWidth={2.2} />
          </div>
        );
      default:
        return (
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 'var(--radius-xl, 16px)',
              backgroundColor: '#FEE2E2',
              color: '#DC2626',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(220, 38, 38, 0.15)',
            }}
          >
            <AlertCircle size={26} strokeWidth={2.2} />
          </div>
        );
    }
  };

  const handleTryAgain = () => {
    onClose();
    if (onTryAgain) {
      onTryAgain();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-error-title"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(5px)',
        WebkitBackdropFilter: 'blur(5px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        animation: 'authModalFade 0.2s ease-out',
      }}
    >
      <button
        type="button"
        aria-label="Close error modal"
        tabIndex={-1}
        onClick={onClose}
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
        className="card"
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          maxWidth: 420,
          backgroundColor: 'var(--color-surface, #FFFFFF)',
          borderRadius: 'var(--radius-xl, 18px)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.28), 0 0 0 1px rgba(0, 0, 0, 0.05)',
          border: '1px solid var(--color-border, #EADFC8)',
          padding: '24px 22px',
          animation: 'authModalSlideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* Top Header Row with Icon & Close Button */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
          {renderIcon()}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close error message"
            style={{
              border: 'none',
              background: 'transparent',
              padding: 8,
              cursor: 'pointer',
              color: 'var(--color-text-muted, #6B7280)',
              borderRadius: 'var(--radius-md, 8px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'background-color 0.15s ease',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-surface-subtle, #FBF6EC)')}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
          >
            <X size={18} />
          </button>
        </div>

        {/* Title */}
        <h3
          id="auth-error-title"
          style={{
            fontSize: 20,
            fontWeight: 800,
            color: 'var(--color-text-main, #1F2937)',
            marginBottom: 8,
            lineHeight: 1.25,
            fontFamily: 'var(--font-heading, "Outfit", sans-serif)',
            wordBreak: 'break-word',
          }}
        >
          {title}
        </h3>

        {/* Message */}
        <p
          style={{
            fontSize: 14,
            color: 'var(--color-text-muted, #4B5563)',
            lineHeight: 1.55,
            margin: 0,
            marginBottom: 16,
            wordBreak: 'break-word',
            overflowWrap: 'break-word',
          }}
        >
          {message}
        </p>

        {/* Email Context Pill (if email error) */}
        {category === 'EMAIL_NOT_FOUND' && emailEntered && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 12px',
              backgroundColor: '#FEF2F2',
              borderRadius: 'var(--radius-md, 8px)',
              border: '1px solid #FECACA',
              marginBottom: 16,
              fontSize: 13,
              color: '#991B1B',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            <Mail size={14} style={{ flexShrink: 0 }} />
            <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {emailEntered}
            </span>
          </div>
        )}

        {/* Hint Box */}
        {category === 'WRONG_PASSWORD' && (
          <div
            style={{
              padding: '8px 12px',
              backgroundColor: 'var(--color-surface-subtle, #FBF6EC)',
              borderRadius: 'var(--radius-md, 8px)',
              border: '1px solid var(--color-border, #EADFC8)',
              marginBottom: 18,
              fontSize: 12.5,
              color: 'var(--color-text-muted, #4B5563)',
            }}
          >
            💡 <strong style={{ color: 'var(--color-text-main)' }}>Tip:</strong> Passwords are case-sensitive. Please make sure Caps Lock is off and check for typos.
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
          <Button
            ref={tryAgainRef}
            variant="primary"
            size="lg"
            onClick={handleTryAgain}
            style={{ width: '100%' }}
            icon={<ArrowRight size={16} />}
          >
            Try Again
          </Button>

          {category === 'EMAIL_NOT_FOUND' && onNavigateRegister && (
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                onClose();
                onNavigateRegister();
              }}
              style={{ width: '100%' }}
              icon={<UserPlus size={15} />}
            >
              Create an Account Instead
            </Button>
          )}
        </div>
      </div>

      <style>{`
        @keyframes authModalFade {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes authModalSlideUp {
          from {
            opacity: 0;
            transform: scale(0.95) translateY(10px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }
      `}</style>
    </div>
  );
};
