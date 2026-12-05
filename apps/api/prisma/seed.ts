import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { ADMIN_PERMISSIONS, SUBSCRIPTION_PLAN_DEFAULTS } from '@localbook/shared';

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_PROD_SEED !== 'true') {
    throw new Error('Refusing to seed development data in production without ALLOW_PROD_SEED=true');
  }

  console.log('Seeding LocalBook development database...');

  // 1. Subscription Plans
  const planSeeds = [
    {
      tier: 'FREE' as const,
      name: 'Starter',
      nameAm: 'መጀመሪያ (ነጻ)',
      description: 'Essential presence for independent local studios taking their first online bookings.',
      descriptionAm: 'ለአዳዲስ የአካባቢ ንግዶች ቀላል የመስመር ላይ ቦታ ማስያዣ መጀመሪያ።',
      monthlyPriceCents: SUBSCRIPTION_PLAN_DEFAULTS.FREE.monthlyPriceCents,
      annualPriceCents: SUBSCRIPTION_PLAN_DEFAULTS.FREE.annualPriceCents,
      maxListings: SUBSCRIPTION_PLAN_DEFAULTS.FREE.maxListings,
      maxServicesPerListing: SUBSCRIPTION_PLAN_DEFAULTS.FREE.maxServicesPerListing,
      maxPhotosPerListing: SUBSCRIPTION_PLAN_DEFAULTS.FREE.maxPhotosPerListing,
      analyticsEnabled: SUBSCRIPTION_PLAN_DEFAULTS.FREE.analyticsEnabled,
      aiPriorityBoost: SUBSCRIPTION_PLAN_DEFAULTS.FREE.aiPriorityBoost,
      features: [
        '1 published venue listing',
        'Up to 5 bookable services',
        'Up to 4 gallery photographs',
        'Automated booking confirmations',
        'Standard discovery placement',
      ],
    },
    {
      tier: 'PROFESSIONAL' as const,
      name: 'Professional',
      nameAm: 'ፕሮፌሽናል',
      description: 'Designed for established restaurants, spas, and studios scaling recurring bookings.',
      descriptionAm: 'ለታዋቂ ምግብ ቤቶች፣ ስፓዎች እና ስቱዲዮዎች የተዘጋጀ።',
      monthlyPriceCents: SUBSCRIPTION_PLAN_DEFAULTS.PROFESSIONAL.monthlyPriceCents,
      annualPriceCents: SUBSCRIPTION_PLAN_DEFAULTS.PROFESSIONAL.annualPriceCents,
      maxListings: SUBSCRIPTION_PLAN_DEFAULTS.PROFESSIONAL.maxListings,
      maxServicesPerListing: SUBSCRIPTION_PLAN_DEFAULTS.PROFESSIONAL.maxServicesPerListing,
      maxPhotosPerListing: SUBSCRIPTION_PLAN_DEFAULTS.PROFESSIONAL.maxPhotosPerListing,
      analyticsEnabled: SUBSCRIPTION_PLAN_DEFAULTS.PROFESSIONAL.analyticsEnabled,
      aiPriorityBoost: SUBSCRIPTION_PLAN_DEFAULTS.PROFESSIONAL.aiPriorityBoost,
      features: [
        'Up to 3 venue listings',
        'Up to 20 services per listing',
        'Up to 15 high-res photographs',
        'Full revenue & booking analytics',
        'Priority ranking in Ask LocalBook AI',
        'Stripe checkout & automated reminders',
      ],
    },
    {
      tier: 'BUSINESS' as const,
      name: 'Business',
      nameAm: 'ቢዝነስ',
      description: 'Multi-location hospitality groups, cultural collectives, and flagship venues.',
      descriptionAm: 'ለብዙ ቅርንጫፍ ላላቸው የንግድ ተቋማት እና ሆቴሎች።',
      monthlyPriceCents: SUBSCRIPTION_PLAN_DEFAULTS.BUSINESS.monthlyPriceCents,
      annualPriceCents: SUBSCRIPTION_PLAN_DEFAULTS.BUSINESS.annualPriceCents,
      maxListings: SUBSCRIPTION_PLAN_DEFAULTS.BUSINESS.maxListings,
      maxServicesPerListing: SUBSCRIPTION_PLAN_DEFAULTS.BUSINESS.maxServicesPerListing,
      maxPhotosPerListing: SUBSCRIPTION_PLAN_DEFAULTS.BUSINESS.maxPhotosPerListing,
      analyticsEnabled: SUBSCRIPTION_PLAN_DEFAULTS.BUSINESS.analyticsEnabled,
      aiPriorityBoost: SUBSCRIPTION_PLAN_DEFAULTS.BUSINESS.aiPriorityBoost,
      features: [
        'Up to 15 venue listings',
        'Up to 100 services per listing',
        '40 gallery photographs per venue',
        'Executive revenue & customer analytics',
        'Top editorial & Ask LocalBook AI placement',
        'Dedicated billing invoices & priority support',
      ],
    },
  ];

  const planMap = new Map<string, string>();
  for (const p of planSeeds) {
    const record = await prisma.subscriptionPlan.upsert({
      where: { tier: p.tier },
      update: p,
      create: p,
    });
    planMap.set(p.tier, record.id);
  }

  // 2. Users (Dev Seed accounts)
  const adminHash = await bcrypt.hash('LocalBookAdmin2026!', 10);
  const ownerHash = await bcrypt.hash('LocalBookOwner2026!', 10);
  const customerHash = await bcrypt.hash('LocalBookCustomer2026!', 10);

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@localbook.dev' },
    update: {},
    create: {
      email: 'admin@localbook.dev',
      passwordHash: adminHash,
      name: 'Abebe Bekele (Dev Admin)',
      role: 'ADMIN',
      adminPermissions: [...ADMIN_PERMISSIONS],
      preferredLanguage: 'en',
      emailVerifiedAt: new Date(),
      onboardingCompleted: true,
    },
  });

  const owner1 = await prisma.user.upsert({
    where: { email: 'elena.owner@localbook.dev' },
    update: {},
    create: {
      email: 'elena.owner@localbook.dev',
      passwordHash: ownerHash,
      name: 'Elena Rostova (Dev Owner)',
      phone: '+44 20 7946 0182',
      role: 'BUSINESS_OWNER',
      preferredLanguage: 'en',
      emailVerifiedAt: new Date(),
      onboardingCompleted: true,
    },
  });

  const owner2 = await prisma.user.upsert({
    where: { email: 'dawit.owner@localbook.dev' },
    update: {},
    create: {
      email: 'dawit.owner@localbook.dev',
      passwordHash: ownerHash,
      name: 'Dawit Tadesse (Dev Owner)',
      phone: '+251 11 667 8910',
      role: 'BUSINESS_OWNER',
      preferredLanguage: 'am',
      emailVerifiedAt: new Date(),
      onboardingCompleted: true,
    },
  });

  const customer1 = await prisma.user.upsert({
    where: { email: 'selam.customer@localbook.dev' },
    update: {},
    create: {
      email: 'selam.customer@localbook.dev',
      passwordHash: customerHash,
      name: 'Selamawit Girma',
      phone: '+251 91 123 4567',
      role: 'CUSTOMER',
      preferredLanguage: 'en',
      emailVerifiedAt: new Date(),
      onboardingCompleted: true,
      interests: ['dining', 'wellness', 'experiences'],
    },
  });

  const customer2 = await prisma.user.upsert({
    where: { email: 'marcus.customer@localbook.dev' },
    update: {},
    create: {
      email: 'marcus.customer@localbook.dev',
      passwordHash: customerHash,
      name: 'Marcus Vance',
      phone: '+1 212 555 0149',
      role: 'CUSTOMER',
      preferredLanguage: 'en',
      emailVerifiedAt: new Date(),
      onboardingCompleted: true,
      interests: ['dining', 'venues'],
    },
  });

  // Owner subscriptions
  const now = new Date();
  const nextMonth = new Date(now);
  nextMonth.setMonth(nextMonth.getMonth() + 1);
  const lastMonth = new Date(now);
  lastMonth.setMonth(lastMonth.getMonth() - 1);

  const sub1 = await prisma.subscription.upsert({
    where: { userId: owner1.id },
    update: {},
    create: {
      userId: owner1.id,
      planId: planMap.get('PROFESSIONAL')!,
      billingInterval: 'MONTHLY',
      status: 'ACTIVE',
      currentPeriodStart: lastMonth,
      currentPeriodEnd: nextMonth,
    },
  });

  const sub2 = await prisma.subscription.upsert({
    where: { userId: owner2.id },
    update: {},
    create: {
      userId: owner2.id,
      planId: planMap.get('BUSINESS')!,
      billingInterval: 'ANNUAL',
      status: 'ACTIVE',
      currentPeriodStart: lastMonth,
      currentPeriodEnd: new Date(now.getFullYear() + 1, now.getMonth(), now.getDate()),
    },
  });

  await prisma.subscriptionInvoice.upsert({
    where: { stripeInvoiceId: 'in_dev_seed_pro_001' },
    update: {},
    create: {
      subscriptionId: sub1.id,
      stripeInvoiceId: 'in_dev_seed_pro_001',
      amountCents: 3900,
      currency: 'USD',
      status: 'PAID',
      periodStart: lastMonth,
      periodEnd: nextMonth,
      paidAt: lastMonth,
    },
  });

  await prisma.subscriptionInvoice.upsert({
    where: { stripeInvoiceId: 'in_dev_seed_biz_001' },
    update: {},
    create: {
      subscriptionId: sub2.id,
      stripeInvoiceId: 'in_dev_seed_biz_001',
      amountCents: 95000,
      currency: 'USD',
      status: 'PAID',
      periodStart: lastMonth,
      periodEnd: nextMonth,
      paidAt: lastMonth,
    },
  });

  // 3. Categories & Subcategories
  const categoryDefinitions = [
    {
      slug: 'dining',
      name: 'Dining & Culinary',
      nameAm: 'ምግብ እና መጠጥ',
      description: 'Chef-led dining rooms, rooftop kitchens, and neighborhood bistros.',
      descriptionAm: 'ልዩ የምግብ ቤቶች፣ ባህላዊ እና ዘመናዊ ምግቦች።',
      icon: 'Utensils',
      sortOrder: 1,
      children: [
        { slug: 'fine-dining', name: 'Fine Dining', nameAm: 'ልዩ እራት', icon: 'Wine' },
        { slug: 'coffee-roasteries', name: 'Coffee & Roasteries', nameAm: 'ቡና ቤቶች', icon: 'Coffee' },
        { slug: 'jazz-supper-clubs', name: 'Jazz & Supper Clubs', nameAm: 'ጃዝ እና እራት', icon: 'Music' },
      ],
    },
    {
      slug: 'wellness',
      name: 'Wellness & Spa',
      nameAm: 'ጤና እና ስፓ',
      description: 'Architectural bathhouses, holistic massages, and calm movement studios.',
      descriptionAm: 'የእረፍት፣ ማሳጅ እና የውበት ስፓ አገልግሎቶች።',
      icon: 'Sparkles',
      sortOrder: 2,
      children: [
        { slug: 'thermal-spas', name: 'Thermal Baths & Spas', nameAm: 'ስፓ እና መታጠቢያ', icon: 'Droplets' },
        { slug: 'holistic-bodywork', name: 'Holistic Bodywork', nameAm: 'ሙሉ የሰውነት ማሳጅ', icon: 'HeartHandshake' },
      ],
    },
    {
      slug: 'experiences',
      name: 'Experiences & Culture',
      nameAm: 'ልምዶች እና ባህል',
      description: 'Hands-on ceramics, coffee ceremonies, and curated neighborhood walks.',
      descriptionAm: 'የእጅ ጥበብ፣ የቡና ሥነ-ሥርዓት እና የባህል ጉዞዎች።',
      icon: 'Compass',
      sortOrder: 3,
      children: [
        { slug: 'culinary-workshops', name: 'Culinary & Coffee Tastings', nameAm: 'የቡና እና ምግብ አውደ ጥናት', icon: 'Flame' },
        { slug: 'craft-studios', name: 'Craft & Pottery Studios', nameAm: 'የሸክላ እና ስነ-ጥበብ', icon: 'Palette' },
      ],
    },
    {
      slug: 'venues',
      name: 'Studios & Venues',
      nameAm: 'ስቱዲዮዎች እና አዳራሾች',
      description: 'Sunlit creative lofts, private dining salons, and design spaces.',
      descriptionAm: 'ለስብሰባ፣ ለፎቶ እና ለዝግጅቶች የሚሆኑ አዳራሾች።',
      icon: 'Building2',
      sortOrder: 4,
      children: [
        { slug: 'private-salons', name: 'Private Dining Salons', nameAm: 'የግል መሰብሰቢያ አዳራሽ', icon: 'KeyRound' },
        { slug: 'creative-lofts', name: 'Creative & Photo Lofts', nameAm: 'የፎቶ እና ፈጠራ ስቱዲዮ', icon: 'Camera' },
      ],
    },
  ];

  const catIds = new Map<string, string>();
  for (const c of categoryDefinitions) {
    const parent = await prisma.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, nameAm: c.nameAm, description: c.description, descriptionAm: c.descriptionAm, icon: c.icon, sortOrder: c.sortOrder },
      create: { slug: c.slug, name: c.name, nameAm: c.nameAm, description: c.description, descriptionAm: c.descriptionAm, icon: c.icon, sortOrder: c.sortOrder },
    });
    catIds.set(c.slug, parent.id);

    for (let i = 0; i < c.children.length; i++) {
      const sub = c.children[i]!;
      const child = await prisma.category.upsert({
        where: { slug: sub.slug },
        update: { name: sub.name, nameAm: sub.nameAm, icon: sub.icon, parentId: parent.id, sortOrder: i + 1 },
        create: { slug: sub.slug, name: sub.name, nameAm: sub.nameAm, icon: sub.icon, parentId: parent.id, sortOrder: i + 1 },
      });
      catIds.set(sub.slug, child.id);
    }
  }

  // 4. Businesses (Approved curated portfolio + 1 pending review)
  const standardHours = [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
    dayOfWeek,
    openTime: dayOfWeek === 0 ? '10:00' : '09:00',
    closeTime: dayOfWeek === 5 || dayOfWeek === 6 ? '22:30' : '21:30',
    isClosed: false,
  }));

  const businessesSeed = [
    {
      slug: 'saffron-stone-bistro',
      ownerId: owner2.id,
      categorySlug: 'dining',
      subcategorySlug: 'fine-dining',
      name: 'Saffron & Stone Bistro',
      nameAm: 'ሳፍሮን እና ስቶን ቢስትሮ',
      tagline: 'Candlelit seasonal tasting kitchen blending Ethiopian highlands spices with wood-fired dining.',
      taglineAm: 'የኢትዮጵያን ቅመማ ቅመሞች ከዘመናዊ እራት ጋር የሚያቀርብ ምቹ ምግብ ቤት።',
      description:
        'Tucked inside a quiet courtyard in Bole, Saffron & Stone pairs warm basalt walls with intimate two-top candlelit tables. Our open-hearth kitchen serves four-course romantic tasting dinners, cellar wine flights, and weekend courtyard lunches.',
      descriptionAm:
        'በቦሌ መሀል በሚገኝ ጸጥ ያለ ግቢ ውስጥ የሚገኘው ሳፍሮን እና ስቶን ለጥንዶች እና ለቤተሰብ ተስማሚ የሆነ ባለ አራት ኮርስ እራት እና ወይን ያቀርባል።',
      status: 'APPROVED' as const,
      isFeatured: true,
      priceTier: 'MODERATE' as const,
      email: 'concierge@saffronstone.localbook.dev',
      phone: '+251 11 662 4401',
      addressLine1: '18 Cape Verde St, Bole',
      neighborhood: 'Bole',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      latitude: 8.9974,
      longitude: 38.7868,
      photos: [
        { url: '/images/venues/dining-romantic.jpg', caption: 'Candlelit courtyard dining room', isCover: true },
        { url: '/images/venues/dining-table.jpg', caption: 'Seasonal plated tasting course', isCover: false },
      ],
      services: [
        { name: 'Romantic Candlelit Dinner for Two', nameAm: 'ለሁለት ሰዎች የሻማ እራት', durationMinutes: 90, priceCents: 7800, capacity: 4 },
        { name: 'Chef’s 5-Course Highland Tasting', nameAm: 'የሼፍ 5-ኮርስ ልዩ ምግብ', durationMinutes: 120, priceCents: 9400, capacity: 3 },
        { name: 'Courtyard Lunch Reservation', nameAm: 'የምሳ ቦታ ማስያዝ', durationMinutes: 60, priceCents: 4200, capacity: 6 },
      ],
    },
    {
      slug: 'zoma-thermal-house',
      ownerId: owner2.id,
      categorySlug: 'wellness',
      subcategorySlug: 'thermal-spas',
      name: 'Zoma Thermal House & Spa',
      nameAm: 'ዞማ ተርማል ስፓ',
      tagline: 'Earthen architectural bathhouse offering eucalyptus steam, warm stone hydrotherapy, and deep massage.',
      taglineAm: 'በባህር ዛፍ እንፋሎት፣ ሙቅ ድንጋይ ማሳጅ እና የውሃ ህክምና የሚሰጥ ስፓ።',
      description:
        'Designed with sculpted mud-plaster domes and sunlit plunge pools in Old Airport, Zoma Thermal House is a quiet sanctuary away from city noise. Guests book 60-to-120 minute restorative rituals crafted with organic shea and highland botanicals.',
      descriptionAm:
        'በኦልድ ኤርፖርት የሚገኘው ዞማ ስፓ ከከተማው ጫጫታ ርቆ የተሟላ የእረፍት እና የማሳጅ አገልግሎት ይሰጣል።',
      status: 'APPROVED' as const,
      isFeatured: true,
      priceTier: 'UPSCALE' as const,
      email: 'sanctuary@zomathermal.localbook.dev',
      phone: '+251 11 371 9200',
      addressLine1: '42 South African St, Old Airport',
      neighborhood: 'Old Airport',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      latitude: 8.9896,
      longitude: 38.7385,
      photos: [
        { url: '/images/venues/spa-sanctuary.jpg', caption: 'Minimalist thermal plunge pool', isCover: true },
        { url: '/images/venues/spa-treatment.jpg', caption: 'Botanical massage suite', isCover: false },
      ],
      services: [
        { name: 'Thermal Circuit & Eucalyptus Steam', nameAm: 'የባህር ዛፍ እንፋሎት እና ሙቅ ውሃ', durationMinutes: 90, priceCents: 6500, capacity: 4 },
        { name: 'Highland Basalt Hot Stone Massage', nameAm: 'የሙቅ ድንጋይ ማሳጅ', durationMinutes: 75, priceCents: 8800, capacity: 2 },
        { name: 'Full-Day Sanctuary Ritual', nameAm: 'የሙሉ ቀን የእረፍት ፓኬጅ', durationMinutes: 150, priceCents: 14500, capacity: 2 },
      ],
    },
    {
      slug: 'kazanchis-velvet-jazz-supper',
      ownerId: owner2.id,
      categorySlug: 'dining',
      subcategorySlug: 'jazz-supper-clubs',
      name: 'Kazanchis Velvet Jazz & Supper',
      nameAm: 'ካዛንቺስ ጃዝ እና እራት ክለብ',
      tagline: 'Intimate Ethio-jazz listening room paired with grilled cuts, spiced cocktails, and late tables.',
      taglineAm: 'ቀጥታ የኢትዮ-ጃዝ ሙዚቃ ከምርጥ እራት እና መጠጦች ጋር።',
      description:
        'Inspired by 1970s Addis Ababa golden-era jazz lounges, Velvet hosts nightly acoustic quartets in Kazanchis. Reserve front-row banquette seating with a curated dinner set under $90.',
      descriptionAm:
        'በካዛንቺስ የሚገኘው ቬልቬት ጃዝ ክለብ በየምሽቱ የቀጥታ ኢትዮ-ጃዝ ሙዚቃ ከምርጥ እራት ጋር ያቀርባል።',
      status: 'APPROVED' as const,
      isFeatured: true,
      priceTier: 'MODERATE' as const,
      email: 'tables@velvetjazz.localbook.dev',
      phone: '+251 11 550 8820',
      addressLine1: '9 Menelik II Ave, Kazanchis',
      neighborhood: 'Kazanchis',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      latitude: 9.0172,
      longitude: 38.7654,
      photos: [
        { url: '/images/venues/jazz-supper.jpg', caption: 'Evening stage & brass acoustic lounge', isCover: true },
        { url: '/images/venues/dining-romantic.jpg', caption: 'Late-night supper booths', isCover: false },
      ],
      services: [
        { name: 'Intimate Jazz Table & 3-Course Supper', nameAm: 'የጃዝ ጠረጴዛ እና 3-ኮርስ እራት', durationMinutes: 120, priceCents: 6800, capacity: 5 },
        { name: 'Acoustic Listening Booth (2 Guests)', nameAm: 'ለሁለት ሰው የሙዚቃ ማዳመጫ ጠረጴዛ', durationMinutes: 90, priceCents: 5200, capacity: 4 },
      ],
    },
    {
      slug: 'piassa-heritage-coffee-atelier',
      ownerId: owner2.id,
      categorySlug: 'experiences',
      subcategorySlug: 'culinary-workshops',
      name: 'Piassa Heritage Coffee Atelier',
      nameAm: 'ፒያሳ የቡና ቅምሻ እና አውደ ጥናት',
      tagline: 'Single-origin Yirgacheffe & Sidama roasting sessions inside a restored 1930s stone townhouse.',
      taglineAm: 'የይርጋጨፌ እና የሲዳማ ቡና አቆላል እና ቅምሻ በታሪካዊ ቤት ውስጥ።',
      description:
        'Led by master Q-graders in historic Piassa, explore green bean selection, traditional Jebena brewing, and precision pour-over calibration in small groups of up to eight.',
      descriptionAm:
        'በታሪካዊው ፒያሳ ሰፈር የኢትዮጵያን ቡና ከጥሬ ፍሬ እስከ ጀበና አፈላል በባለሙያዎች ይማሩ።',
      status: 'APPROVED' as const,
      isFeatured: false,
      priceTier: 'BUDGET' as const,
      email: 'roastery@piassacoffee.localbook.dev',
      phone: '+251 11 111 3045',
      addressLine1: '14 Churchill Rd, Piassa',
      neighborhood: 'Piassa',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      latitude: 9.0338,
      longitude: 38.7501,
      photos: [
        { url: '/images/venues/coffee-roastery.jpg', caption: 'Single-origin cupping bar', isCover: true },
      ],
      services: [
        { name: 'Guided Coffee Ceremony & Cupping Flight', nameAm: 'የቡና ሥነ-ሥርዓት እና ቅምሻ', durationMinutes: 75, priceCents: 2800, capacity: 6 },
        { name: 'Home Roasting Masterclass', nameAm: 'የቡና አቆላል ስልጠና', durationMinutes: 120, priceCents: 4900, capacity: 4 },
      ],
    },
    {
      slug: 'bole-north-light-loft',
      ownerId: owner2.id,
      categorySlug: 'venues',
      subcategorySlug: 'creative-lofts',
      name: 'Bole North Light Creative Loft',
      nameAm: 'ቦሌ ሰሜን ብርሃን ስቱዲዮ',
      tagline: 'Floor-to-ceiling natural light studio for editorial shoots, workshops, and intimate salons.',
      taglineAm: 'ለፎቶ ቀረጻ፣ ለስልጠና እና ለግል ዝግጅቶች የሚሆን ሰፊ ስቱዲዮ።',
      description:
        'Featuring 4.5-meter ceilings, travertine plinths, and modular Belgian linen drapery in Bole Atlas, North Light Loft accommodates creative directors, pop-up tastings, and executive offsites.',
      descriptionAm:
        'በቦሌ አትላስ የሚገኘው ሰፊ እና በተፈጥሮ ብርሃን የተሞላው ስቱዲዮ ለፎቶ እና ለአውደ ጥናት ዝግጁ ነው።',
      status: 'APPROVED' as const,
      isFeatured: false,
      priceTier: 'UPSCALE' as const,
      email: 'bookings@northlightbole.localbook.dev',
      phone: '+251 11 668 1122',
      addressLine1: '77 Cameroon St, Bole Atlas',
      neighborhood: 'Bole',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      latitude: 9.0029,
      longitude: 38.7812,
      photos: [
        { url: '/images/venues/creative-loft.jpg', caption: 'Daylight editorial studio floor', isCover: true },
      ],
      services: [
        { name: 'Half-Day Editorial Studio Rental', nameAm: 'የግማሽ ቀን ስቱዲዮ ኪራይ', durationMinutes: 240, priceCents: 16000, capacity: 1 },
        { name: '2-Hour Portrait & Product Session', nameAm: 'የ2 ሰዓት የፎቶ ስቱዲዮ', durationMinutes: 120, priceCents: 9000, capacity: 1 },
      ],
    },
    {
      slug: 'soho-botanical-bathhouse',
      ownerId: owner1.id,
      categorySlug: 'wellness',
      subcategorySlug: 'thermal-spas',
      name: 'Soho Botanical Bathhouse',
      nameAm: 'ሶሆ ቦታኒካል ስፓ',
      tagline: 'Quiet cedarwood sauna, cold immersion pools, and bespoke facials in central London.',
      taglineAm: 'በለንደን ሶሆ የእንፋሎት ሳውና እና የፊት ውበት ህክምና።',
      description:
        'Hidden beneath a Georgian brick facade in Soho, our limestone bathhouse restores calm between city commitments with cold plunge pools, birch saunas, and bespoke skin therapies.',
      descriptionAm:
        'በለንደን መሀል ሶሆ ውስጥ የሚገኝ ጸጥታ የሰፈነበት የሳውና እና የቆዳ እንክብካቤ ማዕከል።',
      status: 'APPROVED' as const,
      isFeatured: true,
      priceTier: 'UPSCALE' as const,
      email: 'hello@sohobotanical.localbook.dev',
      phone: '+44 20 7946 0821',
      addressLine1: '24 Berwick Street, Soho',
      neighborhood: 'Soho',
      city: 'London',
      country: 'United Kingdom',
      latitude: 51.5145,
      longitude: -0.1363,
      photos: [
        { url: '/images/venues/spa-sanctuary.jpg', caption: 'Limestone plunge room', isCover: true },
        { url: '/images/venues/spa-treatment.jpg', caption: 'Private treatment room', isCover: false },
      ],
      services: [
        { name: '60-Min Cedar Sauna & Cold Plunge', nameAm: 'የ60 ደቂቃ ሳውና እና ቀዝቃዛ ውሃ', durationMinutes: 60, priceCents: 7500, capacity: 4 },
        { name: 'Botanical Restorative Facial', nameAm: 'የተፈጥሮ ፊት እንክብካቤ', durationMinutes: 75, priceCents: 11500, capacity: 2 },
      ],
    },
    {
      slug: 'shoreditch-clay-kiln',
      ownerId: owner1.id,
      categorySlug: 'experiences',
      subcategorySlug: 'craft-studios',
      name: 'Shoreditch Clay & Kiln Studio',
      nameAm: 'ሾርዲች የሸክላ ጥበብ ስቱዲዮ',
      tagline: 'Wheel-throwing evening classes and glazed stoneware workshops in East London.',
      taglineAm: 'በምስራቅ ለንደን የሸክላ ስራ ስልጠና እና አውደ ጥናት።',
      description:
        'Set in a sunlit Redchurch Street railway arch, Shoreditch Clay & Kiln invites beginners and collectors to throw porcelain vessels over chilled natural wine or loose-leaf tea.',
      descriptionAm:
        'ጀማሪዎችም ሆኑ ባለሙያዎች የሸክላ ዕቃዎችን መስራት የሚለማመዱበት ደማቅ ስቱዲዮ።',
      status: 'APPROVED' as const,
      isFeatured: false,
      priceTier: 'MODERATE' as const,
      email: 'kiln@shoreditchclay.localbook.dev',
      phone: '+44 20 7946 0332',
      addressLine1: '112 Redchurch St, Shoreditch',
      neighborhood: 'Shoreditch',
      city: 'London',
      country: 'United Kingdom',
      latitude: 51.5246,
      longitude: -0.0754,
      photos: [
        { url: '/images/venues/pottery-workshop.jpg', caption: 'Stoneware wheel-throwing tables', isCover: true },
      ],
      services: [
        { name: 'Evening Wheel-Throwing Workshop', nameAm: 'የምሽት የሸክላ ስራ ክፍል', durationMinutes: 120, priceCents: 6400, capacity: 6 },
        { name: 'Couples Private Clay Session', nameAm: 'ለጥንዶች የግል የሸክላ ስልጠና', durationMinutes: 90, priceCents: 9500, capacity: 2 },
      ],
    },
    {
      slug: 'mercer-candlelight-kitchen',
      ownerId: owner1.id,
      categorySlug: 'dining',
      subcategorySlug: 'fine-dining',
      name: 'The Mercer Candlelight Kitchen',
      nameAm: 'ሜርሰር ሻማ እራት ቤት',
      tagline: 'Romantic wood-fired Mediterranean dining room and intimate wine cellar in SoHo NYC.',
      taglineAm: 'በኒውዮርክ ሶሆ ለፍቅረኛሞች እና ለልዩ እራት የተዘጋጀ ምግብ ቤት።',
      description:
        'With exposed cast-iron columns, warm linen banquettes, and an intimate tasting menu under $100, The Mercer Candlelight Kitchen is built for unhurried Saturday dinners in downtown Manhattan.',
      descriptionAm:
        'በሶሆ ማንሃተን ውስጥ ባለ ሞቅ ያለ አቀባበል እና ከ$100 በታች የሆነ ልዩ የእራት ምርጫ።',
      status: 'APPROVED' as const,
      isFeatured: true,
      priceTier: 'MODERATE' as const,
      email: 'reservations@mercerkitchen.localbook.dev',
      phone: '+1 212 555 0194',
      addressLine1: '89 Mercer Street, SoHo',
      neighborhood: 'SoHo',
      city: 'New York',
      country: 'United States',
      latitude: 40.7233,
      longitude: -74.0005,
      photos: [
        { url: '/images/venues/dining-table.jpg', caption: 'SoHo candlelight dining room', isCover: true },
        { url: '/images/venues/dining-romantic.jpg', caption: 'Chef counter & wine cellar', isCover: false },
      ],
      services: [
        { name: 'Saturday Romantic Prix-Fixe Dinner', nameAm: 'የቅዳሜ የፍቅር እራት', durationMinutes: 90, priceCents: 8600, capacity: 5 },
        { name: 'Chef’s Cellar Pairing Table', nameAm: 'የወይን እና ምግብ ጥምረት ጠረጴዛ', durationMinutes: 120, priceCents: 9800, capacity: 3 },
      ],
    },
    {
      slug: 'west-village-listening-espresso',
      ownerId: owner1.id,
      categorySlug: 'dining',
      subcategorySlug: 'coffee-roasteries',
      name: 'Bleecker Vinyl & Tasting Room',
      nameAm: 'ብሊከር ቫይኒል እና ቡና ቤት',
      tagline: 'Hi-fi vinyl lounge by night, single-estate espresso tasting counter by morning.',
      taglineAm: 'በቀን ልዩ ቡና፣ በማታ ደግሞ የጃዝ ሙዚቃ እና መጠጥ ማዕከል።',
      description:
        'A warm walnut-paneled corner room in the West Village dedicated to acoustic clarity, artisanal pastry flights, and calm morning conversations.',
      descriptionAm:
        'በዌስት ቪሌጅ ውስጥ ሰላማዊ የጠዋት ቡና እና የምሽት ሙዚቃ የሚቀርብበት ምቹ ስፍራ።',
      status: 'APPROVED' as const,
      isFeatured: false,
      priceTier: 'BUDGET' as const,
      email: 'hi@bleeckervinyl.localbook.dev',
      phone: '+1 212 555 0171',
      addressLine1: '214 Bleecker Street, West Village',
      neighborhood: 'West Village',
      city: 'New York',
      country: 'United States',
      latitude: 40.7306,
      longitude: -74.0027,
      photos: [
        { url: '/images/venues/coffee-roastery.jpg', caption: 'Walnut espresso bar', isCover: true },
      ],
      services: [
        { name: 'Single-Estate Espresso & Pastry Flight', nameAm: 'ልዩ የቡና እና ኬክ ቅምሻ', durationMinutes: 45, priceCents: 2400, capacity: 6 },
      ],
    },
    {
      slug: 'lalibela-clay-courtyard',
      ownerId: owner2.id,
      categorySlug: 'venues',
      subcategorySlug: 'private-salons',
      name: 'Lalibela Clay Courtyard (Pending Review)',
      nameAm: 'ላሊበላ የግል ግቢ አዳራሽ',
      tagline: 'Boutique stone courtyard available for intimate dinners and cultural receptions.',
      taglineAm: 'ለግል ግብዣዎች እና ለባህላዊ ስብሰባዎች የተዘጋጀ ግቢ።',
      description:
        'A newly restored stone courtyard in Entoto Foothills awaiting final editorial review by the LocalBook curation team.',
      descriptionAm: 'በእንጦጦ ግርጌ የሚገኝ አዲስ የተገነባ የድንጋይ ግቢ።',
      status: 'PENDING_REVIEW' as const,
      isFeatured: false,
      priceTier: 'UPSCALE' as const,
      email: 'courtyard@lalibela.localbook.dev',
      phone: '+251 11 155 4490',
      addressLine1: '5 Entoto Ridge Road',
      neighborhood: 'Entoto',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      latitude: 9.0642,
      longitude: 38.7582,
      photos: [
        { url: '/images/venues/creative-loft.jpg', caption: 'Courtyard pavilion', isCover: true },
      ],
      services: [
        { name: 'Private Evening Salon (Up to 16 Guests)', nameAm: 'የግል ምሽት ግብዣ', durationMinutes: 180, priceCents: 24000, capacity: 1 },
      ],
    },
  ];

  const createdBusinesses: Array<{ id: string; slug: string; ownerId: string; services: Array<{ id: string; priceCents: number; name: string }> }> = [];

  for (const b of businessesSeed) {
    const categoryId = catIds.get(b.categorySlug)!;
    const subcategoryId = catIds.get(b.subcategorySlug) ?? null;

    let existing = await prisma.business.findUnique({
      where: { slug: b.slug },
      include: { services: true },
    });

    if (!existing) {
      existing = await prisma.business.create({
        data: {
          ownerId: b.ownerId,
          categoryId,
          subcategoryId,
          name: b.name,
          nameAm: b.nameAm,
          slug: b.slug,
          tagline: b.tagline,
          taglineAm: b.taglineAm,
          description: b.description,
          descriptionAm: b.descriptionAm,
          status: b.status,
          isFeatured: b.isFeatured,
          priceTier: b.priceTier,
          currency: 'USD',
          email: b.email,
          phone: b.phone,
          addressLine1: b.addressLine1,
          neighborhood: b.neighborhood,
          city: b.city,
          country: b.country,
          latitude: b.latitude,
          longitude: b.longitude,
          cancellationPolicyHours: 24,
          reschedulePolicyHours: 12,
          cancellationPolicyText: 'Free cancellation up to 24 hours before your reservation.',
          viewCount: Math.floor(140 + Math.random() * 400),
          bookingCount: 0,
          openingHours: { create: standardHours },
          photos: {
            create: b.photos.map((p, idx) => ({
              url: p.url,
              caption: p.caption,
              isCover: p.isCover,
              sortOrder: idx,
            })),
          },
          services: {
            create: b.services.map((s, idx) => ({
              name: s.name,
              nameAm: s.nameAm,
              durationMinutes: s.durationMinutes,
              priceCents: s.priceCents,
              capacity: s.capacity,
              currency: 'USD',
              sortOrder: idx,
            })),
          },
        },
        include: { services: true },
      });
    }

    createdBusinesses.push({
      id: existing.id,
      slug: existing.slug,
      ownerId: existing.ownerId,
      services: existing.services,
    });
  }

  // 5. Historical completed bookings + payments + verified reviews (for realistic charts & ratings)
  const existingBookingCount = await prisma.booking.count();
  if (existingBookingCount === 0) {
    const saffron = createdBusinesses.find((b) => b.slug === 'saffron-stone-bistro')!;
    const zoma = createdBusinesses.find((b) => b.slug === 'zoma-thermal-house')!;
    const mercer = createdBusinesses.find((b) => b.slug === 'mercer-candlelight-kitchen')!;
    const soho = createdBusinesses.find((b) => b.slug === 'soho-botanical-bathhouse')!;
    const shoreditch = createdBusinesses.find((b) => b.slug === 'shoreditch-clay-kiln')!;
    const piassa = createdBusinesses.find((b) => b.slug === 'piassa-heritage-coffee-atelier')!;
    const kazanchis = createdBusinesses.find((b) => b.slug === 'kazanchis-velvet-jazz-supper')!;

    const reviewSeeds = [
      {
        ref: 'LB-2026-DEV101',
        customerId: customer1.id,
        biz: saffron,
        daysOffset: -18,
        time: '19:00',
        rating: 5,
        title: 'An unforgettable candlelit evening in Bole',
        comment:
          'The basalt courtyard feels worlds away from traffic. Our spiced lamb tasting was balanced, pacing was unhurried, and booking took thirty seconds.',
        reply: 'Thank you Selamawit! We are delighted the highland tasting resonated with you.',
      },
      {
        ref: 'LB-2026-DEV102',
        customerId: customer2.id,
        biz: saffron,
        daysOffset: -42,
        time: '20:00',
        rating: 5,
        title: 'Warm hospitality and extraordinary wine pairing',
        comment: 'Easily one of the best dining rooms in Addis Ababa for an intimate Saturday dinner under $100.',
        reply: null,
      },
      {
        ref: 'LB-2026-DEV103',
        customerId: customer1.id,
        biz: zoma,
        daysOffset: -12,
        time: '11:00',
        rating: 5,
        title: 'Pure architectural calm',
        comment: 'The eucalyptus steam and basalt stone massage completely reset my week. Spotless facilities.',
        reply: 'Warmest thanks for visiting our Old Airport sanctuary.',
      },
      {
        ref: 'LB-2026-DEV104',
        customerId: customer2.id,
        biz: mercer,
        daysOffset: -25,
        time: '19:30',
        rating: 5,
        title: 'Ideal SoHo date night without pretense',
        comment: 'Candlelight, cast-iron warmth, and a prix-fixe dinner well within budget. Will return next month.',
        reply: 'See you soon, Marcus!',
      },
      {
        ref: 'LB-2026-DEV105',
        customerId: customer1.id,
        biz: soho,
        daysOffset: -65,
        time: '14:00',
        rating: 5,
        title: 'Best thermal circuit in central London',
        comment: 'The contrast between cedar sauna and limestone plunge is restorative. Staff are attentive and calm.',
        reply: null,
      },
      {
        ref: 'LB-2026-DEV106',
        customerId: customer2.id,
        biz: shoreditch,
        daysOffset: -95,
        time: '18:00',
        rating: 4,
        title: 'Fun wheel-throwing atmosphere',
        comment: 'Great instructor who patiently fixed our wobbling stoneware bowls. Glazing pickup was seamless.',
        reply: null,
      },
      {
        ref: 'LB-2026-DEV107',
        customerId: customer1.id,
        biz: piassa,
        daysOffset: -8,
        time: '10:00',
        rating: 5,
        title: 'Deep respect for Ethiopian coffee heritage',
        comment: 'Tasting three micro-lots side by side taught me more in an hour than years of casual drinking.',
        reply: null,
      },
      {
        ref: 'LB-2026-DEV108',
        customerId: customer2.id,
        biz: kazanchis,
        daysOffset: -33,
        time: '20:30',
        rating: 5,
        title: 'Electric live brass quartet and top steak',
        comment: 'Acoustic clarity is remarkable and the front banquette reservation arrived right on cue.',
        reply: null,
      },
    ];

    for (const item of reviewSeeds) {
      const svc = item.biz.services[0]!;
      const d = new Date();
      d.setUTCDate(d.getUTCDate() + item.daysOffset);
      const dateStr = d.toISOString().slice(0, 10);
      const startAt = new Date(`${dateStr}T${item.time}:00.000Z`);
      const endAt = new Date(startAt.getTime() + 90 * 60 * 1000);
      const endTime = endAt.toISOString().slice(11, 16);

      const booking = await prisma.booking.create({
        data: {
          referenceCode: item.ref,
          customerId: item.customerId,
          businessId: item.biz.id,
          serviceId: svc.id,
          bookingDate: dateStr,
          startTime: item.time,
          endTime,
          startAt,
          endAt,
          guestCount: 2,
          totalAmountCents: svc.priceCents,
          currency: 'USD',
          status: 'COMPLETED',
          paymentStatus: 'PAID',
          createdAt: startAt,
        },
      });

      await prisma.payment.create({
        data: {
          bookingId: booking.id,
          userId: item.customerId,
          businessId: item.biz.id,
          amountCents: svc.priceCents,
          currency: 'USD',
          status: 'PAID',
          paymentMethodBrand: 'visa',
          paymentMethodLast4: '4242',
          paidAt: startAt,
          createdAt: startAt,
        },
      });

      await prisma.review.create({
        data: {
          bookingId: booking.id,
          businessId: item.biz.id,
          customerId: item.customerId,
          rating: item.rating,
          title: item.title,
          comment: item.comment,
          ownerReply: item.reply,
          ownerRepliedAt: item.reply ? new Date() : null,
          status: 'PUBLISHED',
        },
      });
    }

    // Add 2 upcoming CONFIRMED bookings so owner & customer portals immediately show live upcoming schedules
    const upcomingDate = new Date();
    upcomingDate.setUTCDate(upcomingDate.getUTCDate() + 3);
    const upStr = upcomingDate.toISOString().slice(0, 10);

    const upcomingBooking = await prisma.booking.create({
      data: {
        referenceCode: 'LB-2026-DEV201',
        customerId: customer1.id,
        businessId: saffron.id,
        serviceId: saffron.services[0]!.id,
        bookingDate: upStr,
        startTime: '19:30',
        endTime: '21:00',
        startAt: new Date(`${upStr}T19:30:00.000Z`),
        endAt: new Date(`${upStr}T21:00:00.000Z`),
        guestCount: 2,
        totalAmountCents: saffron.services[0]!.priceCents,
        currency: 'USD',
        status: 'CONFIRMED',
        paymentStatus: 'PAID',
        customerNotes: 'Window courtyard table if available, celebrating anniversary.',
      },
    });

    await prisma.payment.create({
      data: {
        bookingId: upcomingBooking.id,
        userId: customer1.id,
        businessId: saffron.id,
        amountCents: saffron.services[0]!.priceCents,
        currency: 'USD',
        status: 'PAID',
        paymentMethodBrand: 'mastercard',
        paymentMethodLast4: '8812',
        paidAt: new Date(),
      },
    });

    // Update cached ratings & booking counts on all businesses
    for (const biz of createdBusinesses) {
      const [agg, bCount] = await Promise.all([
        prisma.review.aggregate({
          where: { businessId: biz.id, status: 'PUBLISHED' },
          _avg: { rating: true },
          _count: { id: true },
        }),
        prisma.booking.count({ where: { businessId: biz.id } }),
      ]);
      await prisma.business.update({
        where: { id: biz.id },
        data: {
          averageRating: agg._avg.rating ? Math.round(agg._avg.rating * 10) / 10 : 4.7,
          reviewCount: agg._count.id,
          bookingCount: bCount,
        },
      });
    }

    // Seed favorites & notifications
    await prisma.favorite.createMany({
      data: [
        { userId: customer1.id, businessId: saffron.id },
        { userId: customer1.id, businessId: zoma.id },
      ],
      skipDuplicates: true,
    });

    await prisma.notification.create({
      data: {
        userId: customer1.id,
        type: 'BOOKING_CONFIRMED',
        title: `Booking Confirmed (${upcomingBooking.referenceCode})`,
        titleAm: `ቦታ ማስያዝ ተረጋግጧል (${upcomingBooking.referenceCode})`,
        body: `Your table at Saffron & Stone Bistro on ${upStr} at 19:30 is confirmed.`,
        bodyAm: `በ ሳፍሮን እና ስቶን ቢስትሮ ለ ${upStr} የያዙት ቦታ ተረጋግጧል።`,
        linkUrl: '/account/bookings',
      },
    });
  }

  // 6. Default Platform Settings
  const defaultSettings = [
    { key: 'platform_name', value: 'LocalBook', description: 'Public platform brand name' },
    { key: 'default_currency', value: 'USD', description: 'Default settlement currency' },
    { key: 'platform_fee_percent', value: 5, description: 'Marketplace platform fee percentage' },
    { key: 'auto_approve_businesses', value: false, description: 'Require manual admin review before listings go live' },
  ];

  for (const s of defaultSettings) {
    await prisma.platformSetting.upsert({
      where: { key: s.key },
      update: {},
      create: {
        key: s.key,
        value: s.value,
        description: s.description,
        updatedById: adminUser.id,
      },
    });
  }

  console.log('LocalBook development database seeded successfully.');
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
