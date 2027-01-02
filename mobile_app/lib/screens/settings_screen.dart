import 'package:flutter/material.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../services/app_updater.dart';
import '../theme/app_theme.dart';
import '../widgets/update_dialog.dart';
import 'team_screen.dart';

class SettingsScreen extends StatefulWidget {
  final ApiService api;
  final ShopInfo shop;
  final UserInfo user;
  final VoidCallback onLogout;
  final VoidCallback? onSyncComplete;

  const SettingsScreen({
    super.key,
    required this.api,
    required this.shop,
    required this.user,
    required this.onLogout,
    this.onSyncComplete,
  });

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  String _appVersion = '-';
  bool _isDemo = false;
  int _pendingSync = 0;
  bool _syncing = false;
  String? _healthStatus;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final demo = await widget.api.store.isDemoMode();
    final ver = await AppUpdater.getCurrentVersionLabel();
    final pending = await widget.api.offlineStore.getPendingCount();
    if (mounted) {
      setState(() {
        _isDemo = demo;
        _appVersion = ver;
        _pendingSync = pending;
      });
    }
  }

  Future<void> _testConnection() async {
    setState(() => _healthStatus = 'Memeriksa koneksi server...');
    try {
      final res = await widget.api.checkHealth();
      setState(() => _healthStatus = 'Online • Database: ${res['database']} (${res['isolation'] ?? 'ok'})');
    } catch (e) {
      setState(() => _healthStatus = 'Offline / gagal terhubung: $e');
    }
  }

  Future<void> _syncNow() async {
    setState(() => _syncing = true);
    try {
      final res = await widget.api.syncPendingQueue();
      if (mounted) {
        setState(() => _pendingSync = res.remaining);
        widget.onSyncComplete?.call();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              res.synced > 0
                  ? '${res.synced} data offline berhasil disinkronkan ke server!'
                  : (res.remaining > 0 ? 'Belum terhubung (${res.remaining} tertunda).' : 'Semua data sudah sinkron.'),
            ),
            backgroundColor: res.remaining == 0 ? AppTheme.success : AppTheme.warning,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _syncing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final role = widget.user.role.toLowerCase();
    final canManageTeam = role == 'owner' || role == 'admin';

    return Scaffold(
      appBar: AppBar(title: const Text('Akun & Sinkronisasi')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const CircleAvatar(
                        radius: 24,
                        backgroundColor: Color(0xFFE8F2FD),
                        child: Icon(Icons.storefront_rounded, color: AppTheme.primary),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(widget.shop.name, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                            Text(
                              '${widget.user.name} (${widget.user.role.toUpperCase()})',
                              style: const TextStyle(color: AppTheme.textSecondary, fontSize: 13),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const Divider(height: 24),
                  _InfoRow(label: 'Kode Toko', value: widget.shop.shopCode),
                  _InfoRow(label: 'Schema Database', value: widget.shop.schemaName),
                  _InfoRow(label: 'Mode', value: _isDemo ? 'Demo Offline' : 'SaaS Cloud (Online & Offline)'),
                  _InfoRow(label: 'Paket', value: widget.shop.subscriptionPlan.toUpperCase()),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          Card(
            child: Column(
              children: [
                if (canManageTeam) ...[
                  ListTile(
                    leading: const Icon(Icons.groups_rounded, color: AppTheme.primary),
                    title: const Text('Tim & Hak Akses'),
                    subtitle: const Text('Kelola kasir, desainer, operator & admin toko'),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => TeamScreen(api: widget.api, currentUserId: widget.user.id),
                      ),
                    ),
                  ),
                  const Divider(height: 1),
                ],
                ListTile(
                  leading: Icon(
                    Icons.sync_rounded,
                    color: _pendingSync > 0 ? AppTheme.warning : AppTheme.success,
                  ),
                  title: const Text('Sinkronkan Data Offline'),
                  subtitle: Text(
                    _pendingSync > 0
                        ? '$_pendingSync transaksi/SPK menunggu dikirim ke server'
                        : 'Semua data sudah tersinkron dengan server',
                  ),
                  trailing: _syncing
                      ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                      : null,
                  onTap: _syncing ? null : _syncNow,
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.monitor_heart_outlined, color: AppTheme.success),
                  title: const Text('Cek Status Koneksi'),
                  subtitle: Text(_healthStatus ?? 'Ketuk untuk memverifikasi server'),
                  onTap: _testConnection,
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.system_update_rounded, color: AppTheme.info),
                  title: const Text('Cek Update Aplikasi'),
                  subtitle: Text('Versi terpasang: $_appVersion'),
                  onTap: () => UpdateDialog.checkAndPrompt(context, silent: false),
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          OutlinedButton.icon(
            onPressed: widget.onLogout,
            style: OutlinedButton.styleFrom(
              foregroundColor: AppTheme.danger,
              side: const BorderSide(color: AppTheme.danger),
            ),
            icon: const Icon(Icons.logout_rounded),
            label: const Text('Keluar / Ganti Toko'),
          ),
        ],
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  final String label;
  final String value;
  const _InfoRow({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(color: AppTheme.textSecondary, fontSize: 13)),
          Flexible(
            child: Text(
              value,
              textAlign: TextAlign.end,
              style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
            ),
          ),
        ],
      ),
    );
  }
}
