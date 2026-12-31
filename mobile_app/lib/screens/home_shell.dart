import 'package:flutter/material.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import 'dashboard_screen.dart';
import 'pos_screen.dart';
import 'products_screen.dart';
import 'settings_screen.dart';
import 'spk_screen.dart';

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

  @override
  Widget build(BuildContext context) {
    final isTablet = MediaQuery.sizeOf(context).width >= 768;

    final pages = [
      DashboardScreen(
        api: widget.api,
        shop: widget.shop,
        onNavigate: (idx) => setState(() => _selectedIndex = idx),
      ),
      PosScreen(api: widget.api, shop: widget.shop),
      SpkScreen(api: widget.api),
      ProductsScreen(api: widget.api),
      SettingsScreen(
        api: widget.api,
        shop: widget.shop,
        user: widget.user,
        onLogout: widget.onLogout,
      ),
    ];

    const destinations = [
      (icon: Icons.dashboard_outlined, active: Icons.dashboard_rounded, label: 'Ringkasan'),
      (icon: Icons.point_of_sale_outlined, active: Icons.point_of_sale_rounded, label: 'Kasir'),
      (icon: Icons.assignment_outlined, active: Icons.assignment_rounded, label: 'SPK'),
      (icon: Icons.inventory_2_outlined, active: Icons.inventory_2_rounded, label: 'Produk'),
      (icon: Icons.settings_outlined, active: Icons.settings_rounded, label: 'Akun'),
    ];

    if (isTablet) {
      return Scaffold(
        body: Row(
          children: [
            NavigationRail(
              selectedIndex: _selectedIndex,
              onDestinationSelected: (idx) => setState(() => _selectedIndex = idx),
              labelType: NavigationRailLabelType.all,
              leading: const Padding(
                padding: EdgeInsets.symmetric(vertical: 16),
                child: Icon(Icons.print_rounded, size: 30, color: Color(0xFF137FEC)),
              ),
              destinations: destinations
                  .map(
                    (d) => NavigationRailDestination(
                      icon: Icon(d.icon),
                      selectedIcon: Icon(d.active),
                      label: Text(d.label),
                    ),
                  )
                  .toList(),
            ),
            const VerticalDivider(width: 1),
            Expanded(child: IndexedStack(index: _selectedIndex, children: pages)),
          ],
        ),
      );
    }

    return Scaffold(
      body: IndexedStack(index: _selectedIndex, children: pages),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _selectedIndex,
        onDestinationSelected: (idx) => setState(() => _selectedIndex = idx),
        destinations: destinations
            .map(
              (d) => NavigationDestination(
                icon: Icon(d.icon),
                selectedIcon: Icon(d.active),
                label: d.label,
              ),
            )
            .toList(),
      ),
    );
  }
}
