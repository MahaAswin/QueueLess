import React, { useState, useEffect } from 'react';
import {
  Ban,
  Search,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { suspensionApi } from '../../api/suspensionApi';
import type { SuspensionRecord } from '../../types/suspension.types';

export const AdminSuspensionsPage: React.FC = () => {
  const [records, setRecords] = useState<SuspensionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterRole, setFilterRole] = useState<'ALL' | 'CUSTOMER' | 'SHOP_OWNER'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Modals state
  const [isSuspendModalOpen, setIsSuspendModalOpen] = useState(false);
  const [isBanModalOpen, setIsBanModalOpen] = useState(false);
  const [isReactivateModalOpen, setIsReactivateModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<SuspensionRecord | null>(null);

  // Form states
  const [accountId, setAccountId] = useState('');
  const [accountType, setAccountType] = useState<'CUSTOMER' | 'SHOP_OWNER'>('CUSTOMER');
  const [reason, setReason] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchRecords = async () => {
    setLoading(true);
    try {
      const typeParam = filterRole === 'ALL' ? undefined : filterRole;
      const data = await suspensionApi.getSuspensionRecords(typeParam);
      setRecords(data?.content || []);
    } catch (err) {
      console.error('Failed to load suspensions', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchRecords();
  }, [filterRole]);

  const handleSuspendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountId.trim() || !reason.trim()) return;
    setActionLoading(true);
    setActionError(null);
    try {
      await suspensionApi.suspendAccount({
        accountId: accountId.trim(),
        accountType,
        reason: reason.trim(),
        adminNotes: adminNotes.trim() || undefined,
      });
      setIsSuspendModalOpen(false);
      resetForms();
      await fetchRecords();
    } catch (err: any) {
      setActionError(err?.response?.data?.message || 'Failed to suspend account.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleBanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountId.trim() || !reason.trim()) return;
    setActionLoading(true);
    setActionError(null);
    try {
      await suspensionApi.permanentlyBanAccount({
        accountId: accountId.trim(),
        accountType,
        reason: reason.trim(),
        adminNotes: adminNotes.trim() || undefined,
      });
      setIsBanModalOpen(false);
      resetForms();
      await fetchRecords();
    } catch (err: any) {
      setActionError(err?.response?.data?.message || 'Failed to ban account.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReactivateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord) return;
    setActionLoading(true);
    setActionError(null);
    try {
      await suspensionApi.reactivateAccount({
        suspensionRecordId: selectedRecord.id,
        paymentVerified: true,
        notes: adminNotes.trim() || 'Administrative Reactivation / Fee Waiver',
      });
      setIsReactivateModalOpen(false);
      setSelectedRecord(null);
      resetForms();
      await fetchRecords();
    } catch (err: any) {
      setActionError(err?.response?.data?.message || 'Failed to reactivate account.');
    } finally {
      setActionLoading(false);
    }
  };

  const resetForms = () => {
    setAccountId('');
    setReason('');
    setAdminNotes('');
    setActionError(null);
  };

  const filtered = records.filter((r) => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      r.accountId?.toLowerCase().includes(term) ||
      r.suspensionReason?.toLowerCase().includes(term) ||
      r.accountType?.toLowerCase().includes(term)
    );
  });

  return (
    <div style={{ padding: '2rem', maxWidth: '1400px', margin: '0 auto' }}>
      {/* Page Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          marginBottom: '2rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700, color: '#111827', margin: 0 }}>
            Suspension & Penalty Governance
          </h1>
          <p style={{ color: '#6B7280', fontSize: '0.9375rem', marginTop: '0.25rem' }}>
            Manage progressive account suspensions, penalty recoveries, and permanent bans across Customers and Shops.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            onClick={() => {
              resetForms();
              setIsSuspendModalOpen(true);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              backgroundColor: '#D97706',
              color: '#FFFFFF',
              border: 'none',
              padding: '0.625rem 1.25rem',
              borderRadius: '8px',
              fontWeight: 600,
              fontSize: '0.875rem',
              cursor: 'pointer',
            }}
          >
            <AlertTriangle size={18} />
            Suspend Account
          </button>

          <button
            onClick={() => {
              resetForms();
              setIsBanModalOpen(true);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              backgroundColor: '#DC2626',
              color: '#FFFFFF',
              border: 'none',
              padding: '0.625rem 1.25rem',
              borderRadius: '8px',
              fontWeight: 600,
              fontSize: '0.875rem',
              cursor: 'pointer',
            }}
          >
            <Ban size={18} />
            Permanent Ban
          </button>
        </div>
      </div>

      {/* Governance Policy Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '1rem',
          marginBottom: '2rem',
        }}
      >
        <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E5E7EB', borderRadius: '12px', padding: '1.25rem' }}>
          <div style={{ color: '#6B7280', fontSize: '0.8125rem', fontWeight: 600, textTransform: 'uppercase' }}>
            1st Suspension
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#111827', marginTop: '0.25rem' }}>
            Base Fee (100%)
          </div>
          <div style={{ color: '#059669', fontSize: '0.8125rem', marginTop: '0.25rem' }}>
            Customer: ₹500 • Shop: ₹1,000
          </div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E5E7EB', borderRadius: '12px', padding: '1.25rem' }}>
          <div style={{ color: '#6B7280', fontSize: '0.8125rem', fontWeight: 600, textTransform: 'uppercase' }}>
            2nd Suspension
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#D97706', marginTop: '0.25rem' }}>
            Base + 10%
          </div>
          <div style={{ color: '#059669', fontSize: '0.8125rem', marginTop: '0.25rem' }}>
            Customer: ₹550 • Shop: ₹1,100
          </div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E5E7EB', borderRadius: '12px', padding: '1.25rem' }}>
          <div style={{ color: '#6B7280', fontSize: '0.8125rem', fontWeight: 600, textTransform: 'uppercase' }}>
            3rd Suspension
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#EA580C', marginTop: '0.25rem' }}>
            Base + 20%
          </div>
          <div style={{ color: '#059669', fontSize: '0.8125rem', marginTop: '0.25rem' }}>
            Customer: ₹600 • Shop: ₹1,200
          </div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E5E7EB', borderRadius: '12px', padding: '1.25rem' }}>
          <div style={{ color: '#6B7280', fontSize: '0.8125rem', fontWeight: 600, textTransform: 'uppercase' }}>
            4th Suspension
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#DC2626', marginTop: '0.25rem' }}>
            Permanent Ban
          </div>
          <div style={{ color: '#DC2626', fontSize: '0.8125rem', marginTop: '0.25rem' }}>
            Reactivation Strictly Prohibited
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          backgroundColor: '#FFFFFF',
          padding: '1rem 1.5rem',
          borderRadius: '12px',
          border: '1px solid #E5E7EB',
          marginBottom: '1.5rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, maxWidth: '400px' }}>
          <Search size={18} color="#9CA3AF" />
          <input
            type="text"
            placeholder="Search by Account ID or reason..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              border: 'none',
              outline: 'none',
              width: '100%',
              fontSize: '0.875rem',
              color: '#111827',
            }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{ fontSize: '0.875rem', color: '#6B7280', fontWeight: 500 }}>Filter Role:</span>
          {(['ALL', 'CUSTOMER', 'SHOP_OWNER'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setFilterRole(r)}
              style={{
                padding: '0.375rem 0.875rem',
                borderRadius: '6px',
                border: '1px solid',
                borderColor: filterRole === r ? '#047857' : '#D1D5DB',
                backgroundColor: filterRole === r ? '#ECFDF5' : '#FFFFFF',
                color: filterRole === r ? '#047857' : '#4B5563',
                fontSize: '0.8125rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {r === 'ALL' ? 'All Roles' : r === 'CUSTOMER' ? 'Customers' : 'Shop Owners'}
            </button>
          ))}

          <button
            onClick={fetchRecords}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: '#6B7280',
              padding: '0.5rem',
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center',
            }}
            title="Refresh"
          >
            <RefreshCw size={18} />
          </button>
        </div>
      </div>

      {/* Records Table */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '12px',
          border: '1px solid #E5E7EB',
          overflowX: 'auto',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
          <thead>
            <tr style={{ backgroundColor: '#F9FAFB', borderBottom: '1px solid #E5E7EB', color: '#4B5563' }}>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Account & Role</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Reason</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Offense #</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Recovery Fee</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Payment</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Status</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Date</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600, textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} style={{ padding: '3rem', textAlign: 'center', color: '#6B7280' }}>
                  Loading suspension records...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ padding: '3rem', textAlign: 'center', color: '#9CA3AF' }}>
                  No suspension or ban records found.
                </td>
              </tr>
            ) : (
              filtered.map((r) => (
                <tr key={r.id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                  <td style={{ padding: '1rem' }}>
                    <div style={{ fontWeight: 600, color: '#111827' }}>
                      {r.accountId?.substring(0, 13)}...
                    </div>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        color: r.accountType === 'CUSTOMER' ? '#2563EB' : '#7C3AED',
                      }}
                    >
                      {r.accountType}
                    </span>
                  </td>

                  <td style={{ padding: '1rem', maxWidth: '240px' }}>
                    <div style={{ color: '#374151', fontSize: '0.875rem', wordBreak: 'break-word' }}>
                      {r.suspensionReason}
                    </div>
                    {r.adminNotes && (
                      <div style={{ color: '#9CA3AF', fontSize: '0.75rem', marginTop: '0.25rem' }}>
                        Note: {r.adminNotes}
                      </div>
                    )}
                  </td>

                  <td style={{ padding: '1rem' }}>
                    <span
                      style={{
                        display: 'inline-block',
                        padding: '0.25rem 0.5rem',
                        borderRadius: '9999px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        backgroundColor:
                          r.suspensionCount === 1
                            ? '#FEF3C7'
                            : r.suspensionCount === 2
                            ? '#FED7AA'
                            : r.suspensionCount === 3
                            ? '#FDBA74'
                            : '#FEE2E2',
                        color:
                          r.suspensionCount === 1
                            ? '#92400E'
                            : r.suspensionCount === 2
                            ? '#9A3412'
                            : r.suspensionCount === 3
                            ? '#C2410C'
                            : '#991B1B',
                      }}
                    >
                      {r.suspensionCount >= 4 ? '4th (Banned)' : `${r.suspensionCount} of 4`}
                    </span>
                  </td>

                  <td style={{ padding: '1rem' }}>
                    <div style={{ fontWeight: 700, color: '#111827' }}>
                      ₹{r.finalRecoveryFee?.toFixed(2) || '0.00'}
                    </div>
                    {r.penaltyPercentage > 0 && (
                      <div style={{ fontSize: '0.75rem', color: '#D97706' }}>
                        +{r.penaltyPercentage}% (₹{r.penaltyAmount?.toFixed(2)})
                      </div>
                    )}
                  </td>

                  <td style={{ padding: '1rem' }}>
                    <span
                      style={{
                        padding: '0.25rem 0.625rem',
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        backgroundColor:
                          r.paymentStatus === 'PAID'
                            ? '#ECFDF5'
                            : r.paymentStatus === 'WAIVED'
                            ? '#EFF6FF'
                            : '#FEF2F2',
                        color:
                          r.paymentStatus === 'PAID'
                            ? '#059669'
                            : r.paymentStatus === 'WAIVED'
                            ? '#2563EB'
                            : '#DC2626',
                      }}
                    >
                      {r.paymentStatus}
                    </span>
                  </td>

                  <td style={{ padding: '1rem' }}>
                    <span
                      style={{
                        padding: '0.25rem 0.625rem',
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        backgroundColor:
                          r.reactivationStatus === 'REACTIVATED'
                            ? '#ECFDF5'
                            : r.reactivationStatus === 'PERMANENTLY_BANNED'
                            ? '#FEF2F2'
                            : '#FFFBEB',
                        color:
                          r.reactivationStatus === 'REACTIVATED'
                            ? '#059669'
                            : r.reactivationStatus === 'PERMANENTLY_BANNED'
                            ? '#DC2626'
                            : '#D97706',
                      }}
                    >
                      {r.reactivationStatus}
                    </span>
                  </td>

                  <td style={{ padding: '1rem', color: '#6B7280', fontSize: '0.8125rem' }}>
                    {r.suspendedAt ? new Date(r.suspendedAt).toLocaleDateString() : '-'}
                  </td>

                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    {!r.permanentlyBanned && r.reactivationStatus !== 'REACTIVATED' && (
                      <button
                        onClick={() => {
                          setSelectedRecord(r);
                          setAdminNotes('');
                          setIsReactivateModalOpen(true);
                        }}
                        style={{
                          backgroundColor: '#047857',
                          color: '#FFFFFF',
                          border: 'none',
                          padding: '0.375rem 0.75rem',
                          borderRadius: '6px',
                          fontSize: '0.8125rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Reactivate / Waive
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Suspend Modal */}
      {isSuspendModalOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', maxWidth: '500px', width: '100%', padding: '1.75rem', border: '1px solid #E5E7EB' }}>
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.25rem', fontWeight: 700, color: '#111827' }}>
              Suspend Account
            </h3>
            <form onSubmit={handleSuspendSubmit}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#374151', marginBottom: '0.375rem' }}>Account Type</label>
                <select value={accountType} onChange={(e) => setAccountType(e.target.value as any)} style={{ width: '100%', padding: '0.625rem', borderRadius: '8px', border: '1px solid #D1D5DB' }}>
                  <option value="CUSTOMER">Customer</option>
                  <option value="SHOP_OWNER">Shop Owner (Shop)</option>
                </select>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#374151', marginBottom: '0.375rem' }}>Account / Shop UUID</label>
                <input type="text" required placeholder="Paste user or shop ID..." value={accountId} onChange={(e) => setAccountId(e.target.value)} style={{ width: '100%', padding: '0.625rem', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#374151', marginBottom: '0.375rem' }}>Mandatory Suspension Reason</label>
                <textarea required rows={3} placeholder="Explain specific violation reason..." value={reason} onChange={(e) => setReason(e.target.value)} style={{ width: '100%', padding: '0.625rem', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#374151', marginBottom: '0.375rem' }}>Internal Admin Notes</label>
                <input type="text" placeholder="Optional internal reference notes..." value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} style={{ width: '100%', padding: '0.625rem', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
              </div>

              {actionError && <div style={{ color: '#DC2626', fontSize: '0.875rem', marginBottom: '1rem' }}>{actionError}</div>}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button type="button" onClick={() => setIsSuspendModalOpen(false)} style={{ padding: '0.625rem 1.25rem', borderRadius: '8px', border: '1px solid #D1D5DB', background: '#FFF' }}>Cancel</button>
                <button type="submit" disabled={actionLoading} style={{ padding: '0.625rem 1.25rem', borderRadius: '8px', border: 'none', background: '#D97706', color: '#FFF', fontWeight: 600 }}>{actionLoading ? 'Suspending...' : 'Confirm Suspension'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Permanent Ban Modal */}
      {isBanModalOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', maxWidth: '500px', width: '100%', padding: '1.75rem', border: '1px solid #E5E7EB' }}>
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.25rem', fontWeight: 700, color: '#DC2626' }}>
              Permanent Account Ban
            </h3>
            <p style={{ color: '#6B7280', fontSize: '0.875rem', marginBottom: '1rem' }}>
              A permanent ban immediately deactivates the account. Recovery fees and reactivation are permanently disabled.
            </p>
            <form onSubmit={handleBanSubmit}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#374151', marginBottom: '0.375rem' }}>Account Type</label>
                <select value={accountType} onChange={(e) => setAccountType(e.target.value as any)} style={{ width: '100%', padding: '0.625rem', borderRadius: '8px', border: '1px solid #D1D5DB' }}>
                  <option value="CUSTOMER">Customer</option>
                  <option value="SHOP_OWNER">Shop Owner (Shop)</option>
                </select>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#374151', marginBottom: '0.375rem' }}>Account / Shop UUID</label>
                <input type="text" required placeholder="Paste user or shop ID..." value={accountId} onChange={(e) => setAccountId(e.target.value)} style={{ width: '100%', padding: '0.625rem', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#374151', marginBottom: '0.375rem' }}>Mandatory Ban Reason</label>
                <textarea required rows={3} placeholder="Explain reason for permanent ban..." value={reason} onChange={(e) => setReason(e.target.value)} style={{ width: '100%', padding: '0.625rem', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
              </div>

              {actionError && <div style={{ color: '#DC2626', fontSize: '0.875rem', marginBottom: '1rem' }}>{actionError}</div>}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button type="button" onClick={() => setIsBanModalOpen(false)} style={{ padding: '0.625rem 1.25rem', borderRadius: '8px', border: '1px solid #D1D5DB', background: '#FFF' }}>Cancel</button>
                <button type="submit" disabled={actionLoading} style={{ padding: '0.625rem 1.25rem', borderRadius: '8px', border: 'none', background: '#DC2626', color: '#FFF', fontWeight: 600 }}>{actionLoading ? 'Banning...' : 'Confirm Permanent Ban'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reactivate / Waive Modal */}
      {isReactivateModalOpen && selectedRecord && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', maxWidth: '500px', width: '100%', padding: '1.75rem', border: '1px solid #E5E7EB' }}>
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.25rem', fontWeight: 700, color: '#047857' }}>
              Reactivate Account / Waive Fee
            </h3>
            <p style={{ color: '#4B5563', fontSize: '0.875rem', marginBottom: '1rem' }}>
              Reactivating this account restores its active status. Note: The historical suspension count is preserved for progressive penalty tracking.
            </p>
            <form onSubmit={handleReactivateSubmit}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#374151', marginBottom: '0.375rem' }}>Mandatory Justification Notes</label>
                <textarea required rows={3} placeholder="Provide administrative justification for fee waiver or reactivation..." value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} style={{ width: '100%', padding: '0.625rem', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
              </div>

              {actionError && <div style={{ color: '#DC2626', fontSize: '0.875rem', marginBottom: '1rem' }}>{actionError}</div>}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button type="button" onClick={() => setIsReactivateModalOpen(false)} style={{ padding: '0.625rem 1.25rem', borderRadius: '8px', border: '1px solid #D1D5DB', background: '#FFF' }}>Cancel</button>
                <button type="submit" disabled={actionLoading} style={{ padding: '0.625rem 1.25rem', borderRadius: '8px', border: 'none', background: '#047857', color: '#FFF', fontWeight: 600 }}>{actionLoading ? 'Reactivating...' : 'Confirm Reactivation'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
