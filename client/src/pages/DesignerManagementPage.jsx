import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import Swal from 'sweetalert2';
import {
    FiUserPlus, FiUsers, FiCheckCircle, FiEdit2,
    FiActivity, FiMonitor, FiUserMinus,
    FiLoader, FiCheck, FiSave, FiX
} from 'react-icons/fi';
import PageHeader from '../components/ui/PageHeader';
import StatStrip from '../components/ui/StatStrip';
import DataToolbar from '../components/ui/DataToolbar';
import CompactPagination from '../components/ui/CompactPagination';
import Modal from '../components/Modal';
import ViewModeToggle from '../components/ui/ViewModeToggle';

function Toast({ msg, type, onClose }) {
    useEffect(() => { const t = setTimeout(onClose, 3000); return () => clearTimeout(t); }, [onClose]);
    const bg = type === 'error' ? 'bg-rose-600' : type === 'warn' ? 'bg-amber-600' : 'bg-emerald-600';
    return (
        <div className={`fixed bottom-5 right-5 z-[9999] ${bg} text-white px-4 py-2.5 rounded-xl font-semibold text-xs shadow-lg max-w-sm flex items-center gap-2.5`}>
            <span className="flex-1">{msg}</span>
            <button onClick={onClose} className="p-1 hover:bg-white/20 rounded-md transition-colors">
                <FiX size={14} />
            </button>
        </div>
    );
}

