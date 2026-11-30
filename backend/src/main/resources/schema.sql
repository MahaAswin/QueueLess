-- QueueLess Database Schema Initialization / Migration Script
-- Safe idempotent DDL updates for existing tables

-- 1. Users Table Migrations
ALTER TABLE IF EXISTS users ADD COLUMN IF NOT EXISTS valid_complaint_count INTEGER DEFAULT 0;
UPDATE users SET valid_complaint_count = 0 WHERE valid_complaint_count IS NULL;
ALTER TABLE IF EXISTS users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT FALSE;
ALTER TABLE IF EXISTS users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMP WITH TIME ZONE;
-- Seeded admin is verified with current timestamp for full access
UPDATE users SET email_verified = TRUE, email_verified_at = CURRENT_TIMESTAMP WHERE role = 'ADMIN';
-- Backfill existing verified users who don't have a timestamp yet with current timestamp (granting initial 30 days)
UPDATE users SET email_verified_at = CURRENT_TIMESTAMP WHERE email_verified = TRUE AND email_verified_at IS NULL;

-- 2. Orders Table Migrations
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS hidden_for_customer BOOLEAN DEFAULT FALSE;
UPDATE orders SET hidden_for_customer = FALSE WHERE hidden_for_customer IS NULL;

-- 3. Shops Table Migrations for Latitude/Longitude and Owner KYC Fields
ALTER TABLE IF EXISTS shops ALTER COLUMN latitude DROP NOT NULL;
ALTER TABLE IF EXISTS shops ALTER COLUMN longitude DROP NOT NULL;
ALTER TABLE IF EXISTS shops ADD COLUMN IF NOT EXISTS owner_aadhaar_number VARCHAR(255);
ALTER TABLE IF EXISTS shops ADD COLUMN IF NOT EXISTS owner_aadhaar_image_url TEXT;
ALTER TABLE IF EXISTS shops ADD COLUMN IF NOT EXISTS owner_pan_number VARCHAR(255);
ALTER TABLE IF EXISTS shops ADD COLUMN IF NOT EXISTS owner_pan_image_url TEXT;
ALTER TABLE IF EXISTS shops ADD COLUMN IF NOT EXISTS owner_photo_url TEXT;
ALTER TABLE IF EXISTS shops ADD COLUMN IF NOT EXISTS owner_name VARCHAR(255);
ALTER TABLE IF EXISTS shops ADD COLUMN IF NOT EXISTS email VARCHAR(255);

-- 4. Email OTP Verification Table
CREATE TABLE IF NOT EXISTS email_otps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL,
    otp_hash VARCHAR(255) NOT NULL,
    purpose VARCHAR(50) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    failed_attempts INTEGER NOT NULL DEFAULT 0,
    resend_cooldown_until TIMESTAMP WITH TIME ZONE NOT NULL,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_email_otps_email_purpose ON email_otps(email, purpose);
CREATE INDEX IF NOT EXISTS idx_email_otps_expires ON email_otps(expires_at);

-- 5. Extended Suspension & Terms Columns on Users and Shops
ALTER TABLE IF EXISTS users ADD COLUMN IF NOT EXISTS suspension_count INTEGER DEFAULT 0;
UPDATE users SET suspension_count = 0 WHERE suspension_count IS NULL;
ALTER TABLE IF EXISTS users ADD COLUMN IF NOT EXISTS terms_accepted_version VARCHAR(50);
ALTER TABLE IF EXISTS users ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE IF EXISTS shops ADD COLUMN IF NOT EXISTS suspension_count INTEGER DEFAULT 0;
UPDATE shops SET suspension_count = 0 WHERE suspension_count IS NULL;

-- 6. Extended Brokerage & Net Earning Snapshots on Orders
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS customer_brokerage_rate NUMERIC(5,2) DEFAULT 0.50;
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS customer_brokerage_amount NUMERIC(10,2) DEFAULT 0.00;
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS shop_brokerage_rate NUMERIC(5,2) DEFAULT 1.00;
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS shop_brokerage_amount NUMERIC(10,2) DEFAULT 0.00;
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS net_shop_earnings NUMERIC(10,2) DEFAULT 0.00;

-- 7. Suspension Records Table
CREATE TABLE IF NOT EXISTS suspension_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id UUID NOT NULL,
    account_type VARCHAR(50) NOT NULL,
    account_name VARCHAR(255),
    account_email VARCHAR(255),
    suspension_reason TEXT NOT NULL,
    suspension_count INTEGER NOT NULL,
    base_recovery_fee NUMERIC(10,2) NOT NULL,
    calculated_recovery_amount NUMERIC(10,2) NOT NULL,
    suspended_by_admin_id UUID,
    payment_status VARCHAR(50) NOT NULL DEFAULT 'UNPAID',
    reactivation_status VARCHAR(50) NOT NULL DEFAULT 'SUSPENDED',
    payment_reference VARCHAR(255),
    payment_verified_at TIMESTAMP WITH TIME ZONE,
    reactivated_at TIMESTAMP WITH TIME ZONE,
    reactivated_by_admin_id UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_susp_account ON suspension_records(account_id);
