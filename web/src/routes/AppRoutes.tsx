import React, { Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';

const lazyNamed = <T extends Record<string, React.ComponentType<any>>>(
  loader: () => Promise<T>,
  exportName: keyof T
) => React.lazy(() => loader().then((module) => ({ default: module[exportName] })));

// Layouts
const AuthLayout = lazyNamed(() => import('../layouts/AuthLayout'), 'AuthLayout');
const CustomerLayout = lazyNamed(() => import('../layouts/CustomerLayout'), 'CustomerLayout');
const ShopOwnerLayout = lazyNamed(() => import('../layouts/ShopOwnerLayout'), 'ShopOwnerLayout');
const AdminLayout = lazyNamed(() => import('../layouts/AdminLayout'), 'AdminLayout');

// Auth Pages
const LoginPage = lazyNamed(() => import('../pages/auth/LoginPage'), 'LoginPage');
const RegisterPage = lazyNamed(() => import('../pages/auth/RegisterPage'), 'RegisterPage');

// Customer Pages
const CustomerHomePage = lazyNamed(() => import('../pages/customer/CustomerHomePage'), 'CustomerHomePage');
const CustomerShopsPage = lazyNamed(() => import('../pages/customer/CustomerShopsPage'), 'CustomerShopsPage');
const ShopDetailsPage = lazyNamed(() => import('../pages/customer/ShopDetailsPage'), 'ShopDetailsPage');
const CustomerCartPage = lazyNamed(() => import('../pages/customer/CustomerCartPage'), 'CustomerCartPage');
const CustomerCheckoutPage = lazyNamed(() => import('../pages/customer/CustomerCheckoutPage'), 'CustomerCheckoutPage');
const CustomerOrdersPage = lazyNamed(() => import('../pages/customer/CustomerOrdersPage'), 'CustomerOrdersPage');
const OrderDetailPage = lazyNamed(() => import('../pages/customer/OrderDetailPage'), 'OrderDetailPage');
const CustomerProfilePage = lazyNamed(() => import('../pages/customer/CustomerProfilePage'), 'CustomerProfilePage');
const CustomerNotificationsPage = lazyNamed(() => import('../pages/customer/CustomerNotificationsPage'), 'CustomerNotificationsPage');
const CustomerComplaintsPage = lazyNamed(() => import('../pages/customer/CustomerComplaintsPage'), 'CustomerComplaintsPage');

// Shop Owner Pages
const ShopDashboard = lazyNamed(() => import('../pages/shop/ShopDashboard'), 'ShopDashboard');
const ShopOrdersPage = lazyNamed(() => import('../pages/shop/ShopOrdersPage'), 'ShopOrdersPage');
const ShopOrderDetailPage = lazyNamed(() => import('../pages/shop/ShopOrderDetailPage'), 'ShopOrderDetailPage');
const ShopProductsPage = lazyNamed(() => import('../pages/shop/ShopProductsPage'), 'ShopProductsPage');
const ShopPickupSlotsPage = lazyNamed(() => import('../pages/shop/ShopPickupSlotsPage'), 'ShopPickupSlotsPage');
const ShopPickupVerificationPage = lazyNamed(() => import('../pages/shop/ShopPickupVerificationPage'), 'ShopPickupVerificationPage');
const ShopComplaintsPage = lazyNamed(() => import('../pages/shop/ShopComplaintsPage'), 'ShopComplaintsPage');
const ShopProfilePage = lazyNamed(() => import('../pages/shop/ShopProfilePage'), 'ShopProfilePage');
const ShopNotificationsPage = lazyNamed(() => import('../pages/shop/ShopNotificationsPage'), 'ShopNotificationsPage');

// Admin Pages
const AdminDashboard = lazyNamed(() => import('../pages/admin/AdminDashboard'), 'AdminDashboard');
const AdminUsersPage = lazyNamed(() => import('../pages/admin/AdminUsersPage'), 'AdminUsersPage');
const AdminShopsPage = lazyNamed(() => import('../pages/admin/AdminShopsPage'), 'AdminShopsPage');
const AdminOrdersPage = lazyNamed(() => import('../pages/admin/AdminOrdersPage'), 'AdminOrdersPage');
const AdminOrderDetailPage = lazyNamed(() => import('../pages/admin/AdminOrderDetailPage'), 'AdminOrderDetailPage');
const AdminComplaintsPage = lazyNamed(() => import('../pages/admin/AdminComplaintsPage'), 'AdminComplaintsPage');
const AdminComplaintDetailPage = lazyNamed(() => import('../pages/admin/AdminComplaintDetailPage'), 'AdminComplaintDetailPage');
const AdminReportsPage = lazyNamed(() => import('../pages/admin/AdminReportsPage'), 'AdminReportsPage');
const AdminSettingsPage = lazyNamed(() => import('../pages/admin/AdminSettingsPage'), 'AdminSettingsPage');
const AdminSuspensionsPage = lazyNamed(() => import('../pages/admin/AdminSuspensionsPage'), 'AdminSuspensionsPage');
const AdminRevenuePage = lazyNamed(() => import('../pages/admin/AdminRevenuePage'), 'AdminRevenuePage');
const AdminPoliciesPage = lazyNamed(() => import('../pages/admin/AdminPoliciesPage'), 'AdminPoliciesPage');
const AdminTermsPage = lazyNamed(() => import('../pages/admin/AdminTermsPage'), 'AdminTermsPage');
const AdminAuditLogsPage = lazyNamed(() => import('../pages/admin/AdminAuditLogsPage'), 'AdminAuditLogsPage');

// Shared Error & Legal Pages
const ForbiddenPage = lazyNamed(() => import('../pages/shared/ForbiddenPage'), 'ForbiddenPage');
const NotFoundPage = lazyNamed(() => import('../pages/shared/NotFoundPage'), 'NotFoundPage');
const LandingHeroPage = lazyNamed(() => import('../pages/LandingHeroPage'), 'LandingHeroPage');

// Public No-Sign-In Demo Experience
const DemoLayout = lazyNamed(() => import('../demo/DemoLayout'), 'DemoLayout');
const DemoShopPage = lazyNamed(() => import('../demo/DemoShopPage'), 'DemoShopPage');
const DemoCartPage = lazyNamed(() => import('../demo/DemoCartPage'), 'DemoCartPage');
const DemoCheckoutPage = lazyNamed(() => import('../demo/DemoCheckoutPage'), 'DemoCheckoutPage');
const DemoOrdersPage = lazyNamed(() => import('../demo/DemoOrdersPage'), 'DemoOrdersPage');
const DemoMerchantDashboardPage = lazyNamed(() => import('../demo/merchant/DemoMerchantDashboardPage'), 'DemoMerchantDashboardPage');
const DemoMerchantOrdersPage = lazyNamed(() => import('../demo/merchant/DemoMerchantOrdersPage'), 'DemoMerchantOrdersPage');
const DemoMerchantSlotsPage = lazyNamed(() => import('../demo/merchant/DemoMerchantSlotsPage'), 'DemoMerchantSlotsPage');
const DemoMerchantQueuePage = lazyNamed(() => import('../demo/merchant/DemoMerchantQueuePage'), 'DemoMerchantQueuePage');
const DemoMerchantProductsPage = lazyNamed(() => import('../demo/merchant/DemoMerchantProductsPage'), 'DemoMerchantProductsPage');
const DemoMerchantFeedbackPage = lazyNamed(() => import('../demo/merchant/DemoMerchantFeedbackPage'), 'DemoMerchantFeedbackPage');
const DemoMerchantProfilePage = lazyNamed(() => import('../demo/merchant/DemoMerchantProfilePage'), 'DemoMerchantProfilePage');
const TermsPage = lazyNamed(() => import('../pages/legal/PolicyPages'), 'TermsPage');
const PrivacyPolicyPage = lazyNamed(() => import('../pages/legal/PolicyPages'), 'PrivacyPolicyPage');
const BrokeragePolicyPage = lazyNamed(() => import('../pages/legal/PolicyPages'), 'BrokeragePolicyPage');
const ShopOwnerAgreementPage = lazyNamed(() => import('../pages/legal/PolicyPages'), 'ShopOwnerAgreementPage');

const RouteLoader: React.FC = () => (
  <div
    style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: '#64748B',
      fontSize: 14,
      fontWeight: 600,
    }}
  >
    Loading...
  </div>
);

