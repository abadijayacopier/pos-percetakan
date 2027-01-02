import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import '../utils/formatters.dart';

class SuperAdminScreen extends StatefulWidget {
  final ApiService api;

  const SuperAdminScreen({super.key, required this.api});

  @override
  State<SuperAdminScreen> createState() => _SuperAdminScreenState();
}

class _SuperAdminScreenState extends State<SuperAdminScreen> {
  bool _loading = true;
  bool _loggedIn = false;
  int _tab = 0;

  final _emailCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  String? _authError;

  Map<String, dynamic> _stats = {};
  List<Map<String, dynamic>> _shops = [];
  Map<String, dynamic> _settings = {};

  final _serverCtrl = TextEditingController();
  final _vpsCtrl = TextEditingController();
  final _bannerCtrl = TextEditingController();
  String _mode = 'cloud_saas';
  bool _showServerOnLogin = false;

  @override
  void initState() {
    super.initState();
    _init();
  }

  @override
  void dispose() {
    _emailCtrl.dispose();
    _passCtrl.dispose();
    _serverCtrl.dispose();
    _vpsCtrl.dispose();
    _bannerCtrl.dispose();
    super.dispose();
  }

  Future<void> _init() async {
    final token = await widget.api.store.getSuperAdminToken();
    if (token != null && token.isNotEmpty) {
      _loggedIn = true;
      await _loadData();
    } else {
      final url = await widget.api.store.getBaseUrl();
      _serverCtrl.text = url;
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _loadData() async {
    setState(() => _loading = true);
    try {
      final stats = await widget.api.getSuperAdminStats();
      final shops = await widget.api.getSuperAdminShops();
      final settings = await widget.api.getSuperAdminSettings();
      if (mounted) {
        setState(() {
          _stats = stats;
          _shops = shops;
          _settings = settings;
          _mode = settings['deploymentMode']?.toString() ?? 'cloud_saas';
          _serverCtrl.text = settings['apiBaseUrl']?.toString() ?? '';
          _vpsCtrl.text = settings['vpsBaseUrl']?.toString() ?? '';
          _bannerCtrl.text = settings['announcementBanner']?.toString() ?? '';
          _showServerOnLogin = settings['showServerConfigOnLogin'] == true;
        });
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _login() async {
    setState(() {
      _loading = true;
      _authError = null;
    });
    try {
      await widget.api.superAdminLogin(email: _emailCtrl.text, password: _passCtrl.text);
      _loggedIn = true;
      await _loadData();
    } catch (e) {
      setState(() => _authError = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _saveSettings() async {
    try {
      final saved = await widget.api.saveSuperAdminSettings({
        'deploymentMode': _mode,
        'apiBaseUrl': _serverCtrl.text.trim(),
        'vpsBaseUrl': _vpsCtrl.text.trim(),
        'showServerConfigOnLogin': _showServerOnLogin,
        'announcementBanner': _bannerCtrl.text.trim(),
      });
      final activeUrl = saved['activeApiUrl']?.toString() ?? _serverCtrl.text.trim();
      if (activeUrl.isNotEmpty) {
        await widget.api.store.setBaseUrl(activeUrl);
      }
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Pengaturan server & platform berhasil disimpan!'),
            backgroundColor: AppTheme.success,
          ),
        );
      }
      await _loadData();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString()), backgroundColor: AppTheme.danger),
        );
      }
    }
  }

  Future<void> _logout() async {
    await widget.api.store.clearSuperAdminSession();
    if (mounted) setState(() => _loggedIn = false);
  }

  @override
  Widget build(BuildContext context) {
    if (!_loggedIn) {
      return Scaffold(
        appBar: AppBar(title: const Text('Pemilik Platform')),
        body: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(22),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const Text(
                        'Panel Admin Platform',
                        style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
                      ),
                      const SizedBox(height: 4),
                      const Text(
                        'Kelola semua toko SaaS, langganan, dan mode server (Cloud/VPS).',
                        style: TextStyle(fontSize: 12, color: AppTheme.textSecondary),
                      ),
                      const SizedBox(height: 16),
                      TextField(
                        controller: _emailCtrl,
                        keyboardType: TextInputType.emailAddress,
                        decoration: const InputDecoration(labelText: 'Email Super Admin'),
                      ),
                      const SizedBox(height: 12),
                      TextField(
                        controller: _passCtrl,
                        obscureText: true,
                        decoration: const InputDecoration(labelText: 'Password'),
                      ),
                      if (_authError != null) ...[
                        const SizedBox(height: 10),
                        Text(_authError!, style: const TextStyle(color: AppTheme.danger, fontSize: 13)),
                      ],
                      const SizedBox(height: 16),
                      ElevatedButton(
                        onPressed: _loading ? null : _login,
                        child: _loading
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                              )
                            : const Text('Masuk Panel Admin'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text('Panel Pemilik Platform'),
        actions: [
          IconButton(onPressed: _loadData, icon: const Icon(Icons.refresh_rounded)),
          IconButton(onPressed: _logout, icon: const Icon(Icons.logout_rounded)),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                  child: SegmentedButton<int>(
                    segments: const [
                      ButtonSegment(value: 0, label: Text('Toko SaaS')),
                      ButtonSegment(value: 1, label: Text('Server & VPS')),
                    ],
                    selected: {_tab},
                    onSelectionChanged: (sel) => setState(() => _tab = sel.first),
                  ),
                ),
                Expanded(
                  child: _tab == 0 ? _buildShopsTab() : _buildSettingsTab(),
                ),
              ],
            ),
    );
  }

  Widget _buildShopsTab() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            Expanded(
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Total Toko', style: TextStyle(fontSize: 12, color: AppTheme.textSecondary)),
                      Text('${_stats['totalShops'] ?? 0}', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Toko Aktif', style: TextStyle(fontSize: 12, color: AppTheme.textSecondary)),
                      Text(
                        '${_stats['activeShops'] ?? 0}',
                        style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: AppTheme.success),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Pendapatan Langganan', style: TextStyle(color: AppTheme.textSecondary)),
                Text(
                  Formatters.rupiah((_stats['totalRevenue'] as num?) ?? 0),
                  style: const TextStyle(fontWeight: FontWeight.w800, color: AppTheme.primary, fontSize: 16),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        ..._shops.map((s) {
          final status = s['subscriptionStatus']?.toString() ?? 'active';
          final isActive = status == 'active';
          return Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(s['name']?.toString() ?? '-', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                        ),
                        Chip(
                          label: Text(status.toUpperCase(), style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w700)),
                          visualDensity: VisualDensity.compact,
                        ),
                      ],
                    ),
                    Text('${s['shopCode']} • ${s['schemaName']}', style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary)),
                    Text('Paket: ${(s['subscriptionPlan'] ?? 'trial').toString().toUpperCase()}', style: const TextStyle(fontSize: 12)),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        FilledButton.tonal(
                          onPressed: () async {
                            await widget.api.updateSuperAdminShopStatus(
                              id: s['id'].toString(),
                              status: 'active',
                              extendMonths: 1,
                            );
                            await _loadData();
                          },
                          child: const Text('+1 Bulan'),
                        ),
                        const SizedBox(width: 8),
                        OutlinedButton(
                          onPressed: () async {
                            await widget.api.updateSuperAdminShopStatus(
                              id: s['id'].toString(),
                              status: isActive ? 'suspended' : 'active',
                            );
                            await _loadData();
                          },
                          style: OutlinedButton.styleFrom(
                            foregroundColor: isActive ? AppTheme.danger : AppTheme.success,
                            side: BorderSide(color: isActive ? AppTheme.danger : AppTheme.success),
                            minimumSize: const Size(0, 40),
                          ),
                          child: Text(isActive ? 'Suspend' : 'Aktifkan'),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          );
        }),
      ],
    );
  }

  Widget _buildSettingsTab() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text('Konfigurasi Server (Cloud / VPS)', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: _mode,
                  decoration: const InputDecoration(labelText: 'Mode Deployment Server'),
                  items: const [
                    DropdownMenuItem(value: 'cloud_saas', child: Text('Cloud SaaS (Vercel + Neon)')),
                    DropdownMenuItem(value: 'vps', child: Text('VPS / Self-Hosted Server')),
                  ],
                  onChanged: (v) => setState(() => _mode = v ?? 'cloud_saas'),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _serverCtrl,
                  decoration: const InputDecoration(labelText: 'URL API Cloud SaaS (Vercel)'),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _vpsCtrl,
                  decoration: const InputDecoration(
                    labelText: 'URL Server VPS (jika mode VPS aktif)',
                    hintText: 'https://api.domain-vps.com',
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _bannerCtrl,
                  decoration: const InputDecoration(labelText: 'Banner Pengumuman Login'),
                ),
                SwitchListTile(
                  value: _showServerOnLogin,
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Tampilkan pilihan server di login pelanggan'),
                  subtitle: Text(
                    _settings.isEmpty ? 'Default nonaktif agar login SaaS rapi' : 'Aktif: ${_showServerOnLogin ? "Ya" : "Tidak"}',
                    style: const TextStyle(fontSize: 12),
                  ),
                  onChanged: (v) => setState(() => _showServerOnLogin = v),
                ),
                const SizedBox(height: 12),
                ElevatedButton(
                  onPressed: _saveSettings,
                  child: const Text('Simpan Pengaturan Server'),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
