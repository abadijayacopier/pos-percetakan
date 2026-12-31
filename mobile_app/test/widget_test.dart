import 'package:flutter_test/flutter_test.dart';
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
}
