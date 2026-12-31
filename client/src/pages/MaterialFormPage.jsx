import { useState, useCallback, useEffect } from 'react';
import api from '../services/api';
import { FiCheck, FiX, FiSave, FiPrinter, FiPlus, FiArrowLeft, FiBox, FiLayers, FiTag, FiDollarSign, FiPercent, FiMapPin, FiTruck, FiChevronRight, FiAlertCircle } from 'react-icons/fi';

import Modal from '../components/Modal';
import { formatRupiah as fmt } from '../utils';

const Toast = ({ msg, type, onClose }) => (
    <div
        className={`fixed bottom-8 right-8 z-[9999] flex items-center gap-3 px-6 py-4 rounded-2xl shadow-2xl backdrop-blur-xl border ${type === 'error' ? 'bg-rose-500/90 border-rose-400 text-white' :
            type === 'warn' ? 'bg-amber-500/90 border-amber-400 text-white' :
                'bg-emerald-600/90 border-emerald-400 text-white'
            }`}
    >
        <div className="text-xl">
            {type === 'error' ? <FiAlertCircle /> : type === 'warn' ? <FiAlertCircle /> : <FiCheck />}
        </div>
        <div className="font-bold text-sm tracking-wide">{msg}</div>
        <button onClick={onClose} className="ml-2 p-1 hover:bg-white/20 rounded-lg transition-colors">
            <FiX />
        </button>
    </div>
);

