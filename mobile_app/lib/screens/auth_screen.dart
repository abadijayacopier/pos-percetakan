import 'package:flutter/material.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import 'super_admin_screen.dart';

class AuthScreen extends StatefulWidget {
  final ApiService api;
  final void Function(ShopInfo shop, UserInfo user) onAuthenticated;

  const AuthScreen({
    super.key,
    required this.api,
    required this.onAuthenticated,
  });

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  bool _isRegister = false;
  bool _loading = false;
  bool _showServerOnLogin = false;
  String? _announcement;
  String? _error;
  String _serverUrl = '';

  final _shopCodeCtrl = TextEditingController();
  final _shopNameCtrl = TextEditingController();
  final _ownerNameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _usernameCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _loadPlatformConfig();
  }

  Future<void> _loadPlatformConfig() async {
    final url = await widget.api.store.getBaseUrl();
    if (mounted) setState(() => _serverUrl = url);
    try {
      final cfg = await widget.api.getPlatformConfig();
      if (mounted) {
        setState(() {
          _showServerOnLogin = cfg['showServerConfigOnLogin'] == true;
          final banner = cfg['announcementBanner']?.toString() ?? '';
          _announcement = banner.isEmpty ? null : banner;
        });
      }
    } catch (_) {
      // Keep default clean SaaS login (server config hidden) when offline
    }
  }

  @override
  void dispose() {
    _shopCodeCtrl.dispose();
    _shopNameCtrl.dispose();
    _ownerNameCtrl.dispose();
    _emailCtrl.dispose();
    _phoneCtrl.dispose();
    _usernameCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _editServerUrl() async {
    final ctrl = TextEditingController(text: _serverUrl);
    final saved = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Server API'),
        content: TextField(
          controller: ctrl,
          keyboardType: TextInputType.url,
          decoration: const InputDecoration(
            labelText: 'URL Server',
            hintText: 'https://abadijaya-flax.vercel.app',
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Batal')),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, ctrl.text.trim()),
            child: const Text('Simpan'),
          ),
        ],
      ),
    );
    ctrl.dispose();
    if (saved != null && saved.isNotEmpty) {
      await widget.api.store.setBaseUrl(saved);
      await _loadPlatformConfig();
    }
  }

  Future<void> _submit() async {
    setState(() {
      _loading = true;
      _error = null;
    });

    try {
      final result = _isRegister
          ? await widget.api.registerShop(
              shopName: _shopNameCtrl.text,
              shopCode: _shopCodeCtrl.text,
              ownerName: _ownerNameCtrl.text,
              email: _emailCtrl.text,
              phone: _phoneCtrl.text,
              username: _usernameCtrl.text,
              password: _passwordCtrl.text,
            )
          : await widget.api.login(
              shopCode: _shopCodeCtrl.text,
              username: _usernameCtrl.text,
              password: _passwordCtrl.text,
            );
      widget.onAuthenticated(result.shop, result.user);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _enterDemo() async {
    final result = await widget.api.enterDemoMode();
    widget.onAuthenticated(result.shop, result.user);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        children: [
                          Container(
                            width: 48,
                            height: 48,
                            decoration: BoxDecoration(
                              color: AppTheme.primary.withValues(alpha: 0.12),
                              borderRadius: BorderRadius.circular(14),
                            ),
                            child: const Icon(Icons.print_rounded, color: AppTheme.primary, size: 28),
                          ),
                          const SizedBox(width: 14),
                          const Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'POS Percetakan SaaS',
                                  style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
                                ),
                                Text(
                                  'Online & Offline • Sinkron Web & APK',
                                  style: TextStyle(fontSize: 12, color: AppTheme.textSecondary),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      if (_announcement != null) ...[
                        const SizedBox(height: 14),
                        Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: AppTheme.info.withValues(alpha: 0.1),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(
                            _announcement!,
                            style: const TextStyle(fontSize: 12, color: Color(0xFF075985)),
                          ),
                        ),
                      ],
                      const SizedBox(height: 18),
                      SegmentedButton<bool>(
                        segments: const [
                          ButtonSegment(value: false, label: Text('Masuk Toko')),
                          ButtonSegment(value: true, label: Text('Daftar Toko Baru')),
                        ],
                        selected: {_isRegister},
                        onSelectionChanged: (sel) {
                          setState(() {
                            _isRegister = sel.first;
                            _error = null;
                          });
                        },
                      ),
                      const SizedBox(height: 18),
                      if (_isRegister) ...[
                        TextField(
                          controller: _shopNameCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Nama Toko Percetakan',
                            prefixIcon: Icon(Icons.storefront_outlined),
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],
                      TextField(
                        controller: _shopCodeCtrl,
                        decoration: InputDecoration(
                          labelText: _isRegister ? 'Kode Toko (opsional, unik)' : 'Kode Toko',
                          hintText: 'contoh: abadi_jaya_copier',
                          prefixIcon: const Icon(Icons.storage_outlined),
                        ),
                      ),
                      const SizedBox(height: 12),
                      if (_isRegister) ...[
                        TextField(
                          controller: _ownerNameCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Nama Pemilik',
                            prefixIcon: Icon(Icons.person_outline),
                          ),
                        ),
                        const SizedBox(height: 12),
                        TextField(
                          controller: _emailCtrl,
                          keyboardType: TextInputType.emailAddress,
                          decoration: const InputDecoration(
                            labelText: 'Email Pemilik',
                            prefixIcon: Icon(Icons.email_outlined),
                          ),
                        ),
                        const SizedBox(height: 12),
                        TextField(
                          controller: _phoneCtrl,
                          keyboardType: TextInputType.phone,
                          decoration: const InputDecoration(
                            labelText: 'No. WhatsApp Toko (opsional)',
                            prefixIcon: Icon(Icons.phone_outlined),
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],
                      TextField(
                        controller: _usernameCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Username',
                          prefixIcon: Icon(Icons.badge_outlined),
                        ),
                      ),
                      const SizedBox(height: 12),
                      TextField(
                        controller: _passwordCtrl,
                        obscureText: true,
                        decoration: const InputDecoration(
                          labelText: 'Password',
                          prefixIcon: Icon(Icons.lock_outline),
                        ),
                      ),
                      if (_error != null) ...[
                        const SizedBox(height: 12),
                        Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: AppTheme.danger.withValues(alpha: 0.08),
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(color: AppTheme.danger.withValues(alpha: 0.3)),
                          ),
                          child: Text(
                            _error!,
                            style: const TextStyle(color: AppTheme.danger, fontSize: 13),
                          ),
                        ),
                      ],
                      const SizedBox(height: 18),
                      ElevatedButton(
                        onPressed: _loading ? null : _submit,
                        child: _loading
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                              )
                            : Text(_isRegister ? 'Buat Toko & Database Baru' : 'Masuk ke Kasir'),
                      ),
                      const SizedBox(height: 10),
                      OutlinedButton.icon(
                        onPressed: _loading ? null : _enterDemo,
                        icon: const Icon(Icons.play_circle_outline),
                        label: const Text('Coba Mode Demo (Offline)'),
                      ),
                      if (_showServerOnLogin) ...[
                        const Divider(height: 24),
                        InkWell(
                          onTap: _editServerUrl,
                          borderRadius: BorderRadius.circular(10),
                          child: Padding(
                            padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
                            child: Row(
                              children: [
                                const Icon(Icons.cloud_outlined, size: 18, color: AppTheme.textSecondary),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    _serverUrl,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary),
                                  ),
                                ),
                                const Text(
                                  'Ubah',
                                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppTheme.primary),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                      const SizedBox(height: 10),
                      TextButton.icon(
                        onPressed: () {
                          Navigator.push(
                            context,
                            MaterialPageRoute(builder: (_) => SuperAdminScreen(api: widget.api)),
                          ).then((_) => _loadPlatformConfig());
                        },
                        icon: const Icon(Icons.admin_panel_settings_outlined, size: 16),
                        label: const Text('Panel Pemilik Platform', style: TextStyle(fontSize: 12)),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
