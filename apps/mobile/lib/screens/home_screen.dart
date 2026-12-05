import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';
import '../core/i18n/app_strings.dart';
import '../core/theme/app_theme.dart';
import '../providers/auth_provider.dart';
import '../providers/discovery_provider.dart';
import '../widgets/editorial_widgets.dart';
import '../widgets/venue_card.dart';
import 'business_detail_screen.dart';

class HomeScreen extends StatefulWidget {
  final VoidCallback onOpenExplore;
  final VoidCallback onOpenAskAi;

  const HomeScreen({
    super.key,
    required this.onOpenExplore,
    required this.onOpenAskAi,
  });

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final _searchController = TextEditingController();

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  void _submitSearch(DiscoveryProvider discovery) {
    discovery.applyFilters(q: _searchController.text);
    widget.onOpenExplore();
  }

  IconData _categoryIcon(String name) {
    switch (name) {
      case 'Utensils':
        return LucideIcons.utensils;
      case 'Sparkles':
        return LucideIcons.sparkles;
      case 'Building2':
        return LucideIcons.building2;
      default:
        return LucideIcons.compass;
    }
  }

  void _openCityPicker(DiscoveryProvider discovery) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: AppColors.elevated,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 18, 20, 28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Choose Destination', style: AppTheme.editorialDisplay(size: 22)),
            const SizedBox(height: 12),
            ...['', 'Addis Ababa', 'London', 'New York'].map((city) {
              final selected = discovery.selectedCity == city;
              return ListTile(
                contentPadding: EdgeInsets.zero,
                leading: Icon(
                  LucideIcons.mapPin,
                  size: 18,
                  color: selected ? AppColors.accent : AppColors.inkMuted,
                ),
                title: Text(
                  city.isEmpty ? 'All Destinations' : city,
                  style: TextStyle(
                    fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                  ),
                ),
                trailing: selected
                    ? const Icon(LucideIcons.check, size: 18, color: AppColors.accent)
                    : null,
                onTap: () {
                  discovery.applyFilters(city: city);
                  Navigator.pop(ctx);
                  widget.onOpenExplore();
                },
              );
            }),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<LocaleProvider>().strings;
    final discovery = context.watch<DiscoveryProvider>();
    final auth = context.watch<AuthProvider>();

