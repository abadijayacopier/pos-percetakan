import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import '../models/models.dart';
import 'demo_data.dart';
import 'offline_sync_store.dart';
import 'session_store.dart';

class ApiException implements Exception {
  final String message;
  final int? statusCode;
  ApiException(this.message, [this.statusCode]);

  @override
  String toString() => message;
}

class ApiService {
  final SessionStore store;
  final OfflineSyncStore offlineStore = OfflineSyncStore();

  final List<ProductItem> _demoProducts = List.of(DemoData.products);
  final List<CustomerItem> _demoCustomers = List.of(DemoData.customers);
  final List<SpkOrder> _demoSpk = List.of(DemoData.spkOrders);
  final List<Map<String, dynamic>> _demoTransactions = List.of(DemoData.transactions);
  final List<Map<String, dynamic>> _demoUsers = [
    {'id': 'u1', 'username': 'owner', 'name': 'Owner Demo', 'role': 'owner', 'isActive': true},
    {'id': 'u2', 'username': 'kasir1', 'name': 'Kasir Demo', 'role': 'kasir', 'isActive': true},
    {'id': 'u3', 'username': 'desain1', 'name': 'Desainer Demo', 'role': 'desainer', 'isActive': true},
  ];

  bool isOfflineFallback = false;

  ApiService(this.store);

  Future<Map<String, String>> _headers() async {
    final token = await store.getToken();
    return {
      'Content-Type': 'application/json',
      if (token != null && token.isNotEmpty) 'Authorization': 'Bearer $token',
    };
  }

  Future<Map<String, String>> _adminHeaders() async {
    final token = await store.getSuperAdminToken();
    return {
      'Content-Type': 'application/json',
      if (token != null && token.isNotEmpty) 'Authorization': 'Bearer $token',
    };
  }

  Future<Uri> _uri(String path, [Map<String, String>? query]) async {
    final base = await store.getBaseUrl();
    return Uri.parse('$base$path').replace(queryParameters: query);
  }

  dynamic _decode(http.Response res) {
    Map<String, dynamic>? map;
    try {
      final decoded = jsonDecode(res.body);
      if (res.statusCode >= 200 && res.statusCode < 300) {
        isOfflineFallback = false;
        return decoded;
      }
      if (decoded is Map<String, dynamic>) {
        map = decoded;
      }
    } catch (_) {
      if (res.statusCode >= 200 && res.statusCode < 300) return {};
    }
    throw ApiException(
      map?['message']?.toString() ?? 'Permintaan gagal (${res.statusCode})',
      res.statusCode,
    );
  }

  bool _isNetworkError(Object e) => e is SocketException || e is http.ClientException;

  Future<Map<String, dynamic>> checkHealth() async {
    final uri = await _uri('/api/health');
    final res = await http.get(uri).timeout(const Duration(seconds: 12));
    return Map<String, dynamic>.from(_decode(res) as Map);
  }

  Future<Map<String, dynamic>> getPlatformConfig() async {
    final uri = await _uri('/api/platform/config');
    final res = await http.get(uri).timeout(const Duration(seconds: 8));
    return Map<String, dynamic>.from(_decode(res) as Map);
  }

  Future<({ShopInfo shop, UserInfo user})> login({
    required String shopCode,
    required String username,
    required String password,
  }) async {
    final uri = await _uri('/api/auth/login');
    final res = await http
        .post(
          uri,
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({
            'shopCode': shopCode.trim(),
            'username': username.trim(),
            'password': password,
          }),
        )
        .timeout(const Duration(seconds: 20));

    final data = Map<String, dynamic>.from(_decode(res) as Map);
    final shop = ShopInfo.fromJson(Map<String, dynamic>.from(data['shop'] as Map));
    final user = UserInfo.fromJson(Map<String, dynamic>.from(data['user'] as Map));
    await store.saveSession(
      token: data['token'].toString(),
      shop: shop,
      user: user,
      demoMode: false,
    );
    return (shop: shop, user: user);
  }

