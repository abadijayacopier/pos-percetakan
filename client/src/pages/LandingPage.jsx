import { useState, useEffect } from 'react';
import axios from 'axios';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
    AlertCircle,
    ArrowRight,
    ArrowUpRight,
    BarChart3,
    Bluetooth,
    Check,
    CheckCircle2,
    Cpu,
    Download,
    FileText,
    Globe,
    Layers,
    Lock,
    Mail,
    Menu,
    Moon,
    Package,
    Phone,
    Play,
    Printer,
    ShieldCheck,
    ShoppingCart,
    Smartphone,
    Sparkles,
    Sun,
    Users,
    WifiOff,
    Wrench,
    X,
} from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa6';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { resolveAssetUrl } from '../utils/assetUrl';
import { setStoredServerUrl } from '../utils/serverConfig';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import StatusBadge from '../components/ui/StatusBadge';
import FluidPill from '../components/ui/FluidPill';

const SAAS_API_BASE = 'https://pos-percetakan-saas.vercel.app';
const APK_RELEASE_URL = 'https://github.com/abadijayacopier/pos-percetakan/releases/latest';
const ADMIN_WA_NUMBER = '6285655620979';
const ADMIN_WA_DISPLAY = '+62 856-5562-0979';
const ADMIN_EMAIL = 'admin@abadijayacopier.com';

const NAV_ITEMS = [
    { label: 'Beranda', target: 'home' },
    { label: 'Fitur', target: 'features' },
    { label: 'Harga', target: 'pricing' },
    { label: 'Demo', target: 'demo' },
    { label: 'Download APK', target: 'download-apk' },
    { label: 'Daftar', target: 'register' },
    { label: 'Kontak', target: 'contact' },
];

const FEATURE_TABS = [
    {
        id: 'kasir',
        label: 'Kasir & Penjualan',
        icon: ShoppingCart,
        items: [
            {
                title: 'Kasir Cepat & Shortcut F1–F12',
                desc: 'Input barang dengan multiplier (contoh 3*SKU), diskon instan, tahan transaksi (Pending), dan rekap shift kasir.',
                icon: ShoppingCart,
            },
            {
                title: 'Kalkulator Banner & Fotocopy',
                desc: 'Hitung otomatis luas m² banner, harga bertingkat (tiered pricing) fotocopy, dan jilid langsung masuk keranjang.',
                icon: Layers,
            },
            {
                title: 'Multi-Metode Pembayaran & Piutang',
                desc: 'Dukung Tunai, QRIS, Transfer, Debit, hingga Cicilan/DP dengan pelunasan bertahap dan pengingat piutang.',
                icon: CheckCircle2,
            },
        ],
    },
    {
        id: 'produksi',
        label: 'Percetakan & Servis',
        icon: Printer,
        items: [
            {
                title: 'Manajemen SPK & Antrean Produksi',
                desc: 'Pantau status order dari Desain, Cetak, Finishing, Siap Ambil, hingga Serah Terima lengkap dengan log riwayat.',
                icon: FileText,
            },
            {
                title: 'Monitoring Mesin & Log Desainer',
                desc: 'Kelola daftar mesin cetak, penugasan desainer, timer pengerjaan desain, dan perhitungan biaya produksi.',
                icon: Cpu,
            },
            {
                title: 'Servis Mesin & Kartu Garansi',
                desc: 'Catat tiket servis mesin fotocopy/printer, diagnosa teknisi, biaya sparepart, invoice servis, dan stiker garansi.',
                icon: Wrench,
            },
        ],
    },
    {
        id: 'keuangan',
        label: 'Stok & Keuangan',
        icon: BarChart3,
        items: [
            {
                title: 'Inventaris ATK & Bahan Roll',
                desc: 'Kontrol stok barang retail, bahan roll (banner/stiker), stok minimum, stock opname, dan laporan barang rusak.',
                icon: Package,
            },
            {
                title: 'Arus Kas, Laba Rugi & Pajak',
                desc: 'Laporan penjualan harian/bulanan, HPP otomatis, arus kas masuk/keluar, dan ekspor laporan siap cetak.',
                icon: BarChart3,
            },
            {
                title: 'Karyawan & Payroll Gaji',
                desc: 'Kelola data karyawan, absensi, pinjaman/kasbon, hingga generate slip gaji otomatis dan kunci slip terbayar.',
                icon: Users,
            },
        ],
    },
    {
        id: 'android',
        label: 'Android & Cloud SaaS',
        icon: Smartphone,
        items: [
            {
                title: 'Cetak Bluetooth Thermal 58/80mm',
                desc: 'Aplikasi Android mendukung koneksi langsung ke printer thermal Bluetooth Classic (RPP02, Eppos, Panda, VSC).',
                icon: Bluetooth,
            },
            {
                title: 'Mode Offline & Auto-Sync',
                desc: 'Transaksi tetap berjalan saat internet tidak stabil melalui antrean IndexedDB dan otomatis tersinkron saat online.',
                icon: WifiOff,
            },
            {
                title: 'Isolasi Database Per Tenant',
                desc: 'Setiap toko mendapat schema database PostgreSQL terpisah yang aman, cepat, dan siap diakses dari banyak kasir.',
                icon: ShieldCheck,
            },
        ],
    },
];

