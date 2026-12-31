import 'package:flutter/material.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import '../utils/formatters.dart';

class DashboardScreen extends StatefulWidget {
  final ApiService api;
  final ShopInfo shop;
  final ValueChanged<int> onNavigate;

  const DashboardScreen({
    super.key,
    required this.api,
    required this.shop,
    required this.onNavigate,
  });

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  DashboardData? _data;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final d = await widget.api.getDashboard();
      if (mounted) setState(() => _data = d);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isWide = MediaQuery.sizeOf(context).width >= 768;

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(widget.shop.name, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
            Text(
              'Kode: ${widget.shop.shopCode}',
              style: const TextStyle(fontSize: 11, color: AppTheme.textSecondary, fontWeight: FontWeight.w500),
            ),
          ],
        ),
        actions: [
          IconButton(onPressed: _load, icon: const Icon(Icons.refresh_rounded), tooltip: 'Muat ulang'),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: _loading && _data == null
            ? const Center(child: CircularProgressIndicator())
            : _error != null && _data == null
                ? Center(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.cloud_off_rounded, size: 48, color: AppTheme.textSecondary),
                          const SizedBox(height: 12),
                          Text(_error!, textAlign: TextAlign.center),
                          const SizedBox(height: 16),
                          ElevatedButton(onPressed: _load, child: const Text('Coba Lagi')),
                        ],
                      ),
                    ),
                  )
                : ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      GridView.count(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        crossAxisCount: isWide ? 4 : 2,
                        crossAxisSpacing: 12,
                        mainAxisSpacing: 12,
                        childAspectRatio: isWide ? 1.55 : 1.4,
                        children: [
                          _KpiCard(
                            title: 'Omzet Hari Ini',
                            value: Formatters.rupiah(_data?.revenueToday ?? 0),
                            icon: Icons.payments_outlined,
                            color: AppTheme.primary,
                          ),
                          _KpiCard(
                            title: 'Transaksi',
                            value: '${_data?.transactionsToday ?? 0}',
                            icon: Icons.receipt_long_outlined,
                            color: AppTheme.success,
                          ),
                          _KpiCard(
                            title: 'SPK Aktif',
                            value: '${_data?.activeSpk ?? 0}',
                            icon: Icons.print_outlined,
                            color: AppTheme.warning,
                          ),
                          _KpiCard(
                            title: 'Stok Menipis',
                            value: '${_data?.lowStockCount ?? 0}',
                            icon: Icons.inventory_2_outlined,
                            color: AppTheme.danger,
                          ),
                        ],
                      ),
                      const SizedBox(height: 18),
                      Row(
                        children: [
                          Expanded(
                            child: ElevatedButton.icon(
                              onPressed: () => widget.onNavigate(1),
                              icon: const Icon(Icons.add_shopping_cart_rounded),
                              label: const Text('Buka Kasir'),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: OutlinedButton.icon(
                              onPressed: () => widget.onNavigate(2),
                              icon: const Icon(Icons.assignment_add),
                              label: const Text('Antrian SPK'),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 22),
                      const Text(
                        'SPK Aktif Terbaru',
                        style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 10),
                      if ((_data?.recentSpk ?? []).isEmpty)
                        const Card(
                          child: Padding(
                            padding: EdgeInsets.all(20),
                            child: Text('Belum ada SPK aktif.', style: TextStyle(color: AppTheme.textSecondary)),
                          ),
                        )
                      else
                        ...(_data!.recentSpk).map(
                          (spk) => Padding(
                            padding: const EdgeInsets.only(bottom: 10),
                            child: Card(
                              child: ListTile(
                                title: Text(
                                  spk.productName,
                                  style: const TextStyle(fontWeight: FontWeight.w600),
                                ),
                                subtitle: Text('${spk.spkNumber} • ${spk.customerName}'),
                                trailing: Chip(
                                  label: Text(
                                    Formatters.spkStatusLabel(spk.status),
                                    style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600),
                                  ),
                                  visualDensity: VisualDensity.compact,
                                ),
                                onTap: () => widget.onNavigate(2),
                              ),
                            ),
                          ),
                        ),
                      const SizedBox(height: 16),
                      const Text(
                        'Transaksi Terakhir',
                        style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 10),
                      if ((_data?.recentTransactions ?? []).isEmpty)
                        const Card(
                          child: Padding(
                            padding: EdgeInsets.all(20),
                            child: Text('Belum ada transaksi.', style: TextStyle(color: AppTheme.textSecondary)),
                          ),
                        )
                      else
                        ...(_data!.recentTransactions).map(
                          (tx) => Padding(
                            padding: const EdgeInsets.only(bottom: 10),
                            child: Card(
                              child: ListTile(
                                leading: const CircleAvatar(
                                  backgroundColor: Color(0xFFE8F2FD),
                                  child: Icon(Icons.receipt_outlined, color: AppTheme.primary, size: 20),
                                ),
                                title: Text(
                                  tx['invoiceNumber']?.toString() ?? tx['invoice_number']?.toString() ?? '-',
                                  style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                                ),
                                subtitle: Text(tx['customerName']?.toString() ?? tx['customer_name']?.toString() ?? 'Umum'),
                                trailing: Text(
                                  Formatters.rupiah((tx['total'] as num?) ?? 0),
                                  style: const TextStyle(fontWeight: FontWeight.w700, color: AppTheme.textPrimary),
                                ),
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
      ),
    );
  }
}

class _KpiCard extends StatelessWidget {
  final String title;
  final String value;
  final IconData icon;
  final Color color;

  const _KpiCard({
    required this.title,
    required this.value,
    required this.icon,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Icon(icon, color: color, size: 24),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  value,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 2),
                Text(title, style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary)),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
