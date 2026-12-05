import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/i18n/app_strings.dart';
import '../core/theme/app_theme.dart';
import '../models/localbook_models.dart';
import '../providers/auth_provider.dart';
import '../providers/discovery_provider.dart';
import '../widgets/editorial_widgets.dart';
import '../widgets/venue_card.dart';
import 'business_detail_screen.dart';

class ExploreScreen extends StatefulWidget {
  const ExploreScreen({super.key});

  @override
  State<ExploreScreen> createState() => _ExploreScreenState();
}

class _ExploreScreenState extends State<ExploreScreen> {
  bool _mapMode = false;
  BusinessModel? _selectedMapVenue;
  final _searchController = TextEditingController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final d = context.read<DiscoveryProvider>();
      _searchController.text = d.query;
      if (d.searchResults.isEmpty) {
        d.loadSearch();
      }
    });
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  void _openFilterSheet(DiscoveryProvider d, AppStrings s) {
    var cat = d.selectedCategory;
    var city = d.selectedCity;
    var tier = d.selectedPriceTier;
    var rating = d.minRating;
    var dateStr = d.availableOn;
    var sort = d.sort;

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.elevated,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
          padding: const EdgeInsets.fromLTRB(20, 20, 20, 28),
          child: SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(s.filtersLabel, style: AppTheme.editorialDisplay(size: 22)),
                    TextButton(
                      onPressed: () {
                        d.clearFilters();
                        _searchController.clear();
                        Navigator.pop(ctx);
                      },
                      child: Text(s.resetFilters),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: cat,
                  decoration: const InputDecoration(labelText: 'Category'),
                  items: [
                    const DropdownMenuItem(value: '', child: Text('All categories')),
                    ...d.categories.map(
                      (c) => DropdownMenuItem(
                        value: c.slug,
                        child: Text(s.pick(c.name, c.nameAm)),
                      ),
                    ),
                  ],
                  onChanged: (v) => setSheetState(() => cat = v ?? ''),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: city,
                  decoration: const InputDecoration(labelText: 'City'),
                  items: const [
                    DropdownMenuItem(value: '', child: Text('All cities')),
                    DropdownMenuItem(value: 'Addis Ababa', child: Text('Addis Ababa')),
                    DropdownMenuItem(value: 'London', child: Text('London')),
                    DropdownMenuItem(value: 'New York', child: Text('New York')),
                  ],
                  onChanged: (v) => setSheetState(() => city = v ?? ''),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: tier,
                  decoration: const InputDecoration(labelText: 'Price Tier'),
                  items: const [
                    DropdownMenuItem(value: '', child: Text('Any tier')),
                    DropdownMenuItem(value: 'BUDGET', child: Text('Budget (\$)')),
                    DropdownMenuItem(value: 'MODERATE', child: Text('Moderate (\$\$)')),
                    DropdownMenuItem(value: 'UPSCALE', child: Text('Upscale (\$\$\$)')),
                    DropdownMenuItem(value: 'LUXURY', child: Text('Luxury (\$\$\$\$)')),
                  ],
                  onChanged: (v) => setSheetState(() => tier = v ?? ''),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: rating,
                  decoration: const InputDecoration(labelText: 'Minimum Rating'),
                  items: const [
                    DropdownMenuItem(value: '', child: Text('Any rating')),
                    DropdownMenuItem(value: '4.0', child: Text('4.0+ stars')),
                    DropdownMenuItem(value: '4.5', child: Text('4.5+ stars')),
                    DropdownMenuItem(value: '4.8', child: Text('4.8+ stars')),
                  ],
                  onChanged: (v) => setSheetState(() => rating = v ?? ''),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: sort,
                  decoration: const InputDecoration(labelText: 'Sort By'),
                  items: const [
                    DropdownMenuItem(value: 'recommended', child: Text('Recommended')),
                    DropdownMenuItem(value: 'rating', child: Text('Highest Rated')),
                    DropdownMenuItem(value: 'most_booked', child: Text('Most Booked')),
                    DropdownMenuItem(value: 'price_asc', child: Text('Price: Low to High')),
                    DropdownMenuItem(value: 'price_desc', child: Text('Price: High to Low')),
                  ],
                  onChanged: (v) => setSheetState(() => sort = v ?? 'recommended'),
                ),
                const SizedBox(height: 12),
                OutlinedButton.icon(
                  onPressed: () async {
                    final picked = await showDatePicker(
                      context: ctx,
                      initialDate: DateTime.now(),
                      firstDate: DateTime.now(),
                      lastDate: DateTime.now().add(const Duration(days: 90)),
                    );
                    if (picked != null) {
                      setSheetState(() {
                        dateStr =
                            '${picked.year}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
                      });
                    }
                  },
                  icon: const Icon(LucideIcons.calendarDays, size: 15),
                  label: Text(dateStr.isEmpty ? 'Available on any date' : 'Available on $dateStr'),
                ),
                const SizedBox(height: 20),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: () {
                      d.applyFilters(
                        q: _searchController.text,
                        category: cat,
                        city: city,
                        priceTier: tier,
                        rating: rating,
                        date: dateStr,
                        sortBy: sort,
                      );
                      Navigator.pop(ctx);
                    },
                    child: const Text('Apply Filters'),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<LocaleProvider>().strings;
    final d = context.watch<DiscoveryProvider>();
    final auth = context.watch<AuthProvider>();

    final hasActiveFilters = d.selectedCategory.isNotEmpty ||
        d.selectedCity.isNotEmpty ||
        d.selectedPriceTier.isNotEmpty ||
        d.minRating.isNotEmpty ||
        d.availableOn.isNotEmpty;

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 8),
          child: Row(
            children: [
              Expanded(
                child: Container(
                  height: 46,
                  padding: const EdgeInsets.only(left: 14, right: 6),
                  decoration: BoxDecoration(
                    color: AppColors.elevated,
                    borderRadius: BorderRadius.circular(999),
                    boxShadow: AppShadows.card,
                  ),
                  child: Row(
                    children: [
                      const Icon(LucideIcons.search, size: 17, color: AppColors.inkMuted),
                      const SizedBox(width: 8),
                      Expanded(
                        child: TextField(
                          controller: _searchController,
                          onSubmitted: (val) => d.applyFilters(q: val),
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
                        onTap: () => _openFilterSheet(d, s),
                        borderRadius: BorderRadius.circular(999),
                        child: Container(
                          padding: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: hasActiveFilters ? AppColors.accentSoft : AppColors.surface,
                            shape: BoxShape.circle,
                          ),
                          child: Icon(
                            LucideIcons.slidersHorizontal,
                            size: 15,
                            color: hasActiveFilters ? AppColors.accent : AppColors.inkPrimary,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Container(
                height: 46,
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    _modeTab(
                      active: !_mapMode,
                      icon: LucideIcons.list,
                      onTap: () => setState(() => _mapMode = false),
                    ),
                    _modeTab(
                      active: _mapMode,
                      icon: LucideIcons.map,
                      onTap: () => setState(() => _mapMode = true),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        SizedBox(
          height: 38,
          child: ListView(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            scrollDirection: Axis.horizontal,
            children: [
              for (final city in const ['', 'Addis Ababa', 'London', 'New York'])
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(city.isEmpty ? 'All Cities' : city),
                    selected: d.selectedCity == city,
                    onSelected: (_) => d.applyFilters(city: city),
                  ),
                ),
              if (hasActiveFilters)
                ActionChip(
                  avatar: const Icon(LucideIcons.rotateCcw, size: 13),
                  label: Text(s.resetFilters),
                  onPressed: () {
                    _searchController.clear();
                    d.clearFilters();
                  },
                ),
            ],
          ),
        ),
        const SizedBox(height: 6),
        Expanded(
          child: d.loadingSearch
              ? ListView.separated(
                  padding: const EdgeInsets.fromLTRB(16, 6, 16, 24),
                  itemCount: 3,
                  separatorBuilder: (_, __) => const SizedBox(height: 14),
                  itemBuilder: (_, __) => const SkeletonBox(width: double.infinity, height: 248, radius: 18),
                )
              : d.searchResults.isEmpty
                  ? Padding(
                      padding: const EdgeInsets.all(20),
                      child: Center(
                        child: EmptyView(
                          icon: LucideIcons.compass,
                          title: s.emptyExploreTitle,
                          message: 'Try resetting your city or budget filters.',
                          action: OutlinedButton(
                            onPressed: () {
                              _searchController.clear();
                              d.clearFilters();
                            },
                            child: Text(s.resetFilters),
                          ),
                        ),
                      ),
                    )
                  : _mapMode
                      ? _buildInteractiveMap(d, s)
                      : ListView.separated(
                          padding: const EdgeInsets.fromLTRB(16, 6, 16, 24),
                          itemCount: d.searchResults.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 16),
                          itemBuilder: (context, idx) {
                            final b = d.searchResults[idx];
                            return VenueCard(
                              business: b,
                              isFavorited: d.favoriteIds.contains(b.id),
                              onTap: () => Navigator.of(context).push(
                                MaterialPageRoute(
                                  builder: (_) => BusinessDetailScreen(slugOrId: b.slug),
                                ),
                              ),
                              onToggleFavorite: auth.isAuthenticated
                                  ? () => d.toggleFavorite(b.id)
                                  : null,
                            );
                          },
                        ),
        ),
      ],
    );
  }

  Widget _modeTab({
    required bool active,
    required IconData icon,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        width: 38,
        height: 38,
        decoration: BoxDecoration(
          color: active ? AppColors.elevated : Colors.transparent,
          shape: BoxShape.circle,
          boxShadow: active ? AppShadows.card : null,
        ),
        child: Icon(
          icon,
          size: 16,
          color: active ? AppColors.inkPrimary : AppColors.inkMuted,
        ),
      ),
    );
  }

  Widget _buildInteractiveMap(DiscoveryProvider d, AppStrings s) {
    final first = d.searchResults.first;
    final selected = _selectedMapVenue != null &&
            d.searchResults.any((b) => b.id == _selectedMapVenue!.id)
        ? _selectedMapVenue!
        : first;

    return Stack(
      children: [
        FlutterMap(
          options: MapOptions(
            initialCenter: LatLng(first.latitude, first.longitude),
            initialZoom: 12,
          ),
          children: [
            TileLayer(
              urlTemplate: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
              subdomains: const ['a', 'b', 'c', 'd'],
              userAgentPackageName: 'app.localbook.mobile',
            ),
            MarkerLayer(
              markers: d.searchResults.map((b) {
                final price = b.startingPriceCents != null
                    ? '\$${(b.startingPriceCents! / 100).round()}'
                    : '★ ${b.averageRating.toStringAsFixed(1)}';
                final isSelected = selected.id == b.id;
                return Marker(
                  point: LatLng(b.latitude, b.longitude),
                  width: 72,
                  height: 32,
                  child: GestureDetector(
                    onTap: () => setState(() => _selectedMapVenue = b),
                    child: Container(
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: isSelected ? AppColors.accent : AppColors.inkPrimary,
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(color: Colors.white, width: 2),
                      ),
                      child: Text(
                        price,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
                );
              }).toList(),
            ),
          ],
        ),
        Positioned(
          left: 14,
          right: 14,
          bottom: 14,
          child: Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.elevated,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.borderHairline),
              boxShadow: const [
                BoxShadow(color: Color(0x22181715), blurRadius: 16, offset: Offset(0, 6)),
              ],
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        s.pick(selected.name, selected.nameAm),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '${selected.neighborhood}, ${selected.city} · ★ ${selected.averageRating.toStringAsFixed(1)}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 11.5, color: AppColors.inkMuted),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  tooltip: 'Get Directions',
                  onPressed: () {
                    final uri = Uri.parse(
                      'https://www.openstreetmap.org/directions?to=${selected.latitude},${selected.longitude}',
                    );
                    launchUrl(uri, mode: LaunchMode.externalApplication);
                  },
                  icon: const Icon(LucideIcons.navigation, size: 18, color: AppColors.accent),
                ),
                ElevatedButton(
                  onPressed: () => Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => BusinessDetailScreen(slugOrId: selected.slug),
                    ),
                  ),
                  child: const Text('View'),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
