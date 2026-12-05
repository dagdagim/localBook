import 'package:flutter/foundation.dart';

class AppConfig {
  static const String _envApiOrigin = String.fromEnvironment('API_URL');

  static String get baseOrigin {
    if (_envApiOrigin.isNotEmpty) {
      return _envApiOrigin.replaceAll(RegExp(r'/$'), '');
    }
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:4000';
    }
    return 'http://127.0.0.1:4000';
  }

  static String get apiBaseUrl => '$baseOrigin/api/v1';

  static String resolveMediaUrl(String path) {
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path;
    }
    if (path.startsWith('/')) {
      return '$baseOrigin$path';
    }
    return '$baseOrigin/$path';
  }
}
