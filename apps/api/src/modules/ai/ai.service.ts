import OpenAI from 'openai';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { requireOpenAIClient } from '../../config/openai.js';
import { AppError, ServiceUnavailableError } from '../../utils/errors.js';
import { calculateAvailableSlots } from '../bookings/bookings.service.js';

interface RecommendedListing {
  id: string;
  slug: string;
  name: string;
  nameAm: string | null;
  tagline: string;
  city: string;
  neighborhood: string;
  averageRating: number;
  reviewCount: number;
  priceTier: string;
  coverPhotoUrl: string | null;
  startingPriceCents: number;
  currency: string;
  categoryName: string;
}

const tools: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'search_listings',
      description:
        'Search approved LocalBook businesses in PostgreSQL by keyword, category, city, neighborhood, maximum service price in USD, and minimum rating.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Keyword, cuisine, vibe, or service name' },
          category: { type: 'string', description: 'Category slug or name e.g. dining, wellness, experiences' },
          city: { type: 'string', description: 'City name e.g. Addis Ababa, London, New York' },
          maxPriceDollars: { type: 'number', description: 'Maximum price in USD' },
          minRating: { type: 'number', description: 'Minimum average star rating (1-5)' },
          limit: { type: 'number', description: 'Max number of listings to return (1-8)' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_availability',
      description:
        'Check real-time available booking slots for a specific LocalBook business on a YYYY-MM-DD date.',
      parameters: {
        type: 'object',
        properties: {
          businessId: { type: 'string', description: 'UUID of the business' },
          date: { type: 'string', description: 'Target date in YYYY-MM-DD format' },
        },
        required: ['businessId', 'date'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_business_details',
      description:
        'Get detailed services, pricing, policies, opening hours, and reviews for a specific business.',
      parameters: {
        type: 'object',
        properties: {
          businessIdOrSlug: { type: 'string' },
        },
        required: ['businessIdOrSlug'],
      },
    },
  },
];

async function executeSearchListings(args: {
  query?: string;
  category?: string;
  city?: string;
  maxPriceDollars?: number;
  minRating?: number;
  limit?: number;
}): Promise<{ formatted: unknown[]; cards: RecommendedListing[] }> {
  const maxCents = args.maxPriceDollars !== undefined ? Math.round(args.maxPriceDollars * 100) : undefined;
  const take = Math.min(8, Math.max(1, args.limit ?? 5));

  const businesses = await prisma.business.findMany({
    where: {
      status: 'APPROVED',
      ...(args.city ? { city: { contains: args.city, mode: 'insensitive' } } : {}),
      ...(args.minRating ? { averageRating: { gte: args.minRating } } : {}),
      ...(args.category
        ? {
            category: {
              OR: [
                { slug: { contains: args.category, mode: 'insensitive' } },
                { name: { contains: args.category, mode: 'insensitive' } },
              ],
            },
          }
        : {}),
      ...(args.query
        ? {
            OR: [
              { name: { contains: args.query, mode: 'insensitive' } },
              { tagline: { contains: args.query, mode: 'insensitive' } },
              { description: { contains: args.query, mode: 'insensitive' } },
              { neighborhood: { contains: args.query, mode: 'insensitive' } },
              { services: { some: { isActive: true, name: { contains: args.query, mode: 'insensitive' } } } },
            ],
          }
        : {}),
      ...(maxCents !== undefined
        ? {
            services: {
              some: {
                isActive: true,
                priceCents: { lte: maxCents },
              },
            },
          }
        : {}),
    },
    orderBy: [{ isFeatured: 'desc' }, { averageRating: 'desc' }, { bookingCount: 'desc' }],
    take,
    include: {
      category: true,
      photos: { where: { isCover: true }, take: 1 },
      services: {
        where: {
          isActive: true,
          ...(maxCents !== undefined ? { priceCents: { lte: maxCents } } : {}),
        },
        orderBy: { priceCents: 'asc' },
        take: 4,
      },
    },
  });

  const cards: RecommendedListing[] = businesses.map((b) => ({
    id: b.id,
    slug: b.slug,
    name: b.name,
    nameAm: b.nameAm,
    tagline: b.tagline,
    city: b.city,
    neighborhood: b.neighborhood,
    averageRating: b.averageRating,
    reviewCount: b.reviewCount,
    priceTier: b.priceTier,
    coverPhotoUrl: b.photos[0]?.url ?? null,
    startingPriceCents: b.services[0]?.priceCents ?? 0,
    currency: b.currency,
    categoryName: b.category.name,
  }));

  const formatted = businesses.map((b) => ({
    id: b.id,
    slug: b.slug,
    name: b.name,
    category: b.category.name,
    city: b.city,
    neighborhood: b.neighborhood,
    priceTier: b.priceTier,
    averageRating: b.averageRating,
    reviewCount: b.reviewCount,
    tagline: b.tagline,
    url: `/businesses/${b.slug}`,
    services: b.services.map((s) => ({
      id: s.id,
      name: s.name,
      priceUsd: s.priceCents / 100,
      durationMinutes: s.durationMinutes,
    })),
  }));

  return { formatted, cards };
}

