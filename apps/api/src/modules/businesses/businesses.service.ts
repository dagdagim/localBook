import fs from 'fs';
import path from 'path';
import type { BusinessStatus, PriceTier, Prisma } from '@prisma/client';
import { SUBSCRIPTION_PLAN_DEFAULTS, type SubscriptionTier } from '@localbook/shared';
import { prisma } from '../../config/database.js';
import { uploadRoot } from '../../middleware/upload.js';
import { recordAuditLog } from '../../utils/audit.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors.js';
import { calculateDistanceKm } from '../../utils/geo.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';
import { slugify } from '../../utils/slug.js';

export interface BusinessSearchParams {
  q?: string;
  category?: string;
  subcategory?: string;
  city?: string;
  neighborhood?: string;
  priceTier?: string;
  minRating?: number;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  availableOn?: string;
  featured?: boolean;
  sort?: string;
  page?: number;
  limit?: number;
}

async function getOwnerPlanLimits(ownerId: string) {
  const sub = await prisma.subscription.findUnique({
    where: { userId: ownerId },
    include: { plan: true },
  });
  if (sub && (sub.status === 'ACTIVE' || sub.status === 'TRIALING')) {
    return sub.plan;
  }
  return SUBSCRIPTION_PLAN_DEFAULTS.FREE;
}

async function assertOwnerAccess(businessId: string, userId: string, userRole: string) {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    include: {
      photos: true,
      services: true,
    },
  });
  if (!business) throw new NotFoundError('Business not found');
  if (userRole !== 'ADMIN' && business.ownerId !== userId) {
    throw new ForbiddenError('You do not own this business listing');
  }
  return business;
}

export async function searchBusinesses(params: BusinessSearchParams) {
  const { page, limit, skip } = parsePagination(params as unknown as Record<string, unknown>, 48);

  const where: Prisma.BusinessWhereInput = {
    status: 'APPROVED',
  };

  if (params.q?.trim()) {
    const q = params.q.trim();
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { nameAm: { contains: q, mode: 'insensitive' } },
      { tagline: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
      { neighborhood: { contains: q, mode: 'insensitive' } },
      { city: { contains: q, mode: 'insensitive' } },
      { services: { some: { isActive: true, name: { contains: q, mode: 'insensitive' } } } },
    ];
  }

  if (params.category?.trim()) {
    const cat = params.category.trim();
    where.category = {
      OR: [{ slug: cat }, { id: cat }],
    };
  }

  if (params.subcategory?.trim()) {
    const sub = params.subcategory.trim();
    where.subcategory = {
      OR: [{ slug: sub }, { id: sub }],
    };
  }

  if (params.city?.trim()) {
    where.city = { equals: params.city.trim(), mode: 'insensitive' };
  }

  if (params.neighborhood?.trim()) {
    where.neighborhood = { contains: params.neighborhood.trim(), mode: 'insensitive' };
  }

  if (params.priceTier?.trim()) {
    const tiers = params.priceTier
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean) as PriceTier[];
    if (tiers.length > 0) {
      where.priceTier = { in: tiers };
    }
  }

  if (params.minRating && Number(params.minRating) > 0) {
    where.averageRating = { gte: Number(params.minRating) };
  }

  if (params.featured) {
    where.isFeatured = true;
  }

  if (params.availableOn && /^\d{4}-\d{2}-\d{2}$/.test(params.availableOn)) {
    const dateObj = new Date(`${params.availableOn}T00:00:00Z`);
    const dayOfWeek = dateObj.getUTCDay();
    where.openingHours = {
      some: {
        dayOfWeek,
        isClosed: false,
      },
    };
  }

  let orderBy: Prisma.BusinessOrderByWithRelationInput[] = [
    { isFeatured: 'desc' },
    { averageRating: 'desc' },
    { bookingCount: 'desc' },
  ];

  switch (params.sort) {
    case 'rating':
      orderBy = [{ averageRating: 'desc' }, { reviewCount: 'desc' }];
      break;
    case 'most_booked':
      orderBy = [{ bookingCount: 'desc' }, { averageRating: 'desc' }];
      break;
    case 'newest':
      orderBy = [{ createdAt: 'desc' }];
      break;
    default:
      break;
  }

  const allCandidates = await prisma.business.findMany({
    where,
    orderBy,
    include: {
      category: true,
      subcategory: true,
      photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }], take: 4 },
      services: { where: { isActive: true }, orderBy: { priceCents: 'asc' }, take: 4 },
      openingHours: { orderBy: { dayOfWeek: 'asc' } },
      owner: {
        select: {
          id: true,
          name: true,
          subscription: { select: { plan: { select: { tier: true, aiPriorityBoost: true } } } },
        },
      },
    },
  });

  // Compute distance & optional radius filter + price sorting
  let enriched = allCandidates.map((b) => {
    const minServicePriceCents = b.services[0]?.priceCents ?? 0;
    const distanceKm =
      params.lat !== undefined && params.lng !== undefined
        ? calculateDistanceKm(Number(params.lat), Number(params.lng), b.latitude, b.longitude)
        : null;

    return {
      ...b,
      minServicePriceCents,
      distanceKm,
    };
  });

  if (params.radiusKm && params.lat !== undefined && params.lng !== undefined) {
    const maxKm = Number(params.radiusKm);
    enriched = enriched.filter((b) => b.distanceKm !== null && b.distanceKm <= maxKm);
  }

  if (params.sort === 'price_asc') {
    enriched.sort((a, b) => a.minServicePriceCents - b.minServicePriceCents);
  } else if (params.sort === 'price_desc') {
    enriched.sort((a, b) => b.minServicePriceCents - a.minServicePriceCents);
  } else if (params.sort === 'distance' && params.lat !== undefined && params.lng !== undefined) {
    enriched.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
  }

  const total = enriched.length;
  const paged = enriched.slice(skip, skip + limit);

  return {
    items: paged,
    meta: buildPaginationMeta(page, limit, total),
  };
}

