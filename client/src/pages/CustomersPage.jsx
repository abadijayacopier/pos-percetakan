import { useState, useMemo, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { customerSchema } from '../validations/customerSchema';
import api from '../services/api';
import { formatRupiah } from '../utils';
import Modal from '../components/Modal';
import PageHeader from '../components/ui/PageHeader';
import StatStrip from '../components/ui/StatStrip';
import DataToolbar from '../components/ui/DataToolbar';
import CompactPagination from '../components/ui/CompactPagination';
import ViewModeToggle from '../components/ui/ViewModeToggle';
import LoadingState from '../components/ui/LoadingState';
import ErrorState from '../components/ui/ErrorState';
import { FiUsers, FiPlus, FiEdit, FiTrash2, FiStar, FiBriefcase, FiUser, FiCpu, FiPhone, FiMapPin, FiSave } from 'react-icons/fi';
import Swal from 'sweetalert2';

const TYPE_MAP = {
    walkin: {
        label: 'Walk-in',
        icon: <FiUser size={12} />,
        badge: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
        avatar: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    },
    vip: {
        label: 'VIP',
        icon: <FiStar size={12} />,
        badge: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20',
        avatar: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
    },
    corporate: {
        label: 'Corporate',
        icon: <FiBriefcase size={12} />,
        badge: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20',
        avatar: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400',
    },
    service: {
        label: 'Service',
        icon: <FiCpu size={12} />,
        badge: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20',
        avatar: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
    },
};

const emptyForm = { name: '', phone: '', address: '', type: 'walkin', company: '' };

export default function CustomersPage() {
    const { user } = useAuth();
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [filterType, setFilterType] = useState('all');
    const [showModal, setShowModal] = useState(false);
    const [editItem, setEditItem] = useState(null);
    const [page, setPage] = useState(1);
    const [viewMode, setViewMode] = useState('card');
    const PER_PAGE = 15;

    const { register, handleSubmit, reset, formState: { errors, isValid } } = useForm({
        resolver: zodResolver(customerSchema),
        defaultValues: emptyForm,
        mode: 'onChange'
    });

    const reload = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await api.get('/customers');
            setCustomers(res.data || []);
        } catch (e) {
            console.error('Failed to load customers', e);
            setError('Gagal memuat data pelanggan.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let mounted = true;
        api.get('/customers')
            .then(res => { if (mounted) setCustomers(res.data || []); })
            .catch(e => {
                console.error('Failed to load customers', e);
                if (mounted) setError('Gagal memuat data pelanggan.');
            })
            .finally(() => { if (mounted) setLoading(false); });
        return () => { mounted = false; };
    }, []);

    const filtered = useMemo(() => {
        const q = search.toLowerCase();
        return customers.filter(c => {
            const matchSearch = !q || c.name.toLowerCase().includes(q) || (c.phone || '').includes(q) || (c.company || '').toLowerCase().includes(q);
            const matchType = filterType === 'all' || c.type === filterType;
            return matchSearch && matchType;
        });
    }, [customers, search, filterType]);

    const totalPages = Math.ceil(filtered.length / PER_PAGE);
    const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

    const handleSearch = (v) => { setSearch(v); setPage(1); };
    const handleFilter = (v) => { setFilterType(v); setPage(1); };

    const typeCount = (t) => customers.filter(c => c.type === t).length;

    const openAdd = () => { setEditItem(null); reset(emptyForm); setShowModal(true); };
    const openEdit = (c) => {
        setEditItem(c);
        reset({ name: c.name, phone: c.phone || '', address: c.address || '', type: c.type || 'walkin', company: c.company || '' });
        setShowModal(true);
    };

    const handleCancel = () => {
        Swal.fire({
            title: 'Batalkan Pengisian?',
            text: 'Data yang sudah Anda ketik akan hilang.',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Ya, Batalkan',
            cancelButtonText: 'Lanjut Isi',
            customClass: {
                confirmButton: 'bg-rose-600 hover:bg-rose-700 text-white font-bold py-3 px-6 rounded-xl ml-3',
                cancelButton: 'bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-3 px-6 rounded-xl',
                popup: 'dark:bg-slate-800 dark:text-white rounded-3xl',
                title: 'text-slate-800 dark:text-white font-black',
                htmlContainer: 'text-slate-600 dark:text-slate-300'
            },
            buttonsStyling: false,
            background: document.documentElement.classList.contains('dark') ? '#1e293b' : '#fff',
            color: document.documentElement.classList.contains('dark') ? '#e2e8f0' : '#1e293b'
        }).then((result) => {
            if (result.isConfirmed) setShowModal(false);
        });
    };

    const onSubmitForm = async (data) => {
        try {
            if (editItem) {
                await api.put(`/customers/${editItem.id}`, data);
            } else {
                await api.post('/customers', { ...data, totalTrx: 0, totalSpend: 0 });
            }
            setShowModal(false);
            Swal.fire({
                icon: 'success',
                title: 'Berhasil!',
                text: `Data pelanggan telah ${editItem ? 'diperbarui' : 'ditambahkan'}.`,
                timer: 1500,
                showConfirmButton: false
            });
            reload();
        } catch (e) {
            Swal.fire({ icon: 'error', title: 'Gagal Menyimpan', text: e.response?.data?.message || e.message, confirmButtonColor: '#ef4444' });
        }
    };

    const handleDelete = async (c) => {
        const result = await Swal.fire({
            title: 'Hapus Pelanggan?',
            html: `Anda yakin ingin menghapus <b>${c.name}</b>?<br/>Seluruh riwayat transaksi pelanggan ini juga akan terhapus secara permanen.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Ya, Hapus!',
            cancelButtonText: 'Batal',
            customClass: {
                confirmButton: 'bg-rose-600 hover:bg-rose-700 text-white font-bold py-3 px-6 rounded-xl ml-3',
                cancelButton: 'bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-3 px-6 rounded-xl',
                popup: 'dark:bg-slate-800 dark:text-white rounded-3xl',
                title: 'text-slate-800 dark:text-white font-black',
                htmlContainer: 'text-slate-600 dark:text-slate-300'
            },
            buttonsStyling: false,
            background: document.documentElement.classList.contains('dark') ? '#1e293b' : '#fff',
            color: document.documentElement.classList.contains('dark') ? '#e2e8f0' : '#1e293b'
        });

        if (result.isConfirmed) {
            try {
                await api.delete(`/customers/${c.id}`);
                Swal.fire({ icon: 'success', title: 'Terhapus!', text: 'Pelanggan berhasil dihapus.', timer: 1500, showConfirmButton: false });
                reload();
            } catch {
                Swal.fire({ icon: 'error', title: 'Gagal', text: 'Gagal menghapus pelanggan.' });
            }
        }
    };

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            <PageHeader
                icon={<FiUsers />}
                title="Data Pelanggan"
                subtitle="Kelola data pelanggan, member VIP, korporasi & riwayat transaksi"
                actions={
                    <button
                        type="button"
                        onClick={openAdd}
                        className="h-9 px-3.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
                    >
                        <FiPlus size={15} /> Tambah Pelanggan
                    </button>
                }
            />

            <StatStrip
                columns={4}
                items={[
                    { label: 'Total Pelanggan', value: customers.length, icon: <FiUsers />, tone: 'blue', sub: 'Database' },
                    { label: 'VIP Pelanggan', value: typeCount('vip'), icon: <FiStar />, tone: 'amber', sub: 'Member VIP' },
                    { label: 'Kemitraan Corp', value: typeCount('corporate'), icon: <FiBriefcase />, tone: 'teal', sub: 'Corporate' },
                    { label: 'Pelanggan Servis', value: typeCount('service'), icon: <FiCpu />, tone: 'emerald', sub: 'Service' },
                ]}
            />

            <div className="bg-white dark:bg-[#111c2e] rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col">
                <DataToolbar
                    search={search}
                    onSearchChange={handleSearch}
                    searchPlaceholder="Cari nama / telepon / perusahaan..."
                    leftSlot={
                        <div className="flex items-center gap-1 bg-white dark:bg-[#0b1320] p-1 rounded-lg border border-slate-200 dark:border-slate-700 overflow-x-auto no-scrollbar">
                            <button
                                type="button"
                                onClick={() => handleFilter('all')}
                                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${filterType === 'all'
                                    ? 'bg-blue-600 text-white'
                                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                                    }`}
                            >
                                Semua
                            </button>
                            {Object.entries(TYPE_MAP).map(([key, t]) => (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => handleFilter(key)}
                                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${filterType === key
                                        ? 'bg-blue-600 text-white'
                                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                                        }`}
                                >
                                    {t.icon} {t.label}
                                </button>
                            ))}
                        </div>
                    }
                    rightSlot={
                        <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />
                    }
                />

                <div className="overflow-x-auto">
                    {error && <ErrorState message={error} onRetry={reload} className="m-3.5" />}
                    {loading ? (
                        <LoadingState variant="skeleton" rows={4} className="p-3.5" />
                    ) : paginated.length === 0 ? (
                        <div className="py-16 text-center text-slate-400">
                            <FiUsers size={36} className="mx-auto mb-2 opacity-30" />
                            <p className="text-xs font-semibold uppercase tracking-wider">{search ? 'Pelanggan tidak ditemukan' : 'Database masih kosong'}</p>
                        </div>
                    ) : viewMode === 'card' ? (
                        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                            {paginated.map(c => {
                                const t = TYPE_MAP[c.type] || TYPE_MAP.walkin;
                                return (
                                    <div
                                        key={c.id}
                                        className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl p-3.5 border border-slate-200/80 dark:border-slate-800 hover:border-blue-500/50 transition-colors flex flex-col justify-between gap-3"
                                    >
                                        <div>
                                            <div className="flex items-start justify-between gap-2 mb-2.5">
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <div className={`size-9 rounded-lg flex items-center justify-center font-bold text-sm uppercase shrink-0 ${t.avatar}`}>
                                                        {c.name.substring(0, 1)}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase truncate">
                                                            {c.name}
                                                        </h4>
                                                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">
                                                            {c.company || 'Personal / Umum'}
                                                        </span>
                                                    </div>
                                                </div>

                                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border shrink-0 ${t.badge}`}>
                                                    {t.icon} {t.label}
                                                </span>
                                            </div>

                                            <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-200/70 dark:border-slate-800 pt-2">
                                                <div className="flex items-center gap-1.5">
                                                    <FiPhone className="text-blue-500 shrink-0" size={12} />
                                                    <span className="tabular-nums font-medium truncate">{c.phone || '-'}</span>
                                                </div>
                                                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                                                    <FiMapPin className="shrink-0" size={12} />
                                                    <span className="truncate">{c.address || 'Alamat belum diatur'}</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                                            <div>
                                                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                                    {formatRupiah(c.totalSpend || 0)}
                                                </span>
                                                <span className="text-[10px] text-slate-400 ml-1.5">({c.totalTrx || 0} Trx)</span>
                                            </div>
                                            <div className="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors"
                                                    onClick={() => openEdit(c)}
                                                    title="Edit Pelanggan"
                                                >
                                                    <FiEdit size={14} />
                                                </button>
                                                {(user?.role === 'admin' || user?.role === 'pemilik') && (
                                                    <button
                                                        type="button"
                                                        className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                                                        onClick={() => handleDelete(c)}
                                                        title="Hapus Data"
                                                    >
                                                        <FiTrash2 size={14} />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                    <th className="py-2.5 px-3">Pelanggan</th>
                                    <th className="py-2.5 px-3">Telepon</th>
                                    <th className="py-2.5 px-3">Kategori</th>
                                    <th className="py-2.5 px-3">Afiliasi</th>
                                    <th className="py-2.5 px-3 text-center">Transaksi</th>
                                    <th className="py-2.5 px-3 text-right">Total Belanja</th>
                                    <th className="py-2.5 px-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                                {paginated.map(c => {
                                    const t = TYPE_MAP[c.type] || TYPE_MAP.walkin;
                                    return (
                                        <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                            <td className="py-2 px-3">
                                                <div className="flex items-center gap-2.5">
                                                    <div className={`size-8 rounded-lg flex items-center justify-center font-bold text-xs uppercase shrink-0 ${t.avatar}`}>
                                                        {c.name.substring(0, 1)}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="font-bold text-slate-900 dark:text-white uppercase truncate max-w-[220px]">{c.name}</p>
                                                        <p className="text-[11px] text-slate-400 truncate max-w-[220px]">{c.address || 'Alamat belum diatur'}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-2 px-3 tabular-nums font-medium text-slate-600 dark:text-slate-300">
                                                {c.phone || '-'}
                                            </td>
                                            <td className="py-2 px-3">
                                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border ${t.badge}`}>
                                                    {t.icon} {t.label}
                                                </span>
                                            </td>
                                            <td className="py-2 px-3 text-slate-500 dark:text-slate-400">
                                                {c.company || 'Personal'}
                                            </td>
                                            <td className="py-2 px-3 text-center tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                                                {c.totalTrx || 0}
                                            </td>
                                            <td className="py-2 px-3 text-right tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                                                {formatRupiah(c.totalSpend || 0)}
                                            </td>
                                            <td className="py-2 px-3 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors"
                                                        onClick={() => openEdit(c)}
                                                        title="Edit Profil"
                                                    >
                                                        <FiEdit size={14} />
                                                    </button>
                                                    {(user?.role === 'admin' || user?.role === 'pemilik') && (
                                                        <button
                                                            type="button"
                                                            className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                                                            onClick={() => handleDelete(c)}
                                                            title="Hapus Data"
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
                    )}
                </div>

                <CompactPagination
                    page={page}
                    totalPages={totalPages}
                    totalItems={filtered.length}
                    perPage={PER_PAGE}
                    onPageChange={setPage}
                    itemLabel="pelanggan"
                />
            </div>

            <Modal
                isOpen={showModal}
                onClose={handleCancel}
                title={editItem ? 'Edit Profil Pelanggan' : 'Tambah Pelanggan Baru'}
                icon={editItem ? <FiEdit className="text-blue-600" /> : <FiPlus className="text-blue-600" />}
            >
                <form onSubmit={handleSubmit(onSubmitForm)} className="space-y-3.5">
                    <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Nama Lengkap *</label>
                        <div className="relative">
                            <FiUser size={14} className={`absolute left-3 top-1/2 -translate-y-1/2 ${errors.name ? 'text-rose-500' : 'text-slate-400'}`} />
                            <input
                                className={`w-full h-9 pl-9 pr-3 bg-slate-50 dark:bg-slate-900 border ${errors.name ? 'border-rose-500' : 'border-slate-200 dark:border-slate-700'} rounded-lg text-xs font-semibold outline-none focus:border-blue-500 dark:text-white`}
                                placeholder="Masukkan nama pelanggan..."
                                {...register('name')}
                            />
                        </div>
                        {errors.name && <p className="text-rose-500 text-[11px] font-semibold">{errors.name.message}</p>}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">No. WhatsApp / HP</label>
                            <div className="relative">
                                <FiPhone size={14} className={`absolute left-3 top-1/2 -translate-y-1/2 ${errors.phone ? 'text-rose-500' : 'text-slate-400'}`} />
                                <input
                                    className={`w-full h-9 pl-9 pr-3 bg-slate-50 dark:bg-slate-900 border ${errors.phone ? 'border-rose-500' : 'border-slate-200 dark:border-slate-700'} rounded-lg text-xs font-semibold outline-none focus:border-blue-500 dark:text-white`}
                                    placeholder="08..."
                                    {...register('phone')}
                                />
                            </div>
                            {errors.phone && <p className="text-rose-500 text-[11px] font-semibold">{errors.phone.message}</p>}
                        </div>
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tipe Pelanggan</label>
                            <select
                                className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold outline-none focus:border-blue-500 dark:text-white cursor-pointer"
                                {...register('type')}
                            >
                                {Object.entries(TYPE_MAP).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                            </select>
                            {errors.type && <p className="text-rose-500 text-[11px] font-semibold">{errors.type.message}</p>}
                        </div>
                    </div>

                    <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Alamat Domisili</label>
                        <div className="relative">
                            <FiMapPin size={14} className={`absolute left-3 top-1/2 -translate-y-1/2 ${errors.address ? 'text-rose-500' : 'text-slate-400'}`} />
                            <input
                                className={`w-full h-9 pl-9 pr-3 bg-slate-50 dark:bg-slate-900 border ${errors.address ? 'border-rose-500' : 'border-slate-200 dark:border-slate-700'} rounded-lg text-xs font-semibold outline-none focus:border-blue-500 dark:text-white`}
                                placeholder="Jl. Raya Utama..."
                                {...register('address')}
                            />
                        </div>
                        {errors.address && <p className="text-rose-500 text-[11px] font-semibold">{errors.address.message}</p>}
                    </div>

                    <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Perusahaan / Instansi (Opsional)</label>
                        <div className="relative">
                            <FiBriefcase size={14} className={`absolute left-3 top-1/2 -translate-y-1/2 ${errors.company ? 'text-rose-500' : 'text-slate-400'}`} />
                            <input
                                className={`w-full h-9 pl-9 pr-3 bg-slate-50 dark:bg-slate-900 border ${errors.company ? 'border-rose-500' : 'border-slate-200 dark:border-slate-700'} rounded-lg text-xs font-semibold outline-none focus:border-blue-500 dark:text-white`}
                                placeholder="Instansi pemerintah/swasta..."
                                {...register('company')}
                            />
                        </div>
                        {errors.company && <p className="text-rose-500 text-[11px] font-semibold">{errors.company.message}</p>}
                    </div>

                    <div className="pt-3 flex gap-2 border-t border-slate-200 dark:border-slate-800">
                        <button type="button" className="flex-1 h-9 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-lg text-xs" onClick={handleCancel}>
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={!isValid}
                            className="flex-[2] h-9 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-lg text-xs flex items-center justify-center gap-1.5"
                        >
                            <FiSave size={14} /> Simpan Data
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
