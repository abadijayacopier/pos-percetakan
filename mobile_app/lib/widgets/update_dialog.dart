import 'dart:io';
import 'package:flutter/material.dart';
import '../services/app_updater.dart';
import '../theme/app_theme.dart';

class UpdateDialog extends StatefulWidget {
  final AppUpdateInfo update;

  const UpdateDialog({super.key, required this.update});

  static Future<void> checkAndPrompt(
    BuildContext context, {
    bool silent = true,
  }) async {
    if (!Platform.isAndroid) {
      if (!silent && context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Auto-update APK hanya tersedia di Android.')),
        );
      }
      return;
    }

    try {
      final update = await AppUpdater.checkForUpdate();
      if (!context.mounted) return;

      if (update == null) {
        if (!silent) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Aplikasi sudah menggunakan versi terbaru.')),
          );
        }
        return;
      }

      await showDialog<void>(
        context: context,
        barrierDismissible: false,
        builder: (_) => UpdateDialog(update: update),
      );
    } catch (e) {
      if (!silent && context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Gagal cek update: $e')),
        );
      }
    }
  }

  @override
  State<UpdateDialog> createState() => _UpdateDialogState();
}

class _UpdateDialogState extends State<UpdateDialog> {
  bool _downloading = false;
  bool _downloaded = false;
  String? _downloadedPath;
  String? _error;
  int _received = 0;
  int _total = 0;

  double? get _progress => _total > 0 ? (_received / _total).clamp(0.0, 1.0) : null;

  String _formatMb(int bytes) => (bytes / (1024 * 1024)).toStringAsFixed(1);

  Future<void> _startDownloadAndInstall() async {
    setState(() {
      _downloading = true;
      _error = null;
      _received = 0;
      _total = widget.update.fileSizeBytes;
    });

    try {
      final path = await AppUpdater.downloadApk(
        update: widget.update,
        onProgress: (received, total) {
          if (!mounted) return;
          setState(() {
            _received = received;
            if (total > 0) _total = total;
          });
        },
      );

      if (!mounted) return;
      setState(() {
        _downloading = false;
        _downloaded = true;
        _downloadedPath = path;
      });

      await _triggerInstall(path);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _downloading = false;
        _error = 'Download gagal: $e';
      });
    }
  }

  Future<void> _triggerInstall(String path) async {
    final result = await AppUpdater.installApk(path);
    if (!mounted) return;
    if (result.type.name != 'done') {
      setState(() {
        _error =
            'Tidak bisa membuka installer (${result.message}). Pastikan izin "Install aplikasi tidak dikenal" diaktifkan.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final notes = widget.update.releaseNotes.isEmpty
        ? 'Perbaikan performa, stabilitas, dan pembaruan fitur terbaru.'
        : widget.update.releaseNotes;
    final percentText = _progress != null ? '${(_progress! * 100).round()}%' : '...';

    return AlertDialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
      title: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: AppTheme.primary.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(10),
            ),
            child: const Icon(Icons.system_update_rounded, color: AppTheme.primary),
          ),
          const SizedBox(width: 12),
          const Expanded(
            child: Text('Update Tersedia', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
          ),
        ],
      ),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: AppTheme.surfaceBg,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppTheme.border),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Versi saat ini: ${widget.update.displayCurrentVersion}',
                  style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary),
                ),
                const SizedBox(height: 2),
                Text(
                  'Versi baru: ${widget.update.displayNewVersion}',
                  style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: AppTheme.primary),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Text(
            notes,
            maxLines: 6,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 13, color: AppTheme.textPrimary),
          ),
          if (_downloading) ...[
            const SizedBox(height: 16),
            LinearProgressIndicator(
              value: _progress,
              minHeight: 8,
              borderRadius: BorderRadius.circular(6),
            ),
            const SizedBox(height: 8),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Mengunduh... $percentText',
                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                ),
                Text(
                  _total > 0 ? '${_formatMb(_received)} / ${_formatMb(_total)} MB' : '${_formatMb(_received)} MB',
                  style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary),
                ),
              ],
            ),
          ],
          if (_downloaded && !_downloading) ...[
            const SizedBox(height: 12),
            const Row(
              children: [
                Icon(Icons.check_circle_rounded, color: AppTheme.success, size: 18),
                SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Download selesai. Ketuk Install untuk menimpa versi lama.',
                    style: TextStyle(fontSize: 12, color: AppTheme.success, fontWeight: FontWeight.w600),
                  ),
                ),
              ],
            ),
          ],
          if (_error != null) ...[
            const SizedBox(height: 12),
            Text(
              _error!,
              style: const TextStyle(fontSize: 12, color: AppTheme.danger),
            ),
          ],
        ],
      ),
      actions: [
        if (!_downloading)
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Nanti'),
          ),
        if (_downloaded && _downloadedPath != null)
          FilledButton.icon(
            onPressed: () => _triggerInstall(_downloadedPath!),
            icon: const Icon(Icons.install_mobile_rounded, size: 18),
            label: const Text('Install Sekarang'),
          )
        else
          FilledButton.icon(
            onPressed: _downloading ? null : _startDownloadAndInstall,
            icon: Icon(
              _downloading ? Icons.downloading_rounded : Icons.download_rounded,
              size: 18,
            ),
            label: Text(_downloading ? 'Mengunduh...' : 'Update Sekarang'),
          ),
      ],
    );
  }
}
