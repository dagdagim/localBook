export const USER_ROLES = ['CUSTOMER', 'BUSINESS_OWNER', 'ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ADMIN_PERMISSIONS = [
  'MANAGE_BUSINESSES',
  'MANAGE_USERS',
  'MANAGE_CATEGORIES',
  'MANAGE_BOOKINGS',
  'MANAGE_FINANCE',
  'MANAGE_REVIEWS',
  'MANAGE_SETTINGS',
  'VIEW_AUDIT_LOGS',
] as const;
export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

export const BUSINESS_STATUSES = ['PENDING_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED'] as const;
export type BusinessStatus = (typeof BUSINESS_STATUSES)[number];

export const PRICE_TIERS = ['BUDGET', 'MODERATE', 'UPSCALE', 'LUXURY'] as const;
export type PriceTier = (typeof PRICE_TIERS)[number];

export const BOOKING_STATUSES = ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const PAYMENT_STATUSES = [
  'UNPAID',
  'PENDING',
  'PAID',
  'REFUNDED',
  'PARTIALLY_REFUNDED',
  'FAILED',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const SUBSCRIPTION_TIERS = ['FREE', 'PROFESSIONAL', 'BUSINESS'] as const;
export type SubscriptionTier = (typeof SUBSCRIPTION_TIERS)[number];

export const BILLING_INTERVALS = ['MONTHLY', 'ANNUAL'] as const;
export type BillingInterval = (typeof BILLING_INTERVALS)[number];

export const SUBSCRIPTION_STATUSES = [
  'ACTIVE',
  'PAST_DUE',
  'CANCELLED',
  'INCOMPLETE',
  'TRIALING',
] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const REVIEW_STATUSES = ['PUBLISHED', 'FLAGGED', 'HIDDEN'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const LANGUAGES = ['en', 'am'] as const;
export type Language = (typeof LANGUAGES)[number];

export const NOTIFICATION_TYPES = [
  'BOOKING_CONFIRMED',
  'BOOKING_REMINDER',
  'BOOKING_CANCELLED',
  'BOOKING_RESCHEDULED',
  'PAYMENT_CONFIRMED',
  'NEW_BOOKING_ALERT',
  'SUBSCRIPTION_RENEWAL',
  'REVIEW_RECEIVED',
  'BUSINESS_STATUS_UPDATED',
  'SYSTEM',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface PlanLimits {
  tier: SubscriptionTier;
  maxListings: number;
  maxServicesPerListing: number;
  maxPhotosPerListing: number;
  analyticsEnabled: boolean;
  aiPriorityBoost: boolean;
  monthlyPriceCents: number;
  annualPriceCents: number;
}

export const SUBSCRIPTION_PLAN_DEFAULTS: Record<SubscriptionTier, PlanLimits> = {
  FREE: {
    tier: 'FREE',
    maxListings: 1,
    maxServicesPerListing: 5,
    maxPhotosPerListing: 4,
    analyticsEnabled: false,
    aiPriorityBoost: false,
    monthlyPriceCents: 0,
    annualPriceCents: 0,
  },
  PROFESSIONAL: {
    tier: 'PROFESSIONAL',
    maxListings: 3,
    maxServicesPerListing: 20,
    maxPhotosPerListing: 15,
    analyticsEnabled: true,
    aiPriorityBoost: true,
    monthlyPriceCents: 3900,
    annualPriceCents: 37400,
  },
  BUSINESS: {
    tier: 'BUSINESS',
    maxListings: 15,
    maxServicesPerListing: 100,
    maxPhotosPerListing: 40,
    analyticsEnabled: true,
    aiPriorityBoost: true,
    monthlyPriceCents: 9900,
    annualPriceCents: 95000,
  },
};

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;
