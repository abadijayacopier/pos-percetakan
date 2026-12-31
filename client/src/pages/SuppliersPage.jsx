import { useState, useEffect, useCallback } from 'react';
import {
    FiTruck, FiPlus, FiEdit3, FiTrash2,
    FiCheck, FiX, FiAlertCircle, FiUser, FiPhone, FiMapPin, FiFileText,
    FiStar, FiLayers, FiGlobe
} from 'react-icons/fi';
import api from '../services/api';
import ConfirmationModal from '../components/ConfirmationModal';
import Modal from '../components/Modal';
import PageHeader from '../components/ui/PageHeader';
import StatStrip from '../components/ui/StatStrip';
import DataToolbar from '../components/ui/DataToolbar';
import CompactPagination from '../components/ui/CompactPagination';
import ViewModeToggle from '../components/ui/ViewModeToggle';

function Toast({ msg, type, onClose }) {
    useEffect(() => {
        const timer = setTimeout(onClose, 3000);
        return () => clearTimeout(timer);
    }, [onClose]);

    return (
        <div className={`fixed bottom-5 right-5 z-[9999] px-4 py-2.5 rounded-lg font-semibold shadow-lg flex items-center gap-2.5 text-white text-xs ${type === 'error' ? 'bg-rose-600' : 'bg-emerald-600'}`}>
            {type === 'error' ? <FiAlertCircle size={15} /> : <FiCheck size={15} />}
            <span>{msg}</span>
            <button onClick={onClose} className="p-0.5 rounded hover:bg-white/20">
                <FiX size={13} />
            </button>
        </div>
    );
}

const emptyForm = { name: '', contact_person: '', phone: '', address: '', notes: '' };

function FormSupplierModal({ initial, onClose, onSaved, toast }) {
    const [form, setForm] = useState(initial || emptyForm);
    const [saving, setSaving] = useState(false);

    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.name.trim()) return toast('Nama supplier wajib diisi', 'error');
        setSaving(true);
        try {
            if (initial) {
                await api.put(`/suppliers/${initial.id}`, form);
                toast('Supplier berhasil diperbarui');
            } else {
                await api.post('/suppliers', form);
                toast('Supplier baru berhasil ditambahkan');
            }
            onSaved();
        } catch (err) {
            toast(err.response?.data?.message || 'Gagal menyimpan', 'error');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Modal
            isOpen={true}
            onClose={onClose}
            title={initial ? 'Edit Data Supplier' : 'Tambah Supplier Baru'}
            icon={<FiTruck className="text-blue-600" />}
            footer={
                <>
                    <button
                        type="button"
                        onClick={onClose}
                        className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                        Batal
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={saving}
                        className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
                    >
                        {saving ? 'Menyimpan...' : 'Simpan Supplier'}
                    </button>
                </>
            }
        >
            <form onSubmit={handleSubmit} className="space-y-3.5">
                <div className="space-y-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Nama Perusahaan / Supplier *</label>
                    <div className="relative">
                        <FiTruck size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            className="w-full h-9 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg pl-9 pr-3 text-xs font-semibold outline-none focus:border-blue-500 dark:text-white"
                            placeholder="Contoh: PT. Abadi Jaya Sentosa"
                            value={form.name}
                            onChange={e => set('name', e.target.value)}
                            autoFocus
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Kontak Person (Sales)</label>
                        <div className="relative">
                            <FiUser size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                className="w-full h-9 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg pl-9 pr-3 text-xs font-semibold outline-none focus:border-blue-500 dark:text-white"
                                placeholder="Nama Sales..."
                                value={form.contact_person}
                                onChange={e => set('contact_person', e.target.value)}
                            />
                        </div>
                    </div>
                    <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Nomor Telepon / WA</label>
                        <div className="relative">
                            <FiPhone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                className="w-full h-9 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg pl-9 pr-3 text-xs font-semibold outline-none focus:border-blue-500 dark:text-white"
                                placeholder="0812..."
                                value={form.phone}
                                onChange={e => set('phone', e.target.value)}
                            />
                        </div>
                    </div>
                </div>

                <div className="space-y-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Alamat Lengkap</label>
                    <div className="relative">
                        <FiMapPin size={14} className="absolute left-3 top-2.5 text-slate-400" />
                        <textarea
                            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg py-2 pl-9 pr-3 text-xs font-medium outline-none focus:border-blue-500 dark:text-white resize-none h-16"
                            placeholder="Alamat gudang / kantor..."
                            value={form.address}
                            onChange={e => set('address', e.target.value)}
                        />
                    </div>
                </div>

                <div className="space-y-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Catatan (Opsional)</label>
                    <div className="relative">
                        <FiFileText size={14} className="absolute left-3 top-2.5 text-slate-400" />
                        <textarea
                            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg py-2 pl-9 pr-3 text-xs font-medium outline-none focus:border-blue-500 dark:text-white resize-none h-14"
                            placeholder="Informasi bank, jadwal kirim, dll..."
                            value={form.notes}
                            onChange={e => set('notes', e.target.value)}
                        />
                    </div>
                </div>
            </form>
        </Modal>
    );
}