const PRICING_PLANS = [
    {
        id: 'trial',
        name: 'Starter Trial',
        badge: 'Gratis 14 Hari',
        monthlyPrice: 0,
        yearlyPrice: 0,
        desc: 'Cocok untuk uji coba langsung seluruh fitur POS & APK Android tanpa kartu kredit.',
        highlight: false,
        features: [
            '1 Toko (Schema Database Terisolasi)',
            'Akses Web + APK Android Kasir',
            'Semua Modul POS, SPK, Stok & Servis',
            'Cetak Struk Bluetooth & PDF',
            'Data Awal Kategori & Produk Siap Pakai',
        ],
        cta: 'Mulai Trial Gratis',
    },
    {
        id: 'pro',
        name: 'Pro Percetakan',
        badge: 'Paling Populer',
        monthlyPrice: 149000,
        yearlyPrice: 119000,
        desc: 'Untuk usaha fotocopy, digital printing, dan servis mesin yang butuh operasional penuh.',
        highlight: true,
        features: [
            'Semua Fitur Starter Trial',
            'Pengguna Kasir, Desainer & Teknisi Unlimited',
            'Laporan Laba Rugi, Arus Kas & Payroll',
            'Backup Cloud Otomatis & Priority Support',
            'Update Fitur & APK Gratis Selamanya',
        ],
        cta: 'Pilih Paket Pro',
    },
    {
        id: 'enterprise',
        name: 'Multi-Cabang',
        badge: 'Skala Bisnis',
        monthlyPrice: 349000,
        yearlyPrice: 279000,
        desc: 'Untuk jaringan percetakan multi-cabang dengan pendampingan setup & custom branding.',
        highlight: false,
        features: [
            'Multi-Tenant / Banyak Cabang Terpusat',
            'Master Portal SuperAdmin',
            'Custom Nama Toko, Logo & Domain',
            'Migrasi Data Awal & Training Tim',
            'Dukungan Teknis Langsung via WhatsApp',
        ],
        cta: 'Hubungi Admin',
    },
];

const DEMO_TABS = [
    {
        id: 'pos',
        title: 'Kasir Cepat',
        subtitle: 'Input SKU, kalkulator m², & checkout instan',
        rows: [
            { label: 'Print A3+ Art Paper 260g', meta: '10 lbr × Rp 5.000', value: 'Rp 50.000' },
            { label: 'Banner Flexi 280g (2m × 1m)', meta: '2 m² × Rp 20.000', value: 'Rp 40.000' },
            { label: 'Jilid Spiral Kawat', meta: '2 pcs × Rp 15.000', value: 'Rp 30.000' },
        ],
        footerLabel: 'Total Tagihan (Lunas Tunai / QRIS)',
        footerValue: 'Rp 120.000',
    },
    {
        id: 'spk',
        title: 'Tracking SPK',
        subtitle: 'Pantau status produksi percetakan real-time',
        rows: [
            { label: 'SPK-202612-1042 • Brosur A5 1 Rim', meta: 'Pelanggan: Toko Maju', value: 'Printing' },
            { label: 'SPK-202612-1043 • Spanduk 3×1m', meta: 'Pelanggan: Klinik Sehat', value: 'Finishing' },
            { label: 'SPK-202612-1044 • Stiker Vinyl', meta: 'Pelanggan: Kopi Nusantara', value: 'Siap Ambil' },
        ],
        footerLabel: 'Antrean Aktif Hari Ini',
        footerValue: '3 SPK Berjalan',
    },
    {
        id: 'report',
        title: 'Laba Rugi',
        subtitle: 'Rekonsiliasi omzet, HPP, dan profit bersih',
        rows: [
            { label: 'Total Omzet Penjualan', meta: '48 Transaksi (Tunai, QRIS, DP)', value: 'Rp 4.850.000' },
            { label: 'HPP Bahan & Stok Terpakai', meta: 'Otomatis terhitung per item', value: '- Rp 1.920.000' },
            { label: 'Biaya Operasional Kas', meta: 'Listrik, tinta, & konsumsi', value: '- Rp 310.000' },
        ],
        footerLabel: 'Estimasi Laba Bersih Hari Ini',
        footerValue: 'Rp 2.620.000',
    },
];

function formatRupiahSimple(num) {
    if (!num) return 'Rp 0';
    return 'Rp ' + Number(num).toLocaleString('id-ID');
}

