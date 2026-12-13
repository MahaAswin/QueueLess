import React, { useMemo, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Star,
  Clock,
  MapPin,
  ShoppingCart,
  Plus,
  Minus,
  CheckCircle2,
  X,
  ArrowRight,
  Store,
} from 'lucide-react';
import {
  DEMO_CATEGORY_LABELS,
  type DemoProduct,
  type DemoProductCategory,
  type DemoShopInfo,
} from './demoShopData';
import {
  DEMO_STATE_EVENT,
  demoService,
  type DemoCartItem,
  type DemoLoyaltyState,
} from './demoService';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ProductImage } from '../components/ui/ProductImage';
import { EmptyState } from '../components/feedback/EmptyState';
import { formatCurrency } from '../utils/formatters';

export const DemoShopPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<DemoProductCategory | 'ALL'>('ALL');
  const [shop, setShop] = useState<DemoShopInfo>(() => demoService.getShop());
  const [products, setProducts] = useState<DemoProduct[]>(() => demoService.getProducts());
  const [loyalty, setLoyalty] = useState<DemoLoyaltyState>(() => demoService.getLoyalty());
  const [cart, setCart] = useState<DemoCartItem[]>(() => demoService.getCart());
  const [selectedProduct, setSelectedProduct] = useState<DemoProduct | null>(null);
  const [addedBanner, setAddedBanner] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      setShop(demoService.getShop());
      setProducts(demoService.getProducts());
      setLoyalty(demoService.getLoyalty());
      setCart(demoService.getCart());
    };
    window.addEventListener(DEMO_STATE_EVENT, sync);
    return () => window.removeEventListener(DEMO_STATE_EVENT, sync);
  }, []);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.available) return false;
      const catMatch = selectedCategory === 'ALL' || p.category === selectedCategory;
      const queryMatch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        DEMO_CATEGORY_LABELS[p.category].toLowerCase().includes(q);
      return catMatch && queryMatch;
    });
  }, [products, searchQuery, selectedCategory]);

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cart]
  );

  const getQtyInCart = (productId: string): number =>
    cart.find((item) => item.product.id === productId)?.quantity || 0;

  const handleAdd = (product: DemoProduct) => {
    const updated = demoService.addToCart(product.id, 1);
    setCart(updated);
    setAddedBanner(`Added ${product.name} to your demo basket`);
  };

  const handleSetQty = (productId: string, nextQty: number) => {
    const updated = demoService.updateQuantity(productId, nextQty);
    setCart(updated);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* 1. Demo Shop Header Card */}
      <section
        className="card"
        style={{
          padding: '24px',
          borderRadius: 'var(--radius-xl)',
          background: 'linear-gradient(135deg, #FFFFFF 0%, #FDFBF7 65%, #F0FDF4 100%)',
          border: '1px solid var(--color-border)',
          display: 'flex',
          gap: 20,
          alignItems: 'center',
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            width: 88,
            height: 88,
            borderRadius: 'var(--radius-lg)',
            overflow: 'hidden',
            flexShrink: 0,
            backgroundColor: 'var(--color-tint)',
            border: '1px solid var(--color-tint-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <img
            src={shop.imageUrl}
            alt={shop.name}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        </div>

        <div style={{ flex: 1, minWidth: 240 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
            <Badge variant="warning">DEMO STOREFRONT</Badge>
            <Badge variant={shop.isOpen ? 'success' : 'error'}>
              {shop.isOpen ? 'Express Pickup Open' : 'Temporarily Closed (Demo)'}
            </Badge>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 12,
                fontWeight: 700,
                padding: '3px 9px',
                borderRadius: 'var(--radius-full)',
                backgroundColor: '#FFFBEB',
                color: '#B45309',
                border: '1px solid #FDE68A',
              }}
            >
              <Star size={12} fill="#F59E0B" color="#F59E0B" />
              <span>{shop.rating.toFixed(1)}</span>
              <span style={{ fontWeight: 500 }}>({shop.reviewCount} demo reviews)</span>
            </span>
          </div>

          <h1 style={{ fontSize: 'clamp(21px, 2.5vw, 27px)', fontWeight: 800, margin: '0 0 6px' }}>
            {shop.name}
          </h1>
          <p style={{ fontSize: 13.5, color: 'var(--color-text-muted)', margin: '0 0 12px', maxWidth: 680 }}>
            {shop.description}
          </p>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', fontSize: 12.5, color: 'var(--color-text-muted)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Clock size={14} color="var(--color-primary)" />
              {shop.openingHours}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <MapPin size={14} color="var(--color-primary)" />
              {shop.address}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Store size={14} color="var(--color-primary)" />
              {shop.categoryLabel}
            </span>
          </div>
        </div>
      </section>

      {/* Simulated Loyalty Progress Strip */}
      <div
        className="card"
        style={{
          padding: '12px 18px',
          borderRadius: 'var(--radius-lg)',
          backgroundColor: '#FFFDF9',
          border: '1px solid var(--color-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A' }}>
          Simulated Demo Loyalty: <span style={{ color: 'var(--color-primary)' }}>{loyalty.points} pts</span>
          <span style={{ fontWeight: 500, color: 'var(--color-text-muted)', marginLeft: 8 }}>
            (Goal: {loyalty.rewardThreshold} pts for {loyalty.rewardTitle})
          </span>
        </div>
        <Badge variant="neutral">Sample Loyalty Data</Badge>
      </div>

      {/* Added to Cart Feedback Bar */}
      {addedBanner && (
        <div
          className="card"
          style={{
            padding: '12px 16px',
            backgroundColor: '#F0FDF4',
            border: '1px solid #BBF7D0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#0F5132', fontSize: 13.5, fontWeight: 700 }}>
            <CheckCircle2 size={17} />
            <span>{addedBanner}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Link to="/demo/cart" style={{ textDecoration: 'none' }}>
              <Button variant="primary" size="sm" icon={<ArrowRight size={14} />}>
                View Demo Cart ({cartCount})
              </Button>
            </Link>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setAddedBanner(null)}
              style={{ padding: 4, color: '#0F5132', background: 'transparent', border: 'none', cursor: 'pointer' }}
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* 2. Search & Category Filters */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
            <Search
              size={17}
              color="var(--color-text-muted)"
              style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search demo groceries, dairy, coffee..."
              className="form-input"
              style={{ paddingLeft: 40, backgroundColor: '#FFFFFF' }}
            />
          </div>

          {cartCount > 0 && (
            <Link to="/demo/cart" style={{ textDecoration: 'none' }}>
              <Button variant="primary" size="md" icon={<ShoppingCart size={16} />}>
                Cart ({cartCount}) · {formatCurrency(cartSubtotal)}
              </Button>
            </Link>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', WebkitOverflowScrolling: 'touch', paddingBottom: 4 }}>
          {(['ALL', 'FRESH_PRODUCE', 'DAIRY_BAKERY', 'PANTRY_STAPLES', 'BEVERAGES', 'SNACKS'] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                style={{
                  padding: '6px 14px',
                  borderRadius: 'var(--radius-full)',
                  fontSize: 13,
                  fontWeight: active ? 700 : 500,
                  backgroundColor: active ? 'var(--color-primary)' : '#FFFFFF',
                  color: active ? '#FFFFFF' : 'var(--color-text-muted)',
                  border: active ? '1px solid var(--color-primary)' : '1px solid var(--color-border)',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                }}
              >
                {DEMO_CATEGORY_LABELS[cat]}
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Product Grid */}
      {filteredProducts.length === 0 ? (
        <EmptyState
          icon={<Search size={32} />}
          title="No matching demo products"
          message="Try clearing your search or choosing another category."
          actionText="Show All Items"
          onAction={() => {
            setSearchQuery('');
            setSelectedCategory('ALL');
          }}
        />
      ) : (
        <section className="grid-3">
          {filteredProducts.map((product) => {
            const qty = getQtyInCart(product.id);
            return (
              <div
                key={product.id}
                className="card interactive-card"
                style={{
                  padding: 18,
                  borderRadius: 'var(--radius-lg)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 14,
                  minWidth: 0,
                }}
              >
                <div>
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(product)}
                    style={{
                      width: '100%',
                      padding: 0,
                      border: 'none',
                      background: 'transparent',
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    <div
                      style={{
                        width: '100%',
                        height: 150,
                        borderRadius: 'var(--radius-md)',
                        overflow: 'hidden',
                        marginBottom: 12,
                        backgroundColor: 'var(--color-surface-subtle)',
                      }}
                    >
                      <ProductImage
                        product={product}
                        alt={product.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <Badge variant="neutral">{DEMO_CATEGORY_LABELS[product.category]}</Badge>
                      <span style={{ fontSize: 11.5, color: 'var(--color-text-muted)', fontWeight: 600 }}>
                        {product.unitLabel}
                      </span>
                    </div>
                    <h3 style={{ fontSize: 16.5, fontWeight: 700, color: 'var(--color-text-main)', margin: '0 0 6px' }}>
                      {product.name}
                    </h3>
                  </button>
                  <p style={{ fontSize: 13, color: 'var(--color-text-muted)', margin: 0, lineHeight: 1.45 }}>
                    {product.description}
                  </p>
                </div>

                <div
                  style={{
                    paddingTop: 12,
                    borderTop: '1px solid var(--color-border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--color-primary)' }}>
                      {formatCurrency(product.price)}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                      {product.inStock ? `${product.stockQuantity} left · ~${product.prepMinutes}m prep` : 'Out of stock'}
                    </div>
                  </div>

                  {!product.inStock ? (
                    <Badge variant="error">Out of Stock</Badge>
                  ) : qty === 0 ? (
                    <Button variant="primary" size="sm" onClick={() => handleAdd(product)} icon={<Plus size={14} />}>
                      Add
                    </Button>
                  ) : (
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        backgroundColor: '#F0FDF4',
                        border: '1px solid #BBF7D0',
                        borderRadius: 'var(--radius-md)',
                        padding: '4px 8px',
                      }}
                    >
                      <button
                        type="button"
                        aria-label={`Decrease ${product.name}`}
                        onClick={() => handleSetQty(product.id, qty - 1)}
                        style={{ padding: 4, color: '#0F5132', cursor: 'pointer', background: 'transparent', border: 'none' }}
                      >
                        <Minus size={14} />
                      </button>
                      <span style={{ fontSize: 14, fontWeight: 800, color: '#0F5132', minWidth: 18, textAlign: 'center' }}>
                        {qty}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase ${product.name}`}
                        onClick={() => handleSetQty(product.id, qty + 1)}
                        style={{ padding: 4, color: '#0F5132', cursor: 'pointer', background: 'transparent', border: 'none' }}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* 4. Sample Demo Reviews Section */}
      <section className="card" style={{ padding: 22, borderRadius: 'var(--radius-xl)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 800, margin: '0 0 2px' }}>Sample Customer Reviews (Demo Data)</h2>
            <p style={{ fontSize: 12.5, color: 'var(--color-text-muted)', margin: 0 }}>
              Illustrative feedback showing how verified pickup reviews appear on QueueLess stores
            </p>
          </div>
          <Badge variant="warning">DEMO REVIEWS</Badge>
        </div>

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
                <span style={{ fontSize: 13.5, fontWeight: 700, color: '#0F172A' }}>{rev.customerName}</span>
                <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{rev.relativeTime}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    size={13}
                    fill={star <= rev.rating ? '#F59E0B' : 'none'}
                    color={star <= rev.rating ? '#F59E0B' : '#CBD5E1'}
                  />
                ))}
              </div>
              <p style={{ margin: 0, fontSize: 13, color: '#334155', lineHeight: 1.45 }}>{rev.comment}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-product-detail-title"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setSelectedProduct(null);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(15, 23, 42, 0.58)',
            backdropFilter: 'blur(6px)',
            padding: 16,
          }}
        >
          <button
            type="button"
            aria-label="Close product details"
            tabIndex={-1}
            onClick={() => setSelectedProduct(null)}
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
              maxWidth: 460,
              padding: 22,
              borderRadius: 20,
              backgroundColor: '#FFFFFF',
            }}
          >
            <button
              type="button"
              aria-label="Close modal"
              onClick={() => setSelectedProduct(null)}
              style={{
                position: 'absolute',
                top: 14,
                right: 14,
                width: 32,
                height: 32,
                borderRadius: '50%',
                border: '1px solid var(--color-border)',
                backgroundColor: 'var(--color-bg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>

            <div style={{ width: '100%', height: 190, borderRadius: 14, overflow: 'hidden', marginBottom: 14 }}>
              <ProductImage
                product={selectedProduct}
                alt={selectedProduct.name}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <Badge variant="warning">DEMO ITEM</Badge>
              <Badge variant="neutral">{DEMO_CATEGORY_LABELS[selectedProduct.category]}</Badge>
            </div>

            <h3 id="demo-product-detail-title" style={{ fontSize: 20, fontWeight: 800, margin: '0 0 6px' }}>
              {selectedProduct.name}
            </h3>
            <p style={{ fontSize: 13.5, color: 'var(--color-text-muted)', lineHeight: 1.5, margin: '0 0 14px' }}>
              {selectedProduct.description}
            </p>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--color-primary)' }}>
                  {formatCurrency(selectedProduct.price)}
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{selectedProduct.unitLabel}</div>
              </div>
              <Badge variant="success">In Stock · ~{selectedProduct.prepMinutes}m prep</Badge>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <Button variant="outline" onClick={() => setSelectedProduct(null)} style={{ flex: 1 }}>
                Close
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  handleAdd(selectedProduct);
                  setSelectedProduct(null);
                }}
                icon={<ShoppingCart size={15} />}
                style={{ flex: 1.5 }}
              >
                Add to Demo Cart
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
