import React from 'react';

export function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">Legal</p>
      <h1 className="mt-2 font-editorial text-4xl font-normal text-ink-primary">
        Terms of Service
      </h1>
      <p className="mt-2 text-xs text-ink-muted">Last updated: December 2026</p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-ink-secondary">
        <section>
          <h2 className="font-editorial text-xl font-medium text-ink-primary">
            1. Platform Role & Reservations
          </h2>
          <p className="mt-2">
            LocalBook provides real-time venue discovery, dynamic availability scheduling, and Stripe-powered payment facilitation between guests and independent businesses. Each venue sets its own service prices, opening hours, and cancellation or rescheduling cutoffs displayed prior to booking.
          </p>
        </section>
        <section>
          <h2 className="font-editorial text-xl font-medium text-ink-primary">
            2. Payments, Refunds & Subscriptions
          </h2>
          <p className="mt-2">
            Online payments are processed exclusively through Stripe Checkout. LocalBook never stores raw payment card numbers or CVV codes. Cancellations made within a venue’s stated free-cancellation window qualify for full refund processing back to the original payment method. Business Owner subscriptions renew automatically according to the selected monthly or annual interval unless cancelled prior to period end.
          </p>
        </section>
        <section>
          <h2 className="font-editorial text-xl font-medium text-ink-primary">
            3. Verified Reviews & Conduct
          </h2>
          <p className="mt-2">
            Only customers with completed reservations may submit verified reviews. LocalBook administrators reserve the right to hide or moderate content that violates safety or anti-spam standards.
          </p>
        </section>
      </div>
    </article>
  );
}

export function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">Legal</p>
      <h1 className="mt-2 font-editorial text-4xl font-normal text-ink-primary">
        Privacy Policy
      </h1>
      <p className="mt-2 text-xs text-ink-muted">Last updated: December 2026</p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-ink-secondary">
        <section>
          <h2 className="font-editorial text-xl font-medium text-ink-primary">
            1. Data We Collect
          </h2>
          <p className="mt-2">
            We collect account details (name, email, phone, language preference), reservation records, notification preferences, and optional device push tokens (Firebase Cloud Messaging) required to deliver booking confirmations and reminders.
          </p>
        </section>
        <section>
          <h2 className="font-editorial text-xl font-medium text-ink-primary">
            2. Security & Session Lifecycle
          </h2>
          <p className="mt-2">
            Passwords are salted and hashed with bcrypt. Refresh tokens are cryptographically hashed in PostgreSQL and rotated on each refresh with reuse detection. All third-party API secrets (Stripe, OpenAI, Google OAuth, Firebase Admin) remain strictly server-side.
          </p>
        </section>
      </div>
    </article>
  );
}
