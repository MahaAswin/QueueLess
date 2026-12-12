import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  MessageSquareWarning,
  Plus,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertCircle,
  X,
} from 'lucide-react';
import { complaintService } from '../../services/complaintService';
import { orderService } from '../../services/orderService';
import type { ComplaintResponse, ComplaintType } from '../../types/complaint.types';
import { COMPLAINT_STATUS_META, COMPLAINT_TYPE_LABELS } from '../../types/complaint.types';
import type { Order } from '../../types/order.types';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { LoadingState } from '../../components/feedback/LoadingState';
import { ErrorState } from '../../components/feedback/ErrorState';
import { formatDateLong, formatOrderId, formatCurrency } from '../../utils/formatters';

const CUSTOMER_COMPLAINT_TYPES: { value: ComplaintType; label: string }[] = [
  { value: 'SHOP_DELAY', label: 'Shop Delay / Late Preparation' },
  { value: 'SHOP_WRONG_ORDER', label: 'Wrong or Missing Order Item(s)' },
  { value: 'SHOP_ORDER_REFUSAL', label: 'Shop Refused Confirmed Order' },
  { value: 'SHOP_OTHER', label: 'Other Shop / Pickup Issue' },
];

export const CustomerComplaintsPage: React.FC = () => {
  const [complaints, setComplaints] = useState<ComplaintResponse[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New complaint modal state
  const [showModal, setShowModal] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [complaintType, setComplaintType] = useState<ComplaintType>('SHOP_DELAY');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [myComplaints, myOrdersPage] = await Promise.all([
        complaintService.getMyComplaints(),
        orderService.getCustomerOrders(0, 50),
      ]);
      setComplaints(myComplaints || []);
      const ordersList = myOrdersPage?.content || [];
      setOrders(ordersList);
      if (ordersList.length > 0 && !selectedOrderId) {
        setSelectedOrderId(ordersList[0].id);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load your complaints.');
    } finally {
      setLoading(false);
    }
  }, [selectedOrderId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderId) {
      setSubmitError('Please select an order to raise a complaint.');
      return;
    }
    if (!description.trim() || description.trim().length < 10) {
      setSubmitError('Please enter at least 10 characters describing the issue.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      await complaintService.createCustomerComplaint(selectedOrderId, {
        type: complaintType,
        description: description.trim(),
      });
      setShowModal(false);
      setDescription('');
      setSubmitSuccess('Your complaint has been submitted for review.');
      await loadData();
    } catch (err: any) {
      setSubmitError(err?.response?.data?.message || 'Failed to submit complaint. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 980, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <Link
            to="/customer/profile"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: 'var(--color-primary-deep)',
              fontSize: 13.5,
              fontWeight: 700,
              textDecoration: 'none',
              marginBottom: 8,
            }}
          >
            <ArrowLeft size={15} />
            <span>Back to Profile</span>
          </Link>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--color-text-main)', margin: 0 }}>
            Complaints & Support
          </h1>
          <p style={{ color: 'var(--color-text-muted)', fontSize: 14, margin: '4px 0 0 0' }}>
            Report an issue with a shop or order and track admin resolution updates.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <Button variant="outline" size="md" onClick={loadData} icon={<RefreshCw size={15} />}>
            Refresh
          </Button>
          <Button variant="primary" size="md" onClick={() => setShowModal(true)} icon={<Plus size={16} />}>
            File a Complaint
          </Button>
        </div>
      </div>

      {submitSuccess && (
        <div
          className="card"
          style={{
            padding: '12px 16px',
            backgroundColor: '#ECFDF5',
            borderColor: '#A7F3D0',
            color: '#065F46',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            fontSize: 13.5,
            fontWeight: 600,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={17} />
            <span>{submitSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setSubmitSuccess(null)}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#065F46' }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Complaints List */}
      {loading ? (
        <LoadingState message="Loading your complaints..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : complaints.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '52px 24px' }}>
          <MessageSquareWarning size={40} color="var(--color-text-light)" style={{ marginBottom: 12 }} />
          <h3 style={{ fontSize: 17, fontWeight: 700, margin: '0 0 6px 0' }}>No complaints submitted</h3>
          <p style={{ fontSize: 13.5, color: 'var(--color-text-muted)', margin: '0 0 18px 0' }}>
            If you experienced a delay, wrong item, or pickup issue, you can file a complaint here.
          </p>
          <Button variant="primary" size="md" onClick={() => setShowModal(true)} icon={<Plus size={16} />}>
            File a Complaint
          </Button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {complaints.map((c) => {
            const statusMeta = COMPLAINT_STATUS_META[c.status] || {
              label: c.status,
              variant: 'neutral' as const,
            };
            return (
              <div key={c.complaintId} className="card" style={{ padding: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 800, fontSize: 15, color: 'var(--color-text-main)' }}>
                        {COMPLAINT_TYPE_LABELS[c.type] || c.type}
                      </span>
                      <Badge variant={statusMeta.variant}>
                        {statusMeta.label}
                      </Badge>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)', marginTop: 4 }}>
                      Order {formatOrderId(c.orderId)} {c.reportedShopName ? `• ${c.reportedShopName}` : ''} •{' '}
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={12} /> {formatDateLong(c.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>

                <p style={{ fontSize: 13.5, color: 'var(--color-text-main)', lineHeight: 1.55, margin: '12px 0 0 0' }}>
                  {c.description}
                </p>

                {c.reviewNote && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: '10px 14px',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--color-surface-subtle)',
                      borderLeft: '3px solid var(--color-primary)',
                      fontSize: 12.5,
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    <strong style={{ color: 'var(--color-text-main)' }}>Admin Resolution Note: </strong>
                    {c.reviewNote}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* File Complaint Modal */}
      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          onKeyDown={(e) => {
            if (e.key === 'Escape' && !submitting) setShowModal(false);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: 16,
          }}
        >
          <button
            type="button"
            aria-label="Close complaint modal"
            tabIndex={-1}
            onClick={() => !submitting && setShowModal(false)}
            style={{
              position: 'fixed',
              inset: 0,
              width: '100%',
              height: '100%',
              background: 'transparent',
              border: 'none',
              padding: 0,
              cursor: 'default',
            }}
          />
          <div
            className="card"
            style={{
              position: 'relative',
              zIndex: 1,
              width: '100%',
              maxWidth: 500,
              padding: 24,
              borderRadius: 'var(--radius-xl)',
              backgroundColor: 'var(--color-surface)',
              boxShadow: 'var(--shadow-xl)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 10,
                    backgroundColor: '#FEF2F2',
                    color: '#DC2626',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <MessageSquareWarning size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>File a Complaint</h3>
                  <p style={{ margin: 0, fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                    Select the order and describe what went wrong.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !submitting && setShowModal(false)}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--color-text-muted)' }}
              >
                <X size={18} />
              </button>
            </div>

            {orders.length === 0 ? (
              <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: 13.5 }}>
                You need at least one order before you can submit an order complaint.
              </div>
            ) : (
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
                    Select Order
                  </label>
                  <select
                    value={selectedOrderId}
                    onChange={(e) => setSelectedOrderId(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-border)',
                      fontSize: 13.5,
                      backgroundColor: '#FFF',
                    }}
                  >
                    {orders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {formatOrderId(o.id)} — {o.shopName || 'Partner Shop'} ({formatCurrency(o.totalAmount)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
                    Issue Category
                  </label>
                  <select
                    value={complaintType}
                    onChange={(e) => setComplaintType(e.target.value as ComplaintType)}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-border)',
                      fontSize: 13.5,
                      backgroundColor: '#FFF',
                    }}
                  >
                    {CUSTOMER_COMPLAINT_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
                    Description
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe the issue clearly (at least 10 characters)..."
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-border)',
                      fontSize: 13.5,
                      resize: 'vertical',
                    }}
                  />
                </div>

                {submitError && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: '#FEF2F2',
                      color: '#B91C1C',
                      fontSize: 12.5,
                      fontWeight: 600,
                    }}
                  >
                    <AlertCircle size={15} />
                    <span>{submitError}</span>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    disabled={submitting}
                    onClick={() => setShowModal(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" size="md" isLoading={submitting}>
                    Submit Complaint
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
