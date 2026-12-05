class UserModel {
  final String id;
  final String email;
  final String name;
  final String? phone;
  final String role;
  final String preferredLanguage;
  final bool onboardingCompleted;
  final bool emailVerified;

  UserModel({
    required this.id,
    required this.email,
    required this.name,
    this.phone,
    required this.role,
    required this.preferredLanguage,
    required this.onboardingCompleted,
    required this.emailVerified,
  });

  factory UserModel.fromJson(Map<String, dynamic> json) => UserModel(
        id: json['id'] as String,
        email: json['email'] as String,
        name: json['name'] as String,
        phone: json['phone'] as String?,
        role: json['role'] as String? ?? 'CUSTOMER',
        preferredLanguage: json['preferredLanguage'] as String? ?? 'en',
        onboardingCompleted: json['onboardingCompleted'] as bool? ?? false,
        emailVerified: json['emailVerifiedAt'] != null,
      );
}

class CategoryModel {
  final String id;
  final String name;
  final String nameAm;
  final String slug;
  final String? description;
  final String? descriptionAm;
  final String icon;
  final int businessCount;

  CategoryModel({
    required this.id,
    required this.name,
    required this.nameAm,
    required this.slug,
    this.description,
    this.descriptionAm,
    required this.icon,
    this.businessCount = 0,
  });

  factory CategoryModel.fromJson(Map<String, dynamic> json) {
    final countObj = json['_count'] as Map<String, dynamic>?;
    return CategoryModel(
      id: json['id'] as String,
      name: json['name'] as String,
      nameAm: json['nameAm'] as String? ?? json['name'] as String,
      slug: json['slug'] as String,
      description: json['description'] as String?,
      descriptionAm: json['descriptionAm'] as String?,
      icon: json['icon'] as String? ?? 'Compass',
      businessCount: (countObj?['businesses'] as num?)?.toInt() ?? 0,
    );
  }
}

class ServiceModel {
  final String id;
  final String name;
  final String? nameAm;
  final String? description;
  final int durationMinutes;
  final int priceCents;
  final String currency;
  final int capacity;

  ServiceModel({
    required this.id,
    required this.name,
    this.nameAm,
    this.description,
    required this.durationMinutes,
    required this.priceCents,
    required this.currency,
    required this.capacity,
  });

  factory ServiceModel.fromJson(Map<String, dynamic> json) => ServiceModel(
        id: json['id'] as String,
        name: json['name'] as String,
        nameAm: json['nameAm'] as String?,
        description: json['description'] as String?,
        durationMinutes: (json['durationMinutes'] as num?)?.toInt() ?? 60,
        priceCents: (json['priceCents'] as num?)?.toInt() ?? 0,
        currency: json['currency'] as String? ?? 'USD',
        capacity: (json['capacity'] as num?)?.toInt() ?? 1,
      );
}

class OpeningHourModel {
  final int dayOfWeek;
  final String openTime;
  final String closeTime;
  final bool isClosed;

  OpeningHourModel({
    required this.dayOfWeek,
    required this.openTime,
    required this.closeTime,
    required this.isClosed,
  });

  factory OpeningHourModel.fromJson(Map<String, dynamic> json) => OpeningHourModel(
        dayOfWeek: (json['dayOfWeek'] as num).toInt(),
        openTime: json['openTime'] as String,
        closeTime: json['closeTime'] as String,
        isClosed: json['isClosed'] as bool? ?? false,
      );
}

class ReviewModel {
  final String id;
  final int rating;
  final String title;
  final String comment;
  final String? ownerReply;
  final String customerName;
  final String createdAt;

  ReviewModel({
    required this.id,
    required this.rating,
    required this.title,
    required this.comment,
    this.ownerReply,
    required this.customerName,
    required this.createdAt,
  });

  factory ReviewModel.fromJson(Map<String, dynamic> json) {
    final customer = json['customer'] as Map<String, dynamic>?;
    return ReviewModel(
      id: json['id'] as String,
      rating: (json['rating'] as num).toInt(),
      title: json['title'] as String,
      comment: json['comment'] as String,
      ownerReply: json['ownerReply'] as String?,
      customerName: customer?['name'] as String? ?? 'Verified Guest',
      createdAt: json['createdAt'] as String? ?? '',
    );
  }
}

