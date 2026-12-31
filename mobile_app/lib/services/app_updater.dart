import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:open_filex/open_filex.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:path_provider/path_provider.dart';

class AppUpdateInfo {
  final String tagName;
  final String versionName;
  final int buildNumber;
  final String releaseNotes;
  final String downloadUrl;
  final int fileSizeBytes;
  final String currentVersion;
  final int currentBuild;

  const AppUpdateInfo({
    required this.tagName,
    required this.versionName,
    required this.buildNumber,
    required this.releaseNotes,
    required this.downloadUrl,
    required this.fileSizeBytes,
    required this.currentVersion,
    required this.currentBuild,
  });

  String get displayNewVersion =>
      buildNumber > 0 ? 'v$versionName (build $buildNumber)' : 'v$versionName';

  String get displayCurrentVersion =>
      currentBuild > 0 ? 'v$currentVersion (build $currentBuild)' : 'v$currentVersion';
}

class AppUpdater {
  static const String repoOwner = 'abadijayacopier';
  static const String repoName = 'pos-percetakan';
  static const String tagPrefix = 'mobile-v';

  /// Parses tags like `mobile-v1.0.0-b12`, `mobile-v1.2.3+5`, or `mobile-v1.2.3`.
  static ({String versionName, int buildNumber}) parseReleaseTag(String tag) {
    var cleaned = tag.trim();
    if (cleaned.startsWith(tagPrefix)) {
      cleaned = cleaned.substring(tagPrefix.length);
    } else if (cleaned.startsWith('v')) {
      cleaned = cleaned.substring(1);
    }

    int build = 0;
    final bMatch = RegExp(r'^(.*?)(?:-b|\+)(\d+)$').firstMatch(cleaned);
    if (bMatch != null) {
      cleaned = bMatch.group(1) ?? cleaned;
      build = int.tryParse(bMatch.group(2) ?? '0') ?? 0;
    }

    return (versionName: cleaned, buildNumber: build);
  }

  /// Returns true if remote `(version, build)` is newer than local `(version, build)`.
  static bool isNewerVersion({
    required String remoteVersion,
    required int remoteBuild,
    required String currentVersion,
    required int currentBuild,
  }) {
    final rParts = remoteVersion.split('.').map((e) => int.tryParse(e) ?? 0).toList();
    final cParts = currentVersion.split('.').map((e) => int.tryParse(e) ?? 0).toList();
    final len = rParts.length > cParts.length ? rParts.length : cParts.length;

    for (var i = 0; i < len; i++) {
      final r = i < rParts.length ? rParts[i] : 0;
      final c = i < cParts.length ? cParts[i] : 0;
      if (r != c) return r > c;
    }

    return remoteBuild > currentBuild;
  }

  static Future<String> getCurrentVersionLabel() async {
    final info = await PackageInfo.fromPlatform();
    final build = int.tryParse(info.buildNumber) ?? 0;
    return build > 0 ? 'v${info.version} (build $build)' : 'v${info.version}';
  }

  /// Checks GitHub Releases API for the newest `mobile-v*` release with an `.apk` asset.
  static Future<AppUpdateInfo?> checkForUpdate() async {
    final info = await PackageInfo.fromPlatform();
    final currentVersion = info.version;
    final currentBuild = int.tryParse(info.buildNumber) ?? 0;

    final uri = Uri.parse(
      'https://api.github.com/repos/$repoOwner/$repoName/releases?per_page=15',
    );
    final res = await http.get(
      uri,
      headers: const {'Accept': 'application/vnd.github+json'},
    ).timeout(const Duration(seconds: 15));

    if (res.statusCode != 200) {
      throw HttpException('Gagal memeriksa update (HTTP ${res.statusCode}).');
    }

    final releases = jsonDecode(res.body) as List<dynamic>;
    for (final raw in releases) {
      if (raw is! Map) continue;
      final isDraft = raw['draft'] == true;
      final isPrerelease = raw['prerelease'] == true;
      final tagName = raw['tag_name']?.toString() ?? '';
      if (isDraft || isPrerelease || !tagName.startsWith(tagPrefix)) continue;

      final assets = raw['assets'] as List<dynamic>? ?? [];
      Map<dynamic, dynamic>? apkAsset;
      for (final a in assets) {
        if (a is Map && (a['name']?.toString().toLowerCase().endsWith('.apk') ?? false)) {
          apkAsset = a;
          break;
        }
      }
      if (apkAsset == null) continue;

      final parsed = parseReleaseTag(tagName);
      final isNewer = isNewerVersion(
        remoteVersion: parsed.versionName,
        remoteBuild: parsed.buildNumber,
        currentVersion: currentVersion,
        currentBuild: currentBuild,
      );

      if (!isNewer) return null;

      return AppUpdateInfo(
        tagName: tagName,
        versionName: parsed.versionName,
        buildNumber: parsed.buildNumber,
        releaseNotes: (raw['body']?.toString() ?? '').trim(),
        downloadUrl: apkAsset['browser_download_url']?.toString() ?? '',
        fileSizeBytes: (apkAsset['size'] as num?)?.toInt() ?? 0,
        currentVersion: currentVersion,
        currentBuild: currentBuild,
      );
    }

    return null;
  }

  /// Streams APK download with live progress callback and returns saved file path.
  static Future<String> downloadApk({
    required AppUpdateInfo update,
    required void Function(int received, int total) onProgress,
    http.Client? client,
  }) async {
    final httpClient = client ?? http.Client();
    final ownsClient = client == null;
    try {
      final request = http.Request('GET', Uri.parse(update.downloadUrl));
      final response = await httpClient.send(request);
      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw HttpException('Download gagal (HTTP ${response.statusCode}).');
      }

      final total = response.contentLength ?? update.fileSizeBytes;
      final dir = await getTemporaryDirectory();
      final apkFile = File('${dir.path}/pos_percetakan_update.apk');
      if (await apkFile.exists()) {
        await apkFile.delete();
      }

      final sink = apkFile.openWrite();
      var received = 0;

      await for (final chunk in response.stream) {
        sink.add(chunk);
        received += chunk.length;
        onProgress(received, total);
      }

      await sink.flush();
      await sink.close();
      return apkFile.path;
    } finally {
      if (ownsClient) httpClient.close();
    }
  }

  /// Launches Android's package installer so the downloaded APK overwrites the installed app.
  static Future<OpenResult> installApk(String filePath) {
    return OpenFilex.open(
      filePath,
      type: 'application/vnd.android.package-archive',
    );
  }
}
