import { useState, useEffect, useMemo } from 'react';
import api from '../services/api';
import {
    FiAlertTriangle,
    FiBox,
    FiPlus,
    FiCalendar,
    FiInfo,
    FiCheck
} from 'react-icons/fi';
import Swal from 'sweetalert2';
import Modal from '../components/Modal';
import PageHeader from '../components/ui/PageHeader';
import DataToolbar from '../components/ui/DataToolbar';
import ViewModeToggle from '../components/ui/ViewModeToggle';

export default function DamagedGoodsPage() {
    const [damagedItems, setDamagedItems] = useState([]);
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [search, setSearch] = useState('');
    const [viewMode, setViewMode] = useState('card');
    const [form, setForm] = useState({ productId: '', quantity: '', note: '' });

    const fetchData = async () => {
        try {
            setLoading(true);
            try {
                const damagedRes = await api.get('/products/damaged');
                setDamagedItems(damagedRes.data || []);
            } catch (err) {
                console.error('Failed to fetch damaged items:', err);
                setDamagedItems([]);
            }

            try {
                const productsRes = await api.get('/products');
                setProducts(productsRes.data || []);
            } catch (err) {
                console.error('Failed to fetch products:', err);
                setProducts([]);
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const filtered = useMemo(() => {
        const q = search.toLowerCase();
        return damagedItems.filter(item =>
            (item.productName || '').toLowerCase().includes(q) ||
            (item.note || '').toLowerCase().includes(q)
        );
    }, [damagedItems, search]);

    const handleReport = async () => {
        if (!form.productId || !form.quantity) {
            return Swal.fire('Error', 'Pilih barang dan jumlah yang rusak!', 'error');
        }

        try {
            const product = products.find(p => p.id === form.productId);
            if (Number(form.quantity) > product.stock) {
                return Swal.fire('Gagal', 'Jumlah rusak melebihi stok yang ada!', 'error');
            }

            const result = await Swal.fire({
                title: 'Konfirmasi Laporan',
                text: `Stok ${product.name} akan dikurangi sebanyak ${form.quantity}. Lanjutkan?`,
                icon: 'warning',
                showCancelButton: true,
                confirmButtonText: 'Ya, Laporkan',
                cancelButtonText: 'Batal'
            });

            if (result.isConfirmed) {
                await api.post('/products/report-damaged', {
                    productId: form.productId,
                    qty: form.quantity,
                    notes: form.note
                });
                Swal.fire({ icon: 'success', title: 'Berhasil!', text: 'Laporan barang rusak telah dicatat.', timer: 1500, showConfirmButton: false });
                setShowModal(false);
                setForm({ productId: '', quantity: '', note: '' });
                fetchData();
            }
        } catch {
            Swal.fire('Gagal', 'Gagal melaporkan barang rusak.', 'error');
        }
    };

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            <PageHeader
                icon={<FiAlertTriangle className="text-orange-500" />}
                title="Laporan Barang Rusak"
                subtitle="Pelacakan kehilangan dan kerusakan stok gudang"
                actions={
                    <button
                        type="button"
                        onClick={() => setShowModal(true)}
                        className="h-9 px-3.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
                    >
                        <FiPlus size={15} /> Laporkan Kerusakan
                    </button>
                }
            />

            <div className="px-3.5 py-2.5 rounded-xl bg-orange-50 dark:bg-orange-500/10 border border-orange-200/80 dark:border-orange-500/20 flex items-center gap-3">
                <div className="size-8 rounded-lg bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                    <FiInfo size={16} />
                </div>
                <p className="text-xs text-orange-800 dark:text-orange-300 font-medium leading-snug">
                    <strong>Info:</strong> Setiap laporan barang rusak akan <strong>otomatis memotong stok</strong> gudang. Pastikan jumlah sesuai kondisi fisik barang.
                </p>
            </div>

            <div className="bg-white dark:bg-[#111c2e] rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
                <DataToolbar
                    search={search}
                    onSearchChange={setSearch}
                    searchPlaceholder="Cari nama barang atau keterangan kerusakan..."
                    rightSlot={<ViewModeToggle viewMode={viewMode} onChange={setViewMode} />}
                />

                <div className="overflow-x-auto">
                    {loading ? (
                        <div className="py-16 text-center text-slate-400">
                            <div className="size-7 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                            <p className="text-xs font-semibold uppercase">Memuat Histori...</p>
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="py-16 text-center text-slate-400">
                            <FiBox size={34} className="mx-auto opacity-30 mb-2" />
                            <p className="text-xs font-semibold uppercase">Belum ada laporan kerusakan</p>
                        </div>
                    ) : viewMode === 'card' ? (
                        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                            {filtered.map((item, idx) => (
                                <div
                                    key={idx}
                                    className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2.5 hover:border-blue-400/70 dark:hover:border-blue-500/50 transition-colors"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div className="size-8 rounded-lg bg-orange-50 dark:bg-orange-500/10 flex items-center justify-center text-orange-600 dark:text-orange-400 shrink-0">
                                                <FiBox size={14} />
                                            </div>
                                            <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase truncate">{item.productName}</h4>
                                        </div>
                                        <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 text-xs font-bold tabular-nums shrink-0">
                                            -{item.quantity}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 border-t border-slate-200/70 dark:border-slate-800 pt-2">
                                        {item.note || 'Tanpa keterangan tambahan'}
                                    </p>
                                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 tabular-nums">
                                        <FiCalendar size={11} />
                                        {new Date(item.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                    <th className="py-2.5 px-3">Barang</th>
                                    <th className="py-2.5 px-3">Tanggal Laporan</th>
                                    <th className="py-2.5 px-3 text-center">Jumlah</th>
                                    <th className="py-2.5 px-3">Keterangan</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                                {filtered.map((item, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="py-2 px-3">
                                            <div className="flex items-center gap-2.5">
                                                <div className="size-8 rounded-lg bg-orange-50 dark:bg-orange-500/10 flex items-center justify-center text-orange-600 dark:text-orange-400 shrink-0">
                                                    <FiBox size={14} />
                                                </div>
                                                <span className="font-bold text-slate-900 dark:text-white uppercase">{item.productName}</span>
                                            </div>
                                        </td>
                                        <td className="py-2 px-3 text-slate-600 dark:text-slate-300 tabular-nums">
                                            <div className="flex items-center gap-1.5">
                                                <FiCalendar size={12} className="text-slate-400" />
                                                {new Date(item.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                            </div>
                                        </td>
                                        <td className="py-2 px-3 text-center">
                                            <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 font-bold tabular-nums">
                                                -{item.quantity}
                                            </span>
                                        </td>
                                        <td className="py-2 px-3 text-slate-500 dark:text-slate-400">
                                            {item.note || '-'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            <Modal
                isOpen={showModal}
                onClose={() => setShowModal(false)}
                title="Laporkan Barang Rusak"
                icon={<FiAlertTriangle className="text-orange-500" />}
            >
                <div className="space-y-3.5">
                    <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Pilih Barang *</label>
                        <select
                            value={form.productId}
                            onChange={(e) => setForm(f => ({ ...f, productId: e.target.value }))}
                            className="w-full h-9 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 text-xs font-semibold focus:border-orange-500 outline-none dark:text-white"
                        >
                            <option value="">-- Pilih Barang --</option>
                            {products.map(p => (
                                <option key={p.id} value={p.id}>{p.name} (Stok: {p.stock} {p.unit})</option>
                            ))}
                        </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Jumlah Rusak *</label>
                            <input
                                type="number"
                                value={form.quantity}
                                onChange={(e) => setForm(f => ({ ...f, quantity: e.target.value }))}
                                placeholder="0"
                                className="w-full h-9 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 text-xs font-semibold focus:border-orange-500 outline-none dark:text-white"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Keterangan</label>
                            <input
                                type="text"
                                value={form.note}
                                onChange={(e) => setForm(f => ({ ...f, note: e.target.value }))}
                                placeholder="Contoh: Pecah saat bongkar"
                                className="w-full h-9 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 text-xs font-semibold focus:border-orange-500 outline-none dark:text-white"
                            />
                        </div>
                    </div>

                    <div className="flex gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                        <button
                            type="button"
                            onClick={() => setShowModal(false)}
                            className="flex-1 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                            Batal
                        </button>
                        <button
                            type="button"
                            onClick={handleReport}
                            className="flex-[2] h-9 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                            <FiCheck size={14} /> Simpan Laporan
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