export default function SuppliersPage() {
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editItem, setEditItem] = useState(null);
    const [deleteItem, setDeleteItem] = useState(null);
    const [toastMsg, setToastMsg] = useState(null);

    const [page, setPage] = useState(1);
    const PER_PAGE = 15;

    const toast = useCallback((msg, type = 'success') => setToastMsg({ msg, type }), []);

    const fetchSuppliers = useCallback(async () => {
        setLoading(true);
        try {
            const { data } = await api.get('/suppliers');
            setSuppliers(data.data || []);
        } catch {
            setSuppliers([]);
            toast('Gagal memuat data supplier', 'error');
        } finally {
            setLoading(false);
        }
    }, [toast]);

    useEffect(() => { fetchSuppliers(); }, [fetchSuppliers]);

    const handleDelete = async () => {
        try {
            await api.delete(`/suppliers/${deleteItem.id}`);
            toast('Supplier berhasil dihapus');
            fetchSuppliers();
        } catch (error) {
            toast(error.response?.data?.message || 'Gagal menghapus', 'error');
        } finally {
            setDeleteItem(null);
        }
    };

    const filtered = suppliers.filter(s => {
        const q = search.toLowerCase();
        return !q || s.name.toLowerCase().includes(q) || (s.contact_person || '').toLowerCase().includes(q) || (s.phone || '').includes(q);
    });

    const totalPages = Math.ceil(filtered.length / PER_PAGE);
    const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
    const [viewMode, setViewMode] = useState('card');

    const handleSearch = (v) => { setSearch(v); setPage(1); };

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            {toastMsg && <Toast {...toastMsg} onClose={() => setToastMsg(null)} />}

            {isModalOpen && (
                <FormSupplierModal
                    initial={editItem}
                    onClose={() => { setIsModalOpen(false); setEditItem(null); }}
                    onSaved={() => { setIsModalOpen(false); setEditItem(null); fetchSuppliers(); }}
                    toast={toast}
                />
            )}

            <ConfirmationModal
                isOpen={!!deleteItem}
                onClose={() => setDeleteItem(null)}
                onConfirm={handleDelete}
                title="Hapus Supplier"
                message={`Anda yakin ingin menghapus data supplier "${deleteItem?.name}"? Tindakan ini mungkin ditolak sistem jika ada data transaksi yang masih menggunakan supplier ini.`}
                confirmText="Ya, Hapus Data"
                cancelText="Batal"
                type="danger"
            />

            <PageHeader
                icon={<FiTruck />}
                title="Data Supplier"
                subtitle="Manajemen mitra pengadaan barang dan bahan baku"
                actions={
                    <button
                        type="button"
                        onClick={() => { setEditItem(null); setIsModalOpen(true); }}
                        className="h-9 px-3.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
                    >
                        <FiPlus size={15} /> Tambah Supplier
                    </button>
                }
            />

            <StatStrip
                columns={3}
                items={[
                    { label: 'Total Supplier', value: suppliers.length, icon: <FiLayers />, tone: 'blue', sub: 'Terdaftar' },
                    { label: 'Kontak Aktif', value: suppliers.filter(s => s.phone).length, icon: <FiStar />, tone: 'emerald', sub: 'Ada No. HP/WA' },
                    { label: 'Alamat Terdata', value: suppliers.filter(s => s.address).length, icon: <FiGlobe />, tone: 'teal', sub: 'Lokasi Valid' },
                ]}
            />

            <div className="bg-white dark:bg-[#111c2e] rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
                <DataToolbar
                    search={search}
                    onSearchChange={handleSearch}
                    searchPlaceholder="Cari nama supplier, sales, atau no. telepon..."
                    rightSlot={<ViewModeToggle viewMode={viewMode} onChange={setViewMode} />}
                />

                <div className="overflow-x-auto">
                    {loading ? (
                        <div className="py-16 text-center text-slate-400">
                            <div className="size-7 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                            <p className="text-xs font-semibold uppercase">Memuat data supplier...</p>
                        </div>
                    ) : paginated.length === 0 ? (
                        <div className="py-16 text-center text-slate-400">
                            <FiTruck size={36} className="mx-auto mb-2 opacity-30" />
                            <p className="text-xs font-semibold uppercase">{search ? 'Supplier tidak ditemukan' : 'Belum ada data supplier'}</p>
                        </div>
                    ) : viewMode === 'card' ? (
                        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                            {paginated.map(s => (
                                <div
                                    key={s.id}
                                    className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2.5 hover:border-blue-400/70 dark:hover:border-blue-500/50 transition-colors"
                                >
                                    <div className="space-y-2.5">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <div className="size-9 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-sm uppercase shrink-0">
                                                    {s.name.substring(0, 1)}
                                                </div>
                                                <div className="min-w-0">
                                                    <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase truncate">{s.name}</h4>
                                                    <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                                                        <FiUser size={11} className="shrink-0" /> {s.contact_person || 'Tanpa PIC'}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-200/70 dark:border-slate-800 pt-2">
                                            <div className="flex items-center gap-1.5">
                                                <FiPhone size={12} className="text-blue-500 shrink-0" />
                                                <span className="tabular-nums font-medium truncate">{s.phone || '-'}</span>
                                            </div>
                                            <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                                                <FiMapPin size={12} className="shrink-0" />
                                                <span className="truncate">{s.address || 'Alamat belum diatur'}</span>
                                            </div>
                                            {s.notes && (
                                                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                                                    <FiFileText size={12} className="shrink-0" />
                                                    <span className="truncate">{s.notes}</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-end gap-1">
                                        <button
                                            type="button"
                                            onClick={() => { setEditItem(s); setIsModalOpen(true); }}
                                            className="h-7 px-2.5 rounded-md flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors"
                                        >
                                            <FiEdit3 size={13} /> Edit
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDeleteItem(s)}
                                            className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                                            title="Hapus Supplier"
                                        >
                                            <FiTrash2 size={14} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                    <th className="py-2.5 px-3">Supplier</th>
                                    <th className="py-2.5 px-3">Sales / PIC</th>
                                    <th className="py-2.5 px-3">Telepon / WA</th>
                                    <th className="py-2.5 px-3">Alamat</th>
                                    <th className="py-2.5 px-3">Catatan</th>
                                    <th className="py-2.5 px-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                                {paginated.map(s => (
                                    <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="py-2 px-3">
                                            <div className="flex items-center gap-2.5">
                                                <div className="size-8 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs uppercase shrink-0">
                                                    {s.name.substring(0, 1)}
                                                </div>
                                                <span className="font-bold text-slate-900 dark:text-white uppercase">{s.name}</span>
                                            </div>
                                        </td>
                                        <td className="py-2 px-3 font-medium text-slate-700 dark:text-slate-300">
                                            {s.contact_person || '-'}
                                        </td>
                                        <td className="py-2 px-3 tabular-nums font-medium text-slate-600 dark:text-slate-300">
                                            {s.phone || '-'}
                                        </td>
                                        <td className="py-2 px-3 text-slate-500 dark:text-slate-400 max-w-[260px] truncate">
                                            {s.address || '-'}
                                        </td>
                                        <td className="py-2 px-3 text-slate-500 dark:text-slate-400 max-w-[200px] truncate">
                                            {s.notes || '-'}
                                        </td>
                                        <td className="py-2 px-3 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => { setEditItem(s); setIsModalOpen(true); }}
                                                    className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors"
                                                    title="Edit Supplier"
                                                >
                                                    <FiEdit3 size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setDeleteItem(s)}
                                                    className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                                                    title="Hapus Supplier"
                                                >
                                                    <FiTrash2 size={14} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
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
                    itemLabel="supplier"
                />
            </div>
        </div>
    );
}
