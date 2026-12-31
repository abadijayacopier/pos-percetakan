import { useState, useEffect, useMemo } from 'react';
import Swal from 'sweetalert2';
import {
    FiCpu, FiPlus, FiClock, FiCheckCircle, FiAlertCircle,
    FiPrinter, FiEdit2, FiTrash2, FiUser, FiInfo, FiActivity,
    FiSettings, FiBox, FiPhone, FiCreditCard, FiShield, FiSave,
    FiDollarSign
} from 'react-icons/fi';
import api from '../services/api';
import { formatRupiah, formatDate } from '../utils';
import PelunasanModal from '../components/PelunasanModal';
import PageHeader from '../components/ui/PageHeader';
import StatStrip from '../components/ui/StatStrip';
import DataToolbar from '../components/ui/DataToolbar';
import CompactPagination from '../components/ui/CompactPagination';
import Modal from '../components/Modal';
import ViewModeToggle from '../components/ui/ViewModeToggle';
import LoadingState from '../components/ui/LoadingState';
import ErrorState from '../components/ui/ErrorState';

export default function ServicePage({ onNavigate }) {
    const [services, setServices] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [technicians, setTechnicians] = useState([]);
    const [products, setProducts] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterStatus, setFilterStatus] = useState('all');
    const [showForm, setShowForm] = useState(false);
    const [selectedService, setSelectedService] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [page, setPage] = useState(1);
    const [viewMode, setViewMode] = useState('card');
    const [settleTask, setSettleTask] = useState(null);
    const PER_PAGE = 15;

    const [formData, setFormData] = useState({
        customerId: '',
        customerName: '',
        phone: '',
        machineInfo: '',
        serialNo: '',
        complaint: '',
        condition: '',
        priority: 'normal',
        technicianId: '',
        laborCost: 0,
        dpAmount: 0,
        spareparts: []
    });

    const loadData = async () => {
        setLoading(true);
        setError(null);
        try {
            const [srvRes, custRes, usersRes, prodRes] = await Promise.all([
                api.get('/service'),
                api.get('/customers').catch(() => ({ data: [] })),
                api.get('/users').catch(() => ({ data: [] })),
                api.get('/products').catch(() => ({ data: [] }))
            ]);
            setServices((srvRes.data || []).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
            setCustomers(custRes.data || []);
            setTechnicians((usersRes.data || []).filter(u => u.role === 'teknisi'));
            setProducts(prodRes.data || []);
        } catch (e) {
            console.error(e);
            setError('Gagal memuat data tiket servis.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let mounted = true;
        Promise.all([
            api.get('/service'),
            api.get('/customers').catch(() => ({ data: [] })),
            api.get('/users').catch(() => ({ data: [] })),
            api.get('/products').catch(() => ({ data: [] }))
        ]).then(([srvRes, custRes, usersRes, prodRes]) => {
            if (!mounted) return;
            setServices((srvRes.data || []).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
            setCustomers(custRes.data || []);
            setTechnicians((usersRes.data || []).filter(u => u.role === 'teknisi'));
            setProducts(prodRes.data || []);
        }).catch(e => {
            console.error(e);
            if (mounted) setError('Gagal memuat data tiket servis.');
        }).finally(() => {
            if (mounted) setLoading(false);
        });
        return () => { mounted = false; };
    }, []);

    const stats = useMemo(() => ({
        total: services.length,
        pending: services.filter(s => s.status === 'approval' || s.status === 'pending' || s.status === 'diterima').length,
        active: services.filter(s => s.status === 'pengerjaan').length,
        completed: services.filter(s => s.status === 'selesai').length
    }), [services]);

    const filteredServices = useMemo(() => {
        return services.filter(s => {
            const matchesSearch =
                (s.serviceNo || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                (s.customerName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                (s.machineInfo || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                (s.serialNo || '').toLowerCase().includes(searchQuery.toLowerCase());
            const matchesStatus = filterStatus === 'all' || s.status === filterStatus;
            return matchesSearch && matchesStatus;
        });
    }, [services, searchQuery, filterStatus]);

    const totalPages = Math.max(1, Math.ceil(filteredServices.length / PER_PAGE));
    const paginatedServices = useMemo(() => {
        return filteredServices.slice((page - 1) * PER_PAGE, page * PER_PAGE);
    }, [filteredServices, page]);

    const handleSearch = (v) => { setSearchQuery(v); setPage(1); };

    const handleSaveService = async (e) => {
        e.preventDefault();
        const totalSpareparts = formData.spareparts.reduce((sum, item) => sum + (Number(item.subtotal) || 0), 0);
        const totalCost = (Number(formData.laborCost) || 0) + totalSpareparts;

        const getNextServiceNo = () => {
            if (selectedService?.serviceNo) return selectedService.serviceNo;
            const yearMonth = `${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}`;
            const prefix = `SRV-${yearMonth}-`;
            const currentMonthServices = services.filter(s => s.serviceNo?.startsWith(prefix));
            let nextNum = 1;
            if (currentMonthServices.length > 0) {
                const nums = currentMonthServices.map(s => {
                    const parts = s.serviceNo.split('-');
                    return parseInt(parts[parts.length - 1], 10) || 0;
                }).filter(n => !isNaN(n));
                nextNum = Math.max(0, ...nums) + 1;
            } else if (services.length > 0) {
                nextNum = services.length + 1;
            }
            return `${prefix}${nextNum.toString().padStart(4, '0')}`;
        };

        const newRecord = {
            ...formData,
            serviceNo: getNextServiceNo(),
            customerId: formData.customerId || null,
            technicianId: formData.technicianId || null,
            customerName: customers.find(c => c.id === formData.customerId)?.name || formData.customerName || 'Pelanggan Umum',
            conditionPhysic: formData.condition,
            totalCost,
            status: formData.status || selectedService?.status || 'approval',
            spareparts: formData.spareparts.map(sp => ({
                ...sp,
                productId: sp.productId || null
            }))
        };

        try {
            if (selectedService) {
                await api.put(`/service/${selectedService.id}`, newRecord);
            } else {
                await api.post('/service', newRecord);
            }
            setShowForm(false);
            setSelectedService(null);
            resetForm();
            loadData();
            Swal.fire({
                icon: 'success',
                title: 'Berhasil',
                text: 'Order service berhasil disimpan!',
                timer: 1500,
                showConfirmButton: false
            });
        } catch (error) {
            console.error('Save error:', error);
            Swal.fire({
                icon: 'error',
                title: 'Gagal',
                text: error.response?.data?.message || 'Terjadi kesalahan sistem',
                confirmButtonText: 'OKE'
            });
        }
    };

    const handleDeleteService = async (id) => {
        const result = await Swal.fire({
            title: 'Hapus Tiket?',
            text: 'Data yang dihapus tidak dapat dikembalikan. Stok sparepart akan dikembalikan otomatis.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
            customClass: {
                popup: 'rounded-xl border border-slate-200 dark:border-slate-800',
                confirmButton: 'rounded-lg font-bold text-xs bg-rose-600 hover:bg-rose-700 text-white px-4 py-2',
                cancelButton: 'rounded-lg font-bold text-xs bg-slate-500 hover:bg-slate-600 text-white px-4 py-2'
            },
            buttonsStyling: false
        });

        if (result.isConfirmed) {
            try {
                await api.delete(`/service/${id}`);
                Swal.fire({ icon: 'success', title: 'Dihapus!', text: 'Tiket service berhasil dihapus.', timer: 1500, showConfirmButton: false });
                loadData();
            } catch (error) {
                const errorMsg = error.response?.data?.message || error.response?.data?.error || error.message || 'Gagal menghapus tiket';
                Swal.fire({ icon: 'error', title: 'Gagal', text: errorMsg });
            }
        }
    };

    const resetForm = () => {
        setFormData({
            customerId: '',
            customerName: '',
            phone: '',
            machineInfo: '',
            serialNo: '',
            complaint: '',
            condition: '',
            priority: 'normal',
            technicianId: '',
            laborCost: 0,
            dpAmount: 0,
            spareparts: []
        });
    };

    const addSparepart = () => {
        setFormData({
            ...formData,
            spareparts: [...formData.spareparts, { id: Date.now(), productId: '', name: '', qty: 1, price: 0, subtotal: 0 }]
        });
    };

    const removeSparepart = (id) => {
        setFormData({
            ...formData,
            spareparts: formData.spareparts.filter(p => p.id !== id)
        });
    };

    const updateSparepart = (id, field, value) => {
        const updated = formData.spareparts.map(p => {
            if (p.id === id) {
                const newPart = { ...p, [field]: value };
                if (field === 'qty' || field === 'price') {
                    newPart.subtotal = (Number(newPart.qty) || 0) * (Number(newPart.price) || 0);
                }
                return newPart;
            }
            return p;
        });
        setFormData({ ...formData, spareparts: updated });
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'approval': return 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border border-amber-200 dark:border-amber-800/50';
            case 'pengerjaan': return 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border border-blue-200 dark:border-blue-800/50';
            case 'selesai': return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50';
            case 'diambil': return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700';
            case 'batal': return 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400 border border-rose-200 dark:border-rose-800/50';
            default: return 'bg-slate-100 text-slate-700';
        }
    };

    const inputClass = 'w-full h-9 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none';

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            <PageHeader
                icon={<FiCpu />}
                title="Servis Mesin Fotocopy"
                subtitle="Tiket perbaikan, alokasi sparepart, dan pemeliharaan teknisi"
                actions={
                    <button
                        onClick={() => { setShowForm(true); setSelectedService(null); resetForm(); }}
                        className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-lg text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                    >
                        <FiPlus size={14} /> Tiket Baru
                    </button>
                }
            />

            <StatStrip
                columns={4}
                items={[
                    { label: 'Total Tiket', value: String(stats.total).padStart(2, '0'), sub: 'Semua Tiket', icon: <FiActivity />, tone: 'blue' },
                    { label: 'Menunggu', value: String(stats.pending).padStart(2, '0'), sub: 'Perlu Konfirmasi', icon: <FiClock />, tone: 'amber' },
                    { label: 'Proses', value: String(stats.active).padStart(2, '0'), sub: 'Sedang Diperbaiki', icon: <FiSettings />, tone: 'sky' },
                    { label: 'Selesai', value: String(stats.completed).padStart(2, '0'), sub: 'Siap Diambil', icon: <FiCheckCircle />, tone: 'emerald' },
                ]}
            />

            {/* Main Content: Table & Filters */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
                <div className="p-3.5 border-b border-slate-100 dark:border-slate-800">
                    <DataToolbar
                        search={searchQuery}
                        onSearchChange={handleSearch}
                        searchPlaceholder="Cari tiket, pelanggan, unit, atau SN..."
                        rightSlot={
                            <div className="flex items-center gap-2 overflow-x-auto">
                                <div className="flex items-center gap-1.5">
                                    {['all', 'approval', 'pengerjaan', 'selesai'].map(status => (
                                        <button
                                            key={status}
                                            onClick={() => { setFilterStatus(status); setPage(1); }}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${filterStatus === status
                                                ? 'bg-blue-600 text-white'
                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                                                }`}
                                        >
                                            {status === 'all' ? 'Semua' : status === 'approval' ? 'Menunggu' : status === 'pengerjaan' ? 'Proses' : 'Selesai'}
                                        </button>
                                    ))}
                                </div>
                                <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />
                            </div>
                        }
                    />
                </div>

                {error && <ErrorState message={error} onRetry={loadData} className="m-3.5" />}
                {loading ? (
                    <LoadingState variant="skeleton" rows={4} className="p-3.5" />
                ) : viewMode === 'card' ? (
                    <div className="p-3.5">
                        {filteredServices.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                                {paginatedServices.map((srv) => (
                                    <div
                                        key={srv.id}
                                        className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2.5 hover:border-blue-400/70 dark:hover:border-blue-500/50 transition-colors"
                                    >
                                        <div className="space-y-2">
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <span className="font-bold text-blue-600 dark:text-blue-400 text-xs tabular-nums block">{srv.serviceNo}</span>
                                                    <span className="text-[10px] text-slate-400 tabular-nums">{formatDate(srv.createdAt, 'dd MMM yyyy HH:mm')}</span>
                                                </div>
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold inline-flex items-center gap-1 shrink-0 ${getStatusColor(srv.status)}`}>
                                                    {srv.status === 'approval' ? <FiClock size={10} /> : srv.status === 'pengerjaan' ? <FiSettings size={10} /> : <FiCheckCircle size={10} />}
                                                    {srv.status === 'approval' ? 'Menunggu' : srv.status}
                                                </span>
                                            </div>
                                            <div>
                                                <h4 className="font-bold text-slate-900 dark:text-white text-xs truncate">{srv.customerName}</h4>
                                                <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5 truncate">
                                                    <FiBox className="text-blue-500 shrink-0" size={11} /> {srv.machineInfo} · {srv.serialNo || 'N/A'}
                                                </p>
                                            </div>
                                            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <div className={`size-5 rounded flex items-center justify-center shrink-0 ${srv.technicianId ? 'bg-blue-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-400'}`}>
                                                        <FiUser size={10} />
                                                    </div>
                                                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                                                        {srv.technicianName || technicians.find(t => t.id === srv.technicianId)?.name || 'Belum Ditugaskan'}
                                                    </span>
                                                </div>
                                                <div className="text-right tabular-nums shrink-0">
                                                    <p className="font-bold text-slate-900 dark:text-white">{formatRupiah(srv.totalCost)}</p>
                                                    {srv.dpAmount > 0 && <p className="text-[10px] text-emerald-600 font-semibold">DP: {formatRupiah(srv.dpAmount)}</p>}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-end gap-1">
                                            {[
                                                {
                                                    icon: <FiEdit2 size={13} />, label: 'Edit', color: 'blue', onClick: () => {
                                                        setSelectedService(srv);
                                                        api.get(`/service/${srv.id}`).then(res => {
                                                            const detail = res.data;
                                                            setFormData({
                                                                customerId: detail.customerId || '',
                                                                customerName: detail.customerName || '',
                                                                phone: detail.phone || '',
                                                                machineInfo: detail.machineInfo || '',
                                                                serialNo: detail.serialNo || '',
                                                                complaint: detail.complaint || '',
                                                                condition: detail.conditionPhysic || detail.condition || '',
                                                                priority: detail.priority || 'normal',
                                                                technicianId: detail.technicianId || '',
                                                                laborCost: detail.laborCost || 0,
                                                                dpAmount: detail.dpAmount || 0,
                                                                spareparts: detail.spareparts || [],
                                                                status: detail.status || 'approval'
                                                            });
                                                            setShowForm(true);
                                                        }).catch(() => {
                                                            Swal.fire({ icon: 'error', title: 'Gagal', text: 'Gagal memuat detail tiket', timer: 3000 });
                                                        });
                                                    }
                                                },
                                                { icon: <FiPrinter size={13} />, label: 'Invoice', color: 'emerald', onClick: () => onNavigate('print-service-invoice', { serviceId: srv.id }) },
                                                { icon: <FiShield size={13} />, label: 'Warranty', color: 'blue', onClick: () => onNavigate('print-warranty-sticker', { serviceId: srv.id }) },
                                                { icon: <FiTrash2 size={13} />, label: 'Hapus', color: 'rose', onClick: () => handleDeleteService(srv.id) },
                                            ].map((btn, idx) => (
                                                <button
                                                    key={idx}
                                                    onClick={btn.onClick}
                                                    className={`p-1.5 rounded-md text-slate-400 transition-colors ${btn.color === 'blue' ? 'hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20' : btn.color === 'emerald' ? 'hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20' : 'hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20'}`}
                                                    title={btn.label}
                                                >
                                                    {btn.icon}
                                                </button>
                                            ))}
                                            {srv.status === 'selesai' && (
                                                <button
                                                    onClick={() => setSettleTask(srv)}
                                                    className="p-1.5 rounded-md text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30 hover:bg-emerald-600 hover:text-white transition-colors"
                                                    title="Pelunasan & Ambil"
                                                >
                                                    <FiDollarSign size={13} />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse md:min-w-[820px]">
                        <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800">
                            <tr>
                                <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">ID Tiket</th>
                                <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Pelanggan &amp; Unit</th>
                                <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Status</th>
                                <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Teknisi</th>
                                <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Estimasi</th>
                                <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-center w-32">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {paginatedServices.map((srv) => (
                                <tr key={srv.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                                    <td className="py-2.5 px-3">
                                        <span className="font-bold text-blue-600 dark:text-blue-400 text-xs tabular-nums">{srv.serviceNo}</span>
                                        <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">{formatDate(srv.createdAt, 'dd MMM yyyy HH:mm')}</p>
                                    </td>
                                    <td className="py-2.5 px-3">
                                        <p className="font-bold text-slate-900 dark:text-white text-xs">{srv.customerName}</p>
                                        <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                                            <FiBox className="text-blue-500 shrink-0" size={11} /> {srv.machineInfo} · {srv.serialNo || 'N/A'}
                                        </p>
                                    </td>
                                    <td className="py-2.5 px-3">
                                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 ${getStatusColor(srv.status)}`}>
                                            {srv.status === 'approval' ? <FiClock size={11} /> : srv.status === 'pengerjaan' ? <FiSettings size={11} /> : <FiCheckCircle size={11} />}
                                            {srv.status === 'approval' ? 'Menunggu' : srv.status}
                                        </span>
                                    </td>
                                    <td className="py-2.5 px-3">
                                        <div className="flex items-center gap-2">
                                            <div className={`size-6 rounded-md flex items-center justify-center text-[11px] ${srv.technicianId ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                                                <FiUser size={11} />
                                            </div>
                                            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                                {srv.technicianName || technicians.find(t => t.id === srv.technicianId)?.name || 'Belum Ditugaskan'}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="py-2.5 px-3 text-right tabular-nums">
                                        <div className="font-bold text-slate-900 dark:text-white text-xs">
                                            {formatRupiah(srv.totalCost)}
                                        </div>
                                        {srv.dpAmount > 0 && (
                                            <div className="text-[11px] text-emerald-600 font-semibold">
                                                DP: {formatRupiah(srv.dpAmount)}
                                            </div>
                                        )}
                                    </td>
                                    <td className="py-2.5 px-3">
                                        <div className="flex items-center justify-center gap-1">
                                            {[
                                                {
                                                    icon: <FiEdit2 size={14} />, label: 'Edit', color: 'blue', onClick: () => {
                                                        setSelectedService(srv);
                                                        api.get(`/service/${srv.id}`).then(res => {
                                                            const detail = res.data;
                                                            setFormData({
                                                                customerId: detail.customerId || '',
                                                                customerName: detail.customerName || '',
                                                                phone: detail.phone || '',
                                                                machineInfo: detail.machineInfo || '',
                                                                serialNo: detail.serialNo || '',
                                                                complaint: detail.complaint || '',
                                                                condition: detail.conditionPhysic || detail.condition || '',
                                                                priority: detail.priority || 'normal',
                                                                technicianId: detail.technicianId || '',
                                                                laborCost: detail.laborCost || 0,
                                                                dpAmount: detail.dpAmount || 0,
                                                                spareparts: detail.spareparts || [],
                                                                status: detail.status || 'approval'
                                                            });
                                                            setShowForm(true);
                                                        }).catch(() => {
                                                            Swal.fire({ icon: 'error', title: 'Gagal', text: 'Gagal memuat detail tiket', timer: 3000 });
                                                        });
                                                    }
                                                },
                                                { icon: <FiPrinter size={14} />, label: 'Invoice', color: 'emerald', onClick: () => onNavigate('print-service-invoice', { serviceId: srv.id }) },
                                                { icon: <FiShield size={14} />, label: 'Warranty', color: 'blue', onClick: () => onNavigate('print-warranty-sticker', { serviceId: srv.id }) },
                                                { icon: <FiTrash2 size={14} />, label: 'Hapus', color: 'rose', onClick: () => handleDeleteService(srv.id) },
                                            ].map((btn, idx) => (
                                                <button
                                                    key={idx}
                                                    onClick={btn.onClick}
                                                    className={`p-1.5 rounded-md text-slate-400 transition-colors ${btn.color === 'blue' ? 'hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20' : btn.color === 'emerald' ? 'hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20' : 'hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20'}`}
                                                    title={btn.label}
                                                >
                                                    {btn.icon}
                                                </button>
                                            ))}
                                            {srv.status === 'selesai' && (
                                                <button
                                                    onClick={() => setSettleTask(srv)}
                                                    className="p-1.5 rounded-md text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30 hover:bg-emerald-600 hover:text-white transition-colors"
                                                    title="Pelunasan & Ambil"
                                                >
                                                    <FiDollarSign size={14} />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                )}

                    {filteredServices.length === 0 && (
                        <div className="py-14 flex flex-col items-center justify-center text-center">
                            <FiCpu size={28} className="text-slate-300 dark:text-slate-700 mb-2" />
                            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Database tiket kosong / tidak ditemukan</p>
                            <button
                                onClick={() => { setSearchQuery(''); setFilterStatus('all'); }}
                                className="mt-2 text-xs font-semibold text-blue-600 hover:underline"
                            >
                                Reset Pencarian
                            </button>
                        </div>
                    )}

                {filteredServices.length > 0 && (
                    <div className="px-3.5 py-2.5 border-t border-slate-100 dark:border-slate-800">
                        <CompactPagination
                            page={page}
                            totalPages={totalPages}
                            totalItems={filteredServices.length}
                            perPage={PER_PAGE}
                            onPageChange={setPage}
                            itemLabel="tiket"
                        />
                    </div>
                )}
            </div>

            {/* Service Ticket Modal */}
            <Modal
                isOpen={showForm}
                onClose={() => setShowForm(false)}
                title={selectedService ? `Koreksi Tiket ${selectedService.serviceNo}` : 'Tiket Servis Baru'}
                icon={selectedService ? <FiEdit2 className="text-blue-600" /> : <FiPlus className="text-emerald-600" />}
                size="size-xl"
                footer={
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 w-full">
                        <div className="flex items-center gap-2 text-[11px] text-slate-500">
                            <FiInfo className="text-blue-600 shrink-0" size={14} />
                            <span>Pastikan diagnosis awal disetujui pelanggan sebelum masuk fase pengerjaan.</span>
                        </div>
                        <div className="flex gap-2 w-full sm:w-auto shrink-0">
                            <button
                                type="button"
                                onClick={() => setShowForm(false)}
                                className="flex-1 sm:flex-none px-4 py-2 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50"
                            >
                                Batal
                            </button>
                            <button
                                form="serviceForm"
                                type="submit"
                                className="flex-1 sm:flex-none px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm flex items-center justify-center gap-1.5"
                            >
                                <FiSave size={14} /> Simpan Tiket
                            </button>
                        </div>
                    </div>
                }
            >
                <form id="serviceForm" onSubmit={handleSaveService} className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {/* Left: Client & Unit */}
                    <div className="lg:col-span-5 space-y-4">
                        <div className="p-3.5 bg-blue-50/60 dark:bg-blue-900/15 rounded-xl border border-blue-200/60 dark:border-blue-800/40 space-y-3">
                            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">
                                <FiUser className="text-blue-600" size={14} /> Identitas Pelanggan
                            </div>
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Database Pelanggan *</label>
                                <select
                                    required
                                    className={inputClass}
                                    value={formData.customerId}
                                    onChange={(e) => {
                                        const c = customers.find(x => x.id === e.target.value);
                                        setFormData({ ...formData, customerId: e.target.value, customerName: c?.name || '', phone: c?.phone || '' });
                                    }}
                                >
                                    <option value="">-- Pilih Pelanggan --</option>
                                    {customers.map(c => <option key={c.id} value={c.id}>{c.name} {c.company ? `(${c.company})` : ''}</option>)}
                                </select>
                            </div>
                            <div className="flex items-center gap-2 h-9 px-3 bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                                <FiPhone size={12} className="text-emerald-500" />
                                <span>{formData.phone || 'Auto-fetched dari pelanggan'}</span>
                            </div>
                        </div>

                        <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/70 dark:border-slate-800 space-y-3">
                            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">
                                <FiBox className="text-slate-500" size={14} /> Parameter Unit
                            </div>
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Nama Model / Tipe Mesin *</label>
                                <input
                                    required
                                    type="text"
                                    placeholder="Contoh: Kyocera TASKalfa 2554ci"
                                    className={inputClass}
                                    value={formData.machineInfo}
                                    onChange={(e) => setFormData({ ...formData, machineInfo: e.target.value })}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-2.5">
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Serial Number</label>
                                    <input
                                        type="text"
                                        className={inputClass}
                                        placeholder="X-000-000"
                                        value={formData.serialNo}
                                        onChange={(e) => setFormData({ ...formData, serialNo: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Kondisi Fisik</label>
                                    <input
                                        type="text"
                                        className={inputClass}
                                        placeholder="Lecet halus..."
                                        value={formData.condition}
                                        onChange={(e) => setFormData({ ...formData, condition: e.target.value })}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right: Diagnosis, Spareparts, Biaya */}
                    <div className="lg:col-span-7 space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Diagnosis */}
                            <div className="space-y-3">
                                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">
                                    <FiAlertCircle className="text-rose-500" size={14} /> Diagnosis & Penugasan
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Keluhan Kerusakan *</label>
                                    <textarea
                                        required
                                        rows={2}
                                        placeholder="Deskripsikan masalah mesin..."
                                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none resize-none"
                                        value={formData.complaint}
                                        onChange={(e) => setFormData({ ...formData, complaint: e.target.value })}
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-2.5">
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Teknisi *</label>
                                        <select
                                            required
                                            className={inputClass}
                                            value={formData.technicianId}
                                            onChange={(e) => setFormData({ ...formData, technicianId: e.target.value })}
                                        >
                                            <option value="">-- Pilih --</option>
                                            {technicians.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Prioritas</label>
                                        <select
                                            className={`${inputClass} text-blue-600 dark:text-blue-400 font-semibold`}
                                            value={formData.priority}
                                            onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                                        >
                                            <option value="low">Standard</option>
                                            <option value="normal">Normal</option>
                                            <option value="urgent">Urgent / High</option>
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Status Operasional</label>
                                    <select
                                        className={inputClass}
                                        value={formData.status || 'approval'}
                                        onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                                    >
                                        <option value="approval">Menunggu Persetujuan (Tiket Baru)</option>
                                        <option value="pengerjaan">Sedang Dikerjakan (Proses)</option>
                                        <option value="selesai">Siap Diambil (Selesai)</option>
                                        <option value="diambil">Sudah Diambil (Arsip)</option>
                                    </select>
                                </div>
                            </div>

                            {/* Spareparts */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">
                                        <FiSettings className="text-emerald-600" size={14} /> Suku Cadang
                                    </div>
                                    <button
                                        type="button"
                                        onClick={addSparepart}
                                        className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 rounded-md hover:bg-emerald-600 hover:text-white text-[11px] font-semibold transition-colors flex items-center gap-1"
                                    >
                                        <FiPlus size={12} /> Tambah
                                    </button>
                                </div>
                                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                                    {formData.spareparts.map((part) => (
                                        <div key={part.id} className="p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700 space-y-2 relative">
                                            <button
                                                type="button"
                                                onClick={() => removeSparepart(part.id)}
                                                className="absolute top-2 right-2 p-1 text-slate-400 hover:text-rose-600"
                                            >
                                                <FiTrash2 size={12} />
                                            </button>
                                            <select
                                                className="w-full h-8 px-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-[11px] font-semibold pr-7"
                                                value={part.productId || ''}
                                                onChange={(e) => {
                                                    const p = products.find(prod => prod.id === e.target.value);
                                                    if (p) {
                                                        updateSparepart(part.id, 'productId', p.id);
                                                        updateSparepart(part.id, 'name', p.name);
                                                        updateSparepart(part.id, 'price', p.sellPrice);
                                                    } else {
                                                        updateSparepart(part.id, 'productId', '');
                                                    }
                                                }}
                                            >
                                                <option value="">-- Pilih Sparepart --</option>
                                                {products.filter(p => !p.category_name || p.category_name.toLowerCase().includes('sparepart')).map(p => (
                                                    <option key={p.id} value={p.id}>{p.name} (Stok: {p.stock})</option>
                                                ))}
                                            </select>
                                            <input
                                                type="text"
                                                placeholder="Nama Komponen / Deskripsi"
                                                className="w-full h-8 px-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-[11px] font-medium"
                                                value={part.name}
                                                onChange={(e) => updateSparepart(part.id, 'name', e.target.value)}
                                            />
                                            <div className="grid grid-cols-3 gap-2 items-center">
                                                <input
                                                    type="number"
                                                    className="h-8 px-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-xs font-bold tabular-nums"
                                                    value={part.qty}
                                                    onChange={(e) => updateSparepart(part.id, 'qty', e.target.value)}
                                                    placeholder="Qty"
                                                />
                                                <input
                                                    type="number"
                                                    className="h-8 px-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-xs font-bold tabular-nums"
                                                    value={part.price}
                                                    onChange={(e) => updateSparepart(part.id, 'price', e.target.value)}
                                                    placeholder="Harga"
                                                />
                                                <div className="text-right text-[11px] font-bold text-slate-800 dark:text-white tabular-nums">
                                                    {formatRupiah(part.subtotal || 0)}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                    {formData.spareparts.length === 0 && (
                                        <div className="py-6 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-xl text-[11px] text-slate-400">
                                            Belum ada suku cadang ditambahkan
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Compact Financial Summary Strip */}
                        <div className="p-3.5 bg-slate-900 dark:bg-slate-950 rounded-xl text-white grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Biaya Jasa (Rp)</label>
                                <input
                                    type="number"
                                    className="w-full h-9 px-3 bg-white/10 border border-white/15 rounded-lg text-sm font-bold text-white tabular-nums focus:outline-none focus:border-blue-500"
                                    value={formData.laborCost}
                                    onChange={(e) => setFormData({ ...formData, laborCost: e.target.value })}
                                    placeholder="0"
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Uang Muka / DP (Rp)</label>
                                <input
                                    type="number"
                                    className="w-full h-9 px-3 bg-white/10 border border-white/15 rounded-lg text-sm font-bold text-emerald-400 tabular-nums focus:outline-none focus:border-emerald-500"
                                    value={formData.dpAmount}
                                    onChange={(e) => setFormData({ ...formData, dpAmount: e.target.value })}
                                    placeholder="0"
                                />
                            </div>
                            <div className="text-left sm:text-right">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Estimasi Total Tagihan</p>
                                <p className="text-lg font-extrabold text-blue-400 tabular-nums">
                                    {formatRupiah((Number(formData.laborCost) || 0) + formData.spareparts.reduce((s, i) => s + (Number(i.subtotal) || 0), 0))}
                                </p>
                            </div>
                        </div>
                    </div>
                </form>
            </Modal>

            <PelunasanModal
                isOpen={!!settleTask}
                onClose={() => setSettleTask(null)}
                task={settleTask}
                type="service"
                onSuccess={() => {
                    loadData();
                    Swal.fire({ icon: 'success', title: 'Berhasil', text: 'Pelunasan servis berhasil diproses.', timer: 1500, showConfirmButton: false });
                }}
            />
        </div>
    );
}