export async function getSearchSuggestions(q: string) {
  const term = q.trim();
  if (!term) return { businesses: [], categories: [], locations: [] };

  const [businesses, categories, cities] = await Promise.all([
    prisma.business.findMany({
      where: {
        status: 'APPROVED',
        OR: [
          { name: { contains: term, mode: 'insensitive' } },
          { neighborhood: { contains: term, mode: 'insensitive' } },
        ],
      },
      select: { id: true, name: true, nameAm: true, slug: true, city: true, neighborhood: true },
      take: 5,
    }),
    prisma.category.findMany({
      where: {
        isActive: true,
        OR: [
          { name: { contains: term, mode: 'insensitive' } },
          { nameAm: { contains: term, mode: 'insensitive' } },
        ],
      },
      select: { id: true, name: true, nameAm: true, slug: true },
      take: 4,
    }),
    prisma.business.findMany({
      where: {
        status: 'APPROVED',
        OR: [
          { city: { contains: term, mode: 'insensitive' } },
          { neighborhood: { contains: term, mode: 'insensitive' } },
        ],
      },
      select: { city: true, neighborhood: true },
      distinct: ['city', 'neighborhood'],
      take: 4,
    }),
  ]);

  return { businesses, categories, locations: cities };
}

export async function getHomepageHighlights() {
  const [featured, recommended, categories, approvedAll] = await Promise.all([
    prisma.business.findMany({
      where: { status: 'APPROVED', isFeatured: true },
      orderBy: [{ averageRating: 'desc' }, { bookingCount: 'desc' }],
      take: 4,
      include: {
        category: true,
        photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }], take: 3 },
        services: { where: { isActive: true }, orderBy: { priceCents: 'asc' }, take: 2 },
      },
    }),
    prisma.business.findMany({
      where: { status: 'APPROVED' },
      orderBy: [{ bookingCount: 'desc' }, { averageRating: 'desc' }],
      take: 6,
      include: {
        category: true,
        photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }], take: 2 },
        services: { where: { isActive: true }, orderBy: { priceCents: 'asc' }, take: 2 },
      },
    }),
    prisma.category.findMany({
      where: { isActive: true, parentId: null },
      orderBy: { sortOrder: 'asc' },
      include: {
        _count: { select: { businesses: { where: { status: 'APPROVED' } } } },
      },
    }),
    prisma.business.findMany({
      where: { status: 'APPROVED' },
      select: {
        city: true,
        country: true,
        neighborhood: true,
        photos: { where: { isCover: true }, take: 1, select: { url: true } },
      },
    }),
  ]);

  const destMap = new Map<
    string,
    { city: string; country: string; neighborhoods: Set<string>; count: number; imageUrl: string }
  >();

  for (const b of approvedAll) {
    const existing = destMap.get(b.city);
    const img = b.photos[0]?.url ?? '';
    if (existing) {
      existing.count += 1;
      existing.neighborhoods.add(b.neighborhood);
      if (!existing.imageUrl && img) existing.imageUrl = img;
    } else {
      destMap.set(b.city, {
        city: b.city,
        country: b.country,
        neighborhoods: new Set([b.neighborhood]),
        count: 1,
        imageUrl: img,
      });
    }
  }

  const trendingDestinations = Array.from(destMap.values()).map((d) => ({
    city: d.city,
    country: d.country,
    neighborhoods: Array.from(d.neighborhoods),
    count: d.count,
    imageUrl: d.imageUrl,
  }));

  return {
    featured,
    recommended,
    categories,
    trendingDestinations,
  };
}

