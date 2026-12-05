import crypto from 'crypto';
import request from 'supertest';
import Stripe from 'stripe';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { setOpenAIClientForTest } from '../src/config/openai.js';
import { setStripeClientForTest } from '../src/config/stripe.js';

const app = createApp();
const runId = crypto.randomBytes(4).toString('hex');

describe('LocalBook API Integration Suite', () => {
  const customerEmail = `vitest.customer.${runId}@localbook.dev`;
  const ownerEmail = `vitest.owner.${runId}@localbook.dev`;
  const testPassword = 'TestPassword2026!';
  let customerToken = '';
  let ownerToken = '';
  let adminToken = '';
  let createdBusinessId = '';
  let createdServiceId = '';
  let createdBookingId = '';

  beforeAll(async () => {
    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@localbook.dev', password: 'LocalBookAdmin2026!' });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.data.accessToken;
  });

  afterAll(async () => {
    setStripeClientForTest(null);
    setOpenAIClientForTest(null);

    if (createdBusinessId) {
      await prisma.booking.deleteMany({ where: { businessId: createdBusinessId } });
      await prisma.business.deleteMany({ where: { id: createdBusinessId } });
    }
    await prisma.user.deleteMany({
      where: { email: { in: [customerEmail, ownerEmail] } },
    });
    await prisma.$disconnect();
  });

  it('serves health check and OpenAPI documentation spec', async () => {
    const health = await request(app).get('/health');
    expect(health.status).toBe(200);
    expect(health.body.data.status).toBe('ok');

    const docs = await request(app).get('/api/docs.json');
    expect(docs.status).toBe(200);
    expect(docs.body.openapi).toBe('3.0.3');
  });

  it('registers, verifies email, logs in, rotates refresh token, and enforces RBAC', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Vitest Customer',
      email: customerEmail,
      password: testPassword,
      role: 'CUSTOMER',
      preferredLanguage: 'en',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.data.user.role).toBe('CUSTOMER');
    customerToken = reg.body.data.accessToken;

    const verifyToken = reg.body.data.verificationTokenForTest;
    expect(verifyToken).toBeTruthy();

    const verified = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyToken });
    expect(verified.status).toBe(200);

    // Refresh cookie rotation
    const cookies = reg.headers['set-cookie'];
    const refreshed = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookies);
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.accessToken).toBeTruthy();
    customerToken = refreshed.body.data.accessToken;

    // RBAC check: customer must NOT access owner or admin routes
    const ownerAttempt = await request(app)
      .get('/api/v1/owner/analytics')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(ownerAttempt.status).toBe(403);

    const adminAttempt = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(adminAttempt.status).toBe(403);
  });

  it('allows business owner creation, enforces Free plan listing limit, and supports admin approval', async () => {
    const regOwner = await request(app).post('/api/v1/auth/register').send({
      name: 'Vitest Owner',
      email: ownerEmail,
      password: testPassword,
      role: 'BUSINESS_OWNER',
      preferredLanguage: 'en',
    });
    expect(regOwner.status).toBe(201);
    ownerToken = regOwner.body.data.accessToken;

    const cats = await request(app).get('/api/v1/categories');
    expect(cats.status).toBe(200);
    const firstCatId = cats.body.data[0].id;

    const createBiz = await request(app)
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        categoryId: firstCatId,
        name: `Atelier Vitest ${runId}`,
        tagline: 'Quiet courtyard testing venue in Bole',
        description: 'A real PostgreSQL-backed venue created during automated integration testing.',
        priceTier: 'MODERATE',
        currency: 'USD',
        email: ownerEmail,
        phone: '+251 11 555 0000',
        addressLine1: '10 Bole Medhanialem',
        neighborhood: 'Bole',
        city: 'Addis Ababa',
        country: 'Ethiopia',
        latitude: 9.0,
        longitude: 38.78,
        cancellationPolicyHours: 24,
        reschedulePolicyHours: 12,
      });
    expect(createBiz.status).toBe(201);
    expect(createBiz.body.data.status).toBe('PENDING_REVIEW');
    createdBusinessId = createBiz.body.data.id;

    // Free plan allows 1 listing max; second creation must be rejected with 403
    const secondBiz = await request(app)
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        categoryId: firstCatId,
        name: `Second Atelier ${runId}`,
        tagline: 'Should exceed free plan limit',
        description: 'Should fail plan limit verification gracefully with 403.',
        priceTier: 'BUDGET',
        currency: 'USD',
        email: ownerEmail,
        phone: '+251 11 555 0001',
        addressLine1: '11 Bole',
        neighborhood: 'Bole',
        city: 'Addis Ababa',
        country: 'Ethiopia',
        latitude: 9.01,
        longitude: 38.79,
      });
    expect(secondBiz.status).toBe(403);
    expect(secondBiz.body.error.code).toBe('PLAN_LISTING_LIMIT_REACHED');

    // Add a capacity=1 service
    const svcRes = await request(app)
      .post(`/api/v1/businesses/${createdBusinessId}/services`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Private Tasting Session',
        durationMinutes: 60,
        priceCents: 4500,
        currency: 'USD',
        capacity: 1,
        isActive: true,
        sortOrder: 0,
      });
    expect(svcRes.status).toBe(201);
    createdServiceId = svcRes.body.data.id;

    // Admin approves business & audit log is recorded
    const modRes = await request(app)
      .patch(`/api/v1/admin/businesses/${createdBusinessId}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'APPROVED' });
    expect(modRes.status).toBe(200);
    expect(modRes.body.data.status).toBe('APPROVED');
  });

  it('prevents concurrent double bookings via PostgreSQL advisory lock', async () => {
    const future = new Date();
    future.setUTCDate(future.getUTCDate() + 5);
    const targetDate = future.toISOString().slice(0, 10);

    const slotsRes = await request(app).get('/api/v1/bookings/slots').query({
      businessId: createdBusinessId,
      serviceId: createdServiceId,
      date: targetDate,
    });
    expect(slotsRes.status).toBe(200);
    const firstSlot = slotsRes.body.data.slots.find((s: { available: boolean }) => s.available);
    expect(firstSlot).toBeTruthy();

    // Fire two simultaneous booking attempts on the exact same slot (capacity = 1)
    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          businessId: createdBusinessId,
          serviceId: createdServiceId,
          bookingDate: targetDate,
          startTime: firstSlot.startTime,
          guestCount: 1,
          payNow: true,
        }),
      request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          businessId: createdBusinessId,
          serviceId: createdServiceId,
          bookingDate: targetDate,
          startTime: firstSlot.startTime,
          guestCount: 1,
          payNow: true,
        }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const winningResponse = r1.status === 201 ? r1 : r2;
    createdBookingId = winningResponse.body.data.id;
  });

  it('verifies Stripe webhook signature and enforces idempotency', async () => {
    const fakeStripe = new Stripe('sk_test_mock_key_for_vitest');
    setStripeClientForTest(fakeStripe);
    env.STRIPE_WEBHOOK_SECRET = 'whsec_test_secret_for_vitest';

    // Create a pending Payment record to settle via webhook
    const sessionId = `cs_test_${runId}`;
    await prisma.payment.create({
      data: {
        bookingId: createdBookingId,
        userId: (await prisma.booking.findUniqueOrThrow({ where: { id: createdBookingId } })).customerId,
        businessId: createdBusinessId,
        amountCents: 4500,
        currency: 'USD',
        status: 'PENDING',
        stripeCheckoutSessionId: sessionId,
      },
    });

    const eventPayload = JSON.stringify({
      id: `evt_test_${runId}`,
      object: 'event',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: sessionId,
          object: 'checkout.session',
          metadata: {
            kind: 'BOOKING_PAYMENT',
            bookingId: createdBookingId,
          },
        },
      },
    });

    // Reject forged/invalid signature
    const badRes = await request(app)
      .post('/api/v1/webhooks/stripe')
      .set('Stripe-Signature', 't=123,v1=invalid')
      .set('Content-Type', 'application/json')
      .send(eventPayload);
    expect(badRes.status).toBe(400);

    // Valid signed webhook settles payment & confirms booking
    const header = fakeStripe.webhooks.generateTestHeaderString({
      payload: eventPayload,
      secret: env.STRIPE_WEBHOOK_SECRET,
    });

    const okRes = await request(app)
      .post('/api/v1/webhooks/stripe')
      .set('Stripe-Signature', header)
      .set('Content-Type', 'application/json')
      .send(eventPayload);
    expect(okRes.status).toBe(200);
    expect(okRes.body.skipped).toBe(false);

    const updatedBooking = await prisma.booking.findUniqueOrThrow({
      where: { id: createdBookingId },
    });
    expect(updatedBooking.status).toBe('CONFIRMED');
    expect(updatedBooking.paymentStatus).toBe('PAID');

    // Duplicate delivery is safely skipped
    const dupRes = await request(app)
      .post('/api/v1/webhooks/stripe')
      .set('Stripe-Signature', header)
      .set('Content-Type', 'application/json')
      .send(eventPayload);
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.skipped).toBe(true);

    // Simulate Stripe Dashboard partial refund via signed charge.refunded webhook
    const piId = `pi_test_${runId}`;
    await prisma.payment.updateMany({
      where: { bookingId: createdBookingId },
      data: { stripePaymentIntentId: piId },
    });
    const refundPayload = JSON.stringify({
      id: `evt_refund_${runId}`,
      object: 'event',
      type: 'charge.refunded',
      data: {
        object: {
          id: `ch_test_${runId}`,
          object: 'charge',
          payment_intent: piId,
          amount_refunded: 2000,
          refunds: { data: [{ id: `re_test_${runId}` }] },
        },
      },
    });
    const refundHeader = fakeStripe.webhooks.generateTestHeaderString({
      payload: refundPayload,
      secret: env.STRIPE_WEBHOOK_SECRET,
    });
    const refundRes = await request(app)
      .post('/api/v1/webhooks/stripe')
      .set('Stripe-Signature', refundHeader)
      .set('Content-Type', 'application/json')
      .send(refundPayload);
    expect(refundRes.status).toBe(200);
    expect(refundRes.body.skipped).toBe(false);

    const refundedBooking = await prisma.booking.findUniqueOrThrow({
      where: { id: createdBookingId },
    });
    expect(refundedBooking.paymentStatus).toBe('PARTIALLY_REFUNDED');
  });

  it('grounds Ask LocalBook AI recommendations in real PostgreSQL listings via tool calling', async () => {
    let callCount = 0;
    const mockOpenAI = {
      chat: {
        completions: {
          create: async () => {
            callCount += 1;
            if (callCount === 1) {
              return {
                choices: [
                  {
                    message: {
                      role: 'assistant',
                      content: null,
                      tool_calls: [
                        {
                          id: 'call_search_1',
                          type: 'function',
                          function: {
                            name: 'search_listings',
                            arguments: JSON.stringify({
                              city: 'Addis Ababa',
                              category: 'dining',
                              maxPriceDollars: 100,
                            }),
                          },
                        },
                      ],
                    },
                  },
                ],
              };
            }
            return {
              choices: [
                {
                  message: {
                    role: 'assistant',
                    content:
                      'I found [Saffron & Stone Bistro](/businesses/saffron-stone-bistro) in Bole for a romantic dinner under $100.',
                  },
                },
              ],
            };
          },
        },
      },
    };
    setOpenAIClientForTest(mockOpenAI as never);

    const aiRes = await request(app)
      .post('/api/v1/ai/ask')
      .send({
        message: 'I need a romantic restaurant in Addis Ababa under $100',
        language: 'en',
      });

    expect(aiRes.status).toBe(200);
    expect(aiRes.body.data.reply).toContain('Saffron & Stone Bistro');
    expect(aiRes.body.data.recommendedBusinesses.length).toBeGreaterThan(0);
    expect(
      aiRes.body.data.recommendedBusinesses.some(
        (b: { slug: string }) => b.slug === 'saffron-stone-bistro',
      ),
    ).toBe(true);
  });
});
