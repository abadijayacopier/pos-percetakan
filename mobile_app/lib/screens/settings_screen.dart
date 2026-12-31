import 'package:flutter/material.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../services/app_updater.dart';
import '../theme/app_theme.dart';
import '../widgets/update_dialog.dart';

class SettingsScreen extends StatefulWidget {
  final ApiService api;
  final ShopInfo shop;
  final UserInfo user;
  final VoidCallback onLogout;

  const SettingsScreen({
    super.key,
    required this.api,
    required this.shop,
    required this.user,
    required this.onLogout,
  });

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  String _serverUrl = '';
  String _appVersion = '-';
  bool _isDemo = false;
  String? _healthStatus;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final url = await widget.api.store.getBaseUrl();
    final demo = await widget.api.store.isDemoMode();
    final ver = await AppUpdater.getCurrentVersionLabel();
    if (mounted) {
      setState(() {
        _serverUrl = url;
        _isDemo = demo;
        _appVersion = ver;
      });
    }
  }

  Future<void> _testConnection() async {
    setState(() => _healthStatus = 'Memeriksa koneksi Vercel & Neon...');
    try {
      final res = await widget.api.checkHealth();
      setState(() => _healthStatus = 'Terhubung • Database: ${res['database']} (${res['isolation'] ?? 'ok'})');
    } catch (e) {
      setState(() => _healthStatus = 'Gagal terhubung: $e');
    }
  }

  Future<void> _editServerUrl() async {
    final ctrl = TextEditingController(text: _serverUrl);
    final saved = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('URL Server Vercel'),
        content: TextField(
          controller: ctrl,
          keyboardType: TextInputType.url,
          decoration: const InputDecoration(hintText: 'https://nama-project.vercel.app'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Batal')),
          FilledButton(onPressed: () => Navigator.pop(ctx, ctrl.text.trim()), child: const Text('Simpan')),
        ],
      ),
    );
    ctrl.dispose();
    if (saved != null && saved.isNotEmpty) {
      await widget.api.store.setBaseUrl(saved);
      await _load();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Akun & Koneksi SaaS')),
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
                            Text('${widget.user.name} (${widget.user.role})',
                                style: const TextStyle(color: AppTheme.textSecondary, fontSize: 13)),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const Divider(height: 24),
                  _InfoRow(label: 'Kode Toko', value: widget.shop.shopCode),
                  _InfoRow(label: 'Schema Database Neon', value: widget.shop.schemaName),
                  _InfoRow(label: 'Mode', value: _isDemo ? 'Demo Offline' : 'SaaS Cloud (Vercel + Neon)'),
                  _InfoRow(label: 'Paket', value: widget.shop.subscriptionPlan.toUpperCase()),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          Card(
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.cloud_outlined, color: AppTheme.primary),
                  title: const Text('Server API Vercel'),
                  subtitle: Text(_serverUrl),
                  trailing: TextButton(onPressed: _editServerUrl, child: const Text('Ubah')),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.monitor_heart_outlined, color: AppTheme.success),
                  title: const Text('Cek Koneksi Vercel & Neon'),
                  subtitle: Text(_healthStatus ?? 'Ketuk untuk memverifikasi /api/health'),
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
