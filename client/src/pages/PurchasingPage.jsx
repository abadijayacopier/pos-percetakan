import { useState, useEffect, useMemo } from 'react';
import {
    FiPackage, FiPlus, FiTrash2, FiSave, FiSearch,
    FiCalendar, FiUser, FiFileText, FiArrowLeft, FiShoppingCart, FiCheckCircle,
    FiAlertCircle, FiCheck, FiX, FiList, FiClock, FiEye,
    FiAlertTriangle, FiRefreshCw
} from 'react-icons/fi';
import Swal from 'sweetalert2';
import api from '../services/api';
import { formatRupiah } from '../utils';
import PageHeader from '../components/ui/PageHeader';
import ViewModeToggle from '../components/ui/ViewModeToggle';

function Toast({ msg, type, onClose }) {
    useEffect(() => {
        const timer = setTimeout(onClose, 3000);
        return () => clearTimeout(timer);
    }, [onClose]);

    return (
        <div className={`fixed bottom-5 right-5 z-[9999] px-4 py-2.5 rounded-lg font-semibold shadow-lg flex items-center gap-2 text-white text-xs ${type === 'error' ? 'bg-rose-600' : 'bg-emerald-600'}`}>
            {type === 'error' ? <FiAlertCircle size={15} /> : <FiCheck size={15} />}
            <span>{msg}</span>
            <button onClick={onClose} className="p-0.5 rounded hover:bg-white/20">
                <FiX size={13} />
            </button>
        </div>
    );
}