export async function getBusinessDetail(slugOrId: string, viewerUserId?: string) {
  const business = await prisma.business.findFirst({
    where: {
      OR: [{ slug: slugOrId }, { id: slugOrId }],
    },
    include: {
      category: true,
      subcategory: true,
      photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }] },
      openingHours: { orderBy: { dayOfWeek: 'asc' } },
      services: { where: { isActive: true }, orderBy: [{ sortOrder: 'asc' }, { priceCents: 'asc' }] },
      availabilitySlots: { orderBy: [{ specificDate: 'asc' }, { dayOfWeek: 'asc' }, { startTime: 'asc' }] },
      owner: { select: { id: true, name: true, avatarUrl: true } },
      reviews: {
        where: { status: 'PUBLISHED' },
        orderBy: { createdAt: 'desc' },
        take: 25,
        include: {
          customer: { select: { id: true, name: true, avatarUrl: true } },
        },
      },
    },
  });

  if (!business) {
    throw new NotFoundError('Business listing not found');
  }

  if (business.status !== 'APPROVED' && business.ownerId !== viewerUserId) {
    // Allow admins or owners via dedicated routes; public lookup hides non-approved unless owner
    const viewer = viewerUserId
      ? await prisma.user.findUnique({ where: { id: viewerUserId }, select: { role: true } })
      : null;
    if (viewer?.role !== 'ADMIN') {
      throw new NotFoundError('Business listing is not currently public');
    }
  }

  // Increment view count & track recently viewed non-blockingly
  prisma.business
    .update({ where: { id: business.id }, data: { viewCount: { increment: 1 } } })
    .catch(() => {});

  let isFavorited = false;
  if (viewerUserId) {
    const [fav] = await Promise.all([
      prisma.favorite.findUnique({
        where: { userId_businessId: { userId: viewerUserId, businessId: business.id } },
      }),
      prisma.recentlyViewed.upsert({
        where: { userId_businessId: { userId: viewerUserId, businessId: business.id } },
        update: { viewedAt: new Date() },
        create: { userId: viewerUserId, businessId: business.id },
      }),
    ]);
    isFavorited = Boolean(fav);
  }

  // Compute star breakdown
  const ratingCounts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const rev of business.reviews) {
    ratingCounts[rev.rating] = (ratingCounts[rev.rating] ?? 0) + 1;
  }

  return {
    ...business,
    isFavorited,
    ratingBreakdown: ratingCounts,
  };
}

export async function listOwnerBusinesses(ownerId: string) {
  const [businesses, planLimits] = await Promise.all([
    prisma.business.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'desc' },
      include: {
        category: true,
        photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }] },
        services: { orderBy: { sortOrder: 'asc' } },
        openingHours: { orderBy: { dayOfWeek: 'asc' } },
        availabilitySlots: true,
        _count: {
          select: { bookings: true, reviews: true, favorites: true },
        },
      },
    }),
    getOwnerPlanLimits(ownerId),
  ]);

  return { businesses, planLimits };
}

