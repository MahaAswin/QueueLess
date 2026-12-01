import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  ChevronUp,
  Info,
  ShieldCheck,
  Percent,
  Gift,
  AlertTriangle,
  Lock,
  Bell,
  ExternalLink,
} from 'lucide-react';
import { policyApi } from '../../api/policyApi';
import type { CurrentPolicies } from '../../types/policy.types';

interface ImportantInfoDisclosureProps {
  role: 'CUSTOMER' | 'SHOP_OWNER';
  onOpenTermsModal?: () => void;
}

interface AccordionSection {
  id: string;
  title: string;
  icon: React.ReactNode;
  points: string[];
}

export const ImportantInfoDisclosure: React.FC<ImportantInfoDisclosureProps> = ({
  role,
  onOpenTermsModal,
}) => {
  const [policies, setPolicies] = useState<CurrentPolicies | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    policyApi
      .getCurrentPolicies()
      .then((data) => {
        if (mounted) setPolicies(data);
      })
      .catch(() => {
        // Safe fallback to initial default platform rates when offline
      });
    return () => {
      mounted = false;
    };
  }, []);

  const customerRate = policies?.customerBrokerageRate ?? 0.5;
  const shopRate = policies?.shopBrokerageRate ?? 1.0;
  const customerFee = policies?.customerBaseSuspensionFee ?? 500;
  const shopFee = policies?.shopBaseSuspensionFee ?? 1000;

  const isShopOwner = role === 'SHOP_OWNER';

  const highlights: string[] = isShopOwner
    ? [
        `Shop brokerage is ${shopRate.toFixed(2)}% per eligible order (paid via Cashfree after order acceptance).`,
        'Actual order payments are settled directly between you and the customer, outside QueueLess.',
        'Customer contact details unlock only after both customer and shop brokerage payments are verified.',
        'Email verification does not activate your store — admin approval and KYC verification are required.',
      ]
    : [
        `Customer brokerage is ${customerRate.toFixed(2)}% per eligible order (paid via Cashfree after the shop accepts).`,
        'Actual order payments are settled directly between you and the shop, outside QueueLess.',
        'Personal contact details unlock only after both parties complete brokerage verification.',
        'Every 10 eligible completed orders earns 2 free orders with 100% customer brokerage waived.',
      ];

  const sections: AccordionSection[] = isShopOwner
    ? [
        {
          id: 'platform-role',
          title: 'What QueueLess Does & Shop Responsibilities',
          icon: <ShieldCheck size={15} />,
          points: [
            'QueueLess connects local shops with customers for pre-orders and scheduled 15-minute pickup slots.',
            'QueueLess does not manufacture, store, deliver, or guarantee product availability or third-party uptime.',
            'You must submit valid store details and KYC documents for admin approval before going live.',
            'You are responsible for accurate stock, timely order acceptance, confirming pickup slots, and verifying customer QR/OTP at pickup.',
          ],
        },
        {
          id: 'brokerage-settlement',
          title: `Brokerage (${shopRate.toFixed(2)}%), Direct Settlement & Contact Unlock`,
          icon: <Percent size={15} />,
          points: [
            `Shop brokerage is ${shopRate.toFixed(2)}% of eligible order value, paid via Cashfree after you accept an order.`,
            `Customers pay their own ${customerRate.toFixed(2)}% brokerage separately; QueueLess never collects the actual order amount.`,
            'Customers pay you directly for the ordered goods (cash, UPI, or your store payment method).',
            'Phone numbers remain hidden until both customer and shop-owner brokerage payments are verified.',
          ],
        },
        {
          id: 'refunds-loyalty',
          title: 'Cancellations, Refunds & Shop Loyalty Rewards',
          icon: <Gift size={15} />,
          points: [
            'If an eligible paid order is cancelled, partial brokerage refund rules apply per active platform policy (default 0.50% shop refund rate).',
            'Every 25 eligible completed orders automatically awards 5 free orders with 100% shop brokerage waived.',
            'Shop rewards apply automatically at the payment stage and never affect customer brokerage.',
          ],
        },
        {
          id: 'suspensions',
          title: 'Suspensions, Reinstatement Fees & Permanent Ban',
          icon: <AlertTriangle size={15} />,
          points: [
            'Repeated valid complaints or unfulfilled orders (default threshold: 3) can suspend your account or shop.',
            `Reactivating a suspended shop account requires clearing the reinstatement fee (base ₹${shopFee.toLocaleString('en-IN')}) via Cashfree.`,
            'Reaching 4 suspensions results in a permanent ban with no reactivation permitted.',
          ],
        },
        {
          id: 'privacy-updates',
          title: 'Privacy, Data Handling & Policy Updates',
          icon: <Lock size={15} />,
          points: [
            'We collect your name, email, phone, store coordinates, and KYC records to operate and secure the marketplace.',
            'Passwords and OTPs are BCrypt-hashed; Cashfree API secrets are never exposed to the browser.',
            'Scheduled commission or agreement changes trigger advance in-app notifications.',
          ],
        },
      ]
    : [
        {
          id: 'platform-role',
          title: 'What QueueLess Does & Customer Responsibilities',
          icon: <ShieldCheck size={15} />,
          points: [
            'QueueLess lets you pre-order from verified local shops and book 15-minute pickup slots to skip queues.',
            'QueueLess does not guarantee product quality, pricing, or uninterrupted third-party payment/network availability — shops fulfill orders directly.',
            'You must provide accurate contact details, verify your email via OTP, arrive within your confirmed pickup slot, and complete QR/OTP verification at handover.',
          ],
        },
        {
          id: 'brokerage-settlement',
          title: `Brokerage (${customerRate.toFixed(2)}%), Direct Settlement & Contact Unlock`,
          icon: <Percent size={15} />,
          points: [
            `Customer brokerage is ${customerRate.toFixed(2)}% of eligible order value, paid via Cashfree after the shop accepts your order.`,
            `Shop owners pay their own ${shopRate.toFixed(2)}% brokerage separately; QueueLess never collects the actual order price.`,
            'You pay the actual order total directly to the shop (outside QueueLess).',
            'Your phone number and the shop’s contact number unlock only after both brokerage payments are verified.',
          ],
        },
        {
          id: 'refunds-loyalty',
          title: 'Cancellations, Refunds & Customer Loyalty Rewards',
          icon: <Gift size={15} />,
          points: [
            'Eligible cancellations on paid brokerage orders follow active partial brokerage refund rules (default 0.20% customer refund rate).',
            'Every 10 eligible completed orders automatically awards 2 free orders with 100% customer brokerage waived.',
            'Rewards apply automatically at payment — no manual claiming needed — and never affect shop brokerage.',
          ],
        },
        {
          id: 'suspensions',
          title: 'Suspensions, Reinstatement Fees & Permanent Ban',
          icon: <AlertTriangle size={15} />,
          points: [
            'Repeated order abandonments or valid complaints (default threshold: 3) can suspend your account.',
            `Reinstating a suspended customer account requires paying the recovery fee (base ₹${customerFee.toLocaleString('en-IN')}) via Cashfree.`,
            'Reaching 4 suspensions results in a permanent ban with no reactivation permitted.',
          ],
        },
        {
          id: 'privacy-updates',
          title: 'Privacy, Data Handling & Policy Updates',
          icon: <Lock size={15} />,
          points: [
            'We store your name, email, phone number, order history, and verification logs to run the service and prevent fraud.',
            'Your phone number stays masked until both parties’ brokerage is verified; passwords and OTPs are BCrypt-hashed.',
            'Scheduled fee or terms updates are announced in advance via in-app notifications.',
          ],
        },
      ];

  const toggleSection = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <div
      style={{
        backgroundColor: 'var(--color-surface-subtle, #FAF7F0)',
        border: '1px solid var(--color-border, #EADFC8)',
        borderRadius: 'var(--radius-md, 12px)',
        padding: '14px 16px',
        margin: '16px 0',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <div
          style={{
            width: 28,
            height: 28,
            borderRadius: 8,
            backgroundColor: 'var(--color-tint, #F0FDF4)',
            border: '1px solid var(--color-tint-border, #BBF7D0)',
            color: 'var(--color-primary, #0F5132)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Info size={16} />
        </div>
        <div>
          <h3 style={{ margin: 0, fontSize: 13.5, fontWeight: 700, color: 'var(--color-text-main, #111827)' }}>
            Important Information Before You Join QueueLess
          </h3>
          <p style={{ margin: 0, fontSize: 11.5, color: 'var(--color-text-muted, #6B7280)' }}>
            {isShopOwner ? 'Key merchant partner rules & fees' : 'Key customer rules, brokerage & rewards'}
          </p>
        </div>
      </div>

      {/* Concise Highlights */}
      <ul
        style={{
          margin: '0 0 12px 0',
          paddingLeft: 18,
          display: 'flex',
          flexDirection: 'column',
          gap: 5,
          fontSize: 12.5,
          lineHeight: 1.45,
          color: 'var(--color-text-main, #374151)',
        }}
      >
        {highlights.map((item, idx) => (
          <li key={idx}>{item}</li>
        ))}
      </ul>

      {/* Expandable Sections */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {sections.map((section) => {
          const isOpen = expandedId === section.id;
          return (
            <div
              key={section.id}
              style={{
                backgroundColor: 'var(--color-surface, #FFFFFF)',
                border: '1px solid var(--color-border, #EADFC8)',
                borderRadius: 8,
                overflow: 'hidden',
              }}
            >
              <button
                type="button"
                onClick={() => toggleSection(section.id)}
                aria-expanded={isOpen}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '9px 12px',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: 'var(--color-primary-deep, #0F5132)',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  {section.icon}
                  <span>{section.title}</span>
                </span>
                {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>

              {isOpen && (
                <ul
                  style={{
                    margin: 0,
                    padding: '0 14px 10px 28px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    fontSize: 12,
                    lineHeight: 1.5,
                    color: 'var(--color-text-muted, #4B5563)',
                    borderTop: '1px solid var(--color-border, #F3EFE6)',
                    paddingTop: 8,
                  }}
                >
                  {section.points.map((pt, idx) => (
                    <li key={idx}>{pt}</li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {/* Policy Links */}
      <div
        style={{
          marginTop: 12,
          paddingTop: 10,
          borderTop: '1px dashed var(--color-border, #EADFC8)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '8px 14px',
          fontSize: 12,
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--color-text-muted, #6B7280)' }}>
          <Bell size={13} /> Full Policies:
        </span>
        <Link
          to={isShopOwner ? '/terms?role=shop_owner' : '/terms?role=customer'}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: 'var(--color-primary, #0F5132)', fontWeight: 600, textDecoration: 'underline', display: 'inline-flex', alignItems: 'center', gap: 3 }}
        >
          Terms &amp; Conditions <ExternalLink size={11} />
        </Link>
        <Link
          to="/privacy"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: 'var(--color-primary, #0F5132)', fontWeight: 600, textDecoration: 'underline', display: 'inline-flex', alignItems: 'center', gap: 3 }}
        >
          Privacy Policy <ExternalLink size={11} />
        </Link>
        <Link
          to="/brokerage-policy"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: 'var(--color-primary, #0F5132)', fontWeight: 600, textDecoration: 'underline', display: 'inline-flex', alignItems: 'center', gap: 3 }}
        >
          Brokerage &amp; Refund Policy <ExternalLink size={11} />
        </Link>
        {isShopOwner && (
          <Link
            to="/shop-owner-agreement"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: 'var(--color-primary, #0F5132)', fontWeight: 600, textDecoration: 'underline', display: 'inline-flex', alignItems: 'center', gap: 3 }}
          >
            Shop Owner Agreement <ExternalLink size={11} />
          </Link>
        )}
        {onOpenTermsModal && (
          <button
            type="button"
            onClick={onOpenTermsModal}
            style={{
              background: 'transparent',
              border: 'none',
              padding: 0,
              color: 'var(--color-primary, #0F5132)',
              fontWeight: 600,
              textDecoration: 'underline',
              cursor: 'pointer',
              fontSize: 12,
            }}
          >
            Quick Preview
          </button>
        )}
      </div>
    </div>
  );
};
