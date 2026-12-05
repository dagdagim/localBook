# LocalBook — Production Deployment & Operations Guide

## 1. Environment Variables
Copy `.env.example` to `.env` (and `apps/api/.env`, `apps/web/.env`) and populate production secrets:
- **Database**: `DATABASE_URL` pointing to managed PostgreSQL 16+ (TLS `?sslmode=require` in production).
- **JWT**: Distinct 32+ character `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`.
- **Stripe**: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and Price IDs (`STRIPE_PRO_MONTHLY_PRICE_ID`, `STRIPE_PRO_ANNUAL_PRICE_ID`, `STRIPE_BUSINESS_MONTHLY_PRICE_ID`, `STRIPE_BUSINESS_ANNUAL_PRICE_ID`).
- **Google OAuth**: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and frontend `VITE_GOOGLE_CLIENT_ID`.
- **OpenAI**: `OPENAI_API_KEY` (`OPENAI_MODEL=gpt-4o-mini` or `gpt-4o`).
- **Firebase Cloud Messaging**: `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, and `VITE_FIREBASE_*` keys for web push.
- **SMTP Email**: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`.

## 2. Database Migration
```bash
npm run db:generate -w @localbook/api
npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma
```
Do **not** run `db:seed` in production (`NODE_ENV=production` is explicitly guarded in `prisma/seed.ts`).

## 3. Stripe Webhook Endpoint
Configure Stripe to send events to:
`POST https://api.yourdomain.com/api/v1/webhooks/stripe`
Subscribed events:
- `checkout.session.completed`
- `payment_intent.payment_failed`
- `charge.refunded`
- `invoice.paid`
- `customer.subscription.updated`
- `customer.subscription.deleted`

For local Stripe CLI forwarding:
```bash
stripe listen --forward-to localhost:4000/api/v1/webhooks/stripe
```

## 4. Build & Start (Self-Hosted Node)
```bash
npm run build
NODE_ENV=production npm start -w @localbook/api
```
Serve `apps/web/dist` behind Nginx, Cloudflare Pages, or Vercel with SPA fallback to `/index.html`.

## 5. Multi-Service Vercel Deployment (Vercel Services)

The repository includes [vercel.json](../vercel.json) configured for **Vercel Services**, deploying `api` (`apps/api`, Express + Prisma via [apps/api/src/index.ts](../apps/api/src/index.ts)) and `web` (`apps/web`, React + Vite) under a single Vercel project and shared domain:

1. Import `https://github.com/dagdagim/localBook` in Vercel with Root Directory left at repository root `.` (do not set Root Directory to `apps/api`).
2. Add **Prisma Postgres** (or configure a managed PostgreSQL `DATABASE_URL`) and set Environment Variables on the Vercel project:
   - `NODE_ENV=production`
   - `DATABASE_URL=<your-cloud-postgresql-url>`
   - `JWT_ACCESS_SECRET=<random-32+-char-string>`
   - `JWT_REFRESH_SECRET=<different-random-32+-char-string>`
   - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `VITE_STRIPE_PUBLISHABLE_KEY`
   - `VITE_MAP_PROVIDER=carto`
   - `OPENAI_API_KEY` (optional, for Ask LocalBook)
3. Push the schema once against your cloud database:
   ```bash
   npx prisma db push --schema=apps/api/prisma/schema.prisma
   ```
4. In Stripe Dashboard / Workbench, point your webhook **Endpoint URL** to:
   `https://<your-vercel-domain>.vercel.app/api/v1/webhooks/stripe`
   and copy its `whsec_...` signing secret into Vercel's `STRIPE_WEBHOOK_SECRET`.