CREATE INDEX IF NOT EXISTS idx_susp_account_type ON suspension_records(account_type);
CREATE INDEX IF NOT EXISTS idx_susp_payment_status ON suspension_records(payment_status);
CREATE INDEX IF NOT EXISTS idx_susp_reactivation_status ON suspension_records(reactivation_status);

-- 8. Policy Configurations Table
CREATE TABLE IF NOT EXISTS policy_configurations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    policy_type VARCHAR(50) NOT NULL,
    target_role VARCHAR(50) NOT NULL,
    version_number INTEGER NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'DRAFT',
    previous_value NUMERIC(10,2),
    new_value NUMERIC(10,2) NOT NULL,
    effective_at TIMESTAMP WITH TIME ZONE NOT NULL,
    mandatory_reason TEXT NOT NULL,
    created_by_admin_id UUID,
    published_by_admin_id UUID,
    cancelled_by_admin_id UUID,
    executed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_policy_type_status ON policy_configurations(policy_type, status);
CREATE INDEX IF NOT EXISTS idx_policy_effective_at ON policy_configurations(effective_at);

-- 9. Financial Transactions Table
CREATE TABLE IF NOT EXISTS financial_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_type VARCHAR(50) NOT NULL,
    order_id UUID,
    suspension_record_id UUID,
    customer_id UUID,
    shop_id UUID,
    gross_amount NUMERIC(12,2) NOT NULL,
    customer_brokerage_rate NUMERIC(5,2),
    customer_brokerage_amount NUMERIC(10,2) DEFAULT 0.00,
    shop_brokerage_rate NUMERIC(5,2),
    shop_brokerage_amount NUMERIC(10,2) DEFAULT 0.00,
    total_brokerage_amount NUMERIC(10,2) DEFAULT 0.00,
    recovery_amount NUMERIC(10,2) DEFAULT 0.00,
    payment_reference VARCHAR(255),
    payment_status VARCHAR(50) NOT NULL DEFAULT 'PAID',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_txn_type ON financial_transactions(transaction_type);
CREATE INDEX IF NOT EXISTS idx_txn_order_id ON financial_transactions(order_id);
CREATE INDEX IF NOT EXISTS idx_txn_customer_id ON financial_transactions(customer_id);
CREATE INDEX IF NOT EXISTS idx_txn_shop_id ON financial_transactions(shop_id);

-- 10. Terms and Conditions Table
CREATE TABLE IF NOT EXISTS terms_and_conditions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_role VARCHAR(50) NOT NULL,
    version_number INTEGER NOT NULL,
    title VARCHAR(255) NOT NULL,
    content_html TEXT NOT NULL,
    summary_of_changes TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'DRAFT',
    published_at TIMESTAMP WITH TIME ZONE,
    published_by_admin_id UUID,
    requires_reacceptance BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_terms_role_status ON terms_and_conditions(target_role, status);

-- 11. Terms Acceptances Table
CREATE TABLE IF NOT EXISTS terms_acceptances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    target_role VARCHAR(50) NOT NULL,
    terms_id UUID NOT NULL,
    terms_version INTEGER NOT NULL,
    accepted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    ip_address VARCHAR(100),
    user_agent TEXT
);
CREATE INDEX IF NOT EXISTS idx_accept_user_role ON terms_acceptances(user_id, target_role);

-- 12. Admin Audit Logs Table
CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID,
    admin_email VARCHAR(255),
    action_type VARCHAR(50) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id VARCHAR(255) NOT NULL,
    previous_value TEXT,
    new_value TEXT,
    reason TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_admin_id ON admin_audit_logs(admin_id);
CREATE INDEX IF NOT EXISTS idx_audit_action_type ON admin_audit_logs(action_type);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON admin_audit_logs(entity_type, entity_id);

-- 13. Cashfree Brokerage Payment Records Table
CREATE TABLE IF NOT EXISTS payment_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL,
    account_id UUID NOT NULL,
    account_type VARCHAR(50) NOT NULL,
    brokerage_rate NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    brokerage_amount NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    gateway_order_id VARCHAR(255) NOT NULL,
    gateway_payment_id VARCHAR(255),
    payment_session_id VARCHAR(500),
    status VARCHAR(50) NOT NULL DEFAULT 'CREATED',
    refund_status VARCHAR(50) DEFAULT 'NONE',
    refund_amount NUMERIC(10,2) DEFAULT 0.00,
    refund_reference VARCHAR(255),
    refunded_at TIMESTAMP WITH TIME ZONE,
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pay_order_id ON payment_records(order_id);
CREATE INDEX IF NOT EXISTS idx_pay_account_id ON payment_records(account_id);
CREATE INDEX IF NOT EXISTS idx_pay_gateway_order_id ON payment_records(gateway_order_id);
CREATE INDEX IF NOT EXISTS idx_pay_status ON payment_records(status);

