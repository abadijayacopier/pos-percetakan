import { useState, useMemo, useEffect, useCallback } from 'react';
import api from '../services/api';
import { formatRupiah } from '../utils';
import PageHeader from '../components/ui/PageHeader';
import StatStrip from '../components/ui/StatStrip';
import DataToolbar from '../components/ui/DataToolbar';
import CompactPagination from '../components/ui/CompactPagination';
import ViewModeToggle from '../components/ui/ViewModeToggle';
import LoadingState from '../components/ui/LoadingState';
import ErrorState from '../components/ui/ErrorState';
import {
    FiWifi, FiCheckCircle, FiClock, FiDollarSign,
    FiRefreshCw, FiActivity, FiZap
} from 'react-icons/fi';

export default function QRISMonitorPage() {
    const [transactions, setTransactions] = useState([]);
    const [search, setSearch] = useState('');
    const [filterStatus, setFilterStatus] = useState('all');
    const [page, setPage] = useState(1);
    const [viewMode, setViewMode] = useState('card');
    const [lastRefresh, setLastRefresh] = useState(new Date());
    const [loading, setLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const PER_PAGE = 15;

    const fetchLiveTransactions = useCallback(async () => {
        try {
            setIsRefreshing(true);
            setError(null);
            const { data } = await api.get('/transactions');
            setTransactions(data);
            setLastRefresh(new Date());
        } catch (error) {
            console.error('Failed to fetch transactions', error);
            setError('Gagal memuat data transaksi QRIS.');
        } finally {
            setLoading(false);
            setIsRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchLiveTransactions();
        const interval = setInterval(() => {
            fetchLiveTransactions();
        }, 10000);
        return () => clearInterval(interval);
    }, [fetchLiveTransactions]);

    const qrisTransactions = useMemo(() => {
        return transactions.filter(t => (t.paymentType || t.payment_type || '').toLowerCase().includes('qris'));
    }, [transactions]);

    const filtered = useMemo(() => {
        const q = search.toLowerCase();
        return qrisTransactions.filter(t => {
            const invoice = (t.invoiceNo || t.invoice_no || '').toLowerCase();
            const customer = (t.customerName || t.customer_name || '').toLowerCase();
            const matchSearch = !q || invoice.includes(q) || customer.includes(q);
            const isSuccess = t.status === 'paid' || t.paid >= t.total;

            if (filterStatus === 'success') return matchSearch && isSuccess;
            if (filterStatus === 'pending') return matchSearch && !isSuccess;
            return matchSearch;
        }).sort((a, b) => new Date(b.date || b.created_at) - new Date(a.date || a.created_at));
    }, [qrisTransactions, search, filterStatus]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
    const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

    const totalAmount = qrisTransactions.reduce((s, t) => s + (t.total || 0), 0);
    const successCount = qrisTransactions.filter(t => t.status === 'paid' || t.paid >= t.total).length;
    const pendingCount = qrisTransactions.filter(t => t.status !== 'paid' && t.paid < t.total).length;

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            <PageHeader
                icon={<FiWifi />}
                title="Monitoring QRIS"
                subtitle="Real-time digital payment settlement monitor"
                actions={
                    <>
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/50 rounded-lg text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                            <span className="size-2 bg-emerald-500 rounded-full animate-pulse" />
                            Live • {lastRefresh.toLocaleTimeString('id-ID')}
                        </div>
                        <button
                            onClick={fetchLiveTransactions}
                            disabled={isRefreshing}
                            className="p-2 bg-white dark:bg-slate-800 text-slate-500 hover:text-blue-600 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors disabled:opacity-50 cursor-pointer"
                            title="Segarkan"
                        >
                            <FiRefreshCw size={15} className={isRefreshing ? 'animate-spin' : ''} />
                        </button>
                    </>
                }
            />

            <StatStrip
                columns={3}
                items={[
                    { label: 'Total QRIS Masuk', value: formatRupiah(totalAmount), sub: 'Gross Settlement', icon: <FiDollarSign />, tone: 'blue' },
                    { label: 'Sukses', value: String(successCount).padStart(2, '0'), sub: 'Verified Payments', icon: <FiCheckCircle />, tone: 'emerald' },
                    { label: 'Pending', value: String(pendingCount).padStart(2, '0'), sub: 'Awaiting Settlement', icon: <FiClock />, tone: 'amber' },
                ]}
            />

            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="p-3.5 border-b border-slate-100 dark:border-slate-800">
                    <DataToolbar
                        search={search}
                        onSearchChange={v => { setSearch(v); setPage(1); }}
                        searchPlaceholder="Cari nomor invoice atau pelanggan..."
                        rightSlot={
                            <div className="flex items-center gap-2 flex-wrap">
                                <div className="flex items-center gap-1.5">
                                    {[
                                        { key: 'all', label: 'Semua' },
                                        { key: 'success', label: `Sukses (${successCount})` },
                                        { key: 'pending', label: `Pending (${pendingCount})` },
                                    ].map(f => (
                                        <button
                                            key={f.key}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${filterStatus === f.key ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'}`}
                                            onClick={() => { setFilterStatus(f.key); setPage(1); }}
                                        >
                                            {f.label}
                                        </button>
                                    ))}
                                </div>
                                <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />
                            </div>
                        }
                    />
                </div>

                <div className="overflow-x-auto">
                    {error && <ErrorState message={error} onRetry={fetchLiveTransactions} className="m-3.5" />}
                    {loading ? (
                        <LoadingState variant="skeleton" rows={4} className="p-3.5" />
                    ) : paginated.length === 0 ? (
                        <div className="py-12 text-center">
                            <FiActivity size={28} className="mx-auto mb-2 text-slate-300 dark:text-slate-700" />
                            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Tidak ada log transaksi QRIS</p>
                        </div>
                    ) : viewMode === 'card' ? (
                        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                            {paginated.map(t => {
                                const isSuccess = t.status === 'paid' || t.paid >= t.total;
                                const time = new Date(t.date || t.created_at);
                                return (
                                    <div
                                        key={t.id}
                                        className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2.5 hover:border-blue-400/70 dark:hover:border-blue-500/50 transition-colors"
                                    >
                                        <div className="space-y-1.5">
                                            <div className="flex items-start justify-between gap-2">
                                                <span className="text-xs font-bold text-blue-600 dark:text-blue-400 tabular-nums">{t.invoiceNo || t.invoice_no}</span>
                                                {isSuccess ? (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 shrink-0">
                                                        <FiCheckCircle size={10} /> Terverifikasi
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 shrink-0">
                                                        <FiClock size={10} /> Menunggu
                                                    </span>
                                                )}
                                            </div>
                                            <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">{t.customerName || t.customer_name || 'Pelanggan Umum'}</h4>
                                            <p className="text-[11px] text-slate-400 tabular-nums">
                                                {time.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })} · {time.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })}
                                            </p>
                                        </div>
                                        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
                                            <span className="text-[11px] text-slate-500 truncate">Kasir: {t.userName || t.user_name || '-'}</span>
                                            <span className="text-sm font-bold text-blue-600 tabular-nums shrink-0">{formatRupiah(t.total)}</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <table className="w-full text-left border-collapse md:min-w-[740px]">
                            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800">
                                <tr>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Timestamp</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Invoice</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Pelanggan</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Settlement</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Status</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Petugas</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {paginated.map(t => {
                                    const isSuccess = t.status === 'paid' || t.paid >= t.total;
                                    const time = new Date(t.date || t.created_at);
                                    return (
                                        <tr key={t.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                                            <td className="py-2.5 px-3 text-xs tabular-nums">
                                                <span className="font-bold text-slate-900 dark:text-white">{time.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                                                <span className="text-[11px] text-slate-400 ml-1.5">{time.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })}</span>
                                            </td>
                                            <td className="py-2.5 px-3">
                                                <span className="text-xs font-bold text-blue-600 dark:text-blue-400 tabular-nums">{t.invoiceNo || t.invoice_no}</span>
                                            </td>
                                            <td className="py-2.5 px-3 text-xs font-semibold text-slate-900 dark:text-white">
                                                {t.customerName || t.customer_name || 'Pelanggan Umum'}
                                            </td>
                                            <td className="py-2.5 px-3 text-right text-xs font-bold text-blue-600 tabular-nums">
                                                {formatRupiah(t.total)}
                                            </td>
                                            <td className="py-2.5 px-3">
                                                {isSuccess ? (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400">
                                                        <FiCheckCircle size={11} /> Terverifikasi
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
                                                        <FiClock size={11} /> Menunggu ({t.status})
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-2.5 px-3 text-right text-xs text-slate-500">
                                                {t.userName || t.user_name || '-'}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </div>

                {filtered.length > 0 && (
                    <div className="px-3.5 py-2.5 border-t border-slate-100 dark:border-slate-800">
                        <CompactPagination
                            page={page}
                            totalPages={totalPages}
                            totalItems={filtered.length}
                            perPage={PER_PAGE}
                            onPageChange={setPage}
                            itemLabel="transaksi QRIS"
                        />
                    </div>
                )}

                <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex flex-wrap justify-between items-center gap-2 text-[11px] text-slate-500">
                    <span>Total {qrisTransactions.length} settlement QRIS tercatat</span>
                    <span className="inline-flex items-center gap-1 text-blue-600 font-semibold"><FiZap size={12} /> Auto-refresh 10 detik aktif</span>
                </div>
            </div>
        </div>
    );
}
