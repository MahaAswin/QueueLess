# QueueLess — Advanced Backend Engineering, Security & Testing Report

**Date:** 2026-12-12  
**Target Repository:** `D:\Documents\QueueLess\backend`  
**Audit Scope:** Phases 1–10 (Static Code & Configuration Audit + Isolated Test Suite Authoring)  

---

## 1. Environment & Execution Limitations (Phase 1)

| Item | Observed Configuration / Status |
|---|---|
| **Test Profile** | `application-test.properties` (`@ActiveProfiles("test")`) |
| **Test Database** | Isolated in-memory H2 (`jdbc:h2:mem:queueless_test;MODE=PostgreSQL`), `ddl-auto=create-drop`, `sql.init.mode=never`, `queueless.mail.mock-mode=true` |
| **Production Database** | Neon PostgreSQL (never touched during this audit) |
| **Test Libraries (`pom.xml`)** | JUnit 5, Mockito, Spring Boot Test, Spring Security Test, MockMvc (`spring-boot-starter-webmvc-test`), H2 |
| **Missing Tools** | **Testcontainers** (not in `pom.xml`), **JaCoCo** (not in `pom.xml`), **k6 / JMeter** (not executed) |
| **Runner Limitation** | `run_command` failed in this environment with `exec: "d:\\Documents\\QueueLess\\powershell": executable file not found in %PATH%`. Therefore, **zero tests could be executed at runtime here**. |

### Execution Summary
- **Total Tests Executed:** `0` (all runtime execution **BLOCKED** by runner `powershell` `%PATH%` failure)
- **Passed:** `0` (not claimed without execution evidence)
- **Failed:** `0`
- **Blocked:** All existing tests (`BackendApplicationTests`, `CashfreePaymentServiceTest`, `SuspensionServiceTest`, `GoogleAuthServiceTest`, `OrderReadyWithRequestedSlotTest`) and newly authored `SecurityAndAuthorizationAuditTest`
- **Static Findings Identified:** **2 Critical**, **5 High**, **3 Medium**

---

## 2. Test Matrix & Findings

### Confirmed Vulnerabilities & Functional Defects (Code Inspection)

| Test ID | Category | Endpoint / Class / Method | Scenario & Input | Expected Result | Actual Code Behavior | Status | Severity | Recommended Fix |
|---|---|---|---|---|---|---|---|---|
| **SEC-PAY-01** | Auth / Payment Security | `SecurityConfig.java`, `PaymentController.createRecoveryOrder` / `verifyRecoveryPayment`, `PaymentService.verifyRecoveryPayment` | Unauthenticated `POST /api/payment/recovery/verify` with arbitrary `suspensionRecordId`, `orderId`, `paymentId` when Razorpay keys are blank | `401 Unauthorized`; payment verified via gateway and idempotently bound to `suspensionRecordId` | `/api/payment/recovery/**` is `permitAll()`. When `useRazorpay == false`, signature check is skipped; `verifyRecoveryPayment` never checks `record.getPaymentStatus() == PAID` and never verifies `orderId` belongs to `suspensionRecordId` | **BLOCKED** *(Confirmed in code)* | **Critical** | Require authentication (or signed recovery token), bind `gatewayOrderId` on `SuspensionRecord`, enforce idempotency (`if PAID return`), and fail closed in production if keys are missing |
| **SEC-WH-01** | Webhook Security | `CashfreeClient.verifyWebhookSignature`, `CashfreePaymentService.handleWebhook` | `POST /api/payment/cashfree/webhook` with arbitrary `x-webhook-signature` when `!config.isLive()`, or replayed/mismatched `payment_amount` in live mode | Reject forged/replayed/mismatched webhooks (`400`) | When `!config.isLive()`, any non-null `x-webhook-signature` passes (`signature != null`). Live mode skips timestamp freshness window and `payment_amount` comparison | **BLOCKED** *(Confirmed in code)* | **Critical** | Fail closed if non-sandbox profile lacks keys; validate `x-webhook-timestamp` freshness (e.g., ±5 min) and assert `payment_amount == record.getBrokerageAmount()` |
| **IDOR-01** | Broken Object Level Auth (BOLA) | `PaymentController.getBrokerageStatus` (`GET /api/payment/brokerage/status/{orderId}`) | Customer B requests brokerage status for Customer A's `orderId` with Customer B's valid JWT | `403 Forbidden` | `@PreAuthorize("isAuthenticated()")` only; `cashfreePaymentService.getBrokerageStatus(orderId)` is called without verifying caller owns the order or shop | **BLOCKED** *(Confirmed in code — test authored in `SecurityAndAuthorizationAuditTest`)* | **High** | Pass `authentication.getName()` into `getBrokerageStatus` and enforce `customer`, `shop.owner`, or `ADMIN` check |
| **OTP-01** | Auth / Brute-Force Protection | `PickupOtpService.verifyPickupOtp` | Submit 5+ incorrect 6-digit pickup OTPs | `failedAttempts` increments per invalid attempt and locks out OTP at `maxFailedAttempts` (5) | Loads all unconsumed OTPs via `findAll()`, throws `IllegalArgumentException` on mismatch without incrementing `failedAttempts`; lockout check at line 191 is unreachable | **BLOCKED** *(Confirmed in code)* | **High** | Require `orderId` (or look up by order/hash), increment `failedAttempts` in a `REQUIRES_NEW` transaction on invalid attempt, and use `findByOrderWithLock` |
| **UPL-01** | File Upload / Stored XSS | `ShopService.uploadShopImage`, `ProductService.uploadProductImage`, `SecurityConfig` (`/api/uploads/**`) | Upload `.svg` or `.html` file with spoofed `Content-Type: image/png` | `400 Bad Request` | Validates only client-supplied `Content-Type` and extracts extension from `originalFilename` without extension allowlist, magic-byte check, or `.normalize().startsWith(targetDir)` | **BLOCKED** *(Confirmed in code)* | **High** | Enforce strict extension allowlist (`jpg`, `jpeg`, `png`, `webp`), inspect file magic bytes, and validate `Path.normalize().startsWith(targetDir)` |
| **ENUM-01** | Information Disclosure | `SuspensionController.getMySuspensionStatus` (`GET /api/suspension/status?email=...`) | Unauthenticated requests probing emails | Uniform response or authenticated access | `permitAll()` endpoint returns `404` vs `200` with suspension fee/reason, enabling email & account-status enumeration | **BLOCKED** *(Confirmed in code)* | **Medium** | Require authentication or return a generic response without leaking account existence |

