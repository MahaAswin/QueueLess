import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Clock,
  ChefHat,
  CheckCircle2,
  Users,
  IndianRupee,
  ArrowRight,
  Package,
  Store,
} from 'lucide-react';
import {
  DEMO_STATE_EVENT,
  demoService,
  type DemoOrder,
  type DemoPickupSlot,
  type DemoQueueEntry,
} from '../demoService';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { formatCurrency } from '../../utils/formatters';

export const DemoMerchantDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [shop, setShop] = useState(() => demoService.getShop());
  const [orders, setOrders] = useState<DemoOrder[]>(() => demoService.getOrders());
  const [slots, setSlots] = useState<DemoPickupSlot[]>(() => demoService.getPickupSlots());
  const [queue, setQueue] = useState<DemoQueueEntry[]>(() => demoService.getActiveQueue());

  useEffect(() => {
    const sync = () => {
      setShop(demoService.getShop());
      setOrders(demoService.getOrders());
      setSlots(demoService.getPickupSlots());
      setQueue(demoService.getActiveQueue());
    };
    window.addEventListener(DEMO_STATE_EVENT, sync);
    return () => window.removeEventListener(DEMO_STATE_EVENT, sync);
  }, []);

  const metrics = useMemo(() => {
    const pending = orders.filter((o) => o.status === 'PLACED').length;
    const accepted = orders.filter((o) => o.status === 'ACCEPTED').length;
    const preparing = orders.filter((o) => o.status === 'PREPARING').length;
    const ready = orders.filter((o) => o.status === 'READY_FOR_PICKUP').length;
    const completed = orders.filter((o) => o.status === 'COMPLETED').length;
    const revenue = orders
      .filter((o) => o.status !== 'REJECTED' && o.status !== 'CANCELLED')
      .reduce((sum, o) => sum + o.subtotal, 0);
    return {
      total: orders.length,
      pending,
      accepted,
      preparing,
      ready,
      completed,
      queueCount: queue.length,
      revenue,
    };
  }, [orders, queue]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Top Banner */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
            <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>Shop Owner Demo Dashboard</h1>
            <Badge variant="warning">MERCHANT DEMO</Badge>
          </div>
          <p style={{ fontSize: 13.5, color: 'var(--color-text-muted)', margin: 0 }}>
            Managing <strong>{shop.name}</strong> · All metrics &amp; orders are simulated locally
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Button variant="outline" size="sm" onClick={() => navigate('/demo')} icon={<Store size={14} />}>
            View Customer Demo
          </Button>
          <Button variant="primary" size="sm" onClick={() => navigate('/demo/merchant/slots')} icon={<Clock size={14} />}>
            Manage Time Slots
          </Button>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid-4">
        <div className="stat-card">
          <div>
            <div className="stat-label">Total Demo Orders</div>
            <div className="stat-value">{metrics.total}</div>
          </div>
          <div className="stat-icon-wrapper"><ShoppingBag size={22} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Pending / Accepted</div>
            <div className="stat-value">{metrics.pending} / {metrics.accepted}</div>
          </div>
          <div className="stat-icon-wrapper"><Clock size={22} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Preparing / Ready</div>
            <div className="stat-value">{metrics.preparing} / {metrics.ready}</div>
          </div>
          <div className="stat-icon-wrapper"><ChefHat size={22} /></div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Simulated Revenue</div>
            <div className="stat-value">{formatCurrency(metrics.revenue)}</div>
          </div>
          <div className="stat-icon-wrapper"><IndianRupee size={22} /></div>
        </div>
      </div>

      {/* Secondary Metrics Row */}
      <div className="grid-3">
        <div className="card" style={{ padding: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>
              Active Queue
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--color-primary)' }}>
              {metrics.queueCount} in queue
            </div>
          </div>
          <Link to="/demo/merchant/queue" style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-primary)' }}>
            Open Queue →
          </Link>
        </div>

        <div className="card" style={{ padding: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>
              Completed Orders
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#15803D' }}>
              {metrics.completed} completed
            </div>
          </div>
          <CheckCircle2 size={24} color="#16A34A" />
        </div>

        <div className="card" style={{ padding: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>
              Configured Pickup Slots
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#0F172A' }}>
              {slots.filter((s) => s.enabled).length} active / {slots.length} total
            </div>
          </div>
          <Link to="/demo/merchant/slots" style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-primary)' }}>
            Edit Slots →
          </Link>
        </div>
      </div>

      {/* Recent Orders & Quick Actions */}
      <div className="cart-grid-layout" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.6fr) minmax(260px, 1fr)', gap: 22, alignItems: 'start' }}>
        <section className="card" style={{ padding: 20, borderRadius: 'var(--radius-xl)', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>Recent Incoming &amp; Active Orders</h2>
            <Link to="/demo/merchant/orders" style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-primary)' }}>
              View All Orders →
            </Link>
          </div>

          {orders.slice(0, 5).map((ord) => (
            <div
              key={ord.id}
              style={{
                padding: '12px 14px',
                borderRadius: 12,
                border: '1px solid var(--color-border)',
                backgroundColor: '#FFFDF9',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 14 }}>{ord.referenceCode}</strong>
                  <Badge variant={ord.status === 'COMPLETED' ? 'success' : ord.status === 'PLACED' ? 'warning' : 'info'}>
                    {ord.status}
                  </Badge>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)', marginTop: 2 }}>
                  {ord.customerAlias} · {ord.slotLabel} · {formatCurrency(ord.subtotal)}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {ord.status === 'PLACED' && (
                  <Button size="sm" variant="primary" onClick={() => demoService.updateOrderStatus(ord.id, 'ACCEPTED')}>
                    Accept
                  </Button>
                )}
                {ord.status === 'ACCEPTED' && (
                  <Button size="sm" variant="secondary" onClick={() => demoService.updateOrderStatus(ord.id, 'PREPARING')}>
                    Prepare
                  </Button>
                )}
                {ord.status === 'PREPARING' && (
                  <Button size="sm" variant="primary" onClick={() => demoService.updateOrderStatus(ord.id, 'READY_FOR_PICKUP')}>
                    Mark Ready
                  </Button>
                )}
                {ord.status === 'READY_FOR_PICKUP' && (
                  <Button size="sm" variant="primary" onClick={() => demoService.updateOrderStatus(ord.id, 'COMPLETED')}>
                    Complete
                  </Button>
                )}
              </div>
            </div>
          ))}
        </section>

        <section className="card" style={{ padding: 20, borderRadius: 'var(--radius-xl)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 4px' }}>Quick Merchant Actions</h2>
          {[
            { to: '/demo/merchant/orders', label: 'Manage Incoming Orders', icon: ShoppingBag },
            { to: '/demo/merchant/slots', label: 'Configure Pickup Slots', icon: Clock },
            { to: '/demo/merchant/queue', label: 'Monitor Virtual Queue', icon: Users },
            { to: '/demo/merchant/products', label: 'Edit Demo Products', icon: Package },
            { to: '/demo/merchant/profile', label: 'Edit Shop Profile', icon: Store },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                style={{
                  padding: '11px 14px',
                  borderRadius: 12,
                  border: '1px solid var(--color-border)',
                  backgroundColor: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  textDecoration: 'none',
                  color: 'var(--color-text-main)',
                  fontSize: 13.5,
                  fontWeight: 700,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <Icon size={16} color="var(--color-primary)" />
                  {item.label}
                </span>
                <ArrowRight size={15} color="var(--color-text-muted)" />
              </Link>
            );
          })}
        </section>
      </div>
    </div>
  );
};