export async function createBusiness(
  ownerId: string,
  ownerRole: string,
  data: {
    categoryId: string;
    subcategoryId?: string | null;
    name: string;
    nameAm?: string;
    tagline: string;
    taglineAm?: string;
    description: string;
    descriptionAm?: string;
    priceTier: PriceTier;
    currency: string;
    email: string;
    phone: string;
    website?: string | null;
    addressLine1: string;
    neighborhood: string;
    city: string;
    country: string;
    postalCode?: string;
    latitude: number;
    longitude: number;
    cancellationPolicyHours: number;
    reschedulePolicyHours: number;
    cancellationPolicyText?: string;
    openingHours?: Array<{ dayOfWeek: number; openTime: string; closeTime: string; isClosed: boolean }>;
  },
) {
  if (ownerRole !== 'ADMIN') {
    const limits = await getOwnerPlanLimits(ownerId);
    const currentCount = await prisma.business.count({ where: { ownerId } });
    if (currentCount >= limits.maxListings) {
      throw new ForbiddenError(
        `Your current subscription plan allows up to ${limits.maxListings} business listing(s). Please upgrade your plan to add more.`,
        'PLAN_LISTING_LIMIT_REACHED',
      );
    }
  }

  const baseSlug = slugify(data.name) || 'localbook-venue';
  const existingSlugCount = await prisma.business.count({
    where: { slug: { startsWith: baseSlug } },
  });
  const slug = existingSlugCount > 0 ? `${baseSlug}-${existingSlugCount + 1}` : baseSlug;

  const defaultHours = Array.from({ length: 7 }, (_, dayOfWeek) => ({
    dayOfWeek,
    openTime: '09:00',
    closeTime: '21:00',
    isClosed: false,
  }));

  const business = await prisma.business.create({
    data: {
      ownerId,
      categoryId: data.categoryId,
      subcategoryId: data.subcategoryId ?? null,
      name: data.name,
      nameAm: data.nameAm ?? null,
      slug,
      tagline: data.tagline,
      taglineAm: data.taglineAm ?? null,
      description: data.description,
      descriptionAm: data.descriptionAm ?? null,
      status: (ownerRole === 'ADMIN' ? 'APPROVED' : 'PENDING_REVIEW') as BusinessStatus,
      priceTier: data.priceTier,
      currency: data.currency,
      email: data.email,
      phone: data.phone,
      website: data.website || null,
      addressLine1: data.addressLine1,
      neighborhood: data.neighborhood,
      city: data.city,
      country: data.country,
      postalCode: data.postalCode ?? null,
      latitude: data.latitude,
      longitude: data.longitude,
      cancellationPolicyHours: data.cancellationPolicyHours,
      reschedulePolicyHours: data.reschedulePolicyHours,
      cancellationPolicyText: data.cancellationPolicyText ?? null,
      openingHours: {
        create: data.openingHours ?? defaultHours,
      },
    },
    include: {
      category: true,
      openingHours: true,
      photos: true,
      services: true,
    },
  });

  await recordAuditLog({
    actorId: ownerId,
    actorRole: ownerRole,
    action: 'BUSINESS_CREATED',
    entityType: 'Business',
    entityId: business.id,
    details: { name: business.name, status: business.status },
  });

  return business;
}

export async function updateBusiness(
  businessId: string,
  userId: string,
  userRole: string,
  data: Record<string, unknown>,
) {
  await assertOwnerAccess(businessId, userId, userRole);

  const { openingHours: _ignoreHours, ...rest } = data;
  const updated = await prisma.business.update({
    where: { id: businessId },
    data: rest as Prisma.BusinessUpdateInput,
    include: {
      category: true,
      subcategory: true,
      photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }] },
      services: { orderBy: { sortOrder: 'asc' } },
      openingHours: { orderBy: { dayOfWeek: 'asc' } },
    },
  });

  return updated;
}

