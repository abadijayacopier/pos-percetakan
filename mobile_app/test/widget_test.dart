import 'package:flutter_test/flutter_test.dart';
import 'package:pos_percetakan_mobile/services/app_updater.dart';
import 'package:pos_percetakan_mobile/utils/formatters.dart';

void main() {
  test('Rupiah formatter formats currency properly', () {
    expect(Formatters.rupiah(25000).contains('25.000'), isTrue);
  });

  test('SPK status label maps Indonesian labels', () {
    expect(Formatters.spkStatusLabel('pending'), 'Antrian');
    expect(Formatters.spkStatusLabel('printing'), 'Cetak');
    expect(Formatters.spkStatusLabel('ready'), 'Siap Ambil');
  });

  test('AppUpdater.parseReleaseTag parses mobile-v tags with build numbers', () {
    final parsed = AppUpdater.parseReleaseTag('mobile-v1.2.3-b45');
    expect(parsed.versionName, '1.2.3');
    expect(parsed.buildNumber, 45);

    final plusTag = AppUpdater.parseReleaseTag('mobile-v2.0.0+10');
    expect(plusTag.versionName, '2.0.0');
    expect(plusTag.buildNumber, 10);
  });

  test('AppUpdater.isNewerVersion compares semver and buildNumber correctly', () {
    expect(
      AppUpdater.isNewerVersion(
        remoteVersion: '1.0.1',
        remoteBuild: 1,
        currentVersion: '1.0.0',
        currentBuild: 9,
      ),
      isTrue,
    );
    expect(
      AppUpdater.isNewerVersion(
        remoteVersion: '1.0.0',
        remoteBuild: 5,
        currentVersion: '1.0.0',
        currentBuild: 4,
      ),
      isTrue,
    );
    expect(
      AppUpdater.isNewerVersion(
        remoteVersion: '1.0.0',
        remoteBuild: 4,
        currentVersion: '1.0.0',
        currentBuild: 4,
      ),
      isFalse,
    );
  });
}
