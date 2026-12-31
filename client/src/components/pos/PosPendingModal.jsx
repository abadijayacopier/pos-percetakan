import { useState, useEffect } from 'react';
import { FiX, FiClock, FiUser, FiChevronRight, FiAlertCircle, FiRefreshCw } from 'react-icons/fi';
import api from '../../services/api';
import { formatRupiah } from '../../utils';

export default function PosPendingModal({ isOpen, onClose, onRestoreToCart }) {
    const [pendingTrx, setPendingTrx] = useState([]);
    const [loading, setLoading] = useState(false);

    const fetchPending = async () => {
        setLoading(true);
        try {
            const { data } = await api.get('/transactions');
            const filtered = (data || []).filter(t =>
                t.status === 'pending' || t.status === 'debt' || t.status === 'unpaid'
            ).slice(0, 50);
            setPendingTrx(filtered);
        } catch (e) {
            console.error('Failed to fetch pending:', e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (isOpen) fetchPending();
    }, [isOpen]);

    const handleRestore = (trx) => {
        if (onRestoreToCart) onRestoreToCart(trx);
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" onClick={onClose}>
            <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm" />
            <div
                className="relative w-full max-w-lg bg-white dark:bg-[#0d1726] rounded-2xl shadow-2xl border border-blue-200 dark:border-blue-500/40 overflow-hidden max-h-[85vh] flex flex-col font-pos text-slate-900 dark:text-white"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-[#0b4a8b] via-[#093e76] to-[#072f5c] text-white border-b border-blue-500/40 shrink-0">
                    <div className="flex items-center gap-2.5">
                        <div className="size-8 bg-amber-500/30 border border-amber-400/50 rounded-lg flex items-center justify-center text-amber-300 shrink-0">
                            <FiClock size={18} />
                        </div>
                        <div>
                            <h3 className="text-sm font-pos font-black text-white uppercase tracking-wide">Transaksi Pending / Tahan</h3>
                            <p className="text-[11px] text-sky-200 font-sans">Belum Lunas • Piutang • Antrean SPK</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={fetchPending}
                            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                            title="Segarkan Data"
                        >
                            <FiRefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="p-1.5 rounded-lg bg-white/10 hover:bg-rose-600 text-white transition-colors cursor-pointer"
                            title="Tutup (Esc)"
                        >
                            <FiX size={16} />
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar font-sans bg-slate-50/50 dark:bg-[#0d1726]">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                            <FiRefreshCw size={24} className="animate-spin mb-2 opacity-50" />
                            <span className="text-xs font-bold uppercase">Memuat data...</span>
                        </div>
                    ) : pendingTrx.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                            <FiAlertCircle size={36} className="mb-2 opacity-40" />
                            <span className="text-xs font-bold uppercase">Tidak ada transaksi pending</span>
                        </div>
                    ) : (
                        pendingTrx.map(trx => {
                            const remaining = (trx.total || 0) - (trx.paid || trx.paidAmount || 0);
                            const dateStr = trx.date || trx.createdAt;
                            const formattedDate = dateStr ? new Date(dateStr).toLocaleString('id-ID', {
                                day: '2-digit', month: 'short', year: 'numeric',
                                hour: '2-digit', minute: '2-digit'
                            }) : '-';
                            const itemCount = (trx.items || []).length;

                            return (
                                <div
                                    key={trx.id}
                                    className="bg-white dark:bg-[#0f1d36] rounded-xl border border-slate-200 dark:border-slate-700/80 p-3 hover:border-blue-400 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 transition-all group cursor-pointer shadow-xs"
                                    onClick={() => handleRestore(trx)}
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border
                                                    ${trx.status === 'unpaid' ? 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950 dark:text-sky-300 dark:border-blue-500/40'
                                                        : trx.status === 'pending' ? 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-500/40'
                                                            : 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-500/40'}`}>
                                                    {trx.status === 'unpaid' ? 'SPK BARU' : trx.status === 'pending' ? 'PENDING' : 'HUTANG'}
                                                </span>
                                                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{formattedDate}</span>
                                            </div>
                                            <h4 className="text-xs font-pos font-black text-slate-900 dark:text-white uppercase truncate">
                                                {trx.invoiceNo || trx.invoice_no || '-'}
                                            </h4>
                                            <div className="flex items-center gap-2 mt-1">
                                                <FiUser size={12} className="text-slate-400" />
                                                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                                    {trx.customerName || trx.customer_name || 'Umum'}
                                                </span>
                                                {itemCount > 0 && (
                                                    <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 rounded">
                                                        {itemCount} item
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <div className="text-base font-pos font-black text-amber-400">
                                                {formatRupiah(remaining > 0 ? remaining : trx.total || 0)}
                                            </div>
                                            <div className="text-[10px] font-semibold text-slate-400">
                                                Total: {formatRupiah(trx.total || 0)}
                                            </div>
                                            <span className="text-[10px] font-bold text-sky-400 inline-flex items-center gap-0.5 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                Pulihkan <FiChevronRight size={11} />
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                <div className="px-4 py-2.5 border-t border-blue-500/20 shrink-0 bg-[#09121f] flex items-center justify-between text-xs font-bold text-slate-300 font-sans">
                    <span>{pendingTrx.length} transaksi pending</span>
                    <span className="text-amber-400 font-pos font-black">
                        Total: {formatRupiah(pendingTrx.reduce((s, t) => s + ((t.total || 0) - (t.paid || t.paidAmount || 0)), 0))}
                    </span>
                </div>
            </div>
        </div>
    );
}
