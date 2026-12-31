import { useState, useMemo, useEffect } from 'react';
import Swal from 'sweetalert2';
import api from '../services/api';
import { useToast } from '../contexts/ToastContext';
import { formatRupiah, formatDate } from '../utils';
import Modal from '../components/Modal';
import PageHeader from '../components/ui/PageHeader';
import StatStrip from '../components/ui/StatStrip';
import DataToolbar from '../components/ui/DataToolbar';
import CompactPagination from '../components/ui/CompactPagination';
import ViewModeToggle from '../components/ui/ViewModeToggle';
import {
    FiDollarSign, FiPlus, FiEdit, FiTrash2, FiSave,
    FiArrowUpCircle, FiArrowDownCircle, FiBookOpen,
    FiTrendingUp, FiTrendingDown, FiLoader, FiPrinter, FiRefreshCw
} from 'react-icons/fi';

const CATEGORIES_IN = ['Penjualan', 'Setoran Modal', 'Piutang Masuk', 'Pendapatan Lain'];
const CATEGORIES_OUT = ['Pembelian Stok', 'Gaji', 'Listrik & Air', 'Sewa', 'Operasional', 'Pengeluaran Lain'];

const emptyForm = { date: new Date().toISOString().slice(0, 10), description: '', amount: '', type: 'in', category: '', reference: '' };

