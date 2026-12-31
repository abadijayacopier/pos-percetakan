import { useState, useEffect, useCallback } from 'react';
import Swal from 'sweetalert2';
import api from '../services/api';
import { formatDateTime as formatDate } from '../utils';
import html2pdf from 'html2pdf.js';
import { FiFileText, FiPrinter, FiPlus, FiArrowRight, FiClock, FiCheckCircle, FiActivity, FiPackage, FiTruck, FiDollarSign, FiDownload, FiAlertCircle, FiXCircle, FiTrash2, FiEye, FiEdit } from 'react-icons/fi';
import PageHeader from '../components/ui/PageHeader';
import StatStrip from '../components/ui/StatStrip';
import DataToolbar from '../components/ui/DataToolbar';
import CompactPagination from '../components/ui/CompactPagination';
import ViewModeToggle from '../components/ui/ViewModeToggle';
const FiLayers = () => (
    <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
        <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
        <polyline points="2 17 12 22 22 17"></polyline>
        <polyline points="2 12 12 17 22 12"></polyline>
    </svg>
);

const STATUS_FILTERS = [
    { label: 'Semua', value: 'Semua', icon: <FiFileText /> },
    { label: 'Menunggu', value: 'Menunggu Antrian', icon: <FiClock /> },
    { label: 'Proses', value: 'Dalam Proses Cetak', icon: <FiActivity /> },
    { label: 'Finishing', value: 'Finishing', icon: <FiLayers /> },
    { label: 'Selesai', value: 'Selesai', icon: <FiCheckCircle /> },
    { label: 'Siap Diambil', value: 'Siap Diambil', icon: <FiPackage /> },
    { label: 'Diambil', value: 'Diambil', icon: <FiTruck /> },
    { label: 'Batal', value: 'Batal', icon: <FiXCircle /> },
];