export async function addBusinessPhoto(
  businessId: string,
  userId: string,
  userRole: string,
  input: { url: string; caption?: string; isCover?: boolean },
) {
  const business = await assertOwnerAccess(businessId, userId, userRole);

  if (userRole !== 'ADMIN') {
    const limits = await getOwnerPlanLimits(business.ownerId);
    if (business.photos.length >= limits.maxPhotosPerListing) {
      throw new ForbiddenError(
        `Your current plan allows up to ${limits.maxPhotosPerListing} photos per listing.`,
        'PLAN_PHOTO_LIMIT_REACHED',
      );
    }
  }

  const shouldBeCover = Boolean(input.isCover || business.photos.length === 0);

  if (shouldBeCover) {
    await prisma.businessPhoto.updateMany({
      where: { businessId },
      data: { isCover: false },
    });
  }

  return prisma.businessPhoto.create({
    data: {
      businessId,
      url: input.url,
      caption: input.caption ?? null,
      isCover: shouldBeCover,
      sortOrder: business.photos.length,
    },
  });
}

export async function setCoverPhoto(
  businessId: string,
  photoId: string,
  userId: string,
  userRole: string,
) {
  await assertOwnerAccess(businessId, userId, userRole);
  await prisma.$transaction([
    prisma.businessPhoto.updateMany({ where: { businessId }, data: { isCover: false } }),
    prisma.businessPhoto.update({ where: { id: photoId }, data: { isCover: true } }),
  ]);
}

