import 'package:intl/intl.dart';

class Formatters {
  static final NumberFormat _idr = NumberFormat.currency(
    locale: 'id_ID',
    symbol: 'Rp ',
    decimalDigits: 0,
  );

  static String rupiah(num value) => _idr.format(value);

  static String shortDate(String? iso) {
    if (iso == null || iso.isEmpty) return '-';
    try {
      final dt = DateTime.parse(iso).toLocal();
      return DateFormat('dd MMM yyyy', 'id_ID').format(dt);
    } catch (_) {
      return iso;
    }
  }

  static String dateTime(String? iso) {
    if (iso == null || iso.isEmpty) return '-';
    try {
      final dt = DateTime.parse(iso).toLocal();
      return DateFormat('dd MMM HH:mm', 'id_ID').format(dt);
    } catch (_) {
      return iso;
    }
  }

  static String spkStatusLabel(String status) {
    switch (status) {
      case 'pending':
        return 'Antrian';
      case 'design':
        return 'Desain';
      case 'printing':
        return 'Cetak';
      case 'finishing':
        return 'Finishing';
      case 'ready':
        return 'Siap Ambil';
      case 'picked_up':
        return 'Selesai';
      case 'cancelled':
        return 'Batal';
      default:
        return status;
    }
  }
}
