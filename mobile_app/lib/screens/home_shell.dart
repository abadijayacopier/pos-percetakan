import 'package:flutter/material.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import 'dashboard_screen.dart';
import 'pos_screen.dart';
import 'products_screen.dart';
import 'settings_screen.dart';
import 'spk_screen.dart';
import 'team_screen.dart';

class _NavItem {
  final String key;
  final IconData icon;
  final IconData activeIcon;
  final String label;
  final Widget page;

  const _NavItem({
    required this.key,
    required this.icon,
    required this.activeIcon,
    required this.label,
    required this.page,
  });
}

class HomeShell extends StatefulWidget {
  final ApiService api;
  final ShopInfo shop;
  final UserInfo user;
  final VoidCallback onLogout;

  const HomeShell({
    super.key,
    required this.api,
    required this.shop,
    required this.user,
    required this.onLogout,
  });

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _selectedIndex = 0;
  int _pendingSync = 0;
  bool _syncing = false;

  @override
  void initState() {
    super.initState();
    _checkPendingSync();
  }

  Future<void> _checkPendingSync() async {
    final count = await widget.api.offlineStore.getPendingCount();
    if (mounted) setState(() => _pendingSync = count);
  }

  Future<void> _runSync() async {
    if (_syncing) return;
    setState(() => _syncing = true);
    try {
      final res = await widget.api.syncPendingQueue();
      if (mounted) {
        setState(() => _pendingSync = res.remaining);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              res.synced > 0
                  ? '${res.synced} data offline berhasil disinkronkan!'
                  : (res.remaining > 0 ? 'Masih offline (${res.remaining} antrian tertunda).' : 'Semua data sudah sinkron.'),
            ),
            backgroundColor: res.remaining == 0 ? AppTheme.success : AppTheme.warning,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _syncing = false);
    }
  }

  List<_NavItem> _buildRoleMenus(bool isTablet) {
    final role = widget.user.role.toLowerCase();
    final isManager = role == 'owner' || role == 'admin';
    final isKasir = role == 'kasir';

    void goByKey(String key) {
      final items = _buildRoleMenus(isTablet);
      final idx = items.indexWhere((i) => i.key == key);
      if (idx != -1 && mounted) setState(() => _selectedIndex = idx);
    }

    final all = <_NavItem>[
      if (isManager || isKasir)
        _NavItem(
          key: 'dashboard',
          icon: Icons.dashboard_outlined,
          activeIcon: Icons.dashboard_rounded,
          label: 'Ringkasan',
          page: DashboardScreen(
            api: widget.api,
            shop: widget.shop,
            onNavigate: (idx) {
              if (idx == 1) goByKey('pos');
              if (idx == 2) goByKey('spk');
            },
          ),
        ),
      if (isManager || isKasir)
        _NavItem(
          key: 'pos',
          icon: Icons.point_of_sale_outlined,
          activeIcon: Icons.point_of_sale_rounded,
          label: 'Kasir',
          page: PosScreen(api: widget.api, shop: widget.shop),
        ),
      _NavItem(
        key: 'spk',
        icon: Icons.assignment_outlined,
        activeIcon: Icons.assignment_rounded,
        label: 'SPK',
        page: SpkScreen(api: widget.api),
      ),
      if (isManager || role == 'desainer' || role == 'operator')
        _NavItem(
          key: 'products',
          icon: Icons.inventory_2_outlined,
          activeIcon: Icons.inventory_2_rounded,
          label: 'Produk',
          page: ProductsScreen(api: widget.api, canEdit: isManager),
        ),
      if (isManager && isTablet)
        _NavItem(
          key: 'team',
          icon: Icons.groups_outlined,
          activeIcon: Icons.groups_rounded,
          label: 'Tim',
          page: TeamScreen(api: widget.api, currentUserId: widget.user.id),
        ),
      _NavItem(
        key: 'account',
        icon: Icons.settings_outlined,
        activeIcon: Icons.settings_rounded,
        label: 'Akun',
        page: SettingsScreen(
          api: widget.api,
          shop: widget.shop,
          user: widget.user,
          onLogout: widget.onLogout,
          onSyncComplete: _checkPendingSync,
        ),
      ),
    ];

    return all;
  }

  @override
  Widget build(BuildContext context) {
    final isTablet = MediaQuery.sizeOf(context).width >= 768;
    final items = _buildRoleMenus(isTablet);
    if (_selectedIndex >= items.length) _selectedIndex = 0;

    final body = Column(
      children: [
        if (_pendingSync > 0)
          Material(
            color: AppTheme.warning.withValues(alpha: 0.16),
            child: SafeArea(
              bottom: false,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                child: Row(
                  children: [
                    const Icon(Icons.cloud_off_rounded, size: 16, color: Color(0xFF92400E)),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        '$_pendingSync transaksi/SPK menunggu sinkronisasi offline',
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF92400E)),
                      ),
                    ),
                    TextButton(
                      onPressed: _syncing ? null : _runSync,
                      child: Text(_syncing ? 'Sinkron...' : 'Sinkron'),
                    ),
                  ],
                ),
              ),
            ),
          ),
        Expanded(
          child: IndexedStack(
            index: _selectedIndex,
            children: items.map((e) => e.page).toList(),
          ),
        ),
      ],
    );

    if (isTablet) {
      return Scaffold(
        body: Row(
          children: [
            NavigationRail(
              selectedIndex: _selectedIndex,
              onDestinationSelected: (idx) {
                setState(() => _selectedIndex = idx);
                _checkPendingSync();
              },
              labelType: NavigationRailLabelType.all,
              leading: const Padding(
                padding: EdgeInsets.symmetric(vertical: 16),
                child: Icon(Icons.print_rounded, size: 30, color: AppTheme.primary),
              ),
              destinations: items
                  .map(
                    (d) => NavigationRailDestination(
                      icon: Icon(d.icon),
                      selectedIcon: Icon(d.activeIcon),
                      label: Text(d.label),
                    ),
                  )
                  .toList(),
            ),
            const VerticalDivider(width: 1),
            Expanded(child: body),
          ],
        ),
      );
    }

    return Scaffold(
      body: body,
      bottomNavigationBar: NavigationBar(
        selectedIndex: _selectedIndex,
        onDestinationSelected: (idx) {
          setState(() => _selectedIndex = idx);
          _checkPendingSync();
        },
        destinations: items
            .map(
              (d) => NavigationDestination(
                icon: Icon(d.icon),
                selectedIcon: Icon(d.activeIcon),
                label: d.label,
              ),
            )
            .toList(),
      ),
    );
  }
}