class BusinessModel {
  final String id;
  final String slug;
  final String name;
  final String? nameAm;
  final String tagline;
  final String? taglineAm;
  final String? description;
  final String? descriptionAm;
  final String city;
  final String neighborhood;
  final String? addressLine1;
  final String? country;
  final String? email;
  final String? phone;
  final String? website;
  final String priceTier;
  final String currency;
  final double averageRating;
  final int reviewCount;
  final double latitude;
  final double longitude;
  final int cancellationPolicyHours;
  final String? cancellationPolicyText;
  final bool isFavorited;
  final CategoryModel? category;
  final List<String> photoUrls;
  final List<ServiceModel> services;
  final List<OpeningHourModel> openingHours;
  final List<ReviewModel> reviews;

  BusinessModel({
    required this.id,
    required this.slug,
    required this.name,
    this.nameAm,
    required this.tagline,
    this.taglineAm,
    this.description,
    this.descriptionAm,
    required this.city,
    required this.neighborhood,
    this.addressLine1,
    this.country,
    this.email,
    this.phone,
    this.website,
    required this.priceTier,
    required this.currency,
    required this.averageRating,
    required this.reviewCount,
    required this.latitude,
    required this.longitude,
    this.cancellationPolicyHours = 24,
    this.cancellationPolicyText,
    this.isFavorited = false,
    this.category,
    required this.photoUrls,
    required this.services,
    this.openingHours = const [],
    this.reviews = const [],
  });

  String get coverUrl =>
      photoUrls.isNotEmpty ? photoUrls.first : '/images/venues/dining-romantic.jpg';

  int? get startingPriceCents =>
      services.isNotEmpty ? services.first.priceCents : null;

  factory BusinessModel.fromJson(Map<String, dynamic> json) {
    final photosRaw = (json['photos'] as List<dynamic>? ?? [])
        .cast<Map<String, dynamic>>();
    photosRaw.sort((a, b) => (b['isCover'] == true ? 1 : 0) - (a['isCover'] == true ? 1 : 0));

    return BusinessModel(
      id: json['id'] as String,
      slug: json['slug'] as String,
      name: json['name'] as String,
      nameAm: json['nameAm'] as String?,
      tagline: json['tagline'] as String? ?? '',
      taglineAm: json['taglineAm'] as String?,
      description: json['description'] as String?,
      descriptionAm: json['descriptionAm'] as String?,
      city: json['city'] as String? ?? '',
      neighborhood: json['neighborhood'] as String? ?? '',
      addressLine1: json['addressLine1'] as String?,
      country: json['country'] as String?,
      email: json['email'] as String?,
      phone: json['phone'] as String?,
      website: json['website'] as String?,
      priceTier: json['priceTier'] as String? ?? 'MODERATE',
      currency: json['currency'] as String? ?? 'USD',
      averageRating: (json['averageRating'] as num?)?.toDouble() ?? 0,
      reviewCount: (json['reviewCount'] as num?)?.toInt() ?? 0,
      latitude: (json['latitude'] as num?)?.toDouble() ?? 9.0,
      longitude: (json['longitude'] as num?)?.toDouble() ?? 38.76,
      cancellationPolicyHours:
          (json['cancellationPolicyHours'] as num?)?.toInt() ?? 24,
      cancellationPolicyText: json['cancellationPolicyText'] as String?,
      isFavorited: json['isFavorited'] as bool? ?? false,
      category: json['category'] != null
          ? CategoryModel.fromJson(json['category'] as Map<String, dynamic>)
          : null,
      photoUrls: photosRaw.map((p) => p['url'] as String).toList(),
      services: (json['services'] as List<dynamic>? ?? [])
          .map((s) => ServiceModel.fromJson(s as Map<String, dynamic>))
          .toList(),
      openingHours: (json['openingHours'] as List<dynamic>? ?? [])
          .map((h) => OpeningHourModel.fromJson(h as Map<String, dynamic>))
          .toList(),
      reviews: (json['reviews'] as List<dynamic>? ?? [])
          .map((r) => ReviewModel.fromJson(r as Map<String, dynamic>))
          .toList(),
    );
  }
}

class DestinationModel {
  final String city;
  final String country;
  final List<String> neighborhoods;
  final int count;
  final String imageUrl;

  DestinationModel({
    required this.city,
    required this.country,
    required this.neighborhoods,
    required this.count,
    required this.imageUrl,
  });

