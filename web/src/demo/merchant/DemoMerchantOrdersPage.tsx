import React, { useEffect, useMemo, useState } from 'react';
import { Check, X, ChefHat, CheckCircle2, Clock } from 'lucide-react';
import { DEMO_STATE_EVENT, demoService, type DemoOrder, type DemoOrderStatus } from '../demoService';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/feedback/EmptyState';
import { formatCurrency } from '../../utils/formatters';
import { useAlert } from '../../context/AlertContext';

type OrderFilter = 'ALL' | 'PENDING' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export const DemoMerchantOrdersPage: React.FC = () => {
  const { showConfirm } = useAlert();
  const [orders, setOrders] = useState<DemoOrder[]>(() => demoService.getOrders());
  const [filter, setFilter] = useState<OrderFilter>('ALL');
  const [selectedOrderId, setSelectedOrderId] = useState<string>(() => demoService.getOrders()[0]?.id || '');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      const next = demoService.getOrders();
      setOrders(next);
      setSelectedOrderId((prev) => (next.some((o) => o.id === prev) ? prev : next[0]?.id || ''));
    };
    window.addEventListener(DEMO_STATE_EVENT, sync);
    return () => window.removeEventListener(DEMO_STATE_EVENT, sync);
  }, []);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (filter === 'PENDING') return o.status === 'PLACED';
      if (filter === 'ACTIVE') return o.status === 'ACCEPTED' || o.status === 'PREPARING' || o.status === 'READY_FOR_PICKUP';
      if (filter === 'COMPLETED') return o.status === 'COMPLETED';
      if (filter === 'CANCELLED') return o.status === 'REJECTED' || o.status === 'CANCELLED';
      return true;
    });
  }, [orders, filter]);

  const selectedOrder = orders.find((o) => o.id === selectedOrderId) || filteredOrders[0] || null;

  const handleStatusChange = (order: DemoOrder, nextStatus: DemoOrderStatus) => {
    const applyChange = () => {
      demoService.updateOrderStatus(order.id, nextStatus);
      setFeedback(`Updated ${order.referenceCode} to ${nextStatus} — reflected immediately in Customer Demo.`);
      window.setTimeout(() => setFeedback(null), 3500);
    };

    if (nextStatus === 'REJECTED') {
      showConfirm({
        type: 'error',
        title: `Reject Order ${order.referenceCode}?`,
        message: 'Rejecting this demo order will release its reserved pickup slot capacity.',
        confirmLabel: 'Reject Order',
        cancelLabel: 'Cancel',
        onConfirm: applyChange,
      });
      return;
    }
    applyChange();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>Demo Order Management</h1>
            <Badge variant="warning">SIMULATED ORDERS</Badge>
          </div>
          <p style={{ fontSize: 13.5, color: 'var(--color-text-muted)', margin: '4px 0 0' }}>
            Accept, prepare, complete, or reject incoming demo orders. Changes sync immediately to Customer Demo tracking.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className="card"
          style={{
            padding: '11px 16px',
            backgroundColor: '#ECFDF5',
            border: '1px solid #BBF7D0',
            color: '#0F5132',
            fontSize: 13.5,
            fontWeight: 700,
          }}
        >
          {feedback}
        </div>
      )}

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {(['ALL', 'PENDING', 'ACTIVE', 'COMPLETED', 'CANCELLED'] as const).map((tab) => {
          const active = filter === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              style={{
                padding: '7px 14px',
                borderRadius: 'var(--radius-full)',
                fontSize: 13,
                fontWeight: active ? 700 : 500,
                backgroundColor: active ? 'var(--color-primary)' : '#FFFFFF',
                color: active ? '#FFFFFF' : 'var(--color-text-muted)',
                border: '1px solid var(--color-border)',
                cursor: 'pointer',
              }}
            >
              {tab === 'ALL' ? 'All Orders' : tab === 'PENDING' ? 'Incoming' : tab.charAt(0) + tab.slice(1).toLowerCase()}
            </button>
          );
        })}
      </div>

      {filteredOrders.length === 0 ? (
        <EmptyState
          icon={<Clock size={34} />}
          title="No demo orders in this filter"
          message="Place a new order in Customer Demo or switch filters."
          actionText="Show All Orders"
          onAction={() => setFilter('ALL')}
        />
      ) : (
        <div className="cart-grid-layout" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.1fr) minmax(300px, 1fr)', gap: 20, alignItems: 'start' }}>
          {/* Orders List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filteredOrders.map((ord) => {
              const isSelected = selectedOrder?.id === ord.id;
              return (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => setSelectedOrderId(ord.id)}
                  style={{
                    textAlign: 'left',
                    padding: '14px 16px',
                    borderRadius: 14,
                    border: isSelected ? '2px solid var(--color-primary)' : '1px solid var(--color-border)',
                    backgroundColor: isSelected ? '#F0FDF4' : '#FFFFFF',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    cursor: 'pointer',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 14.5, color: '#0F172A' }}>{ord.referenceCode}</strong>
                      <Badge variant={ord.status === 'COMPLETED' ? 'success' : ord.status === 'REJECTED' ? 'error' : ord.status === 'PLACED' ? 'warning' : 'info'}>
                        {ord.status}
                      </Badge>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)', marginTop: 4 }}>
                      {ord.customerAlias} · {ord.slotLabel}
                    </div>
                  </div>
                  <strong style={{ fontSize: 15, color: 'var(--color-primary)' }}>
                    {formatCurrency(ord.subtotal)}
                  </strong>
                </button>
              );
            })}
          </div>

          {/* Selected Order Detail Panel */}
          {selectedOrder && (
            <div className="card" style={{ padding: 22, borderRadius: 'var(--radius-xl)', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <h2 style={{ fontSize: 19, fontWeight: 800, margin: 0 }}>{selectedOrder.referenceCode}</h2>
                <Badge variant="warning">DEMO ORDER</Badge>
              </div>

              <div style={{ fontSize: 13.5, color: 'var(--color-text-muted)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div><strong>Customer:</strong> {selectedOrder.customerAlias}</div>
                <div><strong>Pickup Slot:</strong> {selectedOrder.slotDate} · {selectedOrder.slotLabel}</div>
                <div><strong>Queue #:</strong> #{selectedOrder.queueNumber}</div>
                <div><strong>Status:</strong> {selectedOrder.status}</div>
              </div>

              <div style={{ paddingTop: 10, borderTop: '1px solid var(--color-border-subtle)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong style={{ fontSize: 13.5 }}>Ordered Items</strong>
                {selectedOrder.items.map((item) => (
                  <div key={item.product.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}>
                    <span>{item.quantity} × {item.product.name}</span>
                    <strong>{formatCurrency(item.product.price * item.quantity)}</strong>
                  </div>
                ))}
                <div style={{ paddingTop: 8, borderTop: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', fontSize: 15.5, fontWeight: 800 }}>
                  <span>Subtotal (No Brokerage)</span>
                  <span style={{ color: 'var(--color-primary)' }}>{formatCurrency(selectedOrder.subtotal)}</span>
                </div>
              </div>

              {/* Workflow Actions */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', paddingTop: 6 }}>
                {selectedOrder.status === 'PLACED' && (
                  <>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleStatusChange(selectedOrder, 'ACCEPTED')}
                      icon={<Check size={14} />}
                    >
                      Accept Order
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleStatusChange(selectedOrder, 'REJECTED')}
                      icon={<X size={14} />}
                    >
                      Reject
                    </Button>
                  </>
                )}
                {selectedOrder.status === 'ACCEPTED' && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleStatusChange(selectedOrder, 'PREPARING')}
                    icon={<ChefHat size={14} />}
                  >
                    Start Preparing
                  </Button>
                )}
                {selectedOrder.status === 'PREPARING' && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleStatusChange(selectedOrder, 'READY_FOR_PICKUP')}
                    icon={<CheckCircle2 size={14} />}
                  >
                    Mark Ready for Pickup
                  </Button>
                )}
                {selectedOrder.status === 'READY_FOR_PICKUP' && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleStatusChange(selectedOrder, 'COMPLETED')}
                    icon={<CheckCircle2 size={14} />}
                  >
                    Mark Completed
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
