import { useState, useEffect, useMemo, useCallback } from 'react';
import { FiBarChart2, FiRefreshCw, FiX } from 'react-icons/fi';
import api from '../../services/api';
import { formatRupiah, toLocalDateKey } from '../../utils';

export default function PosRecapModal({ isOpen, onClose, user }) {
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(false);

    const fetchTodayTransactions = useCallback(async () => {
        setLoading(true);
        try {
            const { data } = await api.get('/transactions');
            const todayKey = toLocalDateKey(new Date());
            const filtered = (data || []).filter((trx) => {
                const rawDate = trx.date || trx.created_at || trx.createdAt || trx.timestamp;
                return toLocalDateKey(rawDate) === todayKey;
            });
            setTransactions(filtered);
        } catch (err) {
            console.error('Gagal memuat rekap transaksi:', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (isOpen) {
            fetchTodayTransactions();
        }
    }, [isOpen, fetchTodayTransactions]);

    const summary = useMemo(() => {
        let totalOmset = 0;
        let cashTotal = 0;
        let nonCashCount = 0;
        let nonCashTotal = 0;

        transactions.forEach((trx) => {
            const amount = Number(
                trx.status === 'paid' || trx.status === 'completed'
                    ? (trx.total || 0)
                    : (trx.paid || trx.total || 0)
            );
            totalOmset += amount;

            const payType = (trx.paymentType || trx.payment_type || '').toLowerCase();
            if (payType === 'tunai') {
                cashTotal += amount;
            } else {
                nonCashCount += 1;
                nonCashTotal += amount;
            }
        });

        return {
            count: transactions.length,
            totalOmset,
            cashTotal,
            nonCashCount,
            nonCashTotal,
        };
    }, [transactions]);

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
                            <FiBarChart2 size={18} />
                        </div>
                        <div>
                            <h3 className="text-sm font-pos font-black uppercase tracking-wide">Rekap Transaksi Kasir Hari Ini</h3>
                            <p className="text-[11px] text-sky-200 font-sans">
                                Operator: {user?.name || user?.username || 'ADMIN'} • {new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={fetchTodayTransactions}
                            disabled={loading}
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

                {/* Compact 4-Card KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 bg-slate-100/70 dark:bg-[#0a1526] border-b border-slate-200 dark:border-blue-500/20 shrink-0 font-sans tabular-nums">
                    <div className="p-2.5 rounded-lg bg-white dark:bg-[#0f1d36] border border-slate-200 dark:border-slate-700/80 shadow-xs">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">Total Nota</span>
                        <span className="text-base font-pos font-black text-slate-900 dark:text-white mt-0.5 block">{summary.count} Nota</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-500/50 shadow-xs">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-sky-300 block">Total Omset</span>
                        <span className="text-base font-pos font-black text-blue-800 dark:text-sky-200 mt-0.5 block">{formatRupiah(summary.totalOmset)}</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white dark:bg-[#0f1d36] border border-slate-200 dark:border-slate-700/80 shadow-xs">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">Tunai</span>
                        <span className="text-base font-pos font-black text-emerald-600 dark:text-sky-400 mt-0.5 block">{formatRupiah(summary.cashTotal)}</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white dark:bg-[#0f1d36] border border-slate-200 dark:border-slate-700/80 shadow-xs">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">Non-Tunai / Pending</span>
                        <span className="text-sm font-pos font-black text-amber-600 dark:text-amber-400 mt-0.5 block">
                            {summary.nonCashCount} ({formatRupiah(summary.nonCashTotal)})
                        </span>
                    </div>
                </div>

                {/* Scrollable Today Transactions */}
                <div className="flex-1 overflow-y-auto p-3.5 space-y-2 custom-scrollbar font-sans bg-slate-50/50 dark:bg-[#0d1726]">
                    {loading ? (
                        <div className="py-12 flex flex-col items-center justify-center text-slate-400">
                            <FiRefreshCw size={22} className="animate-spin mb-2 text-sky-400" />
                            <span className="text-xs font-bold uppercase">Memuat transaksi hari ini...</span>
                        </div>
                    ) : transactions.length === 0 ? (
                        <div className="py-12 flex flex-col items-center justify-center text-slate-400">
                            <FiBarChart2 size={30} className="mb-2 opacity-40" />
                            <span className="text-xs font-bold uppercase">Belum ada transaksi tercatat hari ini</span>
                        </div>
                    ) : (
                        transactions.map((trx, idx) => {
                            const rawDate = trx.date || trx.created_at || trx.createdAt || trx.timestamp;
                            const timeLabel = rawDate
                                ? new Date(rawDate).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                                : '-';
                            const payType = (trx.paymentType || trx.payment_type || 'TUNAI').toUpperCase();
                            const status = (trx.status || 'paid').toLowerCase();
                            const isPending = status === 'pending' || status === 'debt' || status === 'unpaid';

                            return (
                                <div
                                    key={trx.id || idx}
                                    className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0f1d36] shadow-xs"
                                >
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-pos font-black text-blue-600 dark:text-sky-400 tabular-nums">
                                                {trx.invoiceNo || trx.invoice_no || `TRX-#${idx + 1}`}
                                            </span>
                                            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">{timeLabel}</span>
                                        </div>
                                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate mt-0.5">
                                            {trx.customerName || trx.customer_name || 'Pelanggan Umum'}
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold uppercase border border-slate-200 dark:border-slate-700">
                                            {payType}
                                        </span>
                                        <span
                                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${isPending
                                                ? 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-500/40'
                                                : 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950/60 dark:text-sky-300 dark:border-blue-500/40'
                                                }`}
                                        >
                                            {isPending ? 'PENDING' : 'LUNAS'}
                                        </span>
                                        <span className="text-sm font-pos font-black text-slate-900 dark:text-white min-w-[90px] text-right">
                                            {formatRupiah(trx.total || 0)}
                                        </span>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                <div className="px-4 py-2.5 border-t border-slate-200 dark:border-blue-500/20 bg-slate-50 dark:bg-[#09121f] flex items-center justify-end gap-2 shrink-0 font-sans">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-sm"
                    >
                        Tutup (Esc)
                    </button>
                </div>
            </div>
        </div>
    );
}
