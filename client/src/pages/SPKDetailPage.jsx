import { useState, useEffect } from 'react';
import { FiArrowLeft, FiTag, FiPrinter, FiUser, FiCalendar, FiFlag, FiTool, FiSettings, FiList, FiCreditCard, FiClock, FiCheckSquare } from 'react-icons/fi';
import api from '../services/api';
import { formatDateTime as formatDate, formatCurrency } from '../utils';
import PageHeader from '../components/ui/PageHeader';
import StatStrip from '../components/ui/StatStrip';

export default function SPKDetailPage({ onNavigate, spkId = null }) {
    const [spk, setSpk] = useState(null);
    const [loading, setLoading] = useState(true);
    const [autoNotify, setAutoNotify] = useState(true);
    const [updatingStatus, setUpdatingStatus] = useState(false);

    const fetchDetail = async () => {
        if (!spkId) {
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const res = await api.get(`/spk/${spkId}`);
            setSpk(res.data);
        } catch (err) {
            console.error('Gagal fetch detail SPK:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchDetail(); }, [spkId]);

    const handleStatusChange = async (e) => {
        const newStatus = e.target.value;
        setUpdatingStatus(true);
        try {
            await api.patch(`/spk/${spkId}/status`, { status: newStatus });
            fetchDetail();
        } catch (err) {
            console.error('Gagal update status:', err);
        } finally {
            setUpdatingStatus(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <span className="material-symbols-outlined animate-spin text-blue-600 text-3xl">progress_activity</span>
            </div>
        );
    }

    if (!spk) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 p-4">
                <span className="material-symbols-outlined text-slate-300 text-5xl">search_off</span>
                <p className="text-slate-500 text-sm font-semibold">SPK tidak ditemukan</p>
                <button
                    onClick={() => onNavigate('spk-list')}
                    className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
                >
                    Kembali ke Daftar SPK
                </button>
            </div>
        );
    }

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            <PageHeader
                icon={<FiSettings />}
                title={`SPK #${spk.spk_number}`}
                subtitle={`Dibuat ${formatDate(spk.created_at)} • Oleh ${spk.created_by_name || '-'}`}
                badge={spk.status}
                actions={
                    <>
                        <button
                            onClick={() => onNavigate('spk-list')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                        >
                            <FiArrowLeft size={14} /> Daftar SPK
                        </button>
                        <button
                            onClick={() => onNavigate('print-label', { spkId: spk.id })}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                        >
                            <FiTag size={14} /> Cetak Label
                        </button>
                        <button
                            onClick={() => onNavigate('print-spk', { spkId: spk.id })}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                        >
                            <FiPrinter size={14} /> Cetak Dokumen SPK
                        </button>
                    </>
                }
            />

            {/* Status & Notification Control Bar */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Status Produksi
                    </label>
                    <select
                        value={spk.status}
                        onChange={handleStatusChange}
                        disabled={updatingStatus}
                        className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 text-xs font-semibold text-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer min-w-[200px]"
                    >
                        <option value="Menunggu Antrian">Menunggu Antrian</option>
                        <option value="Dalam Proses Cetak">Dalam Proses Cetak</option>
                        <option value="Finishing">Finishing</option>
                        <option value="Quality Control">Quality Control</option>
                        <option value="Selesai">Selesai</option>
                        <option value="Batal" className="text-rose-600">Batal</option>
                    </select>
                </div>

                <label htmlFor="auto-notify" className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                    <input
                        id="auto-notify"
                        type="checkbox"
                        className="rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer"
                        checked={autoNotify}
                        onChange={(e) => setAutoNotify(e.target.checked)}
                    />
                    <FiCheckSquare size={14} className="text-emerald-600" />
                    <span>Kirim Notifikasi WA Otomatis</span>
                </label>
            </div>

            <StatStrip
                columns={4}
                items={[
                    {
                        label: 'Pelanggan',
                        value: spk.customer_company || spk.customer_name || '-',
                        sub: spk.customer_phone || 'Walk-in / Umum',
                        icon: <FiUser />,
                        tone: 'blue',
                    },
                    {
                        label: 'Deadline',
                        value: formatDate(spk.deadline),
                        sub: 'Target Selesai',
                        icon: <FiCalendar />,
                        tone: 'amber',
                    },
                    {
                        label: 'Prioritas',
                        value: spk.priority || 'Normal',
                        sub: 'Urgensi Kerja',
                        icon: <FiFlag />,
                        tone: 'rose',
                    },
                    {
                        label: 'Penanggung Jawab',
                        value: spk.assigned_name || '-',
                        sub: 'Operator / Teknisi',
                        icon: <FiTool />,
                        tone: 'emerald',
                    },
                ]}
            />

            {/* Main Columns */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 space-y-4">
                    {/* Technical Specs */}
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-800/30">
                            <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-slate-800 dark:text-white">
                                <FiSettings className="text-blue-600" size={14} /> Spesifikasi Teknis
                            </h3>
                            <span className="text-[11px] bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 font-semibold px-2.5 py-0.5 rounded-full tabular-nums">
                                {spk.product_qty} {spk.product_unit}
                            </span>
                        </div>
                        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Produk</p>
                                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{spk.product_name}</p>
                            </div>
                            <div>
                                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Material</p>
                                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{spk.specs_material || '-'}</p>
                            </div>
                            <div>
                                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Finishing</p>
                                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{spk.specs_finishing || '-'}</p>
                            </div>
                            <div>
                                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Total Biaya</p>
                                <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">{formatCurrency(spk.total_biaya)}</p>
                            </div>
                        </div>
                    </div>

                    {/* Instruksi */}
                    {spk.specs_notes && (
                        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
                                <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-slate-800 dark:text-white">
                                    <FiList className="text-blue-600" size={14} /> Instruksi Kerja Khusus
                                </h3>
                            </div>
                            <div className="p-4">
                                <div className="bg-blue-50/60 dark:bg-blue-900/15 border-l-4 border-blue-600 p-3 rounded-r-lg">
                                    <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 font-medium">
                                        {spk.specs_notes}
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Riwayat Pembayaran */}
                    {spk.payments && spk.payments.length > 0 && (
                        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
                                <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-slate-800 dark:text-white">
                                    <FiCreditCard className="text-blue-600" size={14} /> Riwayat Pembayaran
                                </h3>
                            </div>
                            <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                {spk.payments.map((p) => (
                                    <div key={p.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                                        <div>
                                            <p className="text-xs font-bold text-slate-800 dark:text-white">{p.payment_type} — {p.method}</p>
                                            <p className="text-[11px] text-slate-400">{formatDate(p.created_at)} • {p.paid_by_name || '-'}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">{formatCurrency(p.amount)}</p>
                                            <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full ${p.status === 'Berhasil' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'}`}>
                                                {p.status}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Col 3: Biaya & Timeline */}
                <div className="space-y-4">
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white mb-3">Ringkasan Biaya</h3>
                        <div className="space-y-2 text-xs tabular-nums">
                            <div className="flex justify-between"><span className="text-slate-500">Cetak</span><span className="font-semibold text-slate-800 dark:text-white">{formatCurrency(spk.biaya_cetak)}</span></div>
                            <div className="flex justify-between"><span className="text-slate-500">Material</span><span className="font-semibold text-slate-800 dark:text-white">{formatCurrency(spk.biaya_material)}</span></div>
                            <div className="flex justify-between"><span className="text-slate-500">Finishing</span><span className="font-semibold text-slate-800 dark:text-white">{formatCurrency(spk.biaya_finishing)}</span></div>
                            <div className="flex justify-between"><span className="text-slate-500">Desain</span><span className="font-semibold text-slate-800 dark:text-white">{formatCurrency(spk.biaya_desain)}</span></div>
                            {spk.biaya_lainnya > 0 && <div className="flex justify-between"><span className="text-slate-500">Lainnya</span><span className="font-semibold text-slate-800 dark:text-white">{formatCurrency(spk.biaya_lainnya)}</span></div>}
                            <hr className="border-slate-200 dark:border-slate-800 my-2" />
                            <div className="flex justify-between text-sm"><span className="font-bold text-slate-900 dark:text-white">Total</span><span className="font-extrabold text-blue-600 dark:text-blue-400">{formatCurrency(spk.total_biaya)}</span></div>
                            <div className="flex justify-between"><span className="text-slate-500">DP</span><span className="font-semibold text-emerald-600 dark:text-emerald-400">{formatCurrency(spk.dp_amount)}</span></div>
                            <div className="flex justify-between"><span className="font-bold text-rose-600">Sisa Tagihan</span><span className="font-extrabold text-rose-600">{formatCurrency(spk.sisa_tagihan)}</span></div>
                        </div>
                        {spk.sisa_tagihan > 0 && ['Selesai', 'Siap Diambil'].includes(spk.status) && (
                            <button
                                onClick={() => onNavigate('spk-settlement', { spkId: spk.id })}
                                className="w-full mt-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg transition-colors cursor-pointer text-xs flex items-center justify-center gap-1.5"
                            >
                                <span className="material-symbols-outlined text-sm">point_of_sale</span>
                                Proses Pelunasan
                            </button>
                        )}
                    </div>

                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
                            <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-slate-800 dark:text-white">
                                <FiClock className="text-blue-600" size={14} /> Log Aktivitas
                            </h3>
                        </div>
                        <div className="p-4">
                            <div className="space-y-4 relative before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-100 dark:before:bg-slate-800">
                                {(spk.logs || []).map((log, i) => (
                                    <div key={log.id || i} className="relative pl-6">
                                        <div className={`absolute left-0 top-1 size-5 rounded-full ${i === 0 ? 'bg-blue-100 dark:bg-blue-900/40' : 'bg-slate-100 dark:bg-slate-800'} border-2 border-white dark:border-slate-900 flex items-center justify-center`}>
                                            <div className={`size-1.5 rounded-full ${i === 0 ? 'bg-blue-600' : 'bg-slate-400'}`}></div>
                                        </div>
                                        <p className="text-xs font-semibold text-slate-800 dark:text-white">{log.description}</p>
                                        <p className="text-[11px] text-slate-400">{formatDate(log.created_at)} {log.user_name ? `• ${log.user_name}` : ''}</p>
                                    </div>
                                ))}
                                {(!spk.logs || spk.logs.length === 0) && (
                                    <p className="text-xs text-slate-400 pl-6">Belum ada aktivitas</p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
