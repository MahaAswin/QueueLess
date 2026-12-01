import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, ShieldCheck, AlertCircle, FileText } from 'lucide-react';
import { termsApi } from '../../api/termsApi';
import type { TermsAndConditions } from '../../types/terms.types';
import { ImportantInfoDisclosure } from './ImportantInfoDisclosure';

interface TermsModalProps {
  isOpen: boolean;
  onClose: () => void;
  role: 'CUSTOMER' | 'SHOP_OWNER';
  onAccept?: () => void;
  showAcceptButton?: boolean;
}

export const TermsModal: React.FC<TermsModalProps> = ({
  isOpen,
  onClose,
  role,
  onAccept,
  showAcceptButton = false,
}) => {
  const [terms, setTerms] = useState<TermsAndConditions | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      setError(null);
      termsApi
        .getCurrentTerms(role)
        .then((data) => setTerms(data))
        .catch(() => setError('Unable to load current terms. Please check your network connection.'))
        .finally(() => setLoading(false));
    }
  }, [isOpen, role]);

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.65)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '1rem',
      }}
    >
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '680px',
          maxHeight: '85vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
          border: '1px solid #E5E7EB',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid #F3F4F6',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#F9FAFB',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: '8px',
                backgroundColor: '#ECFDF5',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#059669',
              }}
            >
              <FileText size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 600, color: '#111827' }}>
                {terms?.title || (role === 'CUSTOMER' ? 'Customer Agreement' : 'Merchant Partner Agreement')}
              </h3>
              <p style={{ margin: 0, fontSize: '0.75rem', color: '#6B7280' }}>
                Version {terms?.versionNumber || 1} • QueueLess Official Terms
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: '#9CA3AF',
              padding: '0.25rem',
              borderRadius: '6px',
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Content Body */}
        <div
          style={{
            padding: '1.5rem',
            overflowY: 'auto',
            flex: 1,
            color: '#374151',
            fontSize: '0.9375rem',
            lineHeight: 1.6,
          }}
        >
          {loading && (
            <div style={{ textAlign: 'center', padding: '3rem 0', color: '#6B7280' }}>
              Loading terms of service...
            </div>
          )}

          {error && (
            <div
              style={{
                backgroundColor: '#FEF2F2',
                color: '#DC2626',
                padding: '1rem',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
              }}
            >
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {!loading && !error && terms && (
            <div>
              {terms.summaryOfChanges && (
                <div
                  style={{
                    backgroundColor: '#F0FDF4',
                    border: '1px solid #BBF7D0',
                    borderRadius: '8px',
                    padding: '0.875rem',
                    marginBottom: '1.25rem',
                    color: '#166534',
                    fontSize: '0.875rem',
                  }}
                >
                  <strong>Summary of Updates:</strong> {terms.summaryOfChanges}
                </div>
              )}
              <div
                className="ql-terms-html"
                dangerouslySetInnerHTML={{ __html: terms.contentHtml }}
                style={{ wordBreak: 'break-word' }}
              />
              <ImportantInfoDisclosure role={role} />
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '1rem 1.5rem',
            borderTop: '1px solid #F3F4F6',
            backgroundColor: '#F9FAFB',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.75rem' }}>
            <Link to={`/terms?role=${role.toLowerCase()}`} target="_blank" rel="noopener noreferrer" style={{ color: '#047857', fontWeight: 600 }}>
              Full Terms
            </Link>
            <Link to="/privacy" target="_blank" rel="noopener noreferrer" style={{ color: '#047857', fontWeight: 600 }}>
              Privacy Policy
            </Link>
            <Link to="/brokerage-policy" target="_blank" rel="noopener noreferrer" style={{ color: '#047857', fontWeight: 600 }}>
              Brokerage &amp; Refunds
            </Link>
            {role === 'SHOP_OWNER' && (
              <Link to="/shop-owner-agreement" target="_blank" rel="noopener noreferrer" style={{ color: '#047857', fontWeight: 600 }}>
                Shop Owner Agreement
              </Link>
            )}
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', marginLeft: 'auto' }}>
          <button
            onClick={onClose}
            style={{
              padding: '0.625rem 1.25rem',
              borderRadius: '8px',
              border: '1px solid #D1D5DB',
              backgroundColor: '#FFFFFF',
              color: '#374151',
              fontWeight: 500,
              fontSize: '0.875rem',
              cursor: 'pointer',
            }}
          >
            {showAcceptButton ? 'Decline' : 'Close'}
          </button>
          {showAcceptButton && onAccept && (
            <button
              onClick={() => {
                onAccept();
                onClose();
              }}
              style={{
                padding: '0.625rem 1.5rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#047857',
                color: '#FFFFFF',
                fontWeight: 600,
                fontSize: '0.875rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
              }}
            >
              <ShieldCheck size={18} />
              I Agree & Accept Terms
            </button>
          )}
          </div>
        </div>
      </div>
    </div>
  );
};
