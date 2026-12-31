import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import {
    FiCheck, FiX, FiSave, FiPlus, FiBox,
    FiAlertCircle, FiEdit3,
    FiSettings, FiGrid, FiList, FiDownload, FiActivity,
    FiUpload, FiSliders, FiTrash2
} from 'react-icons/fi';
import Swal from 'sweetalert2';
import Modal from '../components/Modal';
import PageHeader from '../components/ui/PageHeader';
import StatStrip from '../components/ui/StatStrip';
import DataToolbar from '../components/ui/DataToolbar';
import CompactPagination from '../components/ui/CompactPagination';
import ViewModeToggle from '../components/ui/ViewModeToggle';
import { formatRupiah as fmt } from '../utils';

function Toast({ msg, type, onClose }) {
    useEffect(() => {
        const timer = setTimeout(() => {
            onClose();
        }, 3000);
        return () => clearTimeout(timer);
    }, [onClose]);

    return (
        <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className={`fixed bottom-6 right-6 z-[9999] px-5 py-3 rounded-xl font-semibold shadow-2xl flex items-center gap-3 text-white ${type === 'error' ? 'bg-rose-500' : type === 'warn' ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
        >
            {type === 'error' ? <FiAlertCircle /> : type === 'warn' ? <FiAlertCircle /> : <FiCheck />}
            <span className="text-sm flex-1">{msg}</span>
            <button onClick={onClose} className="p-1 hover:bg-white/20 rounded-lg transition-colors">
                <FiX size={14} />
            </button>
        </motion.div>
    );
}

/* ── Modal Form Bahan ────────────────────────────────────────────────── */
const emptyForm = { nama_bahan: '', kategori: 'digital', satuan: 'm2', harga_modal: '', harga_jual: '', stok_saat_ini: '', stok_minimum: '' };

function FormBahanModal({ initial, onClose, onSaved }) {
    const [form, setForm] = useState(initial ? {
        nama_bahan: initial.nama_bahan, kategori: initial.kategori,
        satuan: initial.satuan, harga_modal: initial.harga_modal,
        harga_jual: initial.harga_jual, stok_saat_ini: initial.stok_saat_ini,
        stok_minimum: initial.stok_minimum, is_active: initial.is_active,
    } : emptyForm);
    const [saving, setSaving] = useState(false);

    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const handleCancel = () => {
        const isDirty = form.nama_bahan.trim() !== '' || String(form.harga_modal) !== '' || String(form.harga_jual) !== '';
        if (isDirty) {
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
                if (result.isConfirmed) onClose();
            });
        } else {
            onClose();
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.nama_bahan.trim()) {
            Swal.fire({ icon: 'warning', title: 'Perhatian', text: 'Nama bahan wajib diisi', confirmButtonColor: '#3b82f6' });
            return;
        }
        setSaving(true);
        try {
            if (initial) {
                await api.put(`/materials/${initial.id}`, form);
                Swal.fire({ icon: 'success', title: 'Berhasil!', text: 'Bahan cetak berhasil diperbarui.', timer: 1500, showConfirmButton: false });
            } else {
                await api.post('/materials', form);
                Swal.fire({ icon: 'success', title: 'Berhasil!', text: 'Bahan baru berhasil ditambahkan.', timer: 1500, showConfirmButton: false });
            }
            onSaved();
        } catch (err) {
            Swal.fire({ icon: 'error', title: 'Gagal', text: err.response?.data?.message || 'Gagal menyimpan', confirmButtonColor: '#ef4444' });
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
            <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={handleCancel}
            />
            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl overflow-hidden border border-white/20 dark:border-slate-800"
            >
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-primary/5 to-transparent">
                    <div>
                        <h3 className="text-xl font-bold dark:text-white flex items-center gap-2">
                            <FiBox className="text-primary" />
                            {initial ? 'Edit Bahan Cetak' : 'Tambah Bahan Baru'}
                        </h3>
                        <p className="text-sm text-slate-500 mt-1">Lengkapi informasi detail stok dan harga bahan.</p>
                    </div>
                    <button className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors dark:text-slate-400" onClick={handleCancel}>
                        <FiX size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[75vh] overflow-y-auto custom-scrollbar">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="md:col-span-2">
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Nama Bahan *</label>
                            <input className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-2xl p-4 focus:ring-2 focus:ring-primary/50 dark:text-white transition-all outline-none"
                                placeholder="Contoh: Art Paper 260gr"
                                value={form.nama_bahan} onChange={e => set('nama_bahan', e.target.value)} />
                        </div>

                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Kategori</label>
                            <select className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-2xl p-4 focus:ring-2 focus:ring-primary/50 dark:text-white transition-all outline-none appearance-none"
                                value={form.kategori} onChange={e => set('kategori', e.target.value)}>
                                <option value="digital">Digital Printing</option>
                                <option value="offset">Offset / Cetak Offset</option>
                                <option value="atk">ATK</option>
                                <option value="lainnya">Lainnya</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Satuan</label>
                            <select className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-2xl p-4 focus:ring-2 focus:ring-primary/50 dark:text-white transition-all outline-none appearance-none"
                                value={form.satuan} onChange={e => set('satuan', e.target.value)}>
                                <option value="m2">m² (meter persegi)</option>
                                <option value="lembar">Lembar</option>
                                <option value="rim">Rim</option>
                                <option value="pcs">Pcs</option>
                                <option value="roll">Roll</option>
                            </select>
                        </div>

                        <div className="p-4 bg-emerald-50/50 dark:bg-emerald-500/5 rounded-2xl border border-emerald-100/50 dark:border-emerald-500/10 grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-[10px] font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400 mb-2">Harga Modal (Rp)</label>
                                <input className="w-full bg-white dark:bg-slate-900 border-none rounded-xl p-3 focus:ring-2 focus:ring-emerald-500/50 dark:text-white outline-none" type="number" min="0"
                                    value={form.harga_modal} onChange={e => set('harga_modal', e.target.value)} />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400 mb-2">Harga Jual (Rp)</label>
                                <input className="w-full bg-white dark:bg-slate-900 border-none rounded-xl p-3 focus:ring-2 focus:ring-emerald-500/50 dark:text-white outline-none font-bold" type="number" min="0"
                                    value={form.harga_jual} onChange={e => set('harga_jual', e.target.value)} />
                            </div>
                        </div>

                        <div className="p-4 bg-blue-50/50 dark:bg-blue-500/5 rounded-2xl border border-blue-100/50 dark:border-blue-500/10 grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-[10px] font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400 mb-2">Stok Saat Ini</label>
                                <input className="w-full bg-white dark:bg-slate-900 border-none rounded-xl p-3 focus:ring-2 focus:ring-blue-500/50 dark:text-white outline-none" type="number" min="0" step="0.01"
                                    value={form.stok_saat_ini} onChange={e => set('stok_saat_ini', e.target.value)} />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400 mb-2">Stok Minimum</label>
                                <input className="w-full bg-white dark:bg-slate-900 border-none rounded-xl p-3 focus:ring-2 focus:ring-blue-500/50 dark:text-white outline-none" type="number" min="0" step="0.01"
                                    value={form.stok_minimum} onChange={e => set('stok_minimum', e.target.value)} />
                            </div>
                        </div>

                        {initial && (
                            <div className="md:col-span-2">
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Status Bahan</label>
                                <div className="flex gap-4">
                                    {[
                                        { val: true, label: 'Aktif', icon: <FiCheck />, activeCls: 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-500 text-emerald-600 dark:text-emerald-400' },
                                        { val: false, label: 'Nonaktif', icon: <FiX />, activeCls: 'bg-rose-50 dark:bg-rose-500/10 border-rose-500 text-rose-600 dark:text-rose-400' }
                                    ].map(opt => (
                                        <button
                                            key={opt.label}
                                            type="button"
                                            onClick={() => set('is_active', opt.val)}
                                            className={`flex-1 flex items-center justify-center gap-2 p-3 rounded-xl border-2 transition-all ${form.is_active === opt.val
                                                ? opt.activeCls
                                                : 'bg-transparent border-slate-100 dark:border-slate-800 text-slate-400'
                                                }`}
                                        >
                                            {opt.icon} {opt.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </form>

                <div className="p-6 bg-slate-50 dark:bg-slate-800/50 flex gap-3 justify-end items-center">
                    <button type="button" className="px-6 py-3 rounded-2xl bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 font-bold hover:shadow-lg transition-all" onClick={handleCancel}>
                        Batal
                    </button>
                    <button
                        type="submit"
                        onClick={handleSubmit}
                        disabled={saving}
                        className="px-8 py-3 rounded-2xl bg-primary text-white font-bold shadow-xl shadow-primary/20 hover:bg-primary/90 transition-all flex items-center gap-2 disabled:opacity-50"
                    >
                        {saving ? <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1 }}><FiActivity /></motion.div> : <FiSave />}
                        {saving ? 'Menyimpan...' : 'Simpan Bahan'}
                    </button>
                </div>
            </motion.div>
        </div>
    );
}

/* ── Modal Sesuaikan Stok ────────────────────────────────────────────── */
function StokModal({ bahan, onClose, onSaved }) {
    const [form, setForm] = useState({ tipe: 'masuk', jumlah: '', catatan: '' });
    const [saving, setSaving] = useState(false);
    const [suppliers, setSuppliers] = useState([]);

    useEffect(() => {
        api.get('/suppliers')
            .then(res => setSuppliers(res.data?.data || []))
            .catch(() => { });
    }, []);

    const handleCancel = () => {
        if (form.jumlah) {
            Swal.fire({
                title: 'Batalkan Mutasi?',
                text: 'Perubahan stok tidak akan disimpan.',
                icon: 'question',
                showCancelButton: true,
                confirmButtonText: 'Ya, Batalkan',
                cancelButtonText: 'Lanjut',
                customClass: {
                    confirmButton: 'bg-rose-500 hover:bg-rose-600 text-white font-bold py-3 px-6 rounded-xl ml-3',
                    cancelButton: 'bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-3 px-6 rounded-xl',
                    popup: 'rounded-[2rem] dark:bg-slate-800 dark:text-white',
                    title: 'text-slate-800 dark:text-white font-black',
                    htmlContainer: 'text-slate-600 dark:text-slate-300'
                },
                buttonsStyling: false
            }).then((result) => {
                if (result.isConfirmed) onClose();
            });
        } else {
            onClose();
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.jumlah || parseFloat(form.jumlah) <= 0) {
            Swal.fire({ icon: 'warning', title: 'Perhatian', text: 'Jumlah harus > 0', confirmButtonColor: '#3b82f6' });
            return;
        }
        setSaving(true);
        try {
            await api.post(`/materials/${bahan.id}/stok`, { ...form, jumlah: parseFloat(form.jumlah) });
            Swal.fire({ icon: 'success', title: 'Berhasil!', text: 'Stok berhasil disesuaikan.', timer: 1500, showConfirmButton: false });
            onSaved();
        } catch (err) {
            Swal.fire({ icon: 'error', title: 'Gagal', text: err.response?.data?.message || 'Gagal menyesuaikan stok', confirmButtonColor: '#ef4444' });
        } finally {
            setSaving(false);
        }
    };

    const preview = () => {
        const j = parseFloat(form.jumlah) || 0;
        const s = parseFloat(bahan.stok_saat_ini) || 0;
        if (form.tipe === 'masuk') return s + j;
        if (form.tipe === 'keluar') return Math.max(0, s - j);
        if (form.tipe === 'penyesuaian') return j;
        return s;
    };

    return (
        <Modal
            isOpen={true}
            onClose={handleCancel}
            title={`Sesuaikan Stok: ${bahan.nama_bahan}`}
            icon={<FiActivity className="text-blue-600" />}
            footer={
                <>
                    <button type="button" className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300" onClick={handleCancel}>
                        Batal
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={saving}
                        className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                    >
                        <FiSave size={14} /> {saving ? 'Menyimpan...' : 'Simpan Mutasi'}
                    </button>
                </>
            }
        >
            <form onSubmit={handleSubmit} className="space-y-3.5">
                <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">{bahan.kategori}</span>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">{bahan.nama_bahan}</p>
                    </div>
                    <div className="text-right">
                        <span className="text-[10px] text-slate-400 block">Stok saat ini</span>
                        <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">{parseFloat(bahan.stok_saat_ini).toFixed(2)} {bahan.satuan}</span>
                    </div>
                </div>

                <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Jenis Mutasi</label>
                    <div className="grid grid-cols-3 gap-2">
                        {[
                            { val: 'masuk', label: 'Masuk', icon: <FiDownload size={16} />, active: 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-500 text-emerald-600 dark:text-emerald-400' },
                            { val: 'keluar', label: 'Keluar', icon: <FiUpload size={16} />, active: 'bg-rose-50 dark:bg-rose-500/15 border-rose-500 text-rose-600 dark:text-rose-400' },
                            { val: 'penyesuaian', label: 'Set', icon: <FiSliders size={16} />, active: 'bg-blue-50 dark:bg-blue-500/15 border-blue-500 text-blue-600 dark:text-blue-400' },
                        ].map(opt => (
                            <button
                                key={opt.val}
                                type="button"
                                onClick={() => setForm(f => ({ ...f, tipe: opt.val }))}
                                className={`flex flex-col items-center gap-1 py-2 rounded-lg border transition-colors ${form.tipe === opt.val
                                    ? opt.active
                                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400'
                                    }`}
                            >
                                {opt.icon}
                                <span className="text-[10px] font-bold uppercase">{opt.label}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            {form.tipe === 'penyesuaian' ? `Set ke (${bahan.satuan})` : `Jumlah (${bahan.satuan})`}
                        </label>
                        <input
                            className="w-full h-9 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 text-center text-sm font-bold focus:border-blue-500 dark:text-white outline-none"
                            type="number" min="0" step="0.01" placeholder="0"
                            value={form.jumlah} onChange={e => setForm(f => ({ ...f, jumlah: e.target.value }))}
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Keterangan</label>
                        <input
                            className="w-full h-9 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 focus:border-blue-500 dark:text-white text-xs outline-none"
                            placeholder="Supplier / catatan..."
                            list="stok-supplier-list"
                            value={form.catatan} onChange={e => setForm(f => ({ ...f, catatan: e.target.value }))}
                        />
                        <datalist id="stok-supplier-list">
                            {suppliers.map(s => <option key={s.id} value={s.name} />)}
                        </datalist>
                    </div>
                </div>

                {form.jumlah && (
                    <div className="p-2.5 bg-blue-50 dark:bg-blue-500/10 rounded-lg border border-blue-200/80 dark:border-blue-500/20 flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">Pratinjau stok akhir:</span>
                        <span className="text-sm font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                            {preview().toFixed(2)} {bahan.satuan}
                        </span>
                    </div>
                )}
            </form>
        </Modal>
    );
}

/* ── MAIN PAGE ───────────────────────────────────────────────────────── */
export default function MaterialsPage({ onNavigate }) {
    const { user } = useAuth();
    const [materials, setMaterials] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState('all');
    const [stokItem, setStokItem] = useState(null);
    const [toastMsg, setToastMsg] = useState(null);

    const [currentPage, setCurrentPage] = useState(1);
    const [viewMode, setViewMode] = useState('card');
    const itemsPerPage = 15;

    const toast = useCallback((msg, type = 'success') => setToastMsg({ msg, type }), []);

    const fetchMaterials = useCallback(async () => {
        setLoading(true);
        try {
            const { data } = await api.get('/materials');
            setMaterials(data);
        } catch {
            setMaterials([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchMaterials(); }, []);

    const filtered = materials.filter(m => {
        const q = search.toLowerCase();
        const matchSearch = !q || m.nama_bahan.toLowerCase().includes(q) || m.kategori.toLowerCase().includes(q);
        const matchFilter = filter === 'all' || (filter === 'low' ? parseFloat(m.stok_saat_ini) <= parseFloat(m.stok_minimum) : m.kategori === filter);
        return matchSearch && matchFilter;
    });

    useEffect(() => {
        setCurrentPage(1);
    }, [search, filter]);

    const totalPages = Math.ceil(filtered.length / itemsPerPage);
    const displayed = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
    const lowStockCount = materials.filter(m => parseFloat(m.stok_saat_ini) <= parseFloat(m.stok_minimum) && parseFloat(m.stok_minimum) > 0).length;

    const handleSaved = () => {
        setStokItem(null);
        fetchMaterials();
    };

    const handleDelete = async (m) => {
        const result = await Swal.fire({
            title: 'Hapus Bahan?',
            text: `Apakah Anda yakin ingin menghapus "${m.nama_bahan}"? Data akan dinonaktifkan dari sistem.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
            customClass: {
                confirmButton: 'bg-rose-500 hover:bg-rose-600 text-white font-bold py-3 px-6 rounded-xl ml-3',
                cancelButton: 'bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-3 px-6 rounded-xl',
                popup: 'rounded-[2rem] dark:bg-slate-800 dark:text-white',
                title: 'text-slate-800 dark:text-white font-black',
                htmlContainer: 'text-slate-600 dark:text-slate-300'
            },
            buttonsStyling: false,
            background: document.documentElement.classList.contains('dark') ? '#1e293b' : '#fff',
            color: document.documentElement.classList.contains('dark') ? '#f1f5f9' : '#1e293b',
        });

        if (result.isConfirmed) {
            try {
                await api.delete(`/materials/${m.id}`);
                toast('Bahan berhasil dihapus');
                fetchMaterials();
            } catch (err) {
                Swal.fire('Gagal', err.response?.data?.message || 'Gagal menghapus bahan', 'error');
            }
        }
    };

    const KATGORI_COLORS = {
        digital: { color: 'text-blue-600', bg: 'bg-blue-50', darkText: 'dark:text-blue-400', darkBg: 'dark:bg-blue-500/10' },
        offset: { color: 'text-emerald-600', bg: 'bg-emerald-50', darkText: 'dark:text-emerald-400', darkBg: 'dark:bg-emerald-500/10' },
        atk: { color: 'text-amber-600', bg: 'bg-amber-50', darkText: 'dark:text-amber-400', darkBg: 'dark:bg-amber-500/10' },
        lainnya: { color: 'text-slate-600', bg: 'bg-slate-50', darkText: 'dark:text-slate-400', darkBg: 'dark:bg-slate-500/10' },
    };

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            {toastMsg && (
                <div className={`fixed bottom-5 right-5 z-[9999] px-4 py-2.5 rounded-lg font-semibold shadow-lg flex items-center gap-2 text-white text-xs ${toastMsg.type === 'error' ? 'bg-rose-600' : toastMsg.type === 'warn' ? 'bg-amber-600' : 'bg-emerald-600'}`}>
                    {toastMsg.type === 'error' || toastMsg.type === 'warn' ? <FiAlertCircle size={15} /> : <FiCheck size={15} />}
                    <span>{toastMsg.msg}</span>
                    <button onClick={() => setToastMsg(null)} className="p-0.5 hover:bg-white/20 rounded"><FiX size={13} /></button>
                </div>
            )}

            {stokItem && (
                <StokModal
                    bahan={stokItem}
                    onClose={() => setStokItem(null)}
                    onSaved={handleSaved}
                    toast={toast}
                />
            )}

            <PageHeader
                icon={<FiBox />}
                title="Katalog & Stok Bahan"
                subtitle="Manajemen bahan cetak digital printing, offset, dan inventaris produksi"
                actions={
                    <>
                        <button
                            type="button"
                            className="h-9 px-3 rounded-lg bg-white dark:bg-[#111c2e] text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
                        >
                            <FiDownload size={14} /> Export
                        </button>
                        {(user?.role === 'admin' || user?.role === 'pemilik') && (
                            <button
                                type="button"
                                onClick={() => onNavigate('tambah-bahan')}
                                className="h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
                            >
                                <FiPlus size={15} /> Tambah Bahan
                            </button>
                        )}
                    </>
                }
            />

            <StatStrip
                columns={4}
                items={[
                    { label: 'Total Bahan', value: materials.length, icon: <FiBox />, tone: 'blue', sub: 'SKU Bahan' },
                    { label: 'Bahan Aktif', value: materials.filter(m => m.is_active).length, icon: <FiCheck />, tone: 'emerald', sub: 'Tersedia' },
                    { label: 'Stok Menipis', value: lowStockCount, icon: <FiAlertCircle />, tone: lowStockCount > 0 ? 'rose' : 'slate', sub: 'Perlu Restock' },
                    { label: 'Kategori', value: [...new Set(materials.map(m => m.kategori))].length, icon: <FiGrid />, tone: 'teal', sub: 'Jenis' },
                ]}
            />

            <div className="bg-white dark:bg-[#111c2e] rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
                <DataToolbar
                    search={search}
                    onSearchChange={setSearch}
                    searchPlaceholder="Cari nama bahan atau kategori..."
                    leftSlot={
                        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                            {[
                                { id: 'all', label: 'Semua' },
                                { id: 'digital', label: 'Digital' },
                                { id: 'offset', label: 'Offset' },
                                { id: 'atk', label: 'ATK' },
                                { id: 'low', label: 'Menipis', count: lowStockCount },
                            ].map(f => (
                                <button
                                    key={f.id}
                                    type="button"
                                    onClick={() => setFilter(f.id)}
                                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md font-semibold text-xs whitespace-nowrap transition-colors ${filter === f.id
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-white dark:bg-[#0b1320] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                                        }`}
                                >
                                    <span>{f.label}</span>
                                    {f.count > 0 && (
                                        <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${filter === f.id ? 'bg-white/20 text-white' : 'bg-rose-500 text-white'}`}>
                                            {f.count}
                                        </span>
                                    )}
                                </button>
                            ))}
                        </div>
                    }
                    rightSlot={<ViewModeToggle viewMode={viewMode} onChange={setViewMode} />}
                />

                <div className="overflow-x-auto">
                    {loading ? (
                        <div className="py-16 text-center text-slate-400">
                            <div className="size-7 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                            <p className="text-xs font-semibold uppercase">Menghubungkan ke inventaris...</p>
                        </div>
                    ) : displayed.length === 0 ? (
                        <div className="py-16 text-center text-slate-400">
                            <FiBox size={34} className="mx-auto mb-2 opacity-30" />
                            <p className="text-xs font-semibold uppercase">Bahan Tidak Ditemukan</p>
                        </div>
                    ) : viewMode === 'card' ? (
                        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                            {displayed.map(m => {
                                const modal = parseFloat(m.harga_modal) || 0;
                                const jual = parseFloat(m.harga_jual) || 0;
                                const margin = modal > 0 ? Math.round(((jual - modal) / modal) * 100) : 0;
                                const stok = parseFloat(m.stok_saat_ini) || 0;
                                const minStok = parseFloat(m.stok_minimum) || 0;
                                const isLow = stok <= minStok && minStok > 0;
                                const kc = KATGORI_COLORS[m.kategori] || KATGORI_COLORS.lainnya;

                                return (
                                    <div
                                        key={m.id}
                                        className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2.5 hover:border-blue-400/70 dark:hover:border-blue-500/50 transition-colors"
                                    >
                                        <div className="space-y-2.5">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <div className={`size-8 rounded-lg ${kc.bg} ${kc.darkBg} flex items-center justify-center ${kc.color} ${kc.darkText} shrink-0`}>
                                                        {m.kategori === 'digital' ? <FiActivity size={14} /> : <FiBox size={14} />}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">{m.nama_bahan}</h4>
                                                        <p className="text-[10px] text-slate-400 uppercase tabular-nums">SKU-{m.id}</p>
                                                    </div>
                                                </div>
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${kc.bg} ${kc.color} ${kc.darkText} ${kc.darkBg}`}>
                                                    {m.kategori}
                                                </span>
                                            </div>

                                            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-xs">
                                                <div>
                                                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Modal</p>
                                                    <p className="text-slate-600 dark:text-slate-300 font-medium tabular-nums truncate">{fmt(m.harga_modal)}</p>
                                                </div>
                                                <div>
                                                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Jual</p>
                                                    <p className="font-bold text-slate-900 dark:text-white tabular-nums truncate">{fmt(m.harga_jual)}</p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Margin</p>
                                                    <p className={`font-bold tabular-nums ${margin >= 30 ? 'text-emerald-600 dark:text-emerald-400' : margin >= 10 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                                        {margin}%
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="space-y-1">
                                                <div className="flex items-center justify-between text-xs">
                                                    <span className={`font-bold tabular-nums ${isLow ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
                                                        {stok.toFixed(2)} <span className="text-[10px] font-medium text-slate-400">{m.satuan}</span>
                                                    </span>
                                                    {minStok > 0 && <span className="text-[10px] text-slate-400 tabular-nums">Min {minStok}</span>}
                                                </div>
                                                {minStok > 0 && (
                                                    <div className="h-1.5 w-full bg-slate-200/70 dark:bg-slate-800 rounded-full overflow-hidden">
                                                        <div
                                                            style={{ width: `${Math.min(100, (stok / (minStok * 3)) * 100)}%` }}
                                                            className={`h-full rounded-full ${isLow ? 'bg-rose-500' : 'bg-emerald-500'}`}
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-end gap-1">
                                            <button
                                                type="button"
                                                onClick={() => setStokItem(m)}
                                                className="h-7 px-2.5 rounded-md flex items-center gap-1 text-[11px] font-semibold text-blue-600 bg-blue-50 dark:bg-blue-500/10 hover:bg-blue-100 dark:hover:bg-blue-500/20 transition-colors"
                                                title="Sesuaikan Stok"
                                            >
                                                <FiSettings size={13} /> Mutasi
                                            </button>
                                            {(user?.role === 'admin' || user?.role === 'pemilik') && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => onNavigate('tambah-bahan', { material: m })}
                                                        className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                                                        title="Edit Bahan"
                                                    >
                                                        <FiEdit3 size={14} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(m)}
                                                        className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                                                        title="Hapus Bahan"
                                                    >
                                                        <FiTrash2 size={14} />
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    <th className="py-2.5 px-3">Identitas Bahan</th>
                                    <th className="py-2.5 px-3">Kategori</th>
                                    <th className="py-2.5 px-3 text-right">Harga Modal</th>
                                    <th className="py-2.5 px-3 text-right">Harga Jual</th>
                                    <th className="py-2.5 px-3 text-center">Margin</th>
                                    <th className="py-2.5 px-3">Level Stok</th>
                                    <th className="py-2.5 px-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                                {displayed.map(m => {
                                    const modal = parseFloat(m.harga_modal) || 0;
                                    const jual = parseFloat(m.harga_jual) || 0;
                                    const margin = modal > 0 ? Math.round(((jual - modal) / modal) * 100) : 0;
                                    const stok = parseFloat(m.stok_saat_ini) || 0;
                                    const minStok = parseFloat(m.stok_minimum) || 0;
                                    const isLow = stok <= minStok && minStok > 0;
                                    const kc = KATGORI_COLORS[m.kategori] || KATGORI_COLORS.lainnya;

                                    return (
                                        <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                            <td className="py-2 px-3">
                                                <div className="flex items-center gap-2.5">
                                                    <div className={`size-8 rounded-lg ${kc.bg} ${kc.darkBg} flex items-center justify-center ${kc.color} ${kc.darkText} shrink-0`}>
                                                        {m.kategori === 'digital' ? <FiActivity size={14} /> : <FiBox size={14} />}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="font-bold text-slate-900 dark:text-white truncate max-w-[240px]">{m.nama_bahan}</p>
                                                        <p className="text-[10px] text-slate-400 uppercase">SKU-{m.id}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-2 px-3">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase ${kc.bg} ${kc.color} ${kc.darkText} ${kc.darkBg}`}>
                                                    {m.kategori}
                                                </span>
                                            </td>
                                            <td className="py-2 px-3 text-right tabular-nums text-slate-500 dark:text-slate-400">
                                                {fmt(m.harga_modal)}
                                            </td>
                                            <td className="py-2 px-3 text-right tabular-nums font-bold text-slate-900 dark:text-white">
                                                {fmt(m.harga_jual)}
                                            </td>
                                            <td className="py-2 px-3 text-center tabular-nums">
                                                <span className={`font-bold ${margin >= 30 ? 'text-emerald-600 dark:text-emerald-400' : margin >= 10 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                                    {margin}%
                                                </span>
                                            </td>
                                            <td className="py-2 px-3">
                                                <div className="space-y-1 max-w-[140px]">
                                                    <div className="flex items-center justify-between gap-2 text-xs">
                                                        <span className={`font-bold tabular-nums ${isLow ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
                                                            {stok.toFixed(2)} <span className="text-[10px] font-medium text-slate-400">{m.satuan}</span>
                                                        </span>
                                                        {minStok > 0 && <span className="text-[10px] text-slate-400">min {minStok}</span>}
                                                    </div>
                                                    {minStok > 0 && (
                                                        <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                                            <div
                                                                style={{ width: `${Math.min(100, (stok / (minStok * 3)) * 100)}%` }}
                                                                className={`h-full rounded-full ${isLow ? 'bg-rose-500' : 'bg-emerald-500'}`}
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="py-2 px-3 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => setStokItem(m)}
                                                        className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10"
                                                        title="Sesuaikan Stok"
                                                    >
                                                        <FiSettings size={14} />
                                                    </button>
                                                    {(user?.role === 'admin' || user?.role === 'pemilik') && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                onClick={() => onNavigate('tambah-bahan', { material: m })}
                                                                className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                                                                title="Edit Bahan"
                                                            >
                                                                <FiEdit3 size={14} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDelete(m)}
                                                                className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                                                                title="Hapus Bahan"
                                                            >
                                                                <FiTrash2 size={14} />
                                                            </button>
                                                        </>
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
                    page={currentPage}
                    totalPages={totalPages}
                    totalItems={filtered.length}
                    perPage={itemsPerPage}
                    onPageChange={setCurrentPage}
                    itemLabel="bahan"
                />
            </div>
        </div>
    );
}