  Future<({ShopInfo shop, UserInfo user})> registerShop({
    required String shopName,
    required String shopCode,
    required String ownerName,
    required String email,
    required String username,
    required String password,
    String? phone,
  }) async {
    final uri = await _uri('/api/auth/register-shop');
    final res = await http
        .post(
          uri,
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({
            'shopName': shopName.trim(),
            if (shopCode.trim().isNotEmpty) 'shopCode': shopCode.trim(),
            'ownerName': ownerName.trim(),
            'email': email.trim(),
            'username': username.trim(),
            'password': password,
            if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
          }),
        )
        .timeout(const Duration(seconds: 25));

    final data = Map<String, dynamic>.from(_decode(res) as Map);
    final shop = ShopInfo.fromJson(Map<String, dynamic>.from(data['shop'] as Map));
    final user = UserInfo.fromJson(Map<String, dynamic>.from(data['user'] as Map));
    await store.saveSession(
      token: data['token'].toString(),
      shop: shop,
      user: user,
      demoMode: false,
    );
    return (shop: shop, user: user);
  }

  Future<({ShopInfo shop, UserInfo user})> enterDemoMode() async {
    await store.saveSession(
      token: 'demo-token',
      shop: DemoData.demoShop,
      user: DemoData.demoUser,
      demoMode: true,
    );
    return (shop: DemoData.demoShop, user: DemoData.demoUser);
  }

  Future<DashboardData> getDashboard() async {
    if (await store.isDemoMode()) {
      final rev = _demoTransactions.fold<double>(
        0,
        (sum, t) => sum + ((t['total'] as num?)?.toDouble() ?? 0),
      );
      final cashIn = _demoTransactions.fold<double>(
        0,
        (sum, t) => sum + ((t['paidAmount'] as num?)?.toDouble() ?? 0),
      );
      return DashboardData(
        revenueToday: rev,
        cashInToday: cashIn,
        transactionsToday: _demoTransactions.length,
        activeSpk: _demoSpk.where((s) => s.status != 'picked_up' && s.status != 'cancelled').length,
        lowStockCount: _demoProducts.where((p) => !p.isService && p.stock <= p.minStock).length,
        totalCustomers: _demoCustomers.length,
        recentTransactions: _demoTransactions.take(5).toList(),
        recentSpk: _demoSpk.where((s) => s.status != 'picked_up').take(5).toList(),
      );
    }

    try {
      final uri = await _uri('/api/dashboard');
      final res = await http.get(uri, headers: await _headers()).timeout(const Duration(seconds: 15));
      final map = Map<String, dynamic>.from(_decode(res) as Map);
      await offlineStore.cacheDashboard(map);
      return DashboardData.fromJson(map);
    } catch (e) {
      if (_isNetworkError(e)) {
        final cached = await offlineStore.getCachedDashboard();
        if (cached != null) {
          isOfflineFallback = true;
          return DashboardData.fromJson(cached);
        }
      }
      rethrow;
    }
  }

  Future<List<ProductItem>> getProducts({String search = ''}) async {
    if (await store.isDemoMode()) {
      if (search.trim().isEmpty) return List.of(_demoProducts);
      final q = search.toLowerCase();
      return _demoProducts
          .where((p) => p.name.toLowerCase().contains(q) || p.code.toLowerCase().contains(q))
          .toList();
    }

    try {
      final uri = await _uri('/api/products', search.isEmpty ? null : {'search': search});
      final res = await http.get(uri, headers: await _headers()).timeout(const Duration(seconds: 15));
      final list = (_decode(res) as List<dynamic>)
          .map((e) => Map<String, dynamic>.from(e as Map))
          .toList();
      if (search.isEmpty) {
        await offlineStore.cacheProducts(list);
      }
      return list.map(ProductItem.fromJson).toList();
    } catch (e) {
      if (_isNetworkError(e)) {
        isOfflineFallback = true;
        final cached = await offlineStore.getCachedProducts();
        final q = search.toLowerCase();
        return cached
            .map(ProductItem.fromJson)
            .where((p) => q.isEmpty || p.name.toLowerCase().contains(q) || p.code.toLowerCase().contains(q))
            .toList();
      }
      rethrow;
    }
  }