async function executeCheckAvailability(args: { businessId: string; date: string }) {
  const business = await prisma.business.findUnique({
    where: { id: args.businessId },
    include: { services: { where: { isActive: true }, take: 3 } },
  });
  if (!business) return { error: 'Business not found' };

  const results = [];
  for (const svc of business.services) {
    const avail = await calculateAvailableSlots(prisma, business.id, svc.id, args.date);
    results.push({
      serviceId: svc.id,
      serviceName: svc.name,
      priceUsd: svc.priceCents / 100,
      isClosed: avail.isClosed,
      availableTimes: avail.slots.filter((s) => s.available).slice(0, 8).map((s) => s.startTime),
    });
  }
  return { businessName: business.name, date: args.date, availability: results };
}

async function executeGetBusinessDetails(args: { businessIdOrSlug: string }) {
  const b = await prisma.business.findFirst({
    where: { OR: [{ id: args.businessIdOrSlug }, { slug: args.businessIdOrSlug }], status: 'APPROVED' },
    include: {
      category: true,
      services: { where: { isActive: true } },
      openingHours: { orderBy: { dayOfWeek: 'asc' } },
      reviews: { where: { status: 'PUBLISHED' }, take: 3, orderBy: { createdAt: 'desc' } },
    },
  });
  if (!b) return { error: 'Business not found' };
  return {
    id: b.id,
    slug: b.slug,
    name: b.name,
    city: b.city,
    neighborhood: b.neighborhood,
    address: b.addressLine1,
    averageRating: b.averageRating,
    cancellationPolicyHours: b.cancellationPolicyHours,
    services: b.services.map((s) => ({
      name: s.name,
      priceUsd: s.priceCents / 100,
      durationMinutes: s.durationMinutes,
    })),
    recentReviews: b.reviews.map((r) => ({ rating: r.rating, title: r.title, comment: r.comment })),
  };
}

export async function runAskLocalBook(input: {
  message: string;
  city?: string;
  language: 'en' | 'am';
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}) {
  const openai = requireOpenAIClient();
  const todayIso = new Date().toISOString().slice(0, 10);

  const systemPrompt = [
    'You are Ask LocalBook, an intelligent local discovery and booking concierge.',
    `Today's date is ${todayIso}.`,
    input.city ? `The user currently has city context: ${input.city}.` : '',
    input.language === 'am'
      ? 'Respond fluently in Amharic (አማርኛ) while keeping exact venue names and links clear.'
      : 'Respond in warm, concise editorial English.',
    'STRICT GROUNDING RULES:',
    '1. ALWAYS call search_listings (and check_availability when a date/day is mentioned) before recommending any venue.',
    '2. NEVER invent businesses, prices, star ratings, neighborhoods, or available time slots.',
    '3. If no exact match exists in the database, state that honestly and suggest relaxing budget/location filters or ask a clarifying question.',
    '4. Include direct markdown links like [Venue Name](/businesses/slug) for every venue you recommend.',
  ]
    .filter(Boolean)
    .join('\n');

  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
    ...input.history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: input.message },
  ];

  const collectedCards = new Map<string, RecommendedListing>();

  for (let round = 0; round < 4; round++) {
    let completion;
    try {
      completion = await openai.chat.completions.create({
        model: env.OPENAI_MODEL,
        messages,
        tools,
        tool_choice: 'auto',
        temperature: 0.3,
      });
    } catch (err) {
      if (err instanceof OpenAI.APIError) {
        if (err.status === 429) {
          throw new AppError(
            429,
            'OPENAI_QUOTA_EXCEEDED',
            'OpenAI API credits or rate limit are exhausted for the configured key. Add billing credits on platform.openai.com to enable Ask LocalBook.',
          );
        }
        if (err.status === 401 || err.status === 403) {
          throw new ServiceUnavailableError(
            'The configured OpenAI API key was rejected by OpenAI.',
            'OPENAI_AUTH_ERROR',
          );
        }
      }
      throw new ServiceUnavailableError(
        'Ask LocalBook AI service is temporarily unavailable.',
        'OPENAI_UPSTREAM_ERROR',
      );
    }

    const choice = completion.choices[0]?.message;
    if (!choice) break;

    messages.push(choice);

    if (!choice.tool_calls || choice.tool_calls.length === 0) {
      return {
        reply: choice.content ?? '',
        recommendedBusinesses: Array.from(collectedCards.values()),
      };
    }

    for (const tc of choice.tool_calls) {
      const args = JSON.parse(tc.function.arguments || '{}');
      let toolResult: unknown;

      if (tc.function.name === 'search_listings') {
        const res = await executeSearchListings(args);
        for (const card of res.cards) {
          collectedCards.set(card.id, card);
        }
        toolResult = res.formatted;
      } else if (tc.function.name === 'check_availability') {
        toolResult = await executeCheckAvailability(args);
      } else if (tc.function.name === 'get_business_details') {
        toolResult = await executeGetBusinessDetails(args);
      } else {
        toolResult = { error: 'Unknown tool' };
      }

      messages.push({
        role: 'tool',
        tool_call_id: tc.id,
        content: JSON.stringify(toolResult),
      });
    }
  }

  return {
    reply:
      input.language === 'am'
        ? 'ተስማሚ ቦታዎችን ለማግኘት ተጨማሪ ዝርዝሮችን ያካፍሉን።'
        : 'I could not finalize the search—please share a specific city, category, or budget.',
    recommendedBusinesses: Array.from(collectedCards.values()),
  };
}
