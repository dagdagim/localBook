import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/i18n/app_strings.dart';
import '../core/network/api_client.dart';
import '../core/theme/app_theme.dart';
import '../models/localbook_models.dart';
import '../providers/auth_provider.dart';
import '../providers/discovery_provider.dart';
import '../widgets/editorial_widgets.dart';
import 'booking_sheet.dart';

class BusinessDetailScreen extends StatefulWidget {
  final String slugOrId;
  const BusinessDetailScreen({super.key, required this.slugOrId});

  @override
  State<BusinessDetailScreen> createState() => _BusinessDetailScreenState();
}

class _BusinessDetailScreenState extends State<BusinessDetailScreen> {
  static const _weekdays = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ];

  BusinessModel? _business;
  bool _loading = true;
  bool _favorited = false;
  int _photoIdx = 0;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final api = context.read<ApiClient>();
      final discovery = context.read<DiscoveryProvider>();
      final raw = await api.request('/businesses/${widget.slugOrId}') as Map<String, dynamic>;
      final biz = BusinessModel.fromJson(raw);
      discovery.trackLocalRecent(biz);
      if (mounted) {
        setState(() {
          _business = biz;
          _favorited = biz.isFavorited;
        });
      }
    } catch (err) {
      if (mounted) {
        setState(() => _error = err.toString());
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _toggleFav() async {
    final auth = context.read<AuthProvider>();
    if (!auth.isAuthenticated) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Sign in to save favorite venues.')),
      );
      return;
    }
    final next = await context.read<DiscoveryProvider>().toggleFavorite(_business!.id);
    if (mounted) setState(() => _favorited = next);
  }

  void _openBookingSheet(ServiceModel service) {
    final biz = _business!;
    final s = context.read<LocaleProvider>().strings;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.elevated,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (_) => BookingSheet(
        businessId: biz.id,
        businessName: s.pick(biz.name, biz.nameAm),
        service: service,
      ),
    );
  }

  Widget _floatingIconButton({
    required IconData icon,
    required VoidCallback onTap,
    Color iconColor = AppColors.inkPrimary,
  }) {
    return Material(
      color: AppColors.elevated.withValues(alpha: 0.92),
      shape: const CircleBorder(),
      elevation: 2,
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(9),
          child: Icon(icon, size: 18, color: iconColor),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<LocaleProvider>().strings;
    final biz = _business;
    final startingService = biz != null && biz.services.isNotEmpty ? biz.services.first : null;

    return Scaffold(
      body: _loading
          ? const Center(child: CircularProgressIndicator(color: AppColors.accent))
          : _error != null || biz == null
              ? SafeArea(
                  child: Column(
                    children: [
                      Align(
                        alignment: Alignment.centerLeft,
                        child: IconButton(
                          onPressed: () => Navigator.pop(context),
                          icon: const Icon(LucideIcons.arrowLeft),
                        ),
                      ),
                      Expanded(
                        child: Padding(
                          padding: const EdgeInsets.all(20),
                          child: Center(
                            child: EmptyView(
                              icon: LucideIcons.compass,
                              title: 'Venue unavailable',
                              message: _error ?? 'Could not load venue details.',
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                )
              : _buildDetailScroll(s, biz),
      bottomNavigationBar: biz != null && startingService != null
          ? Container(
              padding: const EdgeInsets.fromLTRB(18, 12, 18, 16),
              decoration: const BoxDecoration(
                color: AppColors.elevated,
                border: Border(top: BorderSide(color: AppColors.borderHairline, width: 0.7)),
                boxShadow: AppShadows.floating,
              ),
              child: SafeArea(
                top: false,
                child: Row(
                  children: [
                    Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          startingService.priceCents == 0
                              ? 'Free reservation'
                              : 'From \$${(startingService.priceCents / 100).round()}',
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                            color: AppColors.inkPrimary,
                          ),
                        ),
                        Text(
                          '${startingService.durationMinutes} min · Instant booking',
                          style: const TextStyle(fontSize: 11.5, color: AppColors.inkMuted),
                        ),
                      ],
                    ),
                    const Spacer(),
                    ElevatedButton(
                      onPressed: () => _openBookingSheet(startingService),
                      child: Text(s.reserveBtn),
                    ),
                  ],
                ),
              ),
            )
          : null,
    );
  }

  Widget _buildDetailScroll(AppStrings s, BusinessModel b) {
    final title = s.pick(b.name, b.nameAm);
    final tagline = s.pick(b.tagline, b.taglineAm);
    final desc = s.pick(b.description ?? '', b.descriptionAm);
    final photoCount = b.photoUrls.isNotEmpty ? b.photoUrls.length : 1;

    return CustomScrollView(
      slivers: [
        SliverAppBar(
          expandedHeight: 290,
          pinned: true,
          backgroundColor: AppColors.elevated,
          leadingWidth: 58,
          leading: Padding(
            padding: const EdgeInsets.only(left: 12),
            child: Center(
              child: _floatingIconButton(
                icon: LucideIcons.arrowLeft,
                onTap: () => Navigator.pop(context),
              ),
            ),
          ),
          actions: [
            _floatingIconButton(
              icon: LucideIcons.share2,
              onTap: () async {
                final messenger = ScaffoldMessenger.of(context);
                await Clipboard.setData(
                  ClipboardData(text: 'https://localbook.app/businesses/${b.slug}'),
                );
                if (mounted) {
                  messenger.showSnackBar(
                    const SnackBar(content: Text('Venue link copied to clipboard')),
                  );
                }
              },
            ),
            const SizedBox(width: 8),
            Padding(
              padding: const EdgeInsets.only(right: 14),
              child: _floatingIconButton(
                icon: LucideIcons.heart,
                iconColor: _favorited ? AppColors.accent : AppColors.inkPrimary,
                onTap: _toggleFav,
              ),
            ),
          ],
          flexibleSpace: FlexibleSpaceBar(
            background: Stack(
              fit: StackFit.expand,
              children: [
                PageView.builder(
                  itemCount: photoCount,
                  onPageChanged: (i) => setState(() => _photoIdx = i),
                  itemBuilder: (_, i) => VenueImage(
                    pathOrUrl: b.photoUrls.isNotEmpty ? b.photoUrls[i] : b.coverUrl,
                    width: double.infinity,
                    height: 310,
                  ),
                ),
                Positioned(
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: 64,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [
                          Colors.transparent,
                          Colors.black.withValues(alpha: 0.45),
                        ],
                      ),
                    ),
                  ),
                ),
                if (photoCount > 1)
                  Positioned(
                    bottom: 14,
                    right: 16,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: Colors.black.withValues(alpha: 0.6),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        '${_photoIdx + 1} / $photoCount',
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: Colors.white,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(18, 18, 18, 36),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    if (b.category != null)
                      EditorialBadge.accent(s.pick(b.category!.name, b.category!.nameAm)),
                    const Spacer(),
                    RatingInline(rating: b.averageRating, reviewCount: b.reviewCount),
                  ],
                ),
                const SizedBox(height: 12),
                Text(title, style: AppTheme.editorialDisplay(size: 30)),
                const SizedBox(height: 6),
                Row(
                  children: [
                    const Icon(LucideIcons.mapPin, size: 14, color: AppColors.accent),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        '${b.addressLine1 ?? ''}, ${b.neighborhood}, ${b.city}',
                        style: const TextStyle(fontSize: 13, color: AppColors.inkSecondary),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  tagline,
                  style: const TextStyle(
                    fontSize: 14.5,
                    height: 1.5,
                    color: AppColors.inkSecondary,
                  ),
                ),
                const SizedBox(height: 24),
                Text(s.servicesTitle, style: AppTheme.editorialDisplay(size: 22)),
                const SizedBox(height: 10),
                Container(
                  decoration: BoxDecoration(
                    color: AppColors.elevated,
                    borderRadius: BorderRadius.circular(16),
                    boxShadow: AppShadows.card,
                  ),
                  child: Column(
                    children: List.generate(b.services.length, (i) {
                      final svc = b.services[i];
                      return Column(
                        children: [
                          Padding(
                            padding: const EdgeInsets.all(15),
                            child: Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        s.pick(svc.name, svc.nameAm),
                                        style: const TextStyle(
                                          fontSize: 15,
                                          fontWeight: FontWeight.w700,
                                          color: AppColors.inkPrimary,
                                        ),
                                      ),
                                      const SizedBox(height: 4),
                                      Text(
                                        '${svc.durationMinutes} min · ${svc.priceCents == 0 ? 'Free' : '\$${(svc.priceCents / 100).toStringAsFixed(2)}'}',
                                        style: const TextStyle(
                                          fontSize: 12.5,
                                          color: AppColors.inkMuted,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 12),
                                ElevatedButton(
                                  onPressed: () => _openBookingSheet(svc),
                                  style: ElevatedButton.styleFrom(
                                    minimumSize: const Size(0, 40),
                                    padding: const EdgeInsets.symmetric(horizontal: 16),
                                  ),
                                  child: Text(s.reserveBtn),
                                ),
                              ],
                            ),
                          ),
                          if (i < b.services.length - 1) const Divider(height: 1, indent: 15, endIndent: 15),
                        ],
                      );
                    }),
                  ),
                ),
                if (desc.isNotEmpty) ...[
                  const SizedBox(height: 24),
                  Text('About', style: AppTheme.editorialDisplay(size: 22)),
                  const SizedBox(height: 8),
                  Text(
                    desc,
                    style: const TextStyle(
                      fontSize: 14,
                      height: 1.6,
                      color: AppColors.inkSecondary,
                    ),
                  ),
                ],
                const SizedBox(height: 24),
                Row(
                  children: [
                    Expanded(
                      child: Text('Location', style: AppTheme.editorialDisplay(size: 22)),
                    ),
                    TextButton.icon(
                      onPressed: () {
                        final uri = Uri.parse(
                          'https://www.openstreetmap.org/directions?to=${b.latitude},${b.longitude}',
                        );
                        launchUrl(uri, mode: LaunchMode.externalApplication);
                      },
                      icon: const Icon(LucideIcons.externalLink, size: 14),
                      label: const Text('Directions', style: TextStyle(fontSize: 12.5)),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Container(
                  height: 200,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(18),
                    boxShadow: AppShadows.card,
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: FlutterMap(
                    options: MapOptions(
                      initialCenter: LatLng(b.latitude, b.longitude),
                      initialZoom: 14,
                    ),
                    children: [
                      TileLayer(
                        urlTemplate:
                            'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
                        subdomains: const ['a', 'b', 'c', 'd'],
                        userAgentPackageName: 'app.localbook.mobile',
                      ),
                      MarkerLayer(
                        markers: [
                          Marker(
                            point: LatLng(b.latitude, b.longitude),
                            width: 36,
                            height: 36,
                            child: const Icon(
                              LucideIcons.mapPin,
                              color: AppColors.accent,
                              size: 32,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 24),
                Text(s.hoursTitle, style: AppTheme.editorialDisplay(size: 22)),
                const SizedBox(height: 10),
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: AppColors.elevated,
                    borderRadius: BorderRadius.circular(16),
                    boxShadow: AppShadows.card,
                  ),
                  child: Column(
                    children: b.openingHours
                        .map(
                          (h) => Padding(
                            padding: const EdgeInsets.symmetric(vertical: 5),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  _weekdays[h.dayOfWeek],
                                  style: const TextStyle(
                                    fontSize: 13,
                                    color: AppColors.inkSecondary,
                                  ),
                                ),
                                Text(
                                  h.isClosed ? 'Closed' : '${h.openTime} – ${h.closeTime}',
                                  style: TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w600,
                                    color: h.isClosed ? AppColors.inkMuted : AppColors.inkPrimary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        )
                        .toList(),
                  ),
                ),
                const SizedBox(height: 14),
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: AppColors.sageSoft,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Row(
                    children: [
                      const Icon(LucideIcons.shieldCheck, size: 18, color: AppColors.sage),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          b.cancellationPolicyText ??
                              'Free cancellation up to ${b.cancellationPolicyHours} hours prior.',
                          style: const TextStyle(fontSize: 12.5, color: AppColors.sage, fontWeight: FontWeight.w500),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 24),
                Text(s.reviewsTitle, style: AppTheme.editorialDisplay(size: 22)),
                const SizedBox(height: 10),
                if (b.reviews.isEmpty)
                  const Text(
                    'No published reviews yet.',
                    style: TextStyle(fontSize: 13, color: AppColors.inkMuted),
                  )
                else
                  ...b.reviews.map(
                    (r) => Container(
                      margin: const EdgeInsets.only(bottom: 12),
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: AppColors.elevated,
                        borderRadius: BorderRadius.circular(16),
                        boxShadow: AppShadows.card,
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                r.customerName,
                                style: const TextStyle(
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              RatingInline(rating: r.rating.toDouble()),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Text(
                            r.title,
                            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            r.comment,
                            style: const TextStyle(
                              fontSize: 13,
                              height: 1.5,
                              color: AppColors.inkSecondary,
                            ),
                          ),
                          if (r.ownerReply != null) ...[
                            const SizedBox(height: 10),
                            Container(
                              padding: const EdgeInsets.all(11),
                              decoration: BoxDecoration(
                                color: AppColors.surface,
                                borderRadius: BorderRadius.circular(10),
                                border: const Border(
                                  left: BorderSide(color: AppColors.accent, width: 2.5),
                                ),
                              ),
                              child: Text(
                                'Venue reply: ${r.ownerReply}',
                                style: const TextStyle(
                                  fontSize: 12.5,
                                  color: AppColors.inkSecondary,
                                ),
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
