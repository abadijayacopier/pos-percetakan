import 'package:flutter/material.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import '../utils/formatters.dart';

class ProductsScreen extends StatefulWidget {
  final ApiService api;
  final bool canEdit;

  const ProductsScreen({super.key, required this.api, this.canEdit = true});

  @override
  State<ProductsScreen> createState() => _ProductsScreenState();
}

class _ProductsScreenState extends State<ProductsScreen> {
  final _searchCtrl = TextEditingController();
  List<ProductItem> _products = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _load([String search = '']) async {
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

  Future<void> _showAddProduct() async {
    final nameCtrl = TextEditingController();
    final priceCtrl = TextEditingController();
    final buyCtrl = TextEditingController(text: '0');
    final stockCtrl = TextEditingController(text: '100');
    final unitCtrl = TextEditingController(text: 'lbr');
    bool isService = false;

    final ok = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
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
                const Text('Tambah Produk / Jasa', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                const SizedBox(height: 12),
                TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Nama Produk / Jasa')),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: priceCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(labelText: 'Harga Jual (Rp)'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextField(
                        controller: buyCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(labelText: 'Harga Modal (Rp)'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: stockCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(labelText: 'Stok Awal'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextField(
                        controller: unitCtrl,
                        decoration: const InputDecoration(labelText: 'Satuan (lbr/m2/pcs)'),
                      ),
                    ),
                  ],
                ),
                SwitchListTile(
                  value: isService,
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Produk berupa Jasa (tanpa potong stok)'),
                  onChanged: (v) => setSheetState(() => isService = v),
                ),
                const SizedBox(height: 10),
                ElevatedButton(
                  onPressed: () => Navigator.pop(ctx, true),
                  child: const Text('Simpan Produk'),
                ),
              ],
            ),
          ),
        ),
      ),
    );

    if (ok == true && nameCtrl.text.trim().isNotEmpty) {
      await widget.api.createProduct(
        name: nameCtrl.text.trim(),
        sellPrice: double.tryParse(priceCtrl.text) ?? 0,
        buyPrice: double.tryParse(buyCtrl.text) ?? 0,
        stock: double.tryParse(stockCtrl.text) ?? 0,
        unit: unitCtrl.text.trim().isEmpty ? 'pcs' : unitCtrl.text.trim(),
        isService: isService,
      );
      await _load(_searchCtrl.text);
    }

    nameCtrl.dispose();
    priceCtrl.dispose();
    buyCtrl.dispose();
    stockCtrl.dispose();
    unitCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Produk & Jasa'),
        actions: [
          IconButton(onPressed: () => _load(_searchCtrl.text), icon: const Icon(Icons.refresh_rounded)),
        ],
      ),
      floatingActionButton: widget.canEdit
          ? FloatingActionButton.extended(
              onPressed: _showAddProduct,
              backgroundColor: AppTheme.primary,
              foregroundColor: Colors.white,
              icon: const Icon(Icons.add),
              label: const Text('Produk Baru'),
            )
          : null,
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            child: TextField(
              controller: _searchCtrl,
              onChanged: (val) => _load(val),
              decoration: const InputDecoration(
                hintText: 'Cari nama atau kode produk...',
                prefixIcon: Icon(Icons.search_rounded),
              ),
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : ListView.separated(
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 88),
                    itemCount: _products.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (_, idx) {
                      final p = _products[idx];
                      return Card(
                        child: ListTile(
                          leading: Text(p.emoji, style: const TextStyle(fontSize: 28)),
                          title: Text(p.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                          subtitle: Text(
                            '${p.code}  •  ${p.isService ? "Jasa" : "Stok ${p.stock.round()} ${p.unit}"}',
                            style: const TextStyle(fontSize: 12),
                          ),
                          trailing: Text(
                            '${Formatters.rupiah(p.sellPrice)}/${p.unit}',
                            style: const TextStyle(
                              fontWeight: FontWeight.w700,
                              color: AppTheme.primary,
                            ),
                          ),
                        ),
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }
}