const STATUS_COLORS = {
    'Menunggu Antrian': { dot: 'bg-slate-400', text: 'text-slate-500', bg: 'bg-slate-100 dark:bg-slate-800/50', label: 'Antrian' },
    'Dalam Proses Cetak': { dot: 'bg-amber-500 animate-pulse', text: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-500/10', label: 'Proses' },
    'Finishing': { dot: 'bg-primary', text: 'text-primary', bg: 'bg-blue-50 dark:bg-primary/10', label: 'Finishing' },
    'Quality Control': { dot: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-500/10', label: 'QC' },
    'Selesai': { dot: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-500/10', label: 'Selesai' },
    'Siap Diambil': { dot: 'bg-emerald-500 animate-pulse outline outline-4 outline-emerald-500/20', text: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-100 dark:bg-emerald-500/20', label: 'Siap' },
    'Diambil': { dot: 'bg-blue-500', text: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-100 dark:bg-blue-500/10', label: 'Serah' },
    'Batal': { dot: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-50 dark:bg-rose-500/10', label: 'Batal' },
};

export default function SPKListPage({ onNavigate }) {
    const [spkList, setSpkList] = useState([]);
    const [summary, setSummary] = useState({ total: 0, byStatus: {} });
    const [loading, setLoading] = useState(true);
    const [activeFilter, setActiveFilter] = useState('Semua');
    const [activeKategori, setActiveKategori] = useState('Semua');
    const [search, setSearch] = useState('');
    const [cancelModal, setCancelModal] = useState(null);
    const [showRekapModal, setShowRekapModal] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const [systemStatus, setSystemStatus] = useState('connecting');

    // Pagination States
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage] = useState(15);
    const [viewMode, setViewMode] = useState('card');

    const fetchSPK = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (activeFilter !== 'Semua') params.set('status', activeFilter);
            if (activeKategori !== 'Semua') params.set('kategori', activeKategori);
            if (search) params.set('search', search);

            const res = await api.get(`/spk?${params.toString()}`);
            const json = res.data;
            setSpkList(json.data || []);
            setSummary(json.summary || { total: 0, byStatus: {} });
            setSystemStatus('online');
        } catch (err) {
            console.error('Gagal fetch SPK:', err);
            setSystemStatus('offline');
        } finally {
            setLoading(false);
        }
    }, [activeFilter, activeKategori, search]);

    useEffect(() => {
        setCurrentPage(1);
        fetchSPK();

        const interval = setInterval(() => {
            fetchSPK();
        }, 10000);

        return () => clearInterval(interval);
    }, [fetchSPK]);

    const handleCancelSPK = (spkId, spkNumber) => {
        setCancelModal({ id: spkId, spk_number: spkNumber });
    };

    const confirmCancelSPK = async () => {
        if (!cancelModal) return;
        try {
            await api.patch(`/spk/${cancelModal.id}/status`, { status: 'Batal' });
            fetchSPK();
            setCancelModal(null);
        } catch (err) {
            console.error('Gagal membatalkan SPK:', err);
            Swal.fire({ icon: 'error', title: 'Gagal', text: 'Terjadi kesalahan saat membatalkan SPK.', timer: 3000 });
        }
    };

    const handleDeleteSPK = async (id, spkNumber) => {
        Swal.fire({
            title: 'Hapus Pesanan?',
            text: `Data SPK #${spkNumber} akan dihapus secara permanen dari sistem!`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
            customClass: {
                confirmButton: 'bg-rose-500 hover:bg-rose-600 text-white font-bold py-3 px-6 rounded-xl ml-3',
                cancelButton: 'bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-3 px-6 rounded-xl',
                popup: 'rounded-3xl dark:bg-slate-800 dark:text-white',
                title: 'text-slate-800 dark:text-white font-black',
                htmlContainer: 'text-slate-600 dark:text-slate-300'
            },
            buttonsStyling: false
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await api.delete(`/spk/${id}`);
                    Swal.fire({ icon: 'success', title: 'Terhapus', text: 'SPK berhasil dihapus permanen.', timer: 2000, showConfirmButton: false });
                    fetchSPK();
                } catch {
                    Swal.fire({ icon: 'error', title: 'Gagal', text: 'Gagal menghapus SPK dari database.', timer: 2000, showConfirmButton: false });
                }
            }
        });
    };

    // Calculate Paginated Data
    const totalPages = Math.ceil(spkList.length / itemsPerPage);
    const displayedSPK = spkList.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    const getDeadlineBadge = (deadline) => {
        if (!deadline) return { text: '-', color: 'bg-slate-100 dark:bg-slate-800 text-slate-500', icon: <FiClock /> };
        const deadDate = new Date(deadline);
        const diff = Math.ceil((deadDate - new Date()) / (1000 * 60 * 60 * 24));

        if (diff < 0) return { text: 'Terlewat', color: 'bg-rose-500 text-white shadow-lg shadow-rose-500/30', icon: <FiAlertCircle />, animate: true };
        if (diff === 0) return { text: 'Hari Ini', color: 'bg-amber-500 text-white shadow-lg shadow-amber-500/20', icon: <FiActivity />, animate: true };
        if (diff === 1) return { text: 'Besok', color: 'bg-primary text-white', icon: <FiClock /> };

        return {
            text: deadDate.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }),
            color: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700',
            icon: <FiClock />
        };
    };

    const isReadyForBilling = (s) => ['Selesai', 'Siap Diambil'].includes(s.status) && s.sisa_tagihan > 0;

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            <PageHeader
                icon={<FiFileText />}
                title="Daftar SPK Produksi"
                subtitle="Monitoring alur produksi dan penyelesaian tugas cetak"
                badge={systemStatus === 'online' ? 'Sistem Terhubung' : systemStatus === 'offline' ? 'Terputus' : 'Menghubungkan...'}
                actions={
                    <>
                        <button
                            type="button"
                            onClick={() => setShowRekapModal(true)}
                            className="h-9 px-3 rounded-lg bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5"
                        >
                            <FiDownload size={14} /> Rekap Produksi
                        </button>
                        <button
                            type="button"
                            onClick={() => onNavigate('digital-printing')}
                            className="h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
                        >
                            <FiPlus size={15} /> Buat SPK Baru
                        </button>
                    </>
                }
            />

            <StatStrip
                columns={4}
                items={[
                    { label: 'Total Antrian', value: summary.byStatus?.['Menunggu Antrian'] || 0, icon: <FiClock />, tone: 'slate', sub: 'Menunggu' },
                    { label: 'Proses Produksi', value: (summary.byStatus?.['Dalam Proses Cetak'] || 0) + (summary.byStatus?.['Finishing'] || 0), icon: <FiActivity />, tone: 'amber', sub: 'Berjalan' },
                    { label: 'Selesai / Siap', value: (summary.byStatus?.['Selesai'] || 0) + (summary.byStatus?.['Siap Diambil'] || 0), icon: <FiCheckCircle />, tone: 'emerald', sub: 'Siap Serah' },
                    { label: 'Sudah Diambil', value: summary.byStatus?.['Diambil'] || 0, icon: <FiPackage />, tone: 'blue', sub: 'Tuntas' },
                ]}
            />

            <div className="bg-white dark:bg-[#111c2e] rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
                <DataToolbar
                    search={search}
                    onSearchChange={(v) => { setSearch(v); setCurrentPage(1); }}
                    searchPlaceholder="Cari nomor SPK atau pelanggan..."
                    leftSlot={
                        <div className="flex items-center gap-2 flex-wrap">
                            <select
                                value={activeKategori}
                                onChange={(e) => setActiveKategori(e.target.value)}
                                className="h-9 px-2.5 rounded-lg bg-white dark:bg-[#0b1320] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none"
                            >
                                <option value="Semua">Semua Kategori</option>
                                <option value="Digital Printing">Digital Printing</option>
                                <option value="Cetak Offset">Cetak Offset</option>
                            </select>
                            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                                {STATUS_FILTERS.map(f => (
                                    <button
                                        key={f.value}
                                        type="button"
                                        onClick={() => setActiveFilter(f.value)}
                                        className={`px-2.5 py-1 rounded-md font-semibold text-xs whitespace-nowrap transition-colors ${activeFilter === f.value
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-white dark:bg-[#0b1320] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                                            }`}
                                    >
                                        {f.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    }
                    rightSlot={<ViewModeToggle viewMode={viewMode} onChange={setViewMode} />}
                />

                <div className="overflow-x-auto">
                    {loading ? (
                        <div className="py-16 text-center text-slate-400">
                            <div className="size-7 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                            <p className="text-xs font-semibold uppercase">Menghubungkan ke server produksi...</p>
                        </div>
                    ) : displayedSPK.length === 0 ? (
                        <div className="py-16 text-center text-slate-400">
                            <FiFileText size={34} className="mx-auto mb-2 opacity-30" />
                            <p className="text-xs font-semibold uppercase">{search ? `Tidak ada hasil untuk "${search}"` : 'Belum ada Surat Perintah Kerja'}</p>
                        </div>
                    ) : viewMode === 'card' ? (
                        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                            {displayedSPK.map(spk => {
                                const sc = STATUS_COLORS[spk.status] || STATUS_COLORS['Menunggu Antrian'];
                                const dl = getDeadlineBadge(spk.deadline);
                                const ready = isReadyForBilling(spk);
                                return (
                                    <div
                                        key={spk.id}
                                        className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 transition-colors ${ready
                                            ? 'bg-emerald-50/40 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30'
                                            : 'bg-slate-50/70 dark:bg-slate-900/50 border-slate-200/80 dark:border-slate-800 hover:border-blue-400/70 dark:hover:border-blue-500/50'
                                            }`}
                                    >
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between gap-2">
                                                <span
                                                    className="text-xs font-bold text-blue-600 dark:text-blue-400 cursor-pointer inline-flex items-center gap-1 tabular-nums hover:underline"
                                                    onClick={() => onNavigate('spk-detail', { spkId: spk.id })}
                                                >
                                                    #{spk.spk_number} <FiArrowRight size={11} />
                                                </span>
                                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${sc.bg} ${sc.text}`}>
                                                    <span className={`size-1.5 rounded-full ${sc.dot}`} />
                                                    {sc.label}
                                                </span>
                                            </div>
                                            <div>
                                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{spk.customer_company || spk.customer_name}</p>
                                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">{spk.product_name}</p>
                                            </div>
                                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-xs">
                                                <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                                                    {spk.product_qty} <span className="text-[10px] font-medium text-slate-400 uppercase">{spk.product_unit}</span>
                                                </span>
                                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${dl.color}`}>
                                                    {dl.icon} {dl.text}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-1">
                                            <span className="text-[10px] text-slate-400 tabular-nums">{formatDate(spk.created_at)}</span>
                                            <div className="inline-flex items-center gap-0.5">
                                                <button type="button" onClick={() => onNavigate('spk-detail', { spkId: spk.id })} className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10" title="Lihat Detail"><FiEye size={13} /></button>
                                                <button type="button" onClick={() => onNavigate('spk-detail', { spkId: spk.id })} className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-500/10" title="Edit SPK"><FiEdit size={13} /></button>
                                                {spk.status !== 'Batal' && (
                                                    <button type="button" onClick={() => onNavigate('print-spk', { spkId: spk.id })} className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-500/10" title="Cetak SPK"><FiPrinter size={13} /></button>
                                                )}
                                                {ready ? (
                                                    <button type="button" onClick={() => onNavigate('spk-settlement', { spkId: spk.id })} className="size-7 rounded-md flex items-center justify-center text-emerald-600 bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-600 hover:text-white" title="Pelunasan"><FiDollarSign size={13} /></button>
                                                ) : (
                                                    !['Batal', 'Selesai', 'Siap Diambil', 'Diambil'].includes(spk.status) && (
                                                        <button type="button" onClick={() => handleCancelSPK(spk.id, spk.spk_number)} className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10" title="Batalkan SPK"><FiXCircle size={13} /></button>
                                                    )
                                                )}
                                                <button type="button" onClick={() => handleDeleteSPK(spk.id, spk.spk_number)} className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10" title="Hapus SPK"><FiTrash2 size={13} /></button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                        <th className="py-2.5 px-3">Nomor &amp; Tanggal</th>
                                        <th className="py-2.5 px-3">Pelanggan &amp; Item</th>
                                        <th className="py-2.5 px-3">Qty / Unit</th>
                                        <th className="py-2.5 px-3 text-center">Deadline</th>
                                        <th className="py-2.5 px-3">Status</th>
                                        <th className="py-2.5 px-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                                    {displayedSPK.map(spk => {
                                        const sc = STATUS_COLORS[spk.status] || STATUS_COLORS['Menunggu Antrian'];
                                        const dl = getDeadlineBadge(spk.deadline);
                                        const ready = isReadyForBilling(spk);

                                        return (
                                            <tr
                                                key={spk.id}
                                                className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${ready ? 'bg-emerald-50/40 dark:bg-emerald-500/5' : ''}`}
                                            >
                                                <td className="py-2 px-3">
                                                    <span
                                                        className="font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer tabular-nums block"
                                                        onClick={() => onNavigate('spk-detail', { spkId: spk.id })}
                                                    >
                                                        #{spk.spk_number}
                                                    </span>
                                                    <span className="text-[10px] text-slate-400 tabular-nums">{formatDate(spk.created_at)}</span>
                                                </td>
                                                <td className="py-2 px-3">
                                                    <p className="font-bold text-slate-900 dark:text-white truncate max-w-[260px]">
                                                        {spk.customer_company || spk.customer_name}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                                                        {spk.product_name}
                                                    </p>
                                                </td>
                                                <td className="py-2 px-3 tabular-nums">
                                                    <span className="font-bold text-slate-900 dark:text-white">{spk.product_qty}</span>{' '}
                                                    <span className="text-[10px] text-slate-400 uppercase">{spk.product_unit}</span>
                                                </td>
                                                <td className="py-2 px-3 text-center">
                                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase whitespace-nowrap ${dl.color}`}>
                                                        {dl.icon} {dl.text}
                                                    </span>
                                                </td>
                                                <td className="py-2 px-3 whitespace-nowrap">
                                                    <div className="flex items-center gap-2">
                                                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${sc.bg} ${sc.text}`}>
                                                            <span className={`size-1.5 rounded-full ${sc.dot}`} />
                                                            {sc.label}
                                                        </span>
                                                        {ready && (
                                                            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">• Siap Bayar</span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="py-2 px-3 text-right whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => onNavigate('spk-detail', { spkId: spk.id })}
                                                            className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10"
                                                            title="Lihat Detail"
                                                        >
                                                            <FiEye size={14} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => onNavigate('spk-detail', { spkId: spk.id })}
                                                            className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-500/10"
                                                            title="Edit SPK"
                                                        >
                                                            <FiEdit size={14} />
                                                        </button>
                                                        {spk.status !== 'Batal' && (
                                                            <button
                                                                type="button"
                                                                onClick={() => onNavigate('print-spk', { spkId: spk.id })}
                                                                className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-500/10"
                                                                title="Cetak SPK"
                                                            >
                                                                <FiPrinter size={14} />
                                                            </button>
                                                        )}
                                                        {ready ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => onNavigate('spk-settlement', { spkId: spk.id })}
                                                                className="size-7 rounded-md flex items-center justify-center text-emerald-600 bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-600 hover:text-white"
                                                                title="Pelunasan"
                                                            >
                                                                <FiDollarSign size={14} />
                                                            </button>
                                                        ) : (
                                                            !['Batal', 'Selesai', 'Siap Diambil', 'Diambil'].includes(spk.status) && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleCancelSPK(spk.id, spk.spk_number)}
                                                                    className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                                                                    title="Batalkan SPK"
                                                                >
                                                                    <FiXCircle size={14} />
                                                                </button>
                                                            )
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteSPK(spk.id, spk.spk_number)}
                                                            className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                                                            title="Hapus SPK"
                                                        >
                                                            <FiTrash2 size={14} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                    )}
                </div>

                <CompactPagination
                    page={currentPage}
                    totalPages={totalPages}
                    totalItems={spkList.length}
                    perPage={itemsPerPage}
                    onPageChange={setCurrentPage}
                    itemLabel="SPK"
                />
            </div>

            {cancelModal && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[2000] flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && setCancelModal(null)}>
                    <div className="bg-white dark:bg-[#111c2e] rounded-xl w-full max-w-sm shadow-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <div className="size-9 rounded-lg bg-rose-100 dark:bg-rose-500/20 text-rose-600 flex items-center justify-center">
                                    <FiAlertCircle size={18} />
                                </div>
                                <div>
                                    <h3 className="text-xs font-bold text-rose-600 uppercase">Batalkan SPK?</h3>
                                    <p className="text-xs text-slate-500">#{cancelModal.spk_number}</p>
                                </div>
                            </div>
                            <button onClick={() => setCancelModal(null)} className="p-1 text-slate-400 hover:text-rose-500"><FiXCircle size={16} /></button>
                        </div>
                        <div className="bg-rose-50 dark:bg-rose-500/10 p-3 rounded-lg border border-rose-200 dark:border-rose-500/20 text-xs text-rose-900 dark:text-rose-200">
                            Apakah Anda yakin ingin membatalkan SPK ini? Tindakan ini <b>tidak dapat dibatalkan</b>.
                        </div>
                        <div className="flex gap-2">
                            <button onClick={() => setCancelModal(null)} className="flex-1 h-9 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold rounded-lg text-xs">
                                Kembali
                            </button>
                            <button onClick={confirmCancelSPK} className="flex-1 h-9 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-lg text-xs flex items-center justify-center gap-1.5">
                                <FiXCircle size={14} /> Iya, Batalkan
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showRekapModal && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => !isExporting && setShowRekapModal(false)} />
                    <div className="relative w-full max-w-5xl max-h-[90vh] bg-white dark:bg-[#111c2e] rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                            <div>
                                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                    <FiActivity className="text-blue-600" /> Audit Rekap Produksi SPK
                                </h2>
                                <p className="text-xs text-slate-500">Pratinjau laporan daftar perintah cetak aktif dan arsip.</p>
                            </div>
                            <button
                                onClick={() => setShowRekapModal(false)}
                                disabled={isExporting}
                                className="p-1.5 bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 dark:bg-slate-800 rounded-lg"
                            >
                                <FiXCircle size={18} />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-5 custom-scrollbar bg-slate-100 dark:bg-[#0b1320]">
                            <div id="rekap-pdf-content" className="max-w-[794px] mx-auto bg-white p-10 shadow-sm">
                                <div className="flex items-center justify-between border-b-4 border-slate-900 pb-4 mb-6">
                                    <div>
                                        <h2 className="text-2xl font-black text-slate-900 tracking-tight uppercase">Rekapitulasi SPK</h2>
                                        <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-1">CV. Abadi Jaya Percetakan &amp; POS</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tanggal Laporan</p>
                                        <p className="text-sm font-black text-slate-900">{new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
                                    </div>
                                </div>

                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b-2 border-slate-300 text-[10px] font-black uppercase text-slate-500">
                                            <th className="py-2">Nomor SPK</th>
                                            <th className="py-2">Pemesan</th>
                                            <th className="py-2">Item Produk</th>
                                            <th className="py-2">Qty</th>
                                            <th className="py-2">Deadline</th>
                                            <th className="py-2 text-right">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {spkList.map(spk => (
                                            <tr key={spk.id} className={spk.status === 'Batal' ? 'bg-rose-50/50' : ''}>
                                                <td className="py-2 text-xs font-bold text-slate-800">#{spk.spk_number}</td>
                                                <td className="py-2 text-xs text-slate-700 font-medium">{spk.customer_company || spk.customer_name}</td>
                                                <td className="py-2 text-xs text-slate-700 max-w-[160px] truncate">{spk.product_name}</td>
                                                <td className="py-2 text-xs text-slate-700 font-bold">{spk.product_qty} {spk.product_unit}</td>
                                                <td className="py-2 text-xs text-slate-600">{formatDate(spk.deadline).split(',')[0]}</td>
                                                <td className="py-2 text-xs text-right font-bold uppercase">
                                                    <span className={
                                                        spk.status === 'Selesai' || spk.status === 'Diambil' ? 'text-emerald-600' :
                                                            spk.status === 'Batal' ? 'text-rose-500' : 'text-amber-500'
                                                    }>{spk.status}</span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>

                                <div className="mt-8 text-center text-slate-400 text-[10px] uppercase tracking-widest font-bold">
                                    Dicetak otomatis oleh Sistem Abadi Jaya POS pada {new Date().toLocaleString('id-ID')}
                                </div>
                            </div>
                        </div>

                        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between">
                            <p className="text-xs font-bold text-slate-500 uppercase">Format Laporan A4</p>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => setShowRekapModal(false)}
                                    disabled={isExporting}
                                    className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 font-bold text-xs text-slate-600 dark:text-slate-300"
                                >
                                    Batal
                                </button>
                                <button
                                    onClick={async () => {
                                        setIsExporting(true);
                                        const element = document.getElementById('rekap-pdf-content');
                                        try {
                                            await html2pdf().from(element).set({
                                                margin: 10,
                                                filename: `Rekap_Produksi_${new Date().toISOString().split('T')[0]}.pdf`,
                                                image: { type: 'jpeg', quality: 0.98 },
                                                html2canvas: { scale: 2, useCORS: true },
                                                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
                                            }).save();
                                        } catch (err) {
                                            console.error('Error generating PDF:', err);
                                        } finally {
                                            setIsExporting(false);
                                        }
                                    }}
                                    disabled={isExporting}
                                    className="h-9 px-4 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 disabled:opacity-50"
                                >
                                    <FiDownload size={14} />
                                    {isExporting ? 'Memproses PDF...' : 'Unduh Laporan PDF'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