  Future<ProductItem> createProduct({
    required String name,
    required double sellPrice,
    double buyPrice = 0,
    double stock = 0,
    String unit = 'pcs',
    String emoji = '📄',
    bool isService = false,
  }) async {
    if (await store.isDemoMode()) {
      final item = ProductItem(
        id: 'p-${DateTime.now().millisecondsSinceEpoch}',
        code: 'PRD-${_demoProducts.length + 1}',
        name: name,
        buyPrice: buyPrice,
        sellPrice: sellPrice,
        stock: stock,
        unit: unit,
        emoji: emoji,
        isService: isService,
      );
      _demoProducts.insert(0, item);
      return item;
    }

    final uri = await _uri('/api/products');
    final res = await http
        .post(
          uri,
          headers: await _headers(),
          body: jsonEncode({
            'name': name,
            'buyPrice': buyPrice,
            'sellPrice': sellPrice,
            'stock': stock,
            'unit': unit,
            'emoji': emoji,
            'isService': isService,
          }),
        )
        .timeout(const Duration(seconds: 15));
    return ProductItem.fromJson(Map<String, dynamic>.from(_decode(res) as Map));
  }

  Future<List<CustomerItem>> getCustomers() async {
    if (await store.isDemoMode()) return List.of(_demoCustomers);
    final uri = await _uri('/api/customers');
    final res = await http.get(uri, headers: await _headers()).timeout(const Duration(seconds: 15));
    final list = _decode(res) as List<dynamic>;
    return list.map((e) => CustomerItem.fromJson(Map<String, dynamic>.from(e as Map))).toList();
  }

  Future<Map<String, dynamic>> createTransaction({
    required List<CartItem> items,
    required double paidAmount,
    required String paymentMethod,
    String customerName = 'Pelanggan Umum',
    String? customerId,
    double discount = 0,
  }) async {
    final subtotal = items.fold<double>(0, (s, i) => s + i.subtotal);
    final total = (subtotal - discount).clamp(0, double.infinity).toDouble();

    final body = {
      'customerId': customerId,
      'customerName': customerName,
      'discount': discount,
      'paidAmount': paidAmount,
      'paymentMethod': paymentMethod,
      'items': items
          .map((i) => {
                'productId': i.product.id,
                'productName': i.product.name,
                'unit': i.product.unit,
                'qty': i.qty,
                'unitPrice': i.product.sellPrice,
              })
          .toList(),
    };

    if (await store.isDemoMode()) {
      final inv = 'INV-DEMO-${DateTime.now().millisecondsSinceEpoch.toString().substring(8)}';
      final tx = {
        'invoiceNumber': inv,
        'customerName': customerName,
        'total': total,
        'paidAmount': paidAmount,
        'changeAmount': (paidAmount - total).clamp(0, double.infinity),
        'remainingAmount': (total - paidAmount).clamp(0, double.infinity),
        'paymentMethod': paymentMethod,
        'paymentStatus': paidAmount >= total ? 'paid' : (paidAmount > 0 ? 'dp' : 'unpaid'),
        'created_at': DateTime.now().toIso8601String(),
      };
      _demoTransactions.insert(0, tx);
      return tx;
    }

    try {
      final uri = await _uri('/api/transactions');
      final res = await http
          .post(uri, headers: await _headers(), body: jsonEncode(body))
          .timeout(const Duration(seconds: 20));
      return Map<String, dynamic>.from(_decode(res) as Map);
    } catch (e) {
      if (_isNetworkError(e)) {
        isOfflineFallback = true;
        final queueId = 'tx-${DateTime.now().millisecondsSinceEpoch}';
        await offlineStore.enqueue(
          OfflineAction(
            id: queueId,
            type: 'create_transaction',
            payload: body,
            createdAt: DateTime.now().toIso8601String(),
          ),
        );
        return {
          'invoiceNumber': 'OFFLINE-${queueId.substring(queueId.length - 5)}',
          'offlineQueued': true,
          'total': total,
        };
      }
      rethrow;
    }
  }

