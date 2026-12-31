import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import {
    FiPenTool, FiClock, FiCheckCircle, FiPlayCircle, FiList,
    FiCheckSquare, FiLogOut, FiUploadCloud, FiLink,
    FiActivity, FiZap, FiTarget, FiBox, FiMessageSquare
} from 'react-icons/fi';
import Swal from 'sweetalert2';
import PageHeader from '../components/ui/PageHeader';
import CompactPagination from '../components/ui/CompactPagination';
import Modal from '../components/Modal';

const pad = (n) => String(n).padStart(2, '0');

export default function DesignerDashboardPage() {
    const { user, logout } = useAuth();
    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [timerSeconds, setTimerSeconds] = useState(0);

    const [donePage, setDonePage] = useState(1);
    const doneItemsPerPage = 10;

    const intervalRef = useRef(null);

    const [showFinishModal, setShowFinishModal] = useState(false);
    const [finishingTask, setFinishingTask] = useState(null);
    const [fileDesain, setFileDesain] = useState('');
    const [catatanDesain, setCatatanDesain] = useState('');

    const fetchTasks = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get('/designers/my-tasks');
            const enriched = res.data.map(t => ({
                ...t,
                dpTask: {
                    title: t.title || `Pesanan #${t.task_id}`,
                    customerName: t.customerName || 'Pelanggan Umum',
                    material_name: t.material_name || 'Bahan Tidak Spesifik',
                    dimensions: {
                        width: t.dimensions_w || 0,
                        height: t.dimensions_h || 0
                    },
                    pesan_desainer: t.pesan_desainer || null
                }
            }));
            setTasks(enriched);
        } catch {
            setTasks([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchTasks(); }, [fetchTasks]);

    const activeTask = tasks.find(t => t.status === 'dikerjakan');
    useEffect(() => {
        if (activeTask?.started_at) {
            const start = new Date(activeTask.started_at);
            const updateTimer = () => {
                const diff = Math.floor((new Date() - start) / 1000);
                setTimerSeconds(Math.max(0, diff));
            };
            updateTimer();
            intervalRef.current = setInterval(updateTimer, 1000);
            return () => clearInterval(intervalRef.current);
        } else {
            setTimerSeconds(0);
            if (intervalRef.current) clearInterval(intervalRef.current);
        }
    }, [activeTask?.id, activeTask?.started_at]);

    const handleStart = async (assignmentId) => {
        try {
            await api.patch(`/designers/tasks/${assignmentId}/start`);
            fetchTasks();
        } catch (err) {
            Swal.fire({ icon: 'error', title: 'Gagal', text: err.response?.data?.message || 'Gagal memulai desain', timer: 3000 });
        }
    };

    const handleFinishClick = (task) => {
        setFinishingTask(task);
        setFileDesain('');
        setCatatanDesain('');
        setShowFinishModal(true);
    };

    const submitFinish = async () => {
        if (!finishingTask) return;
        try {
            await api.patch(`/designers/tasks/${finishingTask.id}/finish`, {
                file_hasil_desain: fileDesain || null,
                catatan: catatanDesain || null
            });
            if (finishingTask.task_id) {
                if (finishingTask.task_type === 'offset') {
                    await api.patch(`/spk/${finishingTask.task_id}/status`, { status: 'Menunggu Antrian' });
                } else {
                    await api.patch(`/dp-tasks/${finishingTask.task_id}/status`, { status: 'produksi' });
                }
            }
            setShowFinishModal(false);
            setFinishingTask(null);
            fetchTasks();
        } catch (err) {
            Swal.fire({ icon: 'error', title: 'Gagal', text: err.response?.data?.message || 'Gagal menyelesaikan', timer: 3000 });
        }
    };

    const h = Math.floor(timerSeconds / 3600);
    const m = Math.floor((timerSeconds % 3600) / 60);
    const s = timerSeconds % 60;

    const pendingTasks = tasks.filter(t => t.status === 'ditugaskan');
    const doneTasks = tasks.filter(t => t.status === 'selesai');
    const doneTotalPages = Math.max(1, Math.ceil(doneTasks.length / doneItemsPerPage));

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            <PageHeader
                icon={<FiPenTool />}
                title="Workspace Desainer"
                subtitle={`${user?.name || 'Desainer Kreatif'} • Divisi Produksi Visual`}
                actions={
                    <button
                        onClick={logout}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/20 text-slate-600 dark:text-slate-300 font-semibold text-xs border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                    >
                        <FiLogOut size={14} /> Keluar
                    </button>
                }
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Left 8 cols */}
                <div className="lg:col-span-8 space-y-4">
                    {(activeTask && user?.role === 'desainer') ? (
                        <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                                <div className="flex items-center gap-3">
                                    <div className="size-9 rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400 flex items-center justify-center">
                                        <FiZap size={18} />
                                    </div>
                                    <div>
                                        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Tugas Saat Ini</h2>
                                        <p className="text-[11px] text-slate-500 tabular-nums">ID Ref: #{activeTask.task_id}</p>
                                    </div>
                                </div>
                                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400 text-[11px] font-bold flex items-center gap-1.5 border border-emerald-200/70 dark:border-emerald-800/40">
                                    <span className="size-2 rounded-full bg-emerald-500 animate-pulse" /> Sedang Dikerjakan
                                </span>
                            </div>

                            {/* Stopwatch Panel */}
                            <div className="flex flex-col items-center justify-center py-6 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                                <div className="flex items-center gap-2 text-4xl sm:text-5xl font-extrabold text-slate-900 dark:text-white tabular-nums tracking-wider">
                                    <span>{pad(h)}</span>
                                    <span className="text-slate-300 dark:text-slate-600">:</span>
                                    <span>{pad(m)}</span>
                                    <span className="text-slate-300 dark:text-slate-600">:</span>
                                    <span className="text-blue-600 dark:text-blue-400">{pad(s)}</span>
                                </div>
                                <p className="mt-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Durasi Pengerjaan</p>
                            </div>

                            {/* Task Details */}
                            {activeTask.dpTask && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700">
                                        <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Pemesan</p>
                                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate mt-0.5">{activeTask.dpTask.customerName}</p>
                                    </div>
                                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700">
                                        <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Objek Desain</p>
                                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate mt-0.5">{activeTask.dpTask.title}</p>
                                    </div>
                                    <div className="md:col-span-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700 flex flex-wrap items-center gap-2">
                                        <span className="px-2.5 py-1 rounded bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 text-xs font-semibold flex items-center gap-1.5">
                                            <FiBox size={13} /> {activeTask.dpTask.material_name}
                                        </span>
                                        <span className="px-2.5 py-1 rounded bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300 text-xs font-semibold flex items-center gap-1.5 tabular-nums">
                                            <FiTarget size={13} /> {activeTask.dpTask.dimensions?.width}m × {activeTask.dpTask.dimensions?.height}m
                                        </span>
                                    </div>
                                    {activeTask.dpTask?.pesan_desainer && (
                                        <div className="md:col-span-2 p-3 rounded-lg bg-amber-50/70 dark:bg-amber-900/20 border border-amber-200/70 dark:border-amber-800/40">
                                            <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5 mb-1">
                                                <FiMessageSquare size={12} /> Catatan Admin
                                            </p>
                                            <p className="text-xs text-amber-900 dark:text-amber-200">"{activeTask.dpTask.pesan_desainer}"</p>
                                        </div>
                                    )}
                                </div>
                            )}

                            <button
                                onClick={() => handleFinishClick(activeTask)}
                                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                            >
                                <FiCheckCircle size={15} /> Selesaikan Desain Ini
                            </button>
                        </section>
                    ) : user?.role === 'desainer' ? (
                        <section className="py-10 px-6 rounded-xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center text-center">
                            <div className="size-12 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-3">
                                <FiPenTool size={22} />
                            </div>
                            <h2 className="text-sm font-bold text-slate-800 dark:text-white">Belum Ada Desain Berjalan</h2>
                            <p className="text-xs text-slate-500 max-w-sm mt-1">Klik "Mulai Kerjakan" pada daftar antrean SPK di bawah untuk mulai mencatat durasi kerja.</p>
                        </section>
                    ) : null}

                    {/* Queue List */}
                    <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-800/30">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                                <FiList className="text-blue-600" size={14} /> {user?.role === 'desainer' ? 'Permintaan Desain Baru' : 'Monitoring Tugas Desain'}
                            </h3>
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 text-[11px] font-bold tabular-nums">
                                {user?.role === 'desainer' ? pendingTasks.length : tasks.filter(t => ['ditugaskan', 'dikerjakan'].includes(t.status)).length} Tugas
                            </span>
                        </div>

                        <div className="p-3.5 grid grid-cols-1 md:grid-cols-2 gap-3">
                            {tasks.filter(t => user?.role === 'desainer' ? t.status === 'ditugaskan' : ['ditugaskan', 'dikerjakan'].includes(t.status)).map((t) => (
                                <div
                                    key={t.id}
                                    className="p-3.5 rounded-xl bg-slate-50/60 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 flex flex-col justify-between gap-2.5"
                                >
                                    <div>
                                        <div className="flex justify-between items-start gap-2 mb-1.5">
                                            <div>
                                                <span className="text-[11px] font-bold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 rounded tabular-nums">
                                                    Tugas #{t.task_id}
                                                </span>
                                                {user?.role !== 'desainer' && t.designer_name && (
                                                    <p className="text-[11px] font-semibold text-slate-500 mt-1">Desainer: {t.designer_name}</p>
                                                )}
                                            </div>
                                            <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${t.status === 'dikerjakan' ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20' : 'text-amber-600 bg-amber-50 dark:bg-amber-900/20'}`}>
                                                {t.status === 'dikerjakan' ? <><span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" /> Proses</> : <><FiClock size={11} /> Menunggu</>}
                                            </span>
                                        </div>
                                        <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2">{t.dpTask?.title || 'Objek Desain'}</p>
                                        <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-1"><FiMessageSquare size={11} /> {t.dpTask?.customerName || 'N/A'}</p>
                                    </div>

                                    {!activeTask && t.status === 'ditugaskan' && (
                                        <button
                                            onClick={() => handleStart(t.id)}
                                            className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                            <FiPlayCircle size={14} /> Mulai Kerjakan
                                        </button>
                                    )}
                                </div>
                            ))}
                            {pendingTasks.length === 0 && (
                                <div className="col-span-full py-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-400 text-xs font-semibold">
                                    {loading ? 'Memuat daftar pesanan desain...' : 'Tidak ada antrean desain baru saat ini.'}
                                </div>
                            )}
                        </div>
                    </section>
                </div>

                {/* Right 4 cols */}
                <aside className="lg:col-span-4 space-y-4">
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
                        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex items-center gap-2">
                            <FiCheckSquare className="text-blue-600" size={14} />
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">Riwayat Desain Selesai</h3>
                        </div>

                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {doneTasks.slice((donePage - 1) * doneItemsPerPage, donePage * doneItemsPerPage).map((t) => (
                                <div key={t.id} className="p-3 hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{t.dpTask?.title || `Pesanan #${t.task_id}`}</p>
                                        <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px]">
                                            <span className="text-slate-500 font-semibold tabular-nums">#{t.task_id}</span>
                                            {user?.role !== 'desainer' && t.designer_name && (
                                                <span className="text-blue-600 font-semibold">{t.designer_name}</span>
                                            )}
                                            <span className="text-emerald-600 font-semibold flex items-center gap-0.5"><FiCheckCircle size={11} /> Selesai</span>
                                        </div>
                                    </div>
                                    {t.started_at && t.finished_at && (
                                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums shrink-0 flex items-center gap-1">
                                            <FiActivity size={10} className="text-blue-600" />
                                            {Math.round((new Date(t.finished_at) - new Date(t.started_at)) / 60000)}m
                                        </span>
                                    )}
                                </div>
                            ))}
                            {doneTasks.length === 0 && !loading && (
                                <div className="py-10 text-center text-slate-400 text-xs">
                                    Belum ada riwayat desain selesai.
                                </div>
                            )}
                        </div>

                        {doneTasks.length > doneItemsPerPage && (
                            <div className="px-3.5 py-2.5 border-t border-slate-100 dark:border-slate-800">
                                <CompactPagination
                                    page={donePage}
                                    totalPages={doneTotalPages}
                                    totalItems={doneTasks.length}
                                    perPage={doneItemsPerPage}
                                    onPageChange={setDonePage}
                                    itemLabel="tugas"
                                />
                            </div>
                        )}
                    </div>

                    <div className="p-4 rounded-xl bg-blue-50/60 dark:bg-slate-800/60 border border-blue-200/70 dark:border-slate-700">
                        <h4 className="flex items-center gap-1.5 text-xs font-bold text-blue-700 dark:text-blue-400 mb-1.5">
                            <FiCheckSquare size={13} /> Insight Desainer
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            "Seni komunikasi visual yang baik bukan hanya tentang estetika, melainkan juga presisi dalam menyampaikan pesan."
                        </p>
                    </div>
                </aside>
            </div>

            <Modal
                isOpen={showFinishModal}
                onClose={() => setShowFinishModal(false)}
                title={`Serahkan Hasil Desain (#${finishingTask?.task_id || '-'})`}
                icon={<FiUploadCloud className="text-blue-600" />}
                footer={
                    <div className="flex gap-2.5 w-full">
                        <button
                            onClick={() => setShowFinishModal(false)}
                            className="flex-1 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-xs hover:bg-slate-50"
                        >
                            Batal
                        </button>
                        <button
                            onClick={submitFinish}
                            className="flex-[1.5] py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5"
                        >
                            <FiCheckCircle size={14} /> Konfirmasi Selesai
                        </button>
                    </div>
                }
            >
                <div className="space-y-3">
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                            Tautan File Desain Lanjutan (Opsional)
                        </label>
                        <div className="relative">
                            <FiLink size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                className="w-full h-9 pl-9 pr-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                placeholder="https://drive.google.com/..."
                                value={fileDesain}
                                onChange={e => setFileDesain(e.target.value)}
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                            Catatan untuk Staff Kasir / Cetak
                        </label>
                        <textarea
                            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none resize-none"
                            placeholder="Instruksi layout, warna, ukuran potong..."
                            rows={3}
                            value={catatanDesain}
                            onChange={e => setCatatanDesain(e.target.value)}
                        />
                    </div>
                </div>
            </Modal>
        </div>
    );
}
