import React, { useState, useEffect } from 'react';
import { AlertTriangle, Ban, CheckCircle2, CreditCard, ArrowLeft } from 'lucide-react';
import { suspensionApi } from '../../api/suspensionApi';
import { paymentApi } from '../../api/paymentApi';
import type { SuspensionStatusResponse } from '../../types/suspension.types';
import { useAuth } from '../../context/AuthContext';

interface SuspendedAccountScreenProps {
  email?: string;
  onBackToLogin: () => void;
}

const PAYMENT_ID_CHARSET = '0123456789abcdefghijklmnopqrstuvwxyz';

/**
 * Generates an unbiased cryptographically random identifier using Web Crypto.
 */
function generateSecurePaymentId(prefix: string, length = 8): string {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('Cryptographically secure random generator is unavailable.');
  }

  const charsetLength = PAYMENT_ID_CHARSET.length;
  const maxValidByte = Math.floor(256 / charsetLength) * charsetLength;
  const buffer = new Uint8Array(length * 2);
  let result = '';

  while (result.length < length) {
    cryptoObj.getRandomValues(buffer);
    for (let i = 0; i < buffer.length && result.length < length; i++) {
      if (buffer[i] < maxValidByte) {
        result += PAYMENT_ID_CHARSET[buffer[i] % charsetLength];
      }
    }
  }

  return `${prefix}${result}`;
}

