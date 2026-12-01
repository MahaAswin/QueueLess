import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  FileText,
  Lock,
  Percent,
  Store,
  ShieldCheck,
  Gift,
  AlertTriangle,
  Bell,
  User,
} from 'lucide-react';
import { termsApi } from '../../api/termsApi';
import { policyApi } from '../../api/policyApi';
import type { TermsAndConditions } from '../../types/terms.types';
import type { CurrentPolicies } from '../../types/policy.types';

const LegalPageShell: React.FC<{
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  activeTab: 'terms' | 'privacy' | 'brokerage' | 'shop-agreement';
  children: React.ReactNode;
}> = ({ title, subtitle, icon, activeTab, children }) => {
  const navItems: Array<{ key: typeof activeTab; label: string; to: string }> = [
    { key: 'terms', label: 'Terms & Conditions', to: '/terms' },
    { key: 'privacy', label: 'Privacy Policy', to: '/privacy' },
    { key: 'brokerage', label: 'Brokerage & Refunds', to: '/brokerage-policy' },
    { key: 'shop-agreement', label: 'Shop Owner Agreement', to: '/shop-owner-agreement' },
  ];

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--color-bg, #FAF7F0)',
        color: 'var(--color-text-main, #1F2937)',
        padding: '24px 16px 48px',
      }}
    >
      <div style={{ maxWidth: 860, margin: '0 auto' }}>
        {/* Top bar */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: 20,
          }}
        >
          <Link
            to="/register"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: 'var(--color-primary, #0F5132)',
              fontWeight: 600,
              fontSize: 13.5,
              textDecoration: 'none',
            }}
          >
            <ArrowLeft size={16} />
            <span>Back to Registration</span>
          </Link>

          <div style={{ display: 'flex', gap: 12, fontSize: 13 }}>
            <Link to="/login" style={{ color: 'var(--color-text-muted, #6B7280)', fontWeight: 500 }}>
              Sign In
            </Link>
            <Link to="/register" style={{ color: 'var(--color-primary, #0F5132)', fontWeight: 600 }}>
              Create Account
            </Link>
          </div>
        </div>

        {/* Navigation Pills */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            marginBottom: 20,
          }}
        >
          {navItems.map((item) => {
            const active = item.key === activeTab;
            return (
              <Link
                key={item.key}
                to={item.to}
                style={{
                  padding: '8px 14px',
                  borderRadius: 999,
                  fontSize: 12.5,
                  fontWeight: 600,
                  textDecoration: 'none',
                  backgroundColor: active ? 'var(--color-primary, #0F5132)' : 'var(--color-surface, #FFFFFF)',
                  color: active ? '#FFFFFF' : 'var(--color-text-main, #374151)',
                  border: active ? '1px solid var(--color-primary, #0F5132)' : '1px solid var(--color-border, #EADFC8)',
                }}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* Main Card */}
        <div
          style={{
            backgroundColor: 'var(--color-surface, #FFFFFF)',
            border: '1px solid var(--color-border, #EADFC8)',
            borderRadius: 16,
            boxShadow: '0 6px 24px rgba(15, 81, 50, 0.06)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              padding: '22px 24px',
              background: 'linear-gradient(135deg, #0F5132 0%, #157347 100%)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 10,
                backgroundColor: 'rgba(255,255,255,0.16)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {icon}
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#FFFFFF' }}>{title}</h1>
              <p style={{ margin: '4px 0 0 0', fontSize: 13, color: 'rgba(255,255,255,0.88)' }}>{subtitle}</p>
            </div>
          </div>

          <div style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};

const PolicyCard: React.FC<{ title: string; icon?: React.ReactNode; children: React.ReactNode }> = ({
  title,
  icon,
  children,
}) => (
  <section
    style={{
      backgroundColor: '#FAF7F0',
      border: '1px solid #EADFC8',
      borderRadius: 12,
      padding: '16px 18px',
    }}
  >
    <h2
      style={{
        margin: '0 0 10px 0',
        fontSize: 15,
        fontWeight: 700,
        color: '#0F5132',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
      }}
    >
      {icon}
      <span>{title}</span>
    </h2>
    <div style={{ fontSize: 13.5, lineHeight: 1.6, color: '#374151' }}>{children}</div>
  </section>
);

export const TermsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialRole = searchParams.get('role')?.toUpperCase() === 'SHOP_OWNER' ? 'SHOP_OWNER' : 'CUSTOMER';
  const [role, setRole] = useState<'CUSTOMER' | 'SHOP_OWNER'>(initialRole);
  const [terms, setTerms] = useState<TermsAndConditions | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    termsApi
      .getCurrentTerms(role)
      .then((data) => {
        if (mounted) setTerms(data);
      })
      .catch(() => {
        if (mounted) setTerms(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [role]);

  const switchRole = (nextRole: 'CUSTOMER' | 'SHOP_OWNER') => {
    setRole(nextRole);
    setSearchParams({ role: nextRole.toLowerCase() });
  };

  return (
    <LegalPageShell
      title="QueueLess Terms & Conditions"
      subtitle="Clear rules for customers and merchant partners using QueueLess"
      icon={<FileText size={22} />}
      activeTab="terms"
    >
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => switchRole('CUSTOMER')}
          style={{
            padding: '8px 14px',
            borderRadius: 8,
            border: '1px solid #EADFC8',
            backgroundColor: role === 'CUSTOMER' ? '#0F5132' : '#FAF7F0',
            color: role === 'CUSTOMER' ? '#FFFFFF' : '#374151',
            fontWeight: 600,
            fontSize: 13,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <User size={15} /> Customer Terms
        </button>
        <button
          type="button"
          onClick={() => switchRole('SHOP_OWNER')}
          style={{
            padding: '8px 14px',
            borderRadius: 8,
            border: '1px solid #EADFC8',
            backgroundColor: role === 'SHOP_OWNER' ? '#0F5132' : '#FAF7F0',
            color: role === 'SHOP_OWNER' ? '#FFFFFF' : '#374151',
            fontWeight: 600,
            fontSize: 13,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <Store size={15} /> Shop Owner Terms
        </button>
      </div>

      <PolicyCard
        title={
          terms
            ? `${terms.title} (Version ${terms.versionNumber})`
            : role === 'CUSTOMER'
            ? 'Customer Agreement & Terms of Service'
            : 'Shop Owner Merchant Partner Agreement'
        }
        icon={<ShieldCheck size={17} />}
      >
        {loading ? (
          <p style={{ margin: 0, color: '#6B7280' }}>Loading active terms...</p>
        ) : terms ? (
          <div>
            {terms.summaryOfChanges && (
              <p style={{ marginTop: 0, fontWeight: 600, color: '#0F5132' }}>
                Summary: {terms.summaryOfChanges}
              </p>
            )}
            <div className="ql-terms-html" dangerouslySetInnerHTML={{ __html: terms.contentHtml }} />
          </div>
        ) : (
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>QueueLess coordinates pre-orders and scheduled 15-minute pickup slots between customers and local shops.</li>
            <li>QueueLess collects only platform brokerage (0.50% customer, 1.00% shop owner); actual order amounts are settled directly between customer and shop.</li>
            <li>Repeated violations may result in suspension (with Cashfree reinstatement fee) and permanent ban after 4 suspensions.</li>
          </ul>
        )}
      </PolicyCard>

      <PolicyCard title="What QueueLess Does & Does Not Guarantee" icon={<Bell size={17} />}>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          <li>QueueLess provides digital order scheduling, brokerage settlement, pickup QR/OTP verification, and trust/complaint workflows.</li>
          <li>QueueLess does not manufacture, store, or deliver goods, and does not guarantee product quality, stock changes, or uninterrupted third-party network/payment gateway availability.</li>
          <li>Scheduled policy or terms updates are announced in advance through in-app notifications.</li>
        </ul>
      </PolicyCard>
    </LegalPageShell>
  );
};

export const PrivacyPolicyPage: React.FC = () => (
  <LegalPageShell
    title="QueueLess Privacy Policy"
    subtitle="How we collect, protect, and share your personal information"
    icon={<Lock size={22} />}
    activeTab="privacy"
  >
    <PolicyCard title="1. Information We Collect" icon={<User size={17} />}>
      <ul style={{ margin: 0, paddingLeft: 18 }}>
        <li><strong>Account Details:</strong> Full name, email address, phone number, role (Customer or Shop Owner), and policy acceptance records (version, timestamp).</li>
        <li><strong>Order &amp; Verification Data:</strong> Order items, pickup slot times, QR/OTP verification status, brokerage payment references, and complaint records.</li>
        <li><strong>Shop Owner Onboarding Data:</strong> Store name, address, GPS coordinates, and verification documents (such as Aadhaar/PAN details) submitted for admin approval.</li>
      </ul>
    </PolicyCard>

    <PolicyCard title="2. Contact Privacy &amp; Controlled Unlock" icon={<ShieldCheck size={17} />}>
      <ul style={{ margin: 0, paddingLeft: 18 }}>
        <li>Your personal phone number is masked and hidden from the other party during order placement and acceptance.</li>
        <li>Contact details unlock only after <strong>both</strong> the customer and shop owner complete brokerage payment verification (or automatic loyalty waiver).</li>
      </ul>
    </PolicyCard>

    <PolicyCard title="3. Security &amp; Credential Protection" icon={<Lock size={17} />}>
      <ul style={{ margin: 0, paddingLeft: 18 }}>
        <li>Account passwords and email verification OTPs are hashed using BCrypt and are never stored or logged in plaintext.</li>
        <li>Payment gateway API secrets are stored exclusively on the backend and never exposed to frontend code.</li>
      </ul>
    </PolicyCard>

    <PolicyCard title="4. Policy Updates &amp; Notifications" icon={<Bell size={17} />}>
      <p style={{ margin: 0 }}>
        When QueueLess updates terms or platform policies, affected users receive in-app notifications. If an update requires re-acceptance, you will be prompted before continuing service.
      </p>
    </PolicyCard>
  </LegalPageShell>
);

export const BrokeragePolicyPage: React.FC = () => {
  const [policies, setPolicies] = useState<CurrentPolicies | null>(null);

  useEffect(() => {
    policyApi
      .getCurrentPolicies()
      .then(setPolicies)
      .catch(() => {});
  }, []);

  const customerRate = policies?.customerBrokerageRate ?? 0.5;
  const shopRate = policies?.shopBrokerageRate ?? 1.0;
  const customerFee = policies?.customerBaseSuspensionFee ?? 500;
  const shopFee = policies?.shopBaseSuspensionFee ?? 1000;

  return (
    <LegalPageShell
      title="Brokerage, Settlement, Refunds &amp; Rewards Policy"
      subtitle="Transparent breakdown of fees, direct shop settlement, loyalty waivers, and suspensions"
      icon={<Percent size={22} />}
      activeTab="brokerage"
    >
      <PolicyCard title="1. Brokerage Rates &amp; Payment Timing" icon={<Percent size={17} />}>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          <li><strong>Customer Brokerage:</strong> {customerRate.toFixed(2)}% of eligible order value, paid via Cashfree after the shop accepts your order.</li>
          <li><strong>Shop Owner Brokerage:</strong> {shopRate.toFixed(2)}% of eligible order value, paid via Cashfree after accepting the order.</li>
          <li><strong>Direct Order Settlement:</strong> QueueLess collects <em>only</em> the brokerage fee. The actual order amount is paid directly between the customer and shop owner outside QueueLess.</li>
          <li><strong>Contact Unlock:</strong> Customer and shop contact numbers unlock only after both parties’ brokerage payments are verified.</li>
        </ul>
      </PolicyCard>

      <PolicyCard title="2. Cancellation &amp; Brokerage Refund Rules" icon={<FileText size={17} />}>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          <li>Orders may be cancelled in accordance with their current order lifecycle status.</li>
          <li>When an eligible brokerage-paid order is cancelled, partial brokerage refunds apply per active platform policy (default customer cancellation refund rate: 0.20%, shop cancellation refund rate: 0.50%).</li>
          <li>Waived brokerage orders (loyalty free orders) have zero brokerage paid and therefore no monetary refund.</li>
        </ul>
      </PolicyCard>

      <PolicyCard title="3. Automatic Loyalty Rewards" icon={<Gift size={17} />}>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          <li><strong>Customers:</strong> Every <strong>10</strong> eligible completed orders automatically awards <strong>2 free orders</strong> (100% customer brokerage waiver).</li>
          <li><strong>Shop Owners:</strong> Every <strong>25</strong> eligible completed orders automatically awards <strong>5 free orders</strong> (100% shop brokerage waiver).</li>
          <li>Rewards apply automatically at the payment stage and never affect the other party’s brokerage.</li>
        </ul>
      </PolicyCard>

      <PolicyCard title="4. Account Suspensions, Reinstatement &amp; Permanent Bans" icon={<AlertTriangle size={17} />}>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          <li>Accounts or shops reaching the complaint violation threshold (default: 3 valid complaints) are suspended.</li>
          <li>Reinstatement requires clearing the recovery fee via Cashfree (current base fees: Customer ₹{customerFee.toLocaleString('en-IN')}, Shop Owner ₹{shopFee.toLocaleString('en-IN')}).</li>
          <li>Accounts reaching <strong>4 suspensions</strong> are <strong>permanently banned</strong> with no reactivation permitted.</li>
        </ul>
      </PolicyCard>
    </LegalPageShell>
  );
};

export const ShopOwnerAgreementPage: React.FC = () => {
  const [terms, setTerms] = useState<TermsAndConditions | null>(null);
  const [policies, setPolicies] = useState<CurrentPolicies | null>(null);

  useEffect(() => {
    termsApi.getCurrentTerms('SHOP_OWNER').then(setTerms).catch(() => {});
    policyApi.getCurrentPolicies().then(setPolicies).catch(() => {});
  }, []);

  const shopRate = policies?.shopBrokerageRate ?? 1.0;
  const shopFee = policies?.shopBaseSuspensionFee ?? 1000;

  return (
    <LegalPageShell
      title="Shop Owner Merchant Partner Agreement"
      subtitle="Onboarding, commission, fulfillment, and compliance terms for QueueLess merchants"
      icon={<Store size={22} />}
      activeTab="shop-agreement"
    >
      <PolicyCard
        title={terms ? `${terms.title} (Version ${terms.versionNumber})` : 'Merchant Partner Terms'}
        icon={<Store size={17} />}
      >
        {terms ? (
          <div dangerouslySetInnerHTML={{ __html: terms.contentHtml }} />
        ) : (
          <p style={{ margin: 0 }}>
            As a QueueLess Shop Owner, you agree to maintain accurate product listings, honor confirmed pickup slots, pay standard shop brokerage, and follow platform trust standards.
          </p>
        )}
      </PolicyCard>

      <PolicyCard title="Merchant Responsibilities &amp; Verification" icon={<ShieldCheck size={17} />}>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          <li><strong>Admin Approval Required:</strong> Email OTP verification alone does not activate your store. Your outlet becomes active only after admin review of your store profile and KYC documents.</li>
          <li><strong>Order &amp; Slot Management:</strong> Review incoming orders promptly, confirm pickup slots, and verify the customer’s QR code or OTP at handover.</li>
          <li><strong>Direct Customer Payment:</strong> Collect the actual order amount directly from the customer; QueueLess only collects your {shopRate.toFixed(2)}% shop brokerage.</li>
          <li><strong>Shop Rewards &amp; Penalties:</strong> Earn 5 free brokerage orders every 25 eligible completed orders. Repeated valid complaints can lead to suspension (base reinstatement fee ₹{shopFee.toLocaleString('en-IN')}) and permanent ban at 4 suspensions.</li>
        </ul>
      </PolicyCard>
    </LegalPageShell>
  );
};
