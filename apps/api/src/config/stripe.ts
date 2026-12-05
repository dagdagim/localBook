import Stripe from 'stripe';
import { env } from './env.js';
import { ServiceUnavailableError } from '../utils/errors.js';

let stripeClient: Stripe | null = null;

export function getStripeClientOptional(): Stripe | null {
  if (stripeClient) return stripeClient;
  if (!env.STRIPE_SECRET_KEY) return null;
  stripeClient = new Stripe(env.STRIPE_SECRET_KEY, {
    apiVersion: '2025-02-24.acacia',
  });
  return stripeClient;
}

export function requireStripeClient(): Stripe {
  const client = getStripeClientOptional();
  if (!client) {
    throw new ServiceUnavailableError(
      'Stripe payments are not configured on the server. Set STRIPE_SECRET_KEY in environment variables.',
      'STRIPE_NOT_CONFIGURED',
    );
  }
  return client;
}

export function setStripeClientForTest(client: Stripe | null) {
  stripeClient = client;
}
