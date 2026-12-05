# LocalBook — Database Design (PostgreSQL + Prisma)

## Entity Summary
- **Identity & Security**: `User`, `RefreshToken`, `VerificationToken`, `FcmToken`
- **Catalog & Discovery**: `Category` (hierarchical `parentId` + bilingual `name`/`nameAm`), `Business` (`status`, geolocation `latitude`/`longitude`, ratings, policy hours), `BusinessPhoto`, `Service`, `OpeningHour`, `AvailabilitySlot`
- **Transactions & Engagement**: `Booking` (unique `referenceCode`, exact `startAt`/`endAt` intervals), `Payment` (Stripe session/intent/refund/receipt), `SubscriptionPlan`, `Subscription`, `SubscriptionInvoice`, `ProcessedWebhookEvent`
- **Community & Governance**: `Review` (`bookingId` unique constraint enforcing verified-booking-only reviews), `Favorite`, `RecentlyViewed`, `Notification` (bilingual + email/push delivery flags), `AuditLog`, `PlatformSetting`, `ContactInquiry`

## Integrity & Concurrency Guarantees
1. **Double-Booking Prevention**: Booking creation acquires a PostgreSQL transaction-scoped advisory lock (`pg_advisory_xact_lock(hashtext(businessId || ':' || bookingDate))`) and verifies live overlapping `Booking` counts against `service.capacity` and `AvailabilitySlot` capacity/block rules before inserting.
2. **Verified Reviews**: `Review.bookingId` is `@unique` and backend enforces `booking.status === 'COMPLETED'` and `booking.customerId === req.user.id`.
3. **Webhook Idempotency**: `ProcessedWebhookEvent` stores every processed Stripe `event.id` (`@unique`), preventing duplicate confirmations or subscription updates on retries.
4. **Indexing**: Composite indexes on `Business(status, city)`, `Business(categoryId, status)`, `Booking(businessId, bookingDate, status)`, `Booking(customerId, createdAt)`, `Notification(userId, isRead, createdAt)`, and `AuditLog(createdAt)`.
