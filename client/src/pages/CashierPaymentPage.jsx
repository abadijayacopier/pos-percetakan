import { useState, useMemo, useEffect } from 'react';
import api from '../services/api';
import { formatRupiah, formatDateTime } from '../utils';
import Swal from 'sweetalert2';
import Modal from '../components/Modal';
import PageHeader from '../components/ui/PageHeader';
import StatStrip from '../components/ui/StatStrip';
import DataToolbar from '../components/ui/DataToolbar';
import CompactPagination from '../components/ui/CompactPagination';
import ViewModeToggle from '../components/ui/ViewModeToggle';
import { useAuth } from '../contexts/AuthContext';
import {
    FiCreditCard, FiCheckCircle, FiClock, FiDollarSign,
    FiPrinter, FiAlertTriangle, FiTrendingUp,
    FiEdit, FiTrash2, FiMessageCircle, FiPlus, FiFileText,
    FiCalendar
} from 'react-icons/fi';

export default function CashierPaymentPage({ onNavigate }) {
    const { user } = useAuth();
    const [transactions, setTransactions] = useState([]);
    const [search, setSearch] = useState('');
    const [filterStatus, setFilterStatus] = useState('all');
    const [viewMode, setViewMode] = useState('card');
    const [selectedTrx, setSelectedTrx] = useState(null);
    const [payMethod, setPayMethod] = useState('tunai');
    const [amountPaid, setAmountPaid] = useState('');
    const [page, setPage] = useState(1);
    const [waNumber, setWaNumber] = useState('');
    const PER_PAGE = 15;

    const [selectedEditTrx, setSelectedEditTrx] = useState(null);
    const [editForm, setEditForm] = useState({ customerName: '', paidAmount: '', paymentType: '', notes: '' });
    const [editItems, setEditItems] = useState([]);
    const [editDiscount, setEditDiscount] = useState(0);
    const [selectedDeleteTrx, setSelectedDeleteTrx] = useState(null);
    const [settleNotes, setSettleNotes] = useState('');

    const loadData = async () => {
        try {
            const { data } = await api.get('/transactions');
            setTransactions(data.map(t => ({
                ...t,
                invoiceNo: t.invoice_no || t.invoiceNo,
                customerName: t.customer_name || t.customerName,
                paidAmount: t.paid || t.paidAmount,
                paymentType: t.payment_type || t.paymentType,
                settledAt: t.updated_at || t.settledAt,
                date: t.date
            })));
        } catch (e) { console.error(e); }
    };

    useEffect(() => { loadData(); }, []);

    const reload = () => loadData();

    const filtered = useMemo(() => {
        const q = search.toLowerCase();
        return transactions.filter(t => {
            const matchSearch = !q || (t.invoiceNo || '').toLowerCase().includes(q) || (t.customerName || '').toLowerCase().includes(q);
            const isLunas = t.status === 'paid';
            if (filterStatus === 'lunas') return matchSearch && isLunas;
            if (filterStatus === 'belum') return matchSearch && !isLunas;
            return matchSearch;
        });
    }, [transactions, search, filterStatus]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
    const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

    const totalPaid = transactions.filter(t => t.status === 'paid').length;
    const totalUnpaid = transactions.filter(t => t.status !== 'paid').length;
    const totalRevenue = transactions.reduce((s, t) => s + (t.paidAmount || 0), 0);

    const handlePrintReceipt = (trx) => {
        if (!onNavigate) return;
        const paid = trx.paidAmount || 0;
        const receiptData = {
            invoiceNo: trx.invoiceNo,
            date: formatDateTime(trx.settledAt || trx.date || new Date().toISOString()),
            cashier: user?.name || 'Kasir',
            customer: trx.customerName || 'Umum',
            items: (trx.items || []).map(i => ({
                name: i.name || 'Item',
                qty: i.qty || 1,
                price: i.price || 0,
                subtotal: i.subtotal || (i.qty * i.price) || 0,
                note: i.note || ''
            })),
            subtotal: trx.subtotal || trx.total,
            discount: trx.discount || 0,
            tax: trx.tax || trx.tax_amount || 0,
            total: trx.total,
            paymentMethod: trx.paymentType || 'Tunai',
            paid: paid,
            changeAmount: trx.change_amount || trx.changeAmount || (paid > trx.total ? paid - trx.total : 0),
            notes: trx.notes || '',
            status: trx.status || (paid >= trx.total ? 'paid' : 'debt')
        };
        onNavigate('print-receipt', { receipt: receiptData });
    };

    const openSettle = (trx) => {
        setSelectedTrx(trx);
        setAmountPaid(trx.total - (trx.paidAmount || 0));
        setWaNumber(trx.customer_wa || '');
        setSettleNotes(trx.notes || '');
        setPayMethod('tunai');
    };

    const handleSendWhatsApp = async (trx) => {
        let number = trx.customer_wa || trx.customerWa || '';

        if (!number) {
            const { value: typedNumber } = await Swal.fire({
                title: 'Kirim WhatsApp',
                text: `Masukkan nomor WhatsApp untuk ${trx.customerName || 'Pelanggan'}`,
                input: 'text',
                inputPlaceholder: 'Contoh: 08123456789',
                showCancelButton: true,
                confirmButtonText: 'Kirim Sekarang',
                cancelButtonText: 'Batal',
                confirmButtonColor: '#10b981',
                inputValidator: (value) => {
                    if (!value) return 'Nomor tidak boleh kosong!';
                    if (!/^\d+$/.test(value.replace(/[^0-9]/g, ''))) return 'Hanya masukkan angka!';
                }
            });

            if (typedNumber) number = typedNumber;
            else return;
        }

        let formattedNumber = number.replace(/[^0-9]/g, '');
        if (formattedNumber.startsWith('0')) {
            formattedNumber = '62' + formattedNumber.slice(1);
        } else if (!formattedNumber.startsWith('62') && formattedNumber.length > 5) {
            formattedNumber = '62' + formattedNumber;
        }

        const storeName = 'Abadi Jaya POS';
        const messageText = `Halo *${trx.customerName || 'Pelanggan'}*,\n\nTerima kasih telah berbelanja di *${storeName}*.\n\nBerikut detail transaksi Anda:\n--------------------------\nNo. Invoice: *${trx.invoiceNo}*\nTotal Tagihan: *${formatRupiah(trx.total)}*\nSudah Dibayar: *${formatRupiah(trx.paidAmount)}*\nSisa: *${formatRupiah(Math.max(0, trx.total - trx.paidAmount))}*\n--------------------------\n\nTerimakasih!`;

        try {
            Swal.fire({ title: 'Mengirim...', text: 'Sedang mengirim pesan via Gateway', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
            const res = await api.post('/wa-gateway/test', { to: formattedNumber, message: messageText });
            Swal.close();

            if (res.data.success) {
                Swal.fire({ icon: 'success', title: 'Berhasil!', text: 'Nota pelunasan terkirim otomatis.', timer: 2000, showConfirmButton: false });
            } else {
                throw new Error('Gateway response not success');
            }
        } catch (error) {
            console.warn('Gateway WA failed, falling back to manual link:', error);
            Swal.close();
            window.open(`https://wa.me/${formattedNumber}?text=${encodeURIComponent(messageText)}`, '_blank');
        }
    };

    const handleSettle = async () => {
        if (!selectedTrx) return;
        const paid = Number(amountPaid) || 0;
        try {
            await api.put(`/transactions/${selectedTrx.id}/pay`, {
                paidAmount: paid,
                paymentMethod: payMethod,
                customerWa: waNumber,
                notes: settleNotes
            });
            setSelectedTrx(null);
            setWaNumber('');
            reload();
        } catch (e) {
            console.error('Gagal melunasi:', e);
            Swal.fire({ icon: 'error', title: 'Gagal', text: 'Gagal melakukan pelunasan', timer: 3000 });
        }
    };

    const openEdit = (trx) => {
        setSelectedEditTrx(trx);
        setEditForm({
            customerName: trx.customerName || '',
            paidAmount: trx.paidAmount || 0,
            paymentType: trx.paymentType || 'tunai',
            notes: trx.notes || ''
        });
        setEditDiscount(trx.discount || 0);
        setEditItems((trx.items || []).map((item, idx) => ({
            _key: `ei-${idx}-${Date.now()}`,
            productId: item.productId || null,
            name: item.name || '',
            qty: item.qty || 1,
            price: item.price || 0,
            note: item.note || '',
            discount: item.discount || 0
        })));
    };

    const editSubtotal = editItems.reduce((s, i) => s + ((i.qty || 0) * (i.price || 0)), 0);
    const editTotal = editSubtotal - editDiscount;

    const addEditItem = () => {
        setEditItems(prev => [...prev, {
            _key: `new-${Date.now()}-${Math.random()}`,
            productId: null, name: '', qty: 1, price: 0, note: '', discount: 0
        }]);
    };

    const updateEditItem = (key, field, value) => {
        setEditItems(prev => prev.map(i => i._key === key ? { ...i, [field]: value } : i));
    };

    const removeEditItem = (key) => {
        setEditItems(prev => prev.filter(i => i._key !== key));
    };

    const handleEdit = async () => {
        if (!selectedEditTrx) return;
        if (editItems.length === 0) {
            Swal.fire({ icon: 'warning', title: 'Kosong', text: 'Minimal harus ada 1 item', timer: 2500 });
            return;
        }
        try {
            await api.put(`/transactions/${selectedEditTrx.id}`, {
                ...editForm,
                items: editItems.map(i => ({
                    productId: i.productId, name: i.name, qty: Number(i.qty) || 1,
                    price: Number(i.price) || 0, note: i.note || '', discount: i.discount || 0
                })),
                subtotal: editSubtotal,
                discount: editDiscount,
                total: editTotal
            });
            setSelectedEditTrx(null);
            reload();
            Swal.fire({ icon: 'success', title: 'Berhasil', text: 'Transaksi berhasil diupdate!', timer: 2000, showConfirmButton: false });
        } catch (e) {
            console.error(e);
            Swal.fire({ icon: 'error', title: 'Gagal', text: 'Gagal mengedit transaksi', timer: 3000 });
        }
    };

    const handleDelete = async () => {
        if (!selectedDeleteTrx) return;
        if (selectedDeleteTrx.status === 'paid') {
            Swal.fire({
                icon: 'error',
                title: 'Akses Ditolak',
                text: 'Transaksi yang sudah LUNAS tidak dapat dihapus untuk menjaga integritas laporan keuangan.',
                confirmButtonColor: '#2563eb'
            });
            setSelectedDeleteTrx(null);
            return;
        }
        try {
            await api.delete(`/transactions/${selectedDeleteTrx.id}`);
            setSelectedDeleteTrx(null);
            reload();
        } catch (e) {
            console.error(e);
            Swal.fire({ icon: 'error', title: 'Gagal', text: 'Gagal menghapus transaksi', timer: 3000 });
        }
    };

    const handleCancelSettle = async (trx) => {
        const { isConfirmed } = await Swal.fire({
            title: 'Batalkan Pelunasan?',
            text: `Invoice ${trx.invoiceNo} akan dikembalikan ke status BELUM LUNAS.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#e11d48',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, Batalkan!',
            cancelButtonText: 'Tutup'
        });

        if (isConfirmed) {
            try {
                await api.put(`/transactions/${trx.id}/cancel-settlement`);
                Swal.fire({ icon: 'success', title: 'Berhasil', text: 'Status pelunasan berhasil dibatalkan!', timer: 2000, showConfirmButton: false });
                reload();
            } catch (e) {
                console.error(e);
                Swal.fire({ icon: 'error', title: 'Gagal', text: 'Gagal membatalkan pelunasan', timer: 3000 });
            }
        }
    };

    const isAdminOrOwner = user?.role === 'admin' || user?.role === 'pemilik';
    const inputClass = 'w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none';

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            <PageHeader
                icon={<FiCreditCard />}
                title="Pelunasan Kasir"
                subtitle="Proses pembayaran, pelunasan tagihan, dan manajemen transaksi"
            />

            <StatStrip
                columns={3}
                items={[
                    { label: 'Lunas', value: totalPaid, sub: 'Transaksi Selesai', icon: <FiCheckCircle />, tone: 'emerald' },
                    { label: 'Belum Lunas', value: totalUnpaid, sub: 'Perlu Pelunasan', icon: <FiClock />, tone: 'amber' },
                    { label: 'Total Diterima', value: formatRupiah(totalRevenue), sub: 'Akumulasi Terbayar', icon: <FiTrendingUp />, tone: 'blue' },
                ]}
            />

            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="p-3.5 border-b border-slate-100 dark:border-slate-800">
                    <DataToolbar
                        search={search}
                        onSearchChange={v => { setSearch(v); setPage(1); }}
                        searchPlaceholder="Cari nomor invoice atau nama pelanggan..."
                        rightSlot={
                            <div className="flex items-center gap-2 overflow-x-auto">
                                <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                                    {[
                                        { key: 'all', label: 'Semua' },
                                        { key: 'belum', label: `Belum Lunas (${totalUnpaid})` },
                                        { key: 'lunas', label: `Lunas (${totalPaid})` },
                                    ].map(f => (
                                        <button
                                            key={f.key}
                                            onClick={() => { setFilterStatus(f.key); setPage(1); }}
                                            className={`px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${filterStatus === f.key ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}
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

                {paginated.length === 0 ? (
                    <div className="py-12 text-center text-slate-400">
                        <FiCreditCard size={30} className="mx-auto mb-2 opacity-30" />
                        <p className="text-xs font-semibold uppercase tracking-wider">Tidak ada data transaksi ditemukan</p>
                    </div>
                ) : viewMode === 'card' ? (
                    <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                        {paginated.map((t) => {
                            const paid = t.paidAmount || 0;
                            const remaining = t.total - paid;
                            const isLunas = t.status === 'paid';
                            return (
                                <div key={t.id} className="bg-slate-50/50 dark:bg-slate-800/30 rounded-xl p-3.5 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3">
                                    <div className="space-y-2.5">
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">{t.invoiceNo}</span>
                                                <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5 tabular-nums">
                                                    <FiCalendar size={11} /> {formatDateTime(t.date)}
                                                </p>
                                            </div>
                                            {isLunas ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 rounded-full text-[11px] font-semibold">
                                                    <FiCheckCircle size={11} /> Lunas
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 dark:bg-amber-900/20 text-amber-600 rounded-full text-[11px] font-semibold">
                                                    <FiAlertTriangle size={11} /> Belum
                                                </span>
                                            )}
                                        </div>

                                        <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                            {t.customerName || 'Pelanggan Umum'}
                                        </div>

                                        <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-200/70 dark:border-slate-700/70 text-center tabular-nums">
                                            <div>
                                                <span className="text-[10px] font-semibold text-slate-400 uppercase block">Total</span>
                                                <span className="text-xs font-bold text-slate-900 dark:text-white">{formatRupiah(t.total)}</span>
                                            </div>
                                            <div>
                                                <span className="text-[10px] font-semibold text-slate-400 uppercase block">Dibayar</span>
                                                <span className="text-xs font-bold text-emerald-600">{formatRupiah(paid)}</span>
                                            </div>
                                            <div>
                                                <span className="text-[10px] font-semibold text-slate-400 uppercase block">Sisa</span>
                                                <span className={`text-xs font-bold ${remaining > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                                                    {remaining > 0 ? formatRupiah(remaining) : 'Nihil'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1">
                                            {isAdminOrOwner && (
                                                <button onClick={() => openEdit(t)} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-md" title="Edit">
                                                    <FiEdit size={14} />
                                                </button>
                                            )}
                                            <button onClick={() => handleSendWhatsApp(t)} className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-md" title="Kirim WA">
                                                <FiMessageCircle size={14} />
                                            </button>
                                            {isAdminOrOwner && (
                                                <button
                                                    onClick={() => isLunas
                                                        ? Swal.fire({ icon: 'warning', title: 'Transaksi Terkunci', text: 'Transaksi yang sudah LUNAS tidak dapat dihapus.', confirmButtonColor: '#2563eb' })
                                                        : setSelectedDeleteTrx(t)}
                                                    className={`p-1.5 rounded-md ${isLunas ? 'text-slate-300 cursor-not-allowed' : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20'}`}
                                                    title={isLunas ? 'Terkunci' : 'Hapus'}
                                                >
                                                    <FiTrash2 size={14} />
                                                </button>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            {!isLunas && (
                                                <button onClick={() => openSettle(t)} className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-semibold flex items-center gap-1">
                                                    <FiDollarSign size={12} /> Lunasi
                                                </button>
                                            )}
                                            {isLunas && isAdminOrOwner && (
                                                <button onClick={() => handleCancelSettle(t)} className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-md text-xs font-semibold flex items-center gap-1">
                                                    <FiAlertTriangle size={12} /> Batal
                                                </button>
                                            )}
                                            <button onClick={() => handlePrintReceipt(t)} className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-md text-xs font-semibold flex items-center gap-1 border border-slate-200 dark:border-slate-700">
                                                <FiPrinter size={12} /> Struk
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse md:min-w-[820px]">
                            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800">
                                <tr>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">No. Invoice</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Pelanggan</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Total</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Dibayar</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Sisa</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Status</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                                {paginated.map((t) => {
                                    const paid = t.paidAmount || 0;
                                    const remaining = t.total - paid;
                                    const isLunas = t.status === 'paid';
                                    return (
                                        <tr key={t.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                                            <td className="py-2.5 px-3">
                                                <span className="font-bold text-slate-900 dark:text-white tabular-nums block">{t.invoiceNo}</span>
                                                <span className="text-[11px] text-slate-400 tabular-nums">{formatDateTime(t.date)}</span>
                                            </td>
                                            <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-100">
                                                {t.customerName || 'Pelanggan Umum'}
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-bold tabular-nums">{formatRupiah(t.total)}</td>
                                            <td className="py-2.5 px-3 text-right font-bold text-emerald-600 tabular-nums">{formatRupiah(paid)}</td>
                                            <td className={`py-2.5 px-3 text-right font-bold tabular-nums ${remaining > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                                                {remaining > 0 ? formatRupiah(remaining) : 'Nihil'}
                                            </td>
                                            <td className="py-2.5 px-3">
                                                {isLunas ? (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 rounded-full text-[11px] font-semibold">
                                                        <FiCheckCircle size={11} /> Lunas
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 dark:bg-amber-900/20 text-amber-600 rounded-full text-[11px] font-semibold">
                                                        <FiAlertTriangle size={11} /> Belum
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-2.5 px-3 text-right">
                                                <div className="inline-flex items-center justify-end gap-1">
                                                    {isAdminOrOwner && (
                                                        <button onClick={() => openEdit(t)} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-md" title="Edit">
                                                            <FiEdit size={14} />
                                                        </button>
                                                    )}
                                                    {!isLunas && (
                                                        <button onClick={() => openSettle(t)} className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-semibold inline-flex items-center gap-1">
                                                            <FiDollarSign size={12} /> Lunasi
                                                        </button>
                                                    )}
                                                    {isLunas && isAdminOrOwner && (
                                                        <button onClick={() => handleCancelSettle(t)} className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-md text-xs font-semibold inline-flex items-center gap-1">
                                                            <FiAlertTriangle size={12} /> Batal
                                                        </button>
                                                    )}
                                                    <button onClick={() => handlePrintReceipt(t)} className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-md text-xs font-semibold inline-flex items-center gap-1 border border-slate-200 dark:border-slate-700">
                                                        <FiPrinter size={12} /> Struk
                                                    </button>
                                                    <button onClick={() => handleSendWhatsApp(t)} className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-md" title="Kirim WA">
                                                        <FiMessageCircle size={14} />
                                                    </button>
                                                    {isAdminOrOwner && (
                                                        <button
                                                            onClick={() => isLunas
                                                                ? Swal.fire({ icon: 'warning', title: 'Transaksi Terkunci', text: 'Transaksi yang sudah LUNAS tidak dapat dihapus.', confirmButtonColor: '#2563eb' })
                                                                : setSelectedDeleteTrx(t)}
                                                            className={`p-1.5 rounded-md ${isLunas ? 'text-slate-300 cursor-not-allowed' : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20'}`}
                                                            title={isLunas ? 'Terkunci' : 'Hapus'}
                                                        >
                                                            <FiTrash2 size={14} />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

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

            {/* Settle Modal */}
            <Modal
                isOpen={!!selectedTrx}
                onClose={() => setSelectedTrx(null)}
                title="Proses Pelunasan"
                icon={<FiDollarSign className="text-emerald-600" />}
                footer={
                    <div className="flex gap-2.5 w-full">
                        <button onClick={() => setSelectedTrx(null)} className="flex-1 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300">
                            Batal
                        </button>
                        <button onClick={handleSettle} className="flex-[1.5] py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5">
                            <FiCheckCircle size={14} /> Konfirmasi Pelunasan
                        </button>
                    </div>
                }
            >
                {selectedTrx && (
                    <div className="space-y-3.5">
                        <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs tabular-nums">
                            <div className="flex justify-between"><span className="text-slate-500">Nomor Invoice</span><span className="font-bold text-slate-900 dark:text-white">{selectedTrx.invoiceNo}</span></div>
                            <div className="flex justify-between"><span className="text-slate-500">Pelanggan</span><span className="font-bold text-slate-900 dark:text-white">{selectedTrx.customerName || 'Umum'}</span></div>
                            <div className="flex justify-between"><span className="text-slate-500">Total Tagihan</span><span className="font-bold">{formatRupiah(selectedTrx.total)}</span></div>
                            <div className="flex justify-between"><span className="text-slate-500">Sudah Dibayar</span><span className="font-bold text-emerald-600">{formatRupiah(selectedTrx.paidAmount || 0)}</span></div>
                            <hr className="border-slate-200 dark:border-slate-700" />
                            <div className="flex justify-between text-sm"><span className="font-bold text-rose-600">Sisa Tagihan</span><span className="font-extrabold text-rose-600">{formatRupiah(selectedTrx.total - (selectedTrx.paidAmount || 0))}</span></div>
                        </div>

                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Jumlah Pembayaran (Rp)</label>
                            <input
                                className="w-full h-10 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-base font-extrabold text-blue-600 tabular-nums focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                type="text"
                                autoFocus
                                value={amountPaid !== '' ? Number(amountPaid).toLocaleString('id-ID') : ''}
                                onChange={e => setAmountPaid(e.target.value.replace(/[^0-9]/g, ''))}
                            />
                        </div>

                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Nomor WhatsApp Nota (Opsional)</label>
                            <div className="flex gap-2">
                                <input className={inputClass} type="text" placeholder="08123456789" value={waNumber} onChange={e => setWaNumber(e.target.value)} />
                                <button onClick={() => handleSendWhatsApp(selectedTrx)} className="px-3 bg-emerald-600 text-white rounded-lg flex items-center justify-center hover:bg-emerald-700" title="Kirim WA">
                                    <FiMessageCircle size={15} />
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Keterangan Pelunasan</label>
                            <textarea
                                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:border-blue-500 resize-none"
                                rows={2}
                                placeholder="Tambahkan catatan pelunasan..."
                                value={settleNotes}
                                onChange={e => setSettleNotes(e.target.value)}
                            />
                        </div>

                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Metode Pembayaran</label>
                            <div className="grid grid-cols-4 gap-2">
                                {[
                                    { key: 'tunai', label: 'Tunai', icon: FiDollarSign },
                                    { key: 'qris', label: 'QRIS', icon: FiCreditCard },
                                    { key: 'transfer', label: 'Transfer', icon: FiCreditCard },
                                    { key: 'cicilan', label: 'Cicilan', icon: FiMessageCircle },
                                ].map(m => (
                                    <button
                                        key={m.key}
                                        type="button"
                                        onClick={() => setPayMethod(m.key)}
                                        className={`flex flex-col items-center gap-1 py-2 rounded-lg border text-[11px] font-semibold transition-colors ${payMethod === m.key
                                            ? 'bg-blue-600 border-blue-600 text-white'
                                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                            }`}
                                    >
                                        <m.icon size={14} />
                                        <span>{m.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Edit Modal */}
            <Modal
                isOpen={!!selectedEditTrx}
                onClose={() => setSelectedEditTrx(null)}
                title="Edit Transaksi"
                size="size-lg"
                footer={
                    <div className="flex gap-2.5 w-full">
                        <button onClick={() => setSelectedEditTrx(null)} className="flex-1 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300">
                            Batal
                        </button>
                        <button onClick={handleEdit} className="flex-[1.5] py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5">
                            <FiCheckCircle size={14} /> Simpan Perubahan
                        </button>
                    </div>
                }
            >
                <div className="space-y-3.5 max-h-[68vh] overflow-y-auto pr-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Nama Pelanggan</label>
                            <input type="text" value={editForm.customerName} onChange={(e) => setEditForm(prev => ({ ...prev, customerName: e.target.value }))} className={inputClass} />
                        </div>
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Metode Pembayaran</label>
                            <select value={editForm.paymentType} onChange={(e) => setEditForm(prev => ({ ...prev, paymentType: e.target.value }))} className={inputClass}>
                                <option value="tunai">Tunai</option>
                                <option value="transfer">Transfer Bank</option>
                                <option value="qris">QRIS</option>
                                <option value="hutang">Hutang / Pending</option>
                            </select>
                        </div>
                    </div>
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Catatan Transaksi</label>
                        <textarea
                            value={editForm.notes}
                            onChange={(e) => setEditForm(prev => ({ ...prev, notes: e.target.value }))}
                            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none resize-none"
                            rows={2}
                            placeholder="Catatan umum transaksi..."
                        />
                    </div>

                    <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
                        <div className="flex items-center justify-between mb-2">
                            <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                                <FiFileText size={13} /> Daftar Item ({editItems.length})
                            </h4>
                            <button onClick={addEditItem} className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 dark:bg-blue-900/20 text-blue-600 rounded-md text-xs font-semibold hover:bg-blue-100">
                                <FiPlus size={12} /> Tambah
                            </button>
                        </div>
                        <div className="space-y-2">
                            {editItems.map((item, idx) => (
                                <div key={item._key} className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 space-y-2 relative">
                                    <button onClick={() => removeEditItem(item._key)} className="absolute top-2 right-2 p-1 text-slate-400 hover:text-rose-600" title="Hapus item">
                                        <FiTrash2 size={13} />
                                    </button>
                                    <div className="flex items-center gap-2 pr-7">
                                        <span className="text-[11px] font-bold text-slate-400 w-4">{idx + 1}.</span>
                                        <input
                                            type="text"
                                            value={item.name}
                                            onChange={(e) => updateEditItem(item._key, 'name', e.target.value)}
                                            placeholder="Nama barang / jasa"
                                            className="flex-1 h-8 px-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-xs font-semibold"
                                        />
                                    </div>
                                    <div className="grid grid-cols-12 gap-2 items-center pl-6">
                                        <div className="col-span-3">
                                            <input
                                                type="number"
                                                min="1"
                                                value={item.qty}
                                                onChange={(e) => updateEditItem(item._key, 'qty', parseInt(e.target.value, 10) || 1)}
                                                className="w-full h-8 px-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-xs font-bold text-center tabular-nums"
                                            />
                                        </div>
                                        <div className="col-span-5">
                                            <input
                                                type="text"
                                                value={item.price !== '' ? Number(item.price).toLocaleString('id-ID') : ''}
                                                onChange={(e) => updateEditItem(item._key, 'price', parseInt(e.target.value.replace(/[^0-9]/g, ''), 10) || 0)}
                                                className="w-full h-8 px-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-xs font-bold tabular-nums"
                                            />
                                        </div>
                                        <div className="col-span-4 text-right text-xs font-bold text-blue-600 tabular-nums">
                                            {formatRupiah((item.qty || 0) * (item.price || 0))}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-2 text-xs tabular-nums">
                        <div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span className="font-bold">{formatRupiah(editSubtotal)}</span></div>
                        <div className="flex justify-between items-center">
                            <span className="text-slate-500">Diskon</span>
                            <input
                                type="text"
                                value={editDiscount !== '' ? Number(editDiscount).toLocaleString('id-ID') : ''}
                                onChange={(e) => setEditDiscount(parseInt(e.target.value.replace(/[^0-9]/g, ''), 10) || 0)}
                                className="w-36 h-8 px-2.5 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 rounded text-xs font-bold text-rose-600 text-right"
                            />
                        </div>
                        <div className="flex justify-between items-center pt-2 border-t border-slate-200 dark:border-slate-700 text-sm">
                            <span className="font-bold">Total Akhir</span>
                            <span className="font-extrabold text-blue-600">{formatRupiah(editTotal)}</span>
                        </div>
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Nominal Dibayar</label>
                            <input
                                type="text"
                                value={editForm.paidAmount !== '' ? Number(editForm.paidAmount).toLocaleString('id-ID') : ''}
                                onChange={(e) => setEditForm(prev => ({ ...prev, paidAmount: e.target.value.replace(/[^0-9]/g, '') }))}
                                className={inputClass}
                            />
                        </div>
                    </div>
                </div>
            </Modal>

            {/* Delete Modal */}
            <Modal
                isOpen={!!selectedDeleteTrx}
                onClose={() => setSelectedDeleteTrx(null)}
                title="Hapus Transaksi (Void)"
                footer={
                    <div className="flex gap-2.5 w-full">
                        <button onClick={() => setSelectedDeleteTrx(null)} className="flex-1 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300">
                            Batal
                        </button>
                        <button onClick={handleDelete} className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5">
                            <FiTrash2 size={14} /> Hapus Transaksi
                        </button>
                    </div>
                }
            >
                <div className="p-3 bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-400 rounded-xl border border-rose-200/70 dark:border-rose-800/40 text-center space-y-1.5">
                    <FiAlertTriangle size={28} className="mx-auto" />
                    <p className="font-bold text-xs">Yakin ingin menghapus transaksi {selectedDeleteTrx?.invoiceNo}?</p>
                    <p className="text-[11px] opacity-80">Stok produk akan dikembalikan dan riwayat transaksi akan dihapus permanen.</p>
                </div>
            </Modal>
        </div>
    );
}
