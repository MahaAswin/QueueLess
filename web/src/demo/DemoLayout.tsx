import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Store,
  ShoppingCart,
  Receipt,
  LogOut,
  Sparkles,
  LayoutDashboard,
  Package,
  Clock,
  Users,
  RotateCcw,
  Star,
  UserCheck,
  ArrowLeft,
} from 'lucide-react';
import { QueueLessLogo } from '../components/ui/QueueLessLogo';
import { DEMO_STATE_EVENT, demoService } from './demoService';
import { useAlert } from '../context/AlertContext';

export const DemoLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { showConfirm } = useAlert();
  const isMerchantMode = location.pathname.startsWith('/demo/merchant');

  const [cartCount, setCartCount] = useState<number>(() => demoService.getCartCount());
  const [ordersCount, setOrdersCount] = useState<number>(() => demoService.getOrders().length);
  const [pendingOrdersCount, setPendingOrdersCount] = useState<number>(
    () => demoService.getOrders().filter((o) => o.status === 'PLACED').length
  );
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      setCartCount(demoService.getCartCount());
      const allOrders = demoService.getOrders();
      setOrdersCount(allOrders.length);
      setPendingOrdersCount(allOrders.filter((o) => o.status === 'PLACED').length);
    };
    sync();
    window.addEventListener(DEMO_STATE_EVENT, sync);
    return () => {
      window.removeEventListener(DEMO_STATE_EVENT, sync);
    };
  }, []);

  const handleResetDemo = () => {
    showConfirm({
      type: 'warning',
      title: 'Reset Demo Sandbox?',
      message: 'Restore all demo orders, pickup slots, products, reviews, and cart back to the original sample data.',
      hint: 'Only simulated Demo Mode data in this browser session will be reset.',
      confirmLabel: 'Reset Demo',
      cancelLabel: 'Keep Current',
      onConfirm: () => {
        demoService.resetAllDemoData();
        setResetMessage('Demo state restored to original sample data.');
        window.setTimeout(() => setResetMessage(null), 3500);
      },
    });
  };

  const handleExitDemo = () => {
    navigate('/');
  };

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--color-bg)', display: 'flex', flexDirection: 'column' }}>
      {/* Persistent Unobtrusive Demo Banner */}
      <div
        role="status"
        style={{
          backgroundColor: '#0B3D26',
          color: '#FFFFFF',
          padding: '7px 14px',
          paddingTop: 'calc(7px + var(--safe-top, 0px))',
          fontSize: 12.5,
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          flexWrap: 'wrap',
          textAlign: 'center',
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Sparkles size={14} color="#86EFAC" style={{ flexShrink: 0 }} />
          <span>
            DEMO MODE ({isMerchantMode ? 'Shop Owner View' : 'Customer View'}) — All actions &amp; data are simulated locally. No real orders or payments.
          </span>
        </div>
      </div>

      {/* Top Demo Navigation Header */}
      <header
        className="glass-header"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 40,
          padding: '10px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleBack}
            aria-label="Go back"
            title="Go back"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 34,
              height: 34,
              borderRadius: 'var(--radius-md)',
              backgroundColor: '#FFFFFF',
              border: '1px solid var(--color-border)',
              color: 'var(--color-primary)',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <ArrowLeft size={16} />
          </button>

          <NavLink
            to={isMerchantMode ? '/demo/merchant' : '/demo'}
            style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <QueueLessLogo size="sm" subtitle="INTERACTIVE DEMO" />
          </NavLink>

          {/* Two-Sided Role Switcher */}
          <div
            role="group"
            aria-label="Switch Demo Perspective"
            style={{
              display: 'inline-flex',
              padding: 3,
              borderRadius: 'var(--radius-full)',
              backgroundColor: '#F3ECE0',
              border: '1px solid var(--color-border)',
              gap: 2,
            }}
          >
            <button
              type="button"
              onClick={() => navigate('/demo')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '5px 12px',
                borderRadius: 'var(--radius-full)',
                fontSize: 12.5,
                fontWeight: 700,
                backgroundColor: !isMerchantMode ? 'var(--color-primary)' : 'transparent',
                color: !isMerchantMode ? '#FFFFFF' : 'var(--color-text-muted)',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              <UserCheck size={13} />
              <span>Customer Demo</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/demo/merchant')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '5px 12px',
                borderRadius: 'var(--radius-full)',
                fontSize: 12.5,
                fontWeight: 700,
                backgroundColor: isMerchantMode ? 'var(--color-primary)' : 'transparent',
                color: isMerchantMode ? '#FFFFFF' : 'var(--color-text-muted)',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              <Store size={13} />
              <span>Shop Owner Demo</span>
              {pendingOrdersCount > 0 && (
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 800,
                    padding: '1px 6px',
                    borderRadius: 9999,
                    backgroundColor: isMerchantMode ? '#86EFAC' : '#FEF3C7',
                    color: isMerchantMode ? '#0F5132' : '#92400E',
                  }}
                >
                  {pendingOrdersCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Desktop Sub-Navigation + Reset + Exit */}
        <nav style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {!isMerchantMode ? (
            <>
              <NavLink
                to="/demo"
                end
                className="demo-desktop-link"
                style={({ isActive }) => ({
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 11px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: 13,
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: isActive ? 'var(--color-primary)' : 'var(--color-text-muted)',
                  backgroundColor: isActive ? 'var(--color-tint)' : 'transparent',
                })}
              >
                <Store size={15} />
                <span>Shop</span>
              </NavLink>

              <NavLink
                to="/demo/orders"
                className="demo-desktop-link"
                style={({ isActive }) => ({
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 11px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: 13,
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: isActive ? 'var(--color-primary)' : 'var(--color-text-muted)',
                  backgroundColor: isActive ? 'var(--color-tint)' : 'transparent',
                })}
              >
                <Receipt size={15} />
                <span>Orders{ordersCount > 0 ? ` (${ordersCount})` : ''}</span>
              </NavLink>

              <NavLink
                to="/demo/cart"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 11px',
                  borderRadius: 'var(--radius-full)',
                  backgroundColor: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  color: 'var(--color-primary)',
                  fontSize: 13,
                  fontWeight: 700,
                  textDecoration: 'none',
                }}
                aria-label="Demo Cart"
              >
                <ShoppingCart size={16} />
                <span>{cartCount}</span>
              </NavLink>
            </>
          ) : (
            <>
              {[
                { to: '/demo/merchant', label: 'Dashboard', icon: LayoutDashboard, end: true },
                { to: '/demo/merchant/orders', label: `Orders${pendingOrdersCount ? ` (${pendingOrdersCount})` : ''}`, icon: Receipt },
                { to: '/demo/merchant/slots', label: 'Time Slots', icon: Clock },
                { to: '/demo/merchant/queue', label: 'Queue', icon: Users },
                { to: '/demo/merchant/products', label: 'Products', icon: Package },
                { to: '/demo/merchant/feedback', label: 'Reviews & Loyalty', icon: Star },
                { to: '/demo/merchant/profile', label: 'Shop Profile', icon: Store },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className="demo-desktop-link"
                    style={({ isActive }) => ({
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-md)',
                      fontSize: 12.5,
                      fontWeight: 600,
                      textDecoration: 'none',
                      color: isActive ? 'var(--color-primary)' : 'var(--color-text-muted)',
                      backgroundColor: isActive ? 'var(--color-tint)' : 'transparent',
                    })}
                  >
                    <Icon size={14} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </>
          )}

          <button
            type="button"
            onClick={handleResetDemo}
            title="Reset all demo data to initial sample state"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '6px 11px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: '#FFFBEB',
              border: '1px solid #FCD34D',
              color: '#92400E',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <RotateCcw size={14} />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={handleExitDemo}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '6px 11px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: '#FFFFFF',
              border: '1px solid var(--color-border)',
              color: 'var(--color-text-main)',
              fontSize: 12.5,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <LogOut size={14} />
            <span>Exit</span>
          </button>
        </nav>
      </header>

      {/* Mobile Horizontal Quick Tabs for Merchant Mode */}
      {isMerchantMode && (
        <div
          className="demo-mobile-merchant-tabs"
          style={{
            display: 'none',
            gap: 8,
            overflowX: 'auto',
            WebkitOverflowScrolling: 'touch',
            padding: '10px 14px',
            backgroundColor: '#FFFFFF',
            borderBottom: '1px solid var(--color-border)',
          }}
        >
          {[
            { to: '/demo/merchant', label: 'Overview', end: true },
            { to: '/demo/merchant/orders', label: `Orders (${pendingOrdersCount})` },
            { to: '/demo/merchant/slots', label: 'Time Slots' },
            { to: '/demo/merchant/queue', label: 'Queue' },
            { to: '/demo/merchant/products', label: 'Products' },
            { to: '/demo/merchant/feedback', label: 'Reviews' },
            { to: '/demo/merchant/profile', label: 'Profile' },
          ].map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              style={({ isActive }) => ({
                padding: '6px 12px',
                borderRadius: 'var(--radius-full)',
                fontSize: 12.5,
                fontWeight: 700,
                whiteSpace: 'nowrap',
                textDecoration: 'none',
                backgroundColor: isActive ? 'var(--color-primary)' : 'var(--color-bg)',
                color: isActive ? '#FFFFFF' : 'var(--color-text-muted)',
                border: '1px solid var(--color-border)',
              })}
            >
              {tab.label}
            </NavLink>
          ))}
        </div>
      )}

      {resetMessage && (
        <div
          style={{
            margin: '12px auto 0',
            padding: '8px 16px',
            borderRadius: 9999,
            backgroundColor: '#ECFDF5',
            border: '1px solid #BBF7D0',
            color: '#0F5132',
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          {resetMessage}
        </div>
      )}

      {/* Demo Page Content */}
      <main
        className="app-content"
        style={{
          flex: 1,
          width: '100%',
          maxWidth: 1240,
          margin: '0 auto',
          padding: '22px 16px calc(88px + var(--safe-bottom, 0px))',
        }}
      >
        <Outlet />
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav" aria-label="Demo Mobile Navigation">
        {!isMerchantMode ? (
          <>
            <NavLink to="/demo" end className={({ isActive }) => `mobile-bottom-nav-item ${isActive ? 'active' : ''}`}>
              {({ isActive }) => (
                <>
                  <div className={`mobile-bottom-nav-icon-wrap ${isActive ? 'active' : ''}`}>
                    <Store size={20} strokeWidth={isActive ? 2.3 : 1.9} />
                  </div>
                  <span className="mobile-bottom-nav-label">Shop</span>
                </>
              )}
            </NavLink>
            <NavLink to="/demo/cart" className={({ isActive }) => `mobile-bottom-nav-item ${isActive ? 'active' : ''}`}>
              {({ isActive }) => (
                <>
                  <div className={`mobile-bottom-nav-icon-wrap ${isActive ? 'active' : ''}`}>
                    <ShoppingCart size={20} strokeWidth={isActive ? 2.3 : 1.9} />
                    {cartCount > 0 && <span className="mobile-cart-badge">{cartCount}</span>}
                  </div>
                  <span className="mobile-bottom-nav-label">Cart</span>
                </>
              )}
            </NavLink>
            <NavLink to="/demo/orders" className={({ isActive }) => `mobile-bottom-nav-item ${isActive ? 'active' : ''}`}>
              {({ isActive }) => (
                <>
                  <div className={`mobile-bottom-nav-icon-wrap ${isActive ? 'active' : ''}`}>
                    <Receipt size={20} strokeWidth={isActive ? 2.3 : 1.9} />
                  </div>
                  <span className="mobile-bottom-nav-label">Orders</span>
                </>
              )}
            </NavLink>
            <button
              type="button"
              onClick={() => navigate('/demo/merchant')}
              className="mobile-bottom-nav-item"
              style={{ background: 'none', border: 'none' }}
            >
              <div className="mobile-bottom-nav-icon-wrap">
                <LayoutDashboard size={20} strokeWidth={1.9} />
              </div>
              <span className="mobile-bottom-nav-label">Merchant</span>
            </button>
          </>
        ) : (
          <>
            <NavLink to="/demo/merchant" end className={({ isActive }) => `mobile-bottom-nav-item ${isActive ? 'active' : ''}`}>
              {({ isActive }) => (
                <>
                  <div className={`mobile-bottom-nav-icon-wrap ${isActive ? 'active' : ''}`}>
                    <LayoutDashboard size={20} strokeWidth={isActive ? 2.3 : 1.9} />
                  </div>
                  <span className="mobile-bottom-nav-label">Home</span>
                </>
              )}
            </NavLink>
            <NavLink to="/demo/merchant/orders" className={({ isActive }) => `mobile-bottom-nav-item ${isActive ? 'active' : ''}`}>
              {({ isActive }) => (
                <>
                  <div className={`mobile-bottom-nav-icon-wrap ${isActive ? 'active' : ''}`}>
                    <Receipt size={20} strokeWidth={isActive ? 2.3 : 1.9} />
                    {pendingOrdersCount > 0 && <span className="mobile-cart-badge">{pendingOrdersCount}</span>}
                  </div>
                  <span className="mobile-bottom-nav-label">Orders</span>
                </>
              )}
            </NavLink>
            <NavLink to="/demo/merchant/slots" className={({ isActive }) => `mobile-bottom-nav-item ${isActive ? 'active' : ''}`}>
              {({ isActive }) => (
                <>
                  <div className={`mobile-bottom-nav-icon-wrap ${isActive ? 'active' : ''}`}>
                    <Clock size={20} strokeWidth={isActive ? 2.3 : 1.9} />
                  </div>
                  <span className="mobile-bottom-nav-label">Slots</span>
                </>
              )}
            </NavLink>
            <button
              type="button"
              onClick={() => navigate('/demo')}
              className="mobile-bottom-nav-item"
              style={{ background: 'none', border: 'none' }}
            >
              <div className="mobile-bottom-nav-icon-wrap">
                <UserCheck size={20} strokeWidth={1.9} />
              </div>
              <span className="mobile-bottom-nav-label">Customer</span>
            </button>
          </>
        )}
      </nav>

      <style>{`
        @media (max-width: 900px) {
          .demo-desktop-link {
            display: none !important;
          }
          .demo-mobile-merchant-tabs {
            display: flex !important;
          }
        }
      `}</style>
    </div>
  );
};
