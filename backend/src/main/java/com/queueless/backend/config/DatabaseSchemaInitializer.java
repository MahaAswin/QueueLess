package com.queueless.backend.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;

@Slf4j
@Component
@Order(1)
public class DatabaseSchemaInitializer implements CommandLineRunner {

    private final JdbcTemplate jdbcTemplate;
    private final DataSource dataSource;

    public DatabaseSchemaInitializer(JdbcTemplate jdbcTemplate, DataSource dataSource) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataSource = dataSource;
    }

    @Override
    public void run(String... args) {
        try (Connection connection = dataSource.getConnection()) {
            String dbName = connection.getMetaData().getDatabaseProductName();
            log.info("Verifying database schema migration for: {}", dbName);

            if (dbName != null && dbName.toLowerCase().contains("postgresql")) {
                // Ensure valid_complaint_count exists with DEFAULT 0 and NOT NULL for existing users
                jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS valid_complaint_count INTEGER DEFAULT 0;");
                jdbcTemplate.execute("UPDATE users SET valid_complaint_count = 0 WHERE valid_complaint_count IS NULL;");
                jdbcTemplate.execute("ALTER TABLE users ALTER COLUMN valid_complaint_count SET DEFAULT 0;");
                jdbcTemplate.execute("ALTER TABLE users ALTER COLUMN valid_complaint_count SET NOT NULL;");
                log.info("PostgreSQL valid_complaint_count schema migration verified successfully.");

                // Ensure hidden_for_customer exists with DEFAULT FALSE and NOT NULL for existing orders
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS hidden_for_customer BOOLEAN DEFAULT FALSE;");
                jdbcTemplate.execute("UPDATE orders SET hidden_for_customer = FALSE WHERE hidden_for_customer IS NULL;");
                jdbcTemplate.execute("ALTER TABLE orders ALTER COLUMN hidden_for_customer SET DEFAULT FALSE;");
                jdbcTemplate.execute("ALTER TABLE orders ALTER COLUMN hidden_for_customer SET NOT NULL;");
                log.info("PostgreSQL hidden_for_customer schema migration verified successfully.");

                // Ensure suspension_count and terms columns on users
                jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS suspension_count INTEGER DEFAULT 0;");
                jdbcTemplate.execute("UPDATE users SET suspension_count = 0 WHERE suspension_count IS NULL;");
                jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_accepted_version VARCHAR(50);");
                jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMP WITH TIME ZONE;");

                // Ensure suspension_count on shops
                jdbcTemplate.execute("ALTER TABLE shops ADD COLUMN IF NOT EXISTS suspension_count INTEGER DEFAULT 0;");
                jdbcTemplate.execute("UPDATE shops SET suspension_count = 0 WHERE suspension_count IS NULL;");

                // Ensure brokerage snapshot columns on orders
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_brokerage_rate NUMERIC(5,2) DEFAULT 0.50;");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_brokerage_amount NUMERIC(10,2) DEFAULT 0.00;");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shop_brokerage_rate NUMERIC(5,2) DEFAULT 1.00;");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shop_brokerage_amount NUMERIC(10,2) DEFAULT 0.00;");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS net_shop_earnings NUMERIC(10,2) DEFAULT 0.00;");

                // Cashfree Brokerage Payment Tracking on Orders
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_brokerage_status VARCHAR(50) DEFAULT 'PENDING';");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_brokerage_paid_at TIMESTAMP WITH TIME ZONE;");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_brokerage_payment_id VARCHAR(255);");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shop_brokerage_status VARCHAR(50) DEFAULT 'PENDING';");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shop_brokerage_paid_at TIMESTAMP WITH TIME ZONE;");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shop_brokerage_payment_id VARCHAR(255);");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS details_unlocked_at TIMESTAMP WITH TIME ZONE;");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_cancellation_refund_amount NUMERIC(10,2) DEFAULT 0.00;");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_cancellation_refund_status VARCHAR(50) DEFAULT 'NONE';");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_cancellation_refund_ref VARCHAR(255);");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shop_cancellation_refund_amount NUMERIC(10,2) DEFAULT 0.00;");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shop_cancellation_refund_status VARCHAR(50) DEFAULT 'NONE';");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shop_cancellation_refund_ref VARCHAR(255);");

                // Ensure payment_records table
                jdbcTemplate.execute("CREATE TABLE IF NOT EXISTS payment_records (" +
                        "id UUID PRIMARY KEY, " +
                        "order_id UUID NOT NULL, " +
                        "account_id UUID NOT NULL, " +
                        "account_type VARCHAR(50) NOT NULL, " +
                        "brokerage_rate NUMERIC(5,2) NOT NULL DEFAULT 0.00, " +
                        "brokerage_amount NUMERIC(10,2) NOT NULL DEFAULT 0.00, " +
                        "gateway_order_id VARCHAR(255) NOT NULL, " +
                        "gateway_payment_id VARCHAR(255), " +
                        "payment_session_id VARCHAR(500), " +
                        "status VARCHAR(50) NOT NULL DEFAULT 'CREATED', " +
                        "refund_status VARCHAR(50) DEFAULT 'NONE', " +
                        "refund_amount NUMERIC(10,2) DEFAULT 0.00, " +
                        "refund_reference VARCHAR(255), " +
                        "refunded_at TIMESTAMP WITH TIME ZONE, " +
                        "verified_at TIMESTAMP WITH TIME ZONE, " +
                        "created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(), " +
                        "updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW());");

                // Synchronize notifications_type_check to include all valid NotificationType enum values
                jdbcTemplate.execute("ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;");
                jdbcTemplate.execute("ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (type IN (" +
                        "'ORDER_PLACED', 'ORDER_CONFIRMED', 'ORDER_REJECTED', 'ORDER_CANCELLED', " +
                        "'PICKUP_SLOT_REQUESTED', 'PICKUP_SLOT_ACCEPTED', 'PICKUP_SLOT_REJECTED', " +
                        "'PICKUP_SLOT_COUNTER_PROPOSED', 'PICKUP_SLOT_CUSTOMER_ACCEPTED', 'PICKUP_SLOT_CUSTOMER_REJECTED', " +
                        "'ORDER_PREPARING', 'ORDER_READY_FOR_PICKUP', 'ORDER_COLLECTED', " +
                        "'COMPLAINT_SUBMITTED', 'COMPLAINT_REVIEWED', 'ACCOUNT_SUSPENDED', " +
                        "'ACCOUNT_REINSTATED', 'SHOP_SUSPENDED', 'SHOP_REINSTATED', " +
                        "'POLICY_BROKERAGE_UPDATED', 'POLICY_SUSPENSION_FEE_UPDATED', " +
                        "'RECOVERY_PAYMENT_INITIATED', 'RECOVERY_PAYMENT_SUCCESSFUL', 'RECOVERY_PAYMENT_FAILED', " +
                        "'PERMANENT_BAN', 'TERMS_UPDATED_ACCEPTANCE_REQUIRED', " +
                        "'BROKERAGE_PAYMENT_REQUIRED', 'BROKERAGE_PAYMENT_SUCCESSFUL', 'BROKERAGE_PAYMENT_FAILED', " +
                        "'DETAILS_UNLOCKED', 'BROKERAGE_REFUND_PROCESSED'));");
                log.info("PostgreSQL notifications_type_check constraint synchronized successfully.");

                // Synchronize orders_status_check to include AWAITING_BROKERAGE
                jdbcTemplate.execute("ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;");
                jdbcTemplate.execute("ALTER TABLE orders ADD CONSTRAINT orders_status_check CHECK (status IN (" +
                        "'PENDING', 'AWAITING_BROKERAGE', 'CONFIRMED', 'REJECTED', " +
                        "'PREPARING', 'READY_FOR_PICKUP', 'COLLECTED', 'CANCELLED'));");
                log.info("PostgreSQL orders_status_check constraint synchronized successfully.");

                // Synchronize policy_configurations_policy_type_check
                jdbcTemplate.execute("ALTER TABLE policy_configurations DROP CONSTRAINT IF EXISTS policy_configurations_policy_type_check;");
                jdbcTemplate.execute("ALTER TABLE policy_configurations ADD CONSTRAINT policy_configurations_policy_type_check CHECK (policy_type IN (" +
                        "'CUSTOMER_BROKERAGE', 'SHOP_BROKERAGE', 'CUSTOMER_SUSPENSION_FEE', 'SHOP_SUSPENSION_FEE', " +
                        "'CUSTOMER_CANCELLATION_REFUND_RATE', 'SHOP_CANCELLATION_REFUND_RATE'));");

                // Synchronize users_account_status_check
                jdbcTemplate.execute("ALTER TABLE users DROP CONSTRAINT IF EXISTS users_account_status_check;");
                jdbcTemplate.execute("ALTER TABLE users ADD CONSTRAINT users_account_status_check CHECK (account_status IN (" +
                        "'ACTIVE', 'SUSPENDED', 'PERMANENTLY_BANNED'));");

                // Synchronize shops_status_check
                jdbcTemplate.execute("ALTER TABLE shops DROP CONSTRAINT IF EXISTS shops_status_check;");
                jdbcTemplate.execute("ALTER TABLE shops ADD CONSTRAINT shops_status_check CHECK (status IN (" +
                        "'PENDING', 'ACTIVE', 'INACTIVE', 'SUSPENDED', 'PERMANENTLY_BANNED'));");
            } else if (dbName != null && dbName.toLowerCase().contains("h2")) {
                jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS valid_complaint_count INT DEFAULT 0 NOT NULL;");
                jdbcTemplate.execute("UPDATE users SET valid_complaint_count = 0 WHERE valid_complaint_count IS NULL;");
                jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS suspension_count INT DEFAULT 0 NOT NULL;");
                jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_accepted_version VARCHAR(50);");
                jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMP;");
                log.info("H2 valid_complaint_count schema verification verified successfully.");

                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS hidden_for_customer BOOLEAN DEFAULT FALSE NOT NULL;");
                jdbcTemplate.execute("UPDATE orders SET hidden_for_customer = FALSE WHERE hidden_for_customer IS NULL;");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_brokerage_rate NUMERIC(5,2) DEFAULT 0.50;");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_brokerage_amount NUMERIC(10,2) DEFAULT 0.00;");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shop_brokerage_rate NUMERIC(5,2) DEFAULT 1.00;");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shop_brokerage_amount NUMERIC(10,2) DEFAULT 0.00;");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS net_shop_earnings NUMERIC(10,2) DEFAULT 0.00;");

                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_brokerage_status VARCHAR(50) DEFAULT 'PENDING';");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_brokerage_paid_at TIMESTAMP;");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_brokerage_payment_id VARCHAR(255);");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shop_brokerage_status VARCHAR(50) DEFAULT 'PENDING';");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shop_brokerage_paid_at TIMESTAMP;");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shop_brokerage_payment_id VARCHAR(255);");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS details_unlocked_at TIMESTAMP;");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_cancellation_refund_amount NUMERIC(10,2) DEFAULT 0.00;");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_cancellation_refund_status VARCHAR(50) DEFAULT 'NONE';");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_cancellation_refund_ref VARCHAR(255);");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shop_cancellation_refund_amount NUMERIC(10,2) DEFAULT 0.00;");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shop_cancellation_refund_status VARCHAR(50) DEFAULT 'NONE';");
                jdbcTemplate.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shop_cancellation_refund_ref VARCHAR(255);");

                jdbcTemplate.execute("CREATE TABLE IF NOT EXISTS payment_records (" +
                        "id UUID PRIMARY KEY, " +
                        "order_id UUID NOT NULL, " +
                        "account_id UUID NOT NULL, " +
                        "account_type VARCHAR(50) NOT NULL, " +
                        "brokerage_rate NUMERIC(5,2) NOT NULL DEFAULT 0.00, " +
                        "brokerage_amount NUMERIC(10,2) NOT NULL DEFAULT 0.00, " +
                        "gateway_order_id VARCHAR(255) NOT NULL, " +
                        "gateway_payment_id VARCHAR(255), " +
                        "payment_session_id VARCHAR(500), " +
                        "status VARCHAR(50) NOT NULL DEFAULT 'CREATED', " +
                        "refund_status VARCHAR(50) DEFAULT 'NONE', " +
                        "refund_amount NUMERIC(10,2) DEFAULT 0.00, " +
                        "refund_reference VARCHAR(255), " +
                        "refunded_at TIMESTAMP, " +
                        "verified_at TIMESTAMP, " +
                        "created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, " +
                        "updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP);");
                log.info("H2 hidden_for_customer schema verification verified successfully.");

                jdbcTemplate.execute("ALTER TABLE shops ADD COLUMN IF NOT EXISTS suspension_count INT DEFAULT 0 NOT NULL;");
            }
        } catch (Exception e) {
            log.warn("Database schema verification warning: {}", e.getMessage());
        }
    }
}
