import React from 'react';
import api from '../services/api';
import Swal from 'sweetalert2';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { listQZPrinters } from '../utils';
import Modal from '../components/Modal';
import { FiSettings, FiFile, FiUsers, FiPrinter, FiEdit, FiTrash2, FiPlus, FiSave, FiPackage, FiCpu, FiDollarSign, FiFileText, FiSearch, FiClock, FiCheckCircle, FiAlertCircle, FiX, FiDownload, FiUpload, FiRefreshCw, FiCheck, FiTruck, FiCalendar, FiMessageCircle, FiHome, FiBriefcase, FiStar, FiBox, FiActivity, FiLayers, FiList, FiChevronRight, FiChevronDown, FiEye, FiEyeOff, FiBook, FiTag, FiInfo, FiFolder, FiZap, FiSun, FiMoon, FiMonitor, FiImage, FiShield, FiKey, FiSend, FiDatabase, FiCloud, FiCreditCard } from 'react-icons/fi';
import ActivationModal from '../components/ActivationModal';
import GeneralSettings from '../components/settings/GeneralSettings';
import PrinterSettings from '../components/settings/PrinterSettings';
import UserManagement from '../components/settings/UserManagement';
import HardwareSettings from '../components/settings/HardwareSettings';
import LandingSettings from '../components/settings/LandingSettings';
import LogSettings from '../components/settings/LogSettings';
import WhatsAppSettings from '../components/settings/WhatsAppSettings';
import TelegramSettings from '../components/settings/TelegramSettings';
import CDNSettings from '../components/settings/CDNSettings';
import SystemSettings from '../components/settings/SystemSettings';
import MemberCardSettings from '../components/settings/MemberCardSettings';
import { resizeImage } from '../utils';


const HUB_COLOR_MAP = {
    blue: 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400',
    sky: 'bg-sky-50 dark:bg-sky-900/30 text-sky-600 dark:text-sky-400',
    emerald: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400',
    orange: 'bg-orange-50 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400',
    rose: 'bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400',
    teal: 'bg-teal-50 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400',
    amber: 'bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400',
    slate: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300',
};

