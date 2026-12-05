import 'package:flutter/material.dart';
import 'app.dart';
import 'core/i18n/app_strings.dart';
import 'core/network/api_client.dart';
import 'providers/auth_provider.dart';
import 'providers/discovery_provider.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  final apiClient = ApiClient();
  final localeProvider = LocaleProvider();
  final authProvider = AuthProvider(apiClient);
  final discoveryProvider = DiscoveryProvider(apiClient);

  await localeProvider.init();
  await authProvider.init();
  if (authProvider.user != null) {
    await localeProvider.setLanguage(authProvider.user!.preferredLanguage);
  }

  discoveryProvider.loadHighlights();
  if (authProvider.isAuthenticated) {
    discoveryProvider.loadFavoritesAndRecent(true);
  }

  runApp(
    LocalBookMobileApp(
      apiClient: apiClient,
      localeProvider: localeProvider,
      authProvider: authProvider,
      discoveryProvider: discoveryProvider,
    ),
  );
}