-- Extended Brokerage Payment Tracking on Orders
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS customer_brokerage_status VARCHAR(50) DEFAULT 'PENDING';
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS customer_brokerage_paid_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS customer_brokerage_payment_id VARCHAR(255);
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS shop_brokerage_status VARCHAR(50) DEFAULT 'PENDING';
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS shop_brokerage_paid_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS shop_brokerage_payment_id VARCHAR(255);
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS details_unlocked_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS customer_cancellation_refund_amount NUMERIC(10,2) DEFAULT 0.00;
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS customer_cancellation_refund_status VARCHAR(50) DEFAULT 'NONE';
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS customer_cancellation_refund_ref VARCHAR(255);
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS shop_cancellation_refund_amount NUMERIC(10,2) DEFAULT 0.00;
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS shop_cancellation_refund_status VARCHAR(50) DEFAULT 'NONE';
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS shop_cancellation_refund_ref VARCHAR(255);

-- 14. Enum Check Constraints Synchronization
ALTER TABLE IF EXISTS notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE IF EXISTS notifications ADD CONSTRAINT notifications_type_check CHECK (type IN (
    'ORDER_PLACED', 'ORDER_CONFIRMED', 'ORDER_REJECTED', 'ORDER_CANCELLED',
    'PICKUP_SLOT_REQUESTED', 'PICKUP_SLOT_ACCEPTED', 'PICKUP_SLOT_REJECTED',
    'PICKUP_SLOT_COUNTER_PROPOSED', 'PICKUP_SLOT_CUSTOMER_ACCEPTED', 'PICKUP_SLOT_CUSTOMER_REJECTED',
    'ORDER_PREPARING', 'ORDER_READY_FOR_PICKUP', 'ORDER_COLLECTED',
    'COMPLAINT_SUBMITTED', 'COMPLAINT_REVIEWED', 'ACCOUNT_SUSPENDED',
    'ACCOUNT_REINSTATED', 'SHOP_SUSPENDED', 'SHOP_REINSTATED',
    'POLICY_BROKERAGE_UPDATED', 'POLICY_SUSPENSION_FEE_UPDATED',
    'RECOVERY_PAYMENT_INITIATED', 'RECOVERY_PAYMENT_SUCCESSFUL', 'RECOVERY_PAYMENT_FAILED',
    'PERMANENT_BAN', 'TERMS_UPDATED_ACCEPTANCE_REQUIRED',
    'BROKERAGE_PAYMENT_REQUIRED', 'BROKERAGE_PAYMENT_SUCCESSFUL', 'BROKERAGE_PAYMENT_FAILED',
    'DETAILS_UNLOCKED', 'BROKERAGE_REFUND_PROCESSED'
));

ALTER TABLE IF EXISTS orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE IF EXISTS orders ADD CONSTRAINT orders_status_check CHECK (status IN (
    'PENDING', 'AWAITING_BROKERAGE', 'CONFIRMED', 'REJECTED',
    'PREPARING', 'READY_FOR_PICKUP', 'COLLECTED', 'CANCELLED'
));

ALTER TABLE IF EXISTS policy_configurations DROP CONSTRAINT IF EXISTS policy_configurations_policy_type_check;
ALTER TABLE IF EXISTS policy_configurations ADD CONSTRAINT policy_configurations_policy_type_check CHECK (policy_type IN (
    'CUSTOMER_BROKERAGE', 'SHOP_BROKERAGE', 'CUSTOMER_SUSPENSION_FEE', 'SHOP_SUSPENSION_FEE',
    'CUSTOMER_CANCELLATION_REFUND_RATE', 'SHOP_CANCELLATION_REFUND_RATE'
));

ALTER TABLE IF EXISTS users DROP CONSTRAINT IF EXISTS users_account_status_check;
ALTER TABLE IF EXISTS users ADD CONSTRAINT users_account_status_check CHECK (account_status IN (
    'ACTIVE', 'SUSPENDED', 'PERMANENTLY_BANNED'
));

ALTER TABLE IF EXISTS shops DROP CONSTRAINT IF EXISTS shops_status_check;
ALTER TABLE IF EXISTS shops ADD CONSTRAINT shops_status_check CHECK (status IN (
    'PENDING', 'ACTIVE', 'INACTIVE', 'SUSPENDED', 'PERMANENTLY_BANNED'
));
