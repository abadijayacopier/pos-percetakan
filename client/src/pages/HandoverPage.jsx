import { useState, useMemo, useEffect, useCallback } from 'react';
import api from '../services/api';
import { formatRupiah, formatDateTime } from '../utils';
import Modal from '../components/Modal';
import PageHeader from '../components/ui/PageHeader';
import StatStrip from '../components/ui/StatStrip';
import DataToolbar from '../components/ui/DataToolbar';
import CompactPagination from '../components/ui/CompactPagination';
import ViewModeToggle from '../components/ui/ViewModeToggle';
import LoadingState from '../components/ui/LoadingState';
import ErrorState from '../components/ui/ErrorState';
import {
    FiPackage, FiCheckCircle, FiUser, FiPhone, FiFileText,
    FiClock, FiPrinter, FiInfo, FiX, FiInbox, FiCalendar
} from 'react-icons/fi';

export default function HandoverPage() {
    const [transactions, setTransactions] = useState([]);
    const [dpTasks, setDpTasks] = useState([]);
    const [search, setSearch] = useState('');
    const [filterStatus, setFilterStatus] = useState('all');
    const [selectedTrx, setSelectedTrx] = useState(null);
    const [receiverName, setReceiverName] = useState('');
    const [receiverPhone, setReceiverPhone] = useState('');
    const [notes, setNotes] = useState('');
    const [handovers, setHandovers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [page, setPage] = useState(1);
    const [viewMode, setViewMode] = useState('card');
    const PER_PAGE = 15;

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [trxRes, dpRes, handoversRes] = await Promise.all([
                api.get('/transactions'),
                api.get('/dp-tasks'),
                api.get('/handovers')
            ]);
            setTransactions(trxRes.data.map(t => ({
                id: t.id,
                invoiceNo: t.invoiceNo,
                date: t.date,
                customerName: t.customerName,
                total: t.total,
                type: t.type,
                dp_task_id: t.dp_task_id
            })));
            setDpTasks(dpRes.data);
            setHandovers(handoversRes.data);
        } catch (e) {
            console.error(e);
            setError('Gagal memuat data serah terima.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let mounted = true;
        Promise.all([
            api.get('/transactions'),
            api.get('/dp-tasks'),
            api.get('/handovers')
        ]).then(([trxRes, dpRes, handoversRes]) => {
            if (!mounted) return;
            setTransactions(trxRes.data.map(t => ({
                id: t.id,
                invoiceNo: t.invoiceNo,
                date: t.date,
                customerName: t.customerName,
                total: t.total,
                type: t.type,
                dp_task_id: t.dp_task_id
            })));
            setDpTasks(dpRes.data);
            setHandovers(handoversRes.data);
        }).catch(e => {
            console.error(e);
            if (mounted) setError('Gagal memuat data serah terima.');
        }).finally(() => {
            if (mounted) setLoading(false);
        });
        return () => { mounted = false; };
    }, []);

    const getHandoverStatus = useCallback((trxId) => handovers.find(h => h.transactionId === trxId), [handovers]);

    const filtered = useMemo(() => {
        const q = search.toLowerCase();
        return transactions.filter(t => {
            const matchSearch = !q || (t.invoiceNo || '').toLowerCase().includes(q) || (t.customerName || '').toLowerCase().includes(q);
            const ho = getHandoverStatus(t.id);
            if (filterStatus === 'pending') return matchSearch && !ho;
            if (filterStatus === 'done') return matchSearch && ho;
            return matchSearch;
        });
    }, [transactions, search, filterStatus, getHandoverStatus]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
    const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

    const pendingCount = transactions.filter(t => !getHandoverStatus(t.id)).length;
    const doneCount = handovers.length;

    const openHandover = (trx) => {
        setSelectedTrx(trx);
        setReceiverName(trx.customerName || '');
        setReceiverPhone('');
        setNotes('');
    };

    const handleHandover = async () => {
        if (!receiverName.trim() || !selectedTrx) return;
        try {
            await api.post('/handovers', {
                transactionId: selectedTrx.id,
                invoiceNo: selectedTrx.invoiceNo,
                customerName: selectedTrx.customerName,
                receiverName,
                receiverPhone,
                notes,
                handoverDate: new Date().toISOString(),
                handoverBy: 'Admin',
            });
            await loadData();
            setSelectedTrx(null);
        } catch (e) { console.error(e); }
    };

    const handleSearch = (v) => { setSearch(v); setPage(1); };
    const handleFilter = (v) => { setFilterStatus(v); setPage(1); };

    const inputClass = 'w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none';

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            <PageHeader
                icon={<FiInbox />}
                title="Serah Terima Barang"
                subtitle="Verifikasi pengambilan pesanan dan berita acara pelanggan"
                actions={
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <FiCalendar className="text-emerald-600" size={14} />
                        {new Date().toLocaleDateString('id-ID', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                    </div>
                }
            />

            <StatStrip
                columns={3}
                items={[
                    { label: 'Total Pesanan', value: String(transactions.length).padStart(2, '0'), sub: 'Semua Transaksi', icon: <FiPackage />, tone: 'blue' },
                    { label: 'Menunggu Ambil', value: String(pendingCount).padStart(2, '0'), sub: 'Belum Diserahkan', icon: <FiClock />, tone: 'amber' },
                    { label: 'Sudah Diserahkan', value: String(doneCount).padStart(2, '0'), sub: 'Berita Acara Selesai', icon: <FiCheckCircle />, tone: 'emerald' },
                ]}
            />

            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="p-3.5 border-b border-slate-100 dark:border-slate-800">
                    <DataToolbar
                        search={search}
                        onSearchChange={handleSearch}
                        searchPlaceholder="Cari nomor invoice atau nama pelanggan..."
                        rightSlot={
                            <div className="flex items-center gap-2 flex-wrap">
                                <div className="flex items-center gap-1.5">
                                    {[
                                        { key: 'all', label: 'Semua' },
                                        { key: 'pending', label: `Pending (${pendingCount})` },
                                        { key: 'done', label: `Selesai (${doneCount})` },
                                    ].map(f => (
                                        <button
                                            key={f.key}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${filterStatus === f.key ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'}`}
                                            onClick={() => handleFilter(f.key)}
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
                    {error && <ErrorState message={error} onRetry={loadData} className="m-3.5" />}
                    {loading ? (
                        <LoadingState variant="skeleton" rows={4} className="p-3.5" />
                    ) : paginated.length === 0 ? (
                        <div className="py-12 text-center">
                            <FiInbox size={32} className="mx-auto mb-2 text-slate-300 dark:text-slate-700" />
                            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Tidak ada antrean serah terima</p>
                        </div>
                    ) : viewMode === 'card' ? (
                        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                            {paginated.map(t => {
                                const ho = getHandoverStatus(t.id);
                                const isDp = t.type === 'digital_printing';
                                const dpTask = isDp && t.dp_task_id ? dpTasks.find(d => d.id === t.dp_task_id) : null;
                                const dpStatus = dpTask ? dpTask.status : null;
                                return (
                                    <div
                                        key={t.id}
                                        className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2.5 hover:border-blue-400/70 dark:hover:border-blue-500/50 transition-colors"
                                    >
                                        <div className="space-y-2">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <span className="text-xs font-bold text-blue-600 dark:text-blue-400 tabular-nums block">{t.invoiceNo}</span>
                                                    <span className="text-[10px] text-slate-400 tabular-nums">{formatDateTime(t.date)}</span>
                                                </div>
                                                {ho ? (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 shrink-0">
                                                        <FiCheckCircle size={10} /> Diserahkan
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 shrink-0">
                                                        <FiClock size={10} /> Menunggu
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-2 pt-1">
                                                <div className="size-7 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 shrink-0">
                                                    <FiUser size={12} />
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">{t.customerName || 'Pelanggan Umum'}</h4>
                                                    <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">{formatRupiah(t.total)}</p>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-end">
                                            {ho ? (
                                                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                                                    Penerima: {ho.receiverName}
                                                </span>
                                            ) : (isDp && dpStatus && dpStatus !== 'selesai' && dpStatus !== 'Diambil') ? (
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-amber-600 rounded-md text-[11px] font-semibold">
                                                    <FiPrinter size={12} /> Produksi: {dpStatus}
                                                </span>
                                            ) : (
                                                <button
                                                    onClick={() => openHandover(t)}
                                                    className="w-full h-8 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                                >
                                                    <FiCheckCircle size={12} /> Serah Terima
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <table className="w-full text-left border-collapse md:min-w-[780px]">
                            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800">
                                <tr>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Invoice Ref</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tanggal Order</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Pelanggan</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Total</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Status Logistik</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Konfirmasi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {paginated.map(t => {
                                    const ho = getHandoverStatus(t.id);
                                    return (
                                        <tr key={t.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                                            <td className="py-2.5 px-3">
                                                <span className="text-xs font-bold text-blue-600 dark:text-blue-400 tabular-nums">{t.invoiceNo}</span>
                                            </td>
                                            <td className="py-2.5 px-3 text-xs text-slate-500 tabular-nums">
                                                {formatDateTime(t.date)}
                                            </td>
                                            <td className="py-2.5 px-3">
                                                <div className="flex items-center gap-2">
                                                    <div className="size-7 rounded-md bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500">
                                                        <FiUser size={12} />
                                                    </div>
                                                    <span className="text-xs font-bold text-slate-900 dark:text-white">{t.customerName || 'Pelanggan Umum'}</span>
                                                </div>
                                            </td>
                                            <td className="py-2.5 px-3 text-right text-xs font-bold text-emerald-600 tabular-nums">
                                                {formatRupiah(t.total)}
                                            </td>
                                            <td className="py-2.5 px-3">
                                                {ho ? (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400">
                                                        <FiCheckCircle size={11} /> Diserahkan
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
                                                        <FiClock size={11} /> Menunggu
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-2.5 px-3 text-right">
                                                {ho ? (
                                                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                                        Penerima: {ho.receiverName}
                                                    </span>
                                                ) : (() => {
                                                    const isDp = t.type === 'digital_printing';
                                                    const dpTask = isDp && t.dp_task_id ? dpTasks.find(d => d.id === t.dp_task_id) : null;
                                                    const dpStatus = dpTask ? dpTask.status : null;

                                                    if (isDp && dpStatus && dpStatus !== 'selesai' && dpStatus !== 'Diambil') {
                                                        return (
                                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-amber-600 rounded-md text-[11px] font-semibold">
                                                                <FiPrinter size={12} /> Produksi: {dpStatus}
                                                            </span>
                                                        );
                                                    }
                                                    return (
                                                        <button
                                                            onClick={() => openHandover(t)}
                                                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 ml-auto cursor-pointer"
                                                        >
                                                            <FiCheckCircle size={12} /> Serah Terima
                                                        </button>
                                                    );
                                                })()}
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
                            itemLabel="transaksi"
                        />
                    </div>
                )}
            </div>

            <Modal
                isOpen={!!selectedTrx}
                onClose={() => setSelectedTrx(null)}
                title="Berita Acara Serah Terima"
                icon={<FiCheckCircle className="text-emerald-600" />}
                footer={
                    <div className="flex gap-2.5 w-full">
                        <button
                            className="flex-1 py-2 border border-slate-200 dark:border-slate-700 rounded-lg font-semibold text-xs hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-slate-600 dark:text-slate-300"
                            onClick={() => setSelectedTrx(null)}
                        >
                            <FiX className="inline mr-1" /> Batal
                        </button>
                        <button
                            className="flex-[1.5] py-2 bg-emerald-600 text-white rounded-lg font-semibold text-xs hover:bg-emerald-700 transition-colors flex items-center justify-center gap-1.5 disabled:opacity-40"
                            onClick={handleHandover}
                            disabled={!receiverName.trim()}
                        >
                            <FiCheckCircle size={14} /> Konfirmasi Penyerahan
                        </button>
                    </div>
                }
            >
                {selectedTrx && (
                    <div className="space-y-3.5">
                        <div className="p-3 bg-emerald-50/70 dark:bg-emerald-900/15 rounded-xl border border-emerald-200/70 dark:border-emerald-800/50 space-y-1.5 text-xs">
                            <div className="flex justify-between">
                                <span className="text-slate-500">Nomor Invoice</span>
                                <span className="font-bold text-slate-900 dark:text-white tabular-nums">{selectedTrx.invoiceNo}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">Pelanggan</span>
                                <span className="font-bold text-slate-900 dark:text-white">{selectedTrx.customerName || 'Umum'}</span>
                            </div>
                            <hr className="border-emerald-200/60 dark:border-emerald-800/40" />
                            <div className="flex justify-between items-center pt-0.5">
                                <span className="font-bold text-slate-600 dark:text-slate-300">Total Transaksi</span>
                                <span className="text-sm font-extrabold text-emerald-600 tabular-nums">{formatRupiah(selectedTrx.total)}</span>
                            </div>
                        </div>

                        <div className="space-y-2.5">
                            <div>
                                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                                    <FiUser size={12} className="text-emerald-600" /> Nama Penerima Barang *
                                </label>
                                <input
                                    className={inputClass}
                                    value={receiverName}
                                    onChange={e => setReceiverName(e.target.value)}
                                    placeholder="Input nama lengkap penerima..."
                                />
                            </div>
                            <div>
                                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                                    <FiPhone size={12} className="text-emerald-600" /> No. Telepon Penerima
                                </label>
                                <input
                                    className={inputClass}
                                    value={receiverPhone}
                                    onChange={e => setReceiverPhone(e.target.value)}
                                    placeholder="08xxxxxxxxxx"
                                />
                            </div>
                            <div>
                                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                                    <FiFileText size={12} className="text-emerald-600" /> Catatan Serah Terima
                                </label>
                                <textarea
                                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none resize-none"
                                    rows={2}
                                    value={notes}
                                    onChange={e => setNotes(e.target.value)}
                                    placeholder="Warna box, kondisi barang, dll..."
                                />
                            </div>
                        </div>

                        <div className="p-2.5 bg-amber-50/70 dark:bg-amber-900/15 rounded-lg border border-amber-200/70 dark:border-amber-800/40 flex gap-2 items-center text-[11px] text-amber-700 dark:text-amber-400">
                            <FiInfo size={14} className="shrink-0" />
                            <span>Dengan menekan konfirmasi, status pesanan dinyatakan telah diterima pelanggan.</span>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}
