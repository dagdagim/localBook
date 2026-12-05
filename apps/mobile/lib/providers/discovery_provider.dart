import 'package:flutter/foundation.dart';
import '../core/network/api_client.dart';
import '../models/localbook_models.dart';

class DiscoveryProvider extends ChangeNotifier {
  final ApiClient api;

  List<BusinessModel> featured = [];
  List<BusinessModel> recommended = [];
  List<CategoryModel> categories = [];
  List<DestinationModel> destinations = [];
  List<BusinessModel> recentlyViewed = [];

  List<BusinessModel> searchResults = [];
  Set<String> favoriteIds = {};

  bool loadingHighlights = true;
  bool loadingSearch = false;
  String? highlightsError;

  // Explore filter state
  String query = '';
  String selectedCategory = '';
  String selectedCity = '';
  String selectedPriceTier = '';
  String minRating = '';
  String availableOn = '';
  String sort = 'recommended';

  DiscoveryProvider(this.api);

  Future<void> loadHighlights() async {
    loadingHighlights = true;
    highlightsError = null;
    notifyListeners();

    try {
      final data = await api.request('/businesses/highlights') as Map<String, dynamic>;
      featured = (data['featured'] as List<dynamic>? ?? [])
          .map((e) => BusinessModel.fromJson(e as Map<String, dynamic>))
          .toList();
      recommended = (data['recommended'] as List<dynamic>? ?? [])
          .map((e) => BusinessModel.fromJson(e as Map<String, dynamic>))
          .toList();
      categories = (data['categories'] as List<dynamic>? ?? [])
          .map((e) => CategoryModel.fromJson(e as Map<String, dynamic>))
          .toList();
      destinations = (data['trendingDestinations'] as List<dynamic>? ?? [])
          .map((e) => DestinationModel.fromJson(e as Map<String, dynamic>))
          .toList();
    } catch (err) {
      highlightsError = err.toString();
    } finally {
      loadingHighlights = false;
      notifyListeners();
    }
  }

  Future<void> loadSearch() async {
    loadingSearch = true;
    notifyListeners();

    try {
      final params = <String, String>{};
      if (query.trim().isNotEmpty) params['q'] = query.trim();
      if (selectedCategory.isNotEmpty) params['category'] = selectedCategory;
      if (selectedCity.isNotEmpty) params['city'] = selectedCity;
      if (selectedPriceTier.isNotEmpty) params['priceTier'] = selectedPriceTier;
      if (minRating.isNotEmpty) params['minRating'] = minRating;
      if (availableOn.isNotEmpty) params['availableOn'] = availableOn;
      if (sort.isNotEmpty) params['sort'] = sort;
      params['limit'] = '24';

      final qs = Uri(queryParameters: params).query;
      final list = await api.request('/businesses?$qs') as List<dynamic>;
      searchResults =
          list.map((e) => BusinessModel.fromJson(e as Map<String, dynamic>)).toList();
    } catch (_) {
      searchResults = [];
    } finally {
      loadingSearch = false;
      notifyListeners();
    }
  }

  void applyFilters({
    String? q,
    String? category,
    String? city,
    String? priceTier,
    String? rating,
    String? date,
    String? sortBy,
  }) {
    if (q != null) query = q;
    if (category != null) selectedCategory = category;
    if (city != null) selectedCity = city;
    if (priceTier != null) selectedPriceTier = priceTier;
    if (rating != null) minRating = rating;
    if (date != null) availableOn = date;
    if (sortBy != null) sort = sortBy;
    loadSearch();
  }

  void clearFilters() {
    query = '';
    selectedCategory = '';
    selectedCity = '';
    selectedPriceTier = '';
    minRating = '';
    availableOn = '';
    sort = 'recommended';
    loadSearch();
  }

  Future<void> loadFavoritesAndRecent(bool isAuthenticated) async {
    if (!isAuthenticated) {
      favoriteIds = {};
      notifyListeners();
      return;
    }
    try {
      final favs = await api.request('/users/favorites') as List<dynamic>;
      favoriteIds = favs
          .map((e) => (e as Map<String, dynamic>)['id'] as String)
          .toSet();
      final recent = await api.request('/users/recently-viewed') as List<dynamic>;
      recentlyViewed =
          recent.map((e) => BusinessModel.fromJson(e as Map<String, dynamic>)).toList();
    } catch (_) {
      // Ignore optional account feeds
    }
    notifyListeners();
  }

  Future<bool> toggleFavorite(String businessId) async {
    final res = await api.request(
      '/users/favorites/$businessId',
      method: 'POST',
    ) as Map<String, dynamic>;
    final favorited = res['favorited'] as bool? ?? false;
    if (favorited) {
      favoriteIds.add(businessId);
    } else {
      favoriteIds.remove(businessId);
    }
    notifyListeners();
    return favorited;
  }

  void trackLocalRecent(BusinessModel business) {
    recentlyViewed.removeWhere((b) => b.id == business.id);
    recentlyViewed.insert(0, business);
    if (recentlyViewed.length > 6) {
      recentlyViewed = recentlyViewed.take(6).toList();
    }
    notifyListeners();
  }
}
