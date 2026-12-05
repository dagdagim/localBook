import { z } from 'zod';
import {
  ADMIN_PERMISSIONS,
  BILLING_INTERVALS,
  BOOKING_STATUSES,
  BUSINESS_STATUSES,
  LANGUAGES,
  PRICE_TIERS,
  REVIEW_STATUSES,
  SUBSCRIPTION_TIERS,
  USER_ROLES,
} from './constants.js';

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128)
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  password: passwordSchema,
  role: z.enum(['CUSTOMER', 'BUSINESS_OWNER']).default('CUSTOMER'),
  phone: z.string().trim().max(30).optional(),
  preferredLanguage: z.enum(LANGUAGES).default('en'),
});

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

export const googleAuthSchema = z.object({
  credential: z.string().min(1),
  role: z.enum(['CUSTOMER', 'BUSINESS_OWNER']).optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  password: passwordSchema,
});

export const verifyEmailSchema = z.object({
  token: z.string().min(10),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  avatarUrl: z.string().url().nullable().optional(),
  preferredLanguage: z.enum(LANGUAGES).optional(),
  onboardingCompleted: z.boolean().optional(),
});

export const onboardingSchema = z.object({
  preferredLanguage: z.enum(LANGUAGES).default('en'),
  phone: z.string().trim().max(30).optional(),
  interests: z.array(z.string()).max(10).optional(),
});

export const registerFcmTokenSchema = z.object({
  token: z.string().min(10).max(512),
  deviceLabel: z.string().trim().max(100).optional(),
});

export const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  nameAm: z.string().trim().min(1).max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/),
  description: z.string().trim().max(400).optional(),
  descriptionAm: z.string().trim().max(400).optional(),
  icon: z.string().trim().max(40).default('Compass'),
  imageUrl: z.string().trim().max(500).optional(),
  parentId: z.string().uuid().nullable().optional(),
  sortOrder: z.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

export const updateCategorySchema = createCategorySchema.partial();

export const openingHourInputSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  openTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  closeTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  isClosed: z.boolean().default(false),
});

export const createBusinessSchema = z.object({
  categoryId: z.string().uuid(),
  subcategoryId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(2).max(120),
  nameAm: z.string().trim().max(140).optional(),
  tagline: z.string().trim().min(5).max(200),
  taglineAm: z.string().trim().max(220).optional(),
  description: z.string().trim().min(20).max(4000),
  descriptionAm: z.string().trim().max(4000).optional(),
  priceTier: z.enum(PRICE_TIERS).default('MODERATE'),
  currency: z.string().trim().length(3).toUpperCase().default('USD'),
  email: z.string().trim().email(),
  phone: z.string().trim().min(5).max(30),
  website: z.string().trim().url().nullable().optional().or(z.literal('')),
  addressLine1: z.string().trim().min(3).max(200),
  neighborhood: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
  country: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().max(20).optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  cancellationPolicyHours: z.number().int().min(0).max(168).default(24),
  reschedulePolicyHours: z.number().int().min(0).max(168).default(12),
  cancellationPolicyText: z.string().trim().max(500).optional(),
  openingHours: z.array(openingHourInputSchema).length(7).optional(),
});

export const updateBusinessSchema = createBusinessSchema.partial();

export const createServiceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  nameAm: z.string().trim().max(140).optional(),
  description: z.string().trim().max(1000).optional(),
  descriptionAm: z.string().trim().max(1000).optional(),
  durationMinutes: z.number().int().min(10).max(720),
  priceCents: z.number().int().min(0).max(5000000),
  currency: z.string().trim().length(3).toUpperCase().default('USD'),
  capacity: z.number().int().min(1).max(100).default(1),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(0),
});

export const updateServiceSchema = createServiceSchema.partial();

export const upsertAvailabilitySlotSchema = z.object({
  serviceId: z.string().uuid().nullable().optional(),
  dayOfWeek: z.number().int().min(0).max(6).nullable().optional(),
  specificDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  capacity: z.number().int().min(1).max(100).default(1),
  isBlocked: z.boolean().default(false),
});

export const createBookingSchema = z.object({
  businessId: z.string().uuid(),
  serviceId: z.string().uuid(),
  bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  guestCount: z.number().int().min(1).max(20).default(1),
  customerNotes: z.string().trim().max(600).optional(),
  payNow: z.boolean().default(true),
});

export const rescheduleBookingSchema = z.object({
  bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  reason: z.string().trim().max(300).optional(),
});

export const cancelBookingSchema = z.object({
  reason: z.string().trim().min(3).max(400),
});

export const ownerBookingStatusSchema = z.object({
  status: z.enum(BOOKING_STATUSES),
  ownerNotes: z.string().trim().max(500).optional(),
  cancellationReason: z.string().trim().max(400).optional(),
});

export const createReviewSchema = z.object({
  bookingId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(3).max(120),
  comment: z.string().trim().min(10).max(2000),
});

export const ownerReviewReplySchema = z.object({
  ownerReply: z.string().trim().min(3).max(1200),
});

export const subscriptionCheckoutSchema = z.object({
  tier: z.enum(SUBSCRIPTION_TIERS),
  billingInterval: z.enum(BILLING_INTERVALS).default('MONTHLY'),
});

export const aiChatSchema = z.object({
  message: z.string().trim().min(2).max(1000),
  city: z.string().trim().max(80).optional(),
  language: z.enum(LANGUAGES).default('en'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(2000),
      }),
    )
    .max(12)
    .default([]),
});

export const adminBusinessModerationSchema = z.object({
  status: z.enum(BUSINESS_STATUSES),
  rejectionReason: z.string().trim().max(500).optional(),
  isFeatured: z.boolean().optional(),
});

export const adminUserUpdateSchema = z.object({
  role: z.enum(USER_ROLES).optional(),
  isSuspended: z.boolean().optional(),
  adminPermissions: z.array(z.enum(ADMIN_PERMISSIONS)).optional(),
});

export const adminReviewModerationSchema = z.object({
  status: z.enum(REVIEW_STATUSES),
  moderationNote: z.string().trim().max(400).optional(),
});

export const contactInquirySchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  subject: z.string().trim().min(3).max(150),
  message: z.string().trim().min(15).max(3000),
});