  factory DestinationModel.fromJson(Map<String, dynamic> json) => DestinationModel(
        city: json['city'] as String,
        country: json['country'] as String,
        neighborhoods: (json['neighborhoods'] as List<dynamic>? ?? []).cast<String>(),
        count: (json['count'] as num?)?.toInt() ?? 0,
        imageUrl: json['imageUrl'] as String? ?? '/images/venues/creative-loft.jpg',
      );
}

class BookingSlotModel {
  final String startTime;
  final String endTime;
  final int remainingCapacity;
  final bool available;

  BookingSlotModel({
    required this.startTime,
    required this.endTime,
    required this.remainingCapacity,
    required this.available,
  });

  factory BookingSlotModel.fromJson(Map<String, dynamic> json) => BookingSlotModel(
        startTime: json['startTime'] as String,
        endTime: json['endTime'] as String,
        remainingCapacity: (json['remainingCapacity'] as num?)?.toInt() ?? 0,
        available: json['available'] as bool? ?? false,
      );
}

class BookingModel {
  final String id;
  final String referenceCode;
  final String businessId;
  final String serviceId;
  final String bookingDate;
  final String startTime;
  final String endTime;
  final int guestCount;
  final int totalAmountCents;
  final String currency;
  final String status;
  final String paymentStatus;
  final String businessName;
  final String? businessNameAm;
  final String businessSlug;
  final String? coverUrl;
  final String serviceName;
  final String? serviceNameAm;
  final String? receiptUrl;
  final bool hasReview;

  BookingModel({
    required this.id,
    required this.referenceCode,
    required this.businessId,
    required this.serviceId,
    required this.bookingDate,
    required this.startTime,
    required this.endTime,
    required this.guestCount,
    required this.totalAmountCents,
    required this.currency,
    required this.status,
    required this.paymentStatus,
    required this.businessName,
    this.businessNameAm,
    required this.businessSlug,
    this.coverUrl,
    required this.serviceName,
    this.serviceNameAm,
    this.receiptUrl,
    required this.hasReview,
  });

  factory BookingModel.fromJson(Map<String, dynamic> json) {
    final biz = json['business'] as Map<String, dynamic>? ?? {};
    final svc = json['service'] as Map<String, dynamic>? ?? {};
    final photos = (biz['photos'] as List<dynamic>? ?? []);
    final payment = json['payment'] as Map<String, dynamic>?;
    return BookingModel(
      id: json['id'] as String,
      referenceCode: json['referenceCode'] as String,
      businessId: json['businessId'] as String,
      serviceId: json['serviceId'] as String,
      bookingDate: json['bookingDate'] as String,
      startTime: json['startTime'] as String,
      endTime: json['endTime'] as String,
      guestCount: (json['guestCount'] as num?)?.toInt() ?? 1,
      totalAmountCents: (json['totalAmountCents'] as num?)?.toInt() ?? 0,
      currency: json['currency'] as String? ?? 'USD',
      status: json['status'] as String? ?? 'PENDING',
      paymentStatus: json['paymentStatus'] as String? ?? 'UNPAID',
      businessName: biz['name'] as String? ?? '',
      businessNameAm: biz['nameAm'] as String?,
      businessSlug: biz['slug'] as String? ?? '',
      coverUrl: photos.isNotEmpty ? (photos.first as Map<String, dynamic>)['url'] as String? : null,
      serviceName: svc['name'] as String? ?? '',
      serviceNameAm: svc['nameAm'] as String?,
      receiptUrl: payment?['receiptUrl'] as String?,
      hasReview: json['review'] != null,
    );
  }
}

class NotificationModel {
  final String id;
  final String title;
  final String titleAm;
  final String body;
  final String bodyAm;
  final bool isRead;
  final String createdAt;

  NotificationModel({
    required this.id,
    required this.title,
    required this.titleAm,
    required this.body,
    required this.bodyAm,
    required this.isRead,
    required this.createdAt,
  });

  factory NotificationModel.fromJson(Map<String, dynamic> json) => NotificationModel(
        id: json['id'] as String,
        title: json['title'] as String,
        titleAm: json['titleAm'] as String? ?? json['title'] as String,
        body: json['body'] as String,
        bodyAm: json['bodyAm'] as String? ?? json['body'] as String,
        isRead: json['isRead'] as bool? ?? false,
        createdAt: json['createdAt'] as String? ?? '',
      );
}