    return RefreshIndicator(
      color: AppColors.accent,
      onRefresh: discovery.loadHighlights,
      child: ListView(
        padding: const EdgeInsets.only(bottom: 34),
        children: [
          // Open Editorial Mobile Header + Pill Search Bar
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 8, 18, 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                InkWell(
                  onTap: () => _openCityPicker(discovery),
                  borderRadius: BorderRadius.circular(999),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                    decoration: BoxDecoration(
                      color: AppColors.surface,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(LucideIcons.mapPin, size: 13, color: AppColors.accent),
                        const SizedBox(width: 5),
                        Flexible(
                          child: Text(
                            discovery.selectedCity.isEmpty
                                ? s.heroEyebrow
                                : discovery.selectedCity,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.4,
                              color: AppColors.inkPrimary,
                            ),
                          ),
                        ),
                        const SizedBox(width: 3),
                        const Icon(LucideIcons.chevronDown, size: 13, color: AppColors.inkMuted),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                Text(s.heroTitle, style: AppTheme.editorialDisplay(size: 27)),
                const SizedBox(height: 16),
                // Tactile floating pill search bar with inline Ask AI action
                Container(
                  height: 52,
                  padding: const EdgeInsets.only(left: 16, right: 6),
                  decoration: BoxDecoration(
                    color: AppColors.elevated,
                    borderRadius: BorderRadius.circular(999),
                    boxShadow: AppShadows.card,
                  ),
                  child: Row(
                    children: [
                      const Icon(LucideIcons.search, size: 18, color: AppColors.inkMuted),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: _searchController,
                          onSubmitted: (_) => _submitSearch(discovery),
                          style: const TextStyle(fontSize: 13.5),
                          decoration: InputDecoration(
                            hintText: s.searchHint,
                            border: InputBorder.none,
                            enabledBorder: InputBorder.none,
                            focusedBorder: InputBorder.none,
                            fillColor: Colors.transparent,
                            contentPadding: EdgeInsets.zero,
                            isDense: true,
                          ),
                        ),
                      ),
                      InkWell(
                        onTap: widget.onOpenAskAi,
                        borderRadius: BorderRadius.circular(999),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                          decoration: BoxDecoration(
                            color: AppColors.accentSoft,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: const Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(LucideIcons.sparkles, size: 14, color: AppColors.accent),
                              SizedBox(width: 5),
                              Text(
                                'Ask AI',
                                style: TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.accent,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),

          if (discovery.loadingHighlights)
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 6, 18, 24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Row(
                    children: [
                      SkeletonBox(width: 112, height: 42, radius: 999),
                      SizedBox(width: 10),
                      SkeletonBox(width: 112, height: 42, radius: 999),
                      SizedBox(width: 10),
                      SkeletonBox(width: 96, height: 42, radius: 999),
                    ],
                  ),
                  const SizedBox(height: 24),
                  const SkeletonBox(width: 170, height: 22),
                  const SizedBox(height: 12),
                  const SkeletonBox(width: double.infinity, height: 280, radius: 18),
                ],
              ),
            )
          else if (discovery.highlightsError != null)
            Padding(
              padding: const EdgeInsets.all(20),
              child: EmptyView(
                icon: LucideIcons.compass,
                title: 'Unable to reach LocalBook API',
                message: discovery.highlightsError!,
                action: OutlinedButton.icon(
                  onPressed: discovery.loadHighlights,
                  icon: const Icon(LucideIcons.refreshCw, size: 16),
                  label: const Text('Retry'),
                ),
              ),
            )
          else ...[
            // Sleek Compact Horizontal Category Pills
            SizedBox(
              height: 46,
              child: ListView.separated(
                padding: const EdgeInsets.symmetric(horizontal: 18),
                scrollDirection: Axis.horizontal,
                itemCount: discovery.categories.length,
                separatorBuilder: (_, __) => const SizedBox(width: 10),
                itemBuilder: (context, index) {
                  final cat = discovery.categories[index];
                  return InkWell(
                    onTap: () {
                      discovery.applyFilters(category: cat.slug);
                      widget.onOpenExplore();
                    },
                    borderRadius: BorderRadius.circular(999),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                      decoration: BoxDecoration(
                        color: AppColors.elevated,
                        borderRadius: BorderRadius.circular(999),
                        boxShadow: const [
                          BoxShadow(color: Color(0x09171614), blurRadius: 8, offset: Offset(0, 2)),
                        ],
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(_categoryIcon(cat.icon), size: 15, color: AppColors.accent),
                          const SizedBox(width: 8),
                          Text(
                            s.pick(cat.name, cat.nameAm),
                            style: const TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w600,
                              color: AppColors.inkPrimary,
                            ),
                          ),
                          const SizedBox(width: 6),
                          Text(
                            '${cat.businessCount}',
                            style: const TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w600,
                              color: AppColors.inkMuted,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),

            // Featured Showcase Carousel
            if (discovery.featured.isNotEmpty) ...[
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 24, 14, 12),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        s.featuredTitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTheme.editorialDisplay(size: 23),
                      ),
                    ),
                    const SizedBox(width: 8),
                    TextButton(
                      onPressed: widget.onOpenExplore,
                      child: const Text('See all', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                    ),
                  ],
                ),
              ),
              SizedBox(
                height: 326,
                child: ListView.separated(
                  padding: const EdgeInsets.symmetric(horizontal: 18),
                  scrollDirection: Axis.horizontal,
                  itemCount: discovery.featured.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 14),
                  itemBuilder: (context, index) {
                    final b = discovery.featured[index];
                    return SizedBox(
                      width: 282,
                      child: VenueCard(
                        business: b,
                        isFavorited: discovery.favoriteIds.contains(b.id),
                        onTap: () => Navigator.of(context).push(
                          MaterialPageRoute(
                            builder: (_) => BusinessDetailScreen(slugOrId: b.slug),
                          ),
                        ),
                        onToggleFavorite: auth.isAuthenticated
                            ? () => discovery.toggleFavorite(b.id)
                            : null,
                      ),
                    );
                  },
                ),
              ),
            ],

            // Trending Destinations
            if (discovery.destinations.isNotEmpty) ...[
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 26, 18, 12),
                child: Text(s.destinationsTitle, style: AppTheme.editorialDisplay(size: 23)),
              ),
              SizedBox(
                height: 180,
                child: ListView.separated(
                  padding: const EdgeInsets.symmetric(horizontal: 18),
                  scrollDirection: Axis.horizontal,
                  itemCount: discovery.destinations.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 12),
                  itemBuilder: (context, index) {
                    final d = discovery.destinations[index];
                    return InkWell(
                      onTap: () {
                        discovery.applyFilters(city: d.city);
                        widget.onOpenExplore();
                      },
                      borderRadius: BorderRadius.circular(18),
                      child: Container(
                        width: 162,
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(18),
                          boxShadow: AppShadows.card,
                        ),
                        clipBehavior: Clip.antiAlias,
                        child: Stack(
                          fit: StackFit.expand,
                          children: [
                            VenueImage(pathOrUrl: d.imageUrl),
                            Container(
                              decoration: BoxDecoration(
                                gradient: LinearGradient(
                                  begin: Alignment.topCenter,
                                  end: Alignment.bottomCenter,
                                  colors: [
                                    Colors.transparent,
                                    AppColors.inkPrimary.withValues(alpha: 0.82),
                                  ],
                                  stops: const [0.42, 1.0],
                                ),
                              ),
                            ),
                            Positioned(
                              left: 14,
                              right: 14,
                              bottom: 13,
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    d.country.toUpperCase(),
                                    style: const TextStyle(
                                      fontSize: 9.5,
                                      fontWeight: FontWeight.w700,
                                      letterSpacing: 1.0,
                                      color: Colors.white70,
                                    ),
                                  ),
                                  Text(
                                    d.city,
                                    style: AppTheme.editorialDisplay(
                                      size: 20,
                                      color: Colors.white,
                                    ),
                                  ),
                                  Text(
                                    '${d.count} venues',
                                    style: const TextStyle(fontSize: 11.5, color: Colors.white70),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),
            ],

            // Recommended Experiences (Grouped Mobile List)
            if (discovery.recommended.isNotEmpty) ...[
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 26, 18, 12),
                child: Text(s.recommendedTitle, style: AppTheme.editorialDisplay(size: 23)),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 18),
                child: Container(
                  decoration: BoxDecoration(
                    color: AppColors.elevated,
                    borderRadius: BorderRadius.circular(18),
                    boxShadow: AppShadows.card,
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: Column(
                    children: List.generate(
                      discovery.recommended.take(4).length,
                      (idx) {
                        final list = discovery.recommended.take(4).toList();
                        final b = list[idx];
                        return Column(
                          children: [
                            VenueCard(
                              business: b,
                              isCompact: true,
                              showSurface: false,
                              onTap: () => Navigator.of(context).push(
                                MaterialPageRoute(
                                  builder: (_) => BusinessDetailScreen(slugOrId: b.slug),
                                ),
                              ),
                            ),
                            if (idx < list.length - 1)
                              const Divider(height: 1, indent: 102, endIndent: 14),
                          ],
                        );
                      },
                    ),
                  ),
                ),
              ),
            ],

            // Recently Viewed
            if (discovery.recentlyViewed.isNotEmpty) ...[
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 24, 18, 12),
                child: Text(s.recentlyViewedTitle, style: AppTheme.editorialDisplay(size: 21)),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 18),
                child: Column(
                  children: discovery.recentlyViewed
                      .take(3)
                      .map(
                        (b) => Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: VenueCard(
                            business: b,
                            isCompact: true,
                            onTap: () => Navigator.of(context).push(
                              MaterialPageRoute(
                                builder: (_) => BusinessDetailScreen(slugOrId: b.slug),
                              ),
                            ),
                          ),
                        ),
                      )
                      .toList(),
                ),
              ),
            ],
          ],
        ],
      ),
    );
  }
}
