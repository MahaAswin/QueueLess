import React, { useState, useEffect } from 'react';
import {
  IndianRupee,
  TrendingUp,
  Receipt,
  Filter,
  RefreshCw,
  ShoppingBag,
  Percent,
  Calendar,
} from 'lucide-react';
import { revenueApi } from '../../api/revenueApi';
import type { RevenueSummary, RevenueAnalytics, FinancialTransaction } from '../../types/revenue.types';

export const AdminRevenuePage: React.FC = () => {
  const [summary, setSummary] = useState<RevenueSummary | null>(null);
  const [analytics, setAnalytics] = useState<RevenueAnalytics | null>(null);
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      await revenueApi.syncLedger().catch(() => {});
      const isoStart = startDate ? new Date(`${startDate}T00:00:00`).toISOString() : undefined;
      const isoEnd = endDate ? new Date(`${endDate}T23:59:59.999`).toISOString() : undefined;

      const [sumData, analData, txnsData] = await Promise.all([
        revenueApi.getSummary(isoStart, isoEnd),
        revenueApi.getAnalytics(isoStart, isoEnd),
        revenueApi.getTransactions({
          type: typeFilter === 'ALL' ? undefined : typeFilter,
          startDate: isoStart,
          endDate: isoEnd,
          size: 50,
        }),
      ]);
      setSummary(sumData);
      setAnalytics(analData);
      setTransactions(txnsData?.content || []);
    } catch (err) {
      console.error('Failed to load revenue data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
  }, [typeFilter]);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchData();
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
            Revenue & Brokerage Management
          </h1>
          <p style={{ color: '#6B7280', fontSize: '0.9375rem', marginTop: '0.25rem' }}>
            Platform financial performance, dual-tier brokerage commissions, and recovery fee collections.
          </p>
        </div>

        <button
          onClick={fetchData}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            backgroundColor: '#FFFFFF',
            border: '1px solid #D1D5DB',
            borderRadius: '8px',
            padding: '0.5rem 1rem',
            fontWeight: 500,
            fontSize: '0.875rem',
            cursor: 'pointer',
            color: '#374151',
          }}
        >
          <RefreshCw size={16} />
          Refresh Ledger
        </button>
      </div>

      {/* Primary Financial Metric Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '1.25rem',
          marginBottom: '2rem',
        }}
      >
        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #E5E7EB', padding: '1.5rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#6B7280', textTransform: 'uppercase' }}>Total Revenue</span>
            <div style={{ width: 36, height: 36, borderRadius: '8px', backgroundColor: '#ECFDF5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <TrendingUp size={20} />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: '#111827' }}>
            ₹{summary?.totalRevenue?.toFixed(2) || '0.00'}
          </div>
          <div style={{ fontSize: '0.8125rem', color: '#059669', marginTop: '0.25rem' }}>
            Gross Platform Inflows
          </div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #E5E7EB', padding: '1.5rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#6B7280', textTransform: 'uppercase' }}>Customer Brokerage</span>
            <div style={{ width: 36, height: 36, borderRadius: '8px', backgroundColor: '#EFF6FF', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Percent size={20} />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: '#2563EB' }}>
            ₹{summary?.customerBrokerageRevenue?.toFixed(2) || '0.00'}
          </div>
          <div style={{ fontSize: '0.8125rem', color: '#6B7280', marginTop: '0.25rem' }}>
            Standard 0.50% fee on orders
          </div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #E5E7EB', padding: '1.5rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#6B7280', textTransform: 'uppercase' }}>Shop Brokerage</span>
            <div style={{ width: 36, height: 36, borderRadius: '8px', backgroundColor: '#FDF4FF', color: '#A855F7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ShoppingBag size={20} />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: '#A855F7' }}>
            ₹{summary?.shopBrokerageRevenue?.toFixed(2) || '0.00'}
          </div>
          <div style={{ fontSize: '0.8125rem', color: '#6B7280', marginTop: '0.25rem' }}>
            Standard 1.00% commission
          </div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #E5E7EB', padding: '1.5rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#6B7280', textTransform: 'uppercase' }}>Penalty Recoveries</span>
            <div style={{ width: 36, height: 36, borderRadius: '8px', backgroundColor: '#FFFBEB', color: '#D97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <IndianRupee size={20} />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: '#D97706' }}>
            ₹{summary?.totalRecoveryFeeCollections?.toFixed(2) || '0.00'}
          </div>
          <div style={{ fontSize: '0.8125rem', color: '#6B7280', marginTop: '0.25rem' }}>
            Suspension reactivation fees
          </div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #E5E7EB', padding: '1.5rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#6B7280', textTransform: 'uppercase' }}>Net Revenue</span>
            <div style={{ width: 36, height: 36, borderRadius: '8px', backgroundColor: '#ECFDF5', color: '#047857', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Receipt size={20} />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: '#047857' }}>
            ₹{summary?.netRevenue?.toFixed(2) || '0.00'}
          </div>
          <div style={{ fontSize: '0.8125rem', color: '#6B7280', marginTop: '0.25rem' }}>
            After refunds and deductions
          </div>
        </div>
      </div>

      {/* Revenue Split Breakdown */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid #E5E7EB',
          padding: '1.5rem',
          marginBottom: '2rem',
        }}
      >
        <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.125rem', fontWeight: 600, color: '#111827' }}>
          Revenue Composition
        </h3>
        <div style={{ display: 'flex', height: '14px', borderRadius: '9999px', overflow: 'hidden', backgroundColor: '#F3F4F6', marginBottom: '1rem' }}>
          <div style={{ width: `${analytics?.customerBrokerageSharePercentage || 0}%`, backgroundColor: '#2563EB' }} title="Customer Brokerage" />
          <div style={{ width: `${analytics?.shopBrokerageSharePercentage || 0}%`, backgroundColor: '#A855F7' }} title="Shop Brokerage" />
          <div style={{ width: `${analytics?.recoveryFeeSharePercentage || 0}%`, backgroundColor: '#D97706' }} title="Recovery Fees" />
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2rem', fontSize: '0.875rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: '#2563EB' }} />
            <span style={{ color: '#4B5563' }}>Customer Brokerage:</span>
            <strong>{analytics?.customerBrokerageSharePercentage?.toFixed(1) || 0}%</strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: '#A855F7' }} />
            <span style={{ color: '#4B5563' }}>Shop Owner Brokerage:</span>
            <strong>{analytics?.shopBrokerageSharePercentage?.toFixed(1) || 0}%</strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: '#D97706' }} />
            <span style={{ color: '#4B5563' }}>Penalty Recoveries:</span>
            <strong>{analytics?.recoveryFeeSharePercentage?.toFixed(1) || 0}%</strong>
          </div>
        </div>
      </div>

      {/* Date Filter & Transaction Type Selector */}
      <form
        onSubmit={handleFilterSubmit}
        style={{
          display: 'flex',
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Calendar size={18} color="#6B7280" />
          <span style={{ fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>Date Range:</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            style={{ padding: '0.375rem 0.625rem', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.8125rem' }}
          />
          <span style={{ color: '#9CA3AF' }}>to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            style={{ padding: '0.375rem 0.625rem', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.8125rem' }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Filter size={18} color="#6B7280" />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            style={{ padding: '0.375rem 0.75rem', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.8125rem' }}
          >
            <option value="ALL">All Transaction Types</option>
            <option value="ORDER_BROKERAGE">Order Brokerage</option>
            <option value="SUSPENSION_RECOVERY">Suspension Recovery</option>
            <option value="REFUND">Refunds</option>
          </select>
        </div>

        <button
          type="submit"
          style={{
            padding: '0.375rem 1rem',
            backgroundColor: '#047857',
            color: '#FFFFFF',
            border: 'none',
            borderRadius: '6px',
            fontSize: '0.8125rem',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Apply Filter
        </button>
      </form>

      {/* Financial Ledger Table */}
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
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Type</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Order / Reference</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Gross Amount</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Customer Brokerage</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Shop Brokerage</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Recovery Fee</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Status</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} style={{ padding: '3rem', textAlign: 'center', color: '#6B7280' }}>
                  Loading financial transactions...
                </td>
              </tr>
            ) : transactions.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ padding: '3rem', textAlign: 'center', color: '#9CA3AF' }}>
                  No financial transactions recorded in this period.
                </td>
              </tr>
            ) : (
              transactions.map((t) => (
                <tr key={t.id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                  <td style={{ padding: '1rem' }}>
                    <span
                      style={{
                        padding: '0.25rem 0.5rem',
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        backgroundColor:
                          t.transactionType === 'ORDER_BROKERAGE'
                            ? '#EFF6FF'
                            : t.transactionType === 'SUSPENSION_RECOVERY'
                            ? '#FFFBEB'
                            : '#FEF2F2',
                        color:
                          t.transactionType === 'ORDER_BROKERAGE'
                            ? '#1E40AF'
                            : t.transactionType === 'SUSPENSION_RECOVERY'
                            ? '#92400E'
                            : '#991B1B',
                      }}
                    >
                      {t.transactionType}
                    </span>
                  </td>

                  <td style={{ padding: '1rem' }}>
                    <div style={{ fontWeight: 600, color: '#111827' }}>
                      {t.orderId ? `Order #${t.orderId.substring(0, 8)}` : t.paymentReference || 'Direct'}
                    </div>
                    {t.shopName && <div style={{ fontSize: '0.75rem', color: '#6B7280' }}>{t.shopName}</div>}
                  </td>

                  <td style={{ padding: '1rem', fontWeight: 600, color: '#111827' }}>
                    ₹{t.grossAmount?.toFixed(2) || '0.00'}
                  </td>

                  <td style={{ padding: '1rem', color: '#2563EB', fontWeight: 600 }}>
                    {t.customerBrokerageAmount > 0
                      ? `₹${t.customerBrokerageAmount.toFixed(2)} (${t.customerBrokerageRate}%)`
                      : '-'}
                  </td>

                  <td style={{ padding: '1rem', color: '#A855F7', fontWeight: 600 }}>
                    {t.shopBrokerageAmount > 0
                      ? `₹${t.shopBrokerageAmount.toFixed(2)} (${t.shopBrokerageRate}%)`
                      : '-'}
                  </td>

                  <td style={{ padding: '1rem', color: '#D97706', fontWeight: 600 }}>
                    {t.recoveryAmount > 0 ? `₹${t.recoveryAmount.toFixed(2)}` : '-'}
                  </td>

                  <td style={{ padding: '1rem' }}>
                    <span
                      style={{
                        padding: '0.25rem 0.5rem',
                        borderRadius: '4px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        backgroundColor: t.paymentStatus === 'PAID' ? '#ECFDF5' : '#FEF2F2',
                        color: t.paymentStatus === 'PAID' ? '#059669' : '#DC2626',
                      }}
                    >
                      {t.paymentStatus}
                    </span>
                  </td>

                  <td style={{ padding: '1rem', color: '#6B7280', fontSize: '0.8125rem' }}>
                    {new Date(t.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
