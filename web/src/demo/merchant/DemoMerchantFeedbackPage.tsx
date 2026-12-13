import React, { useEffect, useState } from 'react';
import { Star, Award } from 'lucide-react';
import { DEMO_STATE_EVENT, demoService } from '../demoService';
import { Badge } from '../../components/ui/Badge';

export const DemoMerchantFeedbackPage: React.FC = () => {
  const [shop, setShop] = useState(() => demoService.getShop());
  const [loyalty, setLoyalty] = useState(() => demoService.getLoyalty());

  useEffect(() => {
    const sync = () => {
      setShop(demoService.getShop());
      setLoyalty(demoService.getLoyalty());
    };
    window.addEventListener(DEMO_STATE_EVENT, sync);
    return () => window.removeEventListener(DEMO_STATE_EVENT, sync);
  }, []);

  const progressPct = Math.min(100, Math.round((loyalty.points / loyalty.rewardThreshold) * 100));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>Demo Reviews &amp; Loyalty</h1>
          <Badge variant="warning">SAMPLE / DEMO DATA</Badge>
        </div>
        <p style={{ fontSize: 13.5, color: 'var(--color-text-muted)', margin: '4px 0 0' }}>
          Simulated customer ratings, written feedback, and loyalty reward progress.
        </p>
      </div>

      {/* Rating & Loyalty Summary */}
      <div className="grid-2">
        <div className="card" style={{ padding: 22, borderRadius: 'var(--radius-xl)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>
              Demo Store Rating Summary
            </div>
            <div style={{ fontSize: 30, fontWeight: 900, color: '#B45309', display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <Star size={26} fill="#F59E0B" color="#F59E0B" />
              <span>{shop.rating.toFixed(1)} / 5.0</span>
            </div>
            <div style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
              Based on {shop.reviewCount} sample/demo reviews
            </div>
          </div>
          <Badge variant="warning">DEMO RATING</Badge>
        </div>

        <div className="card" style={{ padding: 22, borderRadius: 'var(--radius-xl)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 800 }}>
              <Award size={18} color="var(--color-primary)" />
              <span>Simulated Customer Loyalty</span>
            </div>
            <Badge variant="neutral">Sample Reward</Badge>
          </div>
          <div style={{ fontSize: 13.5, color: 'var(--color-text-main)' }}>
            Demo Visitor Balance: <strong style={{ color: 'var(--color-primary)' }}>{loyalty.points} / {loyalty.rewardThreshold} pts</strong>
          </div>
          <div style={{ width: '100%', height: 8, borderRadius: 9999, backgroundColor: '#E5E7EB', overflow: 'hidden' }}>
            <div style={{ width: `${progressPct}%`, height: '100%', backgroundColor: 'var(--color-primary)' }} />
          </div>
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
            Example reward: {loyalty.rewardTitle} ({loyalty.completedDemoOrders} completed demo order(s))
          </div>
        </div>
      </div>

      {/* Reviews List */}
      <section className="card" style={{ padding: 22, borderRadius: 'var(--radius-xl)', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>Sample &amp; Visitor Written Reviews</h2>
        <div className="grid-3">
          {shop.reviews.map((rev) => (
            <div
              key={rev.id}
              style={{
                padding: '14px 16px',
                borderRadius: 14,
                backgroundColor: '#FFFDF9',
                border: '1px solid var(--color-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <strong style={{ fontSize: 13.5 }}>{rev.customerName}</strong>
                <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{rev.relativeTime}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} size={13} fill={s <= rev.rating ? '#F59E0B' : 'none'} color={s <= rev.rating ? '#F59E0B' : '#CBD5E1'} />
                ))}
              </div>
              <p style={{ margin: 0, fontSize: 13, color: '#334155', lineHeight: 1.45 }}>{rev.comment}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
