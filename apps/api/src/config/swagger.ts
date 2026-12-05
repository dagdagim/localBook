import swaggerJsdoc from 'swagger-jsdoc';
import { env } from './env.js';

export const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'LocalBook Platform API',
      version: '1.0.0',
      description:
        'Production REST API for LocalBook local discovery, slot booking, Stripe payments & subscriptions, AI concierge, owner portal, and admin governance.',
    },
    servers: [{ url: `${env.API_URL}/api/v1`, description: 'API v1' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    tags: [
      { name: 'Auth', description: 'Authentication, Google OAuth, token lifecycle' },
      { name: 'Discovery', description: 'Categories, businesses, search, maps' },
      { name: 'Bookings', description: 'Availability slots and concurrency-safe reservations' },
      { name: 'Payments', description: 'Stripe Checkout, receipts, refunds, webhooks' },
      { name: 'Subscriptions', description: 'Owner SaaS plans, upgrades, invoices' },
      { name: 'Reviews', description: 'Verified booking reviews and owner responses' },
      { name: 'Owner', description: 'Business owner dashboard & management' },
      { name: 'Admin', description: 'Platform administration & audit logs' },
      { name: 'AI', description: 'Ask LocalBook grounded AI concierge' },
    ],
  },
  apis: ['./src/modules/**/*.routes.ts'],
});
