# LocalBook — User Journeys

## 1. Customer Journey
1. **Discovery**: Arrives on editorial homepage (`/`), browses featured spotlights, popular categories, trending neighborhoods/destinations, recommended experiences, and recently viewed venues. Uses the hero search bar (keyword, city/neighborhood, category, date) or clicks **Explore** (`/explore`).
2. **Filtering & Map Exploration**: Filters listings by category/subcategory, price tier (`$`–`$$$$`), minimum rating, distance radius, open-now/date availability, and sorting (`Recommended`, `Highest Rated`, `Most Booked`, `Price Low–High`). Toggles split view with interactive map markers.
3. **Ask LocalBook (AI)**: Opens `/ask` or the floating assistant, asks e.g. *"I need a romantic restaurant for dinner this Saturday under $100"*. The backend executes grounded DB searches + live slot checks via OpenAI tool calling and renders direct listing cards, pricing, ratings, and booking links.
4. **Venue Evaluation & Booking**: Opens `/businesses/:slug`, inspects high-res gallery, services & durations, interactive map, opening hours, verified customer reviews, and cancellation policy. Selects a service, picks a date on the interactive calendar, chooses an available dynamic time slot, enters guest count/notes, and confirms booking (with Stripe Checkout for online payments).
5. **Post-Booking Lifecycle**: Receives booking reference (`LB-YYYY-XXXXXX`), email & push confirmation, views booking in `/account/bookings`, reschedules or cancels within policy window, and leaves a **Verified Booking Review** after completion.

## 2. Business Owner Journey
1. **Onboarding & Plan Selection**: Registers as Business Owner, selects Free / Professional / Business subscription plan (with Stripe Checkout for paid tiers), completes initial business profile submission.
2. **Listing Configuration**: Manages business details (English & Amharic), uploads photos with cover selection, defines services with duration/price/capacity, sets weekly opening hours and exception/blocked availability slots.
3. **Operations Dashboard (`/owner`)**: Monitors live KPIs (monthly revenue, booking volume, conversion/rating metrics, Recharts revenue & booking trends), confirms/completes/cancels booking requests, responds to verified customer reviews, views Stripe transactions & receipts, and upgrades/manages subscription.

## 3. Administrator Journey
1. **Platform Oversight (`/admin`)**: Reviews platform GMV, subscription MRR, booking growth charts, and pending business approvals.
2. **Moderation & Governance**: Approves, rejects (with reason), or suspends business listings; moderates flagged reviews; manages customer & owner accounts; administers categories & subcategories (bilingual `en`/`am`); configures platform settings and admin role permissions; audits sensitive events in immutable `AuditLog`.
