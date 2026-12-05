# LocalBook — System Architecture

## Overview
LocalBook is a modular full-stack local discovery, booking, and business management platform structured as a TypeScript npm workspace monorepo.

```
localbook/
├── packages/shared/   # Shared Zod validation schemas, TypeScript DTOs, constants, error codes
├── apps/api/          # Express + TypeScript REST API, Prisma ORM, Swagger, Stripe, OpenAI, FCM
├── apps/web/          # React + Vite + Tailwind CSS SPA (Customer, Business Owner, Admin, AI)
└── docs/              # Architecture, User Journeys, Design System, Database, Deployment docs
```

## Core Layers (`apps/api`)
1. **Transport & Security (`src/middleware/`)**:
   - `helmet` HTTP security headers, strict CORS allowlist (`CORS_ORIGINS`), JSON body size limits.
   - Raw-body preservation on `/api/v1/webhooks/stripe` for cryptographic `stripe.webhooks.constructEvent` signature verification.
   - Sliding-window rate limiters (`authRateLimiter`, `aiRateLimiter`, `apiRateLimiter`).
   - JWT Access Token (15m, Bearer) + HTTP-only / rotated Refresh Token (7d, hashed in PostgreSQL `RefreshToken` table).
   - Server-side RBAC (`requireAuth`, `requireRole('CUSTOMER' | 'BUSINESS_OWNER' | 'ADMIN')`, `requireAdminPermission(...)`).
   - Zod request validation middleware (`validate({ body, query, params })`) using schemas from `@localbook/shared`.
   - Centralized `errorHandler` returning normalized `{ success: false, error: { code, message, details } }` payloads without leaking stack traces in production.
2. **Domain Modules (`src/modules/`)**:
   - `auth`, `users`, `categories`, `businesses`, `services`, `bookings`, `payments`, `subscriptions`, `reviews`, `notifications`, `ai`, `admin`, `contact`.
   - Every controller delegates business logic to pure service modules; Prisma transactions and PostgreSQL advisory locks (`pg_advisory_xact_lock`) guarantee atomic booking creation and double-booking prevention.
3. **Integrations**:
   - **Stripe**: Checkout Sessions (bookings & subscriptions), Customer Portal / subscription upgrades & cancellations, Refunds, Invoice history, Idempotent webhook handler (`ProcessedWebhookEvent`).
   - **OpenAI**: Grounded tool/function calling (`search_listings`, `check_availability`, `get_business_details`, `compare_listings`) against live PostgreSQL queries—never fabricating venues, prices, ratings, or slots.
   - **Firebase Cloud Messaging & Email (Nodemailer)**: Asynchronous dual-channel notifications paired with persistent in-app `Notification` records in English & Amharic.
   - **OpenAPI / Swagger**: Interactive API documentation mounted at `/api/docs` and JSON spec at `/api/docs.json`.

## Frontend Architecture (`apps/web`)
- **State & Data**: Typed `apiClient` with automatic single-flight refresh token rotation on `401`, React Contexts for `AuthContext`, `I18nContext` (`en` / `am`), and `ToastContext`.
- **Route Isolation**:
  - Public discovery (`/`, `/explore`, `/businesses/:slug`, `/pricing`, `/ask`, `/contact`, `/terms`, `/privacy`)
  - Auth (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/onboarding`)
  - Customer portal (`/account/bookings`, `/account/favorites`, `/account/notifications`, `/account/profile`)
  - Business Owner portal (`/owner/*`) guarded by `BUSINESS_OWNER` / `ADMIN`
  - Admin portal (`/admin/*`) guarded by `ADMIN` with permission-aware sections
