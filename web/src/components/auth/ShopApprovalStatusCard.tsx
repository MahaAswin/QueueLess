import React from 'react';
import { Clock, AlertTriangle, ArrowLeft, Mail, Store, CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/Button';

export interface ShopApprovalStatusCardProps {
  status: 'PENDING' | 'INACTIVE' | 'REJECTED';
  shopName?: string;
  email?: string;
  message?: string;
  onBackToLogin: () => void;
}

export const ShopApprovalStatusCard: React.FC<ShopApprovalStatusCardProps> = ({
  status,
  shopName,
  email,
  message,
  onBackToLogin,
}) => {
  const isPending = status === 'PENDING';

  return (
    <div style={{ animation: 'fadeIn 0.25s ease' }}>
      {/* Header Back Link */}
      <div style={{ marginBottom: 20 }}>
        <button
          type="button"
          onClick={onBackToLogin}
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
          <span>Back to Sign In</span>
        </button>
      </div>

      {isPending ? (
        /* ============================================================ */
        /* PENDING APPROVAL SCREEN                                      */
        /* ============================================================ */
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              backgroundColor: '#FEF3C7',
              border: '2px solid #FCD34D',
              color: '#D97706',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px auto',
              boxShadow: '0 4px 12px rgba(217, 119, 6, 0.15)',
            }}
          >
            <Clock size={28} />
          </div>

          <div
            style={{
              display: 'inline-block',
              padding: '3px 12px',
              borderRadius: 20,
              backgroundColor: '#FEF3C7',
              color: '#92400E',
              fontSize: 12,
              fontWeight: 700,
              marginBottom: 10,
              border: '1px solid #FCD34D',
            }}
          >
            ⏳ Under Admin Verification
          </div>

          <h2 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 6px 0', color: '#111827' }}>
            Application Under Review
          </h2>

          {shopName && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#0F5132', fontWeight: 700, fontSize: 14, marginBottom: 12 }}>
              <Store size={16} />
              <span>{shopName}</span>
            </div>
          )}

          <p style={{ color: '#4B5563', fontSize: 14, lineHeight: 1.6, margin: '0 0 24px 0' }}>
            {message || 'Your store registration has been received and is currently undergoing review by QueueLess administration. You will be notified once approved.'}
          </p>

          {/* Workflow Stepper Card */}
          <div
            style={{
              textAlign: 'left',
              backgroundColor: '#FAF7F0',
              border: '1px solid #EADFC8',
              borderRadius: 12,
              padding: '18px 20px',
              marginBottom: 24,
            }}
          >
            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#111827', marginBottom: 12 }}>
              Application Progress:
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <CheckCircle2 size={16} color="#16A34A" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong style={{ fontSize: 13, color: '#111827' }}>Email Verified</strong>
                  <p style={{ margin: 0, fontSize: 12, color: '#6B7280' }}>
                    Owner email identity confirmed ({email || 'owner account'}).
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <Clock size={16} color="#D97706" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong style={{ fontSize: 13, color: '#D97706' }}>Compliance Review in Progress</strong>
                  <p style={{ margin: 0, fontSize: 12, color: '#6B7280' }}>
                    Admin verification of store address, Aadhaar, and PAN documentation.
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, opacity: 0.6 }}>
                <Store size={16} color="#9CA3AF" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong style={{ fontSize: 13, color: '#4B5563' }}>Store Activation</strong>
                  <p style={{ margin: 0, fontSize: 12, color: '#6B7280' }}>
                    Dashboard access and zero-wait counter pickups will be unlocked upon approval.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <Button
            variant="primary"
            size="lg"
            onClick={onBackToLogin}
            style={{ width: '100%', marginBottom: 12 }}
          >
            Return to Sign In
          </Button>

          <p style={{ fontSize: 12, color: '#9CA3AF', margin: 0 }}>
            Questions? Contact Partner Desk at{' '}
            <a href="mailto:support@queueless.com" style={{ color: '#0F5132', fontWeight: 600 }}>
              support@queueless.com
            </a>
          </p>
        </div>
      ) : (
        /* ============================================================ */
        /* REJECTED / INACTIVE SCREEN                                   */
        /* ============================================================ */
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              backgroundColor: '#FEF2F2',
              border: '2px solid #FCA5A5',
              color: '#DC2626',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px auto',
              boxShadow: '0 4px 12px rgba(220, 38, 38, 0.15)',
            }}
          >
            <AlertTriangle size={28} />
          </div>

          <div
            style={{
              display: 'inline-block',
              padding: '3px 12px',
              borderRadius: 20,
              backgroundColor: '#FEF2F2',
              color: '#991B1B',
              fontSize: 12,
              fontWeight: 700,
              marginBottom: 10,
              border: '1px solid #FCA5A5',
            }}
          >
            ❌ Application Not Approved
          </div>

          <h2 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 6px 0', color: '#111827' }}>
            Store Registration Not Approved
          </h2>

          {shopName && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#991B1B', fontWeight: 700, fontSize: 14, marginBottom: 12 }}>
              <Store size={16} />
              <span>{shopName}</span>
            </div>
          )}

          <p style={{ color: '#4B5563', fontSize: 14, lineHeight: 1.6, margin: '0 0 24px 0' }}>
            {message || 'Your store registration could not be approved at this time. Please review the requirements below.'}
          </p>

          {/* Permitted Next Steps */}
          <div
            style={{
              textAlign: 'left',
              backgroundColor: '#FFF8F8',
              border: '1px solid #FEE2E2',
              borderRadius: 12,
              padding: '18px 20px',
              marginBottom: 24,
            }}
          >
            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#991B1B', marginBottom: 10 }}>
              Permitted Next Steps:
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, color: '#4B5563', fontSize: 13, lineHeight: 1.6 }}>
              <li>Ensure Aadhaar and PAN document copies are clear, legible, and uncropped.</li>
              <li>Verify that the store address and GPS coordinates accurately reflect your physical counter.</li>
              <li>Contact QueueLess Partner Compliance at support@queueless.com for specific feedback.</li>
            </ul>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Button
              variant="outline"
              size="lg"
              onClick={onBackToLogin}
              style={{ width: '100%' }}
            >
              Back to Sign In
            </Button>
            <a
              href="mailto:support@queueless.com?subject=Shop%20Registration%20Review%20Inquiry"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                padding: '10px 16px',
                fontSize: 13,
                fontWeight: 600,
                color: '#0F5132',
                textDecoration: 'none',
              }}
            >
              <Mail size={15} />
              <span>Contact Compliance Desk</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
