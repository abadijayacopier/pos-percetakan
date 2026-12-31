import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import api from '../services/api';
import { formatRupiah, formatDateTime, formatCompactAxis } from '../utils';
import {
    PageHeader,
    StatStrip,
    ViewModeToggle,
    LoadingState,
    EmptyState,
    ErrorState,
    Button,
    Card
} from '../components/ui';
import {
    FiCalendar, FiArrowRight, FiRefreshCw, FiTrendingUp, FiDollarSign,
    FiLayers, FiAlertTriangle, FiShoppingBag, FiBell, FiMonitor
} from 'react-icons/fi';
import {
    ResponsiveContainer,
    AreaChart,
    Area,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip
} from 'recharts';

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export default function DashboardPage({ onNavigate }) {
    const [stats, setStats] = useState({
        omset: 0, trxCount: 0, saldo: 0,
        lowStockCount: 0, pendingPrintCount: 0, pendingServiceCount: 0,
        activityLog: [], alerts: [], weeklyData: [], monthlyData: [],
        topProducts: [], categorySales: []
    });

    const [allSortedTrx, setAllSortedTrx] = useState([]);
    const [machines, setMachines] = useState([]);
    const [periodFilter, setPeriodFilter] = useState('THIS_YEAR');
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [todayLabel, setTodayLabel] = useState(() =>
        new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })
    );
    const [viewMode, setViewMode] = useState('card');
    const isMountedRef = useRef(true);

    const loadDashboard = useCallback(async (isManual = false) => {
        if (isManual) setRefreshing(true);
        setError(null);
        try {
            const [statsRes, trxRes, machinesRes] = await Promise.all([
                api.get('/dashboard/stats'),
                api.get('/transactions'),
                api.get('/machines').catch(() => ({ data: [] }))
            ]);
            if (!isMountedRef.current) return;

            const data = statsRes.data || {};
            const allTrx = trxRes.data || [];
            setMachines(machinesRes.data || []);

            setStats({
                omset: data.omset || 0,
                trxCount: data.trxCount || 0,
                saldo: data.saldo || 0,
                lowStockCount: data.lowStockCount || 0,
                pendingPrintCount: data.pendingPrintCount || 0,
                pendingServiceCount: data.pendingServiceCount || 0,
                activityLog: data.activityLog || [],
                alerts: data.alerts || [],
                weeklyData: data.weeklyData || [],
                monthlyData: data.monthlyData || [],
                topProducts: data.topProducts || [],
                categorySales: data.categorySales || []
            });

            const sorted = [...allTrx].sort((a, b) =>
                new Date(b.date || b.created_at || b.timestamp) - new Date(a.date || a.created_at || a.timestamp)
            );
            setAllSortedTrx(sorted);
            setTodayLabel(
                new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })
            );
        } catch (e) {
            console.error('Failed to load dashboard', e);
            if (isMountedRef.current) {
                setError(e?.response?.data?.message || 'Gagal memuat data dashboard dari server.');
            }
        } finally {
            if (isMountedRef.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, []);

    useEffect(() => {
        isMountedRef.current = true;
        loadDashboard(false);
        const interval = setInterval(() => loadDashboard(false), 60000);
        return () => {
            isMountedRef.current = false;
            clearInterval(interval);
        };
    }, [loadDashboard]);

    const currentYear = new Date().getFullYear();

    const trendChartData = useMemo(() => {
        if (periodFilter === 'THIS_WEEK') {
            return (stats.weeklyData || []).map(d => ({
                label: d.label || d.day || '-',
                value: Number(d.total ?? d.amount ?? 0)
            }));
        }
        if (periodFilter === 'THIS_MONTH') {
            return (stats.monthlyData || []).map(d => ({
                label: d.label || '-',
                value: Number(d.total ?? d.amount ?? 0)
            }));
        }

        const monthlyTotals = Array(12).fill(0);
        allSortedTrx.forEach(t => {
            const rawDate = t.date || t.created_at || t.timestamp;
            if (!rawDate) return;
            const d = new Date(rawDate);
            if (Number.isNaN(d.getTime()) || d.getFullYear() !== currentYear) return;
            const amount = Number(
                t.status === 'paid' || t.status === 'completed'
                    ? (t.total || 0)
                    : (t.paid || t.total || 0)
            );
            monthlyTotals[d.getMonth()] += amount;
        });

        const currentMonth = new Date().getMonth();
        return MONTH_LABELS.slice(0, currentMonth + 1).map((label, idx) => ({
            label,
            value: monthlyTotals[idx]
        }));
    }, [periodFilter, stats.weeklyData, stats.monthlyData, allSortedTrx, currentYear]);

    const hasTrendData = useMemo(() => trendChartData.some(d => d.value > 0), [trendChartData]);
    const trendTotal = useMemo(() => trendChartData.reduce((sum, d) => sum + d.value, 0), [trendChartData]);

    const categoryVolumeData = useMemo(() => {
        if (!stats.categorySales || stats.categorySales.length === 0) return [];
        return stats.categorySales.slice(0, 5).map(c => ({
            category: c.name || c.category || 'Item',
            volume: Number(c.value ?? c.total ?? c.qty ?? 0)
        }));
    }, [stats.categorySales]);

    const trendSubtitle = periodFilter === 'THIS_YEAR'
        ? 'Realisasi omset bulanan'
        : periodFilter === 'THIS_MONTH'
            ? 'Realisasi 30 hari terakhir'
            : 'Realisasi 7 hari terakhir';

    const activeQueueCount = (stats.pendingPrintCount || 0) + (stats.pendingServiceCount || 0);

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-[#0b1320] text-slate-800 dark:text-slate-100 p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            {/* 1. CLEAN COMMAND HEADER */}
            <PageHeader
                title="Dashboard Eksekutif"
                subtitle={`Monitoring Operasional Real-Time • ${todayLabel}`}
                icon={<FiMonitor />}
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 pl-3 pr-1 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                            <FiCalendar className="text-slate-400 shrink-0" size={13} />
                            <select
                                value={periodFilter}
                                onChange={(e) => setPeriodFilter(e.target.value)}
                                className="border-0 focus:ring-0 shadow-none py-0 pl-0 pr-7 bg-transparent text-xs font-semibold text-slate-800 dark:text-white outline-none cursor-pointer"
                            >
                                <option value="THIS_YEAR">Tahun Berjalan ({currentYear})</option>
                                <option value="THIS_MONTH">30 Hari Terakhir</option>
                                <option value="THIS_WEEK">7 Hari Terakhir</option>
                            </select>
                        </div>

                        <Button
                            variant="secondary"
                            size="md"
                            onClick={() => loadDashboard(true)}
                            disabled={refreshing}
                            title="Segarkan Data"
                            icon={<FiRefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />}
                        >
                            <span className="hidden sm:inline">Segarkan</span>
                        </Button>

                        <Button
                            variant="primary"
                            size="md"
                            onClick={() => onNavigate('pos')}
                            icon={<FiShoppingBag size={14} />}
                        >
                            Buka Kasir POS
                        </Button>
                    </div>
                }
            />

            {error && <ErrorState message={error} onRetry={() => loadDashboard(true)} />}

            {/* 2. ROW 1: 4 REAL OPERATIONAL KPI CARDS */}
            <StatStrip
                columns={4}
                items={[
                    {
                        label: 'Omset Hari Ini',
                        value: loading ? '...' : formatRupiah(stats.omset),
                        sub: `${stats.trxCount || 0} transaksi`,
                        icon: <FiTrendingUp />,
                        tone: 'blue',
                    },
                    {
                        label: 'Saldo Kas',
                        value: loading ? '...' : formatRupiah(stats.saldo),
                        sub: 'Kas bersih',
                        icon: <FiDollarSign />,
                        tone: 'emerald',
                    },
                    {
                        label: 'Antrean Aktif',
                        value: loading ? '...' : `${activeQueueCount} Tugas`,
                        sub: `${stats.pendingPrintCount || 0} cetak • ${stats.pendingServiceCount || 0} servis`,
                        icon: <FiLayers />,
                        tone: 'sky',
                    },
                    {
                        label: 'Stok Menipis',
                        value: loading ? '...' : `${stats.lowStockCount || 0} SKU`,
                        sub: (stats.lowStockCount || 0) > 0 ? 'Perlu restock' : 'Stok aman',
                        icon: <FiAlertTriangle />,
                        tone: (stats.lowStockCount || 0) > 0 ? 'rose' : 'amber',
                    },
                ]}
            />

            {/* 3. ROW 2: 2 BALANCED ANALYTICS CHARTS (7:5) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <Card
                    className="lg:col-span-7 min-w-0"
                    title={`Tren Nilai Penjualan (${currentYear})`}
                    subtitle={trendSubtitle}
                    headerRight={
                        <span className="px-2.5 py-1 bg-sky-50 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400 rounded-md text-[11px] font-bold tabular-nums">
                            {loading ? '...' : `Rp ${formatCompactAxis(trendTotal)}`}
                        </span>
                    }
                >
                    <div className="h-[224px]">
                        {loading ? (
                            <div className="h-full w-full rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
                        ) : (
                            <ResponsiveContainer width="100%" height={224} minWidth={0}>
                                <AreaChart data={trendChartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="colorOmni" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#0284c7" stopOpacity={0.28} />
                                            <stop offset="95%" stopColor="#0284c7" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.18} />
                                    <XAxis dataKey="label" tick={{ fontSize: 10, fontWeight: 600, fill: '#64748b' }} axisLine={false} tickLine={false} />
                                    <YAxis
                                        width={48}
                                        allowDecimals={false}
                                        domain={hasTrendData ? [0, 'auto'] : [0, 100000]}
                                        tickFormatter={formatCompactAxis}
                                        tick={{ fontSize: 10, fontWeight: 600, fill: '#64748b' }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <Tooltip
                                        formatter={(v) => [formatRupiah(v), 'Omset']}
                                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.5rem', color: '#fff', fontSize: '11px' }}
                                    />
                                    <Area type="monotone" dataKey="value" stroke="#0284c7" strokeWidth={2.5} fillOpacity={1} fill="url(#colorOmni)" isAnimationActive={false} />
                                </AreaChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </Card>

                <Card
                    className="lg:col-span-5 min-w-0"
                    title="Distribusi Penjualan Kategori"
                    subtitle="Komparasi omset berdasarkan kategori"
                >
                    <div className="h-[224px]">
                        {loading ? (
                            <div className="h-full w-full rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
                        ) : categoryVolumeData.length === 0 ? (
                            <EmptyState
                                title="Belum Ada Data Kategori"
                                description="Data distribusi akan terisi otomatis setelah transaksi tercatat."
                                className="h-full py-6"
                            />
                        ) : (
                            <ResponsiveContainer width="100%" height={224} minWidth={0}>
                                <BarChart data={categoryVolumeData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.18} />
                                    <XAxis dataKey="category" tick={{ fontSize: 10, fontWeight: 600, fill: '#64748b' }} axisLine={false} tickLine={false} />
                                    <YAxis width={48} allowDecimals={false} tickFormatter={formatCompactAxis} tick={{ fontSize: 10, fontWeight: 600, fill: '#64748b' }} axisLine={false} tickLine={false} />
                                    <Tooltip
                                        formatter={(v) => [formatRupiah(v), 'Omset']}
                                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.5rem', color: '#fff', fontSize: '11px' }}
                                    />
                                    <Bar dataKey="volume" fill="#0284c7" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false} />
                                </BarChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </Card>
            </div>

            {/* 4. ROW 3: REAL-TIME OPERATIONS (8:4) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pb-4">
                <Card
                    className="lg:col-span-8 min-w-0"
                    title="Transaksi Terakhir"
                    subtitle="Rekam jejak transaksi kasir & SPK terbaru"
                    headerRight={
                        <div className="flex items-center gap-2.5">
                            <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />
                            <button
                                type="button"
                                onClick={() => onNavigate('kasir-payment')}
                                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                            >
                                Lihat Semua <FiArrowRight />
                            </button>
                        </div>
                    }
                    footer={
                        <div className="text-[11px] text-slate-400 flex justify-between items-center">
                            <span>Menampilkan {Math.min(allSortedTrx.length, viewMode === 'card' ? 6 : 5)} aktivitas transaksi terbaru.</span>
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">MySQL Terhubung</span>
                        </div>
                    }
                >
                    {loading ? (
                        <LoadingState variant="skeleton" rows={3} />
                    ) : allSortedTrx.length === 0 ? (
                        <EmptyState
                            title="Belum Ada Transaksi"
                            description="Mulai transaksi baru lewat Kasir POS atau Digital Printing."
                        />
                    ) : viewMode === 'card' ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {allSortedTrx.slice(0, 6).map((trx, idx) => {
                                const isLunas = trx.status === 'paid' || trx.status === 'completed' || trx.paymentType === 'tunai';
                                return (
                                    <div
                                        key={trx.id || idx}
                                        className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3 flex flex-col justify-between gap-2 hover:border-blue-400/70 dark:hover:border-blue-500/50 transition-colors"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums block truncate">
                                                    {trx.invoiceNo || trx.invoice_no || `TRX-#${1000 + idx}`}
                                                </span>
                                                <span className="text-[10px] text-slate-400 tabular-nums">{formatDateTime(trx.date || trx.created_at)}</span>
                                            </div>
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${isLunas ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400'}`}>
                                                {isLunas ? 'LUNAS' : 'PENDING'}
                                            </span>
                                        </div>
                                        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                                            <div className="min-w-0">
                                                <p className="font-semibold text-slate-700 dark:text-slate-300 truncate">{trx.customerName || trx.customer_name || 'Pelanggan Umum'}</p>
                                                <span className="text-[10px] uppercase font-semibold text-slate-400">{trx.paymentType || 'TUNAI'}</span>
                                            </div>
                                            <span className="font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                                                {formatRupiah(trx.total || 0)}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-bold uppercase tracking-wider text-[11px] border-b border-slate-100 dark:border-slate-800">
                                        <th className="py-2 px-3">Invoice / SPK</th>
                                        <th className="py-2 px-3">Pelanggan</th>
                                        <th className="py-2 px-3 text-right">Nilai Total</th>
                                        <th className="py-2 px-3">Bayar</th>
                                        <th className="py-2 px-3 text-center">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {allSortedTrx.slice(0, 5).map((trx, idx) => {
                                        const isLunas = trx.status === 'paid' || trx.status === 'completed' || trx.paymentType === 'tunai';
                                        return (
                                            <tr key={trx.id || idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                                                <td className="py-2 px-3 font-bold text-slate-900 dark:text-white tabular-nums">
                                                    {trx.invoiceNo || trx.invoice_no || `TRX-#${1000 + idx}`}
                                                    <span className="block text-[10px] text-slate-400 font-normal">{formatDateTime(trx.date || trx.created_at)}</span>
                                                </td>
                                                <td className="py-2 px-3 font-semibold text-slate-700 dark:text-slate-300">
                                                    {trx.customerName || trx.customer_name || 'Pelanggan Umum'}
                                                </td>
                                                <td className="py-2 px-3 text-right font-bold text-slate-900 dark:text-white tabular-nums">
                                                    {formatRupiah(trx.total || 0)}
                                                </td>
                                                <td className="py-2 px-3 uppercase text-[11px] font-semibold text-slate-500">
                                                    {trx.paymentType || 'TUNAI'}
                                                </td>
                                                <td className="py-2 px-3 text-center">
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${isLunas ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400'}`}>
                                                        {isLunas ? 'LUNAS' : 'PENDING'}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </Card>

                <div className="lg:col-span-4 space-y-4 min-w-0">
                    <Card
                        title="Peringatan & Info Sistem"
                        subtitle="Notifikasi stok & antrean operasional"
                        headerRight={<FiBell className="text-amber-500" size={14} />}
                    >
                        {loading ? (
                            <LoadingState variant="spinner" className="py-6" />
                        ) : stats.alerts.length === 0 ? (
                            <EmptyState title="Semua Kondisi Normal" className="py-6" />
                        ) : (
                            <ul className="space-y-2 text-xs">
                                {stats.alerts.map((msg, idx) => (
                                    <li
                                        key={idx}
                                        className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300 leading-relaxed"
                                    >
                                        {msg}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Card>

                    <Card
                        title="Status Mesin Percetakan"
                        subtitle="Koneksi & sinkronisasi IP mesin"
                        headerRight={
                            <button
                                type="button"
                                onClick={() => onNavigate?.('machines')}
                                className="text-[11px] font-bold text-blue-600 dark:text-sky-400 hover:underline flex items-center gap-1 cursor-pointer"
                            >
                                Kelola <FiArrowRight size={12} />
                            </button>
                        }
                    >
                        {loading ? (
                            <LoadingState variant="spinner" className="py-6" />
                        ) : machines.length === 0 ? (
                            <EmptyState title="Belum Ada Mesin Terdaftar" className="py-6" />
                        ) : (
                            <div className="space-y-2 text-xs">
                                {machines.slice(0, 4).map((m) => {
                                    const isOnline = m.status === 'ready' || m.status === 'running';
                                    return (
                                        <div
                                            key={m.id}
                                            onClick={() => onNavigate?.('machines')}
                                            className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3 hover:border-blue-400 dark:hover:border-blue-600 transition-colors cursor-pointer group"
                                        >
                                            <div className="min-w-0 flex items-center gap-2.5">
                                                <span className={`size-2.5 rounded-full shrink-0 ${
                                                    isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                                                }`} />
                                                <div className="min-w-0">
                                                    <p className="font-bold text-slate-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-sky-300">
                                                        {m.name}
                                                    </p>
                                                    <span className="text-[10px] text-slate-400 font-mono">
                                                        {m.ip_address}{m.port ? `:${m.port}` : ''}
                                                    </span>
                                                </div>
                                            </div>
                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 tabular-nums ${
                                                isOnline
                                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-500/30'
                                                    : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                            }`}>
                                                {isOnline ? `${m.latency ? `${m.latency}ms` : 'Online'}` : 'Offline'}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </Card>

                    <Card
                        title="Produk Terlaris"
                        subtitle="Berdasarkan total kuantitas terjual"
                    >
                        {loading ? (
                            <LoadingState variant="spinner" className="py-6" />
                        ) : stats.topProducts.length === 0 ? (
                            <EmptyState title="Belum Ada Penjualan" className="py-6" />
                        ) : (
                            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                                {stats.topProducts.map((prod, idx) => (
                                    <div key={idx} className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">{prod.name}</p>
                                            <span className="text-[11px] text-slate-400 tabular-nums">{prod.count} terjual</span>
                                        </div>
                                        <span className="font-bold text-blue-600 dark:text-blue-400 tabular-nums shrink-0">
                                            {formatRupiah(prod.revenue || 0)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>
                </div>
            </div>
        </div>
    );
}
