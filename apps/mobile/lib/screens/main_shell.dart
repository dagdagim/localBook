import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';
import '../core/i18n/app_strings.dart';
import '../core/theme/app_theme.dart';
import '../providers/auth_provider.dart';
import 'ask_ai_screen.dart';
import 'customer/account_screens.dart';
import 'customer/bookings_screen.dart';
import 'explore_screen.dart';
import 'home_screen.dart';

class MainShell extends StatefulWidget {
  const MainShell({super.key});

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final locale = context.watch<LocaleProvider>();
    final auth = context.watch<AuthProvider>();
    final s = locale.strings;

    final screens = [
      HomeScreen(
        onOpenExplore: () => setState(() => _index = 1),
        onOpenAskAi: () => setState(() => _index = 2),
      ),
      const ExploreScreen(),
      const AskAiScreen(),
      const BookingsScreen(),
      const ProfileScreen(),
    ];

    final navItems = [
      (icon: LucideIcons.compass, label: s.navDiscover),
      (icon: LucideIcons.search, label: s.navExplore),
      (icon: LucideIcons.sparkles, label: s.navAskAi),
      (icon: LucideIcons.calendarDays, label: s.navBookings),
      (icon: LucideIcons.user, label: s.navAccount),
    ];

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            // Clean native top navigation bar without boxy chrome
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 10, 14, 8),
              child: Row(
                children: [
                  Container(
                    width: 30,
                    height: 30,
                    decoration: BoxDecoration(
                      color: AppColors.inkPrimary,
                      borderRadius: BorderRadius.circular(9),
                    ),
                    child: const Icon(LucideIcons.compass, color: AppColors.canvas, size: 16),
                  ),
                  const SizedBox(width: 9),
                  Text('LocalBook', style: AppTheme.editorialDisplay(size: 21)),
                  const Spacer(),
                  InkWell(
                    onTap: () async {
                      await locale.toggle();
                      if (auth.isAuthenticated) {
                        await auth.updateProfile(preferredLanguage: locale.language);
                      }
                    },
                    borderRadius: BorderRadius.circular(999),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
                      decoration: BoxDecoration(
                        color: AppColors.elevated,
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(color: AppColors.borderHairline),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(LucideIcons.globe, size: 13, color: AppColors.inkMuted),
                          const SizedBox(width: 5),
                          Text(
                            locale.language == 'en' ? 'EN · አማ' : 'አማ · EN',
                            style: const TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w600,
                              color: AppColors.inkPrimary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  if (auth.isAuthenticated) ...[
                    const SizedBox(width: 8),
                    InkWell(
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute(builder: (_) => const NotificationsScreen()),
                      ),
                      borderRadius: BorderRadius.circular(999),
                      child: Container(
                        width: 34,
                        height: 34,
                        decoration: BoxDecoration(
                          color: AppColors.elevated,
                          shape: BoxShape.circle,
                          border: Border.all(color: AppColors.borderHairline),
                        ),
                        child: const Icon(LucideIcons.bell, size: 16, color: AppColors.inkPrimary),
                      ),
                    ),
                  ],
                ],
              ),
            ),
            Expanded(
              child: IndexedStack(index: _index, children: screens),
            ),
          ],
        ),
      ),
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(
          color: AppColors.elevated,
          border: Border(top: BorderSide(color: AppColors.borderHairline, width: 0.7)),
        ),
        child: SafeArea(
          top: false,
          child: SizedBox(
            height: 60,
            child: Row(
              children: List.generate(navItems.length, (i) {
                final item = navItems[i];
                final active = _index == i;
                return Expanded(
                  child: InkWell(
                    onTap: () => setState(() => _index = i),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        AnimatedContainer(
                          duration: const Duration(milliseconds: 180),
                          width: active ? 20 : 0,
                          height: 2.5,
                          margin: const EdgeInsets.only(bottom: 5),
                          decoration: BoxDecoration(
                            color: AppColors.accent,
                            borderRadius: BorderRadius.circular(999),
                          ),
                        ),
                        Icon(
                          item.icon,
                          size: 20,
                          color: active ? AppColors.accent : AppColors.inkMuted,
                        ),
                        const SizedBox(height: 3),
                        Text(
                          item.label,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 10.5,
                            fontWeight: active ? FontWeight.w700 : FontWeight.w500,
                            color: active ? AppColors.inkPrimary : AppColors.inkMuted,
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              }),
            ),
          ),
        ),
      ),
    );
  }
}
