import { useState, useMemo, useEffect, useRef } from 'react';
import api from '../services/api';
import { formatRupiah } from '../utils';
import Modal from '../components/Modal';
import PageHeader from '../components/ui/PageHeader';
import StatStrip from '../components/ui/StatStrip';
import DataToolbar from '../components/ui/DataToolbar';
import CompactPagination from '../components/ui/CompactPagination';
import ViewModeToggle from '../components/ui/ViewModeToggle';
import {
    FiPackage,
    FiPlus,
    FiEdit,
    FiTrash2,
    FiAlertTriangle,
    FiSave,
    FiX,
    FiBox,
    FiLayers,
    FiDollarSign,
    FiPenTool,
    FiBookOpen,
    FiFolder,
    FiPaperclip,
    FiDroplet,
    FiFileText,
    FiPrinter,
    FiImage,
    FiCpu,
    FiTag,
    FiAlertCircle,
    FiInfo,
    FiRefreshCw,
    FiClock,
    FiCheck,
    FiUpload,
    FiSend,
    FiTool
} from 'react-icons/fi';
import Swal from 'sweetalert2';
import StockOpnameModal from '../components/StockOpnameModal';

function ProductThumb({ image, name, fallbackIcon }) {
    const [failed, setFailed] = useState(false);
    if (!image || failed) {
        return (
            <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400 shrink-0">
                {fallbackIcon}
            </div>
        );
    }
    const src = image.startsWith('http') || image.startsWith('data:')
        ? image
        : `http://${window.location.hostname}:5001${image.startsWith('/') ? '' : '/'}${image}`;
    return (
        <div className="size-8 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100 dark:bg-slate-800">
            <img
                src={src}
                alt={name}
                className="w-full h-full object-cover"
                onError={() => setFailed(true)}
            />
        </div>
    );
}

const emptyForm = { code: '', name: '', categoryId: '', buyPrice: '', sellPrice: '', stock: '', minStock: '', unit: 'pcs', type: 'barang', emoji: '📦', image: '', materialId: '', materialQty: 1 };

const CAT_ICONS = {
    c1: <FiPenTool size={18} />,
    c2: <FiBookOpen size={18} />,
    c3: <FiFolder size={18} />,
    c4: <FiPaperclip size={18} />,
    c5: <FiDroplet size={18} />,
    c6: <FiFileText size={18} />,
    c7: <FiPrinter size={18} />,
    c8: <FiImage size={18} />,
    c9: <FiCpu size={18} />,
};

const CAT_ICON_SMALL = {
    c1: <FiPenTool size={12} />,
    c2: <FiBookOpen size={12} />,
    c3: <FiFolder size={12} />,
    c4: <FiPaperclip size={12} />,
    c5: <FiDroplet size={12} />,
    c6: <FiFileText size={12} />,
    c7: <FiPrinter size={12} />,
    c8: <FiImage size={12} />,
    c9: <FiCpu size={12} />,
};

