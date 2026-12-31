import { useState, useEffect, useMemo } from 'react';
import api from '../services/api';
import { formatRupiah } from '../utils';
import {
    FiUsers, FiClock, FiCheckCircle, FiAlertCircle,
    FiMessageCircle, FiCreditCard, FiArrowUpRight, FiCalendar
} from 'react-icons/fi';
import Swal from 'sweetalert2';
import PageHeader from '../components/ui/PageHeader';
import StatStrip from '../components/ui/StatStrip';
import DataToolbar from '../components/ui/DataToolbar';
import CompactPagination from '../components/ui/CompactPagination';
import ViewModeToggle from '../components/ui/ViewModeToggle';

export default function ReceivablesPage() {
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [filterStatus, setFilterStatus] = useState('unpaid');
    const [page, setPage] = useState(1);
    const [viewMode, setViewMode] = useState('card');
    const PER_PAGE = 15;

    const fetchTransactions = async () => {
        try {
            setLoading(true);
            const { data } = await api.get('/transactions');
            setTransactions(data.filter(t => t.paidAmount < t.total) || []);
        } catch (e) {
            console.error('Failed to fetch receivables:', e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTransactions();
    }, []);

    const filtered = useMemo(() => {
        const q = search.toLowerCase();
        return transactions.filter(t => {
            const matchSearch = (t.customerName || '').toLowerCase().includes(q) || (t.invoiceNumber || '').toLowerCase().includes(q);
            const remaining = t.total - t.paidAmount;

            if (filterStatus === 'unpaid' && t.paidAmount > 0) return false;
            if (filterStatus === 'partial' && (t.paidAmount === 0 || remaining <= 0)) return false;

            return matchSearch;
        });
    }, [transactions, search, filterStatus]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
    const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

    const stats = useMemo(() => {
        const totalDebt = transactions.reduce((s, t) => s + (t.total - t.paidAmount), 0);
        const unpaidCount = transactions.filter(t => t.paidAmount === 0).length;
        const partialCount = transactions.filter(t => t.paidAmount > 0).length;
        return { totalDebt, unpaidCount, partialCount };
    }, [transactions]);

    const handlePayment = async (t) => {
        const remaining = t.total - t.paidAmount;
        const { value: amount } = await Swal.fire({
            title: 'Bayar Cicilan',
            html: `
                <div class="text-left space-y-1.5">
                    <p class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Pelanggan</p>
                    <p class="text-sm font-bold text-slate-900 dark:text-white">${t.customerName || 'Umum'}</p>
                    <div class="h-px bg-slate-200 dark:bg-slate-700 my-2"></div>
                    <p class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Sisa Hutang</p>
                    <p class="text-lg font-extrabold text-rose-600">${formatRupiah(remaining)}</p>
                </div>
            `,
            input: 'number',
            inputLabel: 'Masukkan Jumlah Bayar',
            inputPlaceholder: 'Contoh: 50000',
            showCancelButton: true,
            confirmButtonText: 'Proses Bayar',
            cancelButtonText: 'Batal',
            customClass: {
                confirmButton: 'bg-blue-600 text-white font-bold py-2 px-4 rounded-lg text-xs',
                cancelButton: 'bg-slate-200 text-slate-700 font-bold py-2 px-4 rounded-lg text-xs ml-2',
                input: 'rounded-lg border-slate-200 dark:border-slate-700 text-center font-bold text-base h-10'
            },
            buttonsStyling: false
        });

        if (amount) {
            try {
                const newPaidAmount = Number(t.paidAmount) + Number(amount);
                if (newPaidAmount > t.total) {
                    return Swal.fire('Error', 'Jumlah bayar melebihi total tagihan!', 'error');
                }

                await api.put(`/transactions/${t.id}`, {
                    paidAmount: newPaidAmount,
                    status: newPaidAmount >= t.total ? 'Lunas' : 'Cicil'
                });

                Swal.fire({ icon: 'success', title: 'Berhasil!', text: 'Pembayaran cicilan telah dicatat.', timer: 1500, showConfirmButton: false });
                fetchTransactions();
            } catch {
                Swal.fire('Gagal', 'Gagal memproses pembayaran.', 'error');
            }
        }
    };

    const handleRemindWA = async (t) => {
        const remaining = t.total - t.paidAmount;
        const message = `Halo Kak ${t.customerName || ''}, kami dari Abad Jaya Copier menginfokan bahwa terdapat sisa tagihan sebesar ${formatRupiah(remaining)} untuk Invoice ${t.invoiceNumber}. Mohon segera melakukan pelunasan ya Kak. Terima kasih!`;
        const phone = t.customerPhone || '';
        if (!phone) return Swal.fire('Info', 'Nomor WhatsApp pelanggan tidak terdaftar.', 'info');

        try {
            Swal.fire({ title: 'Mengirim Pesan...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
            await api.post('/api/wa-gateway/test', { to: phone, message });
            Swal.fire({ icon: 'success', title: 'Terkirim!', text: 'Pesan pengingat telah dikirim via WhatsApp.', timer: 1500, showConfirmButton: false });
        } catch {
            window.open(`https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`, '_blank');
            Swal.close();
        }
    };

    const handleBlastWA = async () => {
        const targets = filtered.filter(t => (t.total - t.paidAmount) > 0 && t.customerPhone);
        if (targets.length === 0) return Swal.fire('Info', 'Tidak ada pelanggan dengan nomor WA yang valid untuk ditagih.', 'info');

        const { isConfirmed } = await Swal.fire({
            title: 'Blast WhatsApp Tagihan',
            text: `Anda akan mengirim pesan pengingat otomatis ke ${targets.length} pelanggan. Lanjutkan?`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Ya, Blast Sekarang!',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#10b981'
        });

        if (isConfirmed) {
            Swal.fire({
                title: 'Sedang Mengirim...',
                html: `Mengirim <b>0</b> dari ${targets.length} pesan.`,
                allowOutsideClick: false,
                didOpen: () => Swal.showLoading()
            });

            let success = 0;
            let fail = 0;

            for (let i = 0; i < targets.length; i++) {
                const t = targets[i];
                const remaining = t.total - t.paidAmount;
                const message = `Halo Kak ${t.customerName || ''}, kami dari Abad Jaya Copier menginfokan bahwa terdapat sisa tagihan sebesar ${formatRupiah(remaining)} untuk Invoice ${t.invoiceNumber}. Mohon segera melakukan pelunasan ya Kak. Terima kasih!`;

                try {
                    Swal.update({ html: `Mengirim <b>${i + 1}</b> dari ${targets.length} pesan...` });
                    await api.post('/api/wa-gateway/test', { to: t.customerPhone, message });
                    success++;
                } catch {
                    fail++;
                }
                await new Promise(r => setTimeout(r, 1000));
            }

            Swal.fire({
                icon: 'success',
                title: 'Selesai!',
                text: `${success} pesan berhasil dikirim. ${fail > 0 ? fail + ' gagal.' : ''}`,
                confirmButtonColor: '#2563eb'
            });
        }
    };

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            <PageHeader
                icon={<FiCreditCard />}
                title="Piutang Pelanggan"
                subtitle="Monitoring sisa tagihan, cicilan, dan pengingat WhatsApp"
                actions={
                    <button
                        onClick={handleBlastWA}
                        disabled={filtered.length === 0}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                    >
                        <FiMessageCircle size={14} /> Blast Tagihan WA
                    </button>
                }
            />

            <StatStrip
                columns={3}
                items={[
                    { label: 'Total Piutang Aktif', value: formatRupiah(stats.totalDebt), sub: 'Sisa Belum Terbayar', icon: <FiAlertCircle />, tone: 'rose' },
                    { label: 'Belum Ada Cicilan', value: `${stats.unpaidCount} Orang`, sub: 'DP 0%', icon: <FiClock />, tone: 'orange' },
                    { label: 'Sedang Mencicil', value: `${stats.partialCount} Orang`, sub: 'Terbayar Sebagian', icon: <FiCheckCircle />, tone: 'blue' },
                ]}
            />

            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="p-3.5 border-b border-slate-100 dark:border-slate-800">
                    <DataToolbar
                        search={search}
                        onSearchChange={(val) => { setSearch(val); setPage(1); }}
                        searchPlaceholder="Cari invoice atau nama pelanggan..."
                        rightSlot={
                            <div className="flex items-center gap-2 overflow-x-auto">
                                <div className="flex items-center gap-1.5">
                                    {[
                                        { key: 'unpaid', label: 'Belum Ada Cicilan' },
                                        { key: 'partial', label: 'Sedang Mencicil' },
                                        { key: 'all', label: 'Semua Piutang' },
                                    ].map(s => (
                                        <button
                                            key={s.key}
                                            onClick={() => { setFilterStatus(s.key); setPage(1); }}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${filterStatus === s.key
                                                ? 'bg-rose-600 text-white'
                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                                                }`}
                                        >
                                            {s.label}
                                        </button>
                                    ))}
                                </div>
                                <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />
                            </div>
                        }
                    />
                </div>

                <div className="overflow-x-auto">
                    {loading ? (
                        <div className="py-12 text-center flex flex-col items-center gap-2">
                            <div className="size-8 border-2 border-slate-200 border-t-rose-600 rounded-full animate-spin" />
                            <p className="text-xs font-semibold text-slate-400">Memuat data piutang...</p>
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="py-12 text-center">
                            <FiCreditCard size={28} className="mx-auto text-slate-300 dark:text-slate-700 mb-2" />
                            <h3 className="text-sm font-bold text-slate-800 dark:text-white">Tidak Ada Piutang</h3>
                            <p className="text-xs text-slate-500 mt-0.5">Semua tagihan lunas atau tidak ditemukan.</p>
                        </div>
                    ) : viewMode === 'card' ? (
                        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                            {paginated.map((t) => {
                                const remaining = t.total - t.paidAmount;
                                const progress = t.total > 0 ? Math.min(100, (t.paidAmount / t.total) * 100) : 0;
                                return (
                                    <div
                                        key={t.id}
                                        className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2.5 hover:border-blue-400/70 dark:hover:border-blue-500/50 transition-colors"
                                    >
                                        <div className="space-y-2.5">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <div className="size-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 shrink-0">
                                                        <FiUsers size={14} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">{t.customerName || 'Umum'}</h4>
                                                        <p className="text-[11px] font-semibold text-rose-600 tabular-nums">#{t.invoiceNumber}</p>
                                                    </div>
                                                </div>
                                                <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                                                    {new Date(t.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                                                </span>
                                            </div>
                                            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-xs tabular-nums">
                                                <div>
                                                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Total</p>
                                                    <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">{formatRupiah(t.total)}</p>
                                                </div>
                                                <div>
                                                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Dibayar</p>
                                                    <p className="font-bold text-emerald-600 truncate">{formatRupiah(t.paidAmount)}</p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Sisa</p>
                                                    <p className="font-bold text-rose-600 truncate">{formatRupiah(remaining)}</p>
                                                </div>
                                            </div>
                                            <div className="h-1.5 bg-slate-200/70 dark:bg-slate-800 rounded-full overflow-hidden">
                                                <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${progress}%` }} />
                                            </div>
                                        </div>
                                        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-end gap-1.5">
                                            <button
                                                onClick={() => handleRemindWA(t)}
                                                className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-md transition-colors cursor-pointer"
                                                title="Ingatkan via WA"
                                            >
                                                <FiMessageCircle size={15} />
                                            </button>
                                            <button
                                                onClick={() => handlePayment(t)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer"
                                            >
                                                Bayar <FiArrowUpRight size={12} />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <table className="w-full text-left border-collapse md:min-w-[780px]">
                            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800">
                                <tr>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Pelanggan & Invoice</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tgl Transaksi</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Total Tagihan</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Sudah Bayar</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Sisa Hutang</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {paginated.map((t) => {
                                    const remaining = t.total - t.paidAmount;
                                    const progress = t.total > 0 ? Math.min(100, (t.paidAmount / t.total) * 100) : 0;

                                    return (
                                        <tr key={t.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                                            <td className="py-2.5 px-3">
                                                <div className="flex items-center gap-2.5">
                                                    <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500">
                                                        <FiUsers size={14} />
                                                    </div>
                                                    <div>
                                                        <p className="text-xs font-bold text-slate-900 dark:text-white">{t.customerName || 'Umum'}</p>
                                                        <p className="text-[11px] font-semibold text-rose-600 tabular-nums">#{t.invoiceNumber}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-2.5 px-3 text-xs text-slate-500 tabular-nums">
                                                <span className="inline-flex items-center gap-1">
                                                    <FiCalendar size={11} />
                                                    {new Date(t.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                                                </span>
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-semibold text-xs text-slate-900 dark:text-white tabular-nums">
                                                {formatRupiah(t.total)}
                                            </td>
                                            <td className="py-2.5 px-3 text-right tabular-nums">
                                                <p className="text-xs font-bold text-emerald-600">{formatRupiah(t.paidAmount)}</p>
                                                <div className="w-20 h-1 bg-slate-100 dark:bg-slate-800 rounded-full mt-1 ml-auto overflow-hidden">
                                                    <div className="h-full bg-emerald-500" style={{ width: `${progress}%` }} />
                                                </div>
                                            </td>
                                            <td className="py-2.5 px-3 text-right">
                                                <span className="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-900/20 text-rose-600 text-xs font-bold tabular-nums">
                                                    {formatRupiah(remaining)}
                                                </span>
                                            </td>
                                            <td className="py-2.5 px-3 text-right">
                                                <div className="inline-flex items-center justify-end gap-1.5">
                                                    <button
                                                        onClick={() => handleRemindWA(t)}
                                                        className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-md transition-colors cursor-pointer"
                                                        title="Ingatkan via WA"
                                                    >
                                                        <FiMessageCircle size={15} />
                                                    </button>
                                                    <button
                                                        onClick={() => handlePayment(t)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer"
                                                    >
                                                        Bayar <FiArrowUpRight size={12} />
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

                {filtered.length > 0 && (
                    <div className="px-3.5 py-2.5 border-t border-slate-100 dark:border-slate-800">
                        <CompactPagination
                            page={page}
                            totalPages={totalPages}
                            totalItems={filtered.length}
                            perPage={PER_PAGE}
                            onPageChange={setPage}
                            itemLabel="piutang"
                        />
                    </div>
                )}
            </div>
        </div>
    );
}
