# LocalBook

**LocalBook** is a production-grade full-stack local discovery, reservation, and business operations platform built with React, TypeScript, Vite, Tailwind CSS, Node.js, Express, PostgreSQL, Prisma ORM, Stripe, OpenAI, Firebase Cloud Messaging, Leaflet/Mapbox, and Recharts.

## Key Capabilities
- **Editorial Customer Discovery**: Asymmetric spotlight layouts, category explorer, trending destinations, live search suggestions, split interactive map (`Leaflet` + optional `Mapbox`), advanced filtering (price tier, minimum rating, date availability, geolocation radius), favorites, and recently viewed tracking.
- **Concurrency-Safe Booking Engine**: Interactive calendar, dynamic slot generation from opening hours and override/blackout rules, PostgreSQL transaction-scoped advisory locks (`pg_advisory_xact_lock`) preventing double bookings, cancellation & reschedule policy windows, and automated 24-hour reminders.
- **Stripe Payments & Owner Subscriptions**: Hosted Stripe Checkout for one-time booking payments & monthly/annual SaaS tiers (`Starter / Free`, `Professional`, `Business`), cryptographic webhook verification + idempotency (`ProcessedWebhookEvent`), receipts, refunds, plan limits enforcement, and billing portal integration.
- **Business Owner Portal**: Real PostgreSQL-computed revenue & booking analytics (`Recharts`), listing & photo management (`multer`), service catalog, opening hours & blackout slots, reservation management, Stripe transaction & refund center, and review replies.
- **Administrator Console**: Platform GMV & category analytics, business approval/rejection/suspension queue, role & granular permission governance, bilingual category management, review moderation, immutable `AuditLog`, and global settings.
- **Ask LocalBook AI Concierge**: Server-side OpenAI tool-calling integration (`search_listings`, `check_availability`, `get_business_details`) strictly grounded in real database records—never fabricating venues, prices, or slots.
- **English & Amharic Localization**: Instant `EN · አማ` switcher backed by full translation dictionaries, Ethiopic typography (`Noto Sans Ethiopic`), and persisted language preferences.

## Quick Start (Local Development)

1. **Start PostgreSQL**:
   ```bash
   docker compose up -d
   ```
2. **Install dependencies**:
   ```bash
   npm install
   ```
3. **Sync database schema & seed development data**:
   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```
4. **Run API & Web servers**:
   ```bash
   npm run dev
   ```
   - Web App: `http://localhost:5173`
   - API Health: `http://localhost:4000/health`
   - OpenAPI / Swagger Docs: `http://localhost:4000/api/docs`

## Development Seed Credentials
> Clearly designated for local development/demo use only (`prisma/seed.ts` refuses to run in production).
- **Customer**: `selam.customer@localbook.dev` / `LocalBookCustomer2026!`
- **Business Owner**: `dawit.owner@localbook.dev` / `LocalBookOwner2026!`
- **Administrator**: `admin@localbook.dev` / `LocalBookAdmin2026!`

## Applications
- `apps/api` — Express + TypeScript + Prisma + PostgreSQL REST API
- `apps/web` — React + TypeScript + Vite + Tailwind CSS web platform
- `apps/mobile` — Cross-platform Flutter app (Android, iOS, Web, Windows) connected to `/api/v1`
- `packages/shared` — Shared Zod schemas and TypeScript contracts

## Testing
```bash
npm run typecheck
npm run test          # Vitest API integration tests + Web component/i18n tests
npm run test:e2e      # Playwright end-to-end verification (with dev servers running)

# Flutter mobile app
cd apps/mobile
flutter analyze
flutter test
```

## Documentation
- [System Architecture](docs/ARCHITECTURE.md)
- [User Journeys](docs/USER_JOURNEYS.md)
- [Design System](docs/DESIGN_SYSTEM.md)
- [Database Design](docs/DATABASE.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
