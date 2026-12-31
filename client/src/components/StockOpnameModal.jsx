import { useState } from 'react';
import { FiRefreshCw, FiX, FiCheckCircle, FiAlertCircle } from 'react-icons/fi';
import api from '../services/api';
import Swal from 'sweetalert2';

export default function StockOpnameModal({ isOpen, onClose, product, onSuccess }) {
    const [actualStock, setActualStock] = useState(product?.stock || 0);
    const [notes, setNotes] = useState('');
    const [loading, setLoading] = useState(false);

    if (!isOpen || !product) return null;

    const diff = actualStock - (product.stock || 0);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            await api.post('/products/stock-opname', {
                productId: product.id,
                currentStock: product.stock,
                actualStock: parseFloat(actualStock),
                notes: notes || 'Penyesuaian manual (Stock Opname)'
            });
            Swal.fire({ icon: 'success', title: 'Opname Berhasil', text: 'Stok barang telah disesuaikan.', timer: 1500, showConfirmButton: false });
            onSuccess();
            onClose();
        } catch (error) {
            Swal.fire('Error', error.response?.data?.message || 'Gagal menyimpan opname', 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm" onClick={onClose} />
            <div className="relative bg-white dark:bg-[#0d1726] rounded-2xl w-full max-w-md shadow-2xl overflow-hidden border border-blue-200/80 dark:border-blue-900/50">
                <div className="flex justify-between items-center px-4 py-3 bg-gradient-to-r from-[#0b4a8b] via-[#093e76] to-[#072f5c] text-white border-b border-blue-500/40">
                    <div className="flex items-center gap-2.5">
                        <div className="size-8 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center text-sky-200">
                            <FiRefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                        </div>
                        <div>
                            <h3 className="text-sm font-pos font-black uppercase tracking-wider text-white">Stock Opname</h3>
                            <p className="text-[11px] text-sky-200 font-sans truncate max-w-[240px]">{product.name}</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-lg bg-white/10 hover:bg-rose-600 text-white transition-colors"
                        title="Tutup (Esc)"
                    >
                        <FiX size={16} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-4 space-y-4">
                    <div className="grid grid-cols-2 gap-3 tabular-nums">
                        <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200/70 dark:border-slate-700">
                            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Stok Sistem</p>
                            <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                                {product.stock} <span className="text-xs font-normal text-slate-400">{product.unit}</span>
                            </p>
                        </div>
                        <div className={`p-3 rounded-lg border ${diff === 0 ? 'bg-slate-50 dark:bg-slate-800/50 border-slate-200/70 dark:border-slate-700' : diff > 0 ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800/40' : 'bg-rose-50 dark:bg-rose-900/20 border-rose-200 dark:border-rose-800/40'}`}>
                            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Selisih</p>
                            <p className={`text-base font-bold mt-0.5 ${diff === 0 ? 'text-slate-900 dark:text-white' : diff > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                {diff > 0 ? '+' : ''}{diff} <span className="text-xs font-normal opacity-75">{product.unit}</span>
                            </p>
                        </div>
                    </div>

                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Stok Riil (Hasil Hitung)</label>
                        <input
                            type="number"
                            required
                            className="w-full h-10 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-bold text-slate-900 dark:text-white tabular-nums focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                            value={actualStock}
                            onChange={(e) => setActualStock(e.target.value)}
                            autoFocus
                        />
                    </div>

                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Alasan / Catatan</label>
                        <textarea
                            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none resize-none"
                            rows={2}
                            placeholder="Contoh: Barang rusak, salah hitung, atau promo..."
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                        />
                    </div>

                    <div className="p-2.5 bg-amber-50 dark:bg-amber-900/15 rounded-lg border border-amber-200/70 dark:border-amber-800/40 flex gap-2 text-amber-700 dark:text-amber-400 text-[11px]">
                        <FiAlertCircle className="shrink-0 mt-0.5" size={14} />
                        <span>Penyesuaian stok tercatat permanen pada audit log sistem.</span>
                    </div>

                    <div className="flex gap-2.5 pt-1">
                        <button type="button" onClick={onClose} className="flex-1 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-xs hover:bg-slate-50">
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="flex-[1.5] py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs disabled:opacity-50 flex items-center justify-center gap-1.5"
                        >
                            {loading ? <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <><FiCheckCircle size={14} /> Simpan Opname</>}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
