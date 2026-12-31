import { useState, useEffect } from 'react';
import Swal from 'sweetalert2';
import { FiClock, FiUser, FiFileText, FiSave, FiRefreshCw, FiX, FiInfo, FiUploadCloud, FiTrash2, FiArrowLeft } from 'react-icons/fi';
import api from '../services/api';
import { formatDate, formatTime } from '../utils';
import PageHeader from '../components/ui/PageHeader';

export default function DesignFinalizationPage({ onNavigate, pageState }) {
    const taskId = pageState?.taskId;
    const [task, setTask] = useState(null);
    const [filePreview, setFilePreview] = useState(null);
    const [now, setNow] = useState(new Date());
    const [hourlyRate, setHourlyRate] = useState(50000);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        api.get('/settings/public').then(res => {
            const sMap = {};
            res.data.forEach(s => { sMap[s.key] = s.value; });
            if (sMap.tarif_desain_per_jam) {
                setHourlyRate(parseInt(sMap.tarif_desain_per_jam, 10));
            }
        }).catch(err => {
            console.error('Gagal memuat settings:', err);
        });

        if (taskId) {
            api.get(`/dp-tasks/${taskId}`).then(res => setTask(res.data)).catch(console.error);
        }
        const interval = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(interval);
    }, [taskId]);

    const calculateDuration = () => {
        if (!task?.createdAt) return { h: 0, m: 0, s: 0, totalHours: 0 };
        const start = new Date(task.createdAt);
        const diffMs = now - start;
        const totalSeconds = Math.max(0, Math.floor(diffMs / 1000));
        return {
            h: Math.floor(totalSeconds / 3600),
            m: Math.floor((totalSeconds % 3600) / 60),
            s: totalSeconds % 60,
            totalHours: totalSeconds / 3600
        };
    };

    const duration = calculateDuration();
    const billedHours = Math.max(0.5, Math.ceil(duration.totalHours * 2) / 2);
    const finalDesignPrice = billedHours * hourlyRate;

    const handleSimpanKeInvoice = async () => {
        if (!taskId || saving) return;
        setSaving(true);
        try {
            await api.put(`/dp-tasks/${taskId}`, {
                status: 'checkout',
                design_price: finalDesignPrice,
                design_duration: `${duration.h}h ${duration.m}m`
            });
            onNavigate('dp-cart', { taskId });
        } catch (e) {
            console.error(e);
            Swal.fire({ icon: 'error', title: 'Gagal', text: 'Gagal menyimpan ke invoice. Silakan coba lagi.' });
        } finally {
            setSaving(false);
        }
    };

    const handleAktifkanRevisi = async () => {
        if (!taskId || saving) return;
        setSaving(true);
        try {
            await api.put(`/dp-tasks/${taskId}`, { status: 'desain' });
            onNavigate('digital-printing');
        } catch (e) {
            console.error(e);
            Swal.fire({ icon: 'error', title: 'Gagal', text: 'Gagal mengaktifkan revisi. Silakan coba lagi.' });
        } finally {
            setSaving(false);
        }
    };

    const handleBatalkanSesi = () => {
        onNavigate('digital-printing');
    };

    if (!task && taskId) {
        return (
            <div className="flex-1 flex items-center justify-center p-12">
                <div className="text-center space-y-3">
                    <div className="size-12 mx-auto rounded-xl bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 animate-pulse">
                        <FiClock size={22} />
                    </div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">Memuat Data Pesanan...</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Jika halaman tidak memuat, pastikan Task ID valid.</p>
                    <button onClick={() => onNavigate('digital-printing')} className="text-xs font-semibold text-blue-600 hover:underline">
                        ← Kembali ke Digital Printing
                    </button>
                </div>
            </div>
        );
    }

    const displayTask = task || { customerName: 'Pelanggan', id: taskId || '-', title: 'Desain' };

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1400px] mx-auto">
            <PageHeader
                icon={<FiClock />}
                title="Finalisasi Jasa Desain"
                subtitle="Tinjau durasi pengerjaan dan konfirmasi biaya desain"
                actions={
                    <button
                        onClick={() => onNavigate('digital-printing')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                        <FiArrowLeft size={14} /> Percetakan
                    </button>
                }
            />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 space-y-4">
                    {/* Work Details Card */}
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
                            <h2 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-slate-900 dark:text-white">
                                <FiClock className="text-blue-600" size={14} /> Rincian Pekerjaan
                            </h2>
                        </div>
                        <div className="p-4 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200/70 dark:border-slate-700">
                                    <p className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider">Waktu Mulai</p>
                                    <p className="text-base font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">{formatTime(task?.createdAt, true)}</p>
                                    <p className="text-[11px] text-slate-400">{formatDate(task?.createdAt)}</p>
                                </div>
                                <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200/70 dark:border-slate-700">
                                    <p className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider">Waktu Selesai</p>
                                    <p className="text-base font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">{formatTime(now, true)}</p>
                                    <p className="text-[11px] text-slate-400">{formatDate(now)}</p>
                                </div>
                                <div className="p-3 bg-blue-50/70 dark:bg-blue-900/20 rounded-lg border border-blue-200/70 dark:border-blue-800/50">
                                    <p className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold uppercase tracking-wider">Total Durasi</p>
                                    <p className="text-base font-extrabold text-blue-600 dark:text-blue-400 tabular-nums mt-0.5">
                                        {String(duration.h).padStart(2, '0')}:{String(duration.m).padStart(2, '0')}:{String(duration.s).padStart(2, '0')}
                                    </p>
                                    <p className="text-[11px] text-blue-500/80 tabular-nums">~ {duration.totalHours.toFixed(2)} Jam</p>
                                </div>
                            </div>

                            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                                <div className="flex items-center justify-between py-2.5">
                                    <span className="text-slate-600 dark:text-slate-400">Tarif Dasar per Jam</span>
                                    <span className="text-slate-900 dark:text-white font-bold tabular-nums">Rp {hourlyRate.toLocaleString('id-ID')}</span>
                                </div>
                                <div className="flex items-center justify-between py-2.5">
                                    <span className="text-slate-600 dark:text-slate-400">Durasi Tagihan (Dibulatkan)</span>
                                    <span className="text-slate-900 dark:text-white font-bold tabular-nums">{billedHours} Jam</span>
                                </div>
                            </div>

                            <div className="flex items-center justify-between p-3.5 bg-slate-900 dark:bg-slate-800 rounded-xl">
                                <div>
                                    <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Total Biaya Desain</span>
                                    <p className="text-[11px] text-slate-400">Tarif × Durasi tagihan</p>
                                </div>
                                <span className="text-xl font-extrabold text-blue-400 tabular-nums">Rp {finalDesignPrice.toLocaleString('id-ID')}</span>
                            </div>
                        </div>
                    </div>

                    {/* Design Preview Card */}
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex items-center justify-between">
                            <h2 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-slate-900 dark:text-white">
                                <FiFileText className="text-amber-500" size={14} /> Pratinjau Hasil Desain
                            </h2>
                            {filePreview && (
                                <button onClick={() => setFilePreview(null)} className="text-xs font-semibold text-rose-500 hover:text-rose-600 flex items-center gap-1">
                                    <FiTrash2 size={12} /> Hapus
                                </button>
                            )}
                        </div>
                        <div className="p-4">
                            {!filePreview ? (
                                <div className="relative group cursor-pointer border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl hover:border-blue-500 transition-colors aspect-video max-h-64 w-full bg-slate-50 dark:bg-slate-800/40 flex flex-col items-center justify-center">
                                    <input
                                        aria-label="Upload preview"
                                        type="file"
                                        accept="image/png, image/jpeg, application/pdf"
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                                        onChange={(e) => {
                                            if (e.target.files?.[0]) {
                                                const reader = new FileReader();
                                                reader.onload = (ev) => setFilePreview(ev.target.result);
                                                reader.readAsDataURL(e.target.files[0]);
                                            }
                                        }}
                                    />
                                    <div className="flex flex-col items-center gap-2 p-4 pointer-events-none text-center">
                                        <FiUploadCloud className="text-slate-300 dark:text-slate-600 group-hover:text-blue-500 transition-colors" size={36} />
                                        <p className="text-xs font-bold text-slate-600 dark:text-slate-300">Unggah Screenshot Hasil Akhir</p>
                                        <p className="text-[11px] text-slate-400">PNG, JPG atau PDF (Maks. 5MB)</p>
                                    </div>
                                </div>
                            ) : (
                                <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden aspect-video max-h-64 bg-slate-50 dark:bg-slate-800/40 flex items-center justify-center">
                                    <img src={filePreview} alt="Preview" className="w-full h-full object-contain" />
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right Sidebar */}
                <div className="space-y-4">
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                        <h2 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Informasi Pesanan</h2>
                        <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                            <div className="size-10 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500">
                                <FiUser size={16} />
                            </div>
                            <div className="min-w-0">
                                <p className="font-bold text-slate-900 dark:text-white text-xs truncate">{displayTask.customerName}</p>
                                <p className="text-[11px] text-slate-500 tabular-nums">ID: #{displayTask.id}</p>
                            </div>
                        </div>
                        <div className="space-y-2 text-xs">
                            <div className="flex justify-between gap-2">
                                <span className="text-slate-500">Nama File</span>
                                <span className="text-slate-900 dark:text-white font-semibold truncate">{displayTask.title || 'Logo_Bengkel.ai'}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-slate-500">Status Timer</span>
                                <span className="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 text-[10px] font-bold uppercase">Berhenti</span>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <button
                            onClick={handleSimpanKeInvoice}
                            disabled={saving}
                            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-4 rounded-lg transition-colors flex items-center justify-center gap-2 shadow-sm text-xs disabled:opacity-50"
                        >
                            <FiSave size={14} /> {saving ? 'Menyimpan...' : 'Simpan ke Invoice'}
                        </button>
                        <button
                            onClick={handleAktifkanRevisi}
                            disabled={saving}
                            className="w-full bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/50 font-semibold py-2.5 px-4 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors flex items-center justify-center gap-2 text-xs disabled:opacity-50"
                        >
                            <FiRefreshCw size={14} /> Aktifkan Revisi
                        </button>
                        <button
                            onClick={handleBatalkanSesi}
                            className="w-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold py-2.5 px-4 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex items-center justify-center gap-2 text-xs border border-slate-200 dark:border-slate-700"
                        >
                            <FiX size={14} /> Batalkan Sesi
                        </button>
                    </div>

                    <div className="bg-blue-50/70 dark:bg-blue-900/20 p-3.5 rounded-xl border border-blue-200/60 dark:border-blue-800/50 flex gap-2.5">
                        <FiInfo className="text-blue-600 shrink-0 mt-0.5" size={14} />
                        <div>
                            <p className="text-xs font-bold text-blue-900 dark:text-blue-300">Catatan Tagihan</p>
                            <p className="text-[11px] text-blue-700 dark:text-blue-400 leading-relaxed mt-0.5">
                                Biaya desain akan ditambahkan sebagai item pada invoice pelanggan #{taskId || '-'} secara otomatis.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
