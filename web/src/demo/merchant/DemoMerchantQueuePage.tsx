import React, { useEffect, useState } from 'react';
import { Users, CheckCircle2, ChefHat, Check } from 'lucide-react';
import { DEMO_STATE_EVENT, demoService, type DemoQueueEntry } from '../demoService';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/feedback/EmptyState';

export const DemoMerchantQueuePage: React.FC = () => {
  const [queue, setQueue] = useState<DemoQueueEntry[]>(() => demoService.getActiveQueue());

  useEffect(() => {
    const sync = () => setQueue(demoService.getActiveQueue());
    window.addEventListener(DEMO_STATE_EVENT, sync);
    return () => window.removeEventListener(DEMO_STATE_EVENT, sync);
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>Virtual Queue Management</h1>
          <Badge variant="warning">SIMULATED QUEUE</Badge>
        </div>
        <p style={{ fontSize: 13.5, color: 'var(--color-text-muted)', margin: '4px 0 0' }}>
          Live simulated queue positions and estimated wait times. Estimates are illustrative only.
        </p>
      </div>

      {queue.length === 0 ? (
        <EmptyState
          icon={<Users size={36} />}
          title="Virtual queue is currently clear"
          message="Place an order in Customer Demo to see it enter the live merchant queue."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {queue.map((entry) => (
            <div
              key={entry.orderId}
              className="card"
              style={{
                padding: '16px 20px',
                borderRadius: 'var(--radius-lg)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 14,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 12,
                    backgroundColor: '#F0FDF4',
                    border: '1px solid #BBF7D0',
                    color: '#0F5132',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 900,
                    fontSize: 13,
                  }}
                >
                  <span>#{entry.queueNumber}</span>
                </div>

                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 15 }}>{entry.referenceCode}</strong>
                    <Badge variant="info">Position #{entry.queuePosition}</Badge>
                    <Badge variant={entry.status === 'READY_FOR_PICKUP' ? 'success' : entry.status === 'PLACED' ? 'warning' : 'neutral'}>
                      {entry.status}
                    </Badge>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--color-text-muted)', marginTop: 3 }}>
                    {entry.customerAlias} · Slot: {entry.slotLabel} ·{' '}
                    <strong>
                      {entry.estimatedWaitMinutes === 0
                        ? 'Ready now'
                        : `Est. wait ~${entry.estimatedWaitMinutes} mins (simulated)`}
                    </strong>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {entry.status === 'PLACED' && (
                  <Button size="sm" variant="primary" onClick={() => demoService.updateOrderStatus(entry.orderId, 'ACCEPTED')} icon={<Check size={14} />}>
                    Accept
                  </Button>
                )}
                {entry.status === 'ACCEPTED' && (
                  <Button size="sm" variant="secondary" onClick={() => demoService.updateOrderStatus(entry.orderId, 'PREPARING')} icon={<ChefHat size={14} />}>
                    Prepare
                  </Button>
                )}
                {entry.status === 'PREPARING' && (
                  <Button size="sm" variant="primary" onClick={() => demoService.updateOrderStatus(entry.orderId, 'READY_FOR_PICKUP')} icon={<CheckCircle2 size={14} />}>
                    Mark Ready
                  </Button>
                )}
                {entry.status === 'READY_FOR_PICKUP' && (
                  <Button size="sm" variant="primary" onClick={() => demoService.updateOrderStatus(entry.orderId, 'COMPLETED')} icon={<CheckCircle2 size={14} />}>
                    Complete
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
