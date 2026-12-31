import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { FiClock, FiUser, FiZap, FiX, FiArrowRight, FiLink, FiPaperclip, FiXCircle, FiAlertCircle, FiActivity, FiFileText, FiInfo, FiSearch, FiPrinter } from 'react-icons/fi';
import PelunasanModal from '../components/PelunasanModal';
import { FiDollarSign as FiDollar } from 'react-icons/fi';
import PageHeader from '../components/ui/PageHeader';
import LoadingState from '../components/ui/LoadingState';

function Toast({ msg, onClose }) {
    useEffect(() => { const t = setTimeout(onClose, 3000); return () => clearTimeout(t); }, [onClose]);
    return (
        <div className="fixed top-20 right-6 z-9999 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 px-5 py-4 rounded-2xl shadow-2xl shadow-blue-900/10 flex items-start gap-3 w-full max-w-sm animate-in slide-in-from-top-4 fade-in duration-300">
            <div className="mt-0.5 w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <FiInfo size={16} />
            </div>
            <div className="flex-1">
                <h4 className="font-bold text-sm mb-0.5">Informasi Sistem</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs pr-4">{msg}</p>
            </div>
            <button onClick={onClose} className="absolute right-4 top-4 text-slate-400 hover:text-red-500 transition-colors">
                <FiX size={16} />
            </button>
        </div>
    );
}