export default function PurchasingPage({ onNavigate }) {
    const [saving, setSaving] = useState(false);
    const [toastMsg, setToastMsg] = useState(null);
    const [showSuccess, setShowSuccess] = useState(false);
    const [activeTab, setActiveTab] = useState('entry');
    const [purchaseHistory, setPurchaseHistory] = useState([]);
    const [loadingHistory, setLoadingHistory] = useState(false);
    const [viewDetail, setViewDetail] = useState(null);
    const [viewMode, setViewMode] = useState('card');

    const [products, setProducts] = useState([]);
    const [materials, setMaterials] = useState([]);
    const [suppliers, setSuppliers] = useState([]);

    const [form, setForm] = useState({
        supplier_id: '',
        date: new Date().toISOString().split('T')[0],
        payment_status: 'lunas',
        notes: ''
    });

    const [items, setItems] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [showLowStock, setShowLowStock] = useState(false);

    useEffect(() => {
        const loadData = async () => {
            try {
                const [prodRes, matRes, supRes] = await Promise.all([
                    api.get('/products'),
                    api.get('/materials'),
                    api.get('/suppliers').catch(() => ({ data: [] }))
                ]);
                setProducts(prodRes.data || []);
                setMaterials(matRes.data || []);

                const suppliersData = supRes.data?.data || supRes.data;
                setSuppliers(Array.isArray(suppliersData) ? suppliersData : []);
            } catch (error) {
                const errMsg = error.response?.data?.message || error.message || 'Unknown error';
                console.error('[PurchasingPage] Error:', error);
                showToast(`Gagal memuat data master: ${errMsg}`, 'error');
            }
        };
        loadData();
    }, []);

    const fetchHistory = async () => {
        setLoadingHistory(true);
        try {
            const res = await api.get('/purchases');
            setPurchaseHistory(res.data || []);
        } catch (err) {
            console.error('Error fetching purchase history:', err);
        } finally {
            setLoadingHistory(false);
        }
    };

    useEffect(() => {
        if (activeTab === 'history') fetchHistory();
    }, [activeTab]);

    const handleViewPurchase = async (id) => {
        try {
            const res = await api.get(`/purchases/${id}`);
            setViewDetail(res.data);
        } catch (err) {
            console.error('Error fetching purchase detail:', err);
        }
    };

    const handleDeletePurchase = (purchase) => {
        Swal.fire({
            title: 'Hapus Pembelian?',
            html: `<p class="text-sm">Invoice <strong>${purchase.invoice_no}</strong> akan dihapus dan stok akan dikembalikan.</p>`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await api.delete(`/purchases/${purchase.id}`);
                    Swal.fire({ icon: 'success', title: 'Dihapus!', text: 'Pembelian berhasil dihapus dan stok dikembalikan.', timer: 2000, showConfirmButton: false });
                    fetchHistory();
                } catch (err) {
                    Swal.fire({ icon: 'error', title: 'Gagal', text: err.response?.data?.message || 'Gagal menghapus pembelian', timer: 3000 });
                }
            }
        });
    };

    const showToast = (msg, type = 'success') => {
        setToastMsg({ msg, type });
        setTimeout(() => setToastMsg(null), 3000);
    };

    const combinedOptions = useMemo(() => {
        return [
            ...products.map(p => ({
                type: 'product',
                id: p.id,
                name: p.name || 'Produk Tanpa Nama',
                stock: p.stock || 0,
                minStock: p.minStock || 0,
                unit: p.unit || 'pcs'
            })),
            ...materials.map(m => ({
                type: 'material',
                id: m.id,
                name: m.nama_bahan || 'Bahan Tanpa Nama',
                stock: m.stok_saat_ini || 0,
                minStock: m.stok_minimum || 0,
                unit: m.satuan || 'pcs'
            }))
        ].filter(item => (item.name || '').toLowerCase().includes((searchQuery || '').toLowerCase()));
    }, [products, materials, searchQuery]);

    const lowStockItems = useMemo(() => {
        return [
            ...products.map(p => ({
                type: 'product',
                id: p.id,
                name: p.name || 'Produk Tanpa Nama',
                stock: p.stock || 0,
                minStock: p.minStock || 0,
                unit: p.unit || 'pcs'
            })),
            ...materials.map(m => ({
                type: 'material',
                id: m.id,
                name: m.nama_bahan || 'Bahan Tanpa Nama',
                stock: m.stok_saat_ini || 0,
                minStock: m.stok_minimum || 0,
                unit: m.satuan || 'pcs'
            }))
        ].filter(item => item.minStock > 0 && item.stock <= item.minStock);
    }, [products, materials]);

    const handleAddLowStock = () => {
        if (lowStockItems.length === 0) return showToast('Tidak ada barang dengan stok rendah', 'error');

        setItems(prev => {
            const newItems = [...prev];
            lowStockItems.forEach(lowItem => {
                const exists = newItems.find(i => String(i.id) === String(lowItem.id) && i.type === lowItem.type);
                if (!exists) {
                    const suggestedQty = Math.max(1, (lowItem.minStock * 2) - lowItem.stock);
                    newItems.push({ ...lowItem, qty: suggestedQty, cost: 0, subtotal: 0 });
                }
            });
            return newItems;
        });
        showToast(`${lowStockItems.length} barang stok rendah dimasukkan ke keranjang`, 'success');
    };

    const handleAddItem = (option) => {
        setItems(prev => {
            const exists = prev.find(i => String(i.id) === String(option.id) && i.type === option.type);
            if (exists) {
                return prev.map(i =>
                    String(i.id) === String(option.id) && i.type === option.type
                        ? { ...i, qty: (Number(i.qty) || 0) + 1, subtotal: ((Number(i.qty) || 0) + 1) * (Number(i.cost) || 0) }
                        : i
                );
            }
            return [...prev, { ...option, qty: 1, cost: 0, subtotal: 0 }];
        });
        showToast(`Berhasil menambah: ${option.name}`, 'success');
    };

    const updateItem = (index, field, value) => {
        const newItems = [...items];
        newItems[index][field] = value;
        if (field === 'qty' || field === 'cost') {
            newItems[index].subtotal = (Number(newItems[index].qty) || 0) * (Number(newItems[index].cost) || 0);
        }
        setItems(newItems);
    };

    const removeItem = (index) => {
        setItems(items.filter((_, i) => i !== index));
    };

    const totalAmount = items.reduce((sum, item) => sum + item.subtotal, 0);

    const handleSubmit = async () => {
        if (items.length === 0) return showToast('Belum ada barang yang ditambahkan', 'error');
        if (items.some(i => i.qty <= 0)) return showToast('Jumlah barang tidak valid', 'error');
        if (items.some(i => i.cost < 0)) return showToast('Harga beli tidak valid', 'error');

        setSaving(true);
        try {
            const supplierData = suppliers.find(s => s.id === form.supplier_id) || {};
            const payload = {
                ...form,
                supplier_name: supplierData.name || 'Umum',
                total_amount: totalAmount,
                items: items
            };

            await api.post('/purchases', payload);

            setShowSuccess(true);
            setItems([]);
            setForm({ ...form, notes: '' });
        } catch (error) {
            console.error(error);
            showToast('Terjadi kesalahan saat menyimpan pembelian', 'error');
        } finally {
            setSaving(false);
        }
    };

    if (showSuccess) {
        return (
            <div className="p-6 max-w-lg mx-auto my-12 bg-white dark:bg-[#111c2e] rounded-xl border border-slate-200 dark:border-slate-800 text-center space-y-4">
                <div className="size-14 bg-emerald-500/15 text-emerald-600 rounded-xl flex items-center justify-center mx-auto">
                    <FiCheckCircle size={30} />
                </div>
                <h1 className="text-xl font-bold text-slate-900 dark:text-white">Penerimaan Berhasil!</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Stok barang telah ditambahkan dan riwayat pembelian berhasil dicatat. Harga HPP telah diperbarui sesuai faktur.
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                    <button
                        onClick={() => onNavigate('dashboard')}
                        className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                        Ke Beranda
                    </button>
                    <button
                        onClick={() => { setShowSuccess(false); setActiveTab('history'); fetchHistory(); }}
                        className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                        <FiList size={14} /> Lihat Riwayat
                    </button>
                    <button
                        onClick={() => setShowSuccess(false)}
                        className="h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                        <FiShoppingCart size={14} /> Pembelian Baru
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            <PageHeader
                icon={<FiPackage />}
                title="Barang Masuk (Restock)"
                subtitle="Pencatatan pembelian stok gudang & pembaruan HPP"
                actions={
                    <>
                        {lowStockItems.length > 0 && activeTab === 'entry' && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setShowLowStock(true)}
                                    className="h-9 px-3 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold rounded-lg flex items-center gap-1.5"
                                >
                                    <FiAlertTriangle size={14} />
                                    <span>{lowStockItems.length} Stok Kritis</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleAddLowStock}
                                    className="h-9 px-3 bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg flex items-center gap-1.5 hover:bg-slate-50"
                                >
                                    <FiPlus size={14} /> Restock Semua
                                </button>
                            </>
                        )}
                        <div className="flex bg-white dark:bg-[#111c2e] p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                            <button
                                type="button"
                                onClick={() => setActiveTab('entry')}
                                className={`h-8 px-3 rounded-md text-xs font-bold flex items-center gap-1.5 transition-colors ${activeTab === 'entry' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
                            >
                                <FiPlus size={14} /> Entry Baru
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab('history')}
                                className={`h-8 px-3 rounded-md text-xs font-bold flex items-center gap-1.5 transition-colors ${activeTab === 'history' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
                            >
                                <FiClock size={14} /> Riwayat
                            </button>
                        </div>
                    </>
                }
            />

            {activeTab === 'entry' ? (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
                    {/* Left Panel: Form & Picker */}
                    <div className="xl:col-span-4 space-y-4">
                        <div className="bg-white dark:bg-[#111c2e] rounded-xl border border-slate-200/90 dark:border-slate-800 p-4 space-y-3">
                            <h2 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                                <FiFileText className="text-blue-600" size={14} /> Informasi Faktur
                            </h2>

                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-3">
                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tanggal Terima *</label>
                                    <div className="relative">
                                        <FiCalendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                        <input
                                            type="date"
                                            value={form.date}
                                            onChange={e => setForm({ ...form, date: e.target.value })}
                                            className="w-full h-9 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:border-blue-500 rounded-lg pl-9 pr-3 outline-none text-xs font-semibold text-slate-700 dark:text-slate-200"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Supplier / Vendor</label>
                                    <div className="relative">
                                        <FiUser size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                        <select
                                            value={form.supplier_id}
                                            onChange={e => setForm({ ...form, supplier_id: e.target.value })}
                                            className="w-full h-9 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:border-blue-500 rounded-lg pl-9 pr-3 outline-none text-xs font-semibold text-slate-700 dark:text-slate-200"
                                        >
                                            <option value="">Vendor Non-spesifik (Umum)</option>
                                            {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-1 pt-1">
                                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Status Pelunasan</label>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setForm({ ...form, payment_status: 'lunas' })}
                                        className={`h-9 text-xs font-bold rounded-lg border transition-colors ${form.payment_status === 'lunas' ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' : 'border-slate-200 dark:border-slate-700 text-slate-500'}`}
                                    >
                                        Tunai (Lunas)
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setForm({ ...form, payment_status: 'hutang' })}
                                        className={`h-9 text-xs font-bold rounded-lg border transition-colors ${form.payment_status === 'hutang' ? 'border-amber-500 bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400' : 'border-slate-200 dark:border-slate-700 text-slate-500'}`}
                                    >
                                        Kredit (Hutang)
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white dark:bg-[#111c2e] rounded-xl border border-slate-200/90 dark:border-slate-800 p-4 space-y-3">
                            <div className="relative">
                                <FiSearch size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    placeholder="Cari produk atau bahan..."
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    className="w-full h-9 pl-9 pr-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:border-blue-500 text-xs font-semibold dark:text-white outline-none"
                                />
                            </div>

                            <div className="space-y-1.5 overflow-y-auto custom-scrollbar max-h-[340px]">
                                {combinedOptions.map(opt => (
                                    <button
                                        key={`${opt.type}-${opt.id}`}
                                        type="button"
                                        onClick={() => handleAddItem(opt)}
                                        className="w-full flex items-center justify-between p-2.5 rounded-lg bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800 hover:border-blue-500/60 hover:bg-blue-50/50 dark:hover:bg-blue-500/10 transition-colors text-left group"
                                    >
                                        <div className="min-w-0 pr-2">
                                            <p className="text-xs font-bold text-slate-800 dark:text-white truncate">{opt.name}</p>
                                            <p className="text-[10px] font-semibold text-slate-400 uppercase mt-0.5 flex gap-1.5">
                                                <span className={opt.type === 'product' ? 'text-blue-500' : 'text-emerald-500'}>{opt.type === 'product' ? 'RETAIL' : 'BAHAN'}</span>
                                                <span>•</span>
                                                <span>Stok: {opt.stock} {opt.unit}</span>
                                            </p>
                                        </div>
                                        <FiPlus size={15} className="text-slate-400 group-hover:text-blue-600 shrink-0" />
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Right Panel: Cart */}
                    <div className="xl:col-span-8 bg-white dark:bg-[#111c2e] rounded-xl border border-slate-200/90 dark:border-slate-800 overflow-hidden flex flex-col">
                        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-900/40">
                            <h2 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-2">
                                <FiShoppingCart className="text-blue-600" size={14} /> Keranjang Barang Masuk
                            </h2>
                            <span className="px-2 py-0.5 bg-slate-200/70 dark:bg-slate-800 rounded text-[11px] font-bold text-slate-600 dark:text-slate-300">
                                {items.length} SKU
                            </span>
                        </div>

                        <div className="overflow-x-auto min-h-[300px]">
                            {items.length === 0 ? (
                                <div className="py-20 text-center text-slate-400">
                                    <FiPackage size={36} className="mx-auto mb-2 opacity-30" />
                                    <p className="text-xs font-semibold uppercase">Draft Kosong</p>
                                    <p className="text-xs text-slate-400 mt-1">Pilih barang di panel kiri untuk menambahkan stok masuk.</p>
                                </div>
                            ) : (
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                            <th className="py-2.5 px-3">Detail Produk</th>
                                            <th className="py-2.5 px-3 text-center w-32">Qty</th>
                                            <th className="py-2.5 px-3 text-right w-44">Harga Modal</th>
                                            <th className="py-2.5 px-3 text-right w-36">Subtotal</th>
                                            <th className="py-2.5 px-3 w-10"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                                        {items.map((item, idx) => (
                                            <tr key={`${item.type}-${item.id}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                                <td className="py-2 px-3">
                                                    <p className="font-bold text-slate-900 dark:text-white">{item.name}</p>
                                                    <span className="text-[10px] font-semibold text-slate-400 uppercase">Sisa: {item.stock} {item.unit}</span>
                                                </td>
                                                <td className="py-2 px-3">
                                                    <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900 rounded-lg px-2 py-1 border border-slate-200 dark:border-slate-700">
                                                        <input
                                                            type="number"
                                                            className="w-14 text-center bg-transparent border-none outline-none font-bold text-slate-800 dark:text-white text-xs p-0"
                                                            value={item.qty}
                                                            onChange={e => updateItem(idx, 'qty', e.target.value)}
                                                        />
                                                        <span className="text-[10px] font-semibold text-slate-400 uppercase">{item.unit}</span>
                                                    </div>
                                                </td>
                                                <td className="py-2 px-3">
                                                    <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-900 rounded-lg px-2.5 py-1 border border-slate-200 dark:border-slate-700">
                                                        <span className="text-[10px] font-semibold text-slate-400">Rp</span>
                                                        <input
                                                            type="number"
                                                            className="w-full text-right bg-transparent border-none outline-none font-bold text-slate-800 dark:text-white text-xs p-0"
                                                            value={item.cost}
                                                            onChange={e => updateItem(idx, 'cost', e.target.value)}
                                                        />
                                                    </div>
                                                </td>
                                                <td className="py-2 px-3 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                                                    {formatRupiah(item.subtotal)}
                                                </td>
                                                <td className="py-2 px-3 text-right">
                                                    <button type="button" onClick={() => removeItem(idx)} className="text-slate-400 hover:text-rose-500 p-1">
                                                        <FiX size={15} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>

                        <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-3">
                            <div>
                                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Belanja Faktur</p>
                                <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{formatRupiah(totalAmount)}</p>
                            </div>
                            <button
                                type="button"
                                onClick={handleSubmit}
                                disabled={saving || items.length === 0}
                                className="w-full sm:w-auto h-10 px-6 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-xs uppercase tracking-wider disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                <FiSave size={15} /> {saving ? 'Memproses...' : 'Simpan Barang Masuk'}
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="bg-white dark:bg-[#111c2e] rounded-xl border border-slate-200/90 dark:border-slate-800 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/60 dark:bg-slate-900/40">
                        <div>
                            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">History Barang Masuk</h3>
                            <p className="text-[11px] text-slate-500">Laporan harian logistik gudang</p>
                        </div>
                        <div className="flex items-center gap-2">
                            <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />
                            <button onClick={fetchHistory} className="size-9 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-lg flex items-center justify-center hover:text-blue-600">
                                <FiRefreshCw size={14} className={loadingHistory ? 'animate-spin' : ''} />
                            </button>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        {loadingHistory ? (
                            <div className="py-16 text-center text-slate-400">
                                <div className="size-7 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                                <p className="text-xs font-semibold uppercase">Menarik Riwayat...</p>
                            </div>
                        ) : purchaseHistory.length === 0 ? (
                            <div className="py-16 text-center text-slate-400">
                                <FiClock size={34} className="mx-auto mb-2 opacity-30" />
                                <p className="text-xs font-semibold uppercase">Belum ada transaksi pembelian</p>
                            </div>
                        ) : viewMode === 'card' ? (
                            <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                                {purchaseHistory.map(h => (
                                    <div
                                        key={h.id}
                                        className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2.5 hover:border-blue-400/70 dark:hover:border-blue-500/50 transition-colors"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 tabular-nums block">{h.invoice_no}</span>
                                                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase truncate mt-0.5">{h.supplier_name || 'Vendor Umum'}</h4>
                                            </div>
                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${h.payment_status === 'lunas' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400'}`}>
                                                {h.payment_status}
                                            </span>
                                        </div>
                                        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
                                            <div>
                                                <p className="text-[10px] text-slate-400 tabular-nums">{new Date(h.date).toLocaleDateString('id-ID', { dateStyle: 'medium' })}</p>
                                                <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">{formatRupiah(h.total_amount)}</p>
                                            </div>
                                            <div className="inline-flex items-center gap-1">
                                                <button onClick={() => handleViewPurchase(h.id)} className="h-7 px-2.5 rounded-md flex items-center gap-1 text-[11px] font-semibold text-blue-600 bg-blue-50 dark:bg-blue-500/10 hover:bg-blue-100 dark:hover:bg-blue-500/20" title="Detail Faktur">
                                                    <FiEye size={13} /> Detail
                                                </button>
                                                <button onClick={() => handleDeletePurchase(h)} className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10" title="Hapus">
                                                    <FiTrash2 size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                        <th className="py-2.5 px-3">No. Invoice</th>
                                        <th className="py-2.5 px-3">Supplier</th>
                                        <th className="py-2.5 px-3">Tanggal</th>
                                        <th className="py-2.5 px-3">Status</th>
                                        <th className="py-2.5 px-3 text-right">Total</th>
                                        <th className="py-2.5 px-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                                    {purchaseHistory.map(h => (
                                        <tr key={h.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                            <td className="py-2 px-3 font-semibold text-blue-600 dark:text-blue-400 tabular-nums">{h.invoice_no}</td>
                                            <td className="py-2 px-3 font-bold text-slate-900 dark:text-white uppercase">{h.supplier_name || 'Vendor Umum'}</td>
                                            <td className="py-2 px-3 text-slate-600 dark:text-slate-300 tabular-nums">{new Date(h.date).toLocaleDateString('id-ID', { dateStyle: 'medium' })}</td>
                                            <td className="py-2 px-3">
                                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${h.payment_status === 'lunas' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400'}`}>
                                                    {h.payment_status}
                                                </span>
                                            </td>
                                            <td className="py-2 px-3 text-right font-bold tabular-nums text-slate-900 dark:text-white">{formatRupiah(h.total_amount)}</td>
                                            <td className="py-2 px-3 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1">
                                                    <button onClick={() => handleViewPurchase(h.id)} className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10" title="Detail Faktur">
                                                        <FiEye size={14} />
                                                    </button>
                                                    <button onClick={() => handleDeletePurchase(h)} className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10" title="Hapus">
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
                </div>
            )}

            {/* Low Stock Side Panel */}
            {showLowStock && (
                <div className="fixed inset-0 z-[1000] flex justify-end">
                    <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={() => setShowLowStock(false)} />
                    <div className="relative w-full max-w-md h-full bg-white dark:bg-[#111c2e] shadow-2xl flex flex-col">
                        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-rose-600 text-white">
                            <div className="flex items-center gap-2.5">
                                <FiAlertTriangle size={18} />
                                <div>
                                    <h3 className="text-sm font-bold uppercase">Stok Kritis ({lowStockItems.length})</h3>
                                    <p className="text-rose-100 text-[11px]">Item di bawah batas stok minimum</p>
                                </div>
                            </div>
                            <button onClick={() => setShowLowStock(false)} className="p-1.5 bg-white/15 hover:bg-white/25 rounded-lg">
                                <FiX size={16} />
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
                            {lowStockItems.map(item => (
                                <div key={`${item.type}-${item.id}`} className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                    <div className="min-w-0 flex-1">
                                        <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate uppercase">{item.name}</h4>
                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                            Sisa: <strong className="text-rose-600">{item.stock} {item.unit}</strong> • Min: {item.minStock}
                                        </p>
                                    </div>
                                    <button onClick={() => { handleAddItem(item); setShowLowStock(false); }} className="size-8 rounded-lg bg-blue-600 text-white flex items-center justify-center hover:bg-blue-700 shrink-0">
                                        <FiPlus size={16} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Detail Modal */}
            {viewDetail && (
                <div className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setViewDetail(null)}>
                    <div className="bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{viewDetail.invoice_no}</h3>
                                <p className="text-[11px] text-slate-400">ID: {viewDetail.id}</p>
                            </div>
                            <button onClick={() => setViewDetail(null)} className="p-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200">
                                <FiX size={16} />
                            </button>
                        </div>
                        <div className="p-5 space-y-4">
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                                <div>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase">Supplier</p>
                                    <p className="font-bold text-slate-800 dark:text-slate-200">{viewDetail.supplier_name || 'Umum'}</p>
                                </div>
                                <div>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase">Tanggal</p>
                                    <p className="font-bold text-slate-800 dark:text-slate-200">{viewDetail.date ? new Date(viewDetail.date).toLocaleDateString('id-ID') : '-'}</p>
                                </div>
                                <div>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase">Total</p>
                                    <p className="font-bold text-blue-600 tabular-nums">{formatRupiah(viewDetail.total_amount)}</p>
                                </div>
                                <div>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase">Status</p>
                                    <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${viewDetail.payment_status === 'lunas' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                                        {viewDetail.payment_status === 'lunas' ? 'Lunas' : 'Hutang'}
                                    </span>
                                </div>
                            </div>
                            <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                                <table className="w-full text-xs">
                                    <thead>
                                        <tr className="bg-slate-50 dark:bg-slate-900 text-[11px] font-bold text-slate-500 uppercase">
                                            <th className="py-2 px-3 text-left">Nama</th>
                                            <th className="py-2 px-3 text-center">Qty</th>
                                            <th className="py-2 px-3 text-right">Harga</th>
                                            <th className="py-2 px-3 text-right">Subtotal</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {(viewDetail.items || []).map((item, idx) => (
                                            <tr key={idx}>
                                                <td className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-200">{item.item_name}</td>
                                                <td className="py-2 px-3 text-center tabular-nums">{item.qty}</td>
                                                <td className="py-2 px-3 text-right tabular-nums text-slate-500">{formatRupiah(item.unit_cost)}</td>
                                                <td className="py-2 px-3 text-right tabular-nums font-bold text-slate-900 dark:text-white">{formatRupiah(item.subtotal)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {toastMsg && <Toast {...toastMsg} onClose={() => setToastMsg(null)} />}
        </div>
    );
}
