import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { demoService } from '../demoService';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';

export const DemoMerchantProfilePage: React.FC = () => {
  const initial = demoService.getShop();
  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description);
  const [categoryLabel, setCategoryLabel] = useState(initial.categoryLabel);
  const [phone, setPhone] = useState(initial.phone);
  const [address, setAddress] = useState(initial.address);
  const [openingTime, setOpeningTime] = useState(initial.openingTime);
  const [closingTime, setClosingTime] = useState(initial.closingTime);
  const [isOpen, setIsOpen] = useState(initial.isOpen);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    demoService.updateShopProfile({
      name: name.trim() || initial.name,
      description: description.trim(),
      categoryLabel: categoryLabel.trim(),
      phone: phone.trim(),
      address: address.trim(),
      openingTime,
      closingTime,
      isOpen,
    });
    setSavedMsg('Demo shop profile updated — reflected immediately in Customer Demo.');
    window.setTimeout(() => setSavedMsg(null), 3500);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22, maxWidth: 820 }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>Demo Shop Profile</h1>
          <Badge variant="warning">FICTIONAL DEMO DATA</Badge>
        </div>
        <p style={{ fontSize: 13.5, color: 'var(--color-text-muted)', margin: '4px 0 0' }}>
          Edit sample storefront details. Do not enter real personal information.
        </p>
      </div>

      {savedMsg && (
        <div className="card" style={{ padding: '12px 16px', backgroundColor: '#ECFDF5', border: '1px solid #BBF7D0', color: '#0F5132', fontSize: 13.5, fontWeight: 700 }}>
          {savedMsg}
        </div>
      )}

      <form onSubmit={handleSave} className="card" style={{ padding: 22, borderRadius: 'var(--radius-xl)', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
          <div>
            <label className="form-label" htmlFor="demo-shop-name">Shop Name</label>
            <input id="demo-shop-name" className="form-input" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label className="form-label" htmlFor="demo-shop-cat">Category Label</label>
            <input id="demo-shop-cat" className="form-input" value={categoryLabel} onChange={(e) => setCategoryLabel(e.target.value)} required />
          </div>
          <div>
            <label className="form-label" htmlFor="demo-shop-phone">Fictional Demo Phone</label>
            <input id="demo-shop-phone" className="form-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <label className="form-label" htmlFor="demo-shop-address">Sample Address</label>
            <input id="demo-shop-address" className="form-input" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div>
            <label className="form-label" htmlFor="demo-shop-open">Opening Time</label>
            <input id="demo-shop-open" type="time" className="form-input" value={openingTime} onChange={(e) => setOpeningTime(e.target.value)} required />
          </div>
          <div>
            <label className="form-label" htmlFor="demo-shop-close">Closing Time</label>
            <input id="demo-shop-close" type="time" className="form-input" value={closingTime} onChange={(e) => setClosingTime(e.target.value)} required />
          </div>
        </div>

        <div>
          <label className="form-label" htmlFor="demo-shop-desc">Description</label>
          <textarea id="demo-shop-desc" rows={3} className="form-input" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, padding: '12px 14px', borderRadius: 12, backgroundColor: 'var(--color-bg)', border: '1px solid var(--color-border)' }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700 }}>Demo Shop Availability</div>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
              When closed, Customer Demo checkout is paused.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button type="button" size="sm" variant={isOpen ? 'primary' : 'outline'} onClick={() => setIsOpen(true)}>
              Open
            </Button>
            <Button type="button" size="sm" variant={!isOpen ? 'primary' : 'outline'} onClick={() => setIsOpen(false)}>
              Closed
            </Button>
          </div>
        </div>

        <div>
          <Button type="submit" variant="primary" size="md" icon={<Save size={15} />}>
            Save Demo Shop Profile
          </Button>
        </div>
      </form>
    </div>
  );
};
