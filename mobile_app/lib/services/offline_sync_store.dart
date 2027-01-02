import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';

class OfflineAction {
  final String id;
  final String type; // 'create_transaction' | 'update_spk_status'
  final Map<String, dynamic> payload;
  final String createdAt;

  const OfflineAction({
    required this.id,
    required this.type,
    required this.payload,
    required this.createdAt,
  });

  factory OfflineAction.fromJson(Map<String, dynamic> json) => OfflineAction(
        id: json['id']?.toString() ?? '',
        type: json['type']?.toString() ?? '',
        payload: Map<String, dynamic>.from(json['payload'] as Map? ?? {}),
        createdAt: json['createdAt']?.toString() ?? '',
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'type': type,
        'payload': payload,
        'createdAt': createdAt,
      };
}

/// Local offline cache and pending action queue for seamless online/offline SaaS sync.
class OfflineSyncStore {
  static const String _keyProductsCache = 'cache_products_v1';
  static const String _keySpkCache = 'cache_spk_v1';
  static const String _keyDashboardCache = 'cache_dashboard_v1';
  static const String _keyQueue = 'offline_sync_queue_v1';

  Future<void> saveJson(String key, dynamic data) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(key, jsonEncode(data));
  }

  Future<dynamic> loadJson(String key) async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(key);
    if (raw == null || raw.isEmpty) return null;
    try {
      return jsonDecode(raw);
    } catch (_) {
      return null;
    }
  }

  Future<void> cacheProducts(List<Map<String, dynamic>> list) =>
      saveJson(_keyProductsCache, list);

  Future<List<Map<String, dynamic>>> getCachedProducts() async {
    final raw = await loadJson(_keyProductsCache);
    if (raw is! List) return [];
    return raw.map((e) => Map<String, dynamic>.from(e as Map)).toList();
  }

  Future<void> cacheSpk(List<Map<String, dynamic>> list) =>
      saveJson(_keySpkCache, list);

  Future<List<Map<String, dynamic>>> getCachedSpk() async {
    final raw = await loadJson(_keySpkCache);
    if (raw is! List) return [];
    return raw.map((e) => Map<String, dynamic>.from(e as Map)).toList();
  }

  Future<void> cacheDashboard(Map<String, dynamic> data) =>
      saveJson(_keyDashboardCache, data);

  Future<Map<String, dynamic>?> getCachedDashboard() async {
    final raw = await loadJson(_keyDashboardCache);
    if (raw is! Map) return null;
    return Map<String, dynamic>.from(raw);
  }

  Future<List<OfflineAction>> getQueue() async {
    final raw = await loadJson(_keyQueue);
    if (raw is! List) return [];
    return raw
        .map((e) => OfflineAction.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
  }

  Future<int> getPendingCount() async => (await getQueue()).length;

  Future<void> enqueue(OfflineAction action) async {
    final queue = await getQueue();
    queue.add(action);
    await saveJson(_keyQueue, queue.map((e) => e.toJson()).toList());
  }

  Future<void> replaceQueue(List<OfflineAction> remaining) =>
      saveJson(_keyQueue, remaining.map((e) => e.toJson()).toList());
}