export default function ProductionQueuePage() {
    const { user } = useAuth();
    const [autoAssign, setAutoAssign] = useState(true);
    const [tasks, setTasks] = useState([]);
    const [, setOperators] = useState([]);
    const [techStats, setTechStats] = useState({});
    const [viewDesignModal, setViewDesignModal] = useState(null);
    const [assignTaskModal, setAssignTaskModal] = useState(null);
    const [cancelTaskModal, setCancelTaskModal] = useState(null);
    const [cancelFee, setCancelFee] = useState(0);
    const [activeTab, setActiveTab] = useState('Semua');
    const [toastMsg, setToastMsg] = useState(null);
    const [settleTask, setSettleTask] = useState(null);
    const [systemStatus, setSystemStatus] = useState('online'); // 'online' or 'offline'
    const [loading, setLoading] = useState(true);

    const showToast = useCallback((msg, type = 'info') => setToastMsg({ msg, type }), []);

    const printCancelInvoice = (task, fee) => {
        const w = window.open('', '_blank', 'width=800,height=600');
        w.document.write("<html><head" + "><title>INVOICE PEMBATALAN - " + task.id + "</title>");
        w.document.write("<style>");
        w.document.write("body { font-family: monospace; padding: 20px; color: #000; }");
        w.document.write("* { margin: 0; padding: 0; box-sizing: border-box; }");
        w.document.write("h2 { text-align: center; margin-bottom: 5px; font-size: 1.5em; }");
        w.document.write("p.subtitle { text-align: center; border-bottom: 2px dashed #000; padding-bottom: 15px; margin-bottom: 15px; }");
        w.document.write(".row { display: flex; justify-content: space-between; margin-bottom: 5px; }");
        w.document.write(".total { border-top: 2px dashed #000; padding-top: 10px; margin-top: 10px; font-weight: bold; font-size: 1.2em; }");
        w.document.write(".footer { text-align: center; margin-top: 30px; font-size: 0.9em; }");
        w.document.write("</style></head" + "><body>");
        w.document.write("<h2>ABADI JAYA COPIER & OFFSET</h2>");
        w.document.write("<p class='subtitle'>NOTA PEMBATALAN PESANAN</p>");
        w.document.write(" <div class='row'><span>No. Antrean:</span> <span>" + task.id + "</span></div>");
        w.document.write("<div class='row'><span>Pelanggan:</span> <span>" + task.customerName + "</span></div>");
        w.document.write("<div class='row'><span>Status Terakhir:</span> <span>" + task.status.toUpperCase() + "</span></div>");
        w.document.write("<div class='row'><span>Waktu Batal:</span> <span>" + new Date().toLocaleString('id-ID') + "</span></div><br/>");
        w.document.write("<div class='row' style='margin-bottom: 15px;'><span>Pesanan:</span> <span>" + task.title + "</span></div>");

        if (fee > 0) {
            w.document.write("<div class='row total'><span>BIAYA PEMBATALAN:</span><span>Rp " + fee.toLocaleString('id-ID') + "</span></div>");
        } else {
            w.document.write("<div class='row total'><span>BIAYA PEMBATALAN:</span><span>Rp 0 (GRATIS)</span></div>");
        }

        w.document.write("<div class='footer'><p>Mohon maaf atas ketidaknyamanannya.</p>");
        if (fee > 0) {
            w.document.write("<p>Biaya pembatalan dikenakan sesuai kebijakan material/desain yang telah berjalan.</p>");
        }
        w.document.write("</div></body></html>");
        w.document.close();
        w.focus();
        setTimeout(() => { w.print(); w.close(); }, 500);
    };

    const handleCancelTask = async () => {
        if (!cancelTaskModal) return;

        if (cancelTaskModal.type === 'offset') {
            // SPK cancellation is handled via Daftar SPK, so we don't proceed here.
            setCancelTaskModal(null);
            return;
        }

        const isAntrian = cancelTaskModal.status === 'produksi';
        const finalFee = isAntrian ? 0 : (cancelFee || 0);

        const idToUpdate = cancelTaskModal.real_id || cancelTaskModal.id;

        try {
            await api.put(`/dp-tasks/${idToUpdate}`, {
                status: 'batal',
                denda_batal: finalFee
            });

            printCancelInvoice(cancelTaskModal, finalFee);
            loadProductionData();
            setCancelTaskModal(null);
            setCancelFee(0);
        } catch (e) { console.error(e); }
    };

    const handleAssignTechnician = async (taskId, techId, techName) => {
        try {
            await api.put(`/dp-tasks/${taskId}`, {
                technician_id: techId,
                technician_name: techName
            });
            loadProductionData();
            setAssignTaskModal(null);
        } catch (e) { console.error(e); }
    };

    const loadProductionData = async () => {
        let assignments = [];
        let spkTasks = [];
        let fetchedDesigners = [];
        try {
            const [assignRes, spkRes, desRes] = await Promise.all([
                api.get('/designers/assignments'),
                api.get('/spk'),
                api.get('/designers')
            ]);

            assignments = assignRes.data;
            spkTasks = (spkRes.data.data || [])
                .filter(s => s.status !== 'Batal' && s.status !== 'batal' && s.status !== 'Diambil')
                .map(s => ({
                    id: s.spk_number,
                    real_id: s.id,
                    status: s.status === 'Menunggu Antrian' ? 'produksi' :
                        s.status === 'Proses Cetak' ? 'cetak' :
                            s.status === 'Finishing' ? 'finishing' :
                                s.status === 'QC' ? 'qc' :
                                    s.status === 'Selesai' ? 'selesai' : 'produksi',
                    customerName: s.customer_name,
                    title: s.product_name,
                    priority: s.priority?.toLowerCase(),
                    technician_name: s.assigned_name,
                    type: 'offset',
                    updatedAt: s.updated_at
                }));
            fetchedDesigners = desRes.data || [];
            setOperators(fetchedDesigners);
            setSystemStatus('online');
        } catch (err) {
            console.error('Failed to fetch spk/assignments/designers data:', err);
            setSystemStatus('offline');
        }

        let prodTasks = [];
        try {
            const { data: allTasks } = await api.get('/dp-tasks');
            prodTasks = allTasks.filter(t => !['checkout', 'batal'].includes(t.status))
                .map(t => ({
                    ...t,
                    type: t.type || 'digital',
                    status: ['menunggu_desain', 'desain', 'ditugaskan', 'produksi', 'unassigned', 'diterima'].includes(t.status) ? 'produksi' : t.status
                }));
        } catch (e) { console.error(e); }

        const combinedTasks = [...prodTasks, ...spkTasks];

        const enrichedTasks = combinedTasks.map(t => {
            const assignment = assignments.find(a => a.task_id === t.id && a.status === 'selesai');
            return { ...t, designData: assignment };
        });

        setTasks(enrichedTasks);

        // Update Tech Stats real-time
        const newStats = {};
        fetchedDesigners.forEach(d => {
            newStats[d.id] = { name: d.name, count: 0, status: 'emerald' };
        });

        combinedTasks.forEach(t => {
            if (t.technician_id && newStats[t.technician_id]) {
                newStats[t.technician_id].count++;
            }
        });

        Object.keys(newStats).forEach(id => {
            const c = newStats[id].count;
            newStats[id].status = c > 7 ? 'rose' : c > 3 ? 'amber' : 'emerald';
        });
        setTechStats(newStats);
        setLoading(false);
    };

    useEffect(() => {
        loadProductionData();

        // POLL: Check for updates every 10 seconds
        const pollInterval = setInterval(() => {
            loadProductionData();
        }, 10000);

        return () => clearInterval(pollInterval);
    }, []);

    const moveTask = async (taskId, newStatus) => {
        try {
            const task = tasks.find(t => t.id === taskId);
            if (task && task.type === 'offset') {
                const spkStatusMap = {
                    'produksi': 'Menunggu Antrian',
                    'cetak': 'Proses Cetak',
                    'finishing': 'Finishing',
                    'qc': 'QC',
                    'selesai': 'Selesai'
                };
                await api.patch(`/spk/${task.real_id}/status`, { status: spkStatusMap[newStatus] || newStatus });
            } else {
                await api.patch(`/dp-tasks/${taskId}/status`, { status: newStatus });
            }
            loadProductionData();
        } catch (e) { 
            console.error('Failed to move task:', e);
            showToast('Gagal memindahkan tugas. Silakan coba lagi.', 'error');
        }
    };

    const getTasksByStatus = (status) => {
        return tasks.filter(t => {
            const matchesStatus = t.status === status;
            const matchesTab = activeTab === 'Semua' || t.type?.toLowerCase() === activeTab.toLowerCase();
            return matchesStatus && matchesTab;
        });
    };

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            {toastMsg && <Toast {...toastMsg} onClose={() => setToastMsg(null)} />}

            <PageHeader
                icon={<FiActivity />}
                title="Antrean Produksi"
                subtitle="Kanban alur kerja cetak digital & offset serta beban operator"
                badge={systemStatus === 'online' ? 'Sistem Terhubung' : 'Sistem Terputus'}
                actions={
                    <>
                        <div className="flex items-center gap-2.5 bg-white dark:bg-[#111c2e] px-3 h-9 rounded-lg border border-slate-200 dark:border-slate-700">
                            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Auto Assign</span>
                            <button
                                type="button"
                                onClick={() => setAutoAssign(!autoAssign)}
                                className={`w-9 h-5 rounded-full transition-colors relative flex items-center px-0.5 ${autoAssign ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'}`}
                            >
                                <span className={`size-4 bg-white rounded-full shadow transition-transform ${autoAssign ? 'translate-x-4' : 'translate-x-0'}`} />
                            </button>
                        </div>
                        <div className="flex items-center bg-white dark:bg-[#111c2e] px-3 h-9 rounded-lg border border-slate-200 dark:border-slate-700 w-56">
                            <FiSearch size={14} className="text-slate-400 shrink-0" />
                            <input className="bg-transparent border-none focus:ring-0 text-xs font-medium w-full ml-2 text-slate-900 dark:text-white placeholder:text-slate-400 outline-none" placeholder="Cari SPK..." type="text" />
                        </div>
                    </>
                }
            />

            {/* Technician Stats Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <div className={`px-3.5 py-2.5 rounded-xl border flex items-center gap-3 ${autoAssign ? 'bg-blue-50/70 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/30' : 'bg-white dark:bg-[#111c2e] border-slate-200 dark:border-slate-800'}`}>
                    <div className={`size-9 rounded-lg flex items-center justify-center shrink-0 ${autoAssign ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                        <FiZap size={16} />
                    </div>
                    <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{autoAssign ? 'Auto Routing' : 'Manual Mode'}</p>
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">{autoAssign ? 'Distribusi Otomatis' : 'Alokasi Mandiri'}</p>
                    </div>
                </div>

                {Object.entries(techStats).map(([id, tech]) => (
                    <div key={id} className="bg-white dark:bg-[#111c2e] px-3.5 py-2.5 rounded-xl border border-slate-200/90 dark:border-slate-800 flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="size-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex shrink-0 items-center justify-center font-bold text-blue-600 text-xs uppercase">
                                {tech.name.split(' ').map(n => n[0]).join('')}
                            </div>
                            <div className="min-w-0">
                                <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">{tech.name}</h3>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                    <span className={`size-1.5 rounded-full ${tech.status === 'emerald' ? 'bg-emerald-500' : tech.status === 'amber' ? 'bg-amber-500' : 'bg-rose-500'}`} />
                                    <span className="text-[10px] font-semibold text-slate-500 uppercase">
                                        {tech.active_task ? 'Bekerja' : 'Tersedia'}
                                    </span>
                                </div>
                            </div>
                        </div>
                        <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                            {tech.count || 0}
                        </span>
                    </div>
                ))}
            </div>

            {/* Filter & Priority Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-1 bg-white dark:bg-[#111c2e] p-1 rounded-lg border border-slate-200 dark:border-slate-800">
                    {['Semua', 'Digital', 'Offset'].map(tab => (
                        <button
                            key={tab}
                            type="button"
                            onClick={() => setActiveTab(tab)}
                            className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${activeTab === tab ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                        >
                            {tab}
                        </button>
                    ))}
                </div>

                <select className="h-9 bg-white dark:bg-[#111c2e] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-lg text-xs font-semibold px-3 outline-none cursor-pointer">
                    <option>Urutan: Prioritas (Normal)</option>
                    <option>Prioritas: Ekspres Saja</option>
                    <option>Urutan: Tenggat Waktu</option>
                </select>
            </div>

            {/* Kanban Board */}
            {loading ? (
                <LoadingState variant="skeleton" rows={4} />
            ) : (
            <div className="flex gap-3.5 overflow-x-auto pb-4 items-start min-h-[460px] w-full custom-scrollbar">
                {[
                    { id: 'produksi', label: 'MENUNGGU ANTRIAN', dot: 'bg-slate-400', hdr: 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200' },
                    { id: 'cetak', label: 'PROSES CETAK', dot: 'bg-blue-500', hdr: 'border-blue-200 dark:border-blue-800/60 bg-blue-50/50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400' },
                    { id: 'finishing', label: 'FINISHING', dot: 'bg-orange-500', hdr: 'border-orange-200 dark:border-orange-800/60 bg-orange-50/50 dark:bg-orange-500/10 text-orange-700 dark:text-orange-400' },
                    { id: 'qc', label: 'QUALITY CONTROL', dot: 'bg-amber-500', hdr: 'border-amber-200 dark:border-amber-800/60 bg-amber-50/50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400' },
                    { id: 'selesai', label: 'SELESAI', dot: 'bg-emerald-500', hdr: 'border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' }
                ].map(col => (
                    <div
                        key={col.id}
                        className="flex flex-col gap-2.5 min-w-[275px] w-[275px] shrink-0"
                        onDragOver={(e) => {
                            e.preventDefault();
                            e.currentTarget.classList.add('opacity-75');
                        }}
                        onDragLeave={(e) => {
                            e.currentTarget.classList.remove('opacity-75');
                        }}
                        onDrop={(e) => {
                            e.preventDefault();
                            e.currentTarget.classList.remove('opacity-75');
                            const taskId = e.dataTransfer.getData('taskId');
                            if (taskId) moveTask(taskId, col.id);
                        }}
                    >
                        <div className={`px-3 py-2 rounded-lg border bg-white dark:bg-[#111c2e] flex items-center justify-between ${col.hdr}`}>
                            <h3 className="font-bold text-[11px] uppercase tracking-wider flex items-center gap-2">
                                <span className={`size-2 rounded-full ${col.dot}`} />
                                {col.label}
                            </h3>
                            <span className="text-xs font-bold px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 tabular-nums">
                                {getTasksByStatus(col.id).length}
                            </span>
                        </div>

                        <div className="flex flex-col gap-2.5 min-h-[140px] p-2 bg-slate-100/70 dark:bg-slate-900/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                            {getTasksByStatus(col.id).length === 0 ? (
                                <div className="min-h-[110px] flex flex-col items-center justify-center text-slate-400 p-4 text-center">
                                    <span className="material-symbols-outlined text-2xl opacity-40 mb-1">inbox</span>
                                    <p className="text-[11px] font-semibold">Antrean Kosong</p>
                                </div>
                            ) : (
                                getTasksByStatus(col.id).map((task) => (
                                    <div
                                        key={task.id}
                                        draggable
                                        onDragStart={(e) => e.dataTransfer.setData('taskId', task.id)}
                                        className="bg-white dark:bg-[#111c2e] p-3 rounded-lg border border-slate-200/90 dark:border-slate-800 hover:border-blue-400 transition-colors cursor-grab active:cursor-grabbing group"
                                    >
                                        <div className="flex justify-between items-start gap-2 mb-2">
                                            <div className="flex items-center gap-1.5">
                                                <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded tabular-nums">
                                                    {task.id}
                                                </span>
                                                {task.priority === 'ekspres' && (
                                                    <span className="flex items-center gap-0.5 bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-[9px] font-bold px-1.5 py-0.5 rounded uppercase">
                                                        <FiZap size={9} /> Express
                                                    </span>
                                                )}
                                            </div>
                                            {(user?.role === 'admin' || user?.role === 'pemilik') && (
                                                <button
                                                    type="button"
                                                    onClick={() => { setCancelTaskModal(task); setCancelFee(0); }}
                                                    className="text-slate-400 hover:text-rose-500 p-1 rounded"
                                                    title="Batalkan Pesanan"
                                                >
                                                    <FiXCircle size={13} />
                                                </button>
                                            )}
                                        </div>

                                        <h4 className="font-bold text-xs mb-1 text-slate-900 dark:text-white leading-snug">{task.title}</h4>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2.5 flex items-center gap-1">
                                            <FiUser size={11} /> {task.customerName}
                                        </p>

                                        {task.designData && (
                                            <button
                                                type="button"
                                                onClick={() => setViewDesignModal(task)}
                                                className="w-full flex items-center justify-center gap-1.5 py-1.5 mb-2.5 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-blue-600 dark:text-blue-400 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700"
                                            >
                                                <FiPaperclip size={12} /> File Desain
                                            </button>
                                        )}

                                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                                            <span className="text-[10px] font-medium text-slate-400 flex items-center gap-1">
                                                <FiClock size={11} /> Hari ini
                                            </span>

                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (user?.role !== 'admin' && user?.role !== 'pemilik') {
                                                            showToast('Anda tidak memiliki akses untuk mengubah operator secara manual.', 'warn');
                                                            return;
                                                        }
                                                        if (task.type === 'offset') {
                                                            showToast('Fitur penugasan manual untuk Master SPK dikelola melalui menu Daftar SPK.');
                                                            return;
                                                        }
                                                        setAssignTaskModal(task);
                                                    }}
                                                    className="size-7 rounded-md bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-600"
                                                    title={`Operator: ${task.technician_name || 'Belum Diatur'}`}
                                                >
                                                    {task.technician_name ? task.technician_name.substring(0, 2).toUpperCase() : '??'}
                                                </button>
                                                {col.id !== 'selesai' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const statuses = ['produksi', 'cetak', 'finishing', 'qc', 'selesai'];
                                                            const nextIdx = statuses.indexOf(col.id) + 1;
                                                            moveTask(task.id, statuses[nextIdx]);
                                                        }}
                                                        className="size-7 rounded-md bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400 flex items-center justify-center hover:bg-blue-600 hover:text-white transition-colors"
                                                        title="Lanjut ke tahap berikutnya"
                                                    >
                                                        <FiArrowRight size={13} />
                                                    </button>
                                                )}
                                                {col.id === 'selesai' && task.is_paid === 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setSettleTask(task)}
                                                        className="px-2 py-1 bg-emerald-600 text-white text-[10px] font-bold rounded-md hover:bg-emerald-700 flex items-center gap-1"
                                                    >
                                                        <FiDollar size={11} /> Bayar
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                ))}
            </div>
            )}

            <PelunasanModal
                isOpen={!!settleTask}
                onClose={() => setSettleTask(null)}
                task={settleTask}
                onSuccess={() => {
                    loadProductionData();
                    showToast('Pelunasan berhasil diproses!');
                }}
            />

            {/* Modal Detail Design */}
            {viewDesignModal && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && setViewDesignModal(null)}>
                    <div className="bg-white dark:bg-[#111c2e] rounded-xl w-full max-w-md shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[85vh]">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase">File Desain</p>
                                <p className="text-sm font-bold text-slate-900 dark:text-white">Pesanan #{viewDesignModal.id}</p>
                            </div>
                            <button className="p-1.5 bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-500 rounded-lg" onClick={() => setViewDesignModal(null)}>
                                <FiX size={16} />
                            </button>
                        </div>

                        <div className="p-4 space-y-3 overflow-y-auto text-xs">
                            {viewDesignModal.pesan_desainer && (
                                <div className="border-l-4 border-amber-500 p-3 rounded-lg bg-amber-50 dark:bg-amber-500/10 text-amber-900 dark:text-amber-200 font-medium">
                                    "{viewDesignModal.pesan_desainer}"
                                </div>
                            )}

                            <div className="bg-slate-50 dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                                <p className="text-[10px] font-bold text-blue-600 uppercase mb-1">Catatan Desainer ({viewDesignModal.designData.designer_name})</p>
                                <p className="text-slate-700 dark:text-slate-300">
                                    {viewDesignModal.designData.catatan || 'Tidak ada catatan khusus dari desainer.'}
                                </p>
                            </div>

                            {viewDesignModal.designData.file_hasil_desain ? (
                                <a
                                    href={viewDesignModal.designData.file_hasil_desain.startsWith('http') ? viewDesignModal.designData.file_hasil_desain : `https://${viewDesignModal.designData.file_hasil_desain}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center justify-between w-full p-3 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 rounded-lg"
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <FiLink size={16} className="text-emerald-600 shrink-0" />
                                        <div className="truncate">
                                            <p className="font-bold text-emerald-700 dark:text-emerald-400">Buka File Desain</p>
                                            <p className="text-[10px] text-emerald-600/80 truncate">{viewDesignModal.designData.file_hasil_desain}</p>
                                        </div>
                                    </div>
                                    <FiArrowRight size={15} className="text-emerald-600 shrink-0" />
                                </a>
                            ) : (
                                <div className="p-3 bg-slate-50 dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg text-slate-500 flex items-center gap-2">
                                    <FiPaperclip size={14} /> Tidak ada lampiran file siap cetak
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Assign Technician */}
            {assignTaskModal && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && setAssignTaskModal(null)}>
                    <div className="bg-white dark:bg-[#111c2e] rounded-xl w-full max-w-md shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase">Alokasi Operator</p>
                                <p className="text-sm font-bold text-slate-900 dark:text-white">Pesanan #{assignTaskModal.id}</p>
                            </div>
                            <button className="p-1.5 bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-500 rounded-lg" onClick={() => setAssignTaskModal(null)}>
                                <FiX size={16} />
                            </button>
                        </div>

                        <div className="p-3 space-y-2 max-h-[60vh] overflow-y-auto">
                            {Object.entries(techStats).map(([id, tech]) => (
                                <button
                                    key={id}
                                    type="button"
                                    onClick={() => handleAssignTechnician(assignTaskModal.real_id || assignTaskModal.id, id, tech.name)}
                                    className="w-full flex items-center justify-between p-2.5 bg-slate-50 hover:bg-blue-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-blue-400 rounded-lg transition-colors"
                                >
                                    <div className="flex items-center gap-2.5">
                                        <div className="size-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center font-bold text-xs text-slate-700 dark:text-slate-200">
                                            {tech.name.split(' ').map(n => n[0]).join('')}
                                        </div>
                                        <div className="text-left">
                                            <p className="font-bold text-xs text-slate-900 dark:text-white">{tech.name}</p>
                                            <span className="text-[10px] text-slate-500">{tech.count} Antrean</span>
                                        </div>
                                    </div>
                                    <FiArrowRight size={14} className="text-slate-400" />
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Cancel Task */}
            {cancelTaskModal && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[2000] flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && setCancelTaskModal(null)}>
                    <div className="bg-white dark:bg-[#111c2e] rounded-xl w-full max-w-sm shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden p-4 space-y-3">
                        {cancelTaskModal.type === 'offset' ? (
                            <>
                                <div className="flex items-center gap-2.5">
                                    <div className="size-9 rounded-lg bg-amber-100 dark:bg-amber-500/20 text-amber-600 flex items-center justify-center shrink-0">
                                        <FiAlertCircle size={18} />
                                    </div>
                                    <div>
                                        <h3 className="text-xs font-bold text-amber-600 uppercase">Informasi Sistem</h3>
                                        <p className="text-xs text-slate-500">Master SPK #{cancelTaskModal.id}</p>
                                    </div>
                                </div>
                                <div className="bg-amber-50 dark:bg-amber-500/10 p-3 rounded-lg border border-amber-200 dark:border-amber-500/20 text-xs text-amber-900 dark:text-amber-200">
                                    Pembatalan untuk Master SPK dikelola melalui menu <b>Daftar SPK</b> di panel Admin.
                                </div>
                                <button onClick={() => setCancelTaskModal(null)} className="w-full h-9 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-lg text-xs">
                                    Tutup &amp; Mengerti
                                </button>
                            </>
                        ) : (
                            <>
                                <div className="flex items-center gap-2.5">
                                    <div className="size-9 rounded-lg bg-rose-100 dark:bg-rose-500/20 text-rose-600 flex items-center justify-center shrink-0">
                                        <FiXCircle size={18} />
                                    </div>
                                    <div>
                                        <h3 className="text-xs font-bold text-rose-600 uppercase">Batalkan Pesanan?</h3>
                                        <p className="text-xs text-slate-500">No. #{cancelTaskModal.id}</p>
                                    </div>
                                </div>
                                <div className="bg-slate-50 dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                                    <p className="font-semibold text-slate-700 dark:text-slate-300">Biaya Pembatalan (Denda)</p>
                                    {cancelTaskModal.status === 'produksi' ? (
                                        <div className="py-2 bg-emerald-50 dark:bg-emerald-500/10 rounded text-center font-bold text-emerald-600">
                                            Rp 0 (GRATIS - Masih Antrean)
                                        </div>
                                    ) : (
                                        <div className="relative">
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-400">Rp</span>
                                            <input
                                                type="number"
                                                min="0"
                                                value={cancelFee === 0 ? '' : cancelFee}
                                                onChange={(e) => setCancelFee(parseInt(e.target.value) || 0)}
                                                placeholder="0"
                                                className="w-full h-9 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg pl-9 pr-3 font-bold text-slate-900 dark:text-white outline-none"
                                            />
                                        </div>
                                    )}
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={() => setCancelTaskModal(null)} className="flex-1 h-9 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold rounded-lg text-xs">
                                        Kembali
                                    </button>
                                    <button onClick={handleCancelTask} className="flex-1 h-9 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-lg text-xs flex items-center justify-center gap-1.5">
                                        <FiPrinter size={13} /> Batal &amp; Cetak
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
