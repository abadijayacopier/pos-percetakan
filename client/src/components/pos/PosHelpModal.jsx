import { FiHelpCircle, FiX } from 'react-icons/fi';

const SHORTCUT_ITEMS = [
    { key: 'F1', label: 'Panduan / Bantuan Jalan Pintas' },
    { key: 'F2', label: 'Fokus ke Kolom Data Masukan (PLU / Barcode)' },
    { key: 'F3', label: 'Pilih / Ganti Pelanggan' },
    { key: 'F4', label: 'Keluar ke Dashboard' },
    { key: 'F5', label: 'Buka Daftar Transaksi Pending' },
    { key: 'F6', label: 'Tahan / Simpan Keranjang sebagai Pending' },
    { key: 'F7', label: 'Buka Kalkulator Cepat' },
    { key: 'F8', label: 'Buka Laci Kasir (Cash Drawer)' },
    { key: 'F9', label: 'Input Diskon / Potongan Nota' },
    { key: 'F10', label: 'Rekap Transaksi Kasir Hari Ini' },
    { key: 'F11', label: 'Mode Layar Penuh (Fullscreen)' },
    { key: 'F12 / Ctrl+Enter', label: 'Validasi & Proses Pembayaran' },
    { key: '↑ / ↓', label: 'Pilih Baris Produk di Tabel / Dropdown' },
    { key: '+ / -', label: 'Tambah / Kurangi Qty Baris Terpilih' },
    { key: 'qty*kode', label: 'Input Cepat dengan Jumlah (cth: 5*89913)' },
    { key: 'Delete', label: 'Hapus Baris Produk Terpilih' },
    { key: 'Esc', label: 'Tutup Modal / Batalkan Transaksi' },
];

export default function PosHelpModal({ isOpen, onClose }) {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[210] flex items-center justify-center p-4" onClick={onClose}>
            <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm" />
            <div
                className="relative w-full max-w-2xl bg-white dark:bg-[#0d1726] rounded-2xl shadow-2xl border border-blue-200 dark:border-blue-500/40 overflow-hidden max-h-[85vh] flex flex-col font-pos text-slate-900 dark:text-white"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-[#0b4a8b] via-[#093e76] to-[#072f5c] text-white border-b border-blue-500/40 shrink-0">
                    <div className="flex items-center gap-2.5">
                        <div className="size-8 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center text-sky-200">
                            <FiHelpCircle size={18} />
                        </div>
                        <div>
                            <h3 className="text-sm font-pos font-black uppercase tracking-wide">Panduan Jalan Pintas Kasir POS</h3>
                            <p className="text-[11px] text-sky-200 font-sans">Navigasi cepat keyboard untuk transaksi kasir berkecepatan tinggi</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-lg bg-white/10 hover:bg-rose-600 text-white transition-colors cursor-pointer"
                        title="Tutup (Esc)"
                    >
                        <FiX size={16} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 font-sans bg-slate-50/50 dark:bg-[#0d1726]">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {SHORTCUT_ITEMS.map((item) => (
                            <div
                                key={item.key}
                                className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0f1d36] shadow-xs"
                            >
                                <span className="text-xs font-medium text-slate-800 dark:text-slate-200">{item.label}</span>
                                <kbd className="px-2 py-1 rounded-md bg-blue-600 text-white text-[11px] font-pos font-black tracking-wide shrink-0 shadow-xs">
                                    {item.key}
                                </kbd>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="px-4 py-2.5 border-t border-slate-200 dark:border-blue-500/20 bg-slate-50 dark:bg-[#09121f] flex items-center justify-between text-xs font-sans text-slate-600 dark:text-slate-300">
                    <span>Tekan <strong className="text-blue-600 dark:text-sky-400">Esc</strong> atau klik di luar untuk menutup</span>
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-sm"
                    >
                        Mengerti
                    </button>
                </div>
            </div>
        </div>
    );
}