  Future<List<SpkOrder>> getSpk({String status = 'all', String search = ''}) async {
    if (await store.isDemoMode()) {
      return _demoSpk.where((s) {
        final matchStatus = status == 'all' || s.status == status;
        final q = search.toLowerCase();
        final matchSearch = q.isEmpty ||
            s.spkNumber.toLowerCase().contains(q) ||
            s.customerName.toLowerCase().contains(q) ||
            s.productName.toLowerCase().contains(q);
        return matchStatus && matchSearch;
      }).toList();
    }

    try {
      final query = <String, String>{};
      if (status != 'all') query['status'] = status;
      if (search.isNotEmpty) query['search'] = search;

      final uri = await _uri('/api/spk', query.isEmpty ? null : query);
      final res = await http.get(uri, headers: await _headers()).timeout(const Duration(seconds: 15));
      final map = Map<String, dynamic>.from(_decode(res) as Map);
      final list = (map['data'] as List<dynamic>? ?? [])
          .map((e) => Map<String, dynamic>.from(e as Map))
          .toList();
      if (status == 'all' && search.isEmpty) {
        await offlineStore.cacheSpk(list);
      }
      return list.map(SpkOrder.fromJson).toList();
    } catch (e) {
      if (_isNetworkError(e)) {
        isOfflineFallback = true;
        final cached = await offlineStore.getCachedSpk();
        return cached.map(SpkOrder.fromJson).where((s) {
          final matchStatus = status == 'all' || s.status == status;
          final q = search.toLowerCase();
          final matchSearch = q.isEmpty ||
              s.spkNumber.toLowerCase().contains(q) ||
              s.customerName.toLowerCase().contains(q) ||
              s.productName.toLowerCase().contains(q);
          return matchStatus && matchSearch;
        }).toList();
      }
      rethrow;
    }
  }

  Future<SpkOrder> createSpk({
    required String customerName,
    String? customerPhone,
    required String productName,
    required double qty,
    required String unit,
    required String kategori,
    required double totalCost,
    required double dpAmount,
    required String priority,
    String? notes,
  }) async {
    if (await store.isDemoMode()) {
      final order = SpkOrder(
        id: 's-${DateTime.now().millisecondsSinceEpoch}',
        spkNumber: 'SPK-DEMO-${1050 + _demoSpk.length}',
        customerName: customerName,
        customerPhone: customerPhone,
        productName: productName,
        productQty: qty,
        productUnit: unit,
        kategori: kategori,
        priority: priority,
        status: 'pending',
        totalAmount: totalCost,
        dpAmount: dpAmount,
        remainingAmount: (totalCost - dpAmount).clamp(0, double.infinity),
        specsNotes: notes,
      );
      _demoSpk.insert(0, order);
      return order;
    }

    final uri = await _uri('/api/spk');
    final res = await http
        .post(
          uri,
          headers: await _headers(),
          body: jsonEncode({
            'customerName': customerName,
            'customerPhone': customerPhone,
            'productName': productName,
            'productQty': qty,
            'productUnit': unit,
            'kategori': kategori,
            'biayaCetak': totalCost,
            'dpAmount': dpAmount,
            'priority': priority,
            'specsNotes': notes,
          }),
        )
        .timeout(const Duration(seconds: 15));
    return SpkOrder.fromJson(Map<String, dynamic>.from(_decode(res) as Map));
  }

  Future<bool> updateSpkStatus(String id, String status) async {
    if (await store.isDemoMode()) {
      final idx = _demoSpk.indexWhere((s) => s.id == id);
      if (idx != -1) _demoSpk[idx].status = status;
      return true;
    }

    try {
      final uri = await _uri('/api/spk/$id/status');
      final res = await http
          .patch(uri, headers: await _headers(), body: jsonEncode({'status': status}))
          .timeout(const Duration(seconds: 15));
      _decode(res);
      return true;
    } catch (e) {
      if (_isNetworkError(e)) {
        isOfflineFallback = true;
        await offlineStore.enqueue(
          OfflineAction(
            id: 'spk-${DateTime.now().millisecondsSinceEpoch}',
            type: 'update_spk_status',
            payload: {'id': id, 'status': status},
            createdAt: DateTime.now().toIso8601String(),
          ),
        );
        return false; // queued offline
      }
      rethrow;
    }
  }

  /// Flushes queued offline transactions and SPK updates to Neon API.
  Future<({int synced, int remaining})> syncPendingQueue() async {
    if (await store.isDemoMode()) return (synced: 0, remaining: 0);
    final queue = await offlineStore.getQueue();
    if (queue.isEmpty) return (synced: 0, remaining: 0);

    var synced = 0;
    final remaining = <OfflineAction>[];
    for (final action in queue) {
      try {
        if (action.type == 'create_transaction') {
          final uri = await _uri('/api/transactions');
          final res = await http
              .post(uri, headers: await _headers(), body: jsonEncode(action.payload))
              .timeout(const Duration(seconds: 20));
          _decode(res);
          synced++;
        } else if (action.type == 'update_spk_status') {
          final uri = await _uri('/api/spk/${action.payload['id']}/status');
          final res = await http
              .patch(
                uri,
                headers: await _headers(),
                body: jsonEncode({'status': action.payload['status']}),
              )
              .timeout(const Duration(seconds: 15));
          _decode(res);
          synced++;
        }
      } catch (_) {
        remaining.add(action);
      }
    }

    await offlineStore.replaceQueue(remaining);
    return (synced: synced, remaining: remaining.length);
  }

