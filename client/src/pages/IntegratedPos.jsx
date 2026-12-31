import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import api from '../services/api';
import { formatRupiah, generateInvoice, generateRawReceipt, printViaBluetooth, printViaQZ } from '../utils';
import useKeyboardShortcuts from '../hooks/useKeyboardShortcuts';
import Modal from '../components/Modal';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import Swal from 'sweetalert2';
import ReceiptProMax from '../components/ReceiptProMax';
import PosCalculator from '../components/pos/PosCalculator';
import PosPendingModal from '../components/pos/PosPendingModal';
import PosHelpModal from '../components/pos/PosHelpModal';
import PosRecapModal from '../components/pos/PosRecapModal';
import SupermarketPosView from '../components/pos/SupermarketPosView';
import { FiPrinter, FiSearch, FiCheckCircle, FiPlus, FiMessageCircle, FiUserCheck, FiPhone, FiX, FiUserPlus, FiUsers } from 'react-icons/fi';

export default function IntegratedPos({ onNavigate, onFullscreenChange, storeSettings }) {
    const { user } = useAuth();
    const { showToast } = useToast();

    // Basic States
    const [products, setProducts] = useState([]);
    const [cart, setCart] = useState(() => {
        try {
            const saved = localStorage.getItem('pos_cart');
            return saved ? JSON.parse(saved) : [];
        } catch (e) {
            console.error('Failed to load cart:', e);
            return [];
        }
    });
    const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);

    // Persist cart to localStorage
    useEffect(() => {
        localStorage.setItem('pos_cart', JSON.stringify(cart));
    }, [cart]);

    // Customer States
    const [customers, setCustomers] = useState([]);
    const [selectedCustomerId, setSelectedCustomerId] = useState(null);
    const [manualCustomerName, setManualCustomerName] = useState('');
    const [isCustomerModalOpen, setCustomerModalOpen] = useState(false);
    const [customerSearch, setCustomerSearch] = useState('');
    const [customerCategoryFilter, setCustomerCategoryFilter] = useState('all');

    const filteredCustomers = useMemo(() => {
        let list = customers || [];
        if (customerCategoryFilter === 'vip') {
            list = list.filter(c => (c.type || '').toLowerCase() === 'vip');
        } else if (customerCategoryFilter === 'corporate') {
            list = list.filter(c => (c.type || '').toLowerCase() === 'corporate' || (c.type || '').toLowerCase() === 'service');
        } else if (customerCategoryFilter === 'walkin') {
            list = list.filter(c => !(c.type) || (c.type || '').toLowerCase() === 'walkin');
        }

        const q = customerSearch.trim().toLowerCase();
        if (q) {
            list = list.filter(c =>
                (c.name || '').toLowerCase().includes(q) ||
                (c.phone || '').includes(q) ||
                (c.email || '').toLowerCase().includes(q) ||
                (c.address || '').toLowerCase().includes(q) ||
                (c.type || '').toLowerCase().includes(q)
            );
        }
        return list;
    }, [customers, customerSearch, customerCategoryFilter]);

    // Fullscreen Event Listener
    useEffect(() => {
        const handleFullscreenChange = () => {
            if (onFullscreenChange) {
                onFullscreenChange(!!document.fullscreenElement);
            }
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, [onFullscreenChange]);

    // Update isMobile on resize
    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 1024);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Payment & Modal States
    const [isPaymentModalOpen, setPaymentModalOpen] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState('tunai');
    const [amountPaid, setAmountPaid] = useState('');
    const [transactionComplete, setTransactionComplete] = useState(null);
    const [isDiscountModalOpen, setDiscountModalOpen] = useState(false);
    const [globalDiscount, setGlobalDiscount] = useState(0);
    const [isProcessingPayment, setIsProcessingPayment] = useState(false);
    const [customerWa, setCustomerWa] = useState('');
    const [transactionNotes, setTransactionNotes] = useState('');
    const [taxEnabled, setTaxEnabled] = useState(() => localStorage.getItem('pos_tax_active') === 'true');
    const [isCalculatorOpen, setCalculatorOpen] = useState(false);
    const [isPendingModalOpen, setPendingModalOpen] = useState(false);
    const [isHelpModalOpen, setHelpModalOpen] = useState(false);
    const [isRecapModalOpen, setRecapModalOpen] = useState(false);
    const [taxPercentage, setTaxPercentage] = useState(() => {
        const saved = localStorage.getItem('pos_tax_rate');
        return saved !== null ? Number(saved) : 11;
    });

    // Printer Settings
    const [printerSettings, setPrinterSettings] = useState({
        autoPrint: false,
        printerName: '',
        printerSize: '80mm',
        paperSize: 'A4',
        storeName: 'FOTOCOPY ABADI JAYA',
        storeAddress: '',
        storePhone: '',
        receiptFooter: ''
    });

    const barcodeBuffer = useRef('');
    const lastKeyTime = useRef(Date.now());
    const searchInputRef = useRef(null);

    // Initial Data Loading
    useEffect(() => {
        const loadInitialData = async () => {
            try {
                const [productsRes, customersRes, settingsRes] = await Promise.all([
                    api.get('/products').catch(() => ({ data: [] })),
                    api.get('/customers').catch(() => ({ data: [] })),
                    api.get('/settings').catch(() => ({ data: [] }))
                ]);

                setProducts(productsRes.data || []);
                setCustomers(customersRes.data || []);

                const allSettings = settingsRes.data || [];
                const sMap = {};
                allSettings.forEach(s => { sMap[s.key] = s.value; });

                setPrinterSettings({
                    autoPrint: sMap.auto_print === 'true',
                    printerName: sMap.printer_name || '',
                    printerSize: sMap.printer_size || '80mm',
                    paperSize: sMap.paper_size || 'A4',
                    storeName: sMap.store_name || 'FOTOCOPY ABADI JAYA',
                    storeAddress: sMap.store_address || '',
                    storePhone: sMap.store_phone || '',
                    receiptFooter: sMap.receipt_footer || ''
                });

                if (localStorage.getItem('pos_tax_active') === null) {
                    setTaxEnabled(sMap.tax_enabled === 'true' || sMap.tax_enabled === true);
                }
                if (localStorage.getItem('pos_tax_rate') === null) {
                    setTaxPercentage(parseFloat(sMap.tax_percentage) || 11);
                }
            } catch (error) {
                console.error('Failed to load initial data:', error);
            }
        };

        loadInitialData();
    }, []);

    useEffect(() => {
        const fetchSettings = async () => {
            try {
                const { data } = await api.get('/settings/public');
                const sMap = {};
                data.forEach(s => { sMap[s.key] = s.value; });
                setPrinterSettings(prev => ({
                    ...prev,
                    storeName: sMap.store_name || prev.storeName,
                    storeAddress: sMap.store_address || prev.storeAddress,
                    storePhone: sMap.store_phone || prev.storePhone,
                    receiptFooter: sMap.store_footer || prev.receiptFooter
                }));
            } catch (e) {
                console.error('Failed to fetch printer settings:', e);
            }
        };
        fetchSettings();
    }, []);

    // Sync customerWa when customer selected
    useEffect(() => {
        if (selectedCustomerId && selectedCustomerId !== 'manual') {
            const customer = customers.find(c => String(c.id) === String(selectedCustomerId));
            if (customer && customer.phone) {
                setCustomerWa(customer.phone);
            }
        }
    }, [selectedCustomerId, customers]);

    // Unified customer name resolver
    const getSelectedCustomerName = () => {
        if (selectedCustomerId === 'manual') return manualCustomerName || 'Pelanggan Baru';
        if (!selectedCustomerId || selectedCustomerId === '') return 'Umum';
        const customer = customers.find(c => String(c.id) === String(selectedCustomerId));
        return customer?.name || 'Umum';
    };

    const subtotal = useMemo(() => cart.reduce((acc, item) => acc + (Number(item.sellPrice || 0) * item.quantity), 0), [cart]);
    const taxAmount = useMemo(() => taxEnabled ? Math.round(Math.max(0, subtotal - globalDiscount) * (taxPercentage / 100)) : 0, [subtotal, globalDiscount, taxEnabled, taxPercentage]);
    const total = useMemo(() => Math.max(0, subtotal - globalDiscount + taxAmount), [subtotal, globalDiscount, taxAmount]);

    const quickCashOptions = useMemo(() => {
        const list = new Set();
        if (total > 0) list.add(total);
        const standardDenoms = [1000, 2000, 5000, 10000, 20000, 50000, 100000];
        for (const d of standardDenoms) {
            if (d > total) list.add(d);
        }
        if (total >= 50000) {
            list.add(Math.ceil(total / 50000) * 50000);
            list.add(Math.ceil(total / 100000) * 100000);
        }
        return Array.from(list).sort((a, b) => a - b).slice(0, 5);
    }, [total]);

    // Cart Handlers
    const addToCart = useCallback((product, qty = 1) => {
        const addQty = Math.max(1, parseInt(qty, 10) || 1);
        if (!product.bannerMeta && product.type !== 'jasa' && product.stock !== undefined && product.stock !== null && product.stock <= 0) {
            showToast(`Perhatian: Stok "${product.name}" tercatat 0 di sistem. Transaksi tetap dilanjutkan.`, 'warning');
        }
        const price = product.sellPrice || product.price || 0;
        const productWithPrice = { ...product, sellPrice: price };
        setCart(prev => {
            const existing = prev.find(item => item.id === product.id);
            if (existing) {
                return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + addQty } : item);
            }
            return [...prev, { ...productWithPrice, quantity: addQty }];
        });
    }, [showToast]);

    // Hardware Barcode Listener
    useEffect(() => {
        const handleKeyPress = (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;

            const now = Date.now();
            if (now - lastKeyTime.current > 100) barcodeBuffer.current = '';
            lastKeyTime.current = now;

            if (e.key === 'Enter') {
                if (barcodeBuffer.current.length > 3) {
                    const code = barcodeBuffer.current;
                    const product = products.find(p => p.code === code || p.sku === code);
                    if (product) {
                        addToCart(product, 1);
                        showToast(`Ditambahkan otomatis: ${product.name}`, 'success');
                    } else {
                        showToast(`Produk dengan kode ${code} tidak ditemukan`, 'warning');
                    }
                    barcodeBuffer.current = '';
                }
            } else if (e.key.length === 1) {
                barcodeBuffer.current += e.key;
            }
        };

        window.addEventListener('keydown', handleKeyPress);
        return () => window.removeEventListener('keydown', handleKeyPress);
    }, [products, addToCart, showToast]);

    const toggleFullScreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(err => console.log(err));
        } else {
            document.exitFullscreen().catch(err => console.log(err));
        }
    };

    const updateQty = useCallback((id, delta, isAbsolute = false) => {
        setCart(prev => prev.map(item => {
            if (item.id === id) {
                if (isAbsolute) {
                    const parsed = parseInt(delta, 10);
                    if (isNaN(parsed)) return item;
                    let newQty = Math.max(1, parsed);
                    if (item.stock && item.stock > 0 && !item.bannerMeta && newQty > item.stock) {
                        newQty = item.stock;
                        showToast(`Stok maksimal ${item.stock}`, 'warning');
                    }
                    return { ...item, quantity: newQty };
                }
                const newQty = Math.max(0, item.quantity + delta);
                if (delta > 0 && item.stock && !item.bannerMeta && newQty > item.stock) {
                    showToast(`Stok maksimal ${item.stock}`, 'warning');
                    return item;
                }
                return { ...item, quantity: newQty };
            }
            return item;
        }).filter(item => item.quantity > 0));
    }, [showToast]);

    const removeFromCart = useCallback((index) => {
        setCart(prev => prev.filter((_, i) => i !== index));
    }, []);

    // Modals & Actions
    const toggleDiscountModal = () => setDiscountModalOpen(prev => !prev);
    const openPayment = () => {
        if (cart.length > 0) {
            setPaymentMethod('tunai');
            setAmountPaid(String(total));
            setPaymentModalOpen(true);
        }
    };

    const openCashDrawer = async () => {
        if (!printerSettings.printerName) {
            showToast('Printer belum dikonfigurasi untuk buka laci kasir', 'warning');
            return;
        }
        try {
            await api.post('/print/open-drawer', { printerName: printerSettings.printerName });
            showToast('Perintah buka laci kasir dikirim', 'success');
        } catch (err) {
            console.error('Failed to open cash drawer:', err);
            showToast('Gagal membuka laci kasir', 'error');
        }
    };

    const handleExitPos = () => {
        if (cart.length === 0) {
            onNavigate?.('dashboard');
            return;
        }
        Swal.fire({
            title: 'Keluar dari Kasir POS?',
            text: 'Keranjang masih tersimpan otomatis saat Anda kembali nanti.',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Ya, ke Dashboard',
            cancelButtonText: 'Tetap di Kasir',
            confirmButtonColor: '#2563eb'
        }).then(({ isConfirmed }) => {
            if (isConfirmed) onNavigate?.('dashboard');
        });
    };

    const closePaymentModal = () => {
        setPaymentModalOpen(false);
        if (transactionComplete) {
            setTransactionComplete(null);
            setCart([]);
            setGlobalDiscount(0);
            setAmountPaid('');
            setSelectedCustomerId(null);
            setManualCustomerName('');
        }
    };

    const handleDirectPrint = async (transaction) => {
        if (!printerSettings.printerName && !isMobile) {
            showToast('Printer belum dikonfigurasi di Pengaturan', 'warning');
            return;
        }

        try {
            const effectivePrinterSize = isMobile ? '58mm' : printerSettings.printerSize;

            const receiptText = generateRawReceipt(transaction, {
                name: printerSettings.storeName || 'FOTOCOPY ABADI JAYA',
                address: printerSettings.storeAddress || '',
                phone: printerSettings.storePhone || '',
                footer: printerSettings.receiptFooter || '',
                userName: user?.name || 'Kasir'
            }, effectivePrinterSize, isMobile, printerSettings.paperSize);

            if (isMobile) {
                printViaBluetooth(receiptText);
            } else if (effectivePrinterSize === 'lx310') {
                await printViaQZ({ data: receiptText, paperSize: printerSettings.paperSize }, printerSettings.printerName || 'LX-310');
                if (printerSettings.printerSize === 'lx310') {
                    setTimeout(async () => {
                        await printViaQZ({ data: receiptText, paperSize: printerSettings.paperSize }, printerSettings.printerName || 'LX-310');
                    }, 1000);
                }
            } else if (effectivePrinterSize === 'inkjet') {
                showToast('Membuka pratinjau cetak...', 'info');
                setTimeout(() => {
                    window.print();
                }, 500);
            } else {
                await api.post('/print/receipt', {
                    text: receiptText,
                    printerName: printerSettings.printerName,
                    raw: effectivePrinterSize === 'lx310',
                    mode: effectivePrinterSize === 'inkjet' ? 'inkjet' : 'normal',
                    paperSize: printerSettings.paperSize
                });
                showToast('Struk berhasil dicetak', 'success');
            }
        } catch (err) {
            console.error('Print error:', err);
            const backendMsg = err.response?.data?.message || err.message;
            showToast(`Gagal mencetak struk: ${backendMsg}`, 'error');
        }
    };

    const handleSendWhatsApp = async (trx) => {
        const number = customerWa || trx?.customerWa || '';
        if (!number) {
            Swal.fire({
                icon: 'warning',
                title: 'Nomor WA Kosong',
                text: 'Silakan masukkan nomor WhatsApp pelanggan terlebih dahulu.',
                confirmButtonColor: '#3b82f6'
            });
            return;
        }

        let formattedNumber = number.replace(/[^0-9]/g, '');
        if (formattedNumber.startsWith('0')) {
            formattedNumber = '62' + formattedNumber.slice(1);
        } else if (!formattedNumber.startsWith('62') && formattedNumber.length > 5) {
            formattedNumber = '62' + formattedNumber;
        }

        const storeName = printerSettings.storeName || 'Abadi Jaya POS';
        const itemsList = (trx.items || []).map(item => `- ${item.name} (x${item.qty})`).join('\n');

        const messageText = `Halo *${trx.customerName || 'Pelanggan'}*,\n\nTerima kasih telah berbelanja di *${storeName}*.\n\nBerikut detail transaksi Anda:\n--------------------------\nNo. Invoice: *${trx.invoiceNo}*\nTanggal: ${new Date(trx.date).toLocaleString('id-ID')}\n\n*Item:*\n${itemsList}\n\n*Total: ${formatRupiah(trx.total)}*\n*Status: ${trx.status.toUpperCase()}*\n--------------------------\n\nSimpan link nota digital Anda jika diperlukan. Terimakasih!`;

        try {
            showToast('Mengirim via Gateway...', 'info');
            const res = await api.post('/wa-gateway/test', {
                to: formattedNumber,
                message: messageText
            });

            if (res.data.success) {
                Swal.fire({
                    icon: 'success',
                    title: 'Berhasil!',
                    text: 'Nota berhasil dikirim otomatis via WhatsApp Gateway.',
                    timer: 2000,
                    showConfirmButton: false
                });
            } else {
                throw new Error('Gateway response not success');
            }
        } catch (error) {
            console.warn('Gateway WA failed, falling back to manual link:', error);
            const encodedMessage = encodeURIComponent(messageText);
            const waUrl = `https://wa.me/${formattedNumber}?text=${encodedMessage}`;
            window.open(waUrl, '_blank');
            showToast('Gateway tidak aktif, membuka link manual...', 'warning');
        }
    };

    const closePaymentModalRef = useRef(closePaymentModal);
    closePaymentModalRef.current = closePaymentModal;
    const handleDirectPrintRef = useRef(handleDirectPrint);
    handleDirectPrintRef.current = handleDirectPrint;

    // Keyboard shortcuts for Transaction Complete modal: Enter to Print, Esc to close
    useEffect(() => {
        if (!transactionComplete) return;
        const handleSuccessKey = (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                handleDirectPrintRef.current?.(transactionComplete);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                closePaymentModalRef.current?.();
            }
        };
        window.addEventListener('keydown', handleSuccessKey);
        return () => window.removeEventListener('keydown', handleSuccessKey);
    }, [transactionComplete]);

    const resolveCartType = () => {
        const types = cart.map(c => (c.type || '').toLowerCase());
        const uniqueTypes = [...new Set(types)];

        if (uniqueTypes.length === 1) {
            const t = uniqueTypes[0];
            if (t === 'atk') return 'Kasir';
            if (t === 'fotocopy' || t === 'service') return 'Cetak';
            if (t === 'digital') return 'Digital Printing';
            if (t === 'service_order') return 'Service Mesin';
            return t.charAt(0).toUpperCase() + t.slice(1);
        }

        const hasDigital = types.includes('digital');
        const hasServiceOrder = types.includes('service_order');
        const hasService = types.includes('service') || types.includes('fotocopy');
        const hasAtk = types.includes('atk');

        if (hasDigital) return 'Digital Printing';
        if (hasServiceOrder) return 'Service Mesin';
        if (hasService && hasAtk) return 'Kasir + Cetak';
        if (hasService) return 'Cetak';
        if (hasAtk) return 'Kasir';
        return 'Campuran';
    };

    const handleConfirmPayment = async () => {
        if (isProcessingPayment) return;
        setIsProcessingPayment(true);

        const finalTotal = total;
        const paid = (paymentMethod === 'tunai' || paymentMethod === 'cicilan')
            ? (parseFloat(amountPaid) || 0)
            : paymentMethod === 'pending' ? 0 : finalTotal;
        const customerName = getSelectedCustomerName();

        const transaction = {
            invoiceNo: generateInvoice(),
            date: new Date().toISOString(),
            customerId: selectedCustomerId === 'manual' ? null : selectedCustomerId,
            customerName,
            type: resolveCartType(),
            items: cart.map(item => ({
                id: item.id,
                name: item.name,
                qty: item.quantity,
                price: item.sellPrice,
                subtotal: item.sellPrice * item.quantity,
                discount: item.discount || 0,
                source: (item.type === 'atk' || item.type === 'barang' || !item.type) ? 'atk' : 'fc',
                type: item.type,
                material_id: item.materialId || item.material_id || item.meta?.materialId || null,
                material_qty: item.materialQty || item.material_qty || 1,
                meta: item.meta
            })),
            subtotal,
            taxAmount,
            discount: globalDiscount,
            total: finalTotal,
            paymentType: paymentMethod,
            paid,
            changeAmount: Math.max(0, paid - finalTotal),
            status: paymentMethod === 'pending' ? 'debt' : (paid < finalTotal ? 'debt' : 'paid'),
            customerWa,
            notes: transactionNotes
        };

        try {
            const res = await api.post('/transactions', transaction);
            transaction.id = res.data.id;

            setProducts(prev => prev.map(p => {
                const cartItem = cart.find(ci => ci.id === p.id);
                if (cartItem && p.type !== 'fotocopy' && p.type !== 'service') {
                    return { ...p, stock: Math.max(0, p.stock - cartItem.quantity) };
                }
                return p;
            }));

            setTransactionComplete(transaction);

            if (isMobile || printerSettings.autoPrint) {
                handleDirectPrint(transaction);
            }
            if (paymentMethod === 'tunai') {
                openCashDrawer();
            }

            setCart([]);
            setGlobalDiscount(0);
            setTransactionNotes('');
        } catch (error) {
            showToast('Gagal memproses transaksi: ' + (error.response?.data?.message || error.message), 'error');
        } finally {
            setIsProcessingPayment(false);
        }
    };

    const saveQueue = async () => {
        if (cart.length === 0) return;

        const customerName = getSelectedCustomerName();

        const transaction = {
            invoiceNo: generateInvoice(),
            date: new Date().toISOString(),
            customerId: selectedCustomerId === 'manual' ? null : selectedCustomerId,
            customerName,
            type: resolveCartType(),
            items: cart.map(item => ({
                id: item.id,
                name: item.name,
                qty: item.quantity,
                price: item.sellPrice,
                subtotal: item.sellPrice * item.quantity,
                discount: item.discount || 0,
                source: (item.type === 'atk' || item.type === 'barang' || !item.type) ? 'atk' : 'fc',
                type: item.type,
                material_id: item.materialId || item.material_id || item.meta?.materialId || null,
                material_qty: item.materialQty || item.material_qty || 1,
                meta: item.meta
            })),
            subtotal,
            taxAmount,
            discount: globalDiscount,
            total,
            paymentType: 'pending',
            paid: 0,
            changeAmount: 0,
            status: 'pending',
            customerWa,
            notes: transactionNotes
        };

        try {
            await api.post('/transactions', transaction);
            showToast('Transaksi disimpan sebagai Pending.', 'success');

            setProducts(prev => prev.map(p => {
                const cartItem = cart.find(ci => ci.id === p.id);
                if (cartItem && p.type !== 'fotocopy' && p.type !== 'service') {
                    return { ...p, stock: Math.max(0, p.stock - cartItem.quantity) };
                }
                return p;
            }));

            setCart([]);
            setGlobalDiscount(0);
            setTransactionNotes('');
            setManualCustomerName('');
            setSelectedCustomerId('');
        } catch (error) {
            console.error('Save Pending Trx Error:', error.response?.data || error.message);
            showToast('Gagal menyimpan transaksi pending.', 'error');
        }
    };

    const handleRestorePending = async (trx) => {
        try {
            if (cart.length > 0) {
                const { isConfirmed } = await Swal.fire({
                    title: 'Keranjang Tidak Kosong',
                    text: 'Mengembalikan transaksi pending akan menghapus isi keranjang saat ini. Lanjutkan?',
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Ya, Lanjutkan',
                    cancelButtonText: 'Batal'
                });
                if (!isConfirmed) return;
            }

            const restoredCart = (trx.items || []).map(item => ({
                id: item.productId || `restored-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
                name: item.name,
                sellPrice: item.price,
                quantity: item.qty,
                type: item.type || (item.source === 'atk' ? 'atk' : 'service'),
                note: item.note || ''
            }));

            setCart(restoredCart);
            setGlobalDiscount(trx.discount || 0);
            if (trx.customerId) {
                setSelectedCustomerId(trx.customerId);
            } else {
                setSelectedCustomerId('manual');
                setManualCustomerName(trx.customerName || '');
            }
            setTransactionNotes(trx.notes || '');
            if (trx.customerWa) setCustomerWa(trx.customerWa);

            await api.delete(`/transactions/${trx.id}`);
            showToast('Transaksi dipulihkan ke keranjang', 'success');
        } catch (error) {
            console.error('Failed to restore pending transaction:', error);
            showToast('Gagal memulihkan transaksi pending', 'error');
        }
    };

    // Unified Keyboard Shortcuts (F1 - F12 + Escape)
    useKeyboardShortcuts({
        'F1': () => setHelpModalOpen(prev => !prev),
        'F2': () => {
            searchInputRef.current?.focus();
            searchInputRef.current?.select();
        },
        'F3': () => setCustomerModalOpen(true),
        'F4': () => handleExitPos(),
        'F5': () => setPendingModalOpen(true),
        'F6': () => saveQueue(),
        'F7': () => setCalculatorOpen(prev => !prev),
        'F8': () => openCashDrawer(),
        'F9': () => toggleDiscountModal(),
        'F10': () => setRecapModalOpen(prev => !prev),
        'F11': () => toggleFullScreen(),
        'F12': () => openPayment(),
        'Escape': () => {
            if (isHelpModalOpen) setHelpModalOpen(false);
            else if (isRecapModalOpen) setRecapModalOpen(false);
            else if (isCalculatorOpen) setCalculatorOpen(false);
            else if (isPendingModalOpen) setPendingModalOpen(false);
            else if (isCustomerModalOpen) setCustomerModalOpen(false);
            else if (isDiscountModalOpen) setDiscountModalOpen(false);
            else if (isPaymentModalOpen) closePaymentModal();
            else if (cart.length > 0) {
                Swal.fire({
                    title: 'Batal Transaksi?',
                    text: 'Semua barang di keranjang akan dihapus.',
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Ya, Batalkan!',
                    cancelButtonText: 'Kembali',
                    customClass: {
                        confirmButton: 'bg-rose-500 hover:bg-rose-600 text-white font-bold py-3 px-6 rounded-xl ml-3',
                        cancelButton: 'bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-3 px-6 rounded-xl',
                        popup: 'dark:bg-slate-800 dark:text-white rounded-3xl',
                        title: 'dark:text-white'
                    },
                    buttonsStyling: false
                }).then(({ isConfirmed }) => {
                    if (isConfirmed) {
                        setCart([]);
                        setGlobalDiscount(0);
                        setSelectedCustomerId(null);
                        setManualCustomerName('');
                    }
                });
            }
        },
    });

    const hasOpenModal = Boolean(
        isPaymentModalOpen ||
        isDiscountModalOpen ||
        isCustomerModalOpen ||
        isCalculatorOpen ||
        isPendingModalOpen ||
        isHelpModalOpen ||
        isRecapModalOpen
    );

    return (
        <div className="flex h-full w-full bg-slate-100 dark:bg-slate-950 overflow-hidden font-pos">
            <SupermarketPosView
                products={products}
                cart={cart}
                addToCart={addToCart}
                updateQty={updateQty}
                removeFromCart={removeFromCart}
                clearCart={() => {
                    setCart([]);
                    setGlobalDiscount(0);
                }}
                subtotal={subtotal}
                globalDiscount={globalDiscount}
                taxEnabled={taxEnabled}
                setTaxEnabled={setTaxEnabled}
                taxPercentage={taxPercentage}
                setTaxPercentage={setTaxPercentage}
                taxAmount={taxAmount}
                finalTotal={total}
                customerName={getSelectedCustomerName()}
                printerName={printerSettings.printerName}
                openPayment={openPayment}
                saveQueue={saveQueue}
                openCustomerModal={() => setCustomerModalOpen(true)}
                openDiscountModal={toggleDiscountModal}
                openPendingModal={() => setPendingModalOpen(true)}
                openCalculator={() => setCalculatorOpen(prev => !prev)}
                openCashDrawer={openCashDrawer}
                openRecapModal={() => setRecapModalOpen(true)}
                openHelpModal={() => setHelpModalOpen(true)}
                user={user}
                storeSettings={storeSettings}
                onClose={handleExitPos}
                searchInputRef={searchInputRef}
                hasOpenModal={hasOpenModal}
            />

            {/* Discount Modal */}
            <Modal
                isOpen={isDiscountModalOpen}
                onClose={toggleDiscountModal}
                title="Input Diskon / Potongan Nota"
                subtitle="Potongan harga belanja total transaksi (F9)"
                icon={<span className="material-symbols-outlined text-lg">percent</span>}
                size="sm"
            >
                <div className="space-y-4">
                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-bold text-sky-300 uppercase tracking-wider">Nominal Diskon (Rp)</label>
                        <div className="relative">
                            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-sky-400 font-pos font-black text-xl pointer-events-none">Rp</div>
                            <input
                                type="text"
                                value={globalDiscount !== '' ? Number(globalDiscount).toLocaleString('id-ID') : ''}
                                onChange={e => {
                                    const val = e.target.value.replace(/[^0-9]/g, '');
                                    setGlobalDiscount(Math.max(0, parseInt(val) || 0));
                                }}
                                className="w-full bg-[#081120] border-2 border-blue-500/50 rounded-xl py-3 pl-14 pr-4 text-2xl font-pos font-black text-white focus:border-blue-400 outline-none tabular-nums shadow-inner"
                                placeholder="0"
                                autoFocus
                            />
                        </div>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                        {[500, 1000, 5000, 10000].map(v => (
                            <button key={v} onClick={() => setGlobalDiscount(v)} className="py-2.5 bg-[#0f1d36] border border-slate-700 rounded-lg text-xs font-pos font-black text-slate-200 hover:border-blue-400 hover:bg-blue-900/40 hover:text-white transition-colors cursor-pointer">
                                +{formatRupiah(v).replace('Rp ', '')}
                            </button>
                        ))}
                    </div>
                    <button onClick={toggleDiscountModal} className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-pos font-black text-sm uppercase tracking-wider transition-all active:scale-[0.98] flex items-center justify-center gap-2 shadow-lg shadow-blue-600/30 cursor-pointer">
                        <span className="material-symbols-outlined text-lg">check_circle</span> Terapkan Diskon
                    </button>
                </div>
            </Modal>

            <Modal
                isOpen={isPaymentModalOpen}
                onClose={closePaymentModal}
                title={transactionComplete ? 'TRANSAKSI SELESAI & LUNAS' : 'PROSES PEMBAYARAN KASIR'}
                subtitle={transactionComplete ? `Invoice #${transactionComplete.invoiceNo || 'TRX'} • Selesai Dicatat` : 'Pilih metode pembayaran & validasi penerimaan uang kasir'}
                icon={<span className="material-symbols-outlined text-lg">{transactionComplete ? 'check_circle' : 'point_of_sale'}</span>}
                badge={transactionComplete ? 'LUNAS' : undefined}
                size="lg"
                footer={!transactionComplete ? (
                    <button
                        type="button"
                        onClick={handleConfirmPayment}
                        disabled={isProcessingPayment || (paymentMethod === 'tunai' && Number(amountPaid) < total)}
                        className="w-full h-11 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white rounded-xl font-pos font-black text-sm uppercase tracking-wider transition-all flex items-center justify-center gap-2 active:scale-[0.99] cursor-pointer shadow-md disabled:cursor-not-allowed"
                    >
                        {isProcessingPayment ? (
                            <>
                                <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                <span>Memproses Pembayaran...</span>
                            </>
                        ) : (
                            <>
                                <span className="material-symbols-outlined text-xl">check_circle</span>
                                <span>
                                    Proses Selesai ({paymentMethod === 'tunai' ? 'Enter' : 'Simpan Transaksi'})
                                </span>
                            </>
                        )}
                    </button>
                ) : null}
            >
                {transactionComplete ? (
                    <div className="flex flex-col rounded-xl overflow-hidden font-sans space-y-3">
                        {/* Compact Transaction Meta Strip (Cashier Ribbon) */}
                        <div className="w-full p-3.5 bg-gradient-to-r from-[#0b4a8b] via-[#093e76] to-[#072f5c] text-white rounded-xl border border-blue-500/40 flex items-center justify-between gap-3 shadow-sm">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="size-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-400 flex items-center justify-center shrink-0">
                                    <FiCheckCircle size={20} />
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-pos font-black text-sky-200">
                                            #{transactionComplete.invoiceNo || 'TRX'}
                                        </span>
                                        <span className="px-1.5 py-0.2 rounded text-[9px] font-pos font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                            LUNAS
                                        </span>
                                    </div>
                                    <p className="text-[11px] font-semibold text-slate-200 truncate mt-0.5">
                                        Pelanggan: <strong className="text-white">{transactionComplete.customerName || 'Umum'}</strong> • Metode: <strong className="text-sky-300">{(transactionComplete.paymentType || 'TUNAI').toUpperCase()}</strong>
                                    </p>
                                </div>
                            </div>
                            <div className="text-right shrink-0">
                                <span className="text-[10px] font-bold text-sky-200 uppercase tracking-wider block">Total Tagihan</span>
                                <span className="text-xl sm:text-2xl font-pos font-black text-white tabular-nums">
                                    {formatRupiah(transactionComplete.total || 0)}
                                </span>
                            </div>
                        </div>

                        {/* Receipt Container */}
                        <div className="w-full p-3 max-h-[38vh] overflow-y-auto custom-scrollbar bg-slate-100 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800 flex justify-center">
                            <ReceiptProMax
                                receiptData={transactionComplete}
                                printSettings={printerSettings}
                                formatCurrency={formatRupiah}
                                printerWidthClass={printerSettings.printerSize === '80mm' ? 'w-full max-w-[340px]' : 'w-full max-w-[300px]'}
                            />
                        </div>

                        {/* Action Buttons Bar */}
                        <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                            <button
                                type="button"
                                onClick={() => handleDirectPrint(transactionComplete)}
                                className="py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-pos font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 shadow-md shadow-blue-600/30 transition-all cursor-pointer active:scale-[0.99]"
                            >
                                <FiPrinter size={15} /> Cetak Nota (Enter)
                            </button>
                            <button
                                type="button"
                                onClick={() => handleSendWhatsApp(transactionComplete)}
                                className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-pos font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-600/30 transition-all cursor-pointer active:scale-[0.99]"
                            >
                                <FiMessageCircle size={15} /> Kirim WA
                            </button>
                            <button
                                type="button"
                                onClick={closePaymentModal}
                                className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-xl font-pos font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.99]"
                            >
                                <FiPlus size={15} /> Transaksi Baru (Esc)
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start font-sans">
                        {/* LEFT COLUMN (5 COLS): RINGKASAN TAGIHAN & METODE */}
                        <div className="md:col-span-5 space-y-3">
                            {/* Total Tagihan Card */}
                            <div className="p-3.5 rounded-xl bg-gradient-to-br from-[#0c2340] to-[#071628] border-2 border-blue-500/40 shadow-md">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                                    Total Tagihan {taxEnabled ? '(Inc. PPN)' : ''}
                                </div>
                                <div className="text-2xl sm:text-3xl font-pos font-black text-white tracking-tight mt-0.5 tabular-nums">
                                    {formatRupiah(total)}
                                </div>
                                <div className="flex items-center justify-between text-[11px] text-slate-300 mt-1.5 pt-1.5 border-t border-blue-500/30">
                                    <span>Pelanggan:</span>
                                    <span className="font-bold text-sky-200 truncate">{getSelectedCustomerName()}</span>
                                </div>
                            </div>

                            {/* Pilih Metode Pembayaran */}
                            <div>
                                <label className="text-[11px] font-bold text-sky-300 uppercase tracking-wider block mb-1.5">
                                    Metode Pembayaran
                                </label>
                                <div className="grid grid-cols-5 gap-1.5">
                                    {[
                                        { id: 'tunai', icon: 'payments', label: 'Tunai' },
                                        { id: 'transfer', icon: 'account_balance', label: 'Transfer' },
                                        { id: 'qris', icon: 'qr_code_scanner', label: 'QRIS' },
                                        { id: 'cicilan', icon: 'handshake', label: 'Cicilan' },
                                        { id: 'pending', icon: 'schedule', label: 'Tunda' }
                                    ].map(m => {
                                        const isActive = paymentMethod === m.id;
                                        const isSpecial = m.id === 'pending' || m.id === 'cicilan';
                                        return (
                                            <button
                                                key={m.id}
                                                type="button"
                                                onClick={() => {
                                                    setPaymentMethod(m.id);
                                                    if (m.id === 'tunai' && (!amountPaid || Number(amountPaid) === 0)) {
                                                        setAmountPaid(String(total));
                                                    }
                                                }}
                                                className={`py-2 px-1 rounded-lg border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                                                    isActive
                                                        ? (isSpecial
                                                            ? 'bg-amber-500 text-white border-amber-400 shadow-md ring-2 ring-amber-500/30'
                                                            : 'bg-blue-600 text-white border-blue-400 shadow-md ring-2 ring-blue-500/30')
                                                        : 'bg-[#0f1d36] border-slate-700 text-slate-300 hover:border-blue-400 hover:text-white hover:bg-blue-950/40'
                                                }`}
                                            >
                                                <span className="material-symbols-outlined text-lg leading-none">{m.icon}</span>
                                                <span className="text-[10px] font-bold uppercase tracking-wider">{m.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Kirim Nota via WA */}
                            <div>
                                <label className="text-[11px] font-bold text-sky-300 uppercase tracking-wider block mb-1">
                                    Kirim Nota WhatsApp (Opsional)
                                </label>
                                <div className="flex gap-1.5">
                                    <div className="relative flex-1">
                                        <FiMessageCircle size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-emerald-400 pointer-events-none" />
                                        <input
                                            type="text"
                                            value={customerWa}
                                            onChange={e => setCustomerWa(e.target.value.replace(/[^0-9]/g, ''))}
                                            placeholder="08xxxxxxxxxx"
                                            className="w-full h-9 pl-8 pr-2.5 rounded-lg border border-slate-700 bg-[#060d18] text-white focus:border-blue-400 text-xs font-medium outline-none"
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleSendWhatsApp({
                                            customerName: getSelectedCustomerName(),
                                            invoiceNo: 'DRAFT-' + Date.now().toString().slice(-4),
                                            date: new Date().toISOString(),
                                            total,
                                            status: 'Estimasi',
                                            items: cart
                                        })}
                                        className="h-9 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg inline-flex items-center justify-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer shrink-0 shadow-sm"
                                        title="Kirim Nota via WA Sekarang"
                                    >
                                        <FiMessageCircle size={13} />
                                        <span>Kirim</span>
                                    </button>
                                </div>
                            </div>

                            {/* Catatan Transaksi */}
                            <div>
                                <label className="text-[11px] font-bold text-sky-300 uppercase tracking-wider block mb-1">
                                    Catatan Transaksi (Opsional)
                                </label>
                                <textarea
                                    value={transactionNotes}
                                    onChange={e => setTransactionNotes(e.target.value)}
                                    placeholder="Contoh: Ambil besok, Kertas doff..."
                                    rows={2}
                                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-[#060d18] text-white focus:border-blue-400 text-xs font-medium outline-none resize-none"
                                />
                            </div>
                        </div>

                        {/* RIGHT COLUMN (7 COLS): INPUT UANG DITERIMA & KEMBALIAN */}
                        <div className="md:col-span-7 flex flex-col justify-between space-y-3">
                            {(paymentMethod === 'tunai' || paymentMethod === 'cicilan') ? (
                                <div className="space-y-3">
                                    <div>
                                        <div className="flex items-center justify-between mb-1.5">
                                            <label className="text-[11px] font-bold text-sky-300 uppercase tracking-wider">
                                                {paymentMethod === 'cicilan' ? 'Uang Masuk / DP (Rp)' : 'Uang Diterima (Rp)'}
                                            </label>
                                            {amountPaid !== '' && (
                                                <button
                                                    type="button"
                                                    onClick={() => setAmountPaid('')}
                                                    className="text-[11px] font-bold text-rose-400 hover:text-rose-300 underline cursor-pointer"
                                                >
                                                    Reset / Kosongkan
                                                </button>
                                            )}
                                        </div>
                                        <div className="relative">
                                            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sky-400 font-pos font-black text-xl pointer-events-none">
                                                Rp
                                            </span>
                                            <input
                                                type="text"
                                                value={amountPaid !== '' ? Number(amountPaid).toLocaleString('id-ID') : ''}
                                                onChange={e => {
                                                    const val = e.target.value.replace(/[^0-9]/g, '');
                                                    setAmountPaid(val);
                                                }}
                                                onKeyDown={e => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        if (paymentMethod === 'tunai' && Number(amountPaid) >= total) {
                                                            handleConfirmPayment();
                                                        } else if (paymentMethod === 'cicilan') {
                                                            handleConfirmPayment();
                                                        }
                                                    }
                                                }}
                                                className="w-full h-12 pl-12 pr-4 rounded-xl border-2 border-blue-500/60 focus:border-blue-400 bg-[#060d18] focus:ring-4 focus:ring-blue-500/20 text-2xl font-pos font-black text-white transition-all outline-none tabular-nums shadow-inner"
                                                placeholder="0"
                                                autoFocus
                                            />
                                        </div>
                                    </div>

                                    {/* Quick Cash Presets */}
                                    <div>
                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                                            Pilihan Cepat Nominal:
                                        </span>
                                        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                                            {quickCashOptions.map((v, i) => {
                                                const isExact = v === total;
                                                const isCurrent = Number(amountPaid) === v;
                                                return (
                                                    <button
                                                        key={i}
                                                        type="button"
                                                        onClick={() => setAmountPaid(String(v))}
                                                        className={`py-2 px-1 rounded-lg border text-xs font-pos font-black transition-colors cursor-pointer text-center ${
                                                            isCurrent
                                                                ? 'bg-blue-600 text-white border-blue-400 shadow-md ring-2 ring-blue-500/30'
                                                                : isExact
                                                                    ? 'bg-blue-950/60 border-blue-500/50 text-sky-300 hover:bg-blue-900/60'
                                                                    : 'bg-[#0f1d36] border-slate-700 text-slate-200 hover:border-blue-400 hover:bg-blue-950/40 hover:text-white'
                                                        }`}
                                                    >
                                                        <span className="block text-[9px] font-sans font-medium opacity-80 uppercase leading-none">
                                                            {isExact ? 'Uang Pas' : 'Pecahan'}
                                                        </span>
                                                        <span className="mt-0.5 block">{formatRupiah(v).replace('Rp ', '')}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Kembalian / Sisa Hutang Card */}
                                    {Number(amountPaid) >= total ? (
                                        <div className="p-3.5 rounded-xl bg-emerald-950/50 border-2 border-emerald-500/50 flex items-center justify-between shadow-sm">
                                            <div>
                                                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300 uppercase tracking-wider">
                                                    <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
                                                    {Number(amountPaid) === total ? 'Uang Pas (Tanpa Kembalian)' : 'Kembalian Kasir'}
                                                </div>
                                                <div className="text-[11px] text-emerald-300/80 mt-0.5 font-medium">
                                                    Siap cetak nota &amp; buka laci kasir
                                                </div>
                                            </div>
                                            <div className="text-2xl sm:text-3xl font-pos font-black text-emerald-400 tabular-nums">
                                                {formatRupiah(Number(amountPaid) - total)}
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-600/50 flex items-center justify-between shadow-sm">
                                            <div>
                                                <div className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                                                    {paymentMethod === 'cicilan' ? 'Sisa Tagihan (Piutang)' : 'Uang Masih Kurang'}
                                                </div>
                                                <div className="text-[11px] text-amber-300/80 mt-0.5">
                                                    {paymentMethod === 'cicilan' ? 'Akan dicatat pada buku piutang pelanggan' : 'Masukkan nominal mencukupi untuk bayar tunai'}
                                                </div>
                                            </div>
                                            <div className="text-xl sm:text-2xl font-pos font-black text-amber-400 tabular-nums">
                                                {formatRupiah(total - Number(amountPaid || 0))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : paymentMethod === 'transfer' || paymentMethod === 'qris' ? (
                                <div className="h-full flex flex-col justify-center items-center p-6 text-center rounded-xl bg-[#0a1526] border border-blue-500/30 min-h-[220px]">
                                    <div className="size-16 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/30 mb-3">
                                        <span className="material-symbols-outlined text-3xl">
                                            {paymentMethod === 'qris' ? 'qr_code_scanner' : 'account_balance'}
                                        </span>
                                    </div>
                                    <h4 className="text-base font-pos font-black text-white uppercase tracking-wider">
                                        Pembayaran {paymentMethod.toUpperCase()}
                                    </h4>
                                    <p className="text-xs text-slate-300 max-w-sm mt-1">
                                        Pastikan dana sebesar <strong className="text-sky-400 font-pos font-black">{formatRupiah(total)}</strong> sudah berhasil masuk ke rekening atau QRIS toko.
                                    </p>
                                    <div className="mt-4 px-3 py-1.5 rounded-lg bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 font-bold text-xs inline-flex items-center gap-1.5">
                                        <FiCheckCircle size={14} />
                                        Nominal Otomatis Lunas (Uang Pas)
                                    </div>
                                </div>
                            ) : (
                                <div className="h-full flex flex-col justify-center items-center p-6 text-center rounded-xl bg-[#0a1526] border border-amber-500/30 min-h-[220px]">
                                    <div className="size-16 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-lg shadow-amber-500/30 mb-3">
                                        <span className="material-symbols-outlined text-3xl">schedule</span>
                                    </div>
                                    <h4 className="text-base font-pos font-black text-amber-400 uppercase tracking-wider">
                                        Simpan Transaksi Ditunda
                                    </h4>
                                    <p className="text-xs text-slate-300 max-w-sm mt-1">
                                        Transaksi sebesar <strong className="font-pos font-black text-white">{formatRupiah(total)}</strong> akan disimpan sebagai transaksi tunda/pending dan dapat dipulihkan kemudian.
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </Modal>

            {/* Customer Selection Modal */}
            <Modal
                isOpen={isCustomerModalOpen}
                onClose={() => setCustomerModalOpen(false)}
                title="PILIH DATA PELANGGAN"
                subtitle="Pilih pelanggan terdaftar atau buat transaksi baru (F3)"
                icon={<span className="material-symbols-outlined text-lg">group</span>}
                badge={`${customers.length} Terdaftar`}
                size="lg"
            >
                <div className="flex flex-col h-[70vh] max-h-[560px] font-sans">
                    {/* Top Search & Filter Bar */}
                    <div className="pb-3 border-b border-blue-500/20 shrink-0 space-y-2.5">
                        <div className="relative">
                            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sky-400" size={16} />
                            <input
                                type="text"
                                placeholder="Cari nama, no. telepon, instansi, atau alamat pelanggan..."
                                value={customerSearch}
                                onChange={e => setCustomerSearch(e.target.value)}
                                className="w-full h-11 pl-10 pr-9 rounded-xl border border-slate-700 bg-[#060d18] focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20 outline-none text-xs font-bold transition-all text-white placeholder:text-slate-500"
                                autoFocus
                            />
                            {customerSearch && (
                                <button
                                    type="button"
                                    onClick={() => setCustomerSearch('')}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1 rounded-md cursor-pointer"
                                >
                                    <FiX size={14} />
                                </button>
                            )}
                        </div>

                        {/* Category Filter Chips */}
                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 text-xs">
                            <button
                                type="button"
                                onClick={() => setCustomerCategoryFilter('all')}
                                className={`px-3 py-1.5 rounded-lg font-pos font-black text-xs uppercase tracking-wider transition-colors shrink-0 cursor-pointer border ${
                                    customerCategoryFilter === 'all'
                                        ? 'bg-blue-600 text-white border-blue-500 shadow-sm'
                                        : 'bg-[#0f1d36] border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white'
                                }`}
                            >
                                Semua ({customers.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setCustomerCategoryFilter('vip')}
                                className={`px-3 py-1.5 rounded-lg font-pos font-black text-xs uppercase tracking-wider transition-colors shrink-0 cursor-pointer border ${
                                    customerCategoryFilter === 'vip'
                                        ? 'bg-amber-500 text-white border-amber-400 shadow-sm'
                                        : 'bg-[#0f1d36] border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white'
                                }`}
                            >
                                VIP / Member
                            </button>
                            <button
                                type="button"
                                onClick={() => setCustomerCategoryFilter('corporate')}
                                className={`px-3 py-1.5 rounded-lg font-pos font-black text-xs uppercase tracking-wider transition-colors shrink-0 cursor-pointer border ${
                                    customerCategoryFilter === 'corporate'
                                        ? 'bg-sky-600 text-white border-sky-400 shadow-sm'
                                        : 'bg-[#0f1d36] border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white'
                                }`}
                            >
                                Instansi / Sekolah
                            </button>
                            <button
                                type="button"
                                onClick={() => setCustomerCategoryFilter('walkin')}
                                className={`px-3 py-1.5 rounded-lg font-pos font-black text-xs uppercase tracking-wider transition-colors shrink-0 cursor-pointer border ${
                                    customerCategoryFilter === 'walkin'
                                        ? 'bg-slate-700 text-white border-slate-600 shadow-sm'
                                        : 'bg-[#0f1d36] border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white'
                                }`}
                            >
                                Reguler / Umum
                            </button>
                        </div>
                    </div>

                    {/* Customer Cards List */}
                    <div className="flex-1 overflow-y-auto space-y-2.5 py-3 custom-scrollbar pr-1">
                        {/* Pinned Default Option: Pelanggan Umum */}
                        {customerCategoryFilter === 'all' && !customerSearch && (
                            <div
                                onClick={() => { setSelectedCustomerId(''); setCustomerModalOpen(false); }}
                                className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex items-center justify-between gap-3 ${
                                    selectedCustomerId === ''
                                        ? 'border-blue-500 bg-blue-950/60 shadow-md ring-1 ring-blue-500/30'
                                        : 'border-slate-800 bg-[#0f1d36] hover:border-blue-400 hover:bg-blue-950/30'
                                }`}
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className={`size-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${
                                        selectedCustomerId === '' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-sky-200'
                                    }`}>
                                        <FiUserCheck size={18} />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <h4 className="font-pos font-black text-xs text-white uppercase">
                                                Pelanggan Umum (Tanpa Nama)
                                            </h4>
                                            <span className="px-2 py-0.5 rounded text-[10px] font-pos font-black uppercase bg-blue-600/25 text-sky-200 border border-blue-400/30">
                                                Default Kasir
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                            Transaksi cepat tanpa rekam piutang atau data kontak khusus
                                        </p>
                                    </div>
                                </div>
                                {selectedCustomerId === '' && (
                                    <span className="size-6 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                                        <FiCheckCircle size={14} />
                                    </span>
                                )}
                            </div>
                        )}

                        {/* Customer Grid (2 columns on tablet/desktop) */}
                        {filteredCustomers.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {filteredCustomers.map(c => {
                                    const isSelected = String(selectedCustomerId) === String(c.id);
                                    const initials = (c.name || 'P')
                                        .trim()
                                        .split(/\s+/)
                                        .map(w => w[0])
                                        .filter(Boolean)
                                        .slice(0, 2)
                                        .join('')
                                        .toUpperCase() || 'P';
                                    const type = (c.type || 'walkin').toLowerCase();
                                    const isVip = type === 'vip';
                                    const isCorporate = type === 'corporate' || type === 'service';

                                    return (
                                        <div
                                            key={c.id}
                                            onClick={() => { setSelectedCustomerId(c.id); setCustomerModalOpen(false); }}
                                            className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2.5 group ${
                                                isSelected
                                                    ? 'border-blue-500 bg-blue-950/60 shadow-md ring-1 ring-blue-500/30'
                                                    : 'border-slate-800 bg-[#0f1d36] hover:border-blue-400 hover:bg-blue-950/40'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                                <div className={`size-10 rounded-xl flex items-center justify-center font-pos font-black text-xs shrink-0 shadow-xs border ${
                                                    isSelected
                                                        ? 'bg-blue-600 text-white border-blue-500'
                                                        : isVip
                                                            ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                                                            : isCorporate
                                                                ? 'bg-sky-500/20 text-sky-300 border-sky-400/40'
                                                                : 'bg-slate-800 text-slate-200 border-slate-700'
                                                }`}>
                                                    {initials}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-1.5">
                                                        <h4 className="font-pos font-black text-xs text-white uppercase truncate group-hover:text-sky-300 transition-colors">
                                                            {c.name}
                                                        </h4>
                                                        {isVip && (
                                                            <span className="px-1.5 py-0.2 rounded text-[9px] font-pos font-black bg-amber-950/60 text-amber-300 border border-amber-500/40 shrink-0">
                                                                VIP
                                                            </span>
                                                        )}
                                                        {isCorporate && (
                                                            <span className="px-1.5 py-0.2 rounded text-[9px] font-pos font-black bg-sky-950/60 text-sky-300 border border-sky-500/40 shrink-0">
                                                                INSTANSI
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                                                        {c.phone ? (
                                                            <span className="flex items-center gap-1 font-medium tabular-nums truncate text-slate-300">
                                                                <FiPhone size={10} className="text-sky-400 shrink-0" />
                                                                {c.phone}
                                                            </span>
                                                        ) : (
                                                            <span className="truncate opacity-60">Tanpa telepon</span>
                                                        )}
                                                        {c.address && (
                                                            <span className="truncate opacity-75 hidden sm:inline text-slate-400">
                                                                • {c.address}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            {isSelected ? (
                                                <span className="size-6 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                                                    <FiCheckCircle size={14} />
                                                </span>
                                            ) : (
                                                <span className="text-[10px] font-bold text-slate-400 group-hover:text-sky-300 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity uppercase font-pos">
                                                    Pilih
                                                </span>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center py-10 text-slate-400">
                                <FiUsers size={32} className="opacity-30 mb-2" />
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                                    Tidak ada pelanggan ditemukan
                                </span>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                    Gunakan form di bawah untuk input nama sekali pakai
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Bottom Card: Input Nama Cepat (Sekali Pakai) */}
                    <div className="border-t border-blue-500/20 pt-3 shrink-0">
                        <div className="p-3 bg-[#0a1526] rounded-xl border border-blue-500/30">
                            <label className="text-[11px] font-bold text-sky-300 uppercase tracking-wider flex items-center justify-between mb-2">
                                <span className="flex items-center gap-1.5">
                                    <FiUserPlus size={13} className="text-sky-400" />
                                    Input Pelanggan Cepat (Sekali Pakai / Non-Database)
                                </span>
                                <span className="text-[10px] font-medium text-slate-400 font-sans">
                                    Tekan Enter untuk memilih
                                </span>
                            </label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    placeholder="Ketik nama pelanggan baru (contoh: Pak Budi, CV Berkah)..."
                                    value={manualCustomerName}
                                    onChange={e => setManualCustomerName(e.target.value)}
                                    onKeyDown={e => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            if (manualCustomerName.trim().length > 0) {
                                                setSelectedCustomerId('manual');
                                                setCustomerModalOpen(false);
                                            }
                                        }
                                    }}
                                    className="flex-1 h-10 px-3.5 rounded-lg border border-slate-700 bg-[#060d18] outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20 font-bold text-xs text-white placeholder:text-slate-500"
                                />
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (manualCustomerName.trim().length > 0) {
                                            setSelectedCustomerId('manual');
                                            setCustomerModalOpen(false);
                                        } else {
                                            Swal.fire({
                                                icon: 'warning',
                                                title: 'Nama Kosong',
                                                text: 'Ketik nama pelanggan terlebih dahulu',
                                                confirmButtonColor: '#2563eb'
                                            });
                                        }
                                    }}
                                    className="px-5 h-10 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-pos font-black uppercase tracking-wider transition-colors shrink-0 flex items-center gap-1.5 shadow-sm cursor-pointer"
                                >
                                    <FiUserPlus size={14} /> Gunakan Nama
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </Modal>

            <PosCalculator isOpen={isCalculatorOpen} onClose={() => setCalculatorOpen(false)} />

            <PosPendingModal
                isOpen={isPendingModalOpen}
                onClose={() => setPendingModalOpen(false)}
                onRestoreToCart={handleRestorePending}
                showToast={showToast}
            />

            <PosHelpModal
                isOpen={isHelpModalOpen}
                onClose={() => setHelpModalOpen(false)}
            />

            <PosRecapModal
                isOpen={isRecapModalOpen}
                onClose={() => setRecapModalOpen(false)}
                user={user}
            />
        </div>
    );
}