export default function SettingsPage({ pageState }) {
    const { user, updateUser } = useAuth();
    const { showToast } = useToast();
    const isAdmin = user?.role === 'admin' || user?.role === 'pemilik';

    // Core states
    const [activeTab, setActiveTab] = React.useState(pageState?.tab || 'hub');

    // Data States
    const [users, setUsers] = React.useState([]);
    const [printPrices, setPrintPrices] = React.useState([]);
    const [bindPrices, setBindPrices] = React.useState([]);
    const [systemPrinters, setSystemPrinters] = React.useState([]);
    const [qzPrinters, setQZPrinters] = React.useState([]);
    const [galleryImages, setGalleryImages] = React.useState([]);

    const [fcDiscounts, setFcDiscounts] = React.useState([]);
    const [tarifDesainPerJam, setTarifDesainPerJam] = React.useState(50000);

    // License States
    const [licenseInfo, setLicenseInfo] = React.useState({ activated: false });
    const [isActivationModalOpen, setIsActivationModalOpen] = React.useState(false);

    // Branding & Terminal States
    const [storeName, setStoreName] = React.useState('');
    const [storeAddress, setStoreAddress] = React.useState('');
    const [storePhone, setStorePhone] = React.useState('');
    const [storeEmail, setStoreEmail] = React.useState('');
    const [storeMapsUrl, setStoreMapsUrl] = React.useState('');
    const [storeLogo, setStoreLogo] = React.useState('');
    const [landingLogo, setLandingLogo] = React.useState('');
    const [landingFavicon, setLandingFavicon] = React.useState('');
    const [receiptFooter, setReceiptFooter] = React.useState('');
    const [printerSize, setPrinterSize] = React.useState('80mm');
    const [printerName, setPrinterName] = React.useState('');
    const [paperSize, setPaperSize] = React.useState('A4');
    const [autoPrint, setAutoPrint] = React.useState(true);

    // Payment & QRIS States
    const [midtransKey, setMidtransKey] = React.useState('');
    const [midtransIsProduction, setMidtransIsProduction] = React.useState(false);
    const [danaNumber, setDanaNumber] = React.useState('');
    const [danaName, setDanaName] = React.useState('');
    const [bankName, setBankName] = React.useState('');
    const [bankAccount, setBankAccount] = React.useState('');
    const [bankAccountName, setBankAccountName] = React.useState('');
    const [taxEnabled, setTaxEnabled] = React.useState(false);
    const [taxPercentage, setTaxPercentage] = React.useState(11);
    const [fingerprintIp, setFingerprintIp] = React.useState('192.168.1.201');
    const [fingerprintPort, setFingerprintPort] = React.useState(4370);

    const [telegramBotToken, setTelegramBotToken] = React.useState('');
    const [telegramChatId, setTelegramChatId] = React.useState('');
    const [telegramEnabled, setTelegramEnabled] = React.useState(false);
    const [telegramStokKritis, setTelegramStokKritis] = React.useState(true);
    const [telegramLaporanKasir, setTelegramLaporanKasir] = React.useState(true);
    const [telegramSecurityAlert, setTelegramSecurityAlert] = React.useState(false);
    const [telegramErrorMonitoring, setTelegramErrorMonitoring] = React.useState(false);

    // WhatsApp Gateway States
    const [waGatewayUrl, setWaGatewayUrl] = React.useState('');
    const [waApiKey, setWaApiKey] = React.useState('');
    const [waSessionName, setWaSessionName] = React.useState('default');
    const [waSenderNumber, setWaSenderNumber] = React.useState('');
    const [waTemplateInv, setWaTemplateInv] = React.useState('Halo *{{name}}*, pesanan Anda *#{{invoice}}* sebesar *{{total}}* sedang kami proses. Terima kasih!');
    const [waTemplateProcess, setWaTemplateProcess] = React.useState('Halo *{{name}}*, pesanan *#{{invoice}}* sedang dalam proses produksi/pengerjaan.');
    const [waTemplateDone, setWaTemplateDone] = React.useState('Halo *{{name}}*, pesanan *#{{invoice}}* sudah selesai dan siap diambil. Silakan datang ke toko.');
    const [waTemplateKasir, setWaTemplateKasir] = React.useState('LAPORAN KASIR: Transaksi baru *#{{invoice}}* senilai *{{total}}* oleh *{{user}}*.');

    // CDN & Cloud Storage States
    const [cdnAccountId, setCdnAccountId] = React.useState('');
    const [cdnBucketName, setCdnBucketName] = React.useState('');

    // Visibility States
    const [showMidtransKey, setShowMidtransKey] = React.useState(false);
    const [cdnAccessKey, setCdnAccessKey] = React.useState('');
    const [cdnSecretKey, setCdnSecretKey] = React.useState('');
    const [cdnCustomDomain, setCdnCustomDomain] = React.useState('');

    // UI/Form States
    const [userFormOpen, setUserFormOpen] = React.useState(false);
    const [editUser, setEditUser] = React.useState(null);
    const [userForm, setUserForm] = React.useState({ name: '', username: '', password: '', role: 'kasir', isActive: true });

    const [logPage, setLogPage] = React.useState(1);
    const [logPageSize] = React.useState(15);
    const [allLogs, setAllLogs] = React.useState([]);
    const activityLog = React.useMemo(() => {
        const start = (logPage - 1) * logPageSize;
        return allLogs.slice(start, start + logPageSize);
    }, [allLogs, logPage, logPageSize]);
    const totalLogPages = Math.ceil(allLogs.length / logPageSize);

    // Handle Deep Linking / Navigation State
    React.useEffect(() => {
        if (pageState?.tab) {
            setActiveTab(pageState.tab);
        }
        if (pageState?.action === 'change-password' && user) {
            setEditUser(user);
            setUserForm({
                name: user.name || '',
                username: user.username || '',
                password: '',
                role: user.role || 'kasir',
                isActive: true
            });
            setUserFormOpen(true);
        }
    }, [pageState, user]);

    const loadSettings = async () => {
        try {
            const [settingsRes, usersRes, logsRes, printRes] = await Promise.all([
                api.get('/settings').catch(() => ({ data: [] })),
                api.get('/users').catch(() => ({ data: [] })),
                api.get('/settings/logs').catch(() => ({ data: [] })),
                api.get('/print/printers').catch(() => ({ data: [] }))
            ]);

            const sMap = {};
            settingsRes.data.forEach(s => { sMap[s.key] = s.value; });

            setSystemPrinters(printRes.data || []);
            setUsers(usersRes.data || []);
            setAllLogs(logsRes.data || []);

            try { setGalleryImages(sMap.landing_gallery ? JSON.parse(sMap.landing_gallery) : []); } catch { setGalleryImages([]); }
            try {
                const defFc = [{ id: '1', minQty: 100, discountPerSheet: 50 }, { id: '2', minQty: 500, discountPerSheet: 75 }];
                setFcDiscounts(sMap.fc_discounts ? JSON.parse(sMap.fc_discounts) : defFc);
            } catch { setFcDiscounts([]); }
            try { setPrintPrices(sMap.print_prices ? JSON.parse(sMap.print_prices) : []); } catch { setPrintPrices([]); }
            try { setBindPrices(sMap.binding_prices ? JSON.parse(sMap.binding_prices) : []); } catch { setBindPrices([]); }

            setStoreName(sMap.store_name || 'FOTOCOPY ABADI JAYA');
            setStoreAddress(sMap.store_address || 'Dsn. Selungguh Rt 06 Desa Kediren Kec. Lembeyan, Kab. Magetan');
            setStorePhone(sMap.store_phone || '085655620979');
            setStoreEmail(sMap.store_email || '');
            setStoreMapsUrl(sMap.store_maps_url || '');
            setStoreLogo(sMap.store_logo || '');
            setLandingLogo(sMap.landing_logo || '');
            setLandingFavicon(sMap.landing_favicon || '');
            setReceiptFooter(sMap.receipt_footer || '');
            setPrinterSize(sMap.printer_size || '80mm');
            setPrinterName(sMap.printer_name || '');
            setPaperSize(sMap.paper_size || 'A4');
            setMidtransKey(sMap.midtrans_key || '');
            setMidtransIsProduction(sMap.midtrans_is_production === 'true');
            setDanaNumber(sMap.dana_number || '');
            setDanaName(sMap.dana_name || '');
            setBankName(sMap.bank_name || '');
            setBankAccount(sMap.bank_account || '');
            setBankAccountName(sMap.bank_account_name || '');
            setTarifDesainPerJam(parseInt(sMap.tarif_desain_per_jam || '50000'));
            setTaxEnabled(sMap.tax_enabled === 'true');
            setTaxPercentage(parseInt(sMap.tax_percentage || '11'));
            setFingerprintIp(sMap.fingerprint_ip || '192.168.1.201');
            setFingerprintPort(parseInt(sMap.fingerprint_port || '4370'));
            setAutoPrint(sMap.auto_print !== 'false');

            // Telegram
            setTelegramBotToken(sMap.telegram_bot_token || '');
            setTelegramChatId(sMap.telegram_chat_id || '');
            setTelegramEnabled(sMap.telegram_enabled === 'true');
            setTelegramStokKritis(sMap.telegram_stok_kritis !== 'false');
            setTelegramLaporanKasir(sMap.telegram_laporan_kasir !== 'false');
            setTelegramSecurityAlert(sMap.telegram_security_alert === 'true');
            setTelegramErrorMonitoring(sMap.telegram_error_monitoring === 'true');

            // WhatsApp
            setWaGatewayUrl(sMap.wa_gateway_url || '');
            setWaApiKey(sMap.wa_api_key || '');
            setWaSessionName(sMap.wa_session_name || 'default');
            setWaSenderNumber(sMap.wa_sender_number || '');
            setWaTemplateInv(sMap.wa_template_inv || 'Halo *{{name}}*, pesanan Anda *#{{invoice}}* sebesar *{{total}}* sedang kami proses. Terima kasih!');
            setWaTemplateProcess(sMap.wa_template_process || 'Halo *{{name}}*, pesanan *#{{invoice}}* sedang dalam proses produksi/pengerjaan.');
            setWaTemplateDone(sMap.wa_template_done || 'Halo *{{name}}*, pesanan *#{{invoice}}* sudah selesai dan siap diambil. Silakan datang ke toko.');
            setWaTemplateKasir(sMap.wa_template_kasir || 'LAPORAN KASIR: Transaksi baru *#{{invoice}}* senilai *{{total}}* oleh *{{user}}*.');

            // CDN & Cloud Storage
            setCdnAccountId(sMap.cdn_account_id || '');
            setCdnBucketName(sMap.cdn_bucket_name || '');
            setCdnAccessKey(sMap.cdn_access_key || '');
            setCdnSecretKey(sMap.cdn_secret_key || '');
            setCdnCustomDomain(sMap.cdn_custom_domain || '');

        } catch (error) {
            console.error(error);
            showToast('Gagal memuat data dari server', 'error');
        }
    };

    const loadLicenseStatus = async () => {
        try {
            const res = await api.get('/settings/license');
            setLicenseInfo(res.data);
        } catch (error) {
            console.error('Failed to load license status:', error);
        }
    };

    const handleResetLicense = async () => {
        const result = await Swal.fire({
            title: 'Reset Lisensi?',
            text: 'Ini akan menghapus aktivasi di perangkat ini. Anda perlu memasukkan key baru untuk mengaktifkan kembali.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, Reset!',
            cancelButtonText: 'Batal'
        });

        if (result.isConfirmed) {
            try {
                await api.delete('/settings/license');
                showToast('Lisensi berhasil direset', 'success');
                loadLicenseStatus();
            } catch {
                showToast('Gagal mereset lisensi', 'error');
            }
        }
    };

    React.useEffect(() => {
        loadSettings();
        loadLicenseStatus();
    }, []);

    React.useEffect(() => {
        if (printerSize === 'lx310') {
            const fetchQZ = async () => {
                const list = await listQZPrinters();
                setQZPrinters(list);
            };
            fetchQZ();
        }
    }, [printerSize]);

    // Functions
    const refreshUsers = async () => {
        try {
            const res = await api.get('/users');
            setUsers(res.data);
        } catch {
            /* ignore */
        }
    };

    const saveSettings = async () => {
        try {
            const payload = [
                { key: 'store_name', value: storeName },
                { key: 'store_address', value: storeAddress },
                { key: 'store_phone', value: storePhone },
                { key: 'store_email', value: storeEmail },
                { key: 'store_maps_url', value: storeMapsUrl },
                { key: 'store_logo', value: storeLogo },
                { key: 'landing_logo', value: landingLogo },
                { key: 'landing_favicon', value: landingFavicon },
                { key: 'receipt_footer', value: receiptFooter },
                { key: 'printer_size', value: printerSize },
                { key: 'printer_name', value: printerName },
                { key: 'paper_size', value: paperSize },
                { key: 'auto_print', value: autoPrint ? 'true' : 'false' },
                { key: 'landing_gallery', value: JSON.stringify(galleryImages) },
                { key: 'fc_discounts', value: JSON.stringify(fcDiscounts) },
                { key: 'midtrans_key', value: midtransKey },
                { key: 'midtrans_is_production', value: midtransIsProduction ? 'true' : 'false' },
                { key: 'dana_number', value: danaNumber },
                { key: 'dana_name', value: danaName },
                { key: 'bank_name', value: bankName },
                { key: 'bank_account', value: bankAccount },
                { key: 'bank_account_name', value: bankAccountName },
                { key: 'print_prices', value: JSON.stringify(printPrices) },
                { key: 'binding_prices', value: JSON.stringify(bindPrices) },
                { key: 'tarif_desain_per_jam', value: tarifDesainPerJam.toString() },
                { key: 'tax_enabled', value: taxEnabled ? 'true' : 'false' },
                { key: 'tax_percentage', value: taxPercentage.toString() },
                { key: 'fingerprint_ip', value: fingerprintIp },
                { key: 'fingerprint_port', value: fingerprintPort.toString() },
                { key: 'telegram_bot_token', value: telegramBotToken },
                { key: 'telegram_chat_id', value: telegramChatId },
                { key: 'telegram_enabled', value: telegramEnabled ? 'true' : 'false' },
                { key: 'telegram_stok_kritis', value: telegramStokKritis ? 'true' : 'false' },
                { key: 'telegram_laporan_kasir', value: telegramLaporanKasir ? 'true' : 'false' },
                { key: 'telegram_security_alert', value: telegramSecurityAlert ? 'true' : 'false' },
                { key: 'telegram_error_monitoring', value: telegramErrorMonitoring ? 'true' : 'false' },
                { key: 'wa_gateway_url', value: waGatewayUrl },
                { key: 'wa_api_key', value: waApiKey },
                { key: 'wa_session_name', value: waSessionName },
                { key: 'wa_sender_number', value: waSenderNumber },
                { key: 'wa_template_inv', value: waTemplateInv },
                { key: 'wa_template_process', value: waTemplateProcess },
                { key: 'wa_template_done', value: waTemplateDone },
                { key: 'wa_template_kasir', value: waTemplateKasir },
                { key: 'cdn_account_id', value: cdnAccountId },
                { key: 'cdn_bucket_name', value: cdnBucketName },
                { key: 'cdn_access_key', value: cdnAccessKey },
                { key: 'cdn_secret_key', value: cdnSecretKey },
                { key: 'cdn_custom_domain', value: cdnCustomDomain }
            ];
            await api.post('/settings', payload);
            showToast('Pengaturan berhasil disimpan!', 'success');
            loadSettings();
            // Dispatch event to sync branding globally
            window.dispatchEvent(new CustomEvent('sync-branding'));
        } catch (error) {
            console.error(error);
            showToast('Gagal menyimpan pengaturan', 'error');
        }
    };

    // Helpers moved to utils.js or specialized components

    const handleLogoUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
            showToast('Ukuran gambar maksimal 5 MB!', 'error');
            return;
        }
        const compressed = await resizeImage(file, 400, 400, 0.8);
        setStoreLogo(compressed);
    };

    const handleGalleryUpload = async (e) => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;

        let hasError = false;
        for (const file of files) {
            if (file.size > 5 * 1024 * 1024) {
                hasError = true;
                continue;
            }
            const compressed = await resizeImage(file, 800, 800, 0.6);
            setGalleryImages(prev => [...prev, compressed]);
        }

        if (hasError) {
            showToast('Beberapa gambar tidak diproses karena max 5 MB!', 'error');
        } else {
            showToast(`${files.length} Gambar berhasil ditambahkan ke Galeri!`, 'success');
        }
    };

    const removeGalleryImage = (index) => {
        setGalleryImages(prev => prev.filter((_, i) => i !== index));
    };

    const handleSaveUser = async () => {
        if (!userForm.name || !userForm.username || (!editUser && !userForm.password)) {
            showToast('Lengkapi data user!', 'warning'); return;
        }
        try {
            if (editUser) {
                const updates = { ...userForm };
                if (!updates.password) delete updates.password;
                await api.put(`/users/${editUser.id}`, updates);
            } else {
                await api.post('/users', userForm);
            }
            setEditUser(null);
            setUserFormOpen(false);
            refreshUsers();
            loadSettings();

            // Refresh global user state if current user was updated
            if (editUser && editUser.id === user.id) {
                updateUser({ name: userForm.name });
            }
            showToast(editUser ? 'User diupdate!' : 'User baru ditambahkan!', 'success');
        } catch (error) {
            showToast(error.response?.data?.message || 'Gagal menyimpan user', 'error');
        }
    };

    const handleBackup = async () => {
        try {
            showToast('Menyiapkan backup data...', 'info');
            const res = await api.get('/settings/backup', { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `pos_backup_${new Date().toISOString().slice(0, 10)}.backup`);
            document.body.appendChild(link);
            link.click();
            showToast('Backup berhasil diunduh!', 'success');

        } catch {
            showToast('Gagal melakukan backup', 'error');
        }
    };

    const handleRestore = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const result = await Swal.fire({
            title: 'PERINGATAN!',
            text: 'Memulihkan data akan menimpa data saat ini. Lanjutkan?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'YA, PULIHKAN',
            cancelButtonText: 'BATAL',
            confirmButtonColor: '#ef4444',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)'
        });
        if (!result.isConfirmed) return;

        const formData = new FormData();
        formData.append('backup', file);

        try {
            showToast('Memulihkan data...', 'info');
            await api.post('/settings/restore', formData);
            showToast('Data berhasil dipulihkan! Halaman akan direfresh.', 'success');
            setTimeout(() => window.location.reload(), 2000);
        } catch {
            showToast('Gagal memulihkan data', 'error');
        }
    };

    const resetData = async () => {
        await Swal.fire({
            icon: 'warning',
            title: 'Fitur Dinonaktifkan',
            text: 'Fitur reset manual via endpoint dinonaktifkan di mode MySQL. Hubungi administrator database.',
            confirmButtonColor: '#2563eb'
        });
        showToast('Proses dibatalkan', 'info');
    };

    const TABS = [
        { id: 'general', icon: <FiSettings />, text: 'Umum', adminOnly: true },
        { id: 'landing', icon: <FiImage />, text: 'Landing Page', adminOnly: true },
        { id: 'users', icon: <FiUsers />, text: isAdmin ? 'Users' : 'Profil Saya' },
        { id: 'printer', icon: <FiPrinter />, text: 'Printer & Nota', adminOnly: true },
        { id: 'log', icon: <FiEdit />, text: 'Log Aktivitas', adminOnly: true },
        { id: 'payment', icon: <FiDollarSign />, text: 'Pembayaran & QRIS', adminOnly: true },
        { id: 'hardware', icon: <FiCpu />, text: 'Perangkat Keras', adminOnly: true },
        { id: 'backup', icon: <FiSave />, text: 'Backup & Restore', adminOnly: true },
        { id: 'whatsapp', icon: <FiMessageCircle />, text: 'WhatsApp Gateway', adminOnly: true },
        { id: 'telegram', icon: <FiSend />, text: 'Telegram Integration', adminOnly: true },
        { id: 'cdn', icon: <FiDatabase />, text: 'CDN & Cloud Storage', adminOnly: true },
        { id: 'license', icon: <FiShield />, text: 'Lisensi', adminOnly: true },
        { id: 'member-card', icon: <FiCreditCard />, text: 'Kartu Member', adminOnly: true },
    ].filter(t => !t.adminOnly || isAdmin);

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            {/* Header */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="size-9 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <FiSettings size={18} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                            {isAdmin ? 'Pengaturan Sistem' : 'Profil & Keamanan'}
                        </h1>
                        <p className="text-xs text-slate-500">
                            {isAdmin ? 'Kelola harga layanan, identitas toko, integrasi & perangkat keras' : 'Kelola informasi profil dan kata sandi Anda'}
                        </p>
                    </div>
                </div>
                {activeTab !== 'hub' && (
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setActiveTab('hub')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                            <FiChevronDown className="rotate-90" size={14} /> Semua Modul
                        </button>
                        <button
                            onClick={saveSettings}
                            className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-3.5 py-1.5 rounded-lg text-xs shadow-sm transition-colors cursor-pointer"
                        >
                            <FiSave size={14} /> Simpan
                        </button>
                    </div>
                )}
            </div>

            {activeTab === 'hub' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                    {[
                        { id: 'general', title: 'Pengaturan Umum', desc: 'Identitas toko, alamat, pajak, dan tarif desain.', icon: <FiHome size={18} />, color: 'blue', adminOnly: true },
                        { id: 'printer', title: 'Printer & Nota', desc: 'Ukuran struk, logo nota, dan auto print.', icon: <FiPrinter size={18} />, color: 'emerald', adminOnly: true },
                        { id: 'users', title: isAdmin ? 'Manajemen Pengguna' : 'Profil Saya', desc: isAdmin ? 'Kelola akun staf, kasir, dan admin.' : 'Lihat dan ubah informasi akun Anda.', icon: <FiUsers size={18} />, color: 'orange' },
                        { id: 'landing', title: 'Tampilan & Landing', desc: 'Logo website, favicon, dan galeri depan.', icon: <FiImage size={18} />, color: 'rose', adminOnly: true },
                        { id: 'payment', title: 'Pembayaran & QRIS', desc: 'Midtrans, Bank Transfer, dan E-Wallet.', icon: <FiZap size={18} />, color: 'sky', adminOnly: true },
                        { id: 'log', title: 'Audit Log Sistem', desc: 'Riwayat aktivitas staf dan sistem.', icon: <FiActivity size={18} />, color: 'slate', adminOnly: true },
                        { id: 'hardware', title: 'Perangkat Keras', desc: 'Setting IP Fingerprint dan perangkat.', icon: <FiCpu size={18} />, color: 'blue', adminOnly: true },
                        { id: 'whatsapp', title: 'WhatsApp Gateway', desc: 'Konfigurasi API WA & template pesan.', icon: <FiMessageCircle size={18} />, color: 'emerald', adminOnly: true },
                        { id: 'telegram', title: 'Telegram Integration', desc: 'Bot notifikasi & monitoring stok.', icon: <FiSend size={18} />, color: 'sky', adminOnly: true },
                        { id: 'cdn', title: 'CDN & Cloud Storage', desc: 'Cloudflare R2 dan custom domain CDN.', icon: <FiDatabase size={18} />, color: 'blue', adminOnly: true },
                        { id: 'backup', title: 'Backup & Restore', desc: 'Cadangkan dan pulihkan database sistem.', icon: <FiSave size={18} />, color: 'teal', adminOnly: true },
                        { id: 'license', title: 'Lisensi & Keamanan', desc: 'Status aktivasi dan lisensi aplikasi.', icon: <FiShield size={18} />, color: 'amber', adminOnly: true },
                        { id: 'member-card', title: 'Kartu Member', desc: 'Cetak kartu member pelanggan (86×54mm).', icon: <FiCreditCard size={18} />, color: 'sky', adminOnly: true },
                        { id: 'system', title: 'System Update', desc: 'Cek pembaruan sistem dan versi aplikasi.', icon: <FiRefreshCw size={18} />, color: 'blue', protected: true, adminOnly: true },
                    ].filter(cat => (!cat.protected || (cat.protected && licenseInfo.activated)) && (!cat.adminOnly || isAdmin)).map((cat) => (
                        <div
                            key={cat.id}
                            onClick={() => setActiveTab(cat.id)}
                            className="group bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 hover:border-blue-500 cursor-pointer transition-colors flex flex-col justify-between gap-3"
                        >
                            <div className="flex items-start gap-3">
                                <div className={`size-9 rounded-lg flex items-center justify-center shrink-0 ${HUB_COLOR_MAP[cat.color] || HUB_COLOR_MAP.blue}`}>
                                    {cat.icon}
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">{cat.title}</h3>
                                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">{cat.desc}</p>
                                </div>
                            </div>
                            <div className="flex items-center justify-end text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                                <span>Buka Modul</span> <FiChevronRight size={13} className="ml-0.5" />
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="space-y-4">
                                {activeTab === 'general' && (
                                    <GeneralSettings
                                        storeName={storeName} setStoreName={setStoreName}
                                        storeAddress={storeAddress} setStoreAddress={setStoreAddress}
                                        storePhone={storePhone} setStorePhone={setStorePhone}
                                        storeEmail={storeEmail} setStoreEmail={setStoreEmail}
                                        storeLogo={storeLogo} setStoreLogo={setStoreLogo}
                                        handleLogoUpload={handleLogoUpload}
                                        taxEnabled={taxEnabled}
                                        setTaxEnabled={setTaxEnabled}
                                        taxPercentage={taxPercentage}
                                        setTaxPercentage={setTaxPercentage}
                                        tarifDesainPerJam={tarifDesainPerJam}
                                        setTarifDesainPerJam={setTarifDesainPerJam}
                                        saveSettings={saveSettings}
                                    />
                                )}


                                {/* Landing Page Settings */}
                                {activeTab === 'landing' && (
                                    <LandingSettings
                                        storeMapsUrl={storeMapsUrl} setStoreMapsUrl={setStoreMapsUrl}
                                        landingLogo={landingLogo} setLandingLogo={setLandingLogo}
                                        landingFavicon={landingFavicon} setLandingFavicon={setLandingFavicon}
                                        galleryImages={galleryImages}
                                        handleGalleryUpload={handleGalleryUpload}
                                        removeGalleryImage={removeGalleryImage}
                                        saveSettings={saveSettings}
                                        showToast={showToast}
                                    />
                                )}


                                {/* Users Management */}
                                {activeTab === 'users' && (
                                    <UserManagement
                                        users={users}
                                        setEditUser={setEditUser}
                                        setUserForm={setUserForm}
                                        setUserFormOpen={setUserFormOpen}
                                        isAdmin={isAdmin}
                                        currentUser={user}
                                    />
                                )}


                                {/* Printer & Nota */}
                                {activeTab === 'printer' && (
                                    <PrinterSettings
                                        printerSize={printerSize} setPrinterSize={setPrinterSize}
                                        paperSize={paperSize} setPaperSize={setPaperSize}
                                        autoPrint={autoPrint} setAutoPrint={setAutoPrint}
                                        printerName={printerName} setPrinterName={setPrinterName}
                                        systemPrinters={systemPrinters} qzPrinters={qzPrinters}
                                        storeName={storeName} setStoreName={setStoreName}
                                        storeAddress={storeAddress} setStoreAddress={setStoreAddress}
                                        storePhone={storePhone} setStorePhone={setStorePhone}
                                        receiptFooter={receiptFooter} setReceiptFooter={setReceiptFooter}
                                        storeLogo={storeLogo} handleLogoUpload={handleLogoUpload}
                                        saveSettings={saveSettings} showToast={showToast}
                                    />
                                )}


                                {/* Activity Log */}
                                {activeTab === 'log' && (
                                    <LogSettings
                                        activityLog={activityLog}
                                        logPage={logPage}
                                        setLogPage={setLogPage}
                                        totalLogPages={totalLogPages}
                                    />
                                )}

                                {/* Payment & QRIS */}
                                {activeTab === 'payment' && (
                                    <div className="space-y-4 pb-6">
                                        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                                            <div className="flex items-center gap-2.5">
                                                <div className="size-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center"><FiCpu size={16} /></div>
                                                <div>
                                                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Midtrans Payment Gateway</h3>
                                                    <p className="text-xs text-slate-500">Konfigurasi API Key untuk QRIS Dinamis & Virtual Account</p>
                                                </div>
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Server Key / API Key</label>
                                                <div className="relative">
                                                    <input
                                                        type={showMidtransKey ? 'text' : 'password'}
                                                        className="w-full h-9 px-3 pr-10 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:border-blue-500"
                                                        placeholder="SB-Mid-server-..."
                                                        value={midtransKey}
                                                        onChange={e => setMidtransKey(e.target.value)}
                                                    />
                                                    <button type="button" onClick={() => setShowMidtransKey(!showMidtransKey)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600">
                                                        {showMidtransKey ? <FiEyeOff size={15} /> : <FiEye size={15} />}
                                                    </button>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg border border-slate-200/70 dark:border-slate-700">
                                                <div className={`w-10 h-5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors ${midtransIsProduction ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'}`} onClick={() => setMidtransIsProduction(!midtransIsProduction)}>
                                                    <div className={`bg-white w-4 h-4 rounded-full shadow transform transition-transform ${midtransIsProduction ? 'translate-x-5' : ''}`} />
                                                </div>
                                                <div>
                                                    <h4 className="font-bold text-xs text-slate-900 dark:text-white">Production Mode</h4>
                                                    <p className="text-[11px] text-slate-500">Aktifkan hanya jika akun Midtrans sudah Go-Live.</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                                            <div className="flex items-center gap-2.5">
                                                <div className="size-8 rounded-lg bg-amber-50 dark:bg-amber-900/30 text-amber-600 flex items-center justify-center"><FiDollarSign size={16} /></div>
                                                <div>
                                                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">DANA / E-Wallet Manual</h3>
                                                    <p className="text-xs text-slate-500">Informasi pembayaran manual melalui DANA</p>
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Nomor DANA</label>
                                                    <input className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:border-blue-500 tabular-nums" placeholder="081234..." value={danaNumber} onChange={e => setDanaNumber(e.target.value)} />
                                                </div>
                                                <div>
                                                    <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Atas Nama</label>
                                                    <input className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:border-blue-500 uppercase" placeholder="JOHN DOE" value={danaName} onChange={e => setDanaName(e.target.value)} />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                                            <div className="flex items-center gap-2.5">
                                                <div className="size-8 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 flex items-center justify-center"><FiBriefcase size={16} /></div>
                                                <div>
                                                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Transfer Bank Manual</h3>
                                                    <p className="text-xs text-slate-500">Informasi rekening bank operasional</p>
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                                <div>
                                                    <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Nama Bank</label>
                                                    <input className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:border-blue-500 uppercase" placeholder="BCA / MANDIRI" value={bankName} onChange={e => setBankName(e.target.value)} />
                                                </div>
                                                <div>
                                                    <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Nomor Rekening</label>
                                                    <input className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:border-blue-500 tabular-nums" placeholder="12345678" value={bankAccount} onChange={e => setBankAccount(e.target.value)} />
                                                </div>
                                                <div>
                                                    <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Atas Nama</label>
                                                    <input className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:border-blue-500 uppercase" placeholder="JOHN DOE" value={bankAccountName} onChange={e => setBankAccountName(e.target.value)} />
                                                </div>
                                            </div>
                                        </div>

                                        <button
                                            className="w-full h-10 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg flex items-center justify-center gap-2 transition-colors"
                                            onClick={saveSettings}
                                        >
                                            <FiSave size={14} /> Simpan Pengaturan Pembayaran
                                        </button>
                                    </div>
                                )}

                                {/* Backup & Restore */}
                                {activeTab === 'backup' && (
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-6">
                                        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3">
                                            <div>
                                                <div className="size-9 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 mb-3"><FiSave size={18} /></div>
                                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Pencadangan Data</h3>
                                                <p className="text-xs text-slate-500 mt-1">Ekspor seluruh data POS (Harga, Log, Member, Transaksi) ke file backup.</p>
                                            </div>
                                            <button className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-xs flex items-center justify-center gap-1.5" onClick={handleBackup}>
                                                <FiDownload size={14} /> Mulai Backup Sekarang
                                            </button>
                                        </div>

                                        {user?.username === 'admin' && (
                                            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3">
                                                <div>
                                                    <div className="size-9 rounded-lg bg-teal-50 dark:bg-teal-900/30 flex items-center justify-center text-teal-600 mb-3"><FiZap size={18} /></div>
                                                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Developer Sync</h3>
                                                    <p className="text-xs text-slate-500 mt-1">Ekspor database ke proyek server untuk sinkronisasi.</p>
                                                </div>
                                                <button className="w-full py-2 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded-lg text-xs flex items-center justify-center gap-1.5" onClick={async () => {
                                                    const { value: password } = await Swal.fire({
                                                        title: 'Konfirmasi Developer',
                                                        input: 'password',
                                                        inputLabel: 'Masukkan password admin untuk ekspor',
                                                        inputPlaceholder: 'Password...',
                                                        showCancelButton: true,
                                                        background: 'var(--bg-card)',
                                                        color: 'var(--text-primary)'
                                                    });
                                                    if (!password) return;
                                                    try {
                                                        showToast('Sedang mengekspor data...', 'info');
                                                        const res = await api.post('/settings/export-project', { password });
                                                        showToast(res.data.message, 'success');
                                                    } catch (e) {
                                                        showToast(e.response?.data?.message || 'Gagal ekspor database', 'error');
                                                    }
                                                }}>
                                                    <FiSave size={14} /> Ekspor ke Server
                                                </button>
                                            </div>
                                        )}

                                        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3">
                                            <div>
                                                <div className="size-9 rounded-lg bg-amber-50 dark:bg-amber-900/30 flex items-center justify-center text-amber-600 mb-3"><FiUpload size={18} /></div>
                                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Pemulihan Data</h3>
                                                <p className="text-xs text-slate-500 mt-1">Impor data dari file backup sebelumnya. Data saat ini akan ditimpa.</p>
                                            </div>
                                            <label className="w-full py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold rounded-lg text-xs cursor-pointer flex items-center justify-center gap-1.5 border border-slate-200 dark:border-slate-700">
                                                <FiFolder size={14} /> Pilih File Backup
                                                <input type="file" accept=".sql,.json,.backup" onChange={handleRestore} className="hidden" />
                                            </label>
                                        </div>

                                        <div className="md:col-span-3 bg-rose-50 dark:bg-rose-900/15 rounded-xl border border-rose-200/70 dark:border-rose-900/30 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                                            <div className="flex items-center gap-3">
                                                <div className="size-9 rounded-lg bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center text-rose-600 shrink-0"><FiAlertCircle size={18} /></div>
                                                <div>
                                                    <h4 className="font-bold text-xs text-rose-800 dark:text-rose-400">Reset Data Pabrik</h4>
                                                    <p className="text-xs text-rose-700/80 dark:text-rose-400/80">Hapus semua data transaksi dan pengaturan kembali ke awal.</p>
                                                </div>
                                            </div>
                                            <button className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg text-xs shrink-0" onClick={resetData}>
                                                <FiTrash2 className="inline mr-1" /> Reset Sekarang
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* License Settings */}
                                {activeTab === 'license' && (
                                    <div className="max-w-3xl mx-auto space-y-4 pb-6">
                                        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden relative">
                                            <div className="h-1 w-full bg-gradient-to-r from-blue-600 to-emerald-500" />
                                            <div className="p-5 flex flex-col sm:flex-row items-center gap-5">
                                                <div className={`size-16 rounded-xl flex items-center justify-center shrink-0 ${licenseInfo.activated ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                                                    {licenseInfo.activated ? <FiCheckCircle size={32} /> : <FiShield size={32} />}
                                                </div>
                                                <div className="flex-1 text-center sm:text-left space-y-2">
                                                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                                                        <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Status Lisensi</h3>
                                                        <span className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full ${licenseInfo.activated ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400' : 'bg-slate-100 text-slate-500'}`}>
                                                            {licenseInfo.activated ? 'AKTIF' : 'BELUM AKTIVASI'}
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-slate-500 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 tabular-nums">
                                                        <FiShield size={12} /> HWID: {licenseInfo.hardwareId || 'Mencari...'}
                                                    </p>
                                                    {licenseInfo.activated ? (
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                                                            <div className="bg-slate-50 dark:bg-slate-800/40 p-3 rounded-lg border border-slate-200/70 dark:border-slate-700">
                                                                <p className="text-[10px] font-bold text-slate-400 uppercase">Dilisensikan Kepada</p>
                                                                <p className="text-sm font-bold text-slate-800 dark:text-white mt-0.5">{licenseInfo.clientName}</p>
                                                            </div>
                                                            <div className="bg-slate-50 dark:bg-slate-800/40 p-3 rounded-lg border border-slate-200/70 dark:border-slate-700">
                                                                <p className="text-[10px] font-bold text-slate-400 uppercase">Masa Berlaku</p>
                                                                <p className="text-sm font-bold text-slate-800 dark:text-white mt-0.5">
                                                                    {licenseInfo.expiryDate ? new Date(licenseInfo.expiryDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Selamanya / Berlangganan'}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div className="pt-2 space-y-2">
                                                            <p className="text-xs text-slate-500">Aktivasi diperlukan untuk membuka pembaruan sistem penuh.</p>
                                                            <button onClick={() => setIsActivationModalOpen(true)} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg inline-flex items-center gap-1.5">
                                                                <FiKey size={13} /> Aktivasi Sekarang
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            {licenseInfo.activated && (
                                                <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                                                    <span className="text-slate-500 flex items-center gap-1.5"><FiInfo className="text-blue-600" /> {licenseInfo.isSaaS ? 'Aplikasi dikelola di Cloud.' : 'Software orisinil terverifikasi.'}</span>
                                                    <div className="flex items-center gap-3">
                                                        {!licenseInfo.isSaaS && (
                                                            <button onClick={handleResetLicense} className="font-semibold text-rose-600 hover:underline">Reset Lisensi</button>
                                                        )}
                                                        <button onClick={() => setIsActivationModalOpen(true)} className="font-semibold text-blue-600 hover:underline flex items-center gap-1">
                                                            <FiRefreshCw size={12} /> Perbarui Kode
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Hardware Settings */}
                                {/* Hardware Settings */}
                                {activeTab === 'hardware' && (
                                    <HardwareSettings
                                        fingerprintIp={fingerprintIp} setFingerprintIp={setFingerprintIp}
                                        fingerprintPort={fingerprintPort} setFingerprintPort={setFingerprintPort}
                                        saveSettings={saveSettings}
                                    />
                                )}

                                {activeTab === 'whatsapp' && (
                                    <WhatsAppSettings
                                        waGatewayUrl={waGatewayUrl} setWaGatewayUrl={setWaGatewayUrl}
                                        waApiKey={waApiKey} setWaApiKey={setWaApiKey}
                                        waSessionName={waSessionName} setWaSessionName={setWaSessionName}
                                        waSenderNumber={waSenderNumber} setWaSenderNumber={setWaSenderNumber}
                                        waTemplateInv={waTemplateInv} setWaTemplateInv={setWaTemplateInv}
                                        waTemplateProcess={waTemplateProcess} setWaTemplateProcess={setWaTemplateProcess}
                                        waTemplateDone={waTemplateDone} setWaTemplateDone={setWaTemplateDone}
                                        waTemplateKasir={waTemplateKasir} setWaTemplateKasir={setWaTemplateKasir}
                                        saveSettings={saveSettings}
                                    />
                                )}

                                {activeTab === 'telegram' && (
                                    <TelegramSettings
                                        telegramBotToken={telegramBotToken} setTelegramBotToken={setTelegramBotToken}
                                        telegramChatId={telegramChatId} setTelegramChatId={setTelegramChatId}
                                        telegramEnabled={telegramEnabled} setTelegramEnabled={setTelegramEnabled}
                                        telegramStokKritis={telegramStokKritis} setTelegramStokKritis={setTelegramStokKritis}
                                        telegramLaporanKasir={telegramLaporanKasir} setTelegramLaporanKasir={setTelegramLaporanKasir}
                                        telegramSecurityAlert={telegramSecurityAlert} setTelegramSecurityAlert={setTelegramSecurityAlert}
                                        telegramErrorMonitoring={telegramErrorMonitoring} setTelegramErrorMonitoring={setTelegramErrorMonitoring}
                                        saveSettings={saveSettings}
                                    />
                                )}


                                {activeTab === 'cdn' && (
                                    <CDNSettings
                                        cdnAccountId={cdnAccountId} setCdnAccountId={setCdnAccountId}
                                        cdnBucketName={cdnBucketName} setCdnBucketName={setCdnBucketName}
                                        cdnAccessKey={cdnAccessKey} setCdnAccessKey={setCdnAccessKey}
                                        cdnSecretKey={cdnSecretKey} setCdnSecretKey={setCdnSecretKey}
                                        cdnCustomDomain={cdnCustomDomain} setCdnCustomDomain={setCdnCustomDomain}
                                        saveSettings={saveSettings}
                                    />
                                )}

                                {activeTab === 'system' && (
                                    <SystemSettings />
                                )}

                                {activeTab === 'member-card' && (
                                    <MemberCardSettings
                                        storeName={storeName}
                                        storeAddress={storeAddress}
                                        storePhone={storePhone}
                                        storeEmail={storeEmail}
                                        storeLogo={storeLogo}
                                    />
                                )}


                                {/* User Form Modal */}
                                <Modal isOpen={userFormOpen} onClose={() => setUserFormOpen(false)} title={editUser ? 'Edit Pengguna' : 'Tambah User Baru'} icon={editUser ? <FiEdit className="text-blue-600" /> : <FiPlus className="text-blue-600" />}>
                                    <div className="space-y-3">
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Nama Lengkap</label>
                                            <input className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:border-blue-500 dark:text-white" placeholder="Masukkan nama lengkap" value={userForm.name} onChange={e => setUserForm(f => ({ ...f, name: e.target.value }))} />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Username</label>
                                            <input className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:border-blue-500 dark:text-white" placeholder="username" value={userForm.username} onChange={e => setUserForm(f => ({ ...f, username: e.target.value }))} />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Password {editUser && '(opsional)'}</label>
                                            <input className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:border-blue-500 dark:text-white" type="password" placeholder={editUser ? 'Kosongkan jika tidak diubah' : '••••••••'} value={userForm.password} onChange={e => setUserForm(f => ({ ...f, password: e.target.value }))} />
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Role Akses</label>
                                                <select className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:border-blue-500 dark:text-white" value={userForm.role} onChange={e => setUserForm(f => ({ ...f, role: e.target.value }))}>
                                                    <option value="admin">Admin</option>
                                                    <option value="kasir">Kasir</option>
                                                    <option value="operator">Operator</option>
                                                    <option value="teknisi">Teknisi</option>
                                                    <option value="desainer">Desain</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Status Akun</label>
                                                <select className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:border-blue-500 dark:text-white" value={userForm.isActive} onChange={e => setUserForm(f => ({ ...f, isActive: e.target.value === 'true' }))}>
                                                    <option value="true">Aktif</option>
                                                    <option value="false">Nonaktif</option>
                                                </select>
                                            </div>
                                        </div>
                                        <button className="w-full h-9 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg flex items-center justify-center gap-1.5 mt-2" onClick={handleSaveUser}>
                                            <FiSave size={14} /> Simpan Konfigurasi User
                                        </button>
                                    </div>
                                </Modal>

                                <ActivationModal
                                    isOpen={isActivationModalOpen}
                                    onClose={() => setIsActivationModalOpen(false)}
                                    onActivated={(info) => setLicenseInfo({ activated: true, ...info })}
                                    hardwareId={licenseInfo.hardwareId}
                                />
                            </div>
                        )}
        </div>
    );
}
