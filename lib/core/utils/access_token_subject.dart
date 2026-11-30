import 'dart:convert';

/// Queue partition hint only. Authentication and authorization stay on the API.
String? accessTokenSubject(String? token) {
  try {
    final parts = token?.split('.');
    if (parts == null || parts.length != 3) return null;
    final payload = jsonDecode(
      utf8.decode(base64Url.decode(base64Url.normalize(parts[1]))),
    );
    final sub = payload is Map ? payload['sub'] : null;
    return sub is String && RegExp(r'^[0-9a-fA-F-]{36}$').hasMatch(sub)
        ? sub
        : null;
  } catch (_) {
    return null;
  }
}
