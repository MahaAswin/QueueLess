import React, { useState, useEffect } from 'react';
import { Search, Filter, RefreshCw } from 'lucide-react';
import { auditLogApi } from '../../api/auditLogApi';
import type { AdminAuditLog, AuditAction } from '../../types/auditLog.types';

export const AdminAuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionFilter, setActionFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const data = await auditLogApi.getLogs({
        actionType: actionFilter === 'ALL' ? undefined : actionFilter,
        search: searchTerm.trim() || undefined,
        size: 50,
      });
      setLogs(data?.content || []);
    } catch (err) {
      console.error('Failed to load audit logs', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchLogs();
  }, [actionFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchLogs();
  };

  const getActionBadgeColor = (action: AuditAction) => {
    switch (action) {
      case 'PERMANENT_BAN':
        return { bg: '#FEF2F2', text: '#DC2626' };
      case 'SUSPEND_ACCOUNT':
        return { bg: '#FFFBEB', text: '#D97706' };
      case 'REACTIVATE_ACCOUNT':
      case 'MANUAL_PAYMENT_WAIVER':
        return { bg: '#ECFDF5', text: '#059669' };
      case 'POLICY_SCHEDULED':
      case 'POLICY_UPDATED':
      case 'POLICY_CANCELLED':
        return { bg: '#EFF6FF', text: '#2563EB' };
      case 'TERMS_PUBLISHED':
      case 'TERMS_UPDATED':
        return { bg: '#FDF4FF', text: '#9333EA' };
      default:
        return { bg: '#F3F4F6', text: '#4B5563' };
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
            Platform Governance Audit Logs
          </h1>
          <p style={{ color: '#6B7280', fontSize: '0.9375rem', marginTop: '0.25rem' }}>
            Immutable administrative event records for suspensions, fee changes, terms releases, and waivers.
          </p>
        </div>

        <button
          onClick={fetchLogs}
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
          Refresh Logs
        </button>
      </div>

      {/* Filter and Search Bar */}
      <form
        onSubmit={handleSearchSubmit}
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, maxWidth: '440px' }}>
          <Search size={18} color="#9CA3AF" />
          <input
            type="text"
            placeholder="Search by Admin Email, Entity ID, or Reason..."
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
          <Filter size={18} color="#6B7280" />
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            style={{
              padding: '0.375rem 0.75rem',
              borderRadius: '6px',
              border: '1px solid #D1D5DB',
              fontSize: '0.8125rem',
            }}
          >
            <option value="ALL">All Actions</option>
            <option value="SUSPEND_ACCOUNT">Suspensions</option>
            <option value="PERMANENT_BAN">Permanent Bans</option>
            <option value="REACTIVATE_ACCOUNT">Reactivations</option>
            <option value="POLICY_SCHEDULED">Policy Scheduled</option>
            <option value="POLICY_UPDATED">Policy Updated</option>
            <option value="POLICY_CANCELLED">Policy Cancelled</option>
            <option value="TERMS_PUBLISHED">Terms Published</option>
            <option value="MANUAL_PAYMENT_WAIVER">Payment Waivers</option>
          </select>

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
            Filter
          </button>
        </div>
      </form>

      {/* Logs Table */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid #E5E7EB',
          overflowX: 'auto',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
          <thead>
            <tr style={{ backgroundColor: '#F9FAFB', borderBottom: '1px solid #E5E7EB', color: '#4B5563' }}>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Action</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Entity</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Admin</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Reason / Details</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Value Change</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Timestamp</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} style={{ padding: '3rem', textAlign: 'center', color: '#6B7280' }}>
                  Loading audit logs...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: '3rem', textAlign: 'center', color: '#9CA3AF' }}>
                  No audit log entries found.
                </td>
              </tr>
            ) : (
              logs.map((log) => {
                const colors = getActionBadgeColor(log.actionType);
                return (
                  <tr key={log.id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                    <td style={{ padding: '1rem' }}>
                      <span
                        style={{
                          padding: '0.25rem 0.5rem',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          backgroundColor: colors.bg,
                          color: colors.text,
                        }}
                      >
                        {log.actionType.replace(/_/g, ' ')}
                      </span>
                    </td>

                    <td style={{ padding: '1rem' }}>
                      <div style={{ fontWeight: 600, color: '#111827' }}>
                        {log.entityType}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#6B7280', fontFamily: 'monospace' }}>
                        {log.entityId?.substring(0, 16)}...
                      </div>
                    </td>

                    <td style={{ padding: '1rem', color: '#374151' }}>
                      {log.adminEmail || 'System'}
                    </td>

                    <td style={{ padding: '1rem', color: '#4B5563', maxWidth: '300px', wordBreak: 'break-word' }}>
                      {log.reason}
                    </td>

                    <td style={{ padding: '1rem', fontSize: '0.8125rem' }}>
                      {log.previousValue && (
                        <div style={{ color: '#9CA3AF', textDecoration: 'line-through' }}>
                          {log.previousValue}
                        </div>
                      )}
                      {log.newValue && (
                        <div style={{ color: '#059669', fontWeight: 600 }}>
                          {log.newValue}
                        </div>
                      )}
                      {!log.previousValue && !log.newValue && <span style={{ color: '#9CA3AF' }}>-</span>}
                    </td>

                    <td style={{ padding: '1rem', color: '#6B7280', fontSize: '0.8125rem' }}>
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
