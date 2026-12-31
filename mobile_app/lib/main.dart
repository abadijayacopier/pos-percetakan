import 'package:flutter/material.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'models/models.dart';
import 'screens/auth_screen.dart';
import 'screens/home_shell.dart';
import 'services/api_service.dart';
import 'services/session_store.dart';
import 'theme/app_theme.dart';
import 'widgets/update_dialog.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await initializeDateFormatting('id_ID', null);
  runApp(const PosPercetakanApp());
}

class PosPercetakanApp extends StatefulWidget {
  const PosPercetakanApp({super.key});

  @override
  State<PosPercetakanApp> createState() => _PosPercetakanAppState();
}

class _PosPercetakanAppState extends State<PosPercetakanApp> {
  final GlobalKey<NavigatorState> _navKey = GlobalKey<NavigatorState>();
  final SessionStore _store = SessionStore();
  late final ApiService _api = ApiService(_store);

  bool _bootstrapping = true;
  bool _updateChecked = false;
  ShopInfo? _shop;
  UserInfo? _user;

  @override
  void initState() {
    super.initState();
    _restoreSession();
  }

  Future<void> _restoreSession() async {
    final token = await _store.getToken();
    final shop = await _store.getShop();
    final user = await _store.getUser();
    if (mounted) {
      setState(() {
        if (token != null && shop != null && user != null) {
          _shop = shop;
          _user = user;
        }
        _bootstrapping = false;
      });
      if (!_updateChecked) {
        _updateChecked = true;
        WidgetsBinding.instance.addPostFrameCallback((_) {
          final ctx = _navKey.currentContext;
          if (ctx != null) {
            UpdateDialog.checkAndPrompt(ctx, silent: true);
          }
        });
      }
    }
  }

  Future<void> _logout() async {
    await _store.clearSession();
    if (mounted) {
      setState(() {
        _shop = null;
        _user = null;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      navigatorKey: _navKey,
      title: 'POS Percetakan',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      home: _bootstrapping
          ? const Scaffold(body: Center(child: CircularProgressIndicator()))
          : (_shop != null && _user != null)
              ? HomeShell(
                  api: _api,
                  shop: _shop!,
                  user: _user!,
                  onLogout: _logout,
                )
              : AuthScreen(
                  api: _api,
                  onAuthenticated: (shop, user) {
                    setState(() {
                      _shop = shop;
                      _user = user;
                    });
                  },
                ),
    );
  }
}
