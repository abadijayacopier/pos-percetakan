import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';

class TeamScreen extends StatefulWidget {
  final ApiService api;
  final String currentUserId;

  const TeamScreen({super.key, required this.api, required this.currentUserId});

  @override
  State<TeamScreen> createState() => _TeamScreenState();
}

class _TeamScreenState extends State<TeamScreen> {
  List<Map<String, dynamic>> _users = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final list = await widget.api.getUsers();
      if (mounted) setState(() => _users = list);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _roleLabel(String role) {
    switch (role) {
      case 'owner':
        return 'Pemilik Toko';
      case 'admin':
        return 'Admin Toko';
      case 'kasir':
        return 'Kasir';
      case 'desainer':
        return 'Desainer';
      case 'operator':
        return 'Operator Cetak';
      default:
        return role.toUpperCase();
    }
  }

  Future<void> _showAddUser() async {
    final nameCtrl = TextEditingController();
    final userCtrl = TextEditingController();
    final passCtrl = TextEditingController();
    String role = 'kasir';

    final ok = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) => Padding(
          padding: EdgeInsets.fromLTRB(20, 4, 20, MediaQuery.of(ctx).viewInsets.bottom + 20),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text('Tambah Staf & Hak Akses', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                const SizedBox(height: 12),
                TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Nama Lengkap')),
                const SizedBox(height: 10),
                TextField(controller: userCtrl, decoration: const InputDecoration(labelText: 'Username')),
                const SizedBox(height: 10),
                TextField(
                  controller: passCtrl,
                  obscureText: true,
                  decoration: const InputDecoration(labelText: 'Password (min. 6 karakter)'),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: role,
                  decoration: const InputDecoration(labelText: 'Role / Hak Akses'),
                  items: const [
                    DropdownMenuItem(value: 'kasir', child: Text('Kasir (Ringkasan, Kasir, SPK)')),
                    DropdownMenuItem(value: 'desainer', child: Text('Desainer (SPK, Katalog)')),
                    DropdownMenuItem(value: 'operator', child: Text('Operator Cetak (SPK, Katalog)')),
                    DropdownMenuItem(value: 'admin', child: Text('Admin Toko (Semua Menu)')),
                  ],
                  onChanged: (v) => setSheet(() => role = v ?? 'kasir'),
                ),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: () => Navigator.pop(ctx, true),
                  child: const Text('Simpan Staf'),
                ),
              ],
            ),
          ),
        ),
      ),
    );

    if (ok == true && nameCtrl.text.trim().isNotEmpty && userCtrl.text.trim().isNotEmpty) {
      try {
        await widget.api.createUser(
          name: nameCtrl.text.trim(),
          username: userCtrl.text.trim(),
          password: passCtrl.text,
          role: role,
        );
        await _load();
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(e.toString()), backgroundColor: AppTheme.danger),
          );
        }
      }
    }
    nameCtrl.dispose();
    userCtrl.dispose();
    passCtrl.dispose();
  }

  Future<void> _deleteUser(String id, String name) async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Hapus Staf'),
        content: Text('Yakin hapus akses untuk $name?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Batal')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppTheme.danger),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Hapus'),
          ),
        ],
      ),
    );
    if (confirm == true) {
      await widget.api.deleteUser(id);
      await _load();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Tim & Hak Akses'),
        actions: [IconButton(onPressed: _load, icon: const Icon(Icons.refresh_rounded))],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _showAddUser,
        backgroundColor: AppTheme.primary,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.person_add_alt_1_rounded),
        label: const Text('Tambah Staf'),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView.separated(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 88),
              itemCount: _users.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (_, idx) {
                final u = _users[idx];
                final id = u['id']?.toString() ?? '';
                final role = u['role']?.toString() ?? 'kasir';
                return Card(
                  child: ListTile(
                    leading: CircleAvatar(
                      backgroundColor: AppTheme.primary.withValues(alpha: 0.12),
                      child: const Icon(Icons.person_outline_rounded, color: AppTheme.primary),
                    ),
                    title: Text(u['name']?.toString() ?? '-', style: const TextStyle(fontWeight: FontWeight.w700)),
                    subtitle: Text('@${u['username'] ?? ''} • ${_roleLabel(role)}'),
                    trailing: id == widget.currentUserId
                        ? const Chip(label: Text('Anda', style: TextStyle(fontSize: 11)))
                        : IconButton(
                            icon: const Icon(Icons.delete_outline, color: AppTheme.danger),
                            onPressed: () => _deleteUser(id, u['name']?.toString() ?? ''),
                          ),
                  ),
                );
              },
            ),
    );
  }
}