export default function InventoryPage({ onNavigate, storeSettings }) {
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [materials, setMaterials] = useState([]);
    const [opnameTarget, setOpnameTarget] = useState(null);
    const [unitOptions, setUnitOptions] = useState(() => {
        const saved = localStorage.getItem('custom_units');
        const parsed = saved ? JSON.parse(saved) : [];
        return parsed.length > 0 ? parsed : ['pcs', 'box', 'rim', 'roll', 'lembar', 'kg', 'liter', 'set'];
    });
    const [promptModal, setPromptModal] = useState({ isOpen: false, type: '', title: '', value: '' });
    const [search, setSearch] = useState('');
    const [filterCat, setFilterCat] = useState('all');
    const [filterType, setFilterType] = useState('all'); // 'all' | 'barang' | 'jasa'
    const [sortBy, setSortBy] = useState('latest');
    const [showModal, setShowModal] = useState(false);
    const [editItem, setEditItem] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [page, setPage] = useState(1);
    const [viewMode, setViewMode] = useState('card');
    const [selectedItems, setSelectedItems] = useState([]); // Array of IDs
    const [showPrintModal, setShowPrintModal] = useState(false);
    const [salesName, setSalesName] = useState('Sales Admin');
    const [selectedQuantities, setSelectedQuantities] = useState({}); // { productId: qty }
    const [showLabelModal, setShowLabelModal] = useState(false);
    const [selectedLabelItem, setSelectedLabelItem] = useState(null);
    const [labelQty, setLabelQty] = useState(1);
    const [useCutLines, setUseCutLines] = useState(true);
    const [labelPaperSize, setLabelPaperSize] = useState('thermal'); // 'thermal' or 'a4'
    const [labelType, setLabelType] = useState('barcode'); // 'barcode' or 'qrcode'
    const printRef = useRef();
    const labelPrintRef = useRef();
    const PER_PAGE = 15;

    const reload = async () => {
        try {
            const [prodRes, catRes, matRes] = await Promise.all([
                api.get('/products'),
                api.get('/products/categories'),
                api.get('/materials').catch(() => ({ data: [] }))
            ]);
            setProducts(prodRes.data || []);
            setCategories(catRes.data || []);
            setMaterials(matRes.data || []);
        } catch (e) {
            console.error('Failed to load inventory', e);
        }
    };

    useEffect(() => {
        const initReload = async () => {
            await reload();
        };
        initReload();
    }, []);

    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const filtered = useMemo(() => {
        const q = search.toLowerCase();
        const res = products.filter(p => {
            const matchSearch = !q || (p.name || '').toLowerCase().includes(q) || (p.code || '').toLowerCase().includes(q);
            const matchCat = filterCat === 'all' || p.categoryId === filterCat;
            const matchType = filterType === 'all' || (filterType === 'jasa' ? p.type === 'jasa' : p.type !== 'jasa');
            return matchSearch && matchCat && matchType;
        });

        return res.sort((a, b) => {
            if (sortBy === 'latest') {
                return (b.id || '').localeCompare(a.id || '');
            }
            if (sortBy === 'name_asc') {
                return (a.name || '').localeCompare(b.name || '');
            }
            if (sortBy === 'name_desc') {
                return (b.name || '').localeCompare(a.name || '');
            }
            if (sortBy === 'stock_low') {
                return (a.stock || 0) - (b.stock || 0);
            }
            if (sortBy === 'stock_high') {
                return (b.stock || 0) - (a.stock || 0);
            }
            if (sortBy === 'price_low') {
                return (a.sellPrice || 0) - (b.sellPrice || 0);
            }
            if (sortBy === 'price_high') {
                return (b.sellPrice || 0) - (a.sellPrice || 0);
            }
            return 0;
        });
    }, [products, search, filterCat, filterType, sortBy]);

    const totalPages = Math.ceil(filtered.length / PER_PAGE);
    const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

    const handleSearch = (v) => { setSearch(v); setPage(1); };
    const handleFilter = (v) => { setFilterCat(v); setPage(1); };

    const lowStockCount = products.filter(p => p.type !== 'jasa' && p.stock <= (p.minStock || 0) && (p.minStock || 0) > 0).length;
    const totalValue = products.reduce((s, p) => s + (p.sellPrice || 0) * (p.type === 'jasa' ? 0 : (p.stock || 0)), 0);
    const catCount = [...new Set(products.map(p => p.categoryId))].length;

    const openAdd = () => { setEditItem(null); setForm(emptyForm); setShowModal(true); };
    const openEdit = (p) => { 
        setEditItem(p); 
        setForm({ 
            ...p, 
            type: p.type || 'barang', 
            buyPrice: p.buyPrice || '', 
            sellPrice: p.sellPrice || '', 
            stock: p.stock || '', 
            minStock: p.minStock || '',
            materialId: p.materialId || p.material_id || '',
            materialQty: p.materialQty || p.material_qty || 1
        }); 
        setShowModal(true); 
    };

    const handleSave = async () => {
        if (!form.name.trim()) {
            Swal.fire({ icon: 'warning', title: 'Data Tidak Lengkap', text: 'Nama barang / jasa wajib diisi!', confirmButtonColor: '#3b82f6' });
            return;
        }

        const formData = new FormData();
        formData.append('name', form.name);
        formData.append('code', form.code || ('PRD-' + Date.now().toString(36).toUpperCase()));
        formData.append('categoryId', form.categoryId || '');
        formData.append('buyPrice', Number(form.buyPrice) || 0);
        formData.append('sellPrice', Number(form.sellPrice) || 0);
        formData.append('stock', form.type === 'jasa' ? 999999 : (Number(form.stock) || 0));
        formData.append('minStock', form.type === 'jasa' ? 0 : (Number(form.minStock) || 0));
        formData.append('unit', form.unit || (form.type === 'jasa' ? 'lbr' : 'pcs'));
        formData.append('type', form.type || 'barang');
        formData.append('emoji', form.emoji || (form.type === 'jasa' ? '🛠️' : '📦'));
        formData.append('materialId', form.materialId || '');
        formData.append('materialQty', form.materialQty || 1);

        if (form.image instanceof File) {
            formData.append('image', form.image);
        }

        try {
            if (editItem) {
                await api.put(`/products/${editItem.id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
            } else {
                await api.post('/products', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
            }
            setShowModal(false);
            setSortBy('latest');
            setPage(1);
            Swal.fire({
                icon: 'success',
                title: 'Berhasil!',
                text: `${form.type === 'jasa' ? 'Layanan Jasa' : 'Barang ATK'} telah ${editItem ? 'diperbarui' : 'ditambahkan'}.`,
                timer: 1500,
                showConfirmButton: false
            });
            reload();
        } catch (e) {
            Swal.fire({ icon: 'error', title: 'Gagal Menyimpan', text: e.response?.data?.message || e.message, confirmButtonColor: '#ef4444' });
        }
    };

    const handleImportExcel = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        try {
            // Ensure XLSX is loaded
            if (!window.XLSX) {
                Swal.fire({ title: 'Menyiapkan modul...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
                const script = document.createElement('script');
                script.src = 'https://cdn.sheetjs.com/xlsx-latest/package/dist/xlsx.full.min.js';
                document.head.appendChild(script);
                await new Promise(resolve => script.onload = resolve);
                Swal.close();
            }

            const reader = new FileReader();
            reader.onload = async (evt) => {
                try {
                    const bstr = evt.target.result;
                    const wb = window.XLSX.read(bstr, { type: 'binary' });
                    const wsname = wb.SheetNames[0];
                    const ws = wb.Sheets[wsname];
                    const data = window.XLSX.utils.sheet_to_json(ws);

                    if (data.length === 0) return Swal.fire('Gagal', 'File Excel kosong atau format tidak sesuai', 'error');

                    // Map Excel columns to our fields
                    const items = data.map(row => ({
                        code: row.Kode || row.kode || row.Code || row.code || '',
                        name: row.Nama || row.nama || row.Name || row.name || '',
                        category: row.Kategori || row.kategori || row.Category || row.category || '',
                        buyPrice: row['Harga Beli'] || row.harga_beli || row.buyPrice || 0,
                        sellPrice: row['Harga Jual'] || row.harga_jual || row.sellPrice || 0,
                        stock: row.Stok || row.stok || row.Stock || row.stock || 0,
                        minStock: row['Stok Minimum'] || row.min_stock || row.minStock || 0,
                        unit: row.Satuan || row.satuan || row.Unit || row.unit || 'pcs'
                    })).filter(item => item.name);

                    if (items.length === 0) return Swal.fire('Gagal', 'Tidak ada data produk yang valid (Nama wajib diisi)', 'error');

                    const result = await Swal.fire({
                        title: 'Konfirmasi Import',
                        html: `Ditemukan <b>${items.length}</b> produk dalam file.<br/><small class="text-slate-500">Produk dengan kode yang sama akan diperbarui.</small>`,
                        icon: 'question',
                        showCancelButton: true,
                        confirmButtonText: 'Ya, Impor Sekarang',
                        cancelButtonText: 'Batal'
                    });

                    if (result.isConfirmed) {
                        Swal.fire({ title: 'Mengimpor Data...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
                        await api.post('/products/import', { items });
                        Swal.fire({ icon: 'success', title: 'Berhasil!', text: `${items.length} produk telah berhasil diimpor.`, timer: 2000 });
                        reload();
                    }
                } catch (err) {
                    Swal.fire('Gagal', 'Gagal memproses file: ' + err.message, 'error');
                }
            };
            reader.readAsBinaryString(file);
        } catch (err) {
            Swal.fire('Gagal', 'Gagal memuat sistem impor: ' + err.message, 'error');
        }
        e.target.value = ''; // Reset input
    };

    const handleCancel = () => {
        const isDirty = form.name.trim() !== '' || String(form.buyPrice) !== '' || String(form.sellPrice) !== '';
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
                if (result.isConfirmed) setShowModal(false);
            });
        } else {
            setShowModal(false);
        }
    };

    const handleToggleSelect = (id) => {
        setSelectedItems(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    };

    const handleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedItems(paginated.map(p => p.id));
        } else {
            setSelectedItems([]);
        }
    };

    const handlePrintLabel = (item) => {
        setSelectedLabelItem(item);
        setLabelQty(1); // Reset to 1 every time modal opens
        setShowLabelModal(true);
    };

    const doPrintLabel = () => {
        if (selectedItems.length === 0 && !selectedLabelItem) return;
        
        const itemsToPrint = selectedLabelItem 
            ? [{ ...selectedLabelItem, qty: labelQty }] 
            : products.filter(p => selectedItems.includes(p.id)).map(p => ({ ...p, qty: parseInt(selectedQuantities[p.id]) || 1 }));

        if (itemsToPrint.length === 0) return;

        const windowPrint = window.open('', '', 'width=900,height=1100');
        let labelsHtml = '';

        itemsToPrint.forEach(item => {
            const qty = parseInt(item.qty) || 1;
            for (let i = 0; i < qty; i++) {
                // Barcode 39 validation: Only A-Z, 0-9, and - . $ / + % SPACE
                let codeData = (item.sku || item.code || item.id?.toString().slice(-6) || '').toUpperCase();
                // Replace invalid characters with dash
                codeData = codeData.replace(/[^A-Z0-9.$+%/\s-]/g, '-');
                
                const codeDisplay = labelType === 'barcode' ? `*${codeData}*` : '';
                const qrUrl = labelType === 'qrcode' ? `https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(codeData)}` : '';

                labelsHtml += `
                    <div class="label-card">
                        <div class="store-name">${storeSettings?.name || 'ABADI JAYA'}</div>
                        <div class="product-name">${item.name}</div>
                        <div class="price">${formatRupiah(item.sellPrice)}</div>
                        ${labelType === 'barcode' 
                            ? `<div class="barcode">${codeDisplay}</div>` 
                            : `<div class="qrcode"><img src="${qrUrl}" /></div>`
                        }
                        <div class="sku">${codeData}</div>
                    </div>
                `;
            }
        });

        windowPrint.document.write(`
            <html>
                <head>
                    <title>Cetak Label Produk - ${storeSettings?.name || 'POS'}</title>
                    <link href="https://fonts.googleapis.com/css2?family=Libre+Barcode+39&family=Inter:wght@400;700;900&display=swap" rel="stylesheet">
                    <style>
                        @import url('https://fonts.googleapis.com/css2?family=Libre+Barcode+39&family=Inter:wght@400;700;900&display=swap');
                        
                        body { margin: 0; padding: 0; font-family: 'Inter', -apple-system, sans-serif; background: white; -webkit-print-color-adjust: exact; }
                        
                        .print-container { 
                            display: ${labelPaperSize === 'a4' ? 'grid' : 'flex'};
                            ${labelPaperSize === 'a4' ? 'grid-template-columns: repeat(4, 1fr);' : 'flex-direction: column;'}
                            width: ${labelPaperSize === 'a4' ? '210mm' : '50mm'};
                            margin: 0 auto;
                        }

                        .label-card { 
                            width: 50mm; 
                            height: 30mm; 
                            border: ${useCutLines ? '0.1mm dashed #ccc' : 'none'}; 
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

                        .store-name { font-size: 7px; font-weight: 900; color: #475569; margin-bottom: 2px; text-transform: uppercase; white-space: nowrap; }
                        .product-name { font-size: 9px; font-weight: 800; margin-bottom: 2px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.1; color: #000; }
                        .price { font-size: 11px; font-weight: 900; color: #000; margin-bottom: 3px; }
                        
                        .barcode { 
                            font-family: 'Libre Barcode 39', cursive; 
                            font-size: 38px; 
                            margin: 0; 
                            line-height: 1; 
                            color: black;
                            margin-top: -2px;
                        }
                        .qrcode { width: 14mm; height: 14mm; margin: 1px 0; }
                        .qrcode img { width: 100%; height: 100%; }
                        
                        .sku { font-size: 7px; font-weight: bold; color: #64748b; margin-top: 1px; letter-spacing: 0.5px; }

                        @media print {
                            @page { 
                                size: ${labelPaperSize === 'a4' ? 'A4' : '50mm 30mm'}; 
                                margin: 0; 
                            }
                            body { margin: 0; }
                            .print-container { width: auto; margin: 0; }
                            .label-card { border: ${useCutLines ? '0.05mm solid #eee' : 'none'}; }
                        }
                    </style>
                </head>
                <body>
                    <div class="print-container">
                        ${labelsHtml}
                    </div>
                    <script>
                        window.onload = () => {
                            // Wait for fonts to load
                            setTimeout(() => {
                                window.focus();
                                window.print();
                                // Close window after print dialog is closed
                                window.onafterprint = () => window.close();
                                // Fallback for browsers that don't support onafterprint
                                setTimeout(() => { if (!window.closed) window.close(); }, 3000);
                            }, 800);
                        };
                    </script>
                </body>
            </html>
        `);
        windowPrint.document.close();
    };

    const handlePrintDeliveryNote = () => {
        if (selectedItems.length === 0) return Swal.fire('Perhatian', 'Pilih minimal satu barang untuk dicetak', 'warning');
        
        Swal.fire({
            title: 'Nama Sales / Penerima',
            input: 'text',
            inputPlaceholder: 'Masukkan nama sales yang membawa barang...',
            showCancelButton: true,
            confirmButtonText: 'Lanjut Cetak',
            cancelButtonText: 'Batal',
            customClass: {
                confirmButton: 'bg-blue-600 text-white font-bold py-3 px-6 rounded-xl',
                cancelButton: 'bg-slate-200 text-slate-700 font-bold py-3 px-6 rounded-xl ml-3'
            },
            buttonsStyling: false
        }).then((result) => {
            if (result.isConfirmed && result.value) {
                setSalesName(result.value);
                setShowPrintModal(true);
            } else if (result.isConfirmed && !result.value) {
                Swal.fire('Error', 'Nama sales wajib diisi', 'error');
            }
        });
    };


    const doPrint = () => {
        const content = printRef.current;
        const win = window.open('', '', 'width=900,height=1100');
        win.document.write('<html><head><title>Surat Jalan Inventaris</title>');
        win.document.write('<style>');
        win.document.write(`
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;900&display=swap');
            body { font-family: 'Inter', sans-serif; padding: 40px; color: #1e293b; }
            .header { border-bottom: 3px solid #000; padding-bottom: 20px; margin-bottom: 30px; display: flex; justify-content: space-between; align-items: center; }
            .title { font-size: 24px; font-weight: 900; text-transform: uppercase; letter-spacing: 2px; }
            .meta { font-size: 12px; font-weight: 600; text-align: right; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 40px; }
            th { background: #f8fafc; border: 1px solid #e2e8f0; padding: 12px; text-align: left; font-size: 11px; text-transform: uppercase; font-weight: 900; }
            td { border: 1px solid #e2e8f0; padding: 12px; font-size: 12px; font-weight: 600; }
            .footer { display: grid; grid-template-cols: 1fr 1fr; gap: 40px; margin-top: 60px; }
            .sign-box { border-top: 1px solid #000; padding-top: 10px; text-align: center; font-size: 12px; font-weight: 700; height: 80px; display: flex; flex-direction: column; justify-content: space-between; }
            .brand { font-size: 18px; font-weight: 900; color: #2563eb; }
        `);
        win.document.write('</style></head><body>');
        win.document.write(content.innerHTML);
        win.document.write('</body></html>');
        win.document.close();
        setTimeout(() => {
            win.focus();
            win.print();
            win.close();
        }, 500);
    };

    const handleDelete = async (p) => {
        const result = await Swal.fire({
            title: 'Hapus Barang ATK?',
            html: `Anda yakin ingin menghapus <b>${p.name}</b>?<br/>Data tidak dapat dikembalikan.`,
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
                await api.delete(`/products/${p.id}`);
                Swal.fire({ icon: 'success', title: 'Terhapus!', text: 'Barang berhasil dihapus.', timer: 1500, showConfirmButton: false });
                reload();
            } catch {
                Swal.fire({ icon: 'error', title: 'Gagal', text: 'Gagal menghapus produk.' });
            }
        }
    };

    const getCatName = (catId) => { const c = categories.find(c => c.id === catId); return c ? c.name : '-'; };
    const getCatIcon = (catId) => CAT_ICONS[catId] || <FiBox size={18} />;

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            <PageHeader
                icon={<FiPackage />}
                title="Data Barang ATK"
                subtitle="Manajemen produk retail, stok minimum, label barcode & surat jalan"
                actions={
                    <>
                        <button
                            type="button"
                            onClick={handlePrintDeliveryNote}
                            disabled={selectedItems.length === 0}
                            className="h-9 px-3 bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                            <FiPrinter size={14} className="text-emerald-600 dark:text-emerald-400" />
                            <span>Surat Jalan</span>
                        </button>
                        <input
                            type="file"
                            id="excel-import-input"
                            className="hidden"
                            accept=".xlsx, .xls"
                            onChange={handleImportExcel}
                        />
                        <button
                            type="button"
                            onClick={() => document.getElementById('excel-import-input').click()}
                            className="h-9 px-3 bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5"
                        >
                            <FiUpload size={14} className="text-slate-500" />
                            <span>Impor Excel</span>
                        </button>
                        <button
                            type="button"
                            onClick={async () => {
                                try {
                                    const res = await api.post('/settings/telegram-report', { type: 'stock' });
                                    if (res.data.success) {
                                        Swal.fire({ icon: 'success', title: 'Terkirim!', text: 'Laporan Stok Rendah berhasil dikirim ke Telegram.', timer: 1500, showConfirmButton: false });
                                    }
                                } catch (err) {
                                    Swal.fire({ icon: 'error', title: 'Gagal', text: err.response?.data?.message || err.message });
                                }
                            }}
                            className="h-9 px-3 bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5"
                        >
                            <FiSend size={14} className="text-sky-500" />
                            <span>Telegram Stok</span>
                        </button>
                        <button
                            type="button"
                            onClick={openAdd}
                            className="h-9 px-3.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
                        >
                            <FiPlus size={15} />
                            <span>Tambah ATK</span>
                        </button>
                    </>
                }
            />

            <StatStrip
                columns={4}
                items={[
                    { label: 'Total Produk', value: String(products.length).padStart(2, '0'), icon: <FiBox />, tone: 'blue', sub: 'SKU Aktif' },
                    { label: 'Kategori', value: String(catCount).padStart(2, '0'), icon: <FiLayers />, tone: 'teal', sub: 'Grup' },
                    { label: 'Stok Menipis', value: String(lowStockCount).padStart(2, '0'), icon: <FiAlertTriangle />, tone: lowStockCount > 0 ? 'rose' : 'slate', sub: 'Perlu Restock' },
                    { label: 'Total Nilai Produk', value: formatRupiah(totalValue), icon: <FiDollarSign />, tone: 'emerald', sub: 'Valuasi Jual' },
                ]}
            />

            <div className="bg-white dark:bg-[#111c2e] rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
                <DataToolbar
                    search={search}
                    onSearchChange={handleSearch}
                    searchPlaceholder="Cari nama atau kode barang..."
                    leftSlot={
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                            {/* Filter Type: Barang vs Jasa */}
                            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg shrink-0">
                                <button
                                    type="button"
                                    onClick={() => { setFilterType('all'); setPage(1); }}
                                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                                        filterType === 'all'
                                            ? 'bg-blue-600 text-white shadow-xs'
                                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                    Semua
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setFilterType('barang'); setPage(1); }}
                                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                                        filterType === 'barang'
                                            ? 'bg-blue-600 text-white shadow-xs'
                                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                    📦 Barang
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setFilterType('jasa'); setPage(1); }}
                                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                                        filterType === 'jasa'
                                            ? 'bg-emerald-600 text-white shadow-xs'
                                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                    🛠️ Jasa / Fotocopy
                                </button>
                            </div>

                            <select
                                value={filterCat}
                                onChange={(e) => handleFilter(e.target.value)}
                                className="sm:hidden h-9 px-2.5 bg-white dark:bg-[#0b1320] border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200"
                            >
                                <option value="all">Semua Kategori</option>
                                {categories.map(c => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                            </select>
                            <div className="hidden sm:flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
                                <button
                                    type="button"
                                    onClick={() => handleFilter('all')}
                                    className={`shrink-0 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${filterCat === 'all' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-[#0b1320] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                                >
                                    Semua
                                </button>
                                {categories.map(c => (
                                    <button
                                        key={c.id}
                                        type="button"
                                        onClick={() => handleFilter(c.id)}
                                        className={`shrink-0 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${filterCat === c.id ? 'bg-blue-600 text-white' : 'bg-white dark:bg-[#0b1320] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                                    >
                                        {c.name}
                                    </button>
                                ))}
                            </div>
                        </div>
                    }
                    rightSlot={
                        <div className="flex items-center gap-2">
                            <select
                                value={sortBy}
                                onChange={(e) => { setSortBy(e.target.value); setPage(1); }}
                                className="h-9 px-2.5 bg-white dark:bg-[#0b1320] border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer outline-none focus:border-blue-500"
                                title="Urutkan Data"
                            >
                                <option value="latest">⚡ Terbaru</option>
                                <option value="name_asc">🔤 Nama (A - Z)</option>
                                <option value="name_desc">🔤 Nama (Z - A)</option>
                                <option value="stock_low">📉 Stok Terendah</option>
                                <option value="stock_high">📈 Stok Tertinggi</option>
                                <option value="price_low">💵 Harga Terendah</option>
                                <option value="price_high">💵 Harga Tertinggi</option>
                            </select>
                            <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />
                        </div>
                    }
                />

                <div className="overflow-x-auto">
                    {filtered.length === 0 ? (
                        <div className="py-16 text-center text-slate-400">
                            <FiBox size={34} className="mx-auto mb-2 opacity-30" />
                            <p className="text-xs font-semibold uppercase tracking-wider">{search ? 'Hasil pencarian tidak ditemukan' : 'Belum ada barang ATK'}</p>
                        </div>
                    ) : viewMode === 'card' ? (
                        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                            {paginated.map(p => {
                                const isLow = p.stock <= (p.minStock || 0) && (p.minStock || 0) > 0;
                                const isSel = selectedItems.includes(p.id);
                                return (
                                    <div
                                        key={p.id}
                                        className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 transition-colors ${isSel
                                            ? 'bg-blue-50/60 dark:bg-blue-500/10 border-blue-500'
                                            : 'bg-slate-50/70 dark:bg-slate-900/50 border-slate-200/80 dark:border-slate-800 hover:border-blue-400/70 dark:hover:border-blue-500/50'
                                            }`}
                                    >
                                        <div className="space-y-2.5">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <input
                                                        type="checkbox"
                                                        checked={isSel}
                                                        onChange={() => handleToggleSelect(p.id)}
                                                        className="accent-blue-600 size-4 rounded cursor-pointer shrink-0"
                                                        aria-label={`Pilih ${p.name}`}
                                                    />
                                                    <ProductThumb
                                                        image={p.image}
                                                        name={p.name}
                                                        fallbackIcon={getCatIcon(p.categoryId)}
                                                    />
                                                    <div className="min-w-0">
                                                        <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase truncate">{p.name}</h4>
                                                        <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 tabular-nums">{p.code}</span>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-1 shrink-0">
                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                                        p.type === 'jasa'
                                                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-500/30'
                                                            : 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-500/30'
                                                    }`}>
                                                        {p.type === 'jasa' ? 'Jasa' : 'Barang'}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                                        {getCatName(p.categoryId)}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-xs">
                                                <div>
                                                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Beli</p>
                                                    <p className="font-semibold text-slate-600 dark:text-slate-300 tabular-nums truncate">{formatRupiah(p.buyPrice)}</p>
                                                </div>
                                                <div>
                                                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Jual</p>
                                                    <p className="font-bold text-slate-900 dark:text-white tabular-nums truncate">{formatRupiah(p.sellPrice)}</p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Stok</p>
                                                    {p.type === 'jasa' ? (
                                                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                                                            Bebas
                                                        </span>
                                                    ) : (
                                                        <p className={`font-bold tabular-nums inline-flex items-center gap-1 ${isLow ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                                                            {isLow && <FiAlertTriangle size={11} />}
                                                            {p.stock} <span className="text-[10px] font-medium text-slate-400 uppercase">{p.unit}</span>
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-1">
                                            <span className="text-[10px] text-slate-400 tabular-nums">
                                                {p.materialName 
                                                    ? `📄 Bahan: ${p.materialName} (${p.materialQty || 1} lbr)`
                                                    : (p.minStock > 0 ? `Min: ${p.minStock} ${p.unit}` : `Unit: ${p.unit}`)}
                                            </span>
                                            <div className="inline-flex items-center gap-0.5">
                                                <button type="button" onClick={() => onNavigate('stock-history', { product: p })} title="History Stok" className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-500/10 transition-colors">
                                                    <FiClock size={13} />
                                                </button>
                                                <button type="button" onClick={() => handlePrintLabel(p)} title="Cetak Label Barcode" className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition-colors">
                                                    <FiTag size={13} />
                                                </button>
                                                <button type="button" onClick={() => onNavigate('damaged-goods', { product: p })} title="Laporkan Rusak" className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-500/10 transition-colors">
                                                    <FiAlertTriangle size={13} />
                                                </button>
                                                <button type="button" onClick={() => setOpnameTarget(p)} title="Stock Opname" className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-500/10 transition-colors">
                                                    <FiRefreshCw size={13} />
                                                </button>
                                                <button type="button" onClick={() => openEdit(p)} title="Edit Barang" className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors">
                                                    <FiEdit size={13} />
                                                </button>
                                                <button type="button" onClick={() => handleDelete(p)} title="Hapus Barang" className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors">
                                                    <FiTrash2 size={13} />
                                                </button>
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
                                    <th className="py-2.5 px-3 w-10">
                                        <input
                                            type="checkbox"
                                            onChange={handleSelectAll}
                                            checked={selectedItems.length === paginated.length && paginated.length > 0}
                                            className="accent-blue-600 size-4 rounded cursor-pointer"
                                        />
                                    </th>
                                    <th className="py-2.5 px-3">Produk &amp; Unit</th>
                                    <th className="py-2.5 px-3">Kode</th>
                                    <th className="py-2.5 px-3">Kategori</th>
                                    <th className="py-2.5 px-3 text-right">Harga Beli</th>
                                    <th className="py-2.5 px-3 text-right">Harga Jual</th>
                                    <th className="py-2.5 px-3">Stok</th>
                                    <th className="py-2.5 px-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                                {paginated.map(p => {
                                    const isLow = p.stock <= (p.minStock || 0) && (p.minStock || 0) > 0;
                                    return (
                                        <tr key={p.id} className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${selectedItems.includes(p.id) ? 'bg-blue-50/60 dark:bg-blue-500/10' : ''}`}>
                                            <td className="py-2 px-3">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedItems.includes(p.id)}
                                                    onChange={() => handleToggleSelect(p.id)}
                                                    className="accent-blue-600 size-4 rounded cursor-pointer"
                                                />
                                            </td>
                                            <td className="py-2 px-3">
                                                <div className="flex items-center gap-2.5">
                                                    <ProductThumb
                                                        image={p.image}
                                                        name={p.name}
                                                        fallbackIcon={getCatIcon(p.categoryId)}
                                                    />
                                                    <div className="min-w-0">
                                                        <p className="font-bold text-slate-900 dark:text-white uppercase truncate max-w-[260px]">{p.name}</p>
                                                        <p className="text-[11px] text-slate-400 uppercase">{p.unit}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-2 px-3">
                                                <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10 px-2 py-0.5 rounded tabular-nums">
                                                    {p.code}
                                                </span>
                                            </td>
                                            <td className="py-2 px-3">
                                                <div className="flex items-center gap-1.5">
                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                                        p.type === 'jasa'
                                                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-500/30'
                                                            : 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-500/30'
                                                    }`}>
                                                        {p.type === 'jasa' ? 'Jasa' : 'Barang'}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                                        {getCatName(p.categoryId)}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="py-2 px-3 text-right font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                                                {formatRupiah(p.buyPrice)}
                                            </td>
                                            <td className="py-2 px-3 text-right font-bold text-slate-900 dark:text-white tabular-nums">
                                                {formatRupiah(p.sellPrice)}
                                            </td>
                                            <td className="py-2 px-3">
                                                {p.type === 'jasa' ? (
                                                    <div className="flex flex-col">
                                                        <span className="font-bold text-xs text-emerald-600 dark:text-emerald-400">
                                                            Bebas Stok (Jasa)
                                                        </span>
                                                        {p.materialName && (
                                                            <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold mt-0.5">
                                                                📄 Bahan: {p.materialName} ({p.materialQty || 1} {p.materialUnit || 'lbr'})
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <div className="flex flex-col">
                                                        <div className="flex items-center gap-1.5">
                                                            <span className={`font-bold tabular-nums flex items-center gap-1 ${isLow ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
                                                                {isLow && <FiAlertTriangle size={12} />}
                                                                {p.stock} <span className="text-[10px] font-medium text-slate-400 uppercase">{p.unit}</span>
                                                            </span>
                                                            {p.minStock > 0 && (
                                                                <span className="text-[10px] text-slate-400">(min {p.minStock})</span>
                                                            )}
                                                        </div>
                                                        {p.materialName && (
                                                            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                                                                📄 Bahan: {p.materialName} ({p.materialQty} lbr)
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="py-2 px-3 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-0.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => onNavigate('stock-history', { product: p })}
                                                        title="History Stok"
                                                        className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-500/10 transition-colors"
                                                    >
                                                        <FiClock size={14} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handlePrintLabel(p)}
                                                        title="Cetak Label Barcode"
                                                        className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition-colors"
                                                    >
                                                        <FiTag size={14} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => onNavigate('damaged-goods', { product: p })}
                                                        title="Laporkan Rusak"
                                                        className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-500/10 transition-colors"
                                                    >
                                                        <FiAlertTriangle size={14} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setOpnameTarget(p)}
                                                        title="Stock Opname"
                                                        className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-500/10 transition-colors"
                                                    >
                                                        <FiRefreshCw size={14} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(p)}
                                                        title="Edit Barang"
                                                        className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors"
                                                    >
                                                        <FiEdit size={14} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(p)}
                                                        title="Hapus Barang"
                                                        className="size-7 rounded-md flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                                                    >
                                                        <FiTrash2 size={14} />
                                                    </button>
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
                    itemLabel="produk"
                />
            </div>

            {/* Product Modal */}
            <Modal
                isOpen={showModal}
                onClose={handleCancel}
                title={editItem ? 'Koreksi Data Barang' : 'Barang ATK Baru'}
                icon={editItem ? <FiEdit className="text-blue-600" /> : <FiPlus className="text-emerald-600" />}
                footer={
                    <>
                        <button type="button" className="h-9 px-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-bold text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700" onClick={handleCancel}>
                            Batal
                        </button>
                        <button type="button" className="h-9 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-xs flex items-center gap-1.5" onClick={handleSave}>
                            <FiSave size={14} /> Simpan Barang ATK
                        </button>
                    </>
                }
            >
                <div className="space-y-3.5">
                    <div className="p-2.5 bg-blue-50 dark:bg-blue-500/10 rounded-lg border border-blue-200/70 dark:border-blue-500/20 flex gap-2.5 items-center">
                        <FiInfo size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />
                        <p className="text-xs font-medium text-blue-700 dark:text-blue-300">Lengkapi data produk dengan benar untuk akurasi laporan stok dan keuangan.</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="md:col-span-2 space-y-1.5">
                            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tipe Produk / Layanan</label>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        set('type', 'barang');
                                        if (form.emoji === '🛠️') set('emoji', '📦');
                                    }}
                                    className={`p-2 rounded-lg border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                                        form.type !== 'jasa'
                                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100'
                                    }`}
                                >
                                    <FiBox size={15} /> 📦 Barang Fisik (Hitung Stok)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        set('type', 'jasa');
                                        if (form.emoji === '📦') set('emoji', '🛠️');
                                    }}
                                    className={`p-2 rounded-lg border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                                        form.type === 'jasa'
                                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100'
                                    }`}
                                >
                                    <FiTool size={15} /> 🛠️ Jasa / Fotocopy (Bebas Stok)
                                </button>
                            </div>
                        </div>

                        <div className="md:col-span-2 space-y-1">
                            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                {form.type === 'jasa' ? 'Nama Jasa / Layanan *' : 'Nama Produk *'}
                            </label>
                            <input
                                className="w-full h-9 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 text-xs font-semibold focus:border-blue-500 outline-none dark:text-white"
                                placeholder={form.type === 'jasa' ? 'Contoh: Jasa Fotocopy HVS A4 1 Sisi' : 'Contoh: Kertas HVS A4 80gr'}
                                value={form.name}
                                onChange={e => set('name', e.target.value)}
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Kode Produk</label>
                            <input
                                className="w-full h-9 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 text-xs font-semibold focus:border-blue-500 outline-none dark:text-white tabular-nums"
                                placeholder="Otomatis"
                                value={form.code}
                                onChange={e => set('code', e.target.value)}
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Satuan Unit</label>
                            <select
                                className="w-full h-9 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 text-xs font-semibold focus:border-blue-500 outline-none dark:text-white cursor-pointer"
                                value={form.unit}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === 'NEW') {
                                        setPromptModal({ isOpen: true, type: 'unit', title: 'Tambah Satuan Unit Baru', value: '' });
                                        set('unit', '');
                                    } else {
                                        set('unit', val);
                                    }
                                }}
                            >
                                {unitOptions.map(u => <option key={u} value={u}>{u.toUpperCase()}</option>)}
                                <option value="NEW" className="font-bold text-blue-600">+ Tambah Baru</option>
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Kategori</label>
                            <select
                                className="w-full h-9 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 text-xs font-semibold focus:border-blue-500 outline-none dark:text-white cursor-pointer"
                                value={form.categoryId}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === 'NEW') {
                                        setPromptModal({ isOpen: true, type: 'categoryId', title: 'Tambah Kategori Baru', value: '' });
                                        set('categoryId', '');
                                    } else {
                                        set('categoryId', val);
                                        const selCat = categories.find(c => c.id === val);
                                        if (selCat && (val === 'cat_jasa' || selCat.name.toLowerCase().includes('jasa') || selCat.name.toLowerCase().includes('fotocopy') || selCat.name.toLowerCase().includes('cetak'))) {
                                            set('type', 'jasa');
                                            set('emoji', '🛠️');
                                            if (form.unit === 'pcs') set('unit', 'lembar');
                                        }
                                    }
                                }}
                            >
                                <option value="">-- PILIH KATEGORI --</option>
                                {categories.map(c => <option key={c.id} value={c.id}>{c.name.toUpperCase()}</option>)}
                                <option value="NEW" className="font-bold text-blue-600">+ Tambah Baru</option>
                            </select>
                        </div>

                        {form.type === 'jasa' ? (
                            <div className="space-y-1">
                                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Status Stok</label>
                                <div className="h-9 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-lg px-3 flex items-center text-xs font-bold text-emerald-700 dark:text-emerald-400">
                                    ✓ Bebas Stok / Unlimited
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-1">
                                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Stok Awal</label>
                                <input
                                    className="w-full h-9 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 text-xs font-semibold focus:border-blue-500 outline-none dark:text-white"
                                    type="number"
                                    value={form.stock}
                                    onChange={e => set('stock', e.target.value)}
                                />
                            </div>
                        )}

                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Harga Beli</label>
                            <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">Rp</span>
                                <input
                                    className="w-full h-9 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg pl-9 pr-3 text-xs font-semibold focus:border-blue-500 outline-none dark:text-white"
                                    type="number"
                                    value={form.buyPrice}
                                    onChange={e => set('buyPrice', e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Harga Jual</label>
                            <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">Rp</span>
                                <input
                                    className="w-full h-9 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg pl-9 pr-3 text-xs font-semibold focus:border-blue-500 outline-none dark:text-white"
                                    type="number"
                                    value={form.sellPrice}
                                    onChange={e => set('sellPrice', e.target.value)}
                                />
                            </div>
                        </div>

                        {form.type !== 'jasa' && (
                            <div className="space-y-1">
                                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Batas Stok Minimum</label>
                                <input
                                    className="w-full h-9 bg-amber-50/60 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-lg px-3 text-xs font-semibold focus:border-amber-500 outline-none text-amber-800 dark:text-amber-300"
                                    type="number"
                                    value={form.minStock}
                                    onChange={e => set('minStock', e.target.value)}
                                    placeholder="Batas peringatan..."
                                />
                            </div>
                        )}

                        {/* Hubungkan ke Master Bahan Baku (Kertas) */}
                        <div className="md:col-span-2 p-3 bg-blue-50/60 dark:bg-blue-950/20 rounded-xl border border-blue-200/80 dark:border-blue-800/50 space-y-2.5">
                            <div className="flex items-center gap-2">
                                <span className="text-base">📄</span>
                                <div>
                                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                        {form.type === 'jasa' ? 'Tautkan Bahan Baku Kertas (BOM)' : 'Konversi dari Bahan Baku (Opsional)'}
                                    </div>
                                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                        {form.type === 'jasa' 
                                            ? 'Setiap transaksi jasa ini di kasir akan otomatis memotong stok kertas yang dipilih' 
                                            : 'Tautkan jika barang ini turunan kertas (contoh: 1 Rim = 500 lembar, 1 Box = 2.500 lembar)'}
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Pilih Bahan Kertas</label>
                                    <select
                                        className="w-full h-9 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 text-xs font-semibold focus:border-blue-500 outline-none dark:text-white"
                                        value={form.materialId || ''}
                                        onChange={e => set('materialId', e.target.value)}
                                    >
                                        <option value="">-- {form.type === 'jasa' ? 'Tanpa Bahan (Jasa Murni)' : 'Barang Mandiri (Tanpa Bahan Baku)'} --</option>
                                        {materials.map(m => (
                                            <option key={m.id} value={m.id}>
                                                {m.nama_bahan} (Stok: {m.stok_saat_ini} {m.satuan})
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                                        {form.type === 'jasa' ? 'Pemakaian Lembar / Transaksi' : 'Rasio Lembar / Satuan'}
                                    </label>
                                    <div className="relative">
                                        <input
                                            className="w-full h-9 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg pl-3 pr-14 text-xs font-semibold focus:border-blue-500 outline-none dark:text-white"
                                            type="number"
                                            min="0.1"
                                            step="any"
                                            placeholder="Contoh: 1 atau 500"
                                            value={form.materialQty ?? ''}
                                            onChange={e => set('materialQty', e.target.value)}
                                        />
                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">
                                            Lembar
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="md:col-span-2 space-y-1">
                            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Foto Produk (Opsional)</label>
                            <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5">
                                {form.image && (typeof form.image === 'string' || form.image instanceof File) ? (
                                    <div className="size-12 rounded-lg overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                                        <img
                                            src={form.image instanceof File ? URL.createObjectURL(form.image) : `http://${window.location.hostname}:5001${form.image}`}
                                            alt="Preview"
                                            className="w-full h-full object-cover"
                                            onError={(e) => { e.target.onerror = null; e.target.className = 'hidden'; }}
                                        />
                                    </div>
                                ) : (
                                    <div className="size-12 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center shrink-0 border border-dashed border-slate-300 dark:border-slate-700">
                                        <FiImage size={18} />
                                    </div>
                                )}
                                <div className="flex-1">
                                    <input
                                        type="file"
                                        accept="image/*"
                                        id="atk-image-upload"
                                        className="hidden"
                                        onChange={(e) => {
                                            if (e.target.files && e.target.files[0]) {
                                                set('image', e.target.files[0]);
                                            }
                                        }}
                                    />
                                    <label
                                        htmlFor="atk-image-upload"
                                        className="inline-flex cursor-pointer px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-md hover:bg-slate-100 dark:hover:bg-slate-700"
                                    >
                                        Pilih Gambar
                                    </label>
                                    <p className="text-[10px] text-slate-400 mt-1">JPG, PNG. Maksimal 5MB.</p>
                                </div>
                                {form.image && (
                                    <button
                                        type="button"
                                        className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-md"
                                        onClick={() => set('image', '')}
                                        title="Hapus gambar"
                                    >
                                        <FiTrash2 size={15} />
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </Modal>

            {/* Prompt Modal */}
            <Modal
                isOpen={promptModal.isOpen}
                onClose={() => setPromptModal({ ...promptModal, isOpen: false })}
                title={promptModal.title}
                footer={
                    <>
                        <button type="button" className="h-9 px-4 rounded-lg font-bold text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200" onClick={() => setPromptModal({ ...promptModal, isOpen: false })}>Batal</button>
                        <button type="button" id="save-prompt-btn-inv" className="h-9 px-4 rounded-lg font-bold text-xs bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5" onClick={async () => {
                            const clean = promptModal.value.trim();
                            if (clean) {
                                if (promptModal.type === 'unit') {
                                    if (!unitOptions.includes(clean)) {
                                        const newUnits = [...unitOptions, clean];
                                        setUnitOptions(newUnits);
                                        localStorage.setItem('custom_units', JSON.stringify(newUnits));
                                    }
                                    set('unit', clean);
                                } else if (promptModal.type === 'categoryId') {
                                    try {
                                        const res = await api.post('/products/categories', { name: clean });
                                        const newRecord = { id: res.data.id, name: clean };
                                        setCategories([...categories, newRecord]);
                                        set('categoryId', newRecord.id);
                                    } catch { Swal.fire({ icon: 'error', title: 'Gagal', text: 'Gagal menambah kategori', timer: 3000 }); }
                                }
                            }
                            setPromptModal({ ...promptModal, isOpen: false });
                        }}>
                            <FiCheck size={14} /> Simpan Data
                        </button>
                    </>
                }
            >
                <div className="space-y-3">
                    <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Nama {promptModal.type === 'unit' ? 'Satuan' : 'Kategori'}</label>
                        <input
                            type="text"
                            className="w-full h-10 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 outline-none focus:border-blue-500 font-semibold text-xs dark:text-white"
                            placeholder={`Ketik ${promptModal.type === 'unit' ? 'satuan' : 'kategori'} baru...`}
                            value={promptModal.value}
                            onChange={e => setPromptModal({ ...promptModal, value: e.target.value })}
                            onKeyDown={e => { if (e.key === 'Enter') { document.getElementById('save-prompt-btn-inv')?.click(); } }}
                            autoFocus
                        />
                    </div>
                    <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                        <FiAlertCircle size={12} /> Tekan Enter untuk menyimpan
                    </p>
                </div>
            </Modal>

            <StockOpnameModal
                isOpen={!!opnameTarget}
                onClose={() => setOpnameTarget(null)}
                product={opnameTarget}
                onSuccess={reload}
            />

            {/* Floating Action Bar for Selections */}
            {selectedItems.length > 0 && (
                <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] bg-white dark:bg-slate-900 text-slate-900 dark:text-white px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-4 border border-slate-200 dark:border-slate-700">
                    <span className="text-xs font-bold tabular-nums">
                        {selectedItems.length} item terpilih
                    </span>
                    <div className="h-5 w-px bg-slate-200 dark:bg-slate-700" />
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setSelectedItems([])}
                            className="h-8 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition-colors"
                        >
                            Batal
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                const initialQtys = {};
                                selectedItems.forEach(id => { initialQtys[id] = 1; });
                                setSelectedQuantities(initialQtys);
                                setSelectedLabelItem(null);
                                setShowLabelModal(true);
                            }}
                            className="h-8 px-3 rounded-lg bg-teal-600 hover:bg-teal-500 text-xs font-bold flex items-center gap-1.5"
                        >
                            <FiTag size={13} /> Cetak Label
                        </button>
                        <button
                            type="button"
                            onClick={handlePrintDeliveryNote}
                            className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-bold flex items-center gap-1.5"
                        >
                            <FiPrinter size={13} /> Surat Jalan
                        </button>
                    </div>
                </div>
            )}

            {/* Hidden Print Content */}
            <div style={{ display: 'none' }}>
                <div ref={printRef}>
                    <div className="header">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            {storeSettings?.logo && (
                                <img
                                    src={`http://${window.location.hostname}:5001${storeSettings.logo}`}
                                    style={{ height: '50px', width: '50px', objectFit: 'contain' }}
                                    alt="Logo"
                                />
                            )}
                            <div>
                                <div className="brand" style={{ color: '#2563eb' }}>{storeSettings?.name || 'ABAD JAYA COPIER'}</div>
                                <div style={{ fontSize: '9px', color: '#64748b', marginTop: '2px', fontWeight: 'bold', maxWidth: '250px' }}>
                                    {storeSettings?.address || 'PUSAT PERCETAKAN & ATK'}<br />
                                    WA: {storeSettings?.phone || '-'}
                                </div>
                            </div>
                        </div>
                        <div className="title">Surat Jalan<br />Inventaris</div>
                        <div className="meta">
                            <div>NO: SJ-{new Date().getTime().toString().slice(-6)}</div>
                            <div>TGL: {new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })}</div>
                        </div>
                    </div>

                    <div style={{ marginBottom: '20px', fontSize: '12px' }}>
                        Telah diserahkan barang inventaris berikut kepada: <strong>{salesName}</strong> (Sales) untuk keperluan distribusi/penjualan.
                    </div>
                    <table>
                        <thead>
                            <tr>
                                <th style={{ width: '50px' }}>No</th>
                                <th>Nama Barang</th>
                                <th style={{ width: '100px' }}>Jumlah</th>
                                <th style={{ width: '100px' }}>Satuan</th>
                                <th>Keterangan</th>
                            </tr>
                        </thead>
                        <tbody>
                            {products.filter(p => selectedItems.includes(p.id)).map((p, i) => (
                                <tr key={p.id}>
                                    <td>{i + 1}</td>
                                    <td>{p.name}</td>
                                    <td style={{ fontWeight: '900', fontSize: '14px' }}>{selectedQuantities[p.id] || 0}</td>
                                    <td>{p.unit}</td>
                                    <td></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    <div className="footer">
                        <div className="sign-box">
                            <div>Diserahkan Oleh,</div>
                            <div>( .................................. )</div>
                        </div>
                        <div className="sign-box">
                            <div>Diterima Oleh (Sales),</div>
                            <div>( <strong>{salesName}</strong> )</div>
                        </div>
                    </div>

                    <div style={{ marginTop: '40px', fontSize: '10px', color: '#94a3b8', fontStyle: 'italic', textAlign: 'center', borderTop: '1px dashed #e2e8f0', paddingTop: '10px' }}>
                        * Barang yang sudah diterima menjadi tanggung jawab sales sepenuhnya. Harap lapor jika ada ketidaksesuaian stok.
                    </div>
                </div>
            </div>

            {/* Hidden Label Content */}
            <div style={{ display: 'none' }}>
                <div ref={labelPrintRef}>
                    <div className="store-name">{storeSettings?.name}</div>
                    <div className="product-name">{selectedLabelItem?.name}</div>
                    <div className="price">{formatRupiah(selectedLabelItem?.sellPrice)}</div>
                    <div className="barcode">*{selectedLabelItem?.sku || selectedLabelItem?.id?.toString().slice(-6)}*</div>
                    <div className="sku">{selectedLabelItem?.sku || selectedLabelItem?.id?.toString().slice(-6)}</div>
                </div>
            </div>

            {/* Label Print Modal */}
            {showLabelModal && (
                <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-2xl overflow-hidden shadow-2xl">
                        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
                            <div>
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase">Konfigurasi Label Produk</h3>
                                <p className="text-[11px] text-slate-500">Pengaturan layout dan jumlah cetak</p>
                            </div>
                            <button type="button" onClick={() => setShowLabelModal(false)} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">
                                <FiX size={16} className="text-slate-400" />
                            </button>
                        </div>

                        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
                            <div className="space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tipe Kertas</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setLabelPaperSize('thermal')}
                                            className={`p-3 rounded-lg border flex flex-col items-center gap-1.5 ${labelPaperSize === 'thermal' ? 'border-blue-600 bg-blue-50 dark:bg-blue-500/10 text-blue-600' : 'border-slate-200 dark:border-slate-700 text-slate-500'}`}
                                        >
                                            <FiPrinter size={18} />
                                            <span className="text-[11px] font-bold uppercase">Thermal Stiker</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setLabelPaperSize('a4')}
                                            className={`p-3 rounded-lg border flex flex-col items-center gap-1.5 ${labelPaperSize === 'a4' ? 'border-blue-600 bg-blue-50 dark:bg-blue-500/10 text-blue-600' : 'border-slate-200 dark:border-slate-700 text-slate-500'}`}
                                        >
                                            <FiFileText size={18} />
                                            <span className="text-[11px] font-bold uppercase">Kertas A4</span>
                                        </button>
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tipe Kode</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setLabelType('barcode')}
                                            className={`py-2 rounded-lg border text-xs font-bold uppercase ${labelType === 'barcode' ? 'border-blue-600 bg-blue-50 dark:bg-blue-500/10 text-blue-600' : 'border-slate-200 dark:border-slate-700 text-slate-500'}`}
                                        >
                                            Barcode
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setLabelType('qrcode')}
                                            className={`py-2 rounded-lg border text-xs font-bold uppercase ${labelType === 'qrcode' ? 'border-blue-600 bg-blue-50 dark:bg-blue-500/10 text-blue-600' : 'border-slate-200 dark:border-slate-700 text-slate-500'}`}
                                        >
                                            QR Code
                                        </button>
                                    </div>
                                </div>

                                <div className="bg-slate-50 dark:bg-slate-900 p-3 rounded-lg flex items-center justify-between border border-slate-200 dark:border-slate-800">
                                    <div className="flex items-center gap-2.5">
                                        <FiEdit size={15} className={useCutLines ? 'text-blue-600' : 'text-slate-400'} />
                                        <div>
                                            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 block">Garis Potong</span>
                                            <span className="text-[10px] text-slate-500">Tampilkan batas stiker</span>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setUseCutLines(!useCutLines)}
                                        className={`w-10 h-5 rounded-full relative transition-colors ${useCutLines ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'}`}
                                    >
                                        <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${useCutLines ? 'left-5.5' : 'left-0.5'}`} />
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Daftar Barang &amp; Jumlah</label>
                                <div className="bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 max-h-[210px] overflow-auto p-2.5 space-y-2 custom-scrollbar">
                                    {selectedLabelItem ? (
                                        <div className="flex items-center justify-between gap-3 p-2 bg-white dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700">
                                            <div className="flex-1 min-w-0">
                                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate uppercase">{selectedLabelItem.name}</p>
                                                <p className="text-[10px] text-slate-400">{selectedLabelItem.code || 'NO CODE'}</p>
                                            </div>
                                            <input
                                                type="number"
                                                value={labelQty}
                                                onChange={(e) => setLabelQty(Math.max(1, parseInt(e.target.value) || 1))}
                                                className="w-14 h-8 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-center font-bold text-xs"
                                            />
                                        </div>
                                    ) : (
                                        products.filter(p => selectedItems.includes(p.id)).map(p => (
                                            <div key={p.id} className="flex items-center justify-between gap-3 p-2 bg-white dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700">
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate uppercase">{p.name}</p>
                                                    <p className="text-[10px] text-slate-400">{p.code || 'NO CODE'}</p>
                                                </div>
                                                <input
                                                    type="number"
                                                    value={selectedQuantities[p.id] || 1}
                                                    onChange={(e) => setSelectedQuantities(prev => ({ ...prev, [p.id]: Math.max(1, parseInt(e.target.value) || 1) }))}
                                                    className="w-14 h-8 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-center font-bold text-xs"
                                                />
                                            </div>
                                        ))
                                    )}
                                </div>
                                <div className="p-2.5 bg-amber-50 dark:bg-amber-500/10 rounded-lg border border-amber-200 dark:border-amber-500/20 flex gap-2 items-start">
                                    <FiInfo className="text-amber-600 mt-0.5 shrink-0" size={14} />
                                    <p className="text-[11px] text-amber-800 dark:text-amber-300 font-medium">
                                        {labelPaperSize === 'thermal'
                                            ? 'Pastikan printer thermal sudah terpasang kertas stiker ukuran 50x30mm.'
                                            : 'Gunakan kertas stiker A4. Layout akan disusun otomatis dalam 4 kolom.'}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setShowLabelModal(false)}
                                className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={doPrintLabel}
                                className="h-9 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-xs flex items-center gap-1.5"
                            >
                                <FiPrinter size={14} /> Mulai Cetak Label
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Print Modal for Confirmation */}
            {showPrintModal && (
                <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg overflow-hidden shadow-2xl">
                        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Siap Cetak Surat Jalan?</h3>
                            <p className="text-xs text-slate-500 mt-0.5">Daftar barang akan diserahkan kepada <strong>{salesName}</strong>.</p>
                        </div>
                        <div className="p-4">
                            <div className="space-y-2 max-h-[280px] overflow-auto pr-1 custom-scrollbar">
                                {products.filter(p => selectedItems.includes(p.id)).map(p => (
                                    <div key={p.id} className="flex items-center justify-between gap-3 p-2.5 bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
                                        <div className="min-w-0 flex-1">
                                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase block truncate">{p.name}</span>
                                            <span className="text-[10px] font-semibold text-blue-600 uppercase">{p.unit}</span>
                                        </div>
                                        <input
                                            type="number"
                                            value={selectedQuantities[p.id] || ''}
                                            onChange={(e) => setSelectedQuantities(prev => ({ ...prev, [p.id]: e.target.value }))}
                                            placeholder="0"
                                            className="w-24 h-8 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md px-2.5 text-xs font-bold text-center outline-none focus:border-blue-500"
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setShowPrintModal(false)}
                                className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    doPrint();
                                    setShowPrintModal(false);
                                }}
                                className="h-9 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-xs"
                            >
                                Konfirmasi &amp; Cetak
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
