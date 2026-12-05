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

## 5. One-Project Vercel Full-Stack Deployment

The repository includes [vercel.json](../vercel.json) and [api/index.mjs](../api/index.mjs) so both the React Vite frontend and the Express/Prisma API deploy together on a single Vercel origin (`/api/v1/*`, `/health`, and SPA routes):

1. Import `https://github.com/dagdagim/localBook` in Vercel (keep Root Directory as repository root `.`).
2. Vercel auto-detects `buildCommand: npm run db:generate && npm run build` and `outputDirectory: apps/web/dist`.
3. Provision a managed PostgreSQL database (Neon, Supabase, or Vercel Postgres) and configure Environment Variables in Vercel:
   - `NODE_ENV=production`
   - `DATABASE_URL=<your-cloud-postgresql-url>`
   - `JWT_ACCESS_SECRET=<random-32+-char-string>`
   - `JWT_REFRESH_SECRET=<different-random-32+-char-string>`
   - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `VITE_STRIPE_PUBLISHABLE_KEY`
   - `VITE_MAP_PROVIDER=carto` (100% free CARTO + Photon/OpenStreetMap maps)
   - `OPENAI_API_KEY` (optional, for Ask LocalBook)
4. Push schema & initial data once against your cloud database:
   ```bash
   npx prisma db push --schema=apps/api/prisma/schema.prisma
   ```
5. In Stripe Dashboard / Workbench, point your **Endpoint URL** directly to:
   `https://<your-vercel-domain>.vercel.app/api/v1/webhooks/stripe`
   and copy its `whsec_...` signing secret into Vercel's `STRIPE_WEBHOOK_SECRET`.