export default function LandingPage({ onNavigate, storeSettings }) {
    const auth = useAuth();
    const { activeTheme, toggleTheme } = useTheme();
    const prefersReduced = useReducedMotion();

    const [scrolled, setScrolled] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [activeFeatureTab, setActiveFeatureTab] = useState('kasir');
    const [billingCycle, setBillingCycle] = useState('monthly');
    const [activeDemoTab, setActiveDemoTab] = useState('pos');

    // Registration form state -> submits to https://pos-percetakan-saas.vercel.app/api/auth/register-shop
    const [regForm, setRegForm] = useState({
        shopName: '',
        shopCode: '',
        ownerName: '',
        email: '',
        phone: '',
        username: '',
        password: '',
        plan: 'trial',
    });
    const [regLoading, setRegLoading] = useState(false);
    const [regError, setRegError] = useState('');
    const [regSuccess, setRegSuccess] = useState(null);

    // Quick contact form -> opens WhatsApp Admin
    const [contactForm, setContactForm] = useState({ name: '', business: '', message: '' });

    const logoUrl = resolveAssetUrl(storeSettings?.logo);

    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 16);
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const scrollToSection = (id) => {
        const el = document.getElementById(id);
        if (el) {
            el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
        }
        setMobileMenuOpen(false);
    };

    const handlePortalNavigate = () => {
        if (auth?.user) {
            const role = String(auth.user.role || '').toLowerCase();
            if (auth.user.isPlatformAdmin || role === 'superadmin') {
                onNavigate?.('superadmin-dashboard');
            } else if (role === 'desainer') {
                onNavigate?.('dashboard-desainer');
            } else if (role === 'teknisi') {
                onNavigate?.('dashboard-teknisi');
            } else {
                onNavigate?.('dashboard');
            }
            return;
        }
        onNavigate?.('login');
    };

    const handleSelectPlan = (planId) => {
        if (planId === 'enterprise') {
            scrollToSection('contact');
            return;
        }
        setRegForm((prev) => ({ ...prev, plan: planId }));
        scrollToSection('register');
    };

    const handleRegisterSubmit = async (e) => {
        e.preventDefault();
        setRegError('');

        if (!regForm.shopName.trim() || !regForm.ownerName.trim() || !regForm.email.trim() || !regForm.username.trim() || !regForm.password) {
            setRegError('Mohon lengkapi Nama Toko, Nama Pemilik, Email, Username, dan Kata Sandi.');
            return;
        }
        if (regForm.password.length < 6) {
            setRegError('Kata sandi minimal 6 karakter.');
            return;
        }

        setRegLoading(true);
        try {
            const payload = {
                shopName: regForm.shopName.trim(),
                shopCode: regForm.shopCode.trim() || undefined,
                ownerName: regForm.ownerName.trim(),
                email: regForm.email.trim(),
                phone: regForm.phone.trim() || undefined,
                username: regForm.username.trim(),
                password: regForm.password,
            };

            const res = await axios.post(`${SAAS_API_BASE}/api/auth/register-shop`, payload, {
                timeout: 20000,
                headers: { 'Content-Type': 'application/json' },
            });

            const data = res.data || {};
            setRegSuccess({
                shopCode: data.shop?.shopCode || data.shopId || payload.shopCode || '-',
                shopName: data.shop?.name || payload.shopName,
                schemaName: data.shop?.schemaName || '-',
                expiryDate: data.shop?.expiryDate || null,
                token: data.token,
                user: data.user,
            });
        } catch (err) {
            const msg =
                err?.response?.data?.message ||
                err?.response?.data?.error ||
                'Gagal menghubungi server pendaftaran. Pastikan koneksi internet aktif dan coba lagi.';
            setRegError(msg);
        } finally {
            setRegLoading(false);
        }
    };

    const handleEnterRegisteredWorkspace = () => {
        if (!regSuccess) return;
        setStoredServerUrl(SAAS_API_BASE);
        if (regSuccess.shopCode && regSuccess.shopCode !== '-') {
            localStorage.setItem('last_shop_id', regSuccess.shopCode);
        }
        if (regSuccess.token && regSuccess.user) {
            const session = {
                ...regSuccess.user,
                shopId: regSuccess.shopCode,
                shopName: regSuccess.shopName,
                token: regSuccess.token,
                sessionStartTime: Date.now(),
            };
            localStorage.setItem('pos_session', JSON.stringify(session));
            window.location.hash = '#/dashboard';
            window.location.reload();
            return;
        }
        onNavigate?.('login');
    };

    const handleSendWhatsAppAdmin = (e) => {
        e.preventDefault();
        const text = [
            'Halo Admin POS Abadi Jaya,',
            contactForm.name ? `Nama: ${contactForm.name}` : '',
            contactForm.business ? `Usaha: ${contactForm.business}` : '',
            contactForm.message ? `Pesan: ${contactForm.message}` : 'Saya ingin konsultasi mengenai aplikasi POS Percetakan SaaS.',
        ]
            .filter(Boolean)
            .join('\n');
        window.open(`https://wa.me/${ADMIN_WA_NUMBER}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    };

    const currentFeatureGroup = FEATURE_TABS.find((t) => t.id === activeFeatureTab) || FEATURE_TABS[0];
    const currentDemo = DEMO_TABS.find((d) => d.id === activeDemoTab) || DEMO_TABS[0];

    const inputClass =
        'w-full h-11 bg-[var(--coui-surface-muted)] border border-[var(--coui-border-rim)] rounded-[var(--coui-radius-sm)] px-3.5 text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500 outline-none transition-colors';

    return (
        <div className="min-h-[100dvh] bg-[var(--coui-bg-canvas)] text-slate-900 dark:text-slate-100 font-sans selection:bg-blue-500/20">
            {/* Ambient Sapphire Glow */}
            <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
                <div className="absolute -top-40 right-0 size-[460px] rounded-full bg-sky-500/10 blur-3xl" />
                <div className="absolute top-1/3 -left-32 size-[420px] rounded-full bg-blue-600/10 blur-3xl" />
            </div>

            {/* ═══════════ STICKY NAVBAR ═══════════ */}
            <header
                style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
                className={`sticky top-0 z-50 transition-all duration-200 ${
                    scrolled
                        ? 'bg-[var(--coui-surface-glass-strong)] backdrop-blur-2xl border-b border-[var(--coui-border-rim)] shadow-[var(--coui-shadow-glass)]'
                        : 'bg-transparent border-b border-transparent'
                }`}
            >
                <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
                    <button
                        type="button"
                        onClick={() => scrollToSection('home')}
                        className="flex items-center gap-2.5 text-left cursor-pointer shrink-0"
                    >
                        <div className="size-9 rounded-[var(--coui-radius-sm)] bg-gradient-to-br from-[#137fec] to-[#0b4a8b] flex items-center justify-center text-white shadow-[var(--coui-shadow-glow)] border border-white/20 overflow-hidden">
                            {logoUrl ? (
                                <img src={logoUrl} alt="Logo POS" className="w-full h-full object-cover" />
                            ) : (
                                <Printer size={18} />
                            )}
                        </div>
                        <div className="flex flex-col">
                            <span className="font-display text-sm sm:text-base font-extrabold tracking-tight uppercase text-slate-900 dark:text-white leading-none">
                                POS <span className="text-[#0b63c7] dark:text-sky-400">Abadi Jaya</span>
                            </span>
                            <span className="text-[10px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400 mt-0.5">
                                Cloud SaaS &amp; Android POS
                            </span>
                        </div>
                    </button>

                    <nav aria-label="Navigasi Utama" className="hidden lg:flex items-center gap-1">
                        {NAV_ITEMS.map((item) => (
                            <button
                                key={item.target}
                                type="button"
                                onClick={() => scrollToSection(item.target)}
                                className="px-3 py-2 rounded-[var(--coui-radius-sm)] text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-[#0b63c7] dark:hover:text-sky-300 hover:bg-blue-500/8 transition-colors cursor-pointer"
                            >
                                {item.label}
                            </button>
                        ))}
                    </nav>

                    <div className="flex items-center gap-2">
                        <FluidPill
                            size="sm"
                            tone={activeTheme === 'dark' ? 'blue' : 'amber'}
                            icon={activeTheme === 'dark' ? <Moon size={13} /> : <Sun size={13} />}
                            label={activeTheme === 'dark' ? 'Gelap' : 'Terang'}
                            onClick={toggleTheme}
                            ariaLabel="Ganti Tema"
                        />
                        <Button
                            variant="primary"
                            size="sm"
                            onClick={handlePortalNavigate}
                            icon={<Lock size={13} />}
                            className="hidden sm:inline-flex"
                        >
                            {auth?.user ? 'Dashboard' : 'Masuk Portal'}
                        </Button>
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen((p) => !p)}
                            aria-label="Toggle Menu"
                            className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[var(--coui-radius-sm)] bg-[var(--coui-surface-glass)] border border-[var(--coui-border-rim)] text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
                        </button>
                    </div>
                </div>

                {mobileMenuOpen && (
                    <div className="lg:hidden px-4 pb-4 pt-2 bg-[var(--coui-surface-glass-strong)] backdrop-blur-2xl border-b border-[var(--coui-border-rim)] space-y-1">
                        {NAV_ITEMS.map((item) => (
                            <button
                                key={item.target}
                                type="button"
                                onClick={() => scrollToSection(item.target)}
                                className="w-full text-left px-3 py-2.5 rounded-[var(--coui-radius-sm)] text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-500/10 cursor-pointer"
                            >
                                {item.label}
                            </button>
                        ))}
                        <div className="pt-2">
                            <Button variant="primary" size="md" onClick={handlePortalNavigate} className="w-full" icon={<Lock size={14} />}>
                                {auth?.user ? 'Buka Dashboard' : 'Masuk Portal Kasir'}
                            </Button>
                        </div>
                    </div>
                )}
            </header>

            <main className="relative z-10">
                {/* ═══════════ 1. BERANDA / HERO ═══════════ */}
                <section id="home" className="pt-10 sm:pt-16 pb-16 sm:pb-24">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                        <Motion.div
                            initial={prefersReduced ? false : { opacity: 0, y: 16 }}
                            animate={prefersReduced ? undefined : { opacity: 1, y: 0 }}
                            transition={{ duration: 0.35 }}
                            className="lg:col-span-7 space-y-6"
                        >
                            <StatusBadge tone="blue" size="sm" dot>
                                Platform SaaS Multi-Tenant • Web &amp; Android APK
                            </StatusBadge>

                            <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.12]">
                                Kelola Kasir, Percetakan, SPK &amp; Servis Mesin dalam{' '}
                                <span className="text-[#0b63c7] dark:text-sky-400">Satu Aplikasi Terpadu</span>
                            </h1>

                            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                                Dirancang khusus untuk usaha fotocopy, digital printing, offset, ATK, dan teknisi mesin.
                                Setiap toko memiliki database cloud terisolasi, mendukung transaksi offline, dan siap cetak
                                langsung ke printer thermal Bluetooth dari HP Android.
                            </p>

                            <div className="flex flex-wrap items-center gap-3 pt-1">
                                <Button
                                    variant="primary"
                                    size="lg"
                                    icon={<Sparkles size={16} />}
                                    onClick={() => scrollToSection('register')}
                                >
                                    Daftar Toko Gratis (14 Hari)
                                </Button>
                                <Button
                                    variant="secondary"
                                    size="lg"
                                    icon={<Download size={16} />}
                                    onClick={() => scrollToSection('download-apk')}
                                >
                                    Download APK Android
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="lg"
                                    icon={<Play size={15} />}
                                    onClick={() => scrollToSection('demo')}
                                >
                                    Lihat Demo
                                </Button>
                            </div>

                            <div className="grid grid-cols-3 gap-4 pt-4 max-w-lg border-t border-[var(--coui-border-subtle)]">
                                <div>
                                    <p className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">25+</p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Modul Operasional</p>
                                </div>
                                <div>
                                    <p className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">14 Hari</p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Gratis Trial Penuh</p>
                                </div>
                                <div>
                                    <p className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">100%</p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Isolasi Data Tenant</p>
                                </div>
                            </div>
                        </Motion.div>

                        {/* Live SaaS System Snapshot Card */}
                        <div className="lg:col-span-5">
                            <Card variant="glass" noPadding className="rounded-[var(--coui-radius-lg)] shadow-[var(--coui-shadow-float)] overflow-hidden">
                                <div className="px-5 py-3.5 border-b border-[var(--coui-border-subtle)] flex items-center justify-between bg-[var(--coui-surface-muted)]">
                                    <div className="flex items-center gap-2">
                                        <span className="size-2.5 rounded-full bg-emerald-500" />
                                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                                            Cloud SaaS Endpoint Aktif
                                        </span>
                                    </div>
                                    <span className="text-[11px] font-mono text-[#0b63c7] dark:text-sky-300 font-semibold">
                                        v1.2.0
                                    </span>
                                </div>
                                <div className="p-5 sm:p-6 space-y-4">
                                    <div className="p-3.5 rounded-[var(--coui-radius-sm)] bg-[var(--coui-surface-elevated)] border border-[var(--coui-border-rim)] flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                                URL Server SaaS
                                            </p>
                                            <p className="text-xs sm:text-sm font-mono font-bold text-slate-900 dark:text-white truncate mt-0.5">
                                                {SAAS_API_BASE}
                                            </p>
                                        </div>
                                        <Globe size={18} className="text-[#0b63c7] dark:text-sky-400 shrink-0" />
                                    </div>

                                    <div className="space-y-2.5">
                                        {[
                                            { label: 'Schema PostgreSQL Terpisah per Toko', status: 'Aktif' },
                                            { label: 'Cetak Thermal Bluetooth 58mm / 80mm', status: 'Native APK' },
                                            { label: 'Sinkronisasi Kasir Web ↔ Android', status: 'Real-time' },
                                        ].map((item) => (
                                            <div
                                                key={item.label}
                                                className="flex items-center justify-between gap-3 p-2.5 rounded-[var(--coui-radius-sm)] bg-[var(--coui-surface-muted)]"
                                            >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <CheckCircle2 size={15} className="text-emerald-500 shrink-0" />
                                                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                                                        {item.label}
                                                    </span>
                                                </div>
                                                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-500/12 text-[#0b63c7] dark:text-sky-300 shrink-0">
                                                    {item.status}
                                                </span>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                                        <Button
                                            variant="primary"
                                            size="md"
                                            onClick={() => scrollToSection('register')}
                                            className="flex-1"
                                            icon={<ArrowRight size={14} />}
                                        >
                                            Buat Akun Toko
                                        </Button>
                                        <Button
                                            variant="secondary"
                                            size="md"
                                            onClick={handlePortalNavigate}
                                            className="flex-1"
                                        >
                                            Masuk Kasir
                                        </Button>
                                    </div>
                                </div>
                            </Card>
                        </div>
                    </div>
                </section>

                {/* ═══════════ 2. FITUR APLIKASI ═══════════ */}
                <section id="features" className="py-16 sm:py-24 border-t border-[var(--coui-border-subtle)]">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
                        <div className="max-w-2xl space-y-3">
                            <StatusBadge tone="blue" size="xs">Fitur Lengkap</StatusBadge>
                            <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                                Dirancang untuk Alur Kerja Nyata Percetakan &amp; Fotocopy
                            </h2>
                            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
                                Bukan sekadar kasir biasa — seluruh modul mulai dari hitung bahan, antrean SPK, servis mesin, hingga laporan keuangan terhubung otomatis.
                            </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {FEATURE_TABS.map((tab) => {
                                const Icon = tab.icon;
                                const isActive = tab.id === activeFeatureTab;
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setActiveFeatureTab(tab.id)}
                                        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                                            isActive
                                                ? 'bg-[#137fec] text-white border-[#137fec] shadow-[var(--coui-shadow-glow)]'
                                                : 'bg-[var(--coui-surface-glass)] text-slate-700 dark:text-slate-200 border-[var(--coui-border-rim)] hover:border-blue-400/50'
                                        }`}
                                    >
                                        <Icon size={15} />
                                        {tab.label}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {currentFeatureGroup.items.map((feat) => {
                                const Icon = feat.icon;
                                return (
                                    <Card key={feat.title} variant="glass" className="p-6 flex flex-col gap-4">
                                        <div className="size-11 rounded-[var(--coui-radius-sm)] bg-gradient-to-br from-[#137fec] to-[#0b4a8b] text-white flex items-center justify-center shadow-[var(--coui-shadow-glow)]">
                                            <Icon size={20} />
                                        </div>
                                        <div>
                                            <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                                                {feat.title}
                                            </h3>
                                            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                                                {feat.desc}
                                            </p>
                                        </div>
                                    </Card>
                                );
                            })}
                        </div>
                    </div>
                </section>

                {/* ═══════════ 3. HARGA / PAKET LANGGANAN ═══════════ */}
                <section id="pricing" className="py-16 sm:py-24 border-t border-[var(--coui-border-subtle)]">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
                        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                            <div className="space-y-3 max-w-xl">
                                <StatusBadge tone="emerald" size="xs">Harga Transparan</StatusBadge>
                                <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                                    Pilih Paket Sesuai Skala Usaha Anda
                                </h2>
                                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
                                    Mulai gratis selama 14 hari tanpa biaya setup. Upgrade kapan saja sesuai pertumbuhan cabang.
                                </p>
                            </div>

                            <div className="inline-flex items-center p-1 rounded-full bg-[var(--coui-surface-glass)] border border-[var(--coui-border-rim)] self-start">
                                <button
                                    type="button"
                                    onClick={() => setBillingCycle('monthly')}
                                    className={`px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                                        billingCycle === 'monthly'
                                            ? 'bg-[#137fec] text-white'
                                            : 'text-slate-600 dark:text-slate-300'
                                    }`}
                                >
                                    Bulanan
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setBillingCycle('yearly')}
                                    className={`px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                                        billingCycle === 'yearly'
                                            ? 'bg-[#137fec] text-white'
                                            : 'text-slate-600 dark:text-slate-300'
                                    }`}
                                >
                                    Tahunan (Hemat 20%)
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {PRICING_PLANS.map((plan) => {
                                const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
                                return (
                                    <Card
                                        key={plan.id}
                                        variant="glass"
                                        className={`p-6 sm:p-7 flex flex-col justify-between gap-6 ${
                                            plan.highlight
                                                ? 'border-2 border-[#137fec] shadow-[var(--coui-shadow-float)]'
                                                : ''
                                        }`}
                                    >
                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between gap-2">
                                                <h3 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                                                    {plan.name}
                                                </h3>
                                                <StatusBadge tone={plan.highlight ? 'blue' : 'slate'} size="xs">
                                                    {plan.badge}
                                                </StatusBadge>
                                            </div>

                                            <div className="flex items-baseline gap-1.5">
                                                <span className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
                                                    {price === 0 ? 'Rp 0' : formatRupiahSimple(price)}
                                                </span>
                                                {price > 0 && (
                                                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                                        / bulan
                                                    </span>
                                                )}
                                            </div>

                                            <p className="text-sm text-slate-600 dark:text-slate-300">
                                                {plan.desc}
                                            </p>

                                            <ul className="space-y-2.5 pt-2 border-t border-[var(--coui-border-subtle)]">
                                                {plan.features.map((f) => (
                                                    <li key={f} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200">
                                                        <Check size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                                                        <span>{f}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>

                                        <Button
                                            variant={plan.highlight ? 'primary' : 'secondary'}
                                            size="lg"
                                            onClick={() => handleSelectPlan(plan.id)}
                                            className="w-full"
                                        >
                                            {plan.cta}
                                        </Button>
                                    </Card>
                                );
                            })}
                        </div>
                    </div>
                </section>

                {/* ═══════════ 4. DEMO INTERAKTIF ═══════════ */}
                <section id="demo" className="py-16 sm:py-24 border-t border-[var(--coui-border-subtle)]">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                        <div className="lg:col-span-5 space-y-5">
                            <StatusBadge tone="blue" size="xs">Demo Aplikasi</StatusBadge>
                            <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                                Lihat Cara Kerja Kasir, SPK &amp; Laporan Secara Langsung
                            </h2>
                            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                                Coba simulasi modul di samping atau buka portal kasir langsung dengan akun toko trial Anda.
                            </p>

                            <div className="space-y-2">
                                {DEMO_TABS.map((tab) => (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setActiveDemoTab(tab.id)}
                                        className={`w-full text-left p-3.5 rounded-[var(--coui-radius-sm)] border transition-all cursor-pointer ${
                                            activeDemoTab === tab.id
                                                ? 'bg-blue-500/10 border-[#137fec] text-slate-900 dark:text-white'
                                                : 'bg-[var(--coui-surface-glass)] border-[var(--coui-border-rim)] text-slate-600 dark:text-slate-300'
                                        }`}
                                    >
                                        <p className="text-sm font-bold">{tab.title}</p>
                                        <p className="text-xs opacity-80 mt-0.5">{tab.subtitle}</p>
                                    </button>
                                ))}
                            </div>

                            <div className="flex flex-wrap gap-3 pt-2">
                                <Button variant="primary" size="md" icon={<ArrowUpRight size={15} />} onClick={handlePortalNavigate}>
                                    Buka Portal Kasir Web
                                </Button>
                                <Button variant="secondary" size="md" onClick={() => scrollToSection('register')}>
                                    Buat Akun Demo Sendiri
                                </Button>
                            </div>
                        </div>

                        <div className="lg:col-span-7">
                            <Card variant="glass" noPadding className="rounded-[var(--coui-radius-lg)] shadow-[var(--coui-shadow-float)] overflow-hidden">
                                <div className="px-5 py-3.5 border-b border-[var(--coui-border-subtle)] bg-[var(--coui-surface-muted)] flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                                            Preview Modul: {currentDemo.title}
                                        </p>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                            {currentDemo.subtitle}
                                        </p>
                                    </div>
                                    <StatusBadge tone="emerald" size="xs" dot>Live UI</StatusBadge>
                                </div>
                                <div className="p-5 sm:p-6 space-y-3">
                                    {currentDemo.rows.map((r) => (
                                        <div
                                            key={r.label}
                                            className="p-3.5 rounded-[var(--coui-radius-sm)] bg-[var(--coui-surface-elevated)] border border-[var(--coui-border-rim)] flex items-center justify-between gap-4"
                                        >
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{r.label}</p>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{r.meta}</p>
                                            </div>
                                            <span className="text-sm font-extrabold font-mono text-[#0b63c7] dark:text-sky-300 shrink-0">
                                                {r.value}
                                            </span>
                                        </div>
                                    ))}
                                    <div className="mt-4 p-4 rounded-[var(--coui-radius-sm)] bg-gradient-to-r from-[#137fec]/15 to-sky-500/10 border border-blue-500/25 flex items-center justify-between gap-3">
                                        <span className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200">
                                            {currentDemo.footerLabel}
                                        </span>
                                        <span className="font-display text-lg sm:text-xl font-extrabold text-[#0b63c7] dark:text-sky-300">
                                            {currentDemo.footerValue}
                                        </span>
                                    </div>
                                </div>
                            </Card>
                        </div>
                    </div>
                </section>

                {/* ═══════════ 5. DOWNLOAD APK ANDROID ═══════════ */}
                <section id="download-apk" className="py-16 sm:py-24 border-t border-[var(--coui-border-subtle)]">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6">
                        <Card variant="glass" noPadding className="rounded-[var(--coui-radius-lg)] overflow-hidden shadow-[var(--coui-shadow-float)]">
                            <div className="p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                                <div className="lg:col-span-8 space-y-5">
                                    <StatusBadge tone="emerald" size="xs" dot>
                                        Aplikasi Android Resmi • v1.2.0
                                    </StatusBadge>
                                    <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                                        Download APK POS Abadi Jaya untuk HP &amp; Tablet Kasir
                                    </h2>
                                    <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                                        Pasang di HP atau tablet Android kasir (Android 8.0+). Sudah dilengkapi cetak struk langsung ke printer thermal Bluetooth 58mm/80mm, simpan/bagikan PDF ke WhatsApp, dan login multi-tenant ke{' '}
                                        <span className="font-mono font-semibold text-[#0b63c7] dark:text-sky-300">
                                            {SAAS_API_BASE}
                                        </span>.
                                    </p>

                                    <div className="flex flex-wrap items-center gap-3">
                                        <Button
                                            variant="primary"
                                            size="lg"
                                            icon={<Download size={16} />}
                                            onClick={() => window.open(APK_RELEASE_URL, '_blank', 'noopener,noreferrer')}
                                        >
                                            Download APK v1.2.0 (GitHub Release)
                                        </Button>
                                        <Button
                                            variant="secondary"
                                            size="lg"
                                            icon={<FaWhatsapp size={16} />}
                                            onClick={() =>
                                                window.open(
                                                    `https://wa.me/${ADMIN_WA_NUMBER}?text=${encodeURIComponent('Halo Admin, saya butuh link langsung file APK POS Abadi Jaya v1.2.0.')}`,
                                                    '_blank',
                                                    'noopener,noreferrer'
                                                )
                                            }
                                        >
                                            Minta Link APK via WhatsApp
                                        </Button>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs text-slate-600 dark:text-slate-300">
                                        <div className="p-3 rounded-[var(--coui-radius-sm)] bg-[var(--coui-surface-muted)]">
                                            <span className="font-bold text-slate-900 dark:text-white block">Package ID</span>
                                            <span className="font-mono">com.abadijaya.pos</span>
                                        </div>
                                        <div className="p-3 rounded-[var(--coui-radius-sm)] bg-[var(--coui-surface-muted)]">
                                            <span className="font-bold text-slate-900 dark:text-white block">Ukuran Release APK</span>
                                            <span>5,05 MB (Signed R8)</span>
                                        </div>
                                        <div className="p-3 rounded-[var(--coui-radius-sm)] bg-[var(--coui-surface-muted)]">
                                            <span className="font-bold text-slate-900 dark:text-white block">Minimal OS</span>
                                            <span>Android 8.0 (API 26+)</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="lg:col-span-4 flex flex-col items-center justify-center p-6 rounded-[var(--coui-radius-md)] bg-[var(--coui-surface-elevated)] border border-[var(--coui-border-rim)] text-center space-y-3">
                                    <div className="p-3 bg-white rounded-xl shadow-sm">
                                        <QRCodeSVG value={APK_RELEASE_URL} size={156} level="M" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                                            Scan QR dari HP Android
                                        </p>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                            Arahkan kamera HP untuk membuka halaman download APK
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </Card>
                    </div>
                </section>

                {/* ═══════════ 6. FORMULIR PENDAFTARAN TOKO SAAS ═══════════ */}
                <section id="register" className="py-16 sm:py-24 border-t border-[var(--coui-border-subtle)]">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                        <div className="lg:col-span-5 space-y-4">
                            <StatusBadge tone="blue" size="xs">Pendaftaran Tenant SaaS</StatusBadge>
                            <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                                Daftarkan Toko Anda Sekarang
                            </h2>
                            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                                Pendaftaran terhubung langsung ke server{' '}
                                <span className="font-mono font-semibold text-[#0b63c7] dark:text-sky-300">
                                    {SAAS_API_BASE}
                                </span>
                                . Dalam hitungan detik, database toko Anda dibuat otomatis lengkap dengan kategori &amp; produk contoh.
                            </p>

                            <div className="p-4 rounded-[var(--coui-radius-md)] bg-[var(--coui-surface-glass)] border border-[var(--coui-border-rim)] space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                                <p className="font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                                    Yang Anda Dapatkan Otomatis:
                                </p>
                                <div className="flex items-center gap-2">
                                    <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                                    <span>Kode Toko (Shop ID) unik untuk login Web &amp; APK</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                                    <span>Masa aktif Trial Gratis 14 Hari seluruh fitur</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                                    <span>Akun Pemilik (Owner) dengan akses penuh</span>
                                </div>
                            </div>
                        </div>

                        <div className="lg:col-span-7">
                            <Card variant="glass" className="p-6 sm:p-8 shadow-[var(--coui-shadow-float)]">
                                {regSuccess ? (
                                    <div className="space-y-5 text-center py-4">
                                        <div className="size-14 mx-auto rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
                                            <CheckCircle2 size={30} />
                                        </div>
                                        <div>
                                            <h3 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                                                Toko Berhasil Didaftarkan!
                                            </h3>
                                            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                                                Simpan Kode Toko di bawah ini untuk login dari Web maupun APK Android.
                                            </p>
                                        </div>

                                        <div className="p-4 rounded-[var(--coui-radius-md)] bg-[var(--coui-surface-muted)] border border-[var(--coui-border-rim)] grid grid-cols-1 sm:grid-cols-2 gap-3 text-left text-xs">
                                            <div>
                                                <span className="text-slate-500 dark:text-slate-400 block">Nama Toko</span>
                                                <span className="font-bold text-sm text-slate-900 dark:text-white">{regSuccess.shopName}</span>
                                            </div>
                                            <div>
                                                <span className="text-slate-500 dark:text-slate-400 block">Kode Toko (Shop ID)</span>
                                                <span className="font-mono font-extrabold text-sm text-[#0b63c7] dark:text-sky-300">
                                                    {regSuccess.shopCode}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex flex-col sm:flex-row gap-3 pt-2">
                                            <Button
                                                variant="primary"
                                                size="lg"
                                                icon={<ArrowRight size={16} />}
                                                onClick={handleEnterRegisteredWorkspace}
                                                className="flex-1"
                                            >
                                                Langsung Masuk Dashboard POS
                                            </Button>
                                            <Button
                                                variant="secondary"
                                                size="lg"
                                                onClick={() => setRegSuccess(null)}
                                            >
                                                Daftar Toko Lain
                                            </Button>
                                        </div>
                                    </div>
                                ) : (
                                    <form onSubmit={handleRegisterSubmit} className="space-y-4">
                                        {regError && (
                                            <div
                                                role="alert"
                                                className="p-3.5 rounded-[var(--coui-radius-sm)] bg-rose-500/10 border border-rose-500/30 flex items-center gap-2.5 text-rose-600 dark:text-rose-300 text-xs font-semibold"
                                            >
                                                <AlertCircle size={16} className="shrink-0" />
                                                <span>{regError}</span>
                                            </div>
                                        )}

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label htmlFor="reg-shop-name" className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                                                    Nama Toko *
                                                </label>
                                                <input
                                                    id="reg-shop-name"
                                                    type="text"
                                                    required
                                                    value={regForm.shopName}
                                                    onChange={(e) => setRegForm((p) => ({ ...p, shopName: e.target.value }))}
                                                    placeholder="Contoh: Abadi Print Surabaya"
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div>
                                                <label htmlFor="reg-shop-code" className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                                                    Kode Toko / Shop ID (Opsional)
                                                </label>
                                                <input
                                                    id="reg-shop-code"
                                                    type="text"
                                                    value={regForm.shopCode}
                                                    onChange={(e) => setRegForm((p) => ({ ...p, shopCode: e.target.value }))}
                                                    placeholder="Otomatis jika dikosongkan"
                                                    className={inputClass}
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label htmlFor="reg-owner-name" className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                                                    Nama Pemilik *
                                                </label>
                                                <input
                                                    id="reg-owner-name"
                                                    type="text"
                                                    required
                                                    value={regForm.ownerName}
                                                    onChange={(e) => setRegForm((p) => ({ ...p, ownerName: e.target.value }))}
                                                    placeholder="Nama lengkap pemilik"
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div>
                                                <label htmlFor="reg-phone" className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                                                    Nomor WhatsApp
                                                </label>
                                                <input
                                                    id="reg-phone"
                                                    type="tel"
                                                    value={regForm.phone}
                                                    onChange={(e) => setRegForm((p) => ({ ...p, phone: e.target.value }))}
                                                    placeholder="0812xxxxxxxx"
                                                    className={inputClass}
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label htmlFor="reg-email" className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                                                    Email Pemilik *
                                                </label>
                                                <input
                                                    id="reg-email"
                                                    type="email"
                                                    required
                                                    value={regForm.email}
                                                    onChange={(e) => setRegForm((p) => ({ ...p, email: e.target.value }))}
                                                    placeholder="owner@tokoanda.com"
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div>
                                                <label htmlFor="reg-plan" className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                                                    Pilihan Paket
                                                </label>
                                                <select
                                                    id="reg-plan"
                                                    value={regForm.plan}
                                                    onChange={(e) => setRegForm((p) => ({ ...p, plan: e.target.value }))}
                                                    className={inputClass}
                                                >
                                                    <option value="trial">Starter Trial (Gratis 14 Hari)</option>
                                                    <option value="pro">Pro Percetakan (Rp 149.000/bln)</option>
                                                    <option value="enterprise">Multi-Cabang (Rp 349.000/bln)</option>
                                                </select>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label htmlFor="reg-username" className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                                                    Username Login *
                                                </label>
                                                <input
                                                    id="reg-username"
                                                    type="text"
                                                    required
                                                    value={regForm.username}
                                                    onChange={(e) => setRegForm((p) => ({ ...p, username: e.target.value }))}
                                                    placeholder="admin"
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div>
                                                <label htmlFor="reg-password" className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                                                    Kata Sandi (min. 6 karakter) *
                                                </label>
                                                <input
                                                    id="reg-password"
                                                    type="password"
                                                    required
                                                    minLength={6}
                                                    value={regForm.password}
                                                    onChange={(e) => setRegForm((p) => ({ ...p, password: e.target.value }))}
                                                    placeholder="••••••"
                                                    className={inputClass}
                                                />
                                            </div>
                                        </div>

                                        <Button
                                            type="submit"
                                            variant="primary"
                                            size="lg"
                                            loading={regLoading}
                                            icon={<Sparkles size={16} />}
                                            className="w-full mt-2"
                                        >
                                            {regLoading ? 'Membuat Database Toko...' : 'Daftarkan Toko & Mulai Trial'}
                                        </Button>
                                    </form>
                                )}
                            </Card>
                        </div>
                    </div>
                </section>

                {/* ═══════════ 7. KONTAK ADMIN ═══════════ */}
                <section id="contact" className="py-16 sm:py-24 border-t border-[var(--coui-border-subtle)]">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                        <div className="lg:col-span-5 space-y-5">
                            <StatusBadge tone="amber" size="xs">Kontak Admin</StatusBadge>
                            <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                                Butuh Bantuan Setup, Aktivasi, atau Custom Fitur?
                            </h2>
                            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
                                Tim admin dan developer siap membantu setup database toko, koneksi printer thermal Bluetooth, hingga aktivasi paket langganan.
                            </p>

                            <div className="space-y-3">
                                <a
                                    href={`https://wa.me/${ADMIN_WA_NUMBER}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-4 rounded-[var(--coui-radius-md)] bg-[var(--coui-surface-glass)] border border-[var(--coui-border-rim)] flex items-center gap-3.5 hover:border-emerald-500/50 transition-colors"
                                >
                                    <div className="size-10 rounded-[var(--coui-radius-sm)] bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                                        <FaWhatsapp size={20} />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                            WhatsApp Admin (Fast Response)
                                        </p>
                                        <p className="text-sm font-extrabold text-slate-900 dark:text-white">{ADMIN_WA_DISPLAY}</p>
                                    </div>
                                </a>

                                <a
                                    href={`mailto:${ADMIN_EMAIL}`}
                                    className="p-4 rounded-[var(--coui-radius-md)] bg-[var(--coui-surface-glass)] border border-[var(--coui-border-rim)] flex items-center gap-3.5 hover:border-blue-500/50 transition-colors"
                                >
                                    <div className="size-10 rounded-[var(--coui-radius-sm)] bg-blue-500/15 text-[#0b63c7] dark:text-sky-400 flex items-center justify-center shrink-0">
                                        <Mail size={18} />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                            Email Support
                                        </p>
                                        <p className="text-sm font-extrabold text-slate-900 dark:text-white">{ADMIN_EMAIL}</p>
                                    </div>
                                </a>

                                <div className="p-4 rounded-[var(--coui-radius-md)] bg-[var(--coui-surface-glass)] border border-[var(--coui-border-rim)] flex items-center gap-3.5">
                                    <div className="size-10 rounded-[var(--coui-radius-sm)] bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                                        <Phone size={18} />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                            Jam Layanan Support
                                        </p>
                                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                                            Senin – Sabtu, 08.00 – 21.00 WIB
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="lg:col-span-7">
                            <Card variant="glass" className="p-6 sm:p-8">
                                <h3 className="font-display text-xl font-extrabold text-slate-900 dark:text-white mb-4">
                                    Kirim Pesan Langsung ke WhatsApp Admin
                                </h3>
                                <form onSubmit={handleSendWhatsAppAdmin} className="space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label htmlFor="c-name" className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                                                Nama Anda
                                            </label>
                                            <input
                                                id="c-name"
                                                type="text"
                                                value={contactForm.name}
                                                onChange={(e) => setContactForm((p) => ({ ...p, name: e.target.value }))}
                                                placeholder="Nama lengkap"
                                                className={inputClass}
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor="c-biz" className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                                                Nama Usaha / Toko
                                            </label>
                                            <input
                                                id="c-biz"
                                                type="text"
                                                value={contactForm.business}
                                                onChange={(e) => setContactForm((p) => ({ ...p, business: e.target.value }))}
                                                placeholder="Contoh: Fotocopy Berkah"
                                                className={inputClass}
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label htmlFor="c-msg" className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                                            Pertanyaan / Kebutuhan
                                        </label>
                                        <textarea
                                            id="c-msg"
                                            rows={4}
                                            value={contactForm.message}
                                            onChange={(e) => setContactForm((p) => ({ ...p, message: e.target.value }))}
                                            placeholder="Tanyakan mengenai aktivasi paket Pro, setup printer Bluetooth, atau demo..."
                                            className="w-full bg-[var(--coui-surface-muted)] border border-[var(--coui-border-rim)] rounded-[var(--coui-radius-sm)] p-3.5 text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <Button type="submit" variant="primary" size="lg" icon={<FaWhatsapp size={16} />} className="w-full">
                                        Kirim via WhatsApp Admin
                                    </Button>
                                </form>
                            </Card>
                        </div>
                    </div>
                </section>
            </main>

            {/* ═══════════ FOOTER ═══════════ */}
            <footer className="bg-[var(--coui-surface-glass-strong)] backdrop-blur-2xl border-t border-[var(--coui-border-rim)] py-10 relative z-10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-2.5">
                        <Printer size={16} className="text-[#0b63c7] dark:text-sky-400" />
                        <span className="font-bold text-slate-800 dark:text-slate-200">POS Abadi Jaya SaaS</span>
                        <span>• &copy; {new Date().getFullYear()} Seluruh hak cipta dilindungi.</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 font-semibold">
                        <button type="button" onClick={() => scrollToSection('download-apk')} className="hover:text-[#0b63c7] cursor-pointer">
                            Download APK
                        </button>
                        <button type="button" onClick={() => scrollToSection('register')} className="hover:text-[#0b63c7] cursor-pointer">
                            Daftar Toko
                        </button>
                        <button type="button" onClick={handlePortalNavigate} className="text-[#0b63c7] dark:text-sky-400 font-bold hover:underline cursor-pointer">
                            {auth?.user ? 'Dashboard POS' : 'Masuk Portal'}
                        </button>
                    </div>
                </div>
            </footer>
        </div>
    );
}