export default function FinancePage({ storeSettings }) {
    const { showToast } = useToast();
    const [cashFlow, setCashFlow] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('journal');
    const [search, setSearch] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [editItem, setEditItem] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [confirmDelete, setConfirmDelete] = useState(null);
    const [page, setPage] = useState(1);
    const [viewMode, setViewMode] = useState('card');
    const PER_PAGE = 15;

    const loadData = async () => {
        try {
            setLoading(true);
            const res = await api.get('/finance');
            setCashFlow(res.data);
        } catch (error) {
            console.error(error);
            showToast('Gagal memuat data keuangan', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const filtered = useMemo(() => {
        const q = search.toLowerCase();
        return cashFlow.filter(c => {
            const matchSearch = !q || (c.description || '').toLowerCase().includes(q) || (c.category || '').toLowerCase().includes(q);
            if (activeTab === 'in') return matchSearch && c.type === 'in';
            if (activeTab === 'out') return matchSearch && c.type === 'out';
            return matchSearch;
        }).sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
    }, [cashFlow, search, activeTab]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
    const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

    const totalIn = cashFlow.filter(c => c.type === 'in').reduce((s, c) => s + (Number(c.amount) || 0), 0);
    const totalOut = cashFlow.filter(c => c.type === 'out').reduce((s, c) => s + (Number(c.amount) || 0), 0);
    const saldo = totalIn - totalOut;

    const openAdd = (type) => { setEditItem(null); setForm({ ...emptyForm, type: type || 'in' }); setShowModal(true); };
    const openEdit = (c) => { setEditItem(c); setForm({ date: (c.date || c.createdAt || '').slice(0, 10), description: c.description || '', amount: c.amount || '', type: c.type || 'in', category: c.category || '', reference: c.reference || '' }); setShowModal(true); };

    const handleSave = async () => {
        if (!form.description.trim() || !form.amount) {
            showToast('Lengkapi deskripsi dan jumlah!', 'warning');
            return;
        }
        try {
            const record = { ...form, amount: Number(form.amount) || 0 };
            if (editItem) {
                await api.put(`/finance/${editItem.id}`, record);
                showToast('Entri berhasil diupdate!', 'success');
            } else {
                await api.post('/finance', record);
                showToast('Entri berhasil ditambahkan!', 'success');
            }
            setShowModal(false);
            loadData();
        } catch (error) {
            console.error(error);
            showToast('Gagal menyimpan data', 'error');
        }
    };

    const handleDelete = async (id) => {
        try {
            await api.delete(`/finance/${id}`);
            showToast('Entri berhasil dihapus!', 'success');
            setConfirmDelete(null);
            loadData();
        } catch (error) {
            console.error(error);
            showToast('Gagal menghapus entri', 'error');
        }
    };

    const handleReconcile = async () => {
        const result = await Swal.fire({
            title: 'Jalankan Sinkronisasi Data?',
            text: 'Sistem akan mengecek transaksi yang belum tercatat di Kas Umum.',
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#2563eb',
            confirmButtonText: 'Ya, Sinkronkan',
            cancelButtonText: 'Batal'
        });
        if (!result.isConfirmed) return;
        try {
            setLoading(true);
            const res = await api.post('/finance/reconcile');
            showToast(res.data.message || 'Sinkronisasi berhasil!', 'success');
            loadData();
        } catch (error) {
            console.error(error);
            showToast('Gagal sinkronisasi data', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handlePrintJournal = () => {
        const windowPrint = window.open('', '', 'width=1000,height=800');
        const rowsHtml = filtered.map((c, i) => `
            <tr>
                <td style="text-align:center">${i + 1}</td>
                <td>${formatDate(c.date || c.createdAt)}</td>
                <td>${c.description}</td>
                <td><span style="font-size: 10px; color: #666">${c.category || '-'}</span></td>
                <td>${c.reference || '-'}</td>
                <td style="text-align:right; color: #059669">${c.type === 'in' ? formatRupiah(c.amount) : '-'}</td>
                <td style="text-align:right; color: #dc2626">${c.type === 'out' ? formatRupiah(c.amount) : '-'}</td>
            </tr>
        `).join('');

        const tabTitle = activeTab === 'journal' ? 'JURNAL UMUM' : activeTab === 'in' ? 'LAPORAN KAS MASUK' : 'LAPORAN KAS KELUAR';

        windowPrint.document.write(`
            <html>
                <head>
                    <title>Cetak ${tabTitle}</title>
                    <style>
                        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;900&display=swap');
                        body { font-family: 'Inter', sans-serif; padding: 40px; color: #1e293b; }
                        .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 30px; }
                        .brand-info h1 { margin: 0; font-size: 24px; font-weight: 900; color: #2563eb; }
                        .brand-info p { margin: 5px 0 0; font-size: 11px; color: #64748b; font-weight: bold; max-width: 300px; }
                        .report-title { text-align: right; }
                        .report-title h2 { margin: 0; font-size: 18px; font-weight: 900; color: #1e293b; text-transform: uppercase; letter-spacing: 1px; }
                        .report-title p { margin: 5px 0 0; font-size: 10px; color: #94a3b8; font-weight: bold; }
                        table { width: 100%; border-collapse: collapse; margin-bottom: 30px; font-size: 12px; }
                        th { background: #f8fafc; padding: 12px 10px; text-align: left; border-bottom: 2px solid #e2e8f0; color: #64748b; text-transform: uppercase; font-weight: 800; letter-spacing: 0.5px; }
                        td { padding: 12px 10px; border-bottom: 1px solid #f1f5f9; font-weight: 500; }
                        .summary-box { display: flex; justify-content: flex-end; gap: 40px; padding: 20px; background: #f8fafc; border-radius: 12px; }
                        .summary-item { text-align: right; }
                        .summary-item label { display: block; font-size: 9px; font-weight: 800; color: #94a3b8; text-transform: uppercase; margin-bottom: 5px; }
                        .summary-item span { font-size: 16px; font-weight: 900; }
                        .footer { margin-top: 50px; display: flex; justify-content: space-between; font-size: 12px; }
                        .sign-box { text-align: center; width: 200px; }
                        .sign-line { margin-top: 60px; border-top: 1px solid #1e293b; padding-top: 5px; font-weight: bold; }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <div class="brand-info">
                            <h1>${storeSettings?.name || ''}</h1>
                            <p>${storeSettings?.address || ''}<br/>WA: ${storeSettings?.phone || ''}</p>
                        </div>
                        <div class="report-title">
                            <h2>${tabTitle}</h2>
                            <p>Dicetak pada: ${new Date().toLocaleString('id-ID')}</p>
                        </div>
                    </div>
                    <table>
                        <thead>
                            <tr>
                                <th style="width: 30px">No</th>
                                <th style="width: 100px">Tanggal</th>
                                <th>Deskripsi</th>
                                <th style="width: 100px">Kategori</th>
                                <th style="width: 120px">Referensi</th>
                                <th style="width: 120px; text-align:right">Masuk (Rp)</th>
                                <th style="width: 120px; text-align:right">Keluar (Rp)</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                    <div class="summary-box">
                        <div class="summary-item"><label>Total Kas Masuk</label><span style="color: #059669">${formatRupiah(filtered.filter(c => c.type === 'in').reduce((s, c) => s + (Number(c.amount) || 0), 0))}</span></div>
                        <div class="summary-item"><label>Total Kas Keluar</label><span style="color: #dc2626">${formatRupiah(filtered.filter(c => c.type === 'out').reduce((s, c) => s + (Number(c.amount) || 0), 0))}</span></div>
                        <div class="summary-item"><label>Saldo Periode</label><span style="color: #2563eb">${formatRupiah(filtered.filter(c => c.type === 'in').reduce((s, c) => s + (Number(c.amount) || 0), 0) - filtered.filter(c => c.type === 'out').reduce((s, c) => s + (Number(c.amount) || 0), 0))}</span></div>
                    </div>
                    <div class="footer">
                        <div class="sign-box"><div>Mengetahui,</div><div class="sign-line">Pemilik Toko</div></div>
                        <div class="sign-box"><div>Dibuat Oleh,</div><div class="sign-line">Admin Keuangan</div></div>
                    </div>
                    <script>setTimeout(() => { window.print(); window.close(); }, 1000);</script>
                </body>
            </html>
        `);
        windowPrint.document.close();
    };

    const inputClass = 'w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none';

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            <PageHeader
                icon={<FiDollarSign />}
                title="Kas & Keuangan"
                subtitle="Jurnal umum, kas masuk & keluar"
                actions={
                    <>
                        <button
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                            onClick={handleReconcile}
                        >
                            <FiRefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Sinkron
                        </button>
                        <button
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                            onClick={handlePrintJournal}
                        >
                            <FiPrinter size={13} /> Cetak Jurnal
                        </button>
                        <button
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                            onClick={() => openAdd('in')}
                        >
                            <FiArrowDownCircle size={13} /> Kas Masuk
                        </button>
                        <button
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                            onClick={() => openAdd('out')}
                        >
                            <FiArrowUpCircle size={13} /> Kas Keluar
                        </button>
                    </>
                }
            />

            <StatStrip
                columns={4}
                items={[
                    { label: 'Kas Masuk', value: formatRupiah(totalIn), sub: 'Total Debit', icon: <FiTrendingUp />, tone: 'emerald' },
                    { label: 'Kas Keluar', value: formatRupiah(totalOut), sub: 'Total Kredit', icon: <FiTrendingDown />, tone: 'rose' },
                    { label: 'Saldo Akhir', value: formatRupiah(saldo), sub: 'Net Balance', icon: <FiDollarSign />, tone: saldo >= 0 ? 'blue' : 'orange' },
                    { label: 'Total Entri', value: cashFlow.length, sub: 'Catatan Jurnal', icon: <FiBookOpen />, tone: 'teal' },
                ]}
            />

            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="p-3.5 border-b border-slate-100 dark:border-slate-800">
                    <DataToolbar
                        search={search}
                        onSearchChange={val => { setSearch(val); setPage(1); }}
                        searchPlaceholder="Cari deskripsi / kategori..."
                        leftSlot={
                            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                                {[
                                    { key: 'journal', label: 'Jurnal Umum' },
                                    { key: 'in', label: 'Kas Masuk' },
                                    { key: 'out', label: 'Kas Keluar' },
                                ].map(t => (
                                    <button
                                        key={t.key}
                                        className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${activeTab === t.key ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'}`}
                                        onClick={() => { setActiveTab(t.key); setPage(1); }}
                                    >
                                        {t.label}
                                    </button>
                                ))}
                            </div>
                        }
                        rightSlot={<ViewModeToggle viewMode={viewMode} onChange={setViewMode} />}
                    />
                </div>

                <div className="overflow-x-auto relative min-h-[260px]">
                    {loading && (
                        <div className="py-12 flex flex-col items-center justify-center">
                            <FiLoader className="animate-spin text-blue-600 mb-2" size={24} />
                            <p className="text-xs font-semibold text-slate-500">Memuat data keuangan...</p>
                        </div>
                    )}

                    {!loading && paginated.length === 0 ? (
                        <div className="py-14 flex flex-col items-center justify-center text-slate-400">
                            <FiBookOpen size={32} className="mb-2 opacity-30" />
                            <p className="text-xs font-semibold uppercase tracking-wider">Belum ada data jurnal</p>
                        </div>
                    ) : !loading && viewMode === 'card' ? (
                        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                            {paginated.map(c => {
                                const desc = c.description && c.description.includes('GAJI') && c.description.includes('PERIODE') && c.description.length > 50
                                    ? c.description.replace(/GAJI\s+[0-9a-fA-F-]{36}\s+PERIODE/, 'GAJI KARYAWAN PERIODE')
                                    : c.description;
                                return (
                                    <div
                                        key={c.id}
                                        className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2.5 hover:border-blue-400/70 dark:hover:border-blue-500/50 transition-colors"
                                    >
                                        <div className="space-y-2">
                                            <div className="flex items-start justify-between gap-2">
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${c.type === 'in' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400' : 'bg-rose-50 text-rose-700 dark:bg-rose-900/20 dark:text-rose-400'}`}>
                                                    {c.category || (c.type === 'in' ? 'Kas Masuk' : 'Kas Keluar')}
                                                </span>
                                                <span className="text-[11px] font-medium text-slate-400 tabular-nums shrink-0">
                                                    {formatDate(c.date || c.createdAt)}
                                                </span>
                                            </div>
                                            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 line-clamp-2">{desc}</p>
                                            <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-slate-800">
                                                <span className="text-[10px] font-semibold text-slate-500 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded tabular-nums truncate max-w-[120px]">
                                                    {c.reference || 'Non-Ref'}
                                                </span>
                                                <span className={`text-sm font-bold tabular-nums ${c.type === 'in' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                                    {c.type === 'in' ? '+' : '-'}{formatRupiah(c.amount)}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-end gap-1">
                                            <button className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-md transition-colors cursor-pointer" onClick={() => openEdit(c)} title="Edit">
                                                <FiEdit size={13} />
                                            </button>
                                            <button className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-md transition-colors cursor-pointer" onClick={() => setConfirmDelete(c)} title="Hapus">
                                                <FiTrash2 size={13} />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : !loading && (
                        <table className="w-full text-left border-collapse md:min-w-[780px]">
                            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800">
                                <tr>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tanggal</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Keterangan</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Kategori</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Referensi</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Masuk</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Keluar</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {paginated.map(c => (
                                    <tr key={c.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                                        <td className="py-2.5 px-3 text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
                                            {formatDate(c.date || c.createdAt)}
                                        </td>
                                        <td className="py-2.5 px-3 text-xs font-semibold text-slate-800 dark:text-slate-100 max-w-sm">
                                            {c.description && c.description.includes('GAJI') && c.description.includes('PERIODE') && c.description.length > 50
                                                ? c.description.replace(/GAJI\s+[0-9a-fA-F-]{36}\s+PERIODE/, 'GAJI KARYAWAN PERIODE')
                                                : c.description}
                                        </td>
                                        <td className="py-2.5 px-3">
                                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${c.type === 'in' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400' : 'bg-rose-50 text-rose-700 dark:bg-rose-900/20 dark:text-rose-400'}`}>
                                                {c.category || (c.type === 'in' ? 'Masuk' : 'Keluar')}
                                            </span>
                                        </td>
                                        <td className="py-2.5 px-3">
                                            <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded tabular-nums">
                                                {c.reference || '—'}
                                            </span>
                                        </td>
                                        <td className="py-2.5 px-3 text-right text-xs font-bold tabular-nums">
                                            <span className={c.type === 'in' ? 'text-emerald-600' : 'text-slate-300 dark:text-slate-700'}>
                                                {c.type === 'in' ? formatRupiah(c.amount) : '—'}
                                            </span>
                                        </td>
                                        <td className="py-2.5 px-3 text-right text-xs font-bold tabular-nums">
                                            <span className={c.type === 'out' ? 'text-rose-600' : 'text-slate-300 dark:text-slate-700'}>
                                                {c.type === 'out' ? formatRupiah(c.amount) : '—'}
                                            </span>
                                        </td>
                                        <td className="py-2.5 px-3 text-right">
                                            <div className="inline-flex justify-end gap-1">
                                                <button className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-md transition-colors cursor-pointer" onClick={() => openEdit(c)} title="Edit">
                                                    <FiEdit size={14} />
                                                </button>
                                                <button className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-md transition-colors cursor-pointer" onClick={() => setConfirmDelete(c)} title="Hapus">
                                                    <FiTrash2 size={14} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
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
                            itemLabel="entri"
                        />
                    </div>
                )}
            </div>

            {/* Form Modal */}
            <Modal
                isOpen={showModal}
                onClose={() => setShowModal(false)}
                title={editItem ? 'Edit Entri Kas' : 'Tambah Arus Kas Baru'}
                icon={editItem ? <FiEdit className="text-blue-600" /> : <FiPlus className="text-emerald-600" />}
                footer={
                    <div className="flex gap-2.5 w-full">
                        <button className="flex-1 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50" onClick={() => setShowModal(false)}>
                            Batal
                        </button>
                        <button className="flex-[1.5] py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5" onClick={handleSave}>
                            <FiSave size={14} /> Simpan Entri Kas
                        </button>
                    </div>
                }
            >
                <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Tanggal</label>
                            <input className={inputClass} type="date" value={form.date} onChange={e => set('date', e.target.value)} />
                        </div>
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Jenis Kas</label>
                            <select className={inputClass} value={form.type} onChange={e => set('type', e.target.value)}>
                                <option value="in">Kas Masuk (Debit)</option>
                                <option value="out">Kas Keluar (Kredit)</option>
                            </select>
                        </div>
                    </div>
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Keterangan / Deskripsi *</label>
                        <input className={inputClass} placeholder="Contoh: Penjualan ATK atau Bayar Listrik" value={form.description} onChange={e => set('description', e.target.value)} />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Jumlah (Rp) *</label>
                            <input className={`${inputClass} font-bold tabular-nums`} type="number" min="0" placeholder="0" value={form.amount} onChange={e => set('amount', e.target.value)} />
                        </div>
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Kategori</label>
                            <select className={inputClass} value={form.category} onChange={e => set('category', e.target.value)}>
                                <option value="">-- Pilih Kategori --</option>
                                {(form.type === 'in' ? CATEGORIES_IN : CATEGORIES_OUT).map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                        </div>
                    </div>
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">No. Referensi / Bukti (Opsional)</label>
                        <input className={inputClass} placeholder="INV-2026-001" value={form.reference} onChange={e => set('reference', e.target.value)} />
                    </div>
                </div>
            </Modal>

            {/* Confirm Delete Modal */}
            <Modal
                isOpen={!!confirmDelete}
                onClose={() => setConfirmDelete(null)}
                title="Hapus Entri Kas"
                icon={<FiTrash2 className="text-rose-600" />}
                footer={
                    <div className="flex gap-2.5 w-full">
                        <button className="flex-1 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300" onClick={() => setConfirmDelete(null)}>
                            Batal
                        </button>
                        <button className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold" onClick={() => handleDelete(confirmDelete.id)}>
                            Ya, Hapus
                        </button>
                    </div>
                }
            >
                <div className="text-center py-2 space-y-2">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">Yakin ingin menghapus entri "{confirmDelete?.description}"?</p>
                    <p className="text-xs text-slate-500">Tindakan ini tidak dapat dibatalkan.</p>
                </div>
            </Modal>
        </div>
    );
}
