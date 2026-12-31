double _toDouble(dynamic value) {
  if (value == null) return 0;
  if (value is num) return value.toDouble();
  return double.tryParse(value.toString()) ?? 0;
}

class ShopInfo {
  final String id;
  final String shopCode;
  final String name;
  final String schemaName;
  final String subscriptionPlan;

  const ShopInfo({
    required this.id,
    required this.shopCode,
    required this.name,
    required this.schemaName,
    this.subscriptionPlan = 'trial',
  });

  factory ShopInfo.fromJson(Map<String, dynamic> json) => ShopInfo(
        id: json['id']?.toString() ?? '',
        shopCode: json['shopCode']?.toString() ?? '',
        name: json['name']?.toString() ?? 'Toko Percetakan',
        schemaName: json['schemaName']?.toString() ?? '',
        subscriptionPlan: json['subscriptionPlan']?.toString() ?? 'trial',
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'shopCode': shopCode,
        'name': name,
        'schemaName': schemaName,
        'subscriptionPlan': subscriptionPlan,
      };
}

class UserInfo {
  final String id;
  final String username;
  final String name;
  final String role;

  const UserInfo({
    required this.id,
    required this.username,
    required this.name,
    required this.role,
  });

  factory UserInfo.fromJson(Map<String, dynamic> json) => UserInfo(
        id: json['id']?.toString() ?? '',
        username: json['username']?.toString() ?? '',
        name: json['name']?.toString() ?? '',
        role: json['role']?.toString() ?? 'kasir',
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'username': username,
        'name': name,
        'role': role,
      };
}

class ProductItem {
  final String id;
  final String code;
  final String name;
  final String? categoryId;
  final String? categoryName;
  final double buyPrice;
  final double sellPrice;
  final double stock;
  final double minStock;
  final String unit;
  final String emoji;
  final bool isService;

  const ProductItem({
    required this.id,
    required this.code,
    required this.name,
    this.categoryId,
    this.categoryName,
    this.buyPrice = 0,
    required this.sellPrice,
    required this.stock,
    this.minStock = 5,
    this.unit = 'pcs',
    this.emoji = '📄',
    this.isService = false,
  });

  factory ProductItem.fromJson(Map<String, dynamic> json) => ProductItem(
        id: json['id']?.toString() ?? '',
        code: json['code']?.toString() ?? '',
        name: json['name']?.toString() ?? '',
        categoryId: json['categoryId']?.toString(),
        categoryName: json['categoryName']?.toString(),
        buyPrice: _toDouble(json['buyPrice']),
        sellPrice: _toDouble(json['sellPrice']),
        stock: _toDouble(json['stock']),
        minStock: _toDouble(json['minStock']),
        unit: json['unit']?.toString() ?? 'pcs',
        emoji: json['emoji']?.toString() ?? '📄',
        isService: json['isService'] == true,
      );
}

class CustomerItem {
  final String id;
  final String name;
  final String? phone;
  final String? company;

  const CustomerItem({
    required this.id,
    required this.name,
    this.phone,
    this.company,
  });

  factory CustomerItem.fromJson(Map<String, dynamic> json) => CustomerItem(
        id: json['id']?.toString() ?? '',
        name: json['name']?.toString() ?? '',
        phone: json['phone']?.toString(),
        company: json['company']?.toString(),
      );
}

class CartItem {
  final ProductItem product;
  double qty;

  CartItem({required this.product, this.qty = 1});

  double get subtotal => product.sellPrice * qty;
}

class SpkOrder {
  final String id;
  final String spkNumber;
  final String customerName;
  final String? customerPhone;
  final String productName;
  final double productQty;
  final String productUnit;
  final String kategori;
  final String priority;
  String status;
  final String? deadline;
  final double totalAmount;
  final double dpAmount;
  final double remainingAmount;
  final String? specsNotes;

  SpkOrder({
    required this.id,
    required this.spkNumber,
    required this.customerName,
    this.customerPhone,
    required this.productName,
    required this.productQty,
    this.productUnit = 'pcs',
    this.kategori = 'Cetak Digital',
    this.priority = 'Normal',
    required this.status,
    this.deadline,
    required this.totalAmount,
    required this.dpAmount,
    required this.remainingAmount,
    this.specsNotes,
  });

  factory SpkOrder.fromJson(Map<String, dynamic> json) => SpkOrder(
        id: json['id']?.toString() ?? '',
        spkNumber: json['spkNumber']?.toString() ?? json['spk_number']?.toString() ?? '',
        customerName: json['customerName']?.toString() ?? json['customer_name']?.toString() ?? '',
        customerPhone: json['customerPhone']?.toString(),
        productName: json['productName']?.toString() ?? json['product_name']?.toString() ?? '',
        productQty: _toDouble(json['productQty']),
        productUnit: json['productUnit']?.toString() ?? 'pcs',
        kategori: json['kategori']?.toString() ?? 'Cetak Digital',
        priority: json['priority']?.toString() ?? 'Normal',
        status: json['status']?.toString() ?? 'pending',
        deadline: json['deadline']?.toString(),
        totalAmount: _toDouble(json['totalAmount'] ?? json['total_amount']),
        dpAmount: _toDouble(json['dpAmount'] ?? json['dp_amount']),
        remainingAmount: _toDouble(json['remainingAmount']),
        specsNotes: json['specsNotes']?.toString(),
      );
}

class DashboardData {
  final double revenueToday;
  final double cashInToday;
  final int transactionsToday;
  final int activeSpk;
  final int lowStockCount;
  final int totalCustomers;
  final List<Map<String, dynamic>> recentTransactions;
  final List<SpkOrder> recentSpk;

  const DashboardData({
    required this.revenueToday,
    required this.cashInToday,
    required this.transactionsToday,
    required this.activeSpk,
    required this.lowStockCount,
    required this.totalCustomers,
    this.recentTransactions = const [],
    this.recentSpk = const [],
  });

  factory DashboardData.fromJson(Map<String, dynamic> json) => DashboardData(
        revenueToday: _toDouble(json['revenueToday']),
        cashInToday: _toDouble(json['cashInToday']),
        transactionsToday: (json['transactionsToday'] as num?)?.toInt() ?? 0,
        activeSpk: (json['activeSpk'] as num?)?.toInt() ?? 0,
        lowStockCount: (json['lowStockCount'] as num?)?.toInt() ?? 0,
        totalCustomers: (json['totalCustomers'] as num?)?.toInt() ?? 0,
        recentTransactions: (json['recentTransactions'] as List<dynamic>? ?? [])
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList(),
        recentSpk: (json['recentSpk'] as List<dynamic>? ?? [])
            .map((e) => SpkOrder.fromJson(Map<String, dynamic>.from(e as Map)))
            .toList(),
      );
}