export default function MaterialFormPage({ onNavigate, pageState, material, storeSettings }) {
    const initial = material || pageState?.material || null;
    const [form, setForm] = useState({
        nama_bahan: initial?.nama_bahan || '',
        kategori: initial?.kategori || '',
        satuan: initial?.satuan || '',
        stok_saat_ini: initial?.stok_saat_ini || '',
        stok_minimum: initial?.stok_minimum || '',
        lokasi_rak: initial?.lokasi_rak || '',
        harga_modal: initial?.harga_modal || '',
        harga_jual: initial?.harga_jual || '',
        supplier_id: initial?.supplier_id || '',
        barcode: initial?.barcode || 'SKU-' + Date.now().toString().slice(-6),
        autoBarcode: !initial?.barcode,
        margin_persen: ''
    });
    const [saving, setSaving] = useState(false);
    const [toastMsg, setToastMsg] = useState(null);
    const [kategoriOptions, setKategoriOptions] = useState(["digital", "offset", "atk", "finishing"]);
    const [satuanOptions, setSatuanOptions] = useState(["lembar", "roll", "m2", "pcs", "box"]);
    const [suppliers, setSuppliers] = useState([]);
    const [promptModal, setPromptModal] = useState({ isOpen: false, type: '', title: '', value: '' });

    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const handlePrintLabel = () => {
        if (!form.nama_bahan || !form.barcode) {
            setToastMsg({ msg: 'Lengkapi nama bahan dan barcode/SKU terlebih dahulu!', type: 'warn' });
            setTimeout(() => setToastMsg(null), 4000);
            return;
        }

        const windowPrint = window.open('', '', 'width=900,height=1100');
        const codeData = form.barcode;
        const codeDisplay = `*${codeData}*`;
        
        const labelsHtml = `
            <div class="label-card">
                <div class="store-name">${storeSettings?.name || 'ABADI JAYA'}</div>
                <div class="product-name">${form.nama_bahan}</div>
                <div class="price">${fmt(form.harga_jual)}</div>
                <div class="barcode">${codeDisplay}</div>
                <div class="sku">${codeData}</div>
            </div>
        `;

        windowPrint.document.write(`
            <html>
                <head>
                    <title>Cetak Label Produk</title>
                    <link href="https://fonts.googleapis.com/css2?family=Libre+Barcode+39&family=Inter:wght@400;700;900&display=swap" rel="stylesheet">
                    <style>
                        body { margin: 0; padding: 0; font-family: 'Inter', sans-serif; background: white; }
                        .print-container { 
                            display: flex;
                            flex-direction: column;
                            width: 50mm;
                            margin: 0 auto;
                        }
                        .label-card { 
                            width: 50mm; 
                            height: 30mm; 
                            border: 0.1mm dashed #ccc; 
                            padding: 2mm;
                            display: flex;
                            flex-direction: column;
                            justify-content: center;
                            align-items: center;
                            text-align: center;
                            page-break-inside: avoid;
                            box-sizing: border-box;
                            overflow: hidden;
                            background: white;
                        }
                        .store-name { font-size: 6px; font-weight: 900; color: #64748b; margin-bottom: 1px; text-transform: uppercase; white-space: nowrap; }
                        .product-name { font-size: 8px; font-weight: 800; margin-bottom: 1px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.1; color: #000; }
                        .price { font-size: 10px; font-weight: 900; color: #000; margin-bottom: 2px; }
                        .barcode { font-family: 'Libre Barcode 39'; font-size: 30px; margin: 0; line-height: 1; color: black; }
                        .sku { font-size: 6px; font-weight: bold; color: #64748b; margin-top: 1px; }
                        @media print {
                            @page { size: 50mm 30mm; margin: 0; }
                            body { -webkit-print-color-adjust: exact; }
                            .print-container { width: auto; margin: 0; }
                        }
                    </style>
                </head>
                <body>
                    <div class="print-container">
                        ${labelsHtml}
                    </div>
                    <script>
                        window.onload = () => {
                            setTimeout(() => {
                                window.print();
                                window.close();
                            }, 1000);
                        };
                    </script>
                </body>
            </html>
        `);
        windowPrint.document.close();
    };

    const toast = useCallback((msg, type = 'success') => {
        setToastMsg({ msg, type });
        setTimeout(() => setToastMsg(null), 4000);
    }, []);

    useEffect(() => {
        api.get('/settings/master')
            .then(res => {
                if (res.data?.kategori_bahan) setKategoriOptions(res.data.kategori_bahan);
                if (res.data?.satuan_unit) setSatuanOptions(res.data.satuan_unit);
            })
            .catch(err => console.error("Failed to load master data", err));

        api.get('/suppliers')
            .then(res => setSuppliers(res.data?.data || []))
            .catch(err => console.error("Failed to load suppliers", err));

        if (form.harga_modal && form.harga_jual) {
            const hpp = parseFloat(form.harga_modal);
            const hj = parseFloat(form.harga_jual);
            if (hpp > 0 && hj > hpp) {
                const margin = ((hj - hpp) / hpp) * 100;
                setForm(f => ({ ...f, margin_persen: margin.toFixed(2).replace(/\.00$/, '') }));
            }
        }
    }, []);

    const handleHargaModalChange = (e) => {
        const val = e.target.value;
        set('harga_modal', val);
        const hpp = parseFloat(val) || 0;
        const mp = parseFloat(form.margin_persen) || 0;
        if (hpp > 0 && mp > 0) {
            set('harga_jual', Math.round(hpp + (hpp * mp / 100)));
        }
    };

    const handleMarginChange = (e) => {
        const val = e.target.value;
        set('margin_persen', val);
        const hpp = parseFloat(form.harga_modal) || 0;
        const mp = parseFloat(val) || 0;
        if (hpp > 0) {
            set('harga_jual', Math.round(hpp + (hpp * mp / 100)));
        }
    };

    const handleHargaJualChange = (e) => {
        const val = e.target.value;
        set('harga_jual', val);
        const hpp = parseFloat(form.harga_modal) || 0;
        const hj = parseFloat(val) || 0;
        if (hpp > 0 && hj >= hpp) {
            const margin = ((hj - hpp) / hpp) * 100;
            set('margin_persen', margin.toFixed(2).replace(/\.00$/, ''));
        } else if (hj < hpp) {
            set('margin_persen', 0);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.nama_bahan.trim()) return toast('Nama bahan wajib diisi', 'warn');
        if (!form.kategori) return toast('Pilih kategori bahan', 'warn');
        if (!form.satuan) return toast('Pilih satuan bahan', 'warn');

        setSaving(true);
        try {
            const payload = {
                ...form,
                harga_modal: form.harga_modal || 0,
                harga_jual: form.harga_jual || 0,
                stok_saat_ini: form.stok_saat_ini || 0,
                stok_minimum: form.stok_minimum || 0,
                is_active: initial?.is_active !== undefined ? initial.is_active : 1
            };
            if (initial) {
                await api.put(`/materials/${initial.id}`, payload);
                toast('Data bahan berhasil diperbarui.');
            } else {
                await api.post('/materials', payload);
                toast('Bahan baru berhasil ditambahkan ke inventaris.');
            }
            setTimeout(() => onNavigate('stok-bahan'), 1200);
        } catch (err) {
            toast(err.response?.data?.message || 'Gagal menyimpan data ke database', 'error');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-5xl mx-auto">
            {toastMsg && (
                <div className={`fixed bottom-5 right-5 z-[9999] px-4 py-2.5 rounded-lg font-semibold shadow-lg flex items-center gap-2 text-white text-xs ${toastMsg.type === 'error' ? 'bg-rose-600' : 'bg-emerald-600'}`}>
                    <span>{toastMsg.msg}</span>
                    <button onClick={() => setToastMsg(null)} className="p-0.5 hover:bg-white/20 rounded"><FiX size={13} /></button>
                </div>
            )}

            <div className="bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <button
                        type="button"
                        onClick={() => onNavigate('stok-bahan')}
                        className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-blue-600 flex items-center justify-center shrink-0"
                    >
                        <FiArrowLeft size={15} />
                    </button>
                    <div className="min-w-0">
                        <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                            {initial ? `Edit Bahan: ${initial.nama_bahan}` : 'Tambah Bahan Baru'}
                        </h1>
                        <p className="text-[11px] text-slate-400">Inventaris &amp; Penetapan Harga Bahan Cetak</p>
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={() => onNavigate('stok-bahan')}
                        className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                        Batal
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={saving}
                        className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                    >
                        <FiSave size={14} /> {saving ? 'Menyimpan...' : 'Simpan Data'}
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
                <div className="lg:col-span-2 space-y-4">
                    <section className="p-4 bg-white dark:bg-[#111c2e] rounded-xl border border-slate-200/90 dark:border-slate-800 space-y-3">
                        <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                            <FiBox size={15} className="text-blue-600" />
                            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">Identitas Bahan</h2>
                        </div>

                        <div className="space-y-1">
                            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Nama Bahan *</label>
                            <input
                                type="text"
                                value={form.nama_bahan}
                                onChange={e => set('nama_bahan', e.target.value)}
                                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:border-blue-500 outline-none text-xs font-semibold dark:text-white"
                                placeholder="Contoh: Art Paper 260gr High Gloss"
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Kategori</label>
                                <select
                                    value={form.kategori}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        if (val === 'NEW') {
                                            setPromptModal({ isOpen: true, type: 'kategori', title: 'Tambah Kategori Baru', value: '' });
                                            set('kategori', '');
                                        } else {
                                            set('kategori', val);
                                        }
                                    }}
                                    className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:border-blue-500 outline-none text-xs font-semibold dark:text-white"
                                >
                                    <option value="">Pilih Kategori</option>
                                    {kategoriOptions.map(opt => (
                                        <option key={opt} value={opt}>{opt.toUpperCase()}</option>
                                    ))}
                                    <option value="NEW" className="font-bold text-blue-600">+ Tambah Baru</option>
                                </select>
                            </div>
                            <div className="space-y-1">
                                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Satuan Dasar</label>
                                <select
                                    value={form.satuan}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        if (val === 'NEW') {
                                            setPromptModal({ isOpen: true, type: 'satuan', title: 'Tambah Satuan Baru', value: '' });
                                            set('satuan', '');
                                        } else {
                                            set('satuan', val);
                                        }
                                    }}
                                    className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:border-blue-500 outline-none text-xs font-semibold dark:text-white"
                                >
                                    <option value="">Pilih Satuan</option>
                                    {satuanOptions.map(opt => (
                                        <option key={opt} value={opt}>{opt.toUpperCase()}</option>
                                    ))}
                                    <option value="NEW" className="font-bold text-blue-600">+ Tambah Baru</option>
                                </select>
                            </div>
                        </div>
                    </section>

                    <section className="p-4 bg-white dark:bg-[#111c2e] rounded-xl border border-slate-200/90 dark:border-slate-800 space-y-3">
                        <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                            <FiMapPin size={15} className="text-amber-600" />
                            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">Stok &amp; Penempatan</h2>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Stok Awal Saat Ini</label>
                                <input
                                    type="number"
                                    value={form.stok_saat_ini}
                                    onChange={e => set('stok_saat_ini', e.target.value)}
                                    className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:border-amber-500 outline-none text-xs font-semibold dark:text-white"
                                    placeholder="0"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Stok Minimum (Warning)</label>
                                <input
                                    type="number"
                                    value={form.stok_minimum}
                                    onChange={e => set('stok_minimum', e.target.value)}
                                    className="w-full h-9 px-3 rounded-lg bg-rose-50/40 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 focus:border-rose-500 outline-none text-xs font-semibold dark:text-white"
                                    placeholder="5"
                                />
                            </div>
                            <div className="sm:col-span-2 space-y-1">
                                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Lokasi Penyimpanan / Rak</label>
                                <input
                                    type="text"
                                    value={form.lokasi_rak}
                                    onChange={e => set('lokasi_rak', e.target.value)}
                                    className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:border-amber-500 outline-none text-xs font-semibold dark:text-white"
                                    placeholder="Contoh: Lantai 2, Rak Kertas B-1"
                                />
                            </div>
                        </div>
                    </section>

                    <section className="p-4 bg-white dark:bg-[#111c2e] rounded-xl border border-slate-200/90 dark:border-slate-800 space-y-3">
                        <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                            <FiDollarSign size={15} className="text-emerald-600" />
                            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">Finansial &amp; Pricing</h2>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="space-y-1">
                                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Harga Modal</label>
                                <div className="relative">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">Rp</span>
                                    <input
                                        type="number"
                                        value={form.harga_modal}
                                        onChange={handleHargaModalChange}
                                        className="w-full h-9 pl-9 pr-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:border-emerald-500 font-bold text-xs dark:text-white outline-none"
                                        placeholder="0"
                                    />
                                </div>
                            </div>
                            <div className="space-y-1">
                                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Margin Profit (%)</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    value={form.margin_persen}
                                    onChange={handleMarginChange}
                                    className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:border-emerald-500 font-bold text-xs dark:text-white outline-none"
                                    placeholder="50"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="block text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Harga Jual Retail</label>
                                <div className="relative">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald-500">Rp</span>
                                    <input
                                        type="number"
                                        value={form.harga_jual}
                                        onChange={handleHargaJualChange}
                                        className="w-full h-9 pl-9 pr-3 rounded-lg bg-emerald-50/50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 focus:border-emerald-500 font-bold text-xs dark:text-white outline-none"
                                        placeholder="0"
                                    />
                                </div>
                            </div>
                            <div className="sm:col-span-3 space-y-1">
                                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Partner Supplier / Pemasok</label>
                                <select
                                    value={form.supplier_id}
                                    onChange={e => {
                                        const val = e.target.value;
                                        if (val === 'NEW') {
                                            setPromptModal({ isOpen: true, type: 'supplier', title: 'Tambah Pemasok Baru', value: '' });
                                            set('supplier_id', '');
                                        } else {
                                            set('supplier_id', val);
                                        }
                                    }}
                                    className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:border-emerald-500 outline-none text-xs font-semibold dark:text-white"
                                >
                                    <option value="">Pilih Pemasok Utama</option>
                                    {suppliers.map(s => (
                                        <option key={s.id} value={s.id}>{s.name}</option>
                                    ))}
                                    <option value="NEW" className="font-bold text-emerald-600">+ Tambah Pemasok Baru</option>
                                </select>
                            </div>
                        </div>
                    </section>
                </div>

                <div className="space-y-4">
                    <section className="bg-white dark:bg-slate-900 rounded-xl p-4 text-slate-800 dark:text-white border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Auto SKU</span>
                            <button
                                type="button"
                                onClick={() => set('autoBarcode', !form.autoBarcode)}
                                className={`w-10 h-5 rounded-full relative transition-colors ${form.autoBarcode ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-700'}`}
                            >
                                <span className={`block size-3.5 bg-white rounded-full absolute top-0.5 transition-all ${form.autoBarcode ? 'left-5.5' : 'left-1'}`} />
                            </button>
                        </div>

                        <div className="bg-slate-50 dark:bg-slate-950 p-3.5 rounded-lg text-center border border-slate-100 dark:border-slate-800">
                            <div className="w-full h-9 flex gap-0.5 items-end overflow-hidden px-2">
                                {Array.from({ length: 40 }).map((_, i) => (
                                    <div
                                        key={i}
                                        className={`h-full ${i % 3 === 0 ? 'bg-slate-800' : i % 7 === 1 ? 'bg-transparent' : 'bg-slate-600'} ${[0, 5, 12, 18, 25, 32].includes(i) ? 'flex-1' : 'w-[1px]'}`}
                                    />
                                ))}
                            </div>
                            <span className="text-xs font-bold tracking-widest text-slate-800 mt-1.5 block tabular-nums">{form.barcode || 'SKU-NONE'}</span>
                        </div>

                        <input
                            type="text"
                            readOnly={form.autoBarcode}
                            value={form.barcode}
                            onChange={e => set('barcode', e.target.value)}
                            className={`w-full h-9 px-3 rounded-lg text-center font-bold text-xs tracking-wider ${form.autoBarcode ? 'bg-slate-800/60 text-slate-400' : 'bg-slate-800 text-white border border-slate-700'} outline-none`}
                            placeholder="INPUT SKU MANUAL"
                        />
                        <button
                            type="button"
                            onClick={handlePrintLabel}
                            className="w-full h-9 flex items-center justify-center gap-1.5 bg-white/10 hover:bg-white/20 rounded-lg font-bold text-xs transition-colors"
                        >
                            <FiPrinter size={14} /> Cetak Label Barcode
                        </button>
                    </section>

                    <section className="p-4 bg-blue-600 rounded-xl text-white space-y-3">
                        <h3 className="text-[11px] font-bold uppercase tracking-wider opacity-80">Kartu Ringkasan</h3>
                        <div>
                            <p className="text-[10px] uppercase opacity-75">Estimasi Margin</p>
                            <span className="text-3xl font-bold tabular-nums">{form.margin_persen || '0'}%</span>
                        </div>
                        <div className="pt-3 border-t border-white/15 flex justify-between items-center text-xs">
                            <div>
                                <p className="text-[10px] uppercase opacity-75">Harga Jual</p>
                                <p className="text-base font-bold tabular-nums">{fmt(form.harga_jual)}</p>
                            </div>
                            <div className="text-right">
                                <p className="text-[10px] uppercase opacity-75">Profit/Unit</p>
                                <p className="text-base font-bold text-emerald-200 tabular-nums">
                                    +{fmt((parseFloat(form.harga_jual) || 0) - (parseFloat(form.harga_modal) || 0))}
                                </p>
                            </div>
                        </div>
                    </section>
                </div>
            </div>

            <Modal
                isOpen={promptModal.isOpen}
                onClose={() => setPromptModal({ ...promptModal, isOpen: false })}
                title={promptModal.title}
                footer={
                    <>
                        <button type="button" className="h-9 px-4 rounded-lg font-bold text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300" onClick={() => setPromptModal({ ...promptModal, isOpen: false })}>Batal</button>
                        <button type="button" id="save-prompt-btn" className="h-9 px-4 rounded-lg font-bold text-xs bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5" onClick={async () => {
                            const clean = promptModal.value.trim();
                            if (clean) {
                                try {
                                    if (promptModal.type === 'kategori') {
                                        await api.post('/settings/master', { type: 'kategori_bahan', value: clean });
                                        if (!kategoriOptions.includes(clean)) setKategoriOptions([...kategoriOptions, clean]);
                                        set('kategori', clean);
                                        toast('Kategori berhasil ditambahkan!');
                                    } else if (promptModal.type === 'satuan') {
                                        await api.post('/settings/master', { type: 'satuan_unit', value: clean });
                                        if (!satuanOptions.includes(clean)) setSatuanOptions([...satuanOptions, clean]);
                                        set('satuan', clean);
                                        toast('Satuan berhasil ditambahkan!');
                                    } else if (promptModal.type === 'supplier') {
                                        const res = await api.post('/suppliers', { name: clean });
                                        if (res.data?.data) {
                                            setSuppliers([res.data.data, ...suppliers]);
                                            set('supplier_id', res.data.data.id);
                                            toast('Pemasok berhasil ditambahkan!');
                                        }
                                    }
                                } catch {
                                    toast(`Gagal menambahkan ${promptModal.type}`, 'error');
                                }
                            }
                            setPromptModal({ ...promptModal, isOpen: false });
                        }}>
                            <FiCheck size={14} /> Simpan Data
                        </button>
                    </>
                }
            >
                <div className="space-y-2">
                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                        Nama {promptModal.type === 'satuan' ? 'Satuan' : promptModal.type === 'supplier' ? 'Pemasok/Supplier' : 'Kategori'}
                    </label>
                    <input
                        type="text"
                        className="w-full h-9 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 outline-none focus:border-blue-500 font-semibold text-xs dark:text-white"
                        placeholder={`Ketik ${promptModal.type === 'satuan' ? 'satuan' : promptModal.type === 'supplier' ? 'nama pemasok' : 'kategori'} baru...`}
                        value={promptModal.value}
                        onChange={e => setPromptModal({ ...promptModal, value: e.target.value })}
                        onKeyDown={e => { if (e.key === 'Enter') { document.getElementById('save-prompt-btn')?.click(); } }}
                        autoFocus
                    />
                </div>
            </Modal>
        </div>
    );
}
