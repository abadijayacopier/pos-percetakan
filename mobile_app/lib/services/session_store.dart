import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/models.dart';

class SessionStore {
  static const String _keyToken = 'jwt_token';
  static const String _keyBaseUrl = 'api_base_url';
  static const String _keyShop = 'shop_info';
  static const String _keyUser = 'user_info';
  static const String _keyDemoMode = 'demo_mode';
  static const String _keyAdminToken = 'super_admin_jwt_token';
  static const String _keyAdminInfo = 'super_admin_info';

  static const String defaultBaseUrl = 'https://abadijaya-flax.vercel.app';

  final FlutterSecureStorage _secureStorage = const FlutterSecureStorage();

  Future<String> getBaseUrl() async {
    final prefs = await SharedPreferences.getInstance();
    final saved = prefs.getString(_keyBaseUrl);
    if (saved == null || saved.trim().isEmpty) return defaultBaseUrl;
    return saved.trim().replaceAll(RegExp(r'/+$'), '');
  }

  Future<void> setBaseUrl(String url) async {
    final prefs = await SharedPreferences.getInstance();
    final cleaned = url.trim().replaceAll(RegExp(r'/+$'), '');
    await prefs.setString(_keyBaseUrl, cleaned);
  }

  Future<String?> getToken() => _secureStorage.read(key: _keyToken);

  Future<void> saveSession({
    required String token,
    required ShopInfo shop,
    required UserInfo user,
    bool demoMode = false,
  }) async {
    await _secureStorage.write(key: _keyToken, value: token);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_keyShop, jsonEncode(shop.toJson()));
    await prefs.setString(_keyUser, jsonEncode(user.toJson()));
    await prefs.setBool(_keyDemoMode, demoMode);
  }

  Future<bool> isDemoMode() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getBool(_keyDemoMode) ?? false;
  }

  Future<ShopInfo?> getShop() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_keyShop);
    if (raw == null) return null;
    try {
      return ShopInfo.fromJson(Map<String, dynamic>.from(jsonDecode(raw) as Map));
    } catch (_) {
      return null;
    }
  }

  Future<UserInfo?> getUser() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_keyUser);
    if (raw == null) return null;
    try {
      return UserInfo.fromJson(Map<String, dynamic>.from(jsonDecode(raw) as Map));
    } catch (_) {
      return null;
    }
  }

  Future<void> clearSession() async {
    await _secureStorage.delete(key: _keyToken);
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_keyShop);
    await prefs.remove(_keyUser);
    await prefs.remove(_keyDemoMode);
  }

  Future<String?> getSuperAdminToken() => _secureStorage.read(key: _keyAdminToken);

  Future<void> saveSuperAdminSession({
    required String token,
    required Map<String, dynamic> admin,
  }) async {
    await _secureStorage.write(key: _keyAdminToken, value: token);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_keyAdminInfo, jsonEncode(admin));
  }

  Future<Map<String, dynamic>?> getSuperAdminInfo() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_keyAdminInfo);
    if (raw == null) return null;
    try {
      return Map<String, dynamic>.from(jsonDecode(raw) as Map);
    } catch (_) {
      return null;
    }
  }

  Future<void> clearSuperAdminSession() async {
    await _secureStorage.delete(key: _keyAdminToken);
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_keyAdminInfo);
  }
}
