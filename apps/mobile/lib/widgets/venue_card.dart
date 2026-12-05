import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';
import '../core/i18n/app_strings.dart';
import '../core/theme/app_theme.dart';
import '../models/localbook_models.dart';
import 'editorial_widgets.dart';

class VenueCard extends StatelessWidget {
  final BusinessModel business;
  final bool isCompact;
  final bool showSurface;
  final bool isFavorited;
  final VoidCallback onTap;
  final VoidCallback? onToggleFavorite;

  const VenueCard({
    super.key,
    required this.business,
    required this.onTap,
    this.isCompact = false,
    this.showSurface = true,
    this.isFavorited = false,
    this.onToggleFavorite,
  });

  @override
  Widget build(BuildContext context) {
    final s = context.watch<LocaleProvider>().strings;
    final title = s.pick(business.name, business.nameAm);
    final tagline = s.pick(business.tagline, business.taglineAm);
    final catName = business.category != null
        ? s.pick(business.category!.name, business.category!.nameAm)
        : '';
    final priceCents = business.startingPriceCents;

    if (isCompact) {
      final row = Padding(
        padding: EdgeInsets.all(showSurface ? 12 : 14),
        child: Row(
          children: [
            VenueImage(
              pathOrUrl: business.coverUrl,
              width: 74,
              height: 74,
              borderRadius: BorderRadius.circular(12),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${catName.toUpperCase()} · ${business.neighborhood}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.7,
                      color: AppColors.inkMuted,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                      letterSpacing: -0.2,
                      color: AppColors.inkPrimary,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Row(
                    children: [
                      RatingInline(
                        rating: business.averageRating,
                        reviewCount: business.reviewCount,
                      ),
                      const Spacer(),
                      if (priceCents != null)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: AppColors.surface,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            '${s.fromLabel} \$${(priceCents / 100).round()}',
                            style: const TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: AppColors.inkPrimary,
                            ),
                          ),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      );

      return InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: showSurface
            ? Container(
                decoration: BoxDecoration(
                  color: AppColors.elevated,
                  borderRadius: BorderRadius.circular(16),
                  boxShadow: AppShadows.card,
                ),
                child: row,
              )
            : row,
      );
    }

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(18),
      child: Container(
        decoration: BoxDecoration(
          color: AppColors.elevated,
          borderRadius: BorderRadius.circular(18),
          boxShadow: AppShadows.card,
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Stack(
              children: [
                VenueImage(
                  pathOrUrl: business.coverUrl,
                  width: double.infinity,
                  height: 186,
                ),
                Positioned.fill(
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [
                          Colors.transparent,
                          Colors.black.withValues(alpha: 0.25),
                        ],
                        stops: const [0.55, 1.0],
                      ),
                    ),
                  ),
                ),
                Positioned(
                  top: 12,
                  left: 12,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
                    decoration: BoxDecoration(
                      color: AppColors.elevated.withValues(alpha: 0.94),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: RatingInline(rating: business.averageRating),
                  ),
                ),
                if (onToggleFavorite != null)
                  Positioned(
                    top: 10,
                    right: 10,
                    child: Material(
                      color: AppColors.elevated.withValues(alpha: 0.94),
                      shape: const CircleBorder(),
                      child: InkWell(
                        customBorder: const CircleBorder(),
                        onTap: onToggleFavorite,
                        child: Padding(
                          padding: const EdgeInsets.all(8),
                          child: Icon(
                            LucideIcons.heart,
                            size: 16,
                            color: isFavorited ? AppColors.accent : AppColors.inkPrimary,
                          ),
                        ),
                      ),
                    ),
                  ),
                if (priceCents != null)
                  Positioned(
                    bottom: 10,
                    right: 12,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: AppColors.inkPrimary.withValues(alpha: 0.86),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        '${s.fromLabel} \$${(priceCents / 100).round()}',
                        style: const TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color: Colors.white,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(15, 13, 15, 15),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          catName.toUpperCase(),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 0.9,
                            color: AppColors.accent,
                          ),
                        ),
                      ),
                      Text(
                        '${business.reviewCount} reviews',
                        style: const TextStyle(fontSize: 11, color: AppColors.inkMuted),
                      ),
                    ],
                  ),
                  const SizedBox(height: 5),
                  Text(
                    title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w700,
                      letterSpacing: -0.25,
                      color: AppColors.inkPrimary,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    tagline,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 12.5,
                      color: AppColors.inkSecondary,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      const Icon(LucideIcons.mapPin, size: 12.5, color: AppColors.inkMuted),
                      const SizedBox(width: 4),
                      Expanded(
                        child: Text(
                          '${business.neighborhood}, ${business.city}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 12, color: AppColors.inkMuted),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
