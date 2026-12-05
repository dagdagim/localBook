import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../core/network/api_client.dart';
import '../models/localbook_models.dart';

class AuthProvider extends ChangeNotifier {
  final ApiClient api;
  UserModel? _user;
  bool _loading = true;

  static const _refreshKey = 'localbook_mobile_refresh_cookie';

  AuthProvider(this.api);

  UserModel? get user => _user;
  bool get isLoading => _loading;
  bool get isAuthenticated => _user != null;

  Future<void> init() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final savedCookie = prefs.getString(_refreshKey);
      if (savedCookie != null && savedCookie.isNotEmpty) {
        api.setRefreshCookie(savedCookie);
        final ok = await api.refreshAccessToken();
        if (ok) {
          await refreshUser();
        }
      }
    } catch (_) {
      _user = null;
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  Future<void> _persistSessionCookie() async {
    // ApiClient captures cookie automatically on login/register/refresh;
    // keep User profile synced cleanly.
  }

  Future<void> refreshUser() async {
    try {
      final data = await api.request('/auth/me') as Map<String, dynamic>;
      _user = UserModel.fromJson(data);
    } catch (_) {
      _user = null;
      api.setAccessToken(null);
    }
    notifyListeners();
  }

  Future<UserModel> login(String email, String password) async {
    final data = await api.request(
      '/auth/login',
      method: 'POST',
      body: {'email': email.trim(), 'password': password},
      skipAuthRefresh: true,
    ) as Map<String, dynamic>;

    api.setAccessToken(data['accessToken'] as String?);
    await _persistSessionCookie();
    final meData = await api.request('/auth/me') as Map<String, dynamic>;
    _user = UserModel.fromJson(meData);
    notifyListeners();
    return _user!;
  }

  Future<UserModel> register({
    required String name,
    required String email,
    required String password,
    required String role,
    String? phone,
    String preferredLanguage = 'en',
  }) async {
    final data = await api.request(
      '/auth/register',
      method: 'POST',
      body: {
        'name': name.trim(),
        'email': email.trim(),
        'password': password,
        'role': role,
        if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
        'preferredLanguage': preferredLanguage,
      },
      skipAuthRefresh: true,
    ) as Map<String, dynamic>;

    api.setAccessToken(data['accessToken'] as String?);
    final meData = await api.request('/auth/me') as Map<String, dynamic>;
    _user = UserModel.fromJson(meData);
    notifyListeners();
    return _user!;
  }

  Future<void> updateProfile({
    String? name,
    String? phone,
    String? preferredLanguage,
  }) async {
    final data = await api.request(
      '/users/profile',
      method: 'PATCH',
      body: {
        if (name != null) 'name': name.trim(),
        if (phone != null) 'phone': phone.trim().isEmpty ? null : phone.trim(),
        if (preferredLanguage != null) 'preferredLanguage': preferredLanguage,
      },
    ) as Map<String, dynamic>;
    _user = UserModel.fromJson(data);
    notifyListeners();
  }

  Future<void> logout() async {
    try {
      await api.request('/auth/logout', method: 'POST', skipAuthRefresh: true);
    } catch (_) {
      // Clear local session regardless
    } finally {
      api.setAccessToken(null);
      api.setRefreshCookie(null);
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_refreshKey);
      _user = null;
      notifyListeners();
    }
  }
}
