# QueueLess

**A Local Commerce & Virtual Queue Management Platform.**

[![Live Website](https://img.shields.io/badge/Live%20Website-Vercel-0F5132?style=flat-square&logo=vercel)](https://queueless-official.vercel.app/)
[![Interactive Demo](https://img.shields.io/badge/Interactive%20Demo-No%20Sign--In-15803D?style=flat-square)](https://queueless-official.vercel.app/demo)
[![Android Release](https://img.shields.io/badge/Android%20APK-v1.0.1-3DDC84?style=flat-square&logo=android&logoColor=white)](https://github.com/MahaAswin/QueueLess/releases/download/v1.0.1/QueueLess-v1.0.1.apk)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.1.0-6DB33F?style=flat-square&logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

QueueLess connects customers with local businesses to eliminate physical waiting lines. It streamlines local shop discovery, product browsing and ordering, pickup time-slot scheduling, virtual queue coordination, shop-owner fulfillment operations, and verified customer feedback.

QueueLess was **independently designed, developed, tested, and deployed** end-to-end from initial concept to a production web application, REST API, cloud database, and Capacitor Android APK.

---

## Quick Links

| Resource | URL |
|---|---|
| Live Website | https://queueless-official.vercel.app/ |
| Interactive Customer Demo (No Sign-In) | https://queueless-official.vercel.app/demo |
| Interactive Shop Owner Demo (No Sign-In) | https://queueless-official.vercel.app/demo/merchant |
| GitHub Repository | https://github.com/MahaAswin/QueueLess |
| Android APK (QueueLess v1.0.1 — Latest) | https://github.com/MahaAswin/QueueLess/releases/download/v1.0.1/QueueLess-v1.0.1.apk |
| Android APK (QueueLess v1.0.0) | https://github.com/MahaAswin/QueueLess/releases/download/v1.0.0/QueueLess-v1.0.0.apk |
| Demo Video Walkthrough | https://drive.google.com/file/d/1bjNOt-rSfczNeTilQY80UYcItuRvyOl4/view?usp=sharing |

---

## Table of Contents

- [Interactive Demo Mode (No Sign-In Required)](#interactive-demo-mode-no-sign-in-required)
- [Main Features](#main-features)
- [Production vs. Demo Mode Comparison](#production-vs-demo-mode-comparison)
- [System Architecture](#system-architecture)
- [Technology Stack](#technology-stack)
- [Database & Core Workflows](#database--core-workflows)
- [Local Development Setup](#local-development-setup)
- [Environment Variables](#environment-variables)
- [Deployment](#deployment)
- [Android Releases](#android-releases)
- [Demo Video](#demo-video)
- [Security & Demo Isolation](#security--demo-isolation)
- [Project Development](#project-development)
- [Copyright](#copyright)

---

## Interactive Demo Mode (No Sign-In Required)

Visitors, recruiters, and prospective users can explore QueueLess immediately without creating an account, signing in with Google, or owning a shop. Demo Mode provides **two connected perspectives** backed by an isolated client-side state store (`sessionStorage`).

### 1. Customer Demo (`/demo`)
- Explore the sample **GreenBasket Neighborhood Mart (Demo)** storefront, opening hours, rating, and sample reviews.
- Browse products across categories, search items, and inspect product details.
- Add items to the demo cart, adjust quantities, or remove items with live subtotal calculation.
- Proceed to demo checkout and select an available pickup slot configured by the Shop Owner Demo.
- Place a simulated order (`DEMO-XXXXXX`), view live status updates, inspect simulated queue position and pickup OTP, and submit a sample rating after completion.

### 2. Shop Owner Demo (`/demo/merchant`)
- View live simulated metrics derived from demo orders (total, pending, accepted, preparing, ready, completed, queue count, and simulated revenue).
- Manage incoming demo orders: inspect items and selected pickup slots, accept or reject orders, and advance status (`Accepted` → `Preparing` → `Ready for Pickup` → `Completed`).
- **Pickup Time-Slot Management (`/demo/merchant/slots`):** Create new slots (date, start/end time, max capacity), edit capacity/times, enable/disable slots, and delete unbooked slots.
- **Queue Management (`/demo/merchant/queue`):** Monitor queue numbers, positions, and simulated wait estimates.
- **Product & Shop Profile Management:** Add, edit, toggle availability, or delete demo products, and edit sample shop details and open/closed availability.
- **Reviews & Loyalty (`/demo/merchant/feedback`):** View sample ratings, written feedback, and simulated customer loyalty progress.

### Connected Customer-to-Shop-Owner Workflow

```mermaid
sequenceDiagram
    participant C as Customer Demo (/demo)
    participant S as Isolated Demo Store (sessionStorage)
    participant M as Shop Owner Demo (/demo/merchant)

    M->>S: Create / configure pickup slot (capacity, time)
    S-->>C: Slot immediately available in Demo Checkout
    C->>S: Add products to cart & book available slot
    S->>S: Validate slot enabled & capacity, increment bookedCount
    S-->>M: Order appears in Incoming Orders & Queue
    M->>S: Accept -> Preparing -> Ready for Pickup -> Completed
    S-->>C: Customer Order Tracking & Queue Position update live
```

- Both perspectives share the same isolated `sessionStorage` namespace and sync immediately without page reloads.
- Slot bookings update remaining capacity and block overbooking; full or disabled slots cannot be booked.
- A persistent **DEMO MODE** banner and **Reset** action allow visitors to restore initial sample data at any time.
- **Demo Mode never calls production order, payment, inventory, or notification APIs.**

---

## Main Features

### Customer Features (Production Platform)
- **Shop Discovery:** Browse active partner shops by category, search by name/city, or discover nearby outlets using geolocation and an interactive Leaflet map (`/customer/shops`).
- **Product Browsing & Cart:** Search and filter store catalogs, view product details, manage a single-shop cart, and view subtotal breakdowns.
- **Pickup Slot Selection & Counter-Proposals:** Request a pickup window at checkout and accept or reject merchant counter-proposed pickup slots.
- **Order Tracking & OTP Pickup Pass:** Track order lifecycle (`PENDING` → `CONFIRMED` → `PREPARING` → `READY_FOR_PICKUP` → `COMPLETED`), view live status steps, and retrieve a time-limited **6-digit Pickup OTP** for counter handover.
- **Reviews & Ratings:** Rate completed orders (1–5 stars with optional feedback) or skip; view public shop ratings and customer reviews (when enabled by the shop owner).
- **Expense Summary, Complaints & Notifications:** View personal spending summaries, file order/shop complaints, and receive order status notifications.

> **Note:** Loyalty points and reward progress cards are currently available as **simulated sample data in Demo Mode** (`/demo`, `/demo/merchant/feedback`) and are not backed by a production loyalty points ledger.

### Shop Owner Features (Production Platform)
- **Merchant Dashboard:** Real-time overview of incoming orders, preparation counts, active queue summary, and pickup slots across one or more registered outlets.
- **Order Processing & PDF Billing:** Accept, reject, prepare, and mark orders ready; view customer contact details after brokerage verification; generate/print PDF order bills.
- **Pickup Slot Management:** Accept or counter-propose customer pickup windows.
- **6-Digit OTP Handover Verification:** Verify customer pickup OTPs at the counter (`/shop-owner/pickup-verification`) to complete orders securely.
- **Catalog & Shop Profile Management:** Add/edit/delete products, upload or link product and shop images, configure opening hours and store status, toggle public review visibility, and view customer reviews.
- **Disputes & Notifications:** Track shop-related notifications and resolve customer complaints.

### Admin Control Center (Production Platform)
- Review and approve/reject shop registrations, manage user and shop suspensions/bans, configure brokerage policies and terms & conditions, inspect audit logs, monitor platform revenue, and mediate complaints.

---

## Production vs. Demo Mode Comparison

| Capability | Production Platform | Demo Mode (`/demo` & `/demo/merchant`) |
|---|---|---|
| Authentication | JWT + BCrypt + Email OTP + Google OAuth 2.0 | No sign-in required |
| Data Persistence | Neon Cloud PostgreSQL via Spring Boot JPA | Browser `sessionStorage` (`queueless_demo_*_v2`) |
| Shop & Product Browsing | Real active partner outlets & catalogs | Sample grocery storefront & editable demo catalog |
| Order Management | Persistent orders with role-based authorization | Simulated orders shared across Customer & Merchant Demo |
| Pickup Time Slots | Order-level slot booking & merchant counter-proposals | Interactive slot CRUD with live capacity & overbooking guard |
| Virtual Queue View | Status-driven order preparation & pickup tracking | Dedicated queue number, position & simulated wait view |
| Pickup Verification | Backend 6-digit OTP generation & verification | Simulated 6-digit Demo Pickup OTP |
| Brokerage & Payments | Cashfree dual-tier brokerage (`0.50%` customer / `1.00%` shop) | Completely bypassed (`₹0`, no payment gateway) |
| Reviews & Ratings | Persistent 1–5 star reviews + owner public visibility toggle | Sample reviews + live demo rating updates |
| Loyalty Rewards | Not implemented in production backend | Simulated demo loyalty points & reward progress |

---

## System Architecture

```mermaid
flowchart LR
    subgraph Clients
        Web["React 19 + TypeScript + Vite SPA<br/>(Vercel)"]
        Android["Capacitor 8 Android App<br/>(com.queueless.app)"]
    end

    subgraph Demo["Isolated Demo Mode (Client-Only)"]
        DemoUI["/demo & /demo/merchant"]
        DemoStore["sessionStorage<br/>(queueless_demo_*_v2)"]
        DemoUI <--> DemoStore
    end

    subgraph Backend["Spring Boot 4.1.0 API (Render Docker)"]
        Security["Spring Security + JWT<br/>+ Google ID Token Verifier"]
        Controllers["REST Controllers<br/>Auth, Shop, Product, Cart,<br/>Order, Slot, Payment, Review, Admin"]
        Services["Services & Repositories"]
        Security --> Controllers --> Services
    end

    subgraph External["External & Data Services"]
        DB[("Neon PostgreSQL")]
        Brevo["Brevo HTTPS API v3<br/>(OTP Emails)"]
        Cashfree["Cashfree Payment Gateway<br/>(Brokerage & Recovery)"]
        Google["Google OAuth 2.0<br/>(GSI Web & Credential Manager Android)"]
    end

    Web -->|"HTTPS REST + JWT"| Security
    Android -->|"HTTPS REST + JWT"| Security
    Web -.->|"No-Sign-In"| DemoUI
    Android -.->|"No-Sign-In"| DemoUI
    Services --> DB
    Services --> Brevo
    Services --> Cashfree
    Security --> Google
```

---

## Technology Stack

### Frontend (`web/`)
- [React 19](https://react.dev/) & [TypeScript](https://www.typescriptlang.org/)
- [Vite 8](https://vite.dev/)
- [React Router 7](https://reactrouter.com/)
- [Axios](https://axios-http.com/)
- [Leaflet](https://leafletjs.com/) (nearby shop map)
- [Lucide React](https://lucide.dev/)

### Backend (`backend/`)
- [Java 21](https://openjdk.org/projects/jdk/21/)
- [Spring Boot 4.1.0](https://spring.io/projects/spring-boot) (WebMVC, Data JPA, Security, Validation)
- [JJWT 0.12.6](https://github.com/jwtk/jjwt) (stateless access & refresh tokens)
- [Google API Client 2.7.0](https://github.com/googleapis/google-api-java-client) (Google ID token verification)
- [Springdoc OpenAPI / Swagger UI 2.8.5](https://springdoc.org/)
- [Maven Wrapper](https://maven.apache.org/wrapper/) & [Docker](https://www.docker.com/)

### Database & Integrations
- [PostgreSQL](https://www.postgresql.org/) (hosted on [Neon](https://neon.tech/)) with HikariCP
- [Brevo Transactional Email HTTPS API v3](https://developers.brevo.com/) (OTP delivery over port 443)
- [Cashfree Payments](https://www.cashfree.com/) (brokerage & recovery payments)
- [Google Identity Services](https://developers.google.com/identity) (Web) & Android Credential Manager

### Android (`web/android/`)
- [Capacitor 8](https://capacitorjs.com/) (`@capacitor/core`, `@capacitor/android`, `app`, `geolocation`, `keyboard`, `splash-screen`, `status-bar`)
- Custom native `GoogleAuthPlugin` using `androidx.credentials` + `googleid`
- Android SDK (`minSdkVersion 24`, `targetSdkVersion 36`)

---

## Database & Core Workflows

### Core Data Model

```mermaid
erDiagram
    USERS ||--o{ SHOPS : owns
    USERS ||--o{ ORDERS : places
    USERS ||--o| CARTS : has
    USERS ||--o{ ORDER_REVIEWS : writes
    SHOPS ||--o{ PRODUCTS : lists
    SHOPS ||--o{ ORDERS : receives
    SHOPS ||--o{ ORDER_REVIEWS : receives
    CARTS ||--o{ CART_ITEMS : contains
    PRODUCTS ||--o{ CART_ITEMS : referenced_in
    ORDERS ||--o{ ORDER_ITEMS : contains
    PRODUCTS ||--o{ ORDER_ITEMS : ordered_as
    ORDERS ||--o| PICKUP_SLOTS : schedules
    ORDERS ||--o| ORDER_REVIEWS : rated_by
    USERS ||--o{ COMPLAINTS : files
    USERS ||--o{ NOTIFICATIONS : receives
```

### Key Workflows
1. **Authentication & Verification:** Supports email/password registration and login with BCrypt hashing, 6-digit Email OTP verification (including 30-day re-verification policy via Brevo HTTPS API), and Google OAuth 2.0 (ID-token verification on `/api/auth/google` for both Web GSI and Android Credential Manager).
2. **Customer Ordering:** Customers add products from a single shop to their cart, choose a pickup window, and submit an order (`POST /api/orders`).
3. **Merchant Fulfillment & Slot Negotiation:** Shop owners receive incoming orders, accept/reject or counter-propose pickup slots, update order status (`PREPARING` → `READY_FOR_PICKUP`), and verify the customer's 6-digit pickup OTP to mark the order `COMPLETED`.
4. **Reviews & Governance:** After completion, customers can submit a 1–5 star review (updating `shops.rating` and `shops.review_count`), while shop owners can control public review visibility (`showReviewsPublicly`) from their Shop Profile.

---

## Local Development Setup

### Prerequisites
- **Java Development Kit (JDK):** 21+
- **Maven:** Included via Maven Wrapper (`mvnw` / `mvnw.cmd`)
- **Node.js:** 20+ recommended (with `npm`)
- **PostgreSQL:** Local PostgreSQL 15+ or a Neon PostgreSQL database
- **Android Studio / Android SDK:** Required only for building the Android APK

### Clone Repository
```bash
git clone https://github.com/MahaAswin/QueueLess.git
cd QueueLess
```

### Backend Setup (`backend/`)
1. Configure `backend/.env` or system environment variables using placeholders from `.env.example` (see [Environment Variables](#environment-variables)).
2. Ensure PostgreSQL is running and `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` point to your database.
3. Start Spring Boot:
   ```powershell
   # Windows
   cd backend
   .\mvnw.cmd clean spring-boot:run
   ```
   ```bash
   # Linux / macOS
   cd backend
   ./mvnw clean spring-boot:run
   ```
   - API Base URL: `http://localhost:8080`
   - Swagger UI: `http://localhost:8080/swagger-ui.html`
   - Run tests: `.\mvnw.cmd test` (Windows) or `./mvnw test` (Linux/macOS)

### Frontend Setup (`web/`)
1. Create `web/.env` with `VITE_API_URL=http://localhost:8080` (and optional `VITE_GOOGLE_CLIENT_ID`).
2. Install dependencies and run the development server:
   ```bash
   cd web
   npm install
   npm run dev
   ```
   - Web app runs at `http://localhost:5173`.
   - Lint check: `npm run lint`
   - Production build: `npm run build` (outputs to `web/dist/`)

### Android Setup (`web/android/`)
Capacitor packages the compiled `web/dist/` bundle inside the Android WebView:
```powershell
cd web
npm run build
npx cap sync android
cd android
.\gradlew.bat assembleDebug
```
- Debug APK output: `web/android/app/build/outputs/apk/debug/app-debug.apk`
- Open in Android Studio: `npx cap open android`

---

## Environment Variables

> Never commit real `.env` files, API keys, or secrets. Use placeholders locally and configure secrets in your hosting provider's dashboard.

### Backend (`backend/.env` / Render)
```env
PORT=8080

# PostgreSQL (Local or Neon SSL)
DB_URL=jdbc:postgresql://localhost:5432/queueless
DB_USERNAME=postgres
DB_PASSWORD=your_db_password
SHOW_SQL=false

# JWT Authentication (256-bit hex secret)
JWT_SECRET=replace_with_secure_random_256_bit_secret
JWT_ACCESS_EXPIRATION=900000
JWT_REFRESH_EXPIRATION=604800000

# CORS & Admin
CORS_ALLOWED_ORIGINS=https://queueless-official.vercel.app,http://localhost:5173,http://localhost:3000
DEFAULT_ADMIN_EMAIL=queueless.contact@gmail.com

# OTP & Trust Thresholds
OTP_EXPIRATION_MINUTES=3
OTP_MAX_FAILED_ATTEMPTS=5
USER_SUSPENSION_THRESHOLD=3
SHOP_SUSPENSION_THRESHOLD=3

# Google OAuth 2.0
GOOGLE_WEB_CLIENT_ID=your_google_web_client_id.apps.googleusercontent.com
GOOGLE_ANDROID_CLIENT_ID=your_google_android_client_id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_google_client_secret

# Brevo HTTPS Email API v3
BREVO_API_KEY=your_brevo_rest_api_key
BREVO_SENDER_EMAIL=your_verified_sender_email
BREVO_SENDER_NAME=QueueLess

# Cashfree Payment Gateway
CASHFREE_APP_ID=your_cashfree_app_id
CASHFREE_SECRET_KEY=your_cashfree_secret_key
CASHFREE_ENV=SANDBOX
```

### Frontend (`web/.env` / Vercel)
```env
# Local development points to localhost; production build uses your Render backend URL
VITE_API_URL=http://localhost:8080

# Google OAuth 2.0 Web Client ID (public client identifier)
VITE_GOOGLE_CLIENT_ID=your_google_web_client_id.apps.googleusercontent.com
VITE_GOOGLE_ANDROID_CLIENT_ID=your_google_android_client_id.apps.googleusercontent.com
```

---

## Deployment

- **Frontend (Vercel):** Deployed from `web/` using `npm run build` → `dist/`, with SPA route rewrites configured in `web/vercel.json`. Live URL: https://queueless-official.vercel.app/
- **Backend (Render):** Multi-stage Docker build (`backend/Dockerfile`) using `maven:3.9.9-eclipse-temurin-21-alpine` and `eclipse-temurin:21-jre-alpine`, binding dynamically to `$PORT`.
- **Database (Neon PostgreSQL):** Serverless PostgreSQL connected over JDBC SSL (`sslmode=require`) with tuned HikariCP pooling.

---

## Android Releases

### Available Releases
- **QueueLess v1.0.1 (Latest):** [Download QueueLess-v1.0.1.apk](https://github.com/MahaAswin/QueueLess/releases/download/v1.0.1/QueueLess-v1.0.1.apk)
- **QueueLess v1.0.0:** [Download QueueLess-v1.0.0.apk](https://github.com/MahaAswin/QueueLess/releases/download/v1.0.0/QueueLess-v1.0.0.apk)

### Installation Notes
1. Download the APK on your Android device (Android 7.0 / API 24 or higher).
2. If prompted by Android, enable **Install unknown apps** for your browser or file manager to complete installation.
3. For local development builds, assemble from `web/android` using `.\gradlew.bat assembleDebug`.

---

## Demo Video

- **Platform Walkthrough Video:** [Watch QueueLess Demo Video](https://drive.google.com/file/d/1bjNOt-rSfczNeTilQY80UYcItuRvyOl4/view?usp=sharing)

---

## Security & Demo Isolation

- **Stateless JWT & Role-Based Access Control:** Spring Security enforces stateless JWT bearer authentication and `@PreAuthorize` role checks (`CUSTOMER`, `SHOP_OWNER`, `ADMIN`).
- **Password & OTP Security:** Passwords are hashed with BCrypt; Email OTPs and Pickup OTPs enforce expiration and attempt limits; Google ID tokens are verified server-side for signature, issuer, audience, and expiration (`GoogleTokenVerifierService`).
- **Strict Demo Mode Isolation:** All `/demo` and `/demo/merchant` routes operate exclusively on client-side `sessionStorage` (`queueless_demo_*_v2`), never invoke `apiClient` or payment gateways, never charge brokerage, and never read or mutate authenticated production sessions or database records.

---

## Project Development

QueueLess was independently built end-to-end by **Maha Aswin**, covering:
- Product ideation, requirement analysis, and system architecture
- Responsive UI/UX design across Customer, Shop Owner, Admin, and Demo portals
- React + TypeScript frontend and Capacitor Android native integration
- Spring Boot REST API, PostgreSQL schema design, JWT/OTP/OAuth security, and cloud deployment

---

## Copyright

Copyright © 2026 QueueLess. All rights reserved.

This repository is publicly available for viewing, cloning, and evaluation for portfolio, educational, and recruitment purposes. Any redistribution, modification, sublicensing, or commercial use of this software requires prior written permission from the copyright holder.