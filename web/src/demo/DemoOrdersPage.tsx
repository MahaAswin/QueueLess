import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  KeyRound,
  FastForward,
  Store,
  Receipt,
  ArrowLeft,
  Star,
  Users,
} from 'lucide-react';
import {
  DEMO_ORDER_STEPS,
  DEMO_STATE_EVENT,
  demoService,
  type DemoOrder,
  type DemoQueueEntry,
} from './demoService';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/feedback/EmptyState';
import { formatCurrency } from '../utils/formatters';

export const DemoOrdersPage: React.FC = () => {
  const { orderId } = useParams<{ orderId?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const justPlaced = Boolean((location.state as { justPlaced?: boolean } | null)?.justPlaced);

  const [orders, setOrders] = useState<DemoOrder[]>(() => demoService.getOrders());
  const [queue, setQueue] = useState<DemoQueueEntry[]>(() => demoService.getActiveQueue());
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');

  useEffect(() => {
    const sync = () => {
      setOrders(demoService.getOrders());
      setQueue(demoService.getActiveQueue());
    };
    window.addEventListener(DEMO_STATE_EVENT, sync);
    return () => window.removeEventListener(DEMO_STATE_EVENT, sync);
  }, []);

  const activeOrder = orderId
    ? orders.find((o) => o.id === orderId) || null
    : orders[0] || null;

  if (orders.length === 0) {
    return (
      <EmptyState
        icon={<Receipt size={36} />}
        title="No demo orders yet"
        message="Add items from the Demo Shop and place a simulated order to test live two-sided tracking."
        actionText="Explore Demo Shop"
        onAction={() => navigate('/demo')}
      />
    );
  }

  if (!activeOrder) {
    return (
      <EmptyState
        icon={<Receipt size={36} />}
        title="Demo order not found"
        message="This demo order may have been cleared from your browser session."
        actionText="Back to Demo Shop"
        onAction={() => navigate('/demo')}
      />
    );
  }

  const currentIdx = DEMO_ORDER_STEPS.findIndex((s) => s.status === activeOrder.status);
  const isReady = activeOrder.status === 'READY_FOR_PICKUP';
  const isCompleted = activeOrder.status === 'COMPLETED';
  const isRejectedOrCancelled = activeOrder.status === 'REJECTED' || activeOrder.status === 'CANCELLED';
  const queueInfo = queue.find((q) => q.orderId === activeOrder.id);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Link
            to="/demo"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 600, color: 'var(--color-primary)', marginBottom: 6 }}
          >
            <ArrowLeft size={15} />
            <span>Back to Demo Shop</span>
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>{activeOrder.referenceCode}</h1>
            <Badge variant="warning">DEMO ORDER</Badge>
            <Badge variant={isCompleted ? 'success' : isRejectedOrCancelled ? 'error' : 'info'}>
              {isRejectedOrCancelled
                ? activeOrder.status
                : DEMO_ORDER_STEPS[currentIdx]?.label || activeOrder.status}
            </Badge>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/demo/merchant/orders')}
          >
            Manage in Shop Owner Demo →
          </Button>
          {!isCompleted && !isRejectedOrCancelled && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => demoService.advanceOrderStatus(activeOrder.id)}
              icon={<FastForward size={14} />}
            >
              Simulate Next Stage
            </Button>
          )}
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/demo')}
            icon={<Store size={14} />}
          >
            Place Another Demo Order
          </Button>
        </div>
      </div>

      {justPlaced && (
        <div
          className="card"
          style={{
            padding: '14px 18px',
            backgroundColor: '#ECFDF5',
            border: '1px solid #BBF7D0',
            color: '#0F5132',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            fontSize: 13.5,
            fontWeight: 700,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CheckCircle2 size={18} />
            <span>
              Demo order {activeOrder.referenceCode} placed! Switch to Shop Owner Demo to accept, prepare, and complete it, or click &ldquo;Simulate Next Stage&rdquo;.
            </span>
          </div>
        </div>
      )}

      {/* Live Simulated Queue Position Card */}
      {queueInfo && (
        <div
          className="card"
          style={{
            padding: '16px 20px',
            borderRadius: 'var(--radius-lg)',
            backgroundColor: '#F0FDF4',
            border: '1px solid #BBF7D0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Users size={20} color="#0F5132" />
            <div>
              <div style={{ fontSize: 14.5, fontWeight: 800, color: '#0F5132' }}>
                Queue #{queueInfo.queueNumber} · Position #{queueInfo.queuePosition} in Virtual Queue
              </div>
              <div style={{ fontSize: 12.5, color: '#15803D' }}>
                {queueInfo.estimatedWaitMinutes === 0
                  ? 'Your demo basket is ready at the express counter!'
                  : `Simulated estimated wait: ~${queueInfo.estimatedWaitMinutes} mins (estimate only)`}
              </div>
            </div>
          </div>
          <Badge variant="success">Live Demo Queue</Badge>
        </div>
      )}

      {/* Tracking Timeline Card */}
      {!isRejectedOrCancelled && (
        <section className="card" style={{ padding: 22, borderRadius: 'var(--radius-xl)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 800, margin: '0 0 3px' }}>Live Demo Order Tracking</h2>
              <p style={{ fontSize: 12.5, color: 'var(--color-text-muted)', margin: 0 }}>
                Synchronized directly with Shop Owner Demo order actions
              </p>
            </div>
            <Badge variant="neutral">{activeOrder.slotDate} · {activeOrder.slotLabel}</Badge>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
            {DEMO_ORDER_STEPS.map((step, index) => {
              const done = index < currentIdx || isCompleted;
              const current = index === currentIdx && !isCompleted;
              return (
                <div
                  key={step.status}
                  style={{
                    padding: '14px',
                    borderRadius: 14,
                    border: current
                      ? '2px solid #0F5132'
                      : done
                        ? '1px solid #BBF7D0'
                        : '1px solid var(--color-border)',
                    backgroundColor: done ? '#F0FDF4' : current ? '#FEFCE8' : '#FFFFFF',
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: 800, color: done ? '#15803D' : current ? '#A16207' : '#94A3B8', marginBottom: 4 }}>
                    STEP {index + 1}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#0F172A', marginBottom: 4 }}>
                    {step.label}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{step.description}</div>
                </div>
              );
            })}
          </div>

          {(isReady || isCompleted) && (
            <div
              style={{
                marginTop: 18,
                padding: '16px 20px',
                borderRadius: 14,
                backgroundColor: '#ECFDF5',
                border: '1px solid #A7F3D0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <KeyRound size={22} color="#0F5132" />
                <div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#0F5132' }}>
                    Simulated Express Pickup OTP
                  </div>
                  <div style={{ fontSize: 12.5, color: '#15803D' }}>
                    Sample counter verification code for demo walkthrough
                  </div>
                </div>
              </div>
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 900,
                  letterSpacing: '4px',
                  color: '#0F5132',
                  backgroundColor: '#FFFFFF',
                  padding: '6px 14px',
                  borderRadius: 10,
                  border: '1px solid #BBF7D0',
                }}
              >
                {activeOrder.demoOtp}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Optional Demo Review Card on Completed Order */}
      {isCompleted && !activeOrder.reviewed && (
        <section className="card" style={{ padding: 20, borderRadius: 'var(--radius-xl)' }}>
          <h3 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 6px' }}>Rate Your Demo Experience</h3>
          <p style={{ fontSize: 13, color: 'var(--color-text-muted)', margin: '0 0 12px' }}>
            Submitting a demo rating updates the shared sample reviews visible in both Customer and Shop Owner Demo.
          </p>
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            {[1, 2, 3, 4, 5].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setRating(s)}
                style={{
                  padding: '8px 10px',
                  borderRadius: 10,
                  border: s <= rating ? '1.5px solid #F59E0B' : '1px solid var(--color-border)',
                  backgroundColor: s <= rating ? '#FFFBEB' : '#FFFFFF',
                  cursor: 'pointer',
                }}
              >
                <Star size={18} fill={s <= rating ? '#F59E0B' : 'none'} color={s <= rating ? '#F59E0B' : '#94A3B8'} />
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <input
              type="text"
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="Write a sample review comment..."
              className="form-input"
              style={{ flex: 1, minWidth: 200 }}
            />
            <Button
              variant="primary"
              size="md"
              onClick={() => demoService.submitDemoReview(activeOrder.id, rating, reviewText)}
            >
              Submit Demo Review
            </Button>
          </div>
        </section>
      )}

      {/* Order Summary + Past Demo Orders */}
      <div className="cart-grid-layout" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.3fr) minmax(260px, 1fr)', gap: 22, alignItems: 'start' }}>
        <section className="card" style={{ padding: 22, borderRadius: 'var(--radius-xl)', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ fontSize: 17, fontWeight: 800, margin: 0 }}>Demo Order Items</h2>
          {activeOrder.items.map((item) => (
            <div key={item.product.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
              <span>
                {item.quantity} × {item.product.name} ({formatCurrency(item.product.price)})
              </span>
              <strong>{formatCurrency(item.product.price * item.quantity)}</strong>
            </div>
          ))}
          <div style={{ paddingTop: 10, borderTop: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', fontSize: 16, fontWeight: 800 }}>
            <span>Demo Subtotal</span>
            <span style={{ color: 'var(--color-primary)' }}>{formatCurrency(activeOrder.subtotal)}</span>
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Clock size={14} />
            <span>{activeOrder.slotDate} · {activeOrder.slotLabel}</span>
          </div>
        </section>

        {orders.length > 0 && (
          <section className="card" style={{ padding: 20, borderRadius: 'var(--radius-xl)', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 style={{ fontSize: 16, fontWeight: 800, margin: 0 }}>All Demo Orders ({orders.length})</h2>
            {orders.map((ord) => (
              <button
                key={ord.id}
                type="button"
                onClick={() => navigate(`/demo/orders/${ord.id}`)}
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: ord.id === activeOrder.id ? '1.5px solid var(--color-primary)' : '1px solid var(--color-border)',
                  backgroundColor: ord.id === activeOrder.id ? '#F0FDF4' : '#FFFFFF',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: 13.5, fontWeight: 700, color: '#0F172A' }}>{ord.referenceCode}</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-primary)' }}>
                  {ord.status} · {formatCurrency(ord.subtotal)}
                </span>
              </button>
            ))}
          </section>
        )}
      </div>
    </div>
  );
};
