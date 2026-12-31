import React, { useState, useEffect } from 'react';
import { FiArrowLeft, FiTrendingUp, FiTrendingDown, FiRefreshCw, FiCalendar, FiClock } from 'react-icons/fi';
import api from '../services/api';
import { formatDateTime } from '../utils';
import PageHeader from '../components/ui/PageHeader';
import ViewModeToggle from '../components/ui/ViewModeToggle';

export default function StockHistoryPage({ onNavigate, pageState }) {
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState('card');
    const product = pageState?.product || {};

    const loadHistory = async () => {
        if (!product.id) return;
        setLoading(true);
        try {
            const res = await api.get(`/products/${product.id}/history`);
            setHistory(res.data);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadHistory();
    }, [product.id]);

    const getTypeIcon = (type) => {
        if (type === 'in') return <FiTrendingUp className="text-emerald-500" />;
        if (type === 'out') return <FiTrendingDown className="text-rose-500" />;
        return <FiRefreshCw className="text-blue-500" />;
    };

    const getTypeLabel = (type) => {
        if (type === 'in') return 'Masuk';
        if (type === 'out') return 'Keluar';
        return 'Penyesuaian';
    };

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            <PageHeader
                icon={<FiClock />}
                title={`History Stok: ${product.name || 'Produk'}`}
                subtitle="Audit trail dan log pergerakan stok"
                actions={
                    <div className="flex items-center gap-2">
                        <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />
                        <button
                            type="button"
                            onClick={() => onNavigate('inventory')}
                            className="h-9 px-3 bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
                        >
                            <FiArrowLeft size={14} /> Kembali ke Inventori
                        </button>
                    </div>
                }
            />

            <div className="bg-white dark:bg-[#111c2e] rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
                {loading ? (
                    <div className="py-16 text-center text-slate-400">
                        <div className="animate-spin size-7 border-2 border-blue-600 border-t-transparent rounded-full mx-auto mb-2" />
                        <p className="font-semibold text-xs">Memuat history...</p>
                    </div>
                ) : history.length === 0 ? (
                    <div className="py-16 text-center text-slate-400 font-semibold text-xs">
                        Belum ada data pergerakan stok untuk produk ini.
                    </div>
                ) : viewMode === 'card' ? (
                    <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                        {history.map((h, i) => (
                            <div
                                key={i}
                                className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2.5 hover:border-blue-400/70 dark:hover:border-blue-500/50 transition-colors"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase">
                                        {getTypeIcon(h.type)}
                                        <span className={h.type === 'in' ? 'text-emerald-600' : h.type === 'out' ? 'text-rose-600' : 'text-blue-600'}>
                                            {getTypeLabel(h.type)}
                                        </span>
                                    </div>
                                    <span className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums ${h.type === 'in' ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : h.type === 'out' ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400' : 'bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400'}`}>
                                        {h.qty > 0 ? `+${h.qty}` : h.qty} {product.unit}
                                    </span>
                                </div>
                                <div className="space-y-1.5 border-t border-slate-200/70 dark:border-slate-800 pt-2">
                                    <span className="inline-block text-[10px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded text-slate-600 dark:text-slate-300">
                                        Ref: {h.reference || '-'}
                                    </span>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{h.notes || 'Tanpa catatan'}</p>
                                </div>
                                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 tabular-nums">
                                    <FiCalendar size={11} />
                                    {formatDateTime(h.date)}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                <div className="overflow-auto max-h-[75vh]">
                    <table className="w-full text-left border-collapse">
                        <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 z-10 border-b border-slate-200 dark:border-slate-800">
                            <tr className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                <th className="py-2.5 px-3">Waktu</th>
                                <th className="py-2.5 px-3">Tipe</th>
                                <th className="py-2.5 px-3">Jumlah</th>
                                <th className="py-2.5 px-3">Referensi</th>
                                <th className="py-2.5 px-3">Catatan</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                            {history.map((h, i) => (
                                <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                    <td className="py-2 px-3">
                                        <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                                            <FiCalendar className="text-slate-400" size={12} />
                                            {formatDateTime(h.date)}
                                        </div>
                                    </td>
                                    <td className="py-2 px-3">
                                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase">
                                            {getTypeIcon(h.type)}
                                            <span className={h.type === 'in' ? 'text-emerald-600' : h.type === 'out' ? 'text-rose-600' : 'text-blue-600'}>
                                                {getTypeLabel(h.type)}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="py-2 px-3 font-bold tabular-nums text-slate-900 dark:text-white">
                                        {h.qty > 0 ? `+${h.qty}` : h.qty} {product.unit}
                                    </td>
                                    <td className="py-2 px-3">
                                        <span className="text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-600 dark:text-slate-300">
                                            {h.reference || '-'}
                                        </span>
                                    </td>
                                    <td className="py-2 px-3 text-slate-500 dark:text-slate-400">
                                        {h.notes || '-'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                )}
            </div>
        </div>
    );
}
