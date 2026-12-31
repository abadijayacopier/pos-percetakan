import 'package:flutter/material.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import '../utils/formatters.dart';

class SpkScreen extends StatefulWidget {
  final ApiService api;

  const SpkScreen({super.key, required this.api});

  @override
  State<SpkScreen> createState() => _SpkScreenState();
}

class _SpkScreenState extends State<SpkScreen> {
  static const _statuses = [
    ('all', 'Semua'),
    ('pending', 'Antrian'),
    ('design', 'Desain'),
    ('printing', 'Cetak'),
    ('finishing', 'Finishing'),
    ('ready', 'Siap Ambil'),
    ('picked_up', 'Selesai'),
  ];

  String _selectedStatus = 'all';
  List<SpkOrder> _orders = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final list = await widget.api.getSpk(status: _selectedStatus);
      if (mounted) setState(() => _orders = list);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Color _statusColor(String status) {
    switch (status) {
      case 'ready':
        return AppTheme.success;
      case 'printing':
        return AppTheme.primary;
      case 'design':
        return AppTheme.info;
      case 'finishing':
        return AppTheme.warning;
      case 'picked_up':
        return AppTheme.textSecondary;
      default:
        return const Color(0xFF475569);
    }
  }

  Future<void> _showUpdateStatus(SpkOrder order) async {
    final nextStatus = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Update Status ${order.spkNumber}',
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 12),
            ..._statuses.where((s) => s.$1 != 'all').map(
                  (s) => ListTile(
                    leading: Icon(
                      order.status == s.$1 ? Icons.check_circle_rounded : Icons.circle_outlined,
                      color: order.status == s.$1 ? AppTheme.primary : AppTheme.textSecondary,
                    ),
                    title: Text(s.$2),
                    onTap: () => Navigator.pop(ctx, s.$1),
                  ),
                ),
          ],
        ),
      ),
    );

    if (nextStatus != null && nextStatus != order.status) {
      await widget.api.updateSpkStatus(order.id, nextStatus);
      await _load();
    }
  }

  Future<void> _showCreateSpk() async {
    final custCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final prodCtrl = TextEditingController();
    final qtyCtrl = TextEditingController(text: '1');
    final totalCtrl = TextEditingController();
    final dpCtrl = TextEditingController(text: '0');
    final noteCtrl = TextEditingController();
    String priority = 'Normal';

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
                const Text('Buat SPK Baru', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                const SizedBox(height: 12),
                TextField(controller: custCtrl, decoration: const InputDecoration(labelText: 'Nama Pelanggan')),
                const SizedBox(height: 10),
                TextField(
                  controller: phoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: 'No. WhatsApp'),
                ),
                const SizedBox(height: 10),
                TextField(controller: prodCtrl, decoration: const InputDecoration(labelText: 'Order / Produk Cetak')),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: qtyCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(labelText: 'Jumlah'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: priority,
                        decoration: const InputDecoration(labelText: 'Prioritas'),
                        items: const ['Rendah', 'Normal', 'Tinggi', 'Urgent']
                            .map((p) => DropdownMenuItem(value: p, child: Text(p)))
                            .toList(),
                        onChanged: (v) => setSheetState(() => priority = v ?? 'Normal'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: totalCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(labelText: 'Total Biaya (Rp)'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextField(
                        controller: dpCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(labelText: 'DP (Rp)'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: noteCtrl,
                  maxLines: 2,
                  decoration: const InputDecoration(labelText: 'Catatan Finishing / Bahan'),
                ),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: () => Navigator.pop(ctx, true),
                  child: const Text('Simpan SPK'),
                ),
              ],
            ),
          ),
        ),
      ),
    );

    if (ok == true && custCtrl.text.trim().isNotEmpty && prodCtrl.text.trim().isNotEmpty) {
      await widget.api.createSpk(
        customerName: custCtrl.text.trim(),
        customerPhone: phoneCtrl.text.trim(),
        productName: prodCtrl.text.trim(),
        qty: double.tryParse(qtyCtrl.text) ?? 1,
        unit: 'pcs',
        kategori: 'Cetak Digital',
        totalCost: double.tryParse(totalCtrl.text) ?? 0,
        dpAmount: double.tryParse(dpCtrl.text) ?? 0,
        priority: priority,
        notes: noteCtrl.text.trim(),
      );
      await _load();
    }

    custCtrl.dispose();
    phoneCtrl.dispose();
    prodCtrl.dispose();
    qtyCtrl.dispose();
    totalCtrl.dispose();
    dpCtrl.dispose();
    noteCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('SPK / Order Cetak'),
        actions: [
          IconButton(onPressed: _load, icon: const Icon(Icons.refresh_rounded)),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _showCreateSpk,
        backgroundColor: AppTheme.primary,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.add),
        label: const Text('SPK Baru'),
      ),
      body: Column(
        children: [
          SizedBox(
            height: 52,
            child: ListView.separated(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              scrollDirection: Axis.horizontal,
              itemCount: _statuses.length,
              separatorBuilder: (_, _) => const SizedBox(width: 8),
              itemBuilder: (_, idx) {
                final item = _statuses[idx];
                return ChoiceChip(
                  label: Text(item.$2),
                  selected: _selectedStatus == item.$1,
                  onSelected: (_) {
                    setState(() => _selectedStatus = item.$1);
                    _load();
                  },
                );
              },
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _orders.isEmpty
                    ? const Center(
                        child: Text('Belum ada SPK pada status ini.', style: TextStyle(color: AppTheme.textSecondary)),
                      )
                    : ListView.separated(
                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 88),
                        itemCount: _orders.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 10),
                        itemBuilder: (_, idx) {
                          final o = _orders[idx];
                          final color = _statusColor(o.status);
                          return Card(
                            child: InkWell(
                              borderRadius: BorderRadius.circular(14),
                              onTap: () => _showUpdateStatus(o),
                              child: Padding(
                                padding: const EdgeInsets.all(14),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        Text(
                                          o.spkNumber,
                                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppTheme.primary),
                                        ),
                                        const Spacer(),
                                        Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                          decoration: BoxDecoration(
                                            color: color.withValues(alpha: 0.12),
                                            borderRadius: BorderRadius.circular(20),
                                          ),
                                          child: Text(
                                            Formatters.spkStatusLabel(o.status),
                                            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: color),
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 6),
                                    Text(o.productName, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                                    Text(
                                      '${o.customerName}  •  ${o.productQty.round()} ${o.productUnit}  •  ${o.priority}',
                                      style: const TextStyle(fontSize: 13, color: AppTheme.textSecondary),
                                    ),
                                    if (o.specsNotes != null && o.specsNotes!.isNotEmpty) ...[
                                      const SizedBox(height: 4),
                                      Text(o.specsNotes!, style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary)),
                                    ],
                                    const Divider(height: 18),
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        Text(
                                          'Total: ${Formatters.rupiah(o.totalAmount)}',
                                          style: const TextStyle(fontWeight: FontWeight.w700),
                                        ),
                                        Text(
                                          o.remainingAmount > 0
                                              ? 'Sisa: ${Formatters.rupiah(o.remainingAmount)}'
                                              : 'LUNAS',
                                          style: TextStyle(
                                            fontWeight: FontWeight.w700,
                                            color: o.remainingAmount > 0 ? AppTheme.warning : AppTheme.success,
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
      ),
    );
  }
}