export const AppRoutes: React.FC = () => {
  return (
    <Suspense fallback={<RouteLoader />}>
      <Routes>
      {/* Root Path: Always render Landing / Home page (includes Go to Dashboard when signed in) */}
      <Route path="/" element={<LandingHeroPage />} />

      {/* Public Auth Routes */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      {/* Public Legal & Policy Routes */}
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/privacy" element={<PrivacyPolicyPage />} />
      <Route path="/brokerage-policy" element={<BrokeragePolicyPage />} />
      <Route path="/shop-owner-agreement" element={<ShopOwnerAgreementPage />} />

      {/* Public No-Sign-In Demo Experience */}
      <Route path="/demo" element={<DemoLayout />}>
        <Route index element={<DemoShopPage />} />
        <Route path="shop" element={<DemoShopPage />} />
        <Route path="cart" element={<DemoCartPage />} />
        <Route path="checkout" element={<DemoCheckoutPage />} />
        <Route path="orders" element={<DemoOrdersPage />} />
        <Route path="orders/:orderId" element={<DemoOrdersPage />} />
        <Route path="merchant" element={<DemoMerchantDashboardPage />} />
        <Route path="merchant/orders" element={<DemoMerchantOrdersPage />} />
        <Route path="merchant/slots" element={<DemoMerchantSlotsPage />} />
        <Route path="merchant/queue" element={<DemoMerchantQueuePage />} />
        <Route path="merchant/products" element={<DemoMerchantProductsPage />} />
        <Route path="merchant/feedback" element={<DemoMerchantFeedbackPage />} />
        <Route path="merchant/profile" element={<DemoMerchantProfilePage />} />
      </Route>

      {/* Protected Customer Routes */}
      <Route element={<ProtectedRoute allowedRoles={['CUSTOMER']} />}>
        <Route path="/customer" element={<CustomerLayout />}>
          <Route index element={<CustomerHomePage />} />
          <Route path="shops" element={<CustomerShopsPage />} />
          <Route path="shops/:shopId" element={<ShopDetailsPage />} />
          <Route path="shop/:id" element={<ShopDetailsPage />} />
          <Route path="cart" element={<CustomerCartPage />} />
          <Route path="checkout" element={<CustomerCheckoutPage />} />
          <Route path="orders" element={<CustomerOrdersPage />} />
          <Route path="orders/:id" element={<OrderDetailPage />} />
          <Route path="profile" element={<CustomerProfilePage />} />
          <Route path="profile/notifications" element={<CustomerNotificationsPage />} />
          <Route path="profile/complaints" element={<CustomerComplaintsPage />} />
        </Route>
      </Route>

      {/* Protected Shop Owner Routes */}
      <Route element={<ProtectedRoute allowedRoles={['SHOP_OWNER']} />}>
        <Route path="/shop-owner" element={<ShopOwnerLayout />}>
          <Route index element={<ShopDashboard />} />
          <Route path="orders" element={<ShopOrdersPage />} />
          <Route path="orders/:id" element={<ShopOrderDetailPage />} />
          <Route path="products" element={<ShopProductsPage />} />
          <Route path="pickup-slots" element={<ShopPickupSlotsPage />} />
          <Route path="pickup-verification" element={<ShopPickupVerificationPage />} />
          <Route path="qr-pickup" element={<Navigate to="/shop-owner/pickup-verification" replace />} />
          <Route path="complaints" element={<ShopComplaintsPage />} />
          <Route path="profile" element={<ShopProfilePage />} />
          <Route path="notifications" element={<ShopNotificationsPage />} />
        </Route>

        {/* Backward Compatibility Alias for /shop */}
        <Route path="/shop" element={<Navigate to="/shop-owner" replace />} />
        <Route path="/shop/*" element={<Navigate to="/shop-owner" replace />} />
      </Route>

      {/* Protected Admin Routes */}
      <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="suspensions" element={<AdminSuspensionsPage />} />
          <Route path="revenue" element={<AdminRevenuePage />} />
          <Route path="policies" element={<AdminPoliciesPage />} />
          <Route path="terms" element={<AdminTermsPage />} />
          <Route path="audit-logs" element={<AdminAuditLogsPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="shops" element={<AdminShopsPage />} />
          <Route path="orders" element={<AdminOrdersPage />} />
          <Route path="orders/:id" element={<AdminOrderDetailPage />} />
          <Route path="complaints" element={<AdminComplaintsPage />} />
          <Route path="complaints/:id" element={<AdminComplaintDetailPage />} />
          <Route path="reports" element={<AdminReportsPage />} />
          <Route path="analytics" element={<Navigate to="/admin/reports" replace />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>
      </Route>


      {/* Error & Fallback Routes */}
      <Route path="/forbidden" element={<ForbiddenPage />} />
      <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
};
