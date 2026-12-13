import React, { useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, Power } from 'lucide-react';
import { DEMO_STATE_EVENT, demoService } from '../demoService';
import { DEMO_CATEGORY_LABELS, type DemoProduct, type DemoProductCategory } from '../demoShopData';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ProductImage } from '../../components/ui/ProductImage';
import { formatCurrency } from '../../utils/formatters';
import { useAlert } from '../../context/AlertContext';

export const DemoMerchantProductsPage: React.FC = () => {
  const { showConfirm } = useAlert();
  const [products, setProducts] = useState<DemoProduct[]>(() => demoService.getProducts());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<DemoProductCategory>('FRESH_PRODUCE');
  const [price, setPrice] = useState(50);
  const [unitLabel, setUnitLabel] = useState('1 pack');
  const [stockQuantity, setStockQuantity] = useState(20);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setProducts(demoService.getProducts());
    window.addEventListener(DEMO_STATE_EVENT, sync);
    return () => window.removeEventListener(DEMO_STATE_EVENT, sync);
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setCategory('FRESH_PRODUCE');
    setPrice(50);
    setUnitLabel('1 pack');
    setStockQuantity(20);
  };

  const showMsg = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 3500);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (editingId) {
      demoService.updateProduct(editingId, {
        name: name.trim(),
        description: description.trim() || 'Sample demo product item.',
        category,
        price: Number(price),
        unitLabel: unitLabel.trim() || '1 unit',
        stockQuantity: Number(stockQuantity),
      });
      showMsg(`Updated "${name.trim()}" — Customer Demo now shows the latest details.`);
    } else {
      demoService.addProduct({
        name,
        description,
        category,
        price: Number(price),
        unitLabel,
        stockQuantity: Number(stockQuantity),
      });
      showMsg(`Added "${name.trim()}" to Demo Shop.`);
    }
    resetForm();
  };

  const startEdit = (p: DemoProduct) => {
    setEditingId(p.id);
    setName(p.name);
    setDescription(p.description);
    setCategory(p.category);
    setPrice(p.price);
    setUnitLabel(p.unitLabel);
    setStockQuantity(p.stockQuantity);
  };

  const handleDelete = (p: DemoProduct) => {
    showConfirm({
      type: 'warning',
      title: 'Delete Demo Product?',
      message: `Remove "${p.name}" from the Demo Shop catalog?`,
      confirmLabel: 'Delete Product',
      cancelLabel: 'Cancel',
      onConfirm: () => {
        demoService.deleteProduct(p.id);
        showMsg(`Deleted "${p.name}" from Demo Shop.`);
      },
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>Demo Product Management</h1>
          <Badge variant="warning">DEMO CATALOG</Badge>
        </div>
        <p style={{ fontSize: 13.5, color: 'var(--color-text-muted)', margin: '4px 0 0' }}>
          Add, edit, toggle availability, or delete sample products. Changes appear immediately in Customer Demo.
        </p>
      </div>

      {feedback && (
        <div className="card" style={{ padding: '11px 16px', backgroundColor: '#ECFDF5', border: '1px solid #BBF7D0', color: '#0F5132', fontSize: 13.5, fontWeight: 700 }}>
          {feedback}
        </div>
      )}

      <form onSubmit={handleSubmit} className="card" style={{ padding: 20, borderRadius: 'var(--radius-xl)', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h2 style={{ fontSize: 17, fontWeight: 800, margin: 0 }}>
          {editingId ? 'Edit Demo Product' : 'Add New Demo Product'}
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          <div>
            <label className="form-label" htmlFor="prod-name">Product Name</label>
            <input id="prod-name" className="form-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Fresh Alphonso Mangoes" required />
          </div>
          <div>
            <label className="form-label" htmlFor="prod-cat">Category</label>
            <select id="prod-cat" className="form-input" value={category} onChange={(e) => setCategory(e.target.value as DemoProductCategory)}>
              {(['FRESH_PRODUCE', 'DAIRY_BAKERY', 'PANTRY_STAPLES', 'BEVERAGES', 'SNACKS'] as const).map((c) => (
                <option key={c} value={c}>{DEMO_CATEGORY_LABELS[c]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="form-label" htmlFor="prod-price">Price (₹)</label>
            <input id="prod-price" type="number" min={1} className="form-input" value={price} onChange={(e) => setPrice(Number(e.target.value))} required />
          </div>
          <div>
            <label className="form-label" htmlFor="prod-unit">Unit</label>
            <input id="prod-unit" className="form-input" value={unitLabel} onChange={(e) => setUnitLabel(e.target.value)} placeholder="e.g. 500 g pack" required />
          </div>
          <div>
            <label className="form-label" htmlFor="prod-stock">Stock Qty</label>
            <input id="prod-stock" type="number" min={0} className="form-input" value={stockQuantity} onChange={(e) => setStockQuantity(Number(e.target.value))} required />
          </div>
        </div>
        <div>
          <label className="form-label" htmlFor="prod-desc">Description</label>
          <input id="prod-desc" className="form-input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short product description..." />
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button type="submit" variant="primary" size="md" icon={<Plus size={15} />}>
            {editingId ? 'Save Product' : 'Add Product'}
          </Button>
          {editingId && (
            <Button type="button" variant="outline" size="md" onClick={resetForm}>
              Cancel
            </Button>
          )}
        </div>
      </form>

      <div className="grid-3">
        {products.map((p) => (
          <div key={p.id} className="card" style={{ padding: 16, borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 10 }}>
                <div style={{ width: 58, height: 58, borderRadius: 10, overflow: 'hidden', flexShrink: 0 }}>
                  <ProductImage product={p} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: '#0F172A' }}>{p.name}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                    {formatCurrency(p.price)} · {p.unitLabel}
                  </div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                    <Badge variant={p.available ? 'success' : 'neutral'}>{p.available ? 'Visible' : 'Disabled'}</Badge>
                    <Badge variant={p.stockQuantity > 0 ? 'info' : 'error'}>Stock: {p.stockQuantity}</Badge>
                  </div>
                </div>
              </div>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--color-text-muted)' }}>{p.description}</p>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingTop: 8, borderTop: '1px solid var(--color-border-subtle)' }}>
              <Button size="sm" variant="outline" onClick={() => startEdit(p)} icon={<Edit3 size={13} />}>
                Edit
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => demoService.updateProduct(p.id, { available: !p.available })}
                icon={<Power size={13} />}
              >
                {p.available ? 'Disable' : 'Enable'}
              </Button>
              <Button size="sm" variant="outline" onClick={() => handleDelete(p)} icon={<Trash2 size={13} />}>
                Delete
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