  // ─── Tenant Team / RBAC Management ───
  Future<List<Map<String, dynamic>>> getUsers() async {
    if (await store.isDemoMode()) return List.of(_demoUsers);
    final uri = await _uri('/api/users');
    final res = await http.get(uri, headers: await _headers()).timeout(const Duration(seconds: 15));
    return (_decode(res) as List<dynamic>).map((e) => Map<String, dynamic>.from(e as Map)).toList();
  }

  Future<Map<String, dynamic>> createUser({
    required String name,
    required String username,
    required String password,
    required String role,
  }) async {
    if (await store.isDemoMode()) {
      final user = {
        'id': 'u-${DateTime.now().millisecondsSinceEpoch}',
        'username': username,
        'name': name,
        'role': role,
        'isActive': true,
      };
      _demoUsers.add(user);
      return user;
    }

    final uri = await _uri('/api/users');
    final res = await http
        .post(
          uri,
          headers: await _headers(),
          body: jsonEncode({'name': name, 'username': username, 'password': password, 'role': role}),
        )
        .timeout(const Duration(seconds: 15));
    return Map<String, dynamic>.from(_decode(res) as Map);
  }

  Future<void> deleteUser(String id) async {
    if (await store.isDemoMode()) {
      _demoUsers.removeWhere((u) => u['id'] == id);
      return;
    }
    final uri = await _uri('/api/users/$id');
    final res = await http.delete(uri, headers: await _headers()).timeout(const Duration(seconds: 15));
    _decode(res);
  }

  // ─── Platform Owner / Super Admin ───
  Future<Map<String, dynamic>> superAdminLogin({
    required String email,
    required String password,
  }) async {
    final uri = await _uri('/api/super-admin/login');
    final res = await http
        .post(
          uri,
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({'email': email.trim(), 'password': password}),
        )
        .timeout(const Duration(seconds: 15));
    final data = Map<String, dynamic>.from(_decode(res) as Map);
    await store.saveSuperAdminSession(
      token: data['token'].toString(),
      admin: Map<String, dynamic>.from(data['admin'] as Map),
    );
    return Map<String, dynamic>.from(data['admin'] as Map);
  }

  Future<Map<String, dynamic>> getSuperAdminStats() async {
    final uri = await _uri('/api/super-admin/stats');
    final res = await http.get(uri, headers: await _adminHeaders()).timeout(const Duration(seconds: 15));
    return Map<String, dynamic>.from(_decode(res) as Map);
  }

  Future<List<Map<String, dynamic>>> getSuperAdminShops() async {
    final uri = await _uri('/api/super-admin/shops');
    final res = await http.get(uri, headers: await _adminHeaders()).timeout(const Duration(seconds: 15));
    return (_decode(res) as List<dynamic>).map((e) => Map<String, dynamic>.from(e as Map)).toList();
  }

  Future<void> updateSuperAdminShopStatus({
    required String id,
    required String status,
    int? extendMonths,
  }) async {
    final uri = await _uri('/api/super-admin/shops/$id/status');
    final res = await http
        .patch(
          uri,
          headers: await _adminHeaders(),
          body: jsonEncode({
            'status': status,
            if (extendMonths != null) 'extendMonths': extendMonths,
          }),
        )
        .timeout(const Duration(seconds: 15));
    _decode(res);
  }

  Future<Map<String, dynamic>> getSuperAdminSettings() async {
    final uri = await _uri('/api/super-admin/settings');
    final res = await http.get(uri, headers: await _adminHeaders()).timeout(const Duration(seconds: 15));
    return Map<String, dynamic>.from(_decode(res) as Map);
  }

  Future<Map<String, dynamic>> saveSuperAdminSettings(Map<String, dynamic> body) async {
    final uri = await _uri('/api/super-admin/settings');
    final res = await http
        .put(uri, headers: await _adminHeaders(), body: jsonEncode(body))
        .timeout(const Duration(seconds: 15));
    return Map<String, dynamic>.from(_decode(res) as Map);
  }
}
