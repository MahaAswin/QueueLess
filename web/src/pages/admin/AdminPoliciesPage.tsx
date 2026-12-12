import React, { useState, useEffect } from 'react';
import { PlusCircle, RefreshCw } from 'lucide-react';
import { policyApi } from '../../api/policyApi';
import type {
  PolicyConfiguration,
  CurrentPolicies,
  PolicyType,
} from '../../types/policy.types';

export const AdminPoliciesPage: React.FC = () => {
  const [current, setCurrent] = useState<CurrentPolicies | null>(null);
  const [policies, setPolicies] = useState<PolicyConfiguration[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [policyType, setPolicyType] = useState<PolicyType>('CUSTOMER_BROKERAGE');
  const [newValue, setNewValue] = useState<number>(0.5);
  const [effectiveDate, setEffectiveDate] = useState<string>('');
  const [effectiveTime, setEffectiveTime] = useState<string>('00:00');
  const [mandatoryReason, setMandatoryReason] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Cancellation
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const [curData, polData] = await Promise.all([
        policyApi.getCurrentPolicies(),
        policyApi.getPolicies({ size: 50 }),
      ]);
      setCurrent(curData);
      setPolicies(polData?.content || []);
    } catch (err) {
      console.error('Failed to load policies', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
  }, []);

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mandatoryReason.trim() || !effectiveDate) return;

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const isoDateTime = new Date(`${effectiveDate}T${effectiveTime || '00:00'}:00`).toISOString();
      await policyApi.schedulePolicy({
        policyType,
        newValue: Number(newValue),
        effectiveAt: isoDateTime,
        mandatoryReason: mandatoryReason.trim(),
      });
      setIsScheduleOpen(false);
      setMandatoryReason('');
      await fetchData();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Failed to schedule policy update.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelPolicy = async (id: string) => {
    if (!cancelReason.trim()) return;
    try {
      await policyApi.cancelPolicy(id, { reason: cancelReason.trim() });
      setCancellingId(null);
      setCancelReason('');
      await fetchData();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to cancel policy.');
    }
  };

  return (
    <div style={{ padding: '2rem', maxWidth: '1400px', margin: '0 auto' }}>
      {/* Header */}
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
            Policy Configuration Engine
          </h1>
          <p style={{ color: '#6B7280', fontSize: '0.9375rem', marginTop: '0.25rem' }}>
            Schedule and automate brokerage commission rates, penalty recovery fees, and platform policies.
          </p>
        </div>

        <button
          onClick={() => {
            setErrorMsg(null);
            setIsScheduleOpen(true);
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            backgroundColor: '#047857',
            color: '#FFFFFF',
            border: 'none',
            padding: '0.625rem 1.25rem',
            borderRadius: '8px',
            fontWeight: 600,
            fontSize: '0.875rem',
            cursor: 'pointer',
          }}
        >
          <PlusCircle size={18} />
          Schedule Policy Update
        </button>
      </div>

      {/* Current Active Policies */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '1.25rem',
          marginBottom: '2rem',
        }}
      >
        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #E5E7EB', padding: '1.5rem' }}>
          <div style={{ color: '#6B7280', fontSize: '0.8125rem', fontWeight: 600, textTransform: 'uppercase' }}>
            Customer Brokerage
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 700, color: '#2563EB', marginTop: '0.25rem' }}>
            {current?.customerBrokerageRate !== undefined ? `${current.customerBrokerageRate}%` : '0.50%'}
          </div>
          <div style={{ color: '#059669', fontSize: '0.8125rem', marginTop: '0.25rem' }}>
            Applied to order item subtotal
          </div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #E5E7EB', padding: '1.5rem' }}>
          <div style={{ color: '#6B7280', fontSize: '0.8125rem', fontWeight: 600, textTransform: 'uppercase' }}>
            Shop Owner Brokerage
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 700, color: '#A855F7', marginTop: '0.25rem' }}>
            {current?.shopBrokerageRate !== undefined ? `${current.shopBrokerageRate}%` : '1.00%'}
          </div>
          <div style={{ color: '#059669', fontSize: '0.8125rem', marginTop: '0.25rem' }}>
            Deducted from shop order earnings
          </div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #E5E7EB', padding: '1.5rem' }}>
          <div style={{ color: '#6B7280', fontSize: '0.8125rem', fontWeight: 600, textTransform: 'uppercase' }}>
            Customer Base Suspension Fee
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 700, color: '#D97706', marginTop: '0.25rem' }}>
            ₹{current?.customerBaseSuspensionFee !== undefined ? current.customerBaseSuspensionFee.toFixed(2) : '500.00'}
          </div>
          <div style={{ color: '#6B7280', fontSize: '0.8125rem', marginTop: '0.25rem' }}>
            1st Offense baseline recovery fee
          </div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #E5E7EB', padding: '1.5rem' }}>
          <div style={{ color: '#6B7280', fontSize: '0.8125rem', fontWeight: 600, textTransform: 'uppercase' }}>
            Shop Base Suspension Fee
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 700, color: '#EA580C', marginTop: '0.25rem' }}>
            ₹{current?.shopBaseSuspensionFee !== undefined ? current.shopBaseSuspensionFee.toFixed(2) : '1,000.00'}
          </div>
          <div style={{ color: '#6B7280', fontSize: '0.8125rem', marginTop: '0.25rem' }}>
            1st Offense baseline recovery fee
          </div>
        </div>
      </div>

      {/* Policy Audit and Schedule Timeline */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid #E5E7EB',
          overflow: 'hidden',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
        }}
      >
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #E5E7EB', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 600, color: '#111827' }}>
            Policy Change History & Upcoming Schedules
          </h3>
          <button onClick={fetchData} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#6B7280' }}>
            <RefreshCw size={18} />
          </button>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
          <thead>
            <tr style={{ backgroundColor: '#F9FAFB', borderBottom: '1px solid #E5E7EB', color: '#4B5563' }}>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Policy Type</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Version</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Status</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Previous Value</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>New Value</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Effective (Asia/Kolkata)</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Reason / Justification</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600, textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} style={{ padding: '3rem', textAlign: 'center', color: '#6B7280' }}>
                  Loading policy timeline...
                </td>
              </tr>
            ) : policies.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ padding: '3rem', textAlign: 'center', color: '#9CA3AF' }}>
                  No policy schedules found. Standard system defaults are active.
                </td>
              </tr>
            ) : (
              policies.map((p) => (
                <tr key={p.id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                  <td style={{ padding: '1rem', fontWeight: 600, color: '#111827' }}>
                    {p.policyType.replace(/_/g, ' ')}
                  </td>

                  <td style={{ padding: '1rem' }}>
                    <span style={{ fontWeight: 700, color: '#6B7280' }}>v{p.versionNumber}</span>
                  </td>

                  <td style={{ padding: '1rem' }}>
                    <span
                      style={{
                        padding: '0.25rem 0.5rem',
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        backgroundColor:
                          p.status === 'ACTIVE'
                            ? '#ECFDF5'
                            : p.status === 'SCHEDULED'
                            ? '#FFFBEB'
                            : '#FEF2F2',
                        color:
                          p.status === 'ACTIVE'
                            ? '#059669'
                            : p.status === 'SCHEDULED'
                            ? '#D97706'
                            : '#DC2626',
                      }}
                    >
                      {p.status}
                    </span>
                  </td>

                  <td style={{ padding: '1rem', color: '#6B7280' }}>
                    {p.previousValue !== null && p.previousValue !== undefined ? p.previousValue : 'Default'}
                  </td>

                  <td style={{ padding: '1rem', fontWeight: 700, color: '#047857' }}>
                    {p.newValue}
                  </td>

                  <td style={{ padding: '1rem', color: '#374151', fontSize: '0.8125rem' }}>
                    {new Date(p.effectiveAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
                  </td>

                  <td style={{ padding: '1rem', color: '#4B5563', maxWidth: '240px', wordBreak: 'break-word' }}>
                    {p.mandatoryReason}
                  </td>

                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    {p.status === 'SCHEDULED' && (
                      <button
                        onClick={() => setCancellingId(p.id)}
                        style={{
                          backgroundColor: '#FEF2F2',
                          color: '#DC2626',
                          border: '1px solid #FCA5A5',
                          padding: '0.375rem 0.75rem',
                          borderRadius: '6px',
                          fontSize: '0.8125rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Schedule Modal */}
      {isScheduleOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', maxWidth: '520px', width: '100%', padding: '1.75rem', border: '1px solid #E5E7EB' }}>
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.25rem', fontWeight: 700, color: '#111827' }}>
              Schedule Platform Policy Update
            </h3>
            <form onSubmit={handleScheduleSubmit}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#374151', marginBottom: '0.375rem' }}>Policy Category</label>
                <select value={policyType} onChange={(e) => setPolicyType(e.target.value as any)} style={{ width: '100%', padding: '0.625rem', borderRadius: '8px', border: '1px solid #D1D5DB' }}>
                  <option value="CUSTOMER_BROKERAGE">Customer Brokerage (%)</option>
                  <option value="SHOP_BROKERAGE">Shop Owner Brokerage (%)</option>
                  <option value="CUSTOMER_SUSPENSION_FEE">Customer Base Suspension Fee (₹)</option>
                  <option value="SHOP_SUSPENSION_FEE">Shop Owner Base Suspension Fee (₹)</option>
                </select>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#374151', marginBottom: '0.375rem' }}>New Policy Value</label>
                <input type="number" step="0.01" min="0" required value={newValue} onChange={(e) => setNewValue(parseFloat(e.target.value))} style={{ width: '100%', padding: '0.625rem', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#374151', marginBottom: '0.375rem' }}>Effective Date</label>
                  <input type="date" required value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} style={{ width: '100%', padding: '0.625rem', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#374151', marginBottom: '0.375rem' }}>Effective Time (IST)</label>
                  <input type="time" value={effectiveTime} onChange={(e) => setEffectiveTime(e.target.value)} style={{ width: '100%', padding: '0.625rem', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
                </div>
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#374151', marginBottom: '0.375rem' }}>Mandatory Justification Reason</label>
                <textarea required rows={3} placeholder="Explain why this fee or rate is being revised..." value={mandatoryReason} onChange={(e) => setMandatoryReason(e.target.value)} style={{ width: '100%', padding: '0.625rem', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
              </div>

              {errorMsg && <div style={{ color: '#DC2626', fontSize: '0.875rem', marginBottom: '1rem' }}>{errorMsg}</div>}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button type="button" onClick={() => setIsScheduleOpen(false)} style={{ padding: '0.625rem 1.25rem', borderRadius: '8px', border: '1px solid #D1D5DB', background: '#FFF' }}>Cancel</button>
                <button type="submit" disabled={submitting} style={{ padding: '0.625rem 1.25rem', borderRadius: '8px', border: 'none', background: '#047857', color: '#FFF', fontWeight: 600 }}>{submitting ? 'Scheduling...' : 'Save & Schedule'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Modal */}
      {cancellingId && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', maxWidth: '440px', width: '100%', padding: '1.75rem', border: '1px solid #E5E7EB' }}>
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.25rem', fontWeight: 700, color: '#DC2626' }}>
              Cancel Scheduled Policy
            </h3>
            <p style={{ color: '#6B7280', fontSize: '0.875rem', marginBottom: '1rem' }}>
              Please provide a cancellation reason before removing this scheduled policy update.
            </p>
            <textarea
              required
              rows={3}
              placeholder="Reason for cancellation..."
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              style={{ width: '100%', padding: '0.625rem', borderRadius: '8px', border: '1px solid #D1D5DB', marginBottom: '1rem' }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button type="button" onClick={() => setCancellingId(null)} style={{ padding: '0.625rem 1.25rem', borderRadius: '8px', border: '1px solid #D1D5DB', background: '#FFF' }}>Back</button>
              <button onClick={() => handleCancelPolicy(cancellingId)} style={{ padding: '0.625rem 1.25rem', borderRadius: '8px', border: 'none', background: '#DC2626', color: '#FFF', fontWeight: 600 }}>Confirm Cancellation</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
