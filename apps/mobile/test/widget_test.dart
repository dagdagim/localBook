import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:mobile/app.dart';
import 'package:mobile/core/i18n/app_strings.dart';
import 'package:mobile/core/network/api_client.dart';
import 'package:mobile/providers/auth_provider.dart';
import 'package:mobile/providers/discovery_provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
  });

  MockClient buildMockHttp() {
    return MockClient((request) async {
      if (request.url.path.endsWith('/businesses/highlights')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'featured': [
                {
                  'id': 'biz-1',
                  'slug': 'saffron-stone-bistro',
                  'name': 'Saffron & Stone Bistro',
                  'nameAm': 'ሳፍሮን እና ስቶን ቢስትሮ',
                  'tagline': 'Candlelit highland seasonal kitchen in Bole',
                  'taglineAm': 'በቦሌ ልዩ የሻማ እራት ቤት',
                  'city': 'Addis Ababa',
                  'neighborhood': 'Bole',
                  'priceTier': 'MODERATE',
                  'currency': 'USD',
                  'averageRating': 4.9,
                  'reviewCount': 12,
                  'latitude': 8.9974,
                  'longitude': 38.7868,
                  'category': {
                    'id': 'cat-1',
                    'name': 'Dining & Culinary',
                    'nameAm': 'ምግብ እና መጠጥ',
                    'slug': 'dining',
                    'icon': 'Utensils',
                  },
                  'photos': [
                    {'url': '/images/venues/dining-romantic.jpg', 'isCover': true},
                  ],
                  'services': [
                    {
                      'id': 'svc-1',
                      'name': 'Romantic Candlelit Dinner',
                      'durationMinutes': 90,
                      'priceCents': 7800,
                      'currency': 'USD',
                      'capacity': 4,
                    },
                  ],
                },
              ],
              'recommended': [],
              'categories': [
                {
                  'id': 'cat-1',
                  'name': 'Dining & Culinary',
                  'nameAm': 'ምግብ እና መጠጥ',
                  'slug': 'dining',
                  'icon': 'Utensils',
                  '_count': {'businesses': 4},
                },
              ],
              'trendingDestinations': [
                {
                  'city': 'Addis Ababa',
                  'country': 'Ethiopia',
                  'neighborhoods': ['Bole', 'Kazanchis'],
                  'count': 5,
                  'imageUrl': '/images/venues/creative-loft.jpg',
                },
              ],
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      }

      if (request.url.path.endsWith('/businesses')) {
        return http.Response(
          jsonEncode({'success': true, 'data': []}),
          200,
          headers: {'content-type': 'application/json'},
        );
      }

      return http.Response(
        jsonEncode({'success': false, 'error': {'code': 'NOT_FOUND', 'message': 'Not found'}}),
        404,
      );
    });
  }

  testWidgets('renders editorial discovery home, switches EN/Amharic, and navigates tabs', (
    WidgetTester tester,
  ) async {
    final apiClient = ApiClient(httpClient: buildMockHttp());
    final localeProvider = LocaleProvider();
    final authProvider = AuthProvider(apiClient);
    final discoveryProvider = DiscoveryProvider(apiClient);

    await discoveryProvider.loadHighlights();

    await tester.pumpWidget(
      LocalBookMobileApp(
        apiClient: apiClient,
        localeProvider: localeProvider,
        authProvider: authProvider,
        discoveryProvider: discoveryProvider,
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Discover remarkable places worth showing up for.'), findsOneWidget);
    expect(find.text('Dining & Culinary'), findsOneWidget);

    await tester.scrollUntilVisible(
      find.text('Saffron & Stone Bistro'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Saffron & Stone Bistro'), findsOneWidget);

    // Toggle EN -> Amharic
    await tester.tap(find.text('EN · አማ'));
    await tester.pumpAndSettle();

    expect(find.text('ሳፍሮን እና ስቶን ቢስትሮ'), findsOneWidget);
    await tester.drag(find.byType(Scrollable).first, const Offset(0, 400));
    await tester.pumpAndSettle();
    expect(find.text('ለመገኘት የሚያጓጉ ልዩ ስፍራዎችን ያግኙ።'), findsOneWidget);

    // Navigate to Ask AI tab
    await tester.tap(find.text('AI ይጠይቁ'));
    await tester.pumpAndSettle();
    expect(find.text('LocalBook AI ይጠይቁ'), findsOneWidget);

    // Toggle back to English
    await tester.tap(find.text('አማ · EN'));
    await tester.pumpAndSettle();
    expect(find.text('Ask LocalBook'), findsOneWidget);
  });
}
