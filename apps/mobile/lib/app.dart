import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'core/i18n/app_strings.dart';
import 'core/network/api_client.dart';
import 'core/theme/app_theme.dart';
import 'providers/auth_provider.dart';
import 'providers/discovery_provider.dart';
import 'screens/main_shell.dart';

class LocalBookMobileApp extends StatelessWidget {
  final ApiClient apiClient;
  final LocaleProvider localeProvider;
  final AuthProvider authProvider;
  final DiscoveryProvider discoveryProvider;

  const LocalBookMobileApp({
    super.key,
    required this.apiClient,
    required this.localeProvider,
    required this.authProvider,
    required this.discoveryProvider,
  });

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        Provider<ApiClient>.value(value: apiClient),
        ChangeNotifierProvider<LocaleProvider>.value(value: localeProvider),
        ChangeNotifierProvider<AuthProvider>.value(value: authProvider),
        ChangeNotifierProvider<DiscoveryProvider>.value(value: discoveryProvider),
      ],
      child: Consumer<LocaleProvider>(
        builder: (context, locale, _) => MaterialApp(
          title: 'LocalBook',
          debugShowCheckedModeBanner: false,
          theme: AppTheme.build(locale.language),
          builder: (context, child) {
            if (child == null) return const SizedBox.shrink();
            return LayoutBuilder(
              builder: (context, constraints) {
                // Present a tactile, authentic 430px phone viewport on desktop/web monitors
                if (constraints.maxWidth > 540) {
                  final mq = MediaQuery.of(context);
                  final appHeight = (constraints.maxHeight - 32).clamp(580.0, 920.0);
                  return ColoredBox(
                    color: AppColors.backdrop,
                    child: Center(
                      child: Container(
                        width: 430,
                        height: appHeight,
                        decoration: BoxDecoration(
                          color: AppColors.canvas,
                          borderRadius: BorderRadius.circular(32),
                          border: Border.all(
                            color: AppColors.inkPrimary.withValues(alpha: 0.08),
                            width: 1.5,
                          ),
                          boxShadow: const [
                            BoxShadow(
                              color: Color(0x22171614),
                              blurRadius: 48,
                              offset: Offset(0, 18),
                            ),
                          ],
                        ),
                        clipBehavior: Clip.antiAlias,
                        child: MediaQuery(
                          data: mq.copyWith(size: Size(430, appHeight)),
                          child: child,
                        ),
                      ),
                    ),
                  );
                }
                return child;
              },
            );
          },
          home: const MainShell(),
        ),
      ),
    );
  }
}
