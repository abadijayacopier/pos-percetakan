import { useState, useEffect, useRef, useMemo } from 'react';
import { formatRupiah } from '../../utils';
import {
    FiSearch, FiTrash2, FiShoppingBag,
    FiX, FiSave, FiCreditCard,
    FiMaximize2, FiMinimize2, FiUser,
    FiCornerDownLeft, FiInfo, FiClock, FiSliders
} from 'react-icons/fi';
import PosQtyInput from './PosQtyInput';

const createBannerCartId = () => `banner-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

const parseScanInput = (raw) => {
    const trimmed = String(raw || '').trim();
    const match = trimmed.match(/^(\d+)\*(.*)$/);
    if (match) {
        return {
            qty: Math.max(1, parseInt(match[1], 10) || 1),
            query: match[2].trim().toLowerCase(),
            hasMultiplier: true,
        };
    }
    return {
        qty: 1,
        query: trimmed.toLowerCase(),
        hasMultiplier: false,
    };
};

export default function SupermarketPosView({
    products = [],
    cart = [],
    addToCart,
    updateQty,
    removeFromCart,
    clearCart,
    subtotal = 0,
    globalDiscount = 0,
    taxEnabled = false,
    setTaxEnabled,
    taxPercentage = 11,
    setTaxPercentage,
    taxAmount = 0,
    finalTotal = 0,
    customerName = 'Umum',
    printerName = '',
    openPayment,
    saveQueue,
    openCustomerModal,
    openDiscountModal,
    openPendingModal,
    openCalculator,
    openCashDrawer,
    openRecapModal,
    openHelpModal,
    user,
    storeSettings,
    onClose,
    searchInputRef,
    hasOpenModal = false,
}) {
    const [barcodeInput, setBarcodeInput] = useState('');
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [selectedSugIndex, setSelectedSugIndex] = useState(0);
    const [selectedRowIdx, setSelectedRowIdx] = useState(0);
    const [isFullscreen, setIsFullscreen] = useState(() => !!document.fullscreenElement);
    const [currentTime, setCurrentTime] = useState(() => new Date());
    const [stationNota] = useState(() => `POS-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}`);
    const [showMobileInfo, setShowMobileInfo] = useState(false);
    const localInputRef = useRef(null);
    const mobileInputRef = useRef(null);

    const [bannerModalProduct, setBannerModalProduct] = useState(null);
    const [bannerLength, setBannerLength] = useState(1);
    const [bannerWidth, setBannerWidth] = useState(1);
    const [bannerQty, setBannerQty] = useState(1);
    const [bannerFinishing, setBannerFinishing] = useState('Mata Ayam 4 Sudut');
    const [bannerNote, setBannerNote] = useState('');

    useEffect(() => {
        const activeInput = (typeof window !== 'undefined' && window.innerWidth < 768 && mobileInputRef.current)
            ? mobileInputRef.current
            : localInputRef.current;

        activeInput?.focus();
        if (searchInputRef) {
            searchInputRef.current = activeInput;
        }
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
        document.addEventListener('fullscreenchange', onFsChange);
        return () => {
            if (searchInputRef) {
                searchInputRef.current = null;
            }
            clearInterval(timer);
            document.removeEventListener('fullscreenchange', onFsChange);
        };
    }, [searchInputRef]);

    const focusSearchInput = () => {
        const activeInput = (typeof window !== 'undefined' && window.innerWidth < 768 && mobileInputRef.current)
            ? mobileInputRef.current
            : localInputRef.current;
        activeInput?.focus();
    };

    const parsedInput = useMemo(() => parseScanInput(barcodeInput), [barcodeInput]);

    const suggestions = useMemo(() => {
        const query = parsedInput.query;
        if (!query) return [];
        return products.filter((p) => {
            const code = (p.code || p.sku || '').toLowerCase();
            const name = (p.name || '').toLowerCase();
            const cat = (p.category || '').toLowerCase();
            return code.includes(query) || name.includes(query) || cat.includes(query);
        }).slice(0, 8);
    }, [parsedInput.query, products]);

    const safeSelectedIdx = cart.length === 0 ? -1 : Math.min(Math.max(selectedRowIdx, 0), cart.length - 1);
    const selectedCartItem = safeSelectedIdx >= 0 ? cart[safeSelectedIdx] : null;

    const totalQty = useMemo(() => cart.reduce((acc, it) => acc + (Number(it.quantity) || 1), 0), [cart]);
    const itemDiscountTotal = useMemo(
        () => cart.reduce((acc, it) => acc + (Number(it.discount) || 0) * (Number(it.quantity) || 1), 0),
        [cart]
    );

    const isBannerProduct = (prod) => {
        if (!prod) return false;
        const cat = (prod.category || '').toLowerCase();
        const unit = (prod.unit || '').toLowerCase();
        const name = (prod.name || '').toLowerCase();
        return cat.includes('banner') || cat.includes('spanduk') || cat.includes('outdoor') ||
            unit === 'm2' || unit === 'meter' || unit === 'm²' ||
            name.includes('banner') || name.includes('spanduk') || name.includes('baliho') ||
            name.includes('flexi') || name.includes('albatros');
    };

    const triggerProductAdd = (prod, qty = 1) => {
        const cleanQty = Math.max(1, parseInt(qty, 10) || 1);
        if (isBannerProduct(prod)) {
            setBannerModalProduct(prod);
            setBannerLength(1);
            setBannerWidth(1);
            setBannerQty(cleanQty);
            setBannerFinishing('Mata Ayam 4 Sudut');
            setBannerNote('');
        } else {
            const existingIdx = cart.findIndex((item) => item.id === prod.id);
            addToCart?.(prod, cleanQty);
            setSelectedRowIdx(existingIdx >= 0 ? existingIdx : cart.length);
        }
        setBarcodeInput('');
        setShowSuggestions(false);
        setSelectedSugIndex(0);
        setTimeout(() => focusSearchInput(), 20);
    };

    const confirmBannerAdd = () => {
        if (!bannerModalProduct) return;
        const l = Math.max(0.1, parseFloat(bannerLength) || 1);
        const w = Math.max(0.1, parseFloat(bannerWidth) || 1);
        const q = Math.max(1, parseInt(bannerQty, 10) || 1);
        const area = Math.max(1, Math.round((l * w) * 100) / 100);
        const unitPrice = bannerModalProduct.sellPrice || bannerModalProduct.price || 0;
        const totalPiecePrice = Math.round(area * unitPrice);

        const bannerCartItem = {
            ...bannerModalProduct,
            id: createBannerCartId(),
            name: `${bannerModalProduct.name} (${l}x${w}m)`,
            sellPrice: totalPiecePrice,
            price: totalPiecePrice,
            quantity: q,
            note: `Ukuran: ${l}m x ${w}m (${area} m²) • Finishing: ${bannerFinishing}${bannerNote ? ` • ${bannerNote}` : ''}`,
            bannerMeta: {
                length: l,
                width: w,
                area,
                basePricePerM2: unitPrice,
                finishing: bannerFinishing,
            },
        };

        addToCart?.(bannerCartItem, q);
        setSelectedRowIdx(cart.length);
        setBannerModalProduct(null);
        setTimeout(() => focusSearchInput(), 60);
    };

    const handleTableRowKeyAction = (e) => {
        if (cart.length === 0 || safeSelectedIdx < 0 || !selectedCartItem) return false;
        if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSelectedRowIdx((prev) => Math.max(0, Math.min(prev, cart.length - 1) - 1));
            return true;
        }
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSelectedRowIdx((prev) => Math.min(cart.length - 1, Math.max(0, prev) + 1));
            return true;
        }
        if (e.key === '+' || e.key === '=') {
            e.preventDefault();
            updateQty?.(selectedCartItem.id, 1, false);
            return true;
        }
        if (e.key === '-') {
            e.preventDefault();
            updateQty?.(selectedCartItem.id, -1, false);
            if ((selectedCartItem.quantity || 1) <= 1) {
                setSelectedRowIdx(Math.max(0, safeSelectedIdx - 1));
            }
            return true;
        }
        if (e.key === 'Delete') {
            e.preventDefault();
            removeFromCart?.(safeSelectedIdx);
            setSelectedRowIdx(Math.max(0, safeSelectedIdx - 1));
            return true;
        }
        return false;
    };

    // Global table navigation & +/-/Delete when cursor is not inside an editable input
    useEffect(() => {
        const onWindowKeyDown = (e) => {
            if (hasOpenModal || bannerModalProduct) return;
            const tag = e.target?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === '+' || e.key === '=' || e.key === '-' || e.key === 'Delete') {
                if (cart.length === 0 || safeSelectedIdx < 0 || !selectedCartItem) return;
                if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSelectedRowIdx(Math.max(0, safeSelectedIdx - 1));
                } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSelectedRowIdx(Math.min(cart.length - 1, safeSelectedIdx + 1));
                } else if (e.key === '+' || e.key === '=') {
                    e.preventDefault();
                    updateQty?.(selectedCartItem.id, 1, false);
                } else if (e.key === '-') {
                    e.preventDefault();
                    updateQty?.(selectedCartItem.id, -1, false);
                } else if (e.key === 'Delete') {
                    e.preventDefault();
                    removeFromCart?.(safeSelectedIdx);
                    setSelectedRowIdx(Math.max(0, safeSelectedIdx - 1));
                }
            }
        };
        window.addEventListener('keydown', onWindowKeyDown);
        return () => window.removeEventListener('keydown', onWindowKeyDown);
    }, [hasOpenModal, bannerModalProduct, cart.length, safeSelectedIdx, selectedCartItem, updateQty, removeFromCart]);

    const handleInputKeyDown = (e) => {
        if (e.ctrlKey && e.key === 'Enter') {
            e.preventDefault();
            if (cart.length > 0) openPayment?.();
            return;
        }

        const dropdownVisible = showSuggestions && suggestions.length > 0;
        if (dropdownVisible) {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedSugIndex((prev) => (prev + 1) % suggestions.length);
                return;
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedSugIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
                return;
            }
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                setShowSuggestions(false);
                return;
            }
        }

        if (!dropdownVisible && barcodeInput.trim() === '') {
            if (handleTableRowKeyAction(e)) return;
        }

        if (e.key === 'Enter') {
            e.preventDefault();
            handleSubmitInput();
        }
    };

    const handleSubmitInput = () => {
        const dropdownVisible = showSuggestions && suggestions.length > 0;
        if (dropdownVisible) {
            const chosen = suggestions[selectedSugIndex] || suggestions[0];
            if (chosen) triggerProductAdd(chosen, parsedInput.qty);
            return;
        }
        if (parsedInput.query) {
            const exact = products.find((p) =>
                (p.code || '').toLowerCase() === parsedInput.query ||
                (p.sku || '').toLowerCase() === parsedInput.query
            );
            if (exact) {
                triggerProductAdd(exact, parsedInput.qty);
                return;
            }
            if (suggestions.length > 0) {
                triggerProductAdd(suggestions[0], parsedInput.qty);
                return;
            }
        }
        focusSearchInput();
    };

    const toggleFullscreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    };

    const handleToggleTax = () => {
        setTaxEnabled?.((prev) => {
            const next = !prev;
            localStorage.setItem('pos_tax_active', String(next));
            return next;
        });
    };

    const handleTaxRateChange = (rate) => {
        setTaxPercentage?.(rate);
        localStorage.setItem('pos_tax_rate', String(rate));
    };

    const storeName = storeSettings?.name || 'FOTOCOPY ABADI JAYA';

    const shortcutStrip = [
        { k: 'F1', label: 'Bantuan', onClick: openHelpModal },
        { k: 'F2', label: 'Cari', action: 'focusSearch' },
        { k: 'F3', label: 'Pelanggan', onClick: openCustomerModal },
        { k: 'F4', label: 'Keluar', onClick: onClose, danger: true },
        { k: 'F5', label: 'Pending', onClick: openPendingModal },
        { k: 'F6', label: 'Tahan', onClick: saveQueue },
        { k: 'F7', label: 'Kalkulator', onClick: openCalculator },
        { k: 'F8', label: 'Laci', onClick: openCashDrawer },
        { k: 'F9', label: 'Diskon', onClick: openDiscountModal },
        { k: 'F10', label: 'Rekap', onClick: openRecapModal },
        { k: 'F11', label: 'Layar', onClick: toggleFullscreen },
        { k: 'F12', label: 'Validasi', onClick: openPayment, primary: true },
        {
            k: '+/-',
            label: 'Qty',
            onClick: () => {
                if (selectedCartItem) updateQty?.(selectedCartItem.id, 1, false);
            },
        },
        {
            k: 'Del',
            label: 'Hapus',
            danger: true,
            onClick: () => {
                if (safeSelectedIdx >= 0) {
                    removeFromCart?.(safeSelectedIdx);
                    setSelectedRowIdx(Math.max(0, safeSelectedIdx - 1));
                }
            },
        },
    ];

    return (
        <div className="fixed inset-0 z-[100] h-dvh w-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-pos select-none overflow-hidden">
            {/* 1A. DESKTOP BLUE POS DISPLAY BANNER (MD+) */}
            <header className="hidden md:flex bg-[#0b4a8b] dark:bg-[#072f5c] text-white border-b-2 border-blue-500 px-4 py-2.5 items-center justify-between gap-3 shrink-0 shadow-md">
                <div className="flex items-center gap-3.5 w-full md:w-auto min-w-0">
                    <div className="h-11 px-3 rounded-lg bg-white text-[#0b4a8b] border border-blue-200 shadow-sm flex items-center gap-2 shrink-0">
                        <span className="material-symbols-outlined text-2xl font-black text-blue-600">point_of_sale</span>
                        <div className="leading-none">
                            <span className="text-[10px] font-black tracking-wider uppercase block text-blue-500">ABADI</span>
                            <span className="text-sm font-black tracking-tight uppercase block text-[#0b4a8b]">POS</span>
                        </div>
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[11px] text-sky-200 font-medium font-sans leading-none">
                            <span className="px-2 py-0.5 rounded bg-white/15 border border-white/20 text-white text-[10px] font-pos font-black uppercase tracking-wider">
                                Terminal Kasir
                            </span>
                            <span>IP: {window.location.hostname}</span>
                            <span className="hidden sm:inline-flex items-center gap-1.5 text-sky-100">
                                <span className="size-1.5 rounded-full bg-emerald-400" />
                                DB Terhubung
                            </span>
                        </div>
                        <div className="flex items-baseline gap-2 mt-1 min-w-0">
                            <h1 className="text-base sm:text-lg font-pos font-black tracking-tight uppercase text-white truncate leading-none">
                                {storeName}
                            </h1>
                            <span className="hidden sm:inline text-sky-200/90 text-[11px] font-semibold font-sans uppercase tracking-wider shrink-0">
                                | Kasir Terpadu
                            </span>
                        </div>
                    </div>
                </div>

                {/* BIG RUNNING TOTAL BELANJA DISPLAY */}
                <div className="flex items-center justify-end gap-4 w-full md:w-auto shrink-0">
                    <div className="text-right tabular-nums flex flex-col justify-center">
                        <div className="text-[10px] font-pos font-black uppercase tracking-[0.18em] text-sky-200 flex items-center justify-end gap-1.5">
                            <span className="size-2 rounded-full bg-sky-300 animate-pulse" />
                            TOTAL BELANJA
                        </div>
                        <div className="text-3xl lg:text-[2.5rem] font-pos font-black tracking-tight text-white leading-none mt-1">
                            {formatRupiah(finalTotal)}
                        </div>
                    </div>

                    <div className="hidden sm:block h-9 w-px bg-white/15 shrink-0" />

                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={toggleFullscreen}
                            className="size-9 flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-lg border border-white/20 text-white transition-colors cursor-pointer"
                            title="Layar Penuh (F11)"
                            aria-label="Layar Penuh"
                        >
                            {isFullscreen ? <FiMinimize2 size={16} /> : <FiMaximize2 size={16} />}
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="h-9 px-3.5 bg-rose-600 hover:bg-rose-500 rounded-lg border border-rose-400/40 text-white transition-colors flex items-center gap-1.5 text-xs font-pos font-black uppercase tracking-wider cursor-pointer"
                            title="Keluar ke Dashboard (F4)"
                        >
                            <FiX size={15} />
                            <span className="hidden sm:inline">Keluar (F4)</span>
                        </button>
                    </div>
                </div>
            </header>

            {/* 1B. MOBILE COMPACT HEADER (BELOW MD) */}
            <header className="flex md:hidden bg-[#0b4a8b] dark:bg-[#072f5c] text-white border-b-2 border-blue-500 px-3 py-1.5 items-center justify-between gap-2 shrink-0 shadow-md">
                <div className="flex items-center gap-2 min-w-0">
                    <div className="size-8 rounded-lg bg-white text-[#0b4a8b] border border-blue-200 shadow-xs flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-lg font-black text-blue-600">point_of_sale</span>
                    </div>
                    <div className="min-w-0">
                        <h1 className="text-xs font-pos font-black uppercase text-white truncate leading-tight">
                            {storeName}
                        </h1>
                        <div className="flex items-center gap-1.5 text-[10px] text-sky-200 font-sans leading-none mt-0.5">
                            <span className="size-1.5 rounded-full bg-emerald-400 shrink-0" />
                            <span className="truncate">{user?.name || user?.username || 'Kasir'} • {stationNota}</span>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right tabular-nums">
                        <div className="text-[9px] font-pos font-black uppercase tracking-wider text-sky-200">
                            TOTAL
                        </div>
                        <div className="text-base font-pos font-black tracking-tight text-white leading-none">
                            {formatRupiah(finalTotal)}
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => setShowMobileInfo((prev) => !prev)}
                        className={`size-7 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${showMobileInfo
                            ? 'bg-sky-400 text-slate-950 border-sky-300'
                            : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                            }`}
                        title="Info Transaksi & Kasir"
                        aria-label="Info Transaksi"
                    >
                        <FiInfo size={14} />
                    </button>

                    <button
                        type="button"
                        onClick={onClose}
                        className="size-7 bg-rose-600 hover:bg-rose-500 rounded-lg border border-rose-400/40 text-white transition-colors flex items-center justify-center cursor-pointer shrink-0"
                        title="Keluar (F4)"
                        aria-label="Keluar"
                    >
                        <FiX size={15} />
                    </button>
                </div>
            </header>

            {/* MOBILE INFO DRAWER / POPOVER (IF TOGGLED) */}
            {showMobileInfo && (
                <div className="md:hidden bg-[#083a6e] dark:bg-slate-900 border-b border-blue-400/40 text-white px-3 py-2 text-[11px] font-sans space-y-1.5 shrink-0">
                    <div className="flex justify-between items-center text-sky-200">
                        <span>Waktu / Shift</span>
                        <span className="font-pos font-bold text-white tabular-nums">
                            {currentTime.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit' })} • {currentTime.toLocaleTimeString('id-ID')} (#1)
                        </span>
                    </div>
                    <div className="flex justify-between items-center text-sky-200">
                        <span>Printer</span>
                        <span className="font-semibold text-white truncate">{printerName || 'Default System'}</span>
                    </div>
                    <div className="flex justify-between items-center text-sky-200 pt-1 border-t border-white/10">
                        <span>Diskon Nota (F9)</span>
                        <button
                            type="button"
                            onClick={() => {
                                setShowMobileInfo(false);
                                openDiscountModal();
                            }}
                            className="font-pos font-bold text-sky-300 hover:underline cursor-pointer"
                        >
                            {Number(globalDiscount || 0) > 0 ? `-Rp ${Number(globalDiscount).toLocaleString('id-ID')}` : 'Atur Diskon'}
                        </button>
                    </div>
                </div>
            )}

            {/* 2. SLIM STATUS / CUSTOMER / PPN TICKER BAR */}
            <div className="bg-sky-50 dark:bg-slate-900 border-b border-blue-200/90 dark:border-slate-800 px-3 md:px-4 py-1.5 min-h-[36px] md:min-h-[40px] flex items-center justify-between gap-2 text-xs shrink-0 font-sans overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-2 min-w-0 shrink-0">
                    <span className="hidden md:inline text-blue-900 dark:text-sky-300 font-pos font-black uppercase tracking-wide truncate text-[11px]">
                        SELAMAT DATANG DI {storeName}
                    </span>
                    <span className="hidden md:block h-4 w-px bg-blue-200 dark:bg-slate-700 shrink-0" />
                    <button
                        type="button"
                        onClick={openCustomerModal}
                        className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded-md bg-white dark:bg-slate-800 border border-blue-300 dark:border-slate-700 text-blue-700 dark:text-sky-300 hover:bg-blue-50 dark:hover:bg-slate-700 transition-colors shrink-0 cursor-pointer text-[11px]"
                        title="Ganti Pelanggan (F3)"
                    >
                        <FiUser size={12} />
                        <span className="truncate max-w-[120px] sm:max-w-none">
                            Pelanggan: <strong className="font-bold">{customerName}</strong>
                        </span>
                        <kbd className="hidden sm:inline px-1 py-0.5 rounded bg-blue-50 dark:bg-slate-900 border border-blue-200 dark:border-slate-600 text-[10px] font-pos font-black text-blue-700 dark:text-sky-300 leading-none">
                            F3
                        </kbd>
                    </button>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    {/* Mobile Quick Action Pills: Pending & Calculator */}
                    <button
                        type="button"
                        onClick={openPendingModal}
                        className="md:hidden h-7 px-2 inline-flex items-center gap-1 rounded-md bg-white dark:bg-slate-800 border border-blue-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-blue-50 text-[11px] cursor-pointer"
                        title="Antrean Transaksi (F5)"
                    >
                        <FiClock size={12} className="text-amber-500" />
                        <span>Antrean</span>
                    </button>

                    <button
                        type="button"
                        onClick={openCalculator}
                        className="md:hidden h-7 px-2 inline-flex items-center gap-1 rounded-md bg-white dark:bg-slate-800 border border-blue-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-blue-50 text-[11px] cursor-pointer"
                        title="Kalkulator Dimensi Percetakan (F7)"
                    >
                        <FiSliders size={12} className="text-sky-600" />
                        <span>Dimensi</span>
                    </button>

                    {/* PPN Controller */}
                    <div className="h-7 px-2 sm:px-2.5 flex items-center gap-1.5 sm:gap-2 bg-white dark:bg-slate-950 rounded-md border border-blue-200 dark:border-slate-700 shrink-0">
                        <label className="flex items-center gap-1 sm:gap-1.5 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={taxEnabled}
                                onChange={handleToggleTax}
                                className="accent-blue-600 size-3.5 rounded cursor-pointer"
                            />
                            <span className="text-[11px] font-pos font-black uppercase text-blue-800 dark:text-sky-300">PPN</span>
                        </label>
                        {taxEnabled && (
                            <div className="flex items-center gap-1 border-l border-slate-200 dark:border-slate-700 pl-1.5 sm:pl-2">
                                {[11, 12, 10, 0].map((rate) => (
                                    <button
                                        key={rate}
                                        type="button"
                                        onClick={() => handleTaxRateChange(rate)}
                                        className={`px-1.5 py-0.5 rounded text-[10px] font-pos font-black transition-colors cursor-pointer ${taxPercentage === rate
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-100'
                                            }`}
                                    >
                                        {rate}%
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <span className="hidden sm:inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-blue-600 text-white text-[10px] font-pos font-black uppercase tracking-wider">
                        <span className="size-1.5 rounded-full bg-emerald-300" />
                        SIAP TRANSAKSI
                    </span>
                </div>
            </div>

            {/* 3. CENTER FULL-WIDTH CASHIER TABLE (DESKTOP) & TOUCH CARDS (MOBILE) */}
            <div className="flex-1 min-h-0 overflow-y-auto bg-white dark:bg-slate-950 custom-scrollbar">
                {cart.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center p-4 sm:p-8 text-center text-slate-500 font-sans">
                        <div className="size-12 sm:size-14 rounded-2xl bg-blue-50 dark:bg-slate-900 border border-blue-200/80 dark:border-slate-800 flex items-center justify-center mb-3 shadow-xs">
                            <FiShoppingBag size={26} className="text-blue-600 dark:text-sky-400" />
                        </div>
                        <h3 className="text-sm sm:text-base font-pos font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                            Terminal Kasir Siap
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mt-1 px-4">
                            Scan barcode atau ketik PLU / nama produk di kolom <strong>Data Masukan</strong> di bawah.
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-2.5 mt-4 sm:mt-5 w-full max-w-xl px-4 sm:px-0">
                            <div className="px-3.5 py-2 sm:py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-left">
                                <span className="inline-block px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-sky-300 font-pos font-black text-[11px]">
                                    5*KODE
                                </span>
                                <div className="font-bold text-xs text-slate-800 dark:text-slate-200 mt-1">Qty Banyak</div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">Contoh: 5*buku</div>
                            </div>
                            <button
                                type="button"
                                onClick={focusSearchInput}
                                className="px-3.5 py-2 sm:py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 hover:bg-blue-50/70 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-left transition-colors cursor-pointer"
                            >
                                <kbd className="inline-block px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-sky-300 font-pos font-black text-[11px]">
                                    F2
                                </kbd>
                                <div className="font-bold text-xs text-slate-800 dark:text-slate-200 mt-1">Fokus Input</div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">Arahkan ke pencarian</div>
                            </button>
                            <div className="px-3.5 py-2 sm:py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-left">
                                <kbd className="inline-block px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 font-pos font-black text-[11px]">
                                    F12
                                </kbd>
                                <div className="font-bold text-xs text-slate-800 dark:text-slate-200 mt-1">Validasi Bayar</div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">Selesaikan transaksi</div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <>
                        {/* MOBILE TOUCH-FRIENDLY ITEM CARDS (SHOWN ON MOBILE) */}
                        <div className="block md:hidden p-2.5 space-y-2">
                            {cart.map((item, idx) => {
                                const unitPrice = Number(item.sellPrice || item.price || 0);
                                const qty = Number(item.quantity || 1);
                                const disc = Number(item.discount || 0);
                                const totalDisc = disc * qty;
                                const sub = Math.max(0, (unitPrice - disc) * qty);
                                const isSelected = idx === safeSelectedIdx;

                                return (
                                    <div
                                        key={item.id}
                                        onClick={() => setSelectedRowIdx(idx)}
                                        className={`p-2.5 rounded-xl border transition-all cursor-pointer ${isSelected
                                            ? 'bg-blue-50/90 dark:bg-blue-950/40 border-blue-500 ring-1 ring-blue-500/50 shadow-xs'
                                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-300'
                                            }`}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className="px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-sky-300 font-pos font-black text-[10px]">
                                                        {item.code || item.sku || `PLU-${idx + 1}`}
                                                    </span>
                                                    <span className="font-pos font-black text-xs uppercase text-slate-900 dark:text-slate-100 truncate">
                                                        {item.name}
                                                    </span>
                                                </div>
                                                {item.note && (
                                                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                                                        {item.note}
                                                    </div>
                                                )}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    removeFromCart?.(idx);
                                                    setSelectedRowIdx(Math.max(0, idx - 1));
                                                }}
                                                className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer shrink-0"
                                                title="Hapus item"
                                            >
                                                <FiTrash2 size={14} />
                                            </button>
                                        </div>

                                        <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                                            <div className="text-[11px] font-sans">
                                                <span className="text-slate-400">@</span>{' '}
                                                <span className="font-bold text-slate-700 dark:text-slate-300 font-pos tabular-nums">
                                                    Rp {unitPrice.toLocaleString('id-ID')}
                                                </span>
                                                {totalDisc > 0 && (
                                                    <span className="ml-1 text-[10px] text-rose-500 font-bold tabular-nums">
                                                        (-Rp {totalDisc.toLocaleString('id-ID')})
                                                    </span>
                                                )}
                                            </div>

                                            <div className="flex items-center gap-2.5">
                                                {/* Mobile Stepper */}
                                                <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 overflow-hidden">
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            updateQty?.(item.id, Math.max(1, qty - 1), true);
                                                        }}
                                                        className="size-7 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 transition-all text-xs font-black cursor-pointer"
                                                        title="Kurang 1"
                                                    >
                                                        -
                                                    </button>
                                                    <span className="px-2 text-xs font-pos font-black text-slate-900 dark:text-white tabular-nums min-w-[26px] text-center">
                                                        {qty}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            updateQty?.(item.id, qty + 1, true);
                                                        }}
                                                        className="size-7 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 transition-all text-xs font-black cursor-pointer"
                                                        title="Tambah 1"
                                                    >
                                                        +
                                                    </button>
                                                </div>

                                                {/* Subtotal */}
                                                <div className="text-right font-pos font-black text-xs sm:text-sm text-blue-700 dark:text-sky-400 tabular-nums min-w-[65px]">
                                                    Rp {sub.toLocaleString('id-ID')}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* DESKTOP 8-COLUMN TABLE (SHOWN ON TABLET / DESKTOP MD+) */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-left border-collapse font-sans text-xs">
                                <thead className="sticky top-0 z-10 shadow-xs">
                                    <tr className="bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-b-2 border-blue-200 dark:border-slate-700 text-[11px] font-bold uppercase tracking-wider">
                                        <th className="py-2.5 px-2.5 w-11 text-center border-r border-slate-200 dark:border-slate-800">No</th>
                                        <th className="py-2.5 px-3 w-32 border-r border-slate-200 dark:border-slate-800">Kode / PLU</th>
                                        <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800">Nama Produk</th>
                                        <th className="py-2.5 px-3 w-36 text-center border-r border-slate-200 dark:border-slate-800">Qty</th>
                                        <th className="py-2.5 px-3 w-32 text-right border-r border-slate-200 dark:border-slate-800">Harga Satuan</th>
                                        <th className="py-2.5 px-3 w-28 text-right border-r border-slate-200 dark:border-slate-800">Diskon Item</th>
                                        <th className="py-2.5 px-3 w-36 text-right border-r border-slate-200 dark:border-slate-800">Subtotal</th>
                                        <th className="py-2.5 px-2.5 w-14 text-center">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                    {cart.map((item, idx) => {
                                        const unitPrice = Number(item.sellPrice || item.price || 0);
                                        const qty = Number(item.quantity || 1);
                                        const disc = Number(item.discount || 0);
                                        const totalDisc = disc * qty;
                                        const sub = Math.max(0, (unitPrice - disc) * qty);
                                        const isSelected = idx === safeSelectedIdx;
                                        const cellBorder = isSelected ? 'border-blue-500/70' : 'border-slate-200/80 dark:border-slate-800';

                                        return (
                                            <tr
                                                key={item.id}
                                                onClick={() => setSelectedRowIdx(idx)}
                                                className={`cursor-pointer transition-colors ${isSelected
                                                    ? 'bg-blue-600 text-white'
                                                    : 'bg-white dark:bg-slate-950 even:bg-slate-50/80 dark:even:bg-slate-900/40 hover:bg-blue-50 dark:hover:bg-slate-900 text-slate-900 dark:text-slate-100'
                                                    }`}
                                            >
                                                <td className={`py-2 px-2.5 text-center font-pos font-black tabular-nums border-r ${cellBorder} ${isSelected ? 'text-white' : 'text-slate-500'}`}>
                                                    {idx + 1}
                                                </td>
                                                <td className={`py-2 px-3 font-pos font-black text-xs tabular-nums border-r ${cellBorder} ${isSelected ? 'text-sky-100' : 'text-blue-700 dark:text-sky-400'}`}>
                                                    {item.code || item.sku || `0000${idx + 1}`}
                                                </td>
                                                <td className={`py-2 px-3 border-r ${cellBorder}`}>
                                                    <span className="font-pos font-black uppercase text-xs block leading-tight">{item.name}</span>
                                                    {item.note && (
                                                        <span className={`block text-[10px] font-medium mt-0.5 ${isSelected ? 'text-sky-100' : 'text-slate-500 dark:text-slate-400'}`}>
                                                            {item.note}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className={`py-2 px-3 text-center border-r ${cellBorder}`}>
                                                    <PosQtyInput
                                                        quantity={qty}
                                                        maxStock={item.bannerMeta ? null : item.stock}
                                                        onChangeQty={(val, isAbs) => updateQty?.(item.id, val, isAbs)}
                                                        onCommitEnter={() => focusSearchInput()}
                                                        variant="blue"
                                                        selected={isSelected}
                                                    />
                                                </td>
                                                <td className={`py-2 px-3 text-right font-pos font-bold tabular-nums border-r ${cellBorder} ${isSelected ? 'text-white' : 'text-slate-700 dark:text-slate-200'}`}>
                                                    Rp {unitPrice.toLocaleString('id-ID')}
                                                </td>
                                                <td className={`py-2 px-3 text-right font-pos font-bold tabular-nums border-r ${cellBorder} ${isSelected
                                                    ? (totalDisc > 0 ? 'text-amber-200' : 'text-sky-200/70')
                                                    : (totalDisc > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400')
                                                    }`}>
                                                    {totalDisc > 0 ? `-Rp ${totalDisc.toLocaleString('id-ID')}` : '0'}
                                                </td>
                                                <td className={`py-2 px-3 text-right font-pos font-black text-sm tabular-nums border-r ${cellBorder} ${isSelected ? 'text-white' : 'text-blue-700 dark:text-sky-400'}`}>
                                                    Rp {sub.toLocaleString('id-ID')}
                                                </td>
                                                <td className="py-2 px-2.5 text-center">
                                                    <button
                                                        type="button"
                                                        tabIndex={-1}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            removeFromCart?.(idx);
                                                            setSelectedRowIdx(Math.max(0, idx - 1));
                                                        }}
                                                        className={`p-1.5 rounded-md transition-colors cursor-pointer ${isSelected
                                                            ? 'text-white/90 hover:text-white hover:bg-rose-500/80'
                                                            : 'text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20'
                                                            }`}
                                                        title="Hapus baris (Del)"
                                                    >
                                                        <FiTrash2 size={14} />
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </div>

            {/* 4A. DESKTOP 3-COLUMN POS CONSOLE DOCK (SHOWN ON MD+) */}
            <div className="hidden md:block bg-[#0b4a8b] dark:bg-[#072f5c] text-white border-t-2 border-blue-500 px-4 py-2.5 shrink-0">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
                    {/* COLUMN 1: TRANSACTION METADATA */}
                    <div className="lg:col-span-3 bg-[#083a6e]/80 dark:bg-slate-900/60 border border-white/15 rounded-xl px-3.5 py-2 flex flex-col justify-between divide-y divide-white/10 text-[11px] font-sans">
                        <div className="py-1 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                            <span className="text-sky-200/80 font-medium shrink-0">Tgl / Waktu</span>
                            <span className="font-pos font-bold text-white tabular-nums text-right">
                                {currentTime.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' })} • {currentTime.toLocaleTimeString('id-ID')}
                            </span>
                        </div>
                        <div className="py-1 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                            <span className="text-sky-200/80 font-medium shrink-0">Nota / Shift</span>
                            <span className="font-pos font-bold text-white tabular-nums text-right">{stationNota} • #1</span>
                        </div>
                        <div className="py-1 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                            <span className="text-sky-200/80 font-medium shrink-0">Kasir</span>
                            <span className="font-pos font-bold text-white uppercase truncate text-right">{user?.name || user?.username || 'ADMIN'}</span>
                        </div>
                        <div className="py-1 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                            <span className="text-sky-200/80 font-medium shrink-0">Pelanggan</span>
                            <button
                                type="button"
                                onClick={openCustomerModal}
                                className="font-pos font-bold text-sky-200 hover:text-white underline decoration-sky-300/60 underline-offset-2 truncate text-right cursor-pointer"
                                title="Klik untuk ganti pelanggan (F3)"
                            >
                                {customerName}
                            </button>
                        </div>
                        <div className="py-1 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                            <span className="text-sky-200/80 font-medium shrink-0">Printer</span>
                            <span className="font-semibold text-white/95 truncate text-right">{printerName || 'Default System'}</span>
                        </div>
                    </div>

                    {/* COLUMN 2: ITEM/QTY COUNTERS + DATA MASUKAN INPUT & UPWARD AUTOCOMPLETE */}
                    <div className="lg:col-span-5 flex flex-col justify-between gap-2 relative">
                        <div className="bg-[#083a6e]/80 dark:bg-slate-900/60 border border-white/15 rounded-xl px-3.5 py-2 grid grid-cols-2 divide-x divide-white/15 text-xs tabular-nums">
                            <div className="flex items-center justify-between pr-3">
                                <span className="text-sky-200/85 font-semibold font-sans">Item Produk</span>
                                <span className="font-pos font-black text-base text-white">{cart.length}</span>
                            </div>
                            <div className="flex items-center justify-between pl-3">
                                <span className="text-sky-200/85 font-semibold font-sans">Jumlah Qty</span>
                                <span className="font-pos font-black text-base text-sky-300">{totalQty}</span>
                            </div>
                        </div>

                        <div className="relative bg-white/10 border border-white/15 rounded-xl p-2.5">
                            {/* UPWARD SUGGESTIONS POPOVER */}
                            {showSuggestions && suggestions.length > 0 && (
                                <div className="absolute left-0 right-0 bottom-full mb-2 bg-white dark:bg-slate-900 border-2 border-blue-500 rounded-xl shadow-2xl overflow-hidden z-50 divide-y divide-slate-200 dark:divide-slate-800 text-slate-900 dark:text-slate-100">
                                    <div className="px-3.5 py-1.5 bg-blue-600 text-white flex justify-between items-center text-[10px] font-bold uppercase tracking-wider font-sans">
                                        <span>
                                            Hasil Pencarian ({suggestions.length} produk)
                                            {parsedInput.hasMultiplier && (
                                                <span className="ml-2 px-1.5 py-0.5 bg-white text-blue-700 rounded font-pos font-black">
                                                    Qty x{parsedInput.qty}
                                                </span>
                                            )}
                                        </span>
                                        <span>Panah ↑ ↓ &amp; Enter</span>
                                    </div>
                                    <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                                        {suggestions.map((p, idx) => {
                                            const isSugSelected = idx === selectedSugIndex;
                                            return (
                                                <div
                                                    key={p.id}
                                                    onClick={() => triggerProductAdd(p, parsedInput.qty)}
                                                    className={`px-3.5 py-2 flex items-center justify-between cursor-pointer transition-colors ${isSugSelected
                                                        ? 'bg-blue-600 text-white'
                                                        : 'hover:bg-blue-50 dark:hover:bg-slate-800'
                                                        }`}
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <span className={`px-2 py-0.5 font-pos font-black text-[11px] rounded border shrink-0 ${isSugSelected
                                                            ? 'bg-blue-700 border-blue-400 text-white'
                                                            : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-blue-700 dark:text-sky-400'
                                                            }`}>
                                                            {p.code || p.sku || 'PLU'}
                                                        </span>
                                                        <div className="min-w-0 font-sans">
                                                            <div className="font-bold text-xs truncate">{p.name}</div>
                                                            <div className={`text-[10px] uppercase tracking-wider ${isSugSelected ? 'text-sky-100' : 'text-slate-400'}`}>
                                                                {p.category || 'RETAIL'} • Stok: {p.stock ?? '-'}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="text-right shrink-0 ml-3 tabular-nums">
                                                        <div className={`text-xs font-pos font-black ${isSugSelected ? 'text-white' : 'text-blue-700 dark:text-sky-400'}`}>
                                                            {formatRupiah(p.sellPrice || p.price)}
                                                        </div>
                                                        <div className={`text-[10px] font-sans uppercase ${isSugSelected ? 'text-sky-100' : 'text-slate-400'}`}>
                                                            {p.unit || 'PCS'}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            <div className="flex items-center justify-between gap-2 mb-1.5">
                                <label
                                    htmlFor="pos-data-masukan"
                                    className="text-[11px] font-pos font-black uppercase tracking-wider text-sky-200"
                                >
                                    Data Masukan (F2)
                                </label>
                                <span className="text-[10px] text-sky-200/90 font-sans">
                                    Ketik PLU / Nama atau <strong className="text-white">5*Kode</strong> • Enter: Tambah
                                </span>
                            </div>
                            <div className="flex items-stretch gap-2">
                                <div className="relative flex-1">
                                    <FiSearch size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-blue-700 pointer-events-none" />
                                    <input
                                        id="pos-data-masukan"
                                        ref={localInputRef}
                                        type="text"
                                        value={barcodeInput}
                                        onChange={(e) => {
                                            setBarcodeInput(e.target.value);
                                            setShowSuggestions(true);
                                            setSelectedSugIndex(0);
                                        }}
                                        onKeyDown={handleInputKeyDown}
                                        placeholder="Scan Barcode / Ketik PLU / Nama Produk..."
                                        className={`w-full h-10 pl-9 ${parsedInput.hasMultiplier ? 'pr-20' : 'pr-3'} bg-white text-slate-900 border-2 border-sky-300 focus:border-white focus:outline-none focus:ring-2 focus:ring-sky-300/40 rounded-lg text-sm font-pos font-black uppercase placeholder:text-slate-400 placeholder:font-sans placeholder:normal-case placeholder:font-medium shadow-inner`}
                                        autoFocus
                                    />
                                    {parsedInput.hasMultiplier && (
                                        <span className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-pos font-black uppercase pointer-events-none">
                                            QTY x{parsedInput.qty}
                                        </span>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={handleSubmitInput}
                                    className="h-10 px-3.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-pos font-black text-xs uppercase tracking-wider shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                                    title="Tambah ke keranjang (Enter)"
                                >
                                    <FiCornerDownLeft size={14} />
                                    <span>Enter</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* COLUMN 3: COLOR-CODED SUMMARY BOX + ACTION BUTTONS */}
                    <div className="lg:col-span-4 flex flex-col justify-between gap-2">
                        <div className="rounded-xl overflow-hidden border border-white/20 bg-white dark:bg-slate-900 text-xs font-sans tabular-nums shadow-sm">
                            <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-1.5 border-b border-slate-200 dark:border-slate-800">
                                <span className="font-medium text-slate-600 dark:text-slate-400">Total Hrg</span>
                                <span className="text-right font-pos font-bold">Rp {subtotal.toLocaleString('id-ID')}</span>
                            </div>
                            <div className="flex items-center justify-between bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-1.5 border-b border-slate-200 dark:border-slate-800">
                                <span className="font-medium text-slate-600 dark:text-slate-400">Dis. Item</span>
                                <span className="text-right font-pos font-bold text-slate-700 dark:text-slate-300">
                                    Rp {itemDiscountTotal.toLocaleString('id-ID')}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={openDiscountModal}
                                className="w-full flex items-center justify-between bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-1.5 text-left transition-colors cursor-pointer"
                                title="Klik untuk ubah diskon nota (F9)"
                            >
                                <span className="font-medium text-slate-600 dark:text-slate-400">Dis. Nota (F9)</span>
                                <span className="text-right font-pos font-bold text-rose-600 dark:text-rose-400">
                                    {Number(globalDiscount || 0) > 0 ? `-Rp ${Number(globalDiscount).toLocaleString('id-ID')}` : 'Rp 0'}
                                </span>
                            </button>
                            {taxEnabled && taxAmount > 0 && (
                                <div className="flex items-center justify-between bg-sky-50 dark:bg-slate-800 text-blue-950 dark:text-sky-200 px-3 py-1.5 border-t border-slate-200 dark:border-slate-700">
                                    <span className="font-semibold">PPN ({taxPercentage}%)</span>
                                    <span className="text-right font-pos font-bold">Rp {taxAmount.toLocaleString('id-ID')}</span>
                                </div>
                            )}
                            <div className="flex items-center justify-between bg-blue-600 text-white px-3 py-1.5 border-t border-blue-500">
                                <span className="font-pos font-black uppercase tracking-wider text-xs">Tot. Bel.</span>
                                <span className="text-right font-pos font-black text-sm sm:text-base">{formatRupiah(finalTotal)}</span>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={openPayment}
                                disabled={cart.length === 0}
                                className="flex-1 h-9 px-3 bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-slate-950 rounded-lg font-pos font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                            >
                                <FiCreditCard size={15} />
                                Validasi (F12)
                            </button>
                            <button
                                type="button"
                                onClick={saveQueue}
                                disabled={cart.length === 0}
                                className="h-9 px-3.5 bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 disabled:opacity-45 text-amber-100 rounded-lg font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors font-sans cursor-pointer"
                                title="Simpan Pending (F6)"
                            >
                                <FiSave size={14} />
                                Tahan
                            </button>
                            <button
                                type="button"
                                onClick={clearCart}
                                disabled={cart.length === 0}
                                className="size-9 bg-rose-600/85 hover:bg-rose-500 border border-rose-400/40 disabled:opacity-40 text-white rounded-lg font-bold text-xs flex items-center justify-center transition-colors cursor-pointer shrink-0"
                                title="Kosongkan Keranjang"
                                aria-label="Kosongkan Keranjang"
                            >
                                <FiTrash2 size={14} />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* 4B. MOBILE BOTTOM CASHIER DOCK (TOUCH-FRIENDLY & COMPACT) */}
            <div className="block md:hidden bg-[#0b4a8b] dark:bg-[#072f5c] text-white border-t-2 border-blue-500 p-2.5 shrink-0 space-y-2">
                {/* SEARCH INPUT ROW WITH UPWARD AUTOCOMPLETE */}
                <div className="relative">
                    {/* UPWARD SUGGESTIONS POPOVER */}
                    {showSuggestions && suggestions.length > 0 && (
                        <div className="absolute left-0 right-0 bottom-full mb-2 bg-white dark:bg-slate-900 border-2 border-blue-500 rounded-xl shadow-2xl overflow-hidden z-50 divide-y divide-slate-200 dark:divide-slate-800 text-slate-900 dark:text-slate-100">
                            <div className="px-3 py-1.5 bg-blue-600 text-white flex justify-between items-center text-[10px] font-bold uppercase tracking-wider font-sans">
                                <span>Hasil Pencarian ({suggestions.length})</span>
                                {parsedInput.hasMultiplier && (
                                    <span className="px-1.5 py-0.5 bg-white text-blue-700 rounded font-pos font-black text-[9px]">
                                        x{parsedInput.qty}
                                    </span>
                                )}
                            </div>
                            <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                                {suggestions.map((p, idx) => {
                                    const isSugSelected = idx === selectedSugIndex;
                                    return (
                                        <div
                                            key={p.id}
                                            onClick={() => triggerProductAdd(p, parsedInput.qty)}
                                            className={`px-3 py-2 flex items-center justify-between cursor-pointer transition-colors ${isSugSelected
                                                ? 'bg-blue-600 text-white'
                                                : 'hover:bg-blue-50 dark:hover:bg-slate-800'
                                                }`}
                                        >
                                            <div className="min-w-0 pr-2">
                                                <div className="font-bold text-xs truncate">{p.name}</div>
                                                <div className={`text-[10px] ${isSugSelected ? 'text-sky-100' : 'text-slate-400'}`}>
                                                    {p.code || 'PLU'} • Stok: {p.stock ?? '-'}
                                                </div>
                                            </div>
                                            <div className="text-right shrink-0 tabular-nums">
                                                <div className={`text-xs font-pos font-black ${isSugSelected ? 'text-white' : 'text-blue-700 dark:text-sky-400'}`}>
                                                    {formatRupiah(p.sellPrice || p.price)}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <div className="flex items-stretch gap-1.5">
                        <div className="relative flex-1">
                            <FiSearch size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-blue-700 pointer-events-none" />
                            <input
                                ref={mobileInputRef}
                                type="text"
                                value={barcodeInput}
                                onChange={(e) => {
                                    setBarcodeInput(e.target.value);
                                    setShowSuggestions(true);
                                    setSelectedSugIndex(0);
                                }}
                                onKeyDown={handleInputKeyDown}
                                placeholder="Scan Barcode / Cari Produk..."
                                className={`w-full h-9 pl-8 ${parsedInput.hasMultiplier ? 'pr-16' : 'pr-2.5'} bg-white text-slate-900 border-2 border-sky-300 focus:border-white focus:outline-none focus:ring-2 focus:ring-sky-300/40 rounded-lg text-xs font-pos font-black uppercase placeholder:text-slate-400 placeholder:font-sans placeholder:normal-case shadow-inner`}
                            />
                            {parsedInput.hasMultiplier && (
                                <span className="absolute right-1.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[9px] font-pos font-black uppercase pointer-events-none">
                                    x{parsedInput.qty}
                                </span>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={handleSubmitInput}
                            className="h-9 px-3 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-pos font-black text-xs uppercase shrink-0 inline-flex items-center gap-1 transition-colors cursor-pointer shadow-xs"
                            title="Tambah (Enter)"
                        >
                            <FiCornerDownLeft size={13} />
                            <span>+</span>
                        </button>
                    </div>
                </div>

                {/* BOTTOM SUMMARY & ACTION BUTTONS ROW */}
                <div className="flex items-center justify-between gap-2 pt-0.5">
                    {/* Secondary Quick Action Buttons */}
                    <div className="flex items-center gap-1.5 shrink-0">
                        <button
                            type="button"
                            onClick={clearCart}
                            disabled={cart.length === 0}
                            className="size-10 bg-rose-600 hover:bg-rose-500 border border-rose-400/40 disabled:opacity-40 text-white rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0"
                            title="Kosongkan Keranjang"
                            aria-label="Kosongkan Keranjang"
                        >
                            <FiTrash2 size={16} />
                        </button>
                        <button
                            type="button"
                            onClick={saveQueue}
                            disabled={cart.length === 0}
                            className="h-10 px-2.5 bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 disabled:opacity-40 text-amber-100 rounded-xl font-bold text-xs uppercase flex items-center justify-center gap-1 transition-colors cursor-pointer"
                            title="Simpan Pending / Tahan"
                        >
                            <FiSave size={15} />
                            <span className="text-[11px]">Tahan</span>
                        </button>
                    </div>

                    {/* Primary Large Checkout Button */}
                    <button
                        type="button"
                        onClick={openPayment}
                        disabled={cart.length === 0}
                        className="flex-1 h-10 px-3 bg-gradient-to-r from-sky-400 to-blue-400 hover:from-sky-300 hover:to-blue-300 disabled:opacity-45 text-slate-950 rounded-xl font-pos font-black text-xs sm:text-sm uppercase tracking-wide flex items-center justify-between transition-all cursor-pointer shadow-md active:scale-[0.98]"
                    >
                        <span className="flex items-center gap-1.5">
                            <FiCreditCard size={16} />
                            <span>BAYAR</span>
                        </span>
                        <span className="tabular-nums font-black text-sm">
                            {formatRupiah(finalTotal)}
                        </span>
                    </button>
                </div>
            </div>

            {/* 5. BOTTOM FUNCTION-KEY SHORTCUT STRIP (HIDDEN ON MOBILE, MD+) */}
            <div className="hidden md:block bg-[#07315e] dark:bg-slate-950 text-sky-100 border-t border-blue-700/70 px-3 py-1.5 shrink-0 font-sans">
                <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-1.5 w-full">
                    {shortcutStrip.map((sc) => (
                        <button
                            key={sc.k}
                            type="button"
                            onClick={() => (sc.action === 'focusSearch' ? focusSearchInput() : sc.onClick?.())}
                            className={`flex-1 min-w-fit h-7 px-2 rounded-md border inline-flex items-center justify-center gap-1.5 text-[11px] whitespace-nowrap transition-colors cursor-pointer ${sc.primary
                                ? 'bg-sky-400/20 border-sky-400/60 text-white hover:bg-sky-400/30 font-bold'
                                : sc.danger
                                    ? 'bg-rose-500/10 border-rose-400/30 text-rose-200 hover:bg-rose-500/20'
                                    : 'bg-white/5 border-white/10 text-sky-100 hover:bg-white/15'
                                }`}
                        >
                            <kbd className={`px-1 py-0.5 rounded text-[10px] font-pos font-black leading-none ${sc.primary
                                ? 'bg-sky-400 text-slate-950'
                                : sc.danger
                                    ? 'bg-rose-500/30 text-rose-100'
                                    : 'bg-white/10 text-sky-200'
                                }`}>
                                {sc.k}
                            </kbd>
                            <span className="font-medium">{sc.label}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* BANNER / DIMENSION FAST CALCULATION POP-UP MODAL */}
            {bannerModalProduct && (
                <div
                    className="fixed inset-0 z-[120] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
                    onClick={() => setBannerModalProduct(null)}
                    onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                            e.preventDefault();
                            setBannerModalProduct(null);
                        } else if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') {
                            e.preventDefault();
                            confirmBannerAdd();
                        }
                    }}
                >
                    <div
                        className="w-full max-w-lg bg-white dark:bg-slate-900 border-2 border-blue-500/50 rounded-2xl shadow-2xl shadow-blue-950/20 dark:shadow-blue-950/60 relative overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex justify-between items-center px-5 py-3.5 bg-gradient-to-r from-[#0b4a8b] via-[#093e76] to-[#072f5c] text-white border-b border-blue-500/40">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="size-8 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center text-sky-200 shrink-0">
                                    <span className="material-symbols-outlined text-lg">straighten</span>
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-sm font-pos font-black text-white uppercase tracking-wider truncate">
                                        {bannerModalProduct.name}
                                    </h3>
                                    <p className="text-[11px] text-sky-200 font-sans truncate">
                                        Kalkulator Dimensi • Tarif: <strong className="text-white font-pos font-black">{formatRupiah(bannerModalProduct.sellPrice || bannerModalProduct.price)}</strong> / m²
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setBannerModalProduct(null)}
                                className="p-1.5 text-white/80 hover:text-white rounded-lg bg-white/10 hover:bg-rose-600 transition-colors shrink-0 ml-3 cursor-pointer"
                                title="Tutup (Esc)"
                            >
                                <FiX size={16} />
                            </button>
                        </div>

                        <div className="p-5 space-y-3.5 font-sans text-xs">
                            {/* Pilihan Cepat Ukuran Standar */}
                            <div>
                                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                                    Pilihan Cepat Ukuran Populer:
                                </label>
                                <div className="grid grid-cols-4 gap-1.5">
                                    {[
                                        { l: '1', w: '1', label: '1 x 1m' },
                                        { l: '2', w: '1', label: '2 x 1m' },
                                        { l: '3', w: '1', label: '3 x 1m' },
                                        { l: '0.6', w: '1.6', label: 'X-Banner' }
                                    ].map((preset, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => {
                                                setBannerLength(preset.l);
                                                setBannerWidth(preset.w);
                                            }}
                                            className="py-1.5 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950/80 hover:border-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-slate-700 dark:text-slate-200 text-[11px] font-pos font-black transition-colors text-center cursor-pointer"
                                        >
                                            {preset.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-sky-200">Panjang (Meter)</label>
                                    <div className="relative">
                                        <input
                                            type="number"
                                            step="0.1"
                                            min="0.1"
                                            value={bannerLength}
                                            onChange={(e) => setBannerLength(e.target.value)}
                                            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xl font-pos font-black text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                                            autoFocus
                                        />
                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded bg-blue-600/20 text-blue-600 dark:text-sky-300 font-pos font-black text-xs">M</span>
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-sky-200">Lebar (Meter)</label>
                                    <div className="relative">
                                        <input
                                            type="number"
                                            step="0.1"
                                            min="0.1"
                                            value={bannerWidth}
                                            onChange={(e) => setBannerWidth(e.target.value)}
                                            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xl font-pos font-black text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                                        />
                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded bg-blue-600/20 text-blue-600 dark:text-sky-300 font-pos font-black text-xs">M</span>
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Finishing Banner</label>
                                    <select
                                        value={bannerFinishing}
                                        onChange={(e) => setBannerFinishing(e.target.value)}
                                        className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 text-xs cursor-pointer"
                                    >
                                        <option value="Mata Ayam 4 Sudut">Mata Ayam 4 Sudut</option>
                                        <option value="Mata Ayam Keliling">Mata Ayam Keliling</option>
                                        <option value="Selongsong Kiri/Kanan">Selongsong Kiri/Kanan</option>
                                        <option value="Selongsong Atas/Bawah">Selongsong Atas/Bawah</option>
                                        <option value="Lipat Pas Gambar">Lipat Pas Gambar</option>
                                        <option value="Lebihan Putih">Lebihan Putih</option>
                                        <option value="Tanpa Finishing">Tanpa Finishing</option>
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Jumlah Cetak (Pcs)</label>
                                    <input
                                        type="number"
                                        min="1"
                                        value={bannerQty}
                                        onChange={(e) => setBannerQty(e.target.value)}
                                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xl font-pos font-black text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Catatan Order (Opsional)</label>
                                <input
                                    type="text"
                                    value={bannerNote}
                                    onChange={(e) => setBannerNote(e.target.value)}
                                    placeholder="Contoh: File di WA pak Budi / warna dominan biru..."
                                    className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-200 focus:outline-none focus:border-blue-500 text-xs"
                                />
                            </div>

                            {(() => {
                                const l = Math.max(0.1, parseFloat(bannerLength) || 1);
                                const w = Math.max(0.1, parseFloat(bannerWidth) || 1);
                                const q = Math.max(1, parseInt(bannerQty, 10) || 1);
                                const area = Math.max(1, Math.round((l * w) * 100) / 100);
                                const unitPrice = bannerModalProduct.sellPrice || bannerModalProduct.price || 0;
                                const subtotalBanner = area * unitPrice * q;

                                return (
                                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border-2 border-blue-500/40 flex justify-between items-center shadow-inner">
                                        <div>
                                            <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">Luas Terhitung (Min. 1m²):</span>
                                            <span className="text-sm font-pos font-black text-slate-900 dark:text-white mt-0.5 block">
                                                {l} x {w}m = <strong className="text-blue-600 dark:text-sky-300">{area} m²</strong>
                                            </span>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">Total Nominal ({q} pcs):</span>
                                            <span className="text-2xl font-pos font-black text-blue-600 dark:text-sky-400 tabular-nums">
                                                {formatRupiah(subtotalBanner)}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })()}

                            <div className="grid grid-cols-2 gap-2.5 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setBannerModalProduct(null)}
                                    className="py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold uppercase tracking-wider text-xs transition-colors cursor-pointer"
                                >
                                    Batal (Esc)
                                </button>
                                <button
                                    type="button"
                                    onClick={confirmBannerAdd}
                                    className="py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-pos font-black uppercase tracking-wider text-xs shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                                >
                                    <span className="material-symbols-outlined text-lg">add_shopping_cart</span>
                                    Tambahkan (Enter)
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