---

### Potential Concurrency, Database & Architecture Risks

| Test ID | Category | Class / Method | Risk Description | Status | Severity | Recommended Fix |
|---|---|---|---|---|---|---|
| **CONC-01** | Deadlock & Duplicate Checkout | `OrderService.checkout`, `OrderService.restoreStockForOrder`, `ProductRepository.findByIdWithLock` | `checkout` reads `Cart` unlocked and acquires `PESSIMISTIC_WRITE` locks on `Product` rows in arbitrary collection order. Opposite-ordered carts can deadlock (`40P01`); double-submit on same cart can create duplicate orders | **BLOCKED** | **High** | Sort `cart.getItems()` / `order.getItems()` by `productId` before locking; lock `Cart` row (`PESSIMISTIC_WRITE`) during `checkout` |
| **CONC-02** | Payment / Order State Races | `Order`, `PaymentRecord`, `CashfreePaymentService.verifyBrokeragePayment`, `handleWebhook`, `OrderService.cancelOrder` | No `@Version` on `Order` or `PaymentRecord`, and no unique constraint on `PaymentRecord(gateway_order_id)` or `FinancialTransaction(payment_reference)`. Simultaneous `verifyBrokeragePayment` + `handleWebhook` can insert duplicate `FinancialTransaction` rows | **BLOCKED** | **High** | Add `@Version` to `Order` and `PaymentRecord`, add DB unique constraints on `gateway_order_id` and `(order_id, transaction_type, payment_reference)`, and lock `PaymentRecord` during verification |
| **PERF-01** | Connection Pool Exhaustion | `OrderService.cancelOrder`, `CashfreePaymentService` | External Cashfree HTTP calls (`timeout = 15s`) run inside `@Transactional` DB transactions, holding Neon HikariCP connections (max pool size 5) open during gateway delays | **BLOCKED** | **Medium** | Move external Cashfree HTTP calls outside `@Transactional` using `TransactionTemplate` for short DB reads/writes |
| **CORS-01** | Security Misconfiguration | `SecurityConfig.corsConfigurationSource` | `setAllowCredentials(true)` combined with wildcard `https://*.vercel.app` and `allowedHeaders("*")` | **BLOCKED** | **Medium** | Restrict `allowedOrigins` to exact production Vercel domain(s) + localhost dev origins |