export const SuspendedAccountScreen: React.FC<SuspendedAccountScreenProps> = ({
  email,
  onBackToLogin,
}) => {
  const { logout } = useAuth();
  const [status, setStatus] = useState<SuspensionStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    suspensionApi
      .getSuspensionStatus(email)
      .then((res) => setStatus(res))
      .catch(() => {
        setErrorMsg('Failed to fetch account suspension status. Please try again.');
      })
      .finally(() => setLoading(false));
  }, [email]);

  const handlePayAndReactivate = async () => {
    if (!status?.activeSuspensionRecordId) return;
    setPaying(true);
    setErrorMsg(null);

    try {
      // 1. Create order
      const order = await paymentApi.createRecoveryOrder(status.activeSuspensionRecordId);

      if (order.provider === 'MOCK') {
        // Auto-verify mock order
        const verifyRes = await paymentApi.verifyRecoveryPayment({
          suspensionRecordId: status.activeSuspensionRecordId,
          orderId: order.orderId,
          paymentId: generateSecurePaymentId('mock_pay_'),
          signature: 'mock_valid_signature',
        });

        if (verifyRes.success) {
          setPaymentSuccess(true);
        }
      } else {
        // Razorpay checkout integration
        if (typeof (window as any).Razorpay !== 'undefined') {
          const options = {
            key: order.keyId,
            amount: order.amount * 100, // paise
            currency: order.currency || 'INR',
            name: 'QueueLess',
            description: 'Account Suspension Recovery Fee',
            order_id: order.orderId,
            handler: async (response: any) => {
              try {
                const verifyRes = await paymentApi.verifyRecoveryPayment({
                  suspensionRecordId: status.activeSuspensionRecordId!,
                  orderId: response.razorpay_order_id,
                  paymentId: response.razorpay_payment_id,
                  signature: response.razorpay_signature,
                });
                if (verifyRes.success) {
                  setPaymentSuccess(true);
                }
              } catch (verifyErr: any) {
                setErrorMsg(verifyErr?.response?.data?.message || 'Payment verification failed.');
              }
            },
            prefill: { email },
            theme: { color: '#047857' },
          };
          const rzp = new (window as any).Razorpay(options);
          rzp.open();
        } else {
          // Fallback verification if script not loaded
          const verifyRes = await paymentApi.verifyRecoveryPayment({
            suspensionRecordId: status.activeSuspensionRecordId,
            orderId: order.orderId,
            paymentId: generateSecurePaymentId('pay_'),
            signature: 'fallback_simulated',
          });
          if (verifyRes.success) {
            setPaymentSuccess(true);
          }
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Unable to initiate recovery payment. Please try again.');
    } finally {
      setPaying(false);
    }
  };

  const isBanned = status?.permanentlyBanned || (status?.suspensionCount || 0) >= 4;

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#F3F4F6',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem',
      }}
    >
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '20px',
          maxWidth: '560px',
          width: '100%',
          boxShadow: '0 20px 40px rgba(0,0,0,0.08)',
          border: '1px solid #E5E7EB',
          overflow: 'hidden',
          padding: '2.5rem',
          textAlign: 'center',
        }}
      >
        {paymentSuccess ? (
          <div>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                backgroundColor: '#ECFDF5',
                color: '#059669',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1.25rem',
              }}
            >
              <CheckCircle2 size={36} />
            </div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#111827', margin: '0 0 0.5rem 0' }}>
              Account Reactivated!
            </h2>
            <p style={{ color: '#4B5563', fontSize: '0.9375rem', lineHeight: 1.6, marginBottom: '1.5rem' }}>
              Your recovery fee payment has been successfully verified. Your account access has been restored.
            </p>
            <button
              onClick={() => {
                void logout().catch(() => {}).finally(onBackToLogin);
              }}
              style={{
                backgroundColor: '#047857',
                color: '#FFFFFF',
                border: 'none',
                padding: '0.75rem 2rem',
                borderRadius: '10px',
                fontWeight: 600,
                fontSize: '0.9375rem',
                cursor: 'pointer',
              }}
            >
              Sign In to Your Account
            </button>
          </div>
        ) : (
          <div>
            {/* Icon */}
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                backgroundColor: isBanned ? '#FEF2F2' : '#FFFBEB',
                color: isBanned ? '#DC2626' : '#D97706',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1.25rem',
              }}
            >
              {isBanned ? <Ban size={36} /> : <AlertTriangle size={36} />}
            </div>

            <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#111827', margin: '0 0 0.5rem 0' }}>
              {isBanned ? 'Account Permanently Banned' : 'Account Suspended'}
            </h2>

            <p style={{ color: '#6B7280', fontSize: '0.9375rem', lineHeight: 1.5, marginBottom: '1.5rem' }}>
              {isBanned
                ? 'Your QueueLess account has reached 4 suspensions for repeated policy violations. In accordance with platform governance, this account is permanently deactivated and cannot be reactivated.'
                : 'Your account access has been temporarily suspended due to a verified policy or fulfillment violation.'}
            </p>

            {loading ? (
              <div style={{ color: '#9CA3AF', padding: '1rem' }}>Loading penalty details...</div>
            ) : (
              <div style={{ textAlign: 'left', marginBottom: '1.5rem' }}>
                {/* Details Card */}
                <div
                  style={{
                    backgroundColor: '#F9FAFB',
                    border: '1px solid #E5E7EB',
                    borderRadius: '12px',
                    padding: '1.25rem',
                    marginBottom: '1rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                    <span style={{ color: '#6B7280', fontSize: '0.875rem' }}>Account:</span>
                    <span style={{ fontWeight: 600, color: '#111827', fontSize: '0.875rem' }}>{email}</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                    <span style={{ color: '#6B7280', fontSize: '0.875rem' }}>Suspension Tier:</span>
                    <span
                      style={{
                        fontWeight: 700,
                        color: isBanned ? '#DC2626' : '#D97706',
                        fontSize: '0.875rem',
                      }}
                    >
                      {status?.suspensionCount === 1
                        ? '1st Offense (Base Fee)'
                        : status?.suspensionCount === 2
                        ? '2nd Offense (Base + 10%)'
                        : status?.suspensionCount === 3
                        ? '3rd Offense (Base + 20%)'
                        : '4th Offense (Permanent Ban)'}
                    </span>
                  </div>

                  <div style={{ marginBottom: '0.75rem' }}>
                    <span style={{ color: '#6B7280', fontSize: '0.875rem', display: 'block', marginBottom: '0.25rem' }}>
                      Reason for Action:
                    </span>
                    <div
                      style={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E5E7EB',
                        borderRadius: '6px',
                        padding: '0.625rem',
                        color: '#374151',
                        fontSize: '0.875rem',
                        lineHeight: 1.4,
                      }}
                    >
                      {status?.reason || 'Policy and service adherence requirements were not met.'}
                    </div>
                  </div>

                  {!isBanned && (
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        borderTop: '1px solid #E5E7EB',
                        paddingTop: '0.75rem',
                      }}
                    >
                      <span style={{ color: '#111827', fontWeight: 600, fontSize: '0.9375rem' }}>
                        Applicable Recovery Fee:
                      </span>
                      <span
                        style={{
                          color: '#047857',
                          fontWeight: 700,
                          fontSize: '1.25rem',
                        }}
                      >
                        ₹{status?.recoveryFee?.toFixed(2) || '0.00'}
                      </span>
                    </div>
                  )}
                </div>

                {errorMsg && (
                  <div
                    style={{
                      backgroundColor: '#FEF2F2',
                      color: '#DC2626',
                      padding: '0.75rem 1rem',
                      borderRadius: '8px',
                      fontSize: '0.875rem',
                      marginBottom: '1rem',
                      border: '1px solid #FCA5A5',
                    }}
                  >
                    {errorMsg}
                  </div>
                )}

                {/* Actions */}
                {!isBanned && status?.paymentAllowed && (
                  <button
                    onClick={handlePayAndReactivate}
                    disabled={paying}
                    style={{
                      width: '100%',
                      backgroundColor: '#047857',
                      color: '#FFFFFF',
                      border: 'none',
                      padding: '0.875rem',
                      borderRadius: '10px',
                      fontWeight: 600,
                      fontSize: '1rem',
                      cursor: paying ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      marginBottom: '1rem',
                      opacity: paying ? 0.7 : 1,
                    }}
                  >
                    <CreditCard size={18} />
                    {paying ? 'Processing Payment...' : `Pay ₹${status?.recoveryFee?.toFixed(2)} & Reactivate`}
                  </button>
                )}
              </div>
            )}

            <button
              onClick={() => {
                void logout().catch(() => {}).finally(onBackToLogin);
              }}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#6B7280',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.875rem',
                fontWeight: 500,
              }}
            >
              <ArrowLeft size={16} />
              Back to Sign In
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
