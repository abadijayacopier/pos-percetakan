import 'package:flutter/material.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import '../utils/formatters.dart';

class PosScreen extends StatefulWidget {
  final ApiService api;
  final ShopInfo shop;

  const PosScreen({super.key, required this.api, required this.shop});

  @override
  State<PosScreen> createState() => _PosScreenState();
}

class _PosScreenState extends State<PosScreen> {
  final _searchCtrl = TextEditingController();
  List<ProductItem> _products = [];
  final List<CartItem> _cart = [];
  bool _loading = true;
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    _loadProducts();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadProducts([String search = '']) async {
    setState(() => _loading = true);
    try {
      final list = await widget.api.getProducts(search: search);
      if (mounted) setState(() => _products = list);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  double get _cartTotal => _cart.fold<double>(0, (s, i) => s + i.subtotal);
  int get _cartCount => _cart.fold<int>(0, (s, i) => s + i.qty.round());

  void _addToCart(ProductItem product) {
    setState(() {
      final idx = _cart.indexWhere((c) => c.product.id == product.id);
      if (idx != -1) {
        _cart[idx].qty += 1;
      } else {
        _cart.add(CartItem(product: product, qty: 1));
      }
    });
  }

  void _updateQty(CartItem item, double delta) {
    setState(() {
      item.qty += delta;
      if (item.qty <= 0) {
        _cart.remove(item);
      }
    });
  }

  Future<void> _checkout() async {
    if (_cart.isEmpty) return;

    final customerCtrl = TextEditingController(text: 'Pelanggan Umum');
    final paidCtrl = TextEditingController(text: _cartTotal.toStringAsFixed(0));
    String method = 'cash';

    final confirmed = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) {
          final paid = double.tryParse(paidCtrl.text) ?? 0;
          final diff = paid - _cartTotal;
          return Padding(
            padding: EdgeInsets.fromLTRB(
              20,
              4,
              20,
              MediaQuery.of(ctx).viewInsets.bottom + 20,
            ),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text('Pembayaran Kasir', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: AppTheme.primary.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text('Total Tagihan', style: TextStyle(fontWeight: FontWeight.w600)),
                        Text(
                          Formatters.rupiah(_cartTotal),
                          style: const TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w800,
                            color: AppTheme.primary,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  TextField(
                    controller: customerCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Nama Pelanggan',
                      prefixIcon: Icon(Icons.person_outline),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 8,
                    children: [
                      for (final m in const [
                        ('cash', 'Tunai'),
                        ('qris', 'QRIS'),
                        ('transfer', 'Transfer'),
                        ('debit', 'Debit'),
                      ])
                        ChoiceChip(
                          label: Text(m.$2),
                          selected: method == m.$1,
                          onSelected: (_) => setSheetState(() => method = m.$1),
                        ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: paidCtrl,
                    keyboardType: TextInputType.number,
                    onChanged: (_) => setSheetState(() {}),
                    decoration: const InputDecoration(
                      labelText: 'Jumlah Dibayar / DP (Rp)',
                      prefixIcon: Icon(Icons.payments_outlined),
                    ),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    diff >= 0
                        ? 'Kembalian: ${Formatters.rupiah(diff)}'
                        : 'Sisa / Kurang (DP): ${Formatters.rupiah(diff.abs())}',
                    style: TextStyle(
                      fontWeight: FontWeight.w700,
                      color: diff >= 0 ? AppTheme.success : AppTheme.warning,
                    ),
                  ),
                  const SizedBox(height: 16),
                  ElevatedButton(
                    onPressed: () => Navigator.pop(ctx, true),
                    child: const Text('Simpan Transaksi'),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );

    final customerName = customerCtrl.text.trim().isEmpty ? 'Pelanggan Umum' : customerCtrl.text.trim();
    final paidAmount = double.tryParse(paidCtrl.text) ?? _cartTotal;
    customerCtrl.dispose();
    paidCtrl.dispose();

    if (confirmed != true) return;

    setState(() => _submitting = true);
    try {
      final tx = await widget.api.createTransaction(
        items: _cart,
        paidAmount: paidAmount,
        paymentMethod: method,
        customerName: customerName,
      );
      setState(() => _cart.clear());
      if (mounted) {
        final isOffline = tx['offlineQueued'] == true;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              isOffline
                  ? 'Tersimpan offline (${tx['invoiceNumber']}). Akan otomatis disinkronkan saat online!'
                  : 'Transaksi ${tx['invoiceNumber'] ?? 'berhasil'} tersimpan!',
            ),
            backgroundColor: isOffline ? AppTheme.warning : AppTheme.success,
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString()), backgroundColor: AppTheme.danger),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Widget _buildCartPanel() {
    return Container(
      color: Colors.white,
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 10),
            child: Row(
              children: [
                const Icon(Icons.shopping_cart_outlined, color: AppTheme.primary),
                const SizedBox(width: 8),
                Text('Keranjang ($_cartCount)', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                const Spacer(),
                if (_cart.isNotEmpty)
                  TextButton(
                    onPressed: () => setState(() => _cart.clear()),
                    child: const Text('Kosongkan', style: TextStyle(color: AppTheme.danger)),
                  ),
              ],
            ),
          ),
          const Divider(height: 1),
          Expanded(
            child: _cart.isEmpty
                ? const Center(
                    child: Text('Ketuk produk untuk menambahkan', style: TextStyle(color: AppTheme.textSecondary)),
                  )
                : ListView.separated(
                    padding: const EdgeInsets.all(12),
                    itemCount: _cart.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 8),
                    itemBuilder: (_, idx) {
                      final item = _cart[idx];
                      return Card(
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                          child: Row(
                            children: [
                              Text(item.product.emoji, style: const TextStyle(fontSize: 22)),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(item.product.name, style: const TextStyle(fontWeight: FontWeight.w600)),
                                    Text(
                                      Formatters.rupiah(item.subtotal),
                                      style: const TextStyle(fontSize: 12, color: AppTheme.primary, fontWeight: FontWeight.w700),
                                    ),
                                  ],
                                ),
                              ),
                              IconButton(
                                onPressed: () => _updateQty(item, -1),
                                icon: const Icon(Icons.remove_circle_outline),
                              ),
                              Text('${item.qty.round()}', style: const TextStyle(fontWeight: FontWeight.w700)),
                              IconButton(
                                onPressed: () => _updateQty(item, 1),
                                icon: const Icon(Icons.add_circle_outline, color: AppTheme.primary),
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
          ),
          const Divider(height: 1),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text('Total', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
                    Text(
                      Formatters.rupiah(_cartTotal),
                      style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: AppTheme.primary),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                ElevatedButton(
                  onPressed: (_cart.isEmpty || _submitting) ? null : _checkout,
                  child: _submitting
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                        )
                      : const Text('Bayar / Checkout'),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  void _openCartSheet() {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => SizedBox(
        height: MediaQuery.sizeOf(context).height * 0.72,
        child: StatefulBuilder(
          builder: (ctx, _) => _buildCartPanel(),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isTablet = MediaQuery.sizeOf(context).width >= 820;

    final productGrid = Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: TextField(
            controller: _searchCtrl,
            onChanged: (val) => _loadProducts(val),
            decoration: const InputDecoration(
              hintText: 'Cari produk atau jasa cetak...',
              prefixIcon: Icon(Icons.search_rounded),
            ),
          ),
        ),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : GridView.builder(
                  padding: const EdgeInsets.all(16),
                  gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: isTablet ? 3 : 2,
                    crossAxisSpacing: 12,
                    mainAxisSpacing: 12,
                    childAspectRatio: 1.08,
                  ),
                  itemCount: _products.length,
                  itemBuilder: (_, idx) {
                    final p = _products[idx];
                    return Card(
                      child: InkWell(
                        borderRadius: BorderRadius.circular(14),
                        onTap: () => _addToCart(p),
                        child: Padding(
                          padding: const EdgeInsets.all(12),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Text(p.emoji, style: const TextStyle(fontSize: 28)),
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                    decoration: BoxDecoration(
                                      color: AppTheme.surfaceBg,
                                      borderRadius: BorderRadius.circular(8),
                                    ),
                                    child: Text(
                                      p.isService ? 'Jasa' : '${p.stock.round()} ${p.unit}',
                                      style: const TextStyle(fontSize: 10, color: AppTheme.textSecondary),
                                    ),
                                  ),
                                ],
                              ),
                              Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    p.name,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    '${Formatters.rupiah(p.sellPrice)}/${p.unit}',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: AppTheme.primary,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ),
                    );
                  },
                ),
        ),
      ],
    );

    return Scaffold(
      appBar: AppBar(
        title: const Text('Kasir / POS'),
        actions: [
          if (!isTablet && _cart.isNotEmpty)
            TextButton.icon(
              onPressed: _openCartSheet,
              icon: const Icon(Icons.shopping_cart_rounded),
              label: Text('$_cartCount'),
            ),
        ],
      ),
      body: isTablet
          ? Row(
              children: [
                Expanded(flex: 3, child: productGrid),
                const VerticalDivider(width: 1),
                SizedBox(width: 340, child: _buildCartPanel()),
              ],
            )
          : productGrid,
      bottomNavigationBar: (!isTablet && _cart.isNotEmpty)
          ? SafeArea(
              child: Container(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
                decoration: const BoxDecoration(
                  color: Colors.white,
                  border: Border(top: BorderSide(color: AppTheme.border)),
                ),
                child: ElevatedButton(
                  onPressed: _openCartSheet,
                  child: Text('Keranjang ($_cartCount)  •  ${Formatters.rupiah(_cartTotal)}'),
                ),
              ),
            )
          : null,
    );
  }
}