export async function deleteBusinessPhoto(
  businessId: string,
  photoId: string,
  userId: string,
  userRole: string,
) {
  await assertOwnerAccess(businessId, userId, userRole);
  const photo = await prisma.businessPhoto.findFirst({
    where: { id: photoId, businessId },
  });
  if (!photo) throw new NotFoundError('Photo not found');

  await prisma.businessPhoto.delete({ where: { id: photoId } });

  if (photo.url.startsWith('/uploads/')) {
    const filePath = path.join(uploadRoot, path.basename(photo.url));
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  if (photo.isCover) {
    const nextPhoto = await prisma.businessPhoto.findFirst({
      where: { businessId },
      orderBy: { sortOrder: 'asc' },
    });
    if (nextPhoto) {
      await prisma.businessPhoto.update({ where: { id: nextPhoto.id }, data: { isCover: true } });
    }
  }
}

export async function updateOpeningHours(
  businessId: string,
  userId: string,
  userRole: string,
  hours: Array<{ dayOfWeek: number; openTime: string; closeTime: string; isClosed: boolean }>,
) {
  await assertOwnerAccess(businessId, userId, userRole);

  await prisma.$transaction(
    hours.map((h) =>
      prisma.openingHour.upsert({
        where: { businessId_dayOfWeek: { businessId, dayOfWeek: h.dayOfWeek } },
        update: { openTime: h.openTime, closeTime: h.closeTime, isClosed: h.isClosed },
        create: {
          businessId,
          dayOfWeek: h.dayOfWeek,
          openTime: h.openTime,
          closeTime: h.closeTime,
          isClosed: h.isClosed,
        },
      }),
    ),
  );

  return prisma.openingHour.findMany({
    where: { businessId },
    orderBy: { dayOfWeek: 'asc' },
  });
}

export async function createAvailabilitySlotRule(
  businessId: string,
  userId: string,
  userRole: string,
  input: {
    serviceId?: string | null;
    dayOfWeek?: number | null;
    specificDate?: string | null;
    startTime: string;
    endTime: string;
    capacity: number;
    isBlocked: boolean;
  },
) {
  await assertOwnerAccess(businessId, userId, userRole);

  if (input.startTime >= input.endTime) {
    throw new BadRequestError('End time must be after start time');
  }

  return prisma.availabilitySlot.create({
    data: {
      businessId,
      serviceId: input.serviceId ?? null,
      dayOfWeek: input.dayOfWeek ?? null,
      specificDate: input.specificDate ? new Date(`${input.specificDate}T00:00:00.000Z`) : null,
      startTime: input.startTime,
      endTime: input.endTime,
      capacity: input.capacity,
      isBlocked: input.isBlocked,
    },
  });
}

export async function deleteAvailabilitySlotRule(
  businessId: string,
  ruleId: string,
  userId: string,
  userRole: string,
) {
  await assertOwnerAccess(businessId, userId, userRole);
  await prisma.availabilitySlot.deleteMany({ where: { id: ruleId, businessId } });
}

export async function createService(
  businessId: string,
  userId: string,
  userRole: string,
  input: {
    name: string;
    nameAm?: string;
    description?: string;
    descriptionAm?: string;
    durationMinutes: number;
    priceCents: number;
    currency: string;
    capacity: number;
    isActive: boolean;
    sortOrder: number;
  },
) {
  const business = await assertOwnerAccess(businessId, userId, userRole);

  if (userRole !== 'ADMIN') {
    const limits = await getOwnerPlanLimits(business.ownerId);
    if (business.services.length >= limits.maxServicesPerListing) {
      throw new ForbiddenError(
        `Your current plan supports up to ${limits.maxServicesPerListing} services per listing.`,
        'PLAN_SERVICE_LIMIT_REACHED',
      );
    }
  }

  return prisma.service.create({
    data: {
      businessId,
      name: input.name,
      nameAm: input.nameAm ?? null,
      description: input.description ?? null,
      descriptionAm: input.descriptionAm ?? null,
      durationMinutes: input.durationMinutes,
      priceCents: input.priceCents,
      currency: input.currency,
      capacity: input.capacity,
      isActive: input.isActive,
      sortOrder: input.sortOrder,
    },
  });
}

export async function updateService(
  businessId: string,
  serviceId: string,
  userId: string,
  userRole: string,
  data: Record<string, unknown>,
) {
  await assertOwnerAccess(businessId, userId, userRole);
  const existing = await prisma.service.findFirst({ where: { id: serviceId, businessId } });
  if (!existing) throw new NotFoundError('Service not found');

  return prisma.service.update({
    where: { id: serviceId },
    data: data as Prisma.ServiceUpdateInput,
  });
}

export async function deleteService(
  businessId: string,
  serviceId: string,
  userId: string,
  userRole: string,
) {
  await assertOwnerAccess(businessId, userId, userRole);
  const bookingCount = await prisma.booking.count({ where: { serviceId } });
  if (bookingCount > 0) {
    // Archive instead of deleting to preserve historical booking integrity
    return prisma.service.update({ where: { id: serviceId }, data: { isActive: false } });
  }
  await prisma.service.deleteMany({ where: { id: serviceId, businessId } });
  return { deleted: true };
}

export async function geocodeAddress(address: string) {
  const trimmed = address.trim();
  if (trimmed.length < 3) {
    throw new BadRequestError('Provide a valid address, neighborhood, or city to geocode');
  }

  // Primary: Photon (OpenStreetMap / Komoot) — 100% free, fast, no API key or billing needed
  try {
    const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&lang=en&limit=1`;
    const photonRes = await fetch(photonUrl, {
      headers: { Accept: 'application/json' },
    });
    if (photonRes.ok) {
      const geo = (await photonRes.json()) as {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: {
            name?: string;
            street?: string;
            district?: string;
            county?: string;
            city?: string;
            country?: string;
          };
        }>;
      };
      const feature = geo.features?.[0];
      const coords = feature?.geometry?.coordinates;
      if (coords && coords.length >= 2) {
        const p = feature.properties ?? {};
        const label = [p.name, p.street, p.district || p.county, p.city, p.country]
          .filter(Boolean)
          .join(', ');
        return {
          latitude: coords[1],
          longitude: coords[0],
          formattedAddress: label || trimmed,
          provider: 'photon' as const,
        };
      }
    }
  } catch {
    // Fall through cleanly to Nominatim
  }

  // Secondary: OpenStreetMap Nominatim (free fallback, zero API key required)
  const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(trimmed)}`;
  const nomRes = await fetch(nomUrl, {
    headers: { 'User-Agent': 'LocalBook/1.0 (+https://localbook.app)' },
  });
  if (nomRes.ok) {
    const items = (await nomRes.json()) as Array<{
      lat: string;
      lon: string;
      display_name: string;
    }>;
    if (items[0]) {
      return {
        latitude: Number(items[0].lat),
        longitude: Number(items[0].lon),
        formattedAddress: items[0].display_name,
        provider: 'nominatim' as const,
      };
    }
  }

  throw new NotFoundError('Could not resolve coordinates for that address');
}