---

### Baseline Security & SQL Injection Tests (Authored in `SecurityAndAuthorizationAuditTest.java`)

| Test ID | Category | Endpoint / Method | Scenario | Expected Result | Status |
|---|---|---|---|---|---|
| **SEC-01** | Public Discovery | `GET /api/shops` | Unauthenticated GET request | `200 OK` | **BLOCKED** *(Authored, awaiting local run)* |
| **SEC-02** | JWT Validation | `GET /api/shops/my` | Missing or malformed Bearer JWT | `401 Unauthorized` | **BLOCKED** *(Authored, awaiting local run)* |
| **SEC-03** | RBAC | `GET /api/shops/my`, `GET /api/admin/revenue/summary` | `CUSTOMER` or `SHOP_OWNER` accessing restricted role routes | `403 Forbidden` | **BLOCKED** *(Authored, awaiting local run)* |
| **SQLI-01** | SQL Injection | `GET /api/shops/search?name=' OR '1'='1`, `GET /api/products/search?name='; DROP TABLE users;--` | Harmless SQLi payloads in search params | `200 OK` with `[]` (parameterized JPQL prevents injection) | **BLOCKED** *(Authored, awaiting local run)* |
| **VAL-01** | Input Validation | `GET /api/shops/not-a-valid-uuid`, `POST /api/auth/login` | Malformed UUID and invalid email/empty password | `400 Bad Request` without stack trace | **BLOCKED** *(Authored, awaiting local run)* |

---

## 3. Database Integrity, Performance & Coverage Gaps

1. **Database Schema & Constraints:**
   - **Verified Safe:** All repositories use JPQL or derived Spring Data queries (`0` unsafe string-concatenated native SQL queries found).
   - **Missing Constraints:** `payment_records.gateway_order_id` is indexed but not `UNIQUE`; `financial_transactions` has no unique constraint preventing duplicate ledger entries for the same `order_id` + `payment_reference`.
   - **Migrations:** Relies on `ddl-auto=update` + `schema.sql` (`spring.sql.init.mode=always`) rather than Flyway/Liquibase.
   - **Not Implemented in Codebase:** Loyalty reward issuance/redemption and queue-position tables/services do not exist in `backend/`.
2. **Performance & Reliability Targets (Not Executed):**
   - Load-test targets for local/staging k6 or JMeter: `POST /api/orders/checkout` (deadlock/stock contention), `POST /api/payment/brokerage/verify` + webhook concurrency, `GET /api/shops`, and `POST /api/auth/login`.
3. **Missing Test Coverage:**
   - No Testcontainers (PostgreSQL) integration tests (H2 `MODE=PostgreSQL` does not catch Postgres-specific locking or Hibernate 6 `Instant` null-parameter typing bugs).
   - No JaCoCo coverage plugin or CI test workflow in `.github/workflows`.
   - Zero concurrency/multi-threaded tests in the existing suite.

---

## 4. Recommended Remediation Priority

1. **P0 (Critical):** Lock down `/api/payment/recovery/**` + add idempotency & order-to-suspension binding (`PaymentService`); fail closed on `CashfreeClient.verifyWebhookSignature` and add timestamp/amount validation.
2. **P1 (High):** Add ownership check to `PaymentController.getBrokerageStatus`; fix `PickupOtpService.verifyPickupOtp` `failedAttempts` increment + remove `findAll()`; restrict file upload extensions + magic bytes; add canonical `productId` sort + `Cart` lock in `OrderService.checkout`; add `@Version` + DB unique constraints on `PaymentRecord`/`FinancialTransaction`.
3. **P2 (Medium):** Move Cashfree HTTP calls outside `@Transactional` in `cancelOrder`/`CashfreePaymentService`; tighten `https://*.vercel.app` CORS wildcard; add Testcontainers + JaCoCo + Flyway migrations.

---

## 5. Exact Commands to Reproduce Locally

In `D:\Documents\QueueLess\backend`:

```powershell
# Run all unit and integration tests (including SecurityAndAuthorizationAuditTest)
.\mvnw.cmd test

# Run only the new security & SQLi audit test class
.\mvnw.cmd test -Dtest=SecurityAndAuthorizationAuditTest

# Build production JAR
.\mvnw.cmd clean package -DskipTests
```
