import React, { useState, useEffect } from 'react';
import { PlusCircle, Users } from 'lucide-react';
import { termsApi } from '../../api/termsApi';
import type { TermsAndConditions, TermsAcceptance } from '../../types/terms.types';

export const AdminTermsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'CUSTOMER' | 'SHOP_OWNER'>('CUSTOMER');
  const [termsList, setTermsList] = useState<TermsAndConditions[]>([]);
  const [loading, setLoading] = useState(true);

  // Publish Modal
  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [contentHtml, setContentHtml] = useState('');
  const [summaryOfChanges, setSummaryOfChanges] = useState('');
  const [requiresReacceptance, setRequiresReacceptance] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);

  // Acceptance Logs Drawer
  const [viewingAcceptancesFor, setViewingAcceptancesFor] = useState<TermsAndConditions | null>(null);
  const [acceptances, setAcceptances] = useState<TermsAcceptance[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  const fetchTerms = async () => {
    setLoading(true);
    try {
      const data = await termsApi.getTermsHistory(activeTab);
      setTermsList(data?.content || []);
    } catch (err) {
      console.error('Failed to load terms history', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchTerms();
  }, [activeTab]);

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !contentHtml.trim()) return;

    setSubmitting(true);
    setPublishError(null);
    try {
      await termsApi.publishTerms({
        targetRole: activeTab,
        title: title.trim(),
        contentHtml: contentHtml.trim(),
        summaryOfChanges: summaryOfChanges.trim() || undefined,
        requiresReacceptance,
      });
      setIsPublishOpen(false);
      resetPublishForm();
      await fetchTerms();
    } catch (err: any) {
      setPublishError(err?.response?.data?.message || 'Failed to publish terms.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenAcceptanceLogs = async (terms: TermsAndConditions) => {
    setViewingAcceptancesFor(terms);
    setLogsLoading(true);
    try {
      const res = await termsApi.getAcceptances(terms.id);
      setAcceptances(res?.content || []);
    } catch (err) {
      console.error('Failed to load acceptances', err);
    } finally {
      setLogsLoading(false);
    }
  };

  const resetPublishForm = () => {
    setTitle('');
    setContentHtml('');
    setSummaryOfChanges('');
    setRequiresReacceptance(true);
    setPublishError(null);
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
            Terms & Conditions Management
          </h1>
          <p style={{ color: '#6B7280', fontSize: '0.9375rem', marginTop: '0.25rem' }}>
            Maintain legal contracts, version history, mandatory acceptance gates, and user audit trails.
          </p>
        </div>

        <button
          onClick={() => {
            resetPublishForm();
            setTitle(activeTab === 'CUSTOMER' ? 'Customer Agreement & Fair Usage' : 'Shop Merchant Partner Agreement');
            setIsPublishOpen(true);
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
          Publish New Version
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid #E5E7EB', marginBottom: '1.5rem', gap: '1rem' }}>
        <button
          onClick={() => setActiveTab('CUSTOMER')}
          style={{
            padding: '0.75rem 1.25rem',
            background: 'transparent',
            border: 'none',
            borderBottom: activeTab === 'CUSTOMER' ? '3px solid #047857' : '3px solid transparent',
            color: activeTab === 'CUSTOMER' ? '#047857' : '#6B7280',
            fontWeight: 600,
            fontSize: '0.9375rem',
            cursor: 'pointer',
          }}
        >
          Customer Terms
        </button>
        <button
          onClick={() => setActiveTab('SHOP_OWNER')}
          style={{
            padding: '0.75rem 1.25rem',
            background: 'transparent',
            border: 'none',
            borderBottom: activeTab === 'SHOP_OWNER' ? '3px solid #047857' : '3px solid transparent',
            color: activeTab === 'SHOP_OWNER' ? '#047857' : '#6B7280',
            fontWeight: 600,
            fontSize: '0.9375rem',
            cursor: 'pointer',
          }}
        >
          Shop Owner Terms
        </button>
      </div>

      {/* Versions List */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid #E5E7EB',
          overflow: 'hidden',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
          <thead>
            <tr style={{ backgroundColor: '#F9FAFB', borderBottom: '1px solid #E5E7EB', color: '#4B5563' }}>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Version</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Title</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Status</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Acceptances</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Published Date</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600 }}>Summary of Changes</th>
              <th style={{ padding: '0.875rem 1rem', fontWeight: 600, textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} style={{ padding: '3rem', textAlign: 'center', color: '#6B7280' }}>
                  Loading terms versions...
                </td>
              </tr>
            ) : termsList.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: '3rem', textAlign: 'center', color: '#9CA3AF' }}>
                  No published terms found for this role.
                </td>
              </tr>
            ) : (
              termsList.map((t) => (
                <tr key={t.id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                  <td style={{ padding: '1rem' }}>
                    <span
                      style={{
                        padding: '0.25rem 0.625rem',
                        borderRadius: '9999px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        backgroundColor: t.status === 'ACTIVE' ? '#ECFDF5' : '#F3F4F6',
                        color: t.status === 'ACTIVE' ? '#047857' : '#6B7280',
                      }}
                    >
                      v{t.versionNumber}
                    </span>
                  </td>

                  <td style={{ padding: '1rem', fontWeight: 600, color: '#111827' }}>
                    {t.title}
                  </td>

                  <td style={{ padding: '1rem' }}>
                    <span
                      style={{
                        padding: '0.25rem 0.5rem',
                        borderRadius: '4px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        backgroundColor: t.status === 'ACTIVE' ? '#ECFDF5' : '#F3F4F6',
                        color: t.status === 'ACTIVE' ? '#059669' : '#6B7280',
                      }}
                    >
                      {t.status}
                    </span>
                  </td>

                  <td style={{ padding: '1rem', fontWeight: 600, color: '#2563EB' }}>
                    {t.totalAcceptances} users
                  </td>

                  <td style={{ padding: '1rem', color: '#6B7280', fontSize: '0.8125rem' }}>
                    {t.publishedAt ? new Date(t.publishedAt).toLocaleDateString() : 'Draft'}
                  </td>

                  <td style={{ padding: '1rem', color: '#4B5563', maxWidth: '280px', wordBreak: 'break-word' }}>
                    {t.summaryOfChanges || '-'}
                  </td>

                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    <button
                      onClick={() => handleOpenAcceptanceLogs(t)}
                      style={{
                        backgroundColor: '#EFF6FF',
                        color: '#2563EB',
                        border: '1px solid #BFDBFE',
                        padding: '0.375rem 0.75rem',
                        borderRadius: '6px',
                        fontSize: '0.8125rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.375rem',
                      }}
                    >
                      <Users size={14} />
                      Audit Logs
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Publish Modal */}
      {isPublishOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', maxWidth: '640px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '1.75rem', border: '1px solid #E5E7EB' }}>
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.25rem', fontWeight: 700, color: '#111827' }}>
              Publish New {activeTab === 'CUSTOMER' ? 'Customer' : 'Shop Owner'} Terms
            </h3>
            <form onSubmit={handlePublishSubmit}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#374151', marginBottom: '0.375rem' }}>Agreement Title</label>
                <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} style={{ width: '100%', padding: '0.625rem', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#374151', marginBottom: '0.375rem' }}>Summary of Changes (Release Notes)</label>
                <input type="text" placeholder="e.g. Added revised pickup window penalty terms..." value={summaryOfChanges} onChange={(e) => setSummaryOfChanges(e.target.value)} style={{ width: '100%', padding: '0.625rem', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#374151', marginBottom: '0.375rem' }}>Agreement Content (HTML / Text)</label>
                <textarea required rows={8} placeholder="<p>Enter legal clauses, terms, fee conditions...</p>" value={contentHtml} onChange={(e) => setContentHtml(e.target.value)} style={{ width: '100%', padding: '0.625rem', borderRadius: '8px', border: '1px solid #D1D5DB', fontFamily: 'monospace', fontSize: '0.8125rem' }} />
              </div>

              <div style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input type="checkbox" id="reacceptance" checked={requiresReacceptance} onChange={(e) => setRequiresReacceptance(e.target.checked)} />
                <label htmlFor="reacceptance" style={{ fontSize: '0.875rem', color: '#374151', cursor: 'pointer' }}>
                  Require mandatory re-acceptance from existing users on next login
                </label>
              </div>

              {publishError && <div style={{ color: '#DC2626', fontSize: '0.875rem', marginBottom: '1rem' }}>{publishError}</div>}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button type="button" onClick={() => setIsPublishOpen(false)} style={{ padding: '0.625rem 1.25rem', borderRadius: '8px', border: '1px solid #D1D5DB', background: '#FFF' }}>Cancel</button>
                <button type="submit" disabled={submitting} style={{ padding: '0.625rem 1.25rem', borderRadius: '8px', border: 'none', background: '#047857', color: '#FFF', fontWeight: 600 }}>{submitting ? 'Publishing...' : 'Publish & Activate'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Acceptance Logs Modal */}
      {viewingAcceptancesFor && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', maxWidth: '720px', width: '100%', maxHeight: '85vh', overflowY: 'auto', padding: '1.75rem', border: '1px solid #E5E7EB' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: '#111827' }}>
                  Acceptance Audit Log: {viewingAcceptancesFor.title} (v{viewingAcceptancesFor.versionNumber})
                </h3>
                <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.8125rem', color: '#6B7280' }}>
                  Total {viewingAcceptancesFor.totalAcceptances} users have accepted this agreement.
                </p>
              </div>
              <button onClick={() => setViewingAcceptancesFor(null)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#6B7280', fontSize: '1.25rem' }}>✕</button>
            </div>

            {logsLoading ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: '#6B7280' }}>Loading logs...</div>
            ) : acceptances.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: '#9CA3AF' }}>No user acceptance records found yet.</div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.8125rem' }}>
                <thead>
                  <tr style={{ backgroundColor: '#F9FAFB', borderBottom: '1px solid #E5E7EB' }}>
                    <th style={{ padding: '0.75rem' }}>User Full Name</th>
                    <th style={{ padding: '0.75rem' }}>Email</th>
                    <th style={{ padding: '0.75rem' }}>Accepted At</th>
                    <th style={{ padding: '0.75rem' }}>IP Address</th>
                  </tr>
                </thead>
                <tbody>
                  {acceptances.map((a) => (
                    <tr key={a.id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                      <td style={{ padding: '0.75rem', fontWeight: 600 }}>{a.userFullName}</td>
                      <td style={{ padding: '0.75rem', color: '#4B5563' }}>{a.userEmail}</td>
                      <td style={{ padding: '0.75rem', color: '#6B7280' }}>{new Date(a.acceptedAt).toLocaleString()}</td>
                      <td style={{ padding: '0.75rem', fontFamily: 'monospace' }}>{a.ipAddress || 'Internal'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