export default function DesignerManagementPage() {
    const [designers, setDesigners] = useState([]);
    const [assignments, setAssignments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editItem, setEditItem] = useState(null);
    const [form, setForm] = useState({ name: '', username: '', password: '', is_active: true });
    const [saving, setSaving] = useState(false);
    const [toastMsg, setToastMsg] = useState(null);

    const [opSearch, setOpSearch] = useState('');
    const [opPage, setOpPage] = useState(1);
    const opPerPage = 10;

    const [queueSearch, setQueueSearch] = useState('');
    const [queuePage, setQueuePage] = useState(1);
    const [viewMode, setViewMode] = useState('card');
    const queuePerPage = 10;

    const toast = useCallback((msg, type = 'success') => setToastMsg({ msg, type }), []);

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const [dRes, aRes] = await Promise.all([
                api.get('/designers'),
                api.get('/designers/assignments')
            ]);
            setDesigners(dRes.data);
            setAssignments(aRes.data);
        } catch {
            setDesigners([]);
            setAssignments([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchData(); }, [fetchData]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.name.trim() || !form.username.trim()) return toast('Nama dan username wajib diisi', 'warn');
        if (!editItem && !form.password.trim()) return toast('Password wajib diisi', 'warn');
        setSaving(true);
        try {
            if (editItem) {
                const payload = { name: form.name, username: form.username, is_active: form.is_active };
                if (form.password.trim()) payload.password = form.password;
                await api.put(`/designers/${editItem.id}`, payload);
                toast('Data desainer berhasil diperbarui');
            } else {
                await api.post('/designers', form);
                toast('Operator desain baru berhasil ditambahkan');
            }
            setShowForm(false);
            setEditItem(null);
            setForm({ name: '', username: '', password: '', is_active: true });
            fetchData();
        } catch (err) {
            toast(err.response?.data?.message || 'Gagal menyimpan', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleToggleActive = async (d, activate) => {
        const result = await Swal.fire({
            title: activate ? 'Aktifkan Operator?' : 'Nonaktifkan Operator?',
            text: `Apakah Anda yakin ingin ${activate ? 'mengaktifkan' : 'menonaktifkan'} ${d.name}?`,
            showCancelButton: true,
            confirmButtonText: activate ? 'Ya, Aktifkan' : 'Ya, Nonaktifkan',
            cancelButtonText: 'Batal',
            buttonsStyling: false,
            customClass: {
                popup: 'rounded-xl border border-slate-200 dark:border-slate-800',
                confirmButton: `rounded-lg font-bold text-xs ${activate ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'} text-white px-4 py-2 mx-1`,
                cancelButton: 'rounded-lg font-bold text-xs bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-4 py-2 mx-1'
            }
        });
        if (!result.isConfirmed) return;
        try {
            if (activate) {
                await api.put(`/designers/${d.id}`, { name: d.name, username: d.username, is_active: true });
                toast('Operator diaktifkan');
            } else {
                await api.delete(`/designers/${d.id}`);
                toast('Operator dinonaktifkan');
            }
            fetchData();
        } catch (err) {
            toast(err.response?.data?.message || 'Gagal', 'error');
        }
    };

    const openEdit = (d) => {
        setEditItem(d);
        setForm({ name: d.name || '', username: d.username || '', password: '', is_active: d.is_active });
        setShowForm(true);
    };

    const kosongCount = designers.filter(d => d.is_active && d.status_kerja === 'kosong').length;
    const sibukCount = designers.filter(d => d.is_active && d.status_kerja === 'sibuk').length;
    const aktifCount = designers.filter(d => d.is_active).length;
    const recentAssignments = assignments.filter(a => ['ditugaskan', 'dikerjakan'].includes(a.status));

    const filteredDesigners = designers.filter(d =>
        (d.name || '').toLowerCase().includes(opSearch.toLowerCase()) ||
        (d.username || '').toLowerCase().includes(opSearch.toLowerCase())
    );
    const opTotalPages = Math.max(1, Math.ceil(filteredDesigners.length / opPerPage));
    const paginatedDesigners = filteredDesigners.slice((opPage - 1) * opPerPage, opPage * opPerPage);

    const filteredQueue = recentAssignments.filter(a =>
        (a.task_id || '').toLowerCase().includes(queueSearch.toLowerCase()) ||
        (a.designer_name || '').toLowerCase().includes(queueSearch.toLowerCase())
    );
    const queueTotalPages = Math.max(1, Math.ceil(filteredQueue.length / queuePerPage));
    const paginatedQueue = filteredQueue.slice((queuePage - 1) * queuePerPage, queuePage * queuePerPage);

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            {toastMsg && <Toast {...toastMsg} onClose={() => setToastMsg(null)} />}

            <PageHeader
                icon={<FiUsers />}
                title="Manajemen Operator"
                subtitle="Real-time Designer Team Management"
                actions={
                    <button
                        className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-3.5 rounded-lg text-xs shadow-sm transition-colors cursor-pointer"
                        onClick={() => { setEditItem(null); setForm({ name: '', username: '', password: '', is_active: true }); setShowForm(true); }}
                    >
                        <FiUserPlus size={14} /> Tambah Operator
                    </button>
                }
            />

            <StatStrip
                columns={4}
                items={[
                    { label: 'Total Tim', value: designers.length, icon: <FiUsers />, tone: 'blue' },
                    { label: 'Aktif', value: aktifCount, icon: <FiCheckCircle />, tone: 'emerald' },
                    { label: 'Sibuk', value: sibukCount, icon: <FiActivity />, tone: 'rose' },
                    { label: 'Tersedia', value: kosongCount, icon: <FiCheck />, tone: 'teal' },
                ]}
            />

            {/* Main Table: Operators */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="p-3.5 border-b border-slate-100 dark:border-slate-800">
                    <DataToolbar
                        search={opSearch}
                        onSearchChange={(val) => { setOpSearch(val); setOpPage(1); }}
                        searchPlaceholder="Cari nama atau username..."
                        leftSlot={
                            <h2 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-2 whitespace-nowrap">
                                <FiUsers className="text-blue-600" /> Daftar Operator Desain
                            </h2>
                        }
                        rightSlot={<ViewModeToggle viewMode={viewMode} onChange={setViewMode} />}
                    />
                </div>

                {loading ? (
                    <div className="py-12 text-center text-slate-400">
                        <FiLoader className="mx-auto mb-2 animate-spin text-2xl" />
                        <p className="text-xs font-semibold uppercase tracking-wider">Memuat data tim...</p>
                    </div>
                ) : designers.length === 0 ? (
                    <div className="py-12 text-center text-slate-400">
                        <FiUserMinus className="mx-auto mb-2 text-3xl opacity-30" />
                        <p className="text-xs font-semibold uppercase tracking-wider">Belum ada operator desainer</p>
                    </div>
                ) : viewMode === 'card' ? (
                    <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                        {paginatedDesigners.map(d => (
                            <div
                                key={d.id}
                                className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2.5 hover:border-blue-400/70 dark:hover:border-blue-500/50 transition-colors"
                            >
                                <div className="space-y-2.5">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div className={`size-9 rounded-lg flex items-center justify-center text-white font-bold text-xs shrink-0 ${d.status_kerja === 'sibuk' ? 'bg-rose-600' : 'bg-blue-600'}`}>
                                                {(d.name || 'NN').substring(0, 2).toUpperCase()}
                                            </div>
                                            <div className="min-w-0">
                                                <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">{d.name}</h4>
                                                <p className="text-[11px] text-slate-400 truncate">@{d.username}</p>
                                            </div>
                                        </div>
                                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${d.status_kerja === 'sibuk' ? 'bg-rose-50 text-rose-600 dark:bg-rose-900/20' : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20'}`}>
                                            <span className={`size-1.5 rounded-full ${d.status_kerja === 'sibuk' ? 'bg-rose-500 animate-pulse' : 'bg-emerald-500'}`} />
                                            {d.status_kerja === 'sibuk' ? 'Sibuk' : 'Kosong'}
                                        </span>
                                    </div>
                                    <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs">
                                        <span className="text-[11px] text-slate-400">Tugas Aktif</span>
                                        {d.active_task ? (
                                            <div className="flex items-center gap-1.5">
                                                <span className="font-bold text-slate-700 dark:text-slate-200 tabular-nums">{d.active_task.task_id}</span>
                                                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${d.active_task.status === 'dikerjakan' ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/30' : 'bg-amber-50 text-amber-600 dark:bg-amber-900/30'}`}>
                                                    {d.active_task.status === 'dikerjakan' ? 'Kerja' : 'Ditugaskan'}
                                                </span>
                                            </div>
                                        ) : (
                                            <span className="text-[11px] text-slate-400">Standby</span>
                                        )}
                                    </div>
                                </div>
                                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-end gap-1">
                                    <button className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-md transition-colors" title="Edit Profile" onClick={() => openEdit(d)}>
                                        <FiEdit2 size={14} />
                                    </button>
                                    <button
                                        className={`p-1.5 rounded-md transition-colors ${d.is_active ? 'text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20' : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20'}`}
                                        title={d.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                                        onClick={() => handleToggleActive(d, !d.is_active)}
                                    >
                                        {d.is_active ? <FiUserMinus size={14} /> : <FiCheckCircle size={14} />}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse md:min-w-[680px]">
                            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800">
                                <tr>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Operator</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider hidden md:table-cell">Username</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-center">Status</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider hidden sm:table-cell">Tugas</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {paginatedDesigners.map(d => (
                                    <tr key={d.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                                        <td className="py-2.5 px-3">
                                            <div className="flex items-center gap-2.5">
                                                <div className={`size-8 rounded-lg flex items-center justify-center text-white font-bold text-xs ${d.status_kerja === 'sibuk' ? 'bg-rose-600' : 'bg-blue-600'}`}>
                                                    {(d.name || 'NN').substring(0, 2).toUpperCase()}
                                                </div>
                                                <div>
                                                    <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight">{d.name}</p>
                                                    <p className="text-[11px] text-slate-400 md:hidden">@{d.username}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-2.5 px-3 text-xs text-slate-500 hidden md:table-cell">@{d.username}</td>
                                        <td className="py-2.5 px-3 text-center">
                                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${d.status_kerja === 'sibuk' ? 'bg-rose-50 text-rose-600 dark:bg-rose-900/20' : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20'}`}>
                                                <span className={`size-1.5 rounded-full ${d.status_kerja === 'sibuk' ? 'bg-rose-500 animate-pulse' : 'bg-emerald-500'}`} />
                                                {d.status_kerja === 'sibuk' ? 'Sibuk' : 'Kosong'}
                                            </span>
                                        </td>
                                        <td className="py-2.5 px-3 hidden sm:table-cell">
                                            {d.active_task ? (
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">{d.active_task.task_id}</span>
                                                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${d.active_task.status === 'dikerjakan' ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/30' : 'bg-amber-50 text-amber-600 dark:bg-amber-900/30'}`}>
                                                        {d.active_task.status === 'dikerjakan' ? 'Mengerjakan' : 'Ditugaskan'}
                                                    </span>
                                                </div>
                                            ) : (
                                                <span className="text-xs text-slate-400">Standby</span>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-3 text-right">
                                            <div className="inline-flex items-center justify-end gap-1">
                                                <button className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-md transition-colors" title="Edit Profile" onClick={() => openEdit(d)}>
                                                    <FiEdit2 size={14} />
                                                </button>
                                                <button
                                                    className={`p-1.5 rounded-md transition-colors ${d.is_active ? 'text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20' : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20'}`}
                                                    title={d.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                                                    onClick={() => handleToggleActive(d, !d.is_active)}
                                                >
                                                    {d.is_active ? <FiUserMinus size={14} /> : <FiCheckCircle size={14} />}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {!loading && filteredDesigners.length > 0 && (
                    <div className="px-3.5 py-2.5 border-t border-slate-100 dark:border-slate-800">
                        <CompactPagination
                            page={opPage}
                            totalPages={opTotalPages}
                            totalItems={filteredDesigners.length}
                            perPage={opPerPage}
                            onPageChange={setOpPage}
                            itemLabel="operator"
                        />
                    </div>
                )}
            </div>

            {/* Monitoring Penugasan Aktif */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="p-3.5 border-b border-slate-100 dark:border-slate-800">
                    <DataToolbar
                        search={queueSearch}
                        onSearchChange={(val) => { setQueueSearch(val); setQueuePage(1); }}
                        searchPlaceholder="Cari Order ID atau Operator..."
                        leftSlot={
                            <div className="flex items-center gap-2 whitespace-nowrap">
                                <h2 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-2">
                                    <FiMonitor className="text-amber-500" /> Antrean Aktif
                                </h2>
                                <span className="px-2 py-0.5 bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400 text-[11px] font-bold rounded-full tabular-nums">
                                    {recentAssignments.length} Tugas
                                </span>
                            </div>
                        }
                    />
                </div>

                {recentAssignments.length === 0 ? (
                    <div className="py-10 text-center text-slate-400">
                        <FiCheckCircle className="mx-auto mb-2 text-2xl opacity-30" />
                        <p className="text-xs font-semibold uppercase tracking-wider">Tidak ada antrean desain</p>
                    </div>
                ) : viewMode === 'card' ? (
                    <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                        {paginatedQueue.map(a => (
                            <div
                                key={a.id}
                                className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tabular-nums">{a.task_id}</span>
                                    <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${a.status === 'dikerjakan' ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' : 'bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400'}`}>
                                        {a.status === 'dikerjakan' ? 'Sedang Dikerjakan' : 'Antre'}
                                    </span>
                                </div>
                                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs">
                                    <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">{a.designer_name}</span>
                                    <span className="text-[11px] text-slate-400 font-semibold tabular-nums shrink-0">
                                        {new Date(a.assigned_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse md:min-w-[600px]">
                            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800">
                                <tr>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Job ID</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Operator</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-center">Status</th>
                                    <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Waktu Assign</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {paginatedQueue.map(a => (
                                    <tr key={a.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                                        <td className="py-2.5 px-3 text-xs font-bold text-slate-900 dark:text-white uppercase tabular-nums">{a.task_id}</td>
                                        <td className="py-2.5 px-3 text-xs font-medium text-slate-700 dark:text-slate-300">{a.designer_name}</td>
                                        <td className="py-2.5 px-3 text-center">
                                            <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${a.status === 'dikerjakan' ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' : 'bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400'}`}>
                                                {a.status === 'dikerjakan' ? 'Sedang Dikerjakan' : 'Antre'}
                                            </span>
                                        </td>
                                        <td className="py-2.5 px-3 text-right text-xs text-slate-500 font-semibold tabular-nums">
                                            {new Date(a.assigned_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {recentAssignments.length > 0 && filteredQueue.length > 0 && (
                    <div className="px-3.5 py-2.5 border-t border-slate-100 dark:border-slate-800">
                        <CompactPagination
                            page={queuePage}
                            totalPages={queueTotalPages}
                            totalItems={filteredQueue.length}
                            perPage={queuePerPage}
                            onPageChange={setQueuePage}
                            itemLabel="tugas"
                        />
                    </div>
                )}
            </div>

            <Modal
                isOpen={showForm}
                onClose={() => setShowForm(false)}
                title={editItem ? 'Ubah Akun Operator' : 'Tambah Operator Desain'}
                icon={<FiUserPlus className="text-blue-600" />}
                footer={
                    <div className="flex gap-2.5 w-full">
                        <button
                            type="button"
                            className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold py-2 rounded-lg text-xs hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                            onClick={() => setShowForm(false)}
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            form="designerForm"
                            className="flex-[1.5] bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 rounded-lg text-xs shadow-sm disabled:opacity-50 flex items-center justify-center gap-1.5 transition-colors"
                            disabled={saving}
                        >
                            <FiSave size={14} /> {saving ? 'Menyimpan...' : 'Simpan Data'}
                        </button>
                    </div>
                }
            >
                <form id="designerForm" onSubmit={handleSubmit} className="space-y-3">
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Nama Lengkap</label>
                        <input
                            className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                            placeholder="Andi Saputra"
                            value={form?.name || ''}
                            onChange={e => setForm({ ...form, name: e.target.value })}
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Username Login</label>
                        <input
                            className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                            placeholder="andi_desain"
                            value={form?.username || ''}
                            onChange={e => setForm({ ...form, username: e.target.value })}
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                            Password {editItem ? '(Kosongkan jika tidak diubah)' : ''}
                        </label>
                        <input
                            className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                            type="password"
                            placeholder={editItem ? '••••••••' : 'Min. 6 karakter'}
                            value={form?.password || ''}
                            onChange={e => setForm({ ...form, password: e.target.value })}
                        />
                    </div>
                </form>
            </Modal>
        </div>
    );
}
