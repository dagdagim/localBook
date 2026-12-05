import 'dart:async';
import 'dart:convert';
import 'package:http/http.dart' as http;
import '../config/app_config.dart';

class ApiException implements Exception {
  final int statusCode;
  final String code;
  final String message;

  const ApiException(this.statusCode, this.code, this.message);

  @override
  String toString() => message;
}

class ApiClient {
  final http.Client _http;
  String? _accessToken;
  String? _refreshCookie;
  Completer<bool>? _refreshCompleter;

  ApiClient({http.Client? httpClient}) : _http = httpClient ?? http.Client();

  String? get accessToken => _accessToken;

  void setAccessToken(String? token) {
    _accessToken = token;
  }

  void setRefreshCookie(String? cookie) {
    _refreshCookie = cookie;
  }

  void _captureRefreshCookie(http.Response response) {
    final setCookie = response.headers['set-cookie'];
    if (setCookie != null && setCookie.contains('lb_refresh_token=')) {
      final match = RegExp(r'lb_refresh_token=([^;]+)').firstMatch(setCookie);
      if (match != null) {
        _refreshCookie = match.group(1);
      }
    }
  }

  Future<bool> refreshAccessToken() async {
    if (_refreshCompleter != null) {
      return _refreshCompleter!.future;
    }
    _refreshCompleter = Completer<bool>();
    try {
      final headers = <String, String>{'Content-Type': 'application/json'};
      if (_refreshCookie != null && _refreshCookie!.isNotEmpty) {
        headers['Cookie'] = 'lb_refresh_token=$_refreshCookie';
      }
      final res = await _http.post(
        Uri.parse('${AppConfig.apiBaseUrl}/auth/refresh'),
        headers: headers,
      );
      _captureRefreshCookie(res);
      if (res.statusCode >= 200 && res.statusCode < 300) {
        final decoded = jsonDecode(res.body) as Map<String, dynamic>;
        final data = decoded['data'] as Map<String, dynamic>?;
        final token = data?['accessToken'] as String?;
        if (token != null) {
          _accessToken = token;
          _refreshCompleter!.complete(true);
          return true;
        }
      }
      _accessToken = null;
      _refreshCompleter!.complete(false);
      return false;
    } catch (_) {
      _accessToken = null;
      _refreshCompleter!.complete(false);
      return false;
    } finally {
      _refreshCompleter = null;
    }
  }

  Future<dynamic> request(
    String path, {
    String method = 'GET',
    Object? body,
    bool skipAuthRefresh = false,
  }) async {
    Future<http.Response> send() {
      final uri = Uri.parse('${AppConfig.apiBaseUrl}$path');
      final headers = <String, String>{'Content-Type': 'application/json'};
      if (_accessToken != null) {
        headers['Authorization'] = 'Bearer $_accessToken';
      }
      if (_refreshCookie != null && _refreshCookie!.isNotEmpty) {
        headers['Cookie'] = 'lb_refresh_token=$_refreshCookie';
      }
      final encoded = body != null ? jsonEncode(body) : null;
      switch (method.toUpperCase()) {
        case 'POST':
          return _http.post(uri, headers: headers, body: encoded);
        case 'PATCH':
          return _http.patch(uri, headers: headers, body: encoded);
        case 'PUT':
          return _http.put(uri, headers: headers, body: encoded);
        case 'DELETE':
          return _http.delete(uri, headers: headers, body: encoded);
        default:
          return _http.get(uri, headers: headers);
      }
    }

    var response = await send();
    _captureRefreshCookie(response);

    if (response.statusCode == 401 && !skipAuthRefresh) {
      final refreshed = await refreshAccessToken();
      if (refreshed) {
        response = await send();
        _captureRefreshCookie(response);
      }
    }

    final decoded = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode >= 400 || decoded['success'] != true) {
      final err = decoded['error'] as Map<String, dynamic>? ?? {};
      throw ApiException(
        response.statusCode,
        err['code'] as String? ?? 'REQUEST_FAILED',
        err['message'] as String? ?? 'Request failed (${response.statusCode})',
      );
    }

    return decoded['data'];
  }
}
