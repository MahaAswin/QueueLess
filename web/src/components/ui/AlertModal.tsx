import React, { useEffect } from 'react';
import { AlertTriangle, AlertCircle, CheckCircle2, Info, X, Lightbulb } from 'lucide-react';

export type AlertType = 'warning' | 'error' | 'success' | 'info';

export interface AlertModalOptions {
  title?: string;
  message: string;
  type?: AlertType;
  hint?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm?: () => void;
  onCancel?: () => void;
}

interface AlertModalProps {
  isOpen: boolean;
  options: AlertModalOptions | null;
  onClose: () => void;
}

export const AlertModal: React.FC<AlertModalProps> = ({ isOpen, options, onClose }) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (options?.onConfirm) options.onConfirm();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, options, onClose]);

  if (!isOpen || !options) return null;

  const type = options.type || 'warning';

  // Config per type
  const config = {
    warning: {
      icon: <AlertTriangle size={24} color="#D97706" />,
      bgIcon: '#FEF3C7',
      borderColor: '#FDE68A',
      titleDefault: 'Action Required',
      accentColor: '#D97706',
    },
    error: {
      icon: <AlertCircle size={24} color="#DC2626" />,
      bgIcon: '#FEE2E2',
      borderColor: '#FECACA',
      titleDefault: 'Something went wrong',
      accentColor: '#DC2626',
    },
    success: {
      icon: <CheckCircle2 size={24} color="#16A34A" />,
      bgIcon: '#DCFCE7',
      borderColor: '#BBF7D0',
      titleDefault: 'Success',
      accentColor: '#16A34A',
    },
    info: {
      icon: <Info size={24} color="#2563EB" />,
      bgIcon: '#DBEAFE',
      borderColor: '#BFDBFE',
      titleDefault: 'Notice',
      accentColor: '#2563EB',
    },
  }[type];

  // Auto detect useful hints if not explicitly provided
  let detectedHint = options.hint;
  if (!detectedHint && /slot/i.test(options.message)) {
    detectedHint = 'Customer has selected or requested a pickup slot. Please accept or counter-propose this slot before moving to preparation or ready status.';
  } else if (!detectedHint && /brokerage/i.test(options.message)) {
    detectedHint = 'Order requires brokerage payments before proceeding to fulfillment.';
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
        padding: '16px',
        animation: 'modalFadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      <button
        type="button"
        aria-label="Close alert modal"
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
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          maxWidth: 440,
          backgroundColor: '#FFFFFF',
          borderRadius: 20,
          boxShadow: '0 25px 50px -12px rgba(15, 81, 50, 0.25), 0 0 0 1px rgba(0, 0, 0, 0.05)',
          overflow: 'hidden',
          animation: 'modalScaleIn 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Top Accent Strip */}
        <div
          style={{
            height: 4,
            backgroundColor: config.accentColor,
            width: '100%',
          }}
        />

        <div style={{ padding: '24px 24px 20px 24px' }}>
          {/* Header Row */}
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 14,
                  backgroundColor: config.bgIcon,
                  border: `1px solid ${config.borderColor}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {config.icon}
              </div>
              <div>
                <h3
                  style={{
                    margin: 0,
                    fontSize: '1.125rem',
                    fontWeight: 700,
                    color: '#111827',
                    fontFamily: 'Outfit, Inter, sans-serif',
                  }}
                >
                  {options.title || config.titleDefault}
                </h3>
                <span
                  style={{
                    fontSize: '0.75rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    fontWeight: 600,
                    color: config.accentColor,
                  }}
                >
                  QueueLess Notification
                </span>
              </div>
            </div>

            <button
              onClick={onClose}
              aria-label="Close dialog"
              style={{
                background: 'none',
                border: 'none',
                padding: 6,
                cursor: 'pointer',
                color: '#9CA3AF',
                borderRadius: 8,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#F3F4F6';
                e.currentTarget.style.color = '#374151';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
                e.currentTarget.style.color = '#9CA3AF';
              }}
            >
              <X size={18} />
            </button>
          </div>

          {/* Message Content */}
          <div style={{ marginTop: 16 }}>
            <p
              style={{
                margin: 0,
                fontSize: '0.9375rem',
                lineHeight: 1.55,
                color: '#374151',
                wordBreak: 'break-word',
              }}
            >
              {options.message}
            </p>

            {/* Smart Hint / Tip card */}
            {detectedHint && (
              <div
                style={{
                  marginTop: 14,
                  backgroundColor: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  borderRadius: 12,
                  padding: '10px 12px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                }}
              >
                <Lightbulb size={16} color="#059669" style={{ marginTop: 2, flexShrink: 0 }} />
                <span style={{ fontSize: '0.8125rem', color: '#475569', lineHeight: 1.45 }}>
                  {detectedHint}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div
          style={{
            backgroundColor: '#FAFAF9',
            borderTop: '1px solid #E5E7EB',
            padding: '14px 24px',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 10,
          }}
        >
          {(options.cancelLabel || options.onCancel) && (
            <button
              type="button"
              onClick={() => {
                if (options.onCancel) options.onCancel();
                onClose();
              }}
              style={{
                padding: '9px 18px',
                backgroundColor: '#FFFFFF',
                color: '#374151',
                border: '1px solid #D1D5DB',
                borderRadius: 10,
                fontSize: '0.875rem',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'background-color 0.15s ease',
              }}
            >
              {options.cancelLabel || 'Cancel'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (options.onConfirm) options.onConfirm();
              onClose();
            }}
            style={{
              padding: '9px 20px',
              backgroundColor: options.danger ? '#DC2626' : '#0F5132',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: 10,
              fontSize: '0.875rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              boxShadow: options.danger
                ? '0 2px 4px rgba(220, 38, 38, 0.25)'
                : '0 2px 4px rgba(15, 81, 50, 0.2)',
              transition: 'background-color 0.15s ease, transform 0.1s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = options.danger ? '#B91C1C' : '#0B3D26';
              e.currentTarget.style.transform = 'translateY(-1px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = options.danger ? '#DC2626' : '#0F5132';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            {options.confirmLabel || 'Got it'}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes modalFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes modalScaleIn {
          from { opacity: 0; transform: scale(0.95) translateY(8px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
    </div>
  );
};
