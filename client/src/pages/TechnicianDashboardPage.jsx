import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import {
    FiCpu, FiClock, FiCheckCircle, FiPlayCircle, FiList,
    FiSettings, FiActivity, FiUser, FiBox, FiMessageSquare
} from 'react-icons/fi';
import Swal from 'sweetalert2';
import { formatRupiah, formatDateTime as formatDate } from '../utils';
import PageHeader from '../components/ui/PageHeader';
import StatStrip from '../components/ui/StatStrip';

export default function TechnicianDashboardPage({ onNavigate }) {
    const { user } = useAuth();
    const [services, setServices] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchServices = useCallback(async () => {
        setLoading(true);
        try {
            const { data } = await api.get('/service');
            const userRole = (user?.role || '').toLowerCase();
            let filtered = data;
            if (userRole === 'teknisi') {
                filtered = data.filter(s => s.technicianId === user.id || !s.technicianId);
            }
            setServices(filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
        } catch (err) {
            console.error('Failed to fetch services:', err);
            setServices([]);
        } finally {
            setLoading(false);
        }
    }, [user?.id, user?.role]);

    useEffect(() => { fetchServices(); }, [fetchServices]);

    const handleUpdateStatus = async (serviceId, newStatus) => {
        try {
            await api.put(`/service/${serviceId}`, { status: newStatus });
            Swal.fire({ icon: 'success', title: 'Status Diperbarui', timer: 1500, showConfirmButton: false });
            fetchServices();
        } catch (err) {
            Swal.fire({ icon: 'error', title: 'Gagal', text: err.response?.data?.message || 'Gagal update status' });
        }
    };

    const stats = {
        total: services.length,
        pending: services.filter(s => s.status === 'approval' || s.status === 'pending').length,
        active: services.filter(s => s.status === 'pengerjaan').length,
        completed: services.filter(s => s.status === 'selesai').length
    };

    const activeWork = services.filter(s => s.status === 'pengerjaan');
    const pendingQueue = services.filter(s => s.status === 'approval' || s.status === 'pending');

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            <PageHeader
                icon={<FiCpu />}
                title="Dashboard Teknisi"
                subtitle={`${user?.name || 'Teknisi'} • Monitoring & Penugasan Servis Mesin`}
                actions={
                    <>
                        <button
                            onClick={fetchServices}
                            title="Muat ulang"
                            className="p-2 rounded-lg bg-white dark:bg-slate-800 text-slate-500 hover:text-blue-600 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                        >
                            <FiActivity size={15} className={loading ? 'animate-spin' : ''} />
                        </button>
                        {(user?.role === 'admin' || user?.role === 'pemilik') && (
                            <button
                                onClick={() => onNavigate('service')}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-sm transition-colors cursor-pointer"
                            >
                                <FiSettings size={14} /> Kelola Semua Tiket
                            </button>
                        )}
                    </>
                }
            />

            <StatStrip
                columns={4}
                items={[
                    { label: 'Total Tiket', value: String(stats.total).padStart(2, '0'), icon: <FiList />, tone: 'blue' },
                    { label: 'Menunggu', value: String(stats.pending).padStart(2, '0'), icon: <FiClock />, tone: 'amber' },
                    { label: 'Proses Kerja', value: String(stats.active).padStart(2, '0'), icon: <FiSettings />, tone: 'sky' },
                    { label: 'Selesai', value: String(stats.completed).padStart(2, '0'), icon: <FiCheckCircle />, tone: 'emerald' },
                ]}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Left 8 cols */}
                <div className="lg:col-span-8 space-y-4">
                    {/* Sedang Dikerjakan */}
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-800/30">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                                <span className="w-1 h-4 bg-blue-600 rounded-full" /> Sedang Dikerjakan
                            </h3>
                            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 text-[11px] font-bold tabular-nums">
                                {activeWork.length} Aktif
                            </span>
                        </div>
                        <div className="p-3.5 space-y-2.5">
                            {activeWork.map((srv) => (
                                <div
                                    key={srv.id}
                                    className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-blue-400 transition-colors"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="size-10 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center shrink-0">
                                            <FiSettings size={18} />
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 tabular-nums">{srv.serviceNo}</span>
                                                <span className="text-[11px] text-slate-400">{formatDate(srv.createdAt)}</span>
                                            </div>
                                            <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate mt-0.5">{srv.customerName}</h4>
                                            <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5 truncate"><FiBox size={11} /> {srv.machineInfo}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <button
                                            onClick={() => handleUpdateStatus(srv.id, 'selesai')}
                                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                                        >
                                            <FiCheckCircle size={13} /> Selesai
                                        </button>
                                        <button
                                            onClick={() => onNavigate('service', { serviceId: srv.id })}
                                            className="p-1.5 rounded-lg bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700 cursor-pointer"
                                            title="Detail Tiket"
                                        >
                                            <FiMessageSquare size={14} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                            {activeWork.length === 0 && (
                                <div className="py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-400">
                                    Tidak ada servis yang sedang berjalan
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Antrean Servis Baru */}
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-800/30">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                                <span className="w-1 h-4 bg-amber-500 rounded-full" /> Antrean Servis Baru
                            </h3>
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 text-[11px] font-bold tabular-nums">
                                {pendingQueue.length} Antre
                            </span>
                        </div>
                        <div className="p-3.5 grid grid-cols-1 md:grid-cols-2 gap-3">
                            {pendingQueue.map((srv) => (
                                <div
                                    key={srv.id}
                                    className="p-3.5 rounded-xl bg-slate-50/60 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-2.5"
                                >
                                    <div>
                                        <div className="flex justify-between items-center mb-1.5">
                                            <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30 px-2 py-0.5 rounded tabular-nums">{srv.serviceNo}</span>
                                            <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                                                <FiClock size={11} /> {srv.status === 'approval' ? 'Waiting' : 'Pending'}
                                            </span>
                                        </div>
                                        <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">{srv.customerName}</h4>
                                        <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5 truncate"><FiBox size={11} /> {srv.machineInfo}</p>
                                        <div className="mt-2 p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700">
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Keluhan</p>
                                            <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2 mt-0.5">"{srv.complaint}"</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => handleUpdateStatus(srv.id, 'pengerjaan')}
                                        className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                        <FiPlayCircle size={14} /> Ambil Tugas
                                    </button>
                                </div>
                            ))}
                            {pendingQueue.length === 0 && (
                                <div className="col-span-full py-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-slate-400 text-xs font-semibold">
                                    Antrean kosong
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right 4 cols */}
                <aside className="lg:col-span-4 space-y-4">
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex items-center gap-2">
                            <FiCheckCircle className="text-emerald-600" size={14} />
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">Riwayat Selesai</h3>
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[420px] overflow-y-auto">
                            {services.filter(s => s.status === 'selesai' || s.status === 'diambil').slice(0, 15).map((srv) => (
                                <div key={srv.id} className="p-3 hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                                    <div className="flex justify-between items-center text-[11px] mb-0.5">
                                        <span className="text-slate-400 tabular-nums">{formatDate(srv.updatedAt || srv.createdAt)}</span>
                                        <span className="font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20 px-2 py-0.5 rounded">DONE</span>
                                    </div>
                                    <h5 className="text-xs font-bold text-slate-900 dark:text-white truncate">{srv.customerName}</h5>
                                    <div className="flex items-center justify-between mt-1">
                                        <span className="text-[11px] text-slate-500 truncate">{srv.machineInfo}</span>
                                        <span className="text-xs font-bold text-blue-600 tabular-nums shrink-0">{formatRupiah(srv.totalCost)}</span>
                                    </div>
                                </div>
                            ))}
                            {services.filter(s => s.status === 'selesai' || s.status === 'diambil').length === 0 && (
                                <div className="py-10 text-center text-slate-400 text-xs">
                                    Belum ada riwayat selesai
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="p-4 rounded-xl bg-blue-600 text-white space-y-3">
                        <h4 className="text-[11px] font-bold uppercase tracking-wider text-blue-100">Teknisi Insights</h4>
                        <p className="text-xs leading-relaxed text-white/95">
                            "Kualitas servis bukan hanya soal memperbaiki mesin, tapi juga membangun kepercayaan pelanggan melalui ketelitian."
                        </p>
                        <div className="pt-2.5 border-t border-white/15 flex items-center gap-2.5">
                            <div className="size-8 rounded-lg bg-white/15 flex items-center justify-center font-bold text-xs">
                                <FiUser size={14} />
                            </div>
                            <div>
                                <p className="text-xs font-bold">{user?.name || 'Teknisi'}</p>
                                <p className="text-[11px] text-blue-100">Primary Technician</p>
                            </div>
                        </div>
                    </div>
                </aside>
            </div>
        </div>
    );
}
