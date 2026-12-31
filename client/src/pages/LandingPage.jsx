import { useState, useEffect, useMemo } from 'react';
import { AnimatePresence, motion as Motion, useReducedMotion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
    AlertCircle,
    ArrowRight,
    ArrowUpRight,
    Check,
    CheckCircle2,
    Clock,
    Cpu,
    FileText,
    Image,
    Info,
    Layers,
    MapPin,
    Menu,
    Moon,
    Phone,
    Printer,
    Send,
    Settings,
    Star,
    Sun,
    Tag,
    Wrench,
    X,
} from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa6';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { resolveAssetUrl } from '../utils/assetUrl';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import StatusBadge from '../components/ui/StatusBadge';
import FluidPill from '../components/ui/FluidPill';

const DEFAULT_PRINT_PRICES = [
    { paper: 'HVS A4', color: 'bw', price: 500, name: 'Print HVS A4 B/W' },
    { paper: 'HVS A4', color: 'color', price: 1000, name: 'Print HVS A4 Warna' },
    { paper: 'HVS F4', color: 'bw', price: 600, name: 'Print HVS F4 B/W' },
    { paper: 'HVS F4', color: 'color', price: 1200, name: 'Print HVS F4 Warna' },
];

const DEFAULT_BINDING_PRICES = [
    { name: 'Jilid Lakban (Biasa)', price: 3000 },
    { name: 'Jilid Mika', price: 5000 },
    { name: 'Jilid Spiral Kawat', price: 15000 },
    { name: 'Jilid Spiral Plastik', price: 10000 },
];

const HERO_IMAGE = './hero_main.png';

const NAV_ITEMS = [
    { label: 'Layanan', target: 'services' },
    { label: 'Harga', target: 'prices' },
    { label: 'Service Mesin', target: 'service-machine' },
    { label: 'Lokasi', target: 'location' },
];

const SERVICES = [
    {
        title: 'ATK & Stationery',
        desc: 'Kebutuhan alat tulis kantor lengkap dengan kualitas terbaik dan harga grosir.',
        icon: FileText,
        toneBg: 'from-sky-500 to-blue-600 shadow-sky-500/20',
    },
    {
        title: 'Fotocopy & Jilid',
        desc: 'Layanan fotocopy cepat, jilid spiral, lakban, mika, hingga hard cover rapi.',
        icon: Layers,
        toneBg: 'from-blue-600 to-cyan-600 shadow-blue-500/20',
    },
    {
        title: 'Digital Printing',
        desc: 'Cetak kartu nama, brosur, stiker, undangan, hingga banner resolusi tinggi.',
        icon: Image,
        toneBg: 'from-emerald-500 to-teal-600 shadow-emerald-500/20',
    },
    {
        title: 'Cetak Offset',
        desc: 'Solusi cetak jumlah besar untuk nota, buku, majalah, dan formulir kantor.',
        icon: Cpu,
        toneBg: 'from-amber-500 to-orange-600 shadow-amber-500/20',
    },
    {
        title: 'Service Fotocopy',
        desc: 'Teknisi berpengalaman siap menangani perawatan dan kendala mesin fotocopy Anda.',
        icon: Settings,
        toneBg: 'from-rose-500 to-orange-500 shadow-rose-500/20',
    },
    {
        title: 'Scan Dokumen',
        desc: 'Scan dokumen cepat ke berbagai format digital dengan hasil jernih dan presisi.',
        icon: Printer,
        toneBg: 'from-cyan-500 to-sky-600 shadow-cyan-500/20',
    },
];

const TESTIMONIALS = [
    {
        name: 'Budi Santoso',
        role: 'Mahasiswa',
        text: 'Pelayanan sangat cepat, hasil jilid rapi banget. Harganya juga bersahabat untuk mahasiswa.',
        stars: 5,
    },
    {
        name: 'Siti Aminah',
        role: 'Sekretaris Desa',
        text: 'Langganan cetak laporan dan ATK di sini. Selalu puas dengan ketajaman hasil cetak warnanya.',
        stars: 5,
    },
    {
        name: 'Aris Prasetyo',
        role: 'Pemilik Usaha',
        text: 'Mesin fotocopy saya sempat macet, panggil teknisi Abadi Jaya langsung beres di hari yang sama.',
        stars: 5,
    },
];

export default function LandingPage({ onNavigate, storeSettings, systemInfo }) {
    const auth = useAuth();
    const { activeTheme, toggleTheme } = useTheme();
    const prefersReduced = useReducedMotion();

    const [scrolled, setScrolled] = useState(false);
    const [formSent, setFormSent] = useState(false);
    const [formError, setFormError] = useState('');
    const [submittingService, setSubmittingService] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [activeCategory, setActiveCategory] = useState('Semua');
    const [heroImgError, setHeroImgError] = useState(false);
    const [mapFailed, setMapFailed] = useState(
        typeof navigator !== 'undefined' ? !navigator.onLine : false
    );

    const [storeInfo, setStoreInfo] = useState({
        name: storeSettings?.name || 'Abadi Jaya Printing',
        address: 'Desa Kediren RT 06 RW 01, Kec. Lembeyan, Kab. Magetan, Jawa Timur',
        phone: '+62 812 3456 7890',
        mapsUrl: 'https://maps.app.goo.gl/DD3kUGfTmqaZ9iDd7',
    });

    const [prices, setPrices] = useState({
        fotocopy: [],
        print: DEFAULT_PRINT_PRICES,
        binding: DEFAULT_BINDING_PRICES,
    });
    const [featuredProducts, setFeaturedProducts] = useState([]);
    const [galleryImages, setGalleryImages] = useState([]);
    const [storeLogo, setStoreLogo] = useState(storeSettings?.logo || '');

    useEffect(() => {
        let mounted = true;
        const fetchLandingData = async () => {
            try {
                const [settingsRes, fotoRes, prodRes, pricingRes] = await Promise.all([
                    api.get('/settings/public').catch(() => ({ data: [] })),
                    api.get('/transactions/fotocopy-prices').catch(() => ({ data: [] })),
                    api.get('/products/public').catch(() => ({ data: [] })),
                    api.get('/pricing/public/all').catch(() => ({ data: { binding: [], print: [] } })),
                ]);
                if (!mounted) return;

                const allSettings = Array.isArray(settingsRes.data) ? settingsRes.data : [];
                const getSetting = (key, defaultVal = '') =>
                    allSettings.find((s) => s.key === key)?.value || defaultVal;

                setStoreInfo({
                    name: getSetting('store_name', storeSettings?.name || 'Abadi Jaya Printing'),
                    address: getSetting(
                        'store_address',
                        'Desa Kediren RT 06 RW 01, Kec. Lembeyan, Kab. Magetan, Jawa Timur'
                    ),
                    phone: getSetting('store_phone', '+62 812 3456 7890'),
                    mapsUrl: getSetting('store_maps_url', 'https://maps.app.goo.gl/DD3kUGfTmqaZ9iDd7'),
                });

                const fotoList = Array.isArray(fotoRes.data) ? fotoRes.data.slice(0, 4) : [];

                const apiPrint = Array.isArray(pricingRes.data?.print) ? pricingRes.data.print : [];
                const apiBinding = Array.isArray(pricingRes.data?.binding) ? pricingRes.data.binding : [];

                let printP = apiPrint.length > 0 ? apiPrint : DEFAULT_PRINT_PRICES;
                let bindP = apiBinding.length > 0 ? apiBinding : DEFAULT_BINDING_PRICES;

                try {
                    const sp = getSetting('print_prices');
                    if (sp) {
                        const parsedPrint = JSON.parse(sp);
                        if (Array.isArray(parsedPrint) && parsedPrint.length > 0) printP = parsedPrint;
                    }
                } catch {
                    /* abaikan parse invalid */
                }
                try {
                    const sb = getSetting('binding_prices');
                    if (sb) {
                        const parsedBind = JSON.parse(sb);
                        if (Array.isArray(parsedBind) && parsedBind.length > 0) bindP = parsedBind;
                    }
                } catch {
                    /* abaikan parse invalid */
                }

                setPrices({ fotocopy: fotoList, print: printP, binding: bindP });

                const prodList = Array.isArray(prodRes.data) ? prodRes.data : [];
                if (prodList.length > 0) {
                    setFeaturedProducts(prodList.filter((p) => (p.stock || 0) > 0).slice(0, 8));
                }

                try {
                    const sg = getSetting('landing_gallery');
                    if (sg) {
                        const parsedGallery = JSON.parse(sg);
                        if (Array.isArray(parsedGallery)) setGalleryImages(parsedGallery);
                    }
                } catch {
                    /* abaikan parse invalid */
                }

                setStoreLogo(getSetting('landing_logo', '') || getSetting('store_logo', '') || storeSettings?.logo || '');
            } catch (err) {
                console.error('Failed fetching landing data:', err);
            }
        };

        fetchLandingData();

        const handleScroll = () => setScrolled(window.scrollY > 36);
        const handleOnline = () => setMapFailed(false);
        const handleOffline = () => setMapFailed(true);

        window.addEventListener('scroll', handleScroll);
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        return () => {
            mounted = false;
            window.removeEventListener('scroll', handleScroll);
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, [storeSettings?.logo, storeSettings?.name]);

    const scrollToSection = (id) => {
        setIsMobileMenuOpen(false);
        const target = document.getElementById(id);
        if (target) {
            target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
        }
    };

    const handlePortalNavigate = () => {
        setIsMobileMenuOpen(false);
        if (auth?.user?.isPlatformAdmin) {
            onNavigate?.('superadmin-dashboard');
        } else if (auth?.user) {
            onNavigate?.('dashboard');
        } else {
            onNavigate?.('login');
        }
    };

    const handleApplyService = async (e) => {
        e.preventDefault();
        setFormError('');
        setSubmittingService(true);

        const formEl = e.target;
        const rawFd = new FormData(formEl);
        const customerName = String(rawFd.get('customerName') || '').trim();
        const phone = String(rawFd.get('phone') || '').trim();
        const model = String(rawFd.get('model') || '').trim();
        const serialNo = String(rawFd.get('serialNo') || '').trim();
        const address = String(rawFd.get('address') || '').trim();
        const complaint = String(rawFd.get('complaint') || '').trim();

        let savedShopId = systemInfo?.shopId || 'default';
        try {
            savedShopId = systemInfo?.shopId || localStorage.getItem('last_shop_id') || 'default';
        } catch {
            /* abaikan */
        }

        const payload = new FormData();
        payload.set('shopId', savedShopId);
        payload.set('customerName', customerName);
        payload.set('phone', phone);
        payload.set('machineInfo', serialNo ? `${model} (SN: ${serialNo})` : model);
        payload.set('conditionPhysic', address ? `Alamat: ${address}` : 'Dari Landing Page');
        payload.set('complaint', complaint);
        const photoFile = rawFd.get('photo');
        if (photoFile && photoFile instanceof File && photoFile.size > 0) {
            payload.set('photo', photoFile);
        }

        try {
            const res = await api.post('/service/public', payload, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            if (res.status === 201) {
                const message = `Halo ${storeInfo.name}, saya telah mengirim tiket service:%0A- No Tiket: ${res.data?.serviceNo || '-'}%0A- Nama: ${customerName}%0A- Mesin: ${model}%0A- Keluhan: ${complaint}`;
                const cleanPhone = storeInfo.phone.replace(/\D/g, '');
                if (cleanPhone) {
                    window.open(`https://wa.me/${cleanPhone}?text=${message}`, '_blank', 'noopener,noreferrer');
                }
                setFormSent(true);
                setTimeout(() => setFormSent(false), 6000);
                formEl.reset();
            }
        } catch (err) {
            console.error('Failed to submit service ticket:', err);
            setFormError(
                err.response?.data?.message ||
                    'Gagal mengirim tiket service otomatis. Silakan hubungi tim kami langsung melalui WhatsApp.'
            );
        } finally {
            setSubmittingService(false);
        }
    };

    const categories = useMemo(() => {
        const cats = [...new Set(featuredProducts.map((p) => p.category_name).filter(Boolean))];
        return ['Semua', ...cats];
    }, [featuredProducts]);

    const filteredProducts =
        activeCategory === 'Semua'
            ? featuredProducts
            : featuredProducts.filter((p) => p.category_name === activeCategory);

    const waPhone = storeInfo.phone.replace(/\D/g, '');
    const waLink = `https://wa.me/${waPhone}`;
    const resolvedLogo = resolveAssetUrl(storeLogo);

    const inputClass =
        'w-full bg-[var(--coui-surface-glass-strong)] border border-[var(--coui-border-rim)] rounded-[var(--coui-radius-sm)] py-3 px-4 text-slate-900 dark:text-white text-sm font-medium focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500 transition-colors outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]';

    const fadeProps = (delay = 0) =>
        prefersReduced
            ? {}
            : {
                initial: { opacity: 0, y: 18 },
                whileInView: { opacity: 1, y: 0 },
                viewport: { once: true, margin: '-40px' },
                transition: { delay, duration: 0.45, ease: [0.22, 1, 0.36, 1] },
            };

    return (
        <div className="min-h-[100dvh] w-full text-slate-900 dark:text-white selection:bg-blue-600 selection:text-white overflow-x-hidden font-sans">
            <h1 className="sr-only">{storeInfo.name} — Solusi Cetak & Fotocopy</h1>

            {/* ═══════════ COUI17 FLOATING GLASS NAVBAR ═══════════ */}
            <header className="fixed top-3 left-3 right-3 z-50 pointer-events-none">
                <div
                    className={`pointer-events-auto max-w-7xl mx-auto px-3.5 sm:px-5 h-14 rounded-full border transition-all duration-300 flex items-center justify-between gap-3 ${
                        scrolled
                            ? 'bg-[var(--coui-surface-glass-strong)] backdrop-blur-2xl border-[var(--coui-border-rim)] shadow-[var(--coui-shadow-float)]'
                            : 'bg-[var(--coui-surface-glass)] backdrop-blur-xl border-[var(--coui-border-rim)] shadow-[var(--coui-shadow-glass)]'
                    }`}
                >
                    <button
                        type="button"
                        onClick={() => window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' })}
                        className="flex items-center gap-2.5 cursor-pointer group shrink-0 min-w-0"
                    >
                        <div className="size-9 rounded-full bg-gradient-to-br from-[#137fec] to-[#0b4a8b] flex items-center justify-center text-white shadow-[var(--coui-shadow-glow)] border border-white/25 overflow-hidden shrink-0">
                            {resolvedLogo ? (
                                <img src={resolvedLogo} className="w-full h-full object-cover" alt="Logo Toko" />
                            ) : (
                                <Printer size={17} aria-hidden="true" />
                            )}
                        </div>
                        <span className="font-display text-sm sm:text-base font-extrabold tracking-tight uppercase truncate max-w-[160px] sm:max-w-[240px]">
                            {storeInfo.name}
                        </span>
                    </button>

                    <nav className="hidden md:flex items-center gap-5 lg:gap-7" aria-label="Navigasi Halaman">
                        {NAV_ITEMS.map((item) => (
                            <button
                                key={item.target}
                                type="button"
                                onClick={() => scrollToSection(item.target)}
                                className="text-xs lg:text-[13px] font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0b63c7] dark:hover:text-sky-300 transition-colors cursor-pointer whitespace-nowrap"
                            >
                                {item.label}
                            </button>
                        ))}
                    </nav>

                    <div className="flex items-center gap-2 shrink-0">
                        <FluidPill
                            size="sm"
                            tone={activeTheme === 'dark' ? 'blue' : 'amber'}
                            icon={activeTheme === 'dark' ? <Moon size={13} /> : <Sun size={13} />}
                            onClick={toggleTheme}
                            ariaLabel="Ganti Tema Tampilan"
                            className="hidden sm:inline-flex"
                        />

                        <Button
                            variant="primary"
                            size="sm"
                            onClick={handlePortalNavigate}
                            className="hidden md:inline-flex rounded-full px-4"
                        >
                            {auth?.user ? 'Buka Dashboard' : 'Portal Kasir'}
                        </Button>

                        <button
                            type="button"
                            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
                            aria-label={isMobileMenuOpen ? 'Tutup Menu' : 'Buka Menu'}
                            aria-expanded={isMobileMenuOpen}
                            className="md:hidden size-10 flex items-center justify-center rounded-full bg-[var(--coui-surface-elevated)] border border-[var(--coui-border-rim)] text-slate-700 dark:text-white cursor-pointer"
                        >
                            {isMobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
                        </button>
                    </div>
                </div>
            </header>

            {/* ═══════════ MOBILE MENU ═══════════ */}
            <AnimatePresence>
                {isMobileMenuOpen && (
                    <Motion.div
                        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -12 }}
                        animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
                        exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -12 }}
                        transition={{ duration: prefersReduced ? 0.01 : 0.22 }}
                        className="fixed inset-0 z-[60] bg-[var(--coui-surface-glass-strong)] dark:bg-[#070d18]/95 backdrop-blur-2xl flex flex-col items-center justify-center gap-5 p-6"
                    >
                        <button
                            type="button"
                            aria-label="Tutup Menu"
                            onClick={() => setIsMobileMenuOpen(false)}
                            className="absolute top-5 right-5 size-11 rounded-full bg-[var(--coui-surface-elevated)] border border-[var(--coui-border-rim)] flex items-center justify-center text-slate-700 dark:text-white cursor-pointer"
                        >
                            <X size={20} />
                        </button>

                        {NAV_ITEMS.map((item) => (
                            <button
                                key={item.target}
                                type="button"
                                onClick={() => scrollToSection(item.target)}
                                className="font-display text-2xl font-extrabold text-slate-900 dark:text-white hover:text-[#0b63c7] dark:hover:text-sky-400 transition-colors cursor-pointer"
                            >
                                {item.label}
                            </button>
                        ))}

                        <div className="flex items-center gap-3 pt-2">
                            <FluidPill
                                size="md"
                                tone={activeTheme === 'dark' ? 'blue' : 'amber'}
                                icon={activeTheme === 'dark' ? <Moon size={14} /> : <Sun size={14} />}
                                label={activeTheme === 'dark' ? 'Mode Gelap' : 'Mode Terang'}
                                onClick={toggleTheme}
                            />
                        </div>

                        <Button
                            variant="primary"
                            size="lg"
                            onClick={handlePortalNavigate}
                            className="mt-2 rounded-full px-8"
                        >
                            {auth?.user ? 'Buka Dashboard' : 'Portal Kasir'}
                        </Button>
                    </Motion.div>
                )}
            </AnimatePresence>

            {/* ═══════════ HERO ═══════════ */}
            <section id="home" className="relative pt-24 sm:pt-28 pb-16 sm:pb-24 overflow-hidden">
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                    <div className="absolute -top-24 right-0 size-[420px] sm:size-[560px] rounded-full bg-sky-500/12 blur-3xl" />
                    <div className="absolute bottom-0 -left-24 size-[340px] sm:size-[420px] rounded-full bg-blue-600/8 blur-3xl" />
                </div>

                <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-10 lg:gap-14 items-center relative z-10">
                    <div className="space-y-6 sm:space-y-7 min-w-0">
                        <Motion.div {...fadeProps(0)}>
                            <StatusBadge tone="blue" size="md" dot pulse className="max-w-full">
                                <span className="truncate max-w-[260px] sm:max-w-none">{storeInfo.name}</span>
                            </StatusBadge>
                        </Motion.div>

                        <Motion.h2
                            {...fadeProps(0.06)}
                            className="font-display text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08] text-slate-900 dark:text-white"
                        >
                            Solusi{' '}
                            <span className="bg-gradient-to-r from-[#137fec] to-sky-500 bg-clip-text text-transparent">
                                Cetak &
                            </span>
                            <br />
                            Fotocopy{' '}
                            <span className="bg-gradient-to-r from-[#137fec] to-sky-500 bg-clip-text text-transparent">
                                Premium.
                            </span>
                        </Motion.h2>

                        <Motion.p
                            {...fadeProps(0.12)}
                            className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed"
                        >
                            Cepat, Berkualitas, dan Terpercaya. Melayani Fotocopy, Digital Printing, ATK,
                            hingga Service Mesin Fotocopy Profesional.
                        </Motion.p>

                        <Motion.div {...fadeProps(0.18)} className="flex flex-col sm:flex-row gap-3">
                            <Button
                                variant="primary"
                                size="lg"
                                onClick={() => scrollToSection('services')}
                                icon={<ArrowRight size={16} />}
                                className="rounded-[var(--coui-radius-md)]"
                            >
                                Lihat Layanan
                            </Button>
                            <Button
                                variant="secondary"
                                size="lg"
                                onClick={() => scrollToSection('service-machine')}
                                icon={<Wrench size={16} />}
                                className="rounded-[var(--coui-radius-md)]"
                            >
                                Request Service
                            </Button>
                        </Motion.div>

                        <Motion.div
                            {...fadeProps(0.24)}
                            className="grid grid-cols-3 gap-3 sm:gap-5 pt-4 border-t border-[var(--coui-border-subtle)]"
                        >
                            {[
                                { val: '10+', label: 'Tahun Pengalaman' },
                                { val: '5k+', label: 'Pelanggan Puas' },
                                { val: '24j', label: 'Respon Cepat' },
                            ].map((stat, idx) => (
                                <div key={idx} className="min-w-0">
                                    <p className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                                        {stat.val}
                                    </p>
                                    <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 font-semibold mt-0.5 truncate">
                                        {stat.label}
                                    </p>
                                </div>
                            ))}
                        </Motion.div>
                    </div>

                    <Motion.div {...fadeProps(0.2)} className="relative group hidden lg:block">
                        <div className="relative z-10 rounded-[var(--coui-radius-lg)] overflow-hidden border border-[var(--coui-border-rim)] shadow-[var(--coui-shadow-float)] bg-[var(--coui-surface-glass)]">
                            {!heroImgError ? (
                                <img
                                    src={HERO_IMAGE}
                                    alt={storeInfo.name}
                                    onError={() => setHeroImgError(true)}
                                    className="w-full aspect-[4/5] object-cover group-hover:scale-[1.03] transition-transform duration-700"
                                />
                            ) : (
                                <div className="w-full aspect-[4/5] flex flex-col items-center justify-center bg-gradient-to-br from-blue-600/15 to-sky-500/10 text-[#0b63c7] dark:text-sky-300 gap-3">
                                    <Printer size={56} />
                                    <p className="font-display font-bold text-lg">{storeInfo.name}</p>
                                </div>
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent pointer-events-none" />
                        </div>

                        <div className="absolute -bottom-5 -left-5 bg-[var(--coui-surface-glass-strong)] backdrop-blur-2xl p-4 rounded-[var(--coui-radius-md)] border border-[var(--coui-border-rim)] shadow-[var(--coui-shadow-float)] z-20 flex items-center gap-3">
                            <div className="size-10 rounded-[var(--coui-radius-sm)] bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 size={20} />
                            </div>
                            <div>
                                <p className="text-sm font-bold text-slate-900 dark:text-white">Garansi Kualitas</p>
                                <p className="text-[11px] text-slate-600 dark:text-slate-300">Hasil cetak presisi & rapi</p>
                            </div>
                        </div>
                    </Motion.div>
                </div>
            </section>

            {/* ═══════════ SERVICES ═══════════ */}
            <section id="services" className="py-16 sm:py-24 relative">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
                    <div className="text-center max-w-2xl mx-auto mb-12 space-y-2.5">
                        <StatusBadge tone="sky" size="xs">Layanan Kami</StatusBadge>
                        <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                            Layanan Unggulan
                        </h2>
                        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
                            Semua kebutuhan cetak, penjilidan, alat tulis, dan perbaikan mesin dalam satu tempat.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {SERVICES.map((svc, idx) => {
                            const Icon = svc.icon;
                            return (
                                <Motion.div key={svc.title} {...fadeProps(idx * 0.05)}>
                                    <Card interactive className="h-full rounded-[var(--coui-radius-lg)] p-2">
                                        <div
                                            className={`size-12 rounded-[var(--coui-radius-sm)] bg-gradient-to-br ${svc.toneBg} flex items-center justify-center text-white mb-4 shadow-lg`}
                                        >
                                            <Icon size={22} aria-hidden="true" />
                                        </div>
                                        <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-2">
                                            {svc.title}
                                        </h3>
                                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                                            {svc.desc}
                                        </p>
                                    </Card>
                                </Motion.div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* ═══════════ PRICES ═══════════ */}
            <section id="prices" className="py-16 sm:py-24 relative">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
                    <div className="flex flex-col items-center text-center gap-3 mb-12">
                        <StatusBadge tone="blue" size="xs">Transparan</StatusBadge>
                        <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                            Daftar Harga Layanan
                        </h2>
                        <p className="text-slate-600 dark:text-slate-300 text-xs font-medium flex items-center justify-center gap-1.5">
                            <Info size={14} className="text-[#0b63c7] dark:text-sky-400 shrink-0" />
                            <span>Harga dapat menyesuaikan jumlah pesanan dan spesifikasi bahan</span>
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {[
                            {
                                name: 'Fotocopy',
                                icon: FileText,
                                data: prices.fotocopy,
                                defaults: [
                                    { p: 'A4 Hitam Putih', v: 300 },
                                    { p: 'F4 Hitam Putih', v: 350 },
                                    { p: 'Warna Standar', v: 2000 },
                                ],
                            },
                            {
                                name: 'Print Dokumen',
                                icon: Printer,
                                data: prices.print,
                                defaults: [
                                    { p: 'A4 Hitam Putih', v: 500 },
                                    { p: 'A4 Warna', v: 1000 },
                                    { p: 'Foto Premium', v: 5000 },
                                ],
                            },
                            {
                                name: 'Penjilidan',
                                icon: Layers,
                                data: prices.binding,
                                defaults: [
                                    { p: 'Jilid Lakban', v: 3000 },
                                    { p: 'Jilid Mika', v: 5000 },
                                    { p: 'Spiral Kawat', v: 15000 },
                                ],
                            },
                        ].map((cat) => {
                            const Icon = cat.icon;
                            return (
                                <Card key={cat.name} className="rounded-[var(--coui-radius-lg)]">
                                    <div className="flex items-center gap-3.5 mb-5">
                                        <div className="size-11 rounded-[var(--coui-radius-sm)] bg-blue-500/12 border border-blue-500/25 flex items-center justify-center text-[#0b63c7] dark:text-sky-300 shrink-0">
                                            <Icon size={20} aria-hidden="true" />
                                        </div>
                                        <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                                            {cat.name}
                                        </h3>
                                    </div>

                                    <div className="divide-y divide-[var(--coui-border-subtle)]">
                                        {cat.data.length > 0
                                            ? cat.data.map((item, idx) => (
                                                  <div key={idx} className="flex justify-between items-center py-3 gap-2">
                                                      <span className="text-sm text-slate-700 dark:text-slate-200 font-medium">
                                                          {item.paper_size || item.paper || item.name}{' '}
                                                          {item.color_type || item.color
                                                              ? `(${String(item.color_type || item.color).toUpperCase()})`
                                                              : ''}
                                                      </span>
                                                      <span className="text-sm font-bold text-[#0b63c7] dark:text-sky-400 tabular-nums shrink-0">
                                                          Rp {parseInt(item.price || 0, 10).toLocaleString('id-ID')}
                                                      </span>
                                                  </div>
                                              ))
                                            : cat.defaults.map((item, idx) => (
                                                  <div key={idx} className="flex justify-between items-center py-3 gap-2">
                                                      <span className="text-sm text-slate-700 dark:text-slate-200 font-medium">
                                                          {item.p}
                                                      </span>
                                                      <span className="text-sm font-bold text-[#0b63c7] dark:text-sky-400 tabular-nums shrink-0">
                                                          Rp {item.v.toLocaleString('id-ID')}
                                                      </span>
                                                  </div>
                                              ))}
                                    </div>
                                </Card>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* ═══════════ FEATURED PRODUCTS ═══════════ */}
            {featuredProducts.length > 0 && (
                <section className="py-16 sm:py-24 relative">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
                        <div className="flex flex-col lg:flex-row justify-between items-center gap-6 mb-10 text-center lg:text-left">
                            <div className="space-y-2">
                                <StatusBadge tone="emerald" size="xs">Produk Ready</StatusBadge>
                                <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                                    ATK & Item Unggulan
                                </h2>
                            </div>
                            <div className="flex flex-wrap justify-center gap-2">
                                {categories.map((cat) => (
                                    <Button
                                        key={cat}
                                        variant={activeCategory === cat ? 'primary' : 'secondary'}
                                        size="sm"
                                        onClick={() => setActiveCategory(cat)}
                                        className="rounded-full"
                                    >
                                        {cat}
                                    </Button>
                                ))}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                            {filteredProducts.map((p, idx) => (
                                <Motion.div key={p.id} {...fadeProps(idx * 0.04)}>
                                    <Card interactive noPadding className="h-full rounded-[var(--coui-radius-lg)]">
                                        <div className="aspect-[4/3] bg-[var(--coui-surface-muted)] relative flex items-center justify-center border-b border-[var(--coui-border-subtle)]">
                                            <div className="absolute top-3 left-3">
                                                <StatusBadge tone="emerald" size="xs" dot>
                                                    Ready Stock
                                                </StatusBadge>
                                            </div>
                                            <Tag size={44} className="text-slate-300 dark:text-slate-700" aria-hidden="true" />
                                        </div>
                                        <div className="p-4 flex-1 flex flex-col gap-3">
                                            <h3 className="text-sm font-bold line-clamp-2 text-slate-900 dark:text-white">
                                                {p.name}
                                            </h3>
                                            <div className="flex items-center justify-between mt-auto">
                                                <p className="text-lg font-extrabold text-[#0b63c7] dark:text-sky-400 tabular-nums">
                                                    Rp {parseInt(p.sellPrice || 0, 10).toLocaleString('id-ID')}
                                                </p>
                                                <StatusBadge tone="slate" size="xs">
                                                    Stok: {p.stock}
                                                </StatusBadge>
                                            </div>
                                            <Button
                                                variant="primary"
                                                size="md"
                                                icon={<FaWhatsapp size={15} />}
                                                onClick={() => {
                                                    const msg = `Halo ${storeInfo.name}, saya ingin memesan:%0A- Produk: ${p.name}%0A- Harga: Rp ${parseInt(p.sellPrice || 0, 10).toLocaleString('id-ID')}`;
                                                    window.open(`https://wa.me/${waPhone}?text=${msg}`, '_blank', 'noopener,noreferrer');
                                                }}
                                                className="w-full"
                                            >
                                                Pesan via WA
                                            </Button>
                                        </div>
                                    </Card>
                                </Motion.div>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* ═══════════ GALLERY ═══════════ */}
            {galleryImages.length > 0 && (
                <section id="gallery" className="py-16 sm:py-24 relative">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
                        <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
                            <StatusBadge tone="sky" size="xs">Portfolio</StatusBadge>
                            <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                                Dokumentasi Kerja
                            </h2>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                            {galleryImages.map((img, i) => (
                                <div
                                    key={i}
                                    className="rounded-[var(--coui-radius-md)] overflow-hidden border border-[var(--coui-border-rim)] shadow-[var(--coui-shadow-glass)] bg-[var(--coui-surface-glass)]"
                                >
                                    <img
                                        src={resolveAssetUrl(img)}
                                        className="w-full h-56 object-cover hover:scale-105 transition-transform duration-500"
                                        alt={`Dokumentasi Kerja ${i + 1}`}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* ═══════════ SERVICE MACHINE FORM ═══════════ */}
            <section id="service-machine" className="py-16 sm:py-24 relative">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
                    <Card
                        noPadding
                        className="rounded-[var(--coui-radius-lg)] shadow-[var(--coui-shadow-float)]"
                    >
                        <div className="flex flex-col lg:flex-row">
                            <div className="lg:w-1/2 p-5 sm:p-8 lg:p-12 space-y-6">
                                <StatusBadge tone="blue" size="xs">Dukungan Teknisi</StatusBadge>
                                <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight text-slate-900 dark:text-white">
                                    Butuh Service{' '}
                                    <span className="text-[#0b63c7] dark:text-sky-400">Mesin Fotocopy?</span>
                                </h2>
                                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-md">
                                    Mesin error, paper jam, atau hasil cetak kurang tajam? Teknisi berpengalaman kami siap
                                    memperbaiki unit Anda langsung di tempat.
                                </p>
                                <div className="space-y-3">
                                    {[
                                        'Teknisi Berpengalaman & Bersertifikat',
                                        'Sparepart Grade A & Bergaransi',
                                        'Layanan Panggilan Cepat Area Sekitar',
                                    ].map((txt) => (
                                        <div key={txt} className="flex items-center gap-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
                                            <div className="size-7 rounded-[var(--coui-radius-xs)] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/25 shrink-0">
                                                <Check size={15} />
                                            </div>
                                            <span>{txt}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="lg:w-1/2 p-5 sm:p-8 lg:p-12 bg-[var(--coui-surface-muted)] border-t lg:border-t-0 lg:border-l border-[var(--coui-border-subtle)]">
                                {formSent ? (
                                    <div className="h-full flex flex-col items-center justify-center text-center space-y-4 py-12">
                                        <div className="size-16 bg-emerald-500/15 rounded-full flex items-center justify-center text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                                            <CheckCircle2 size={32} />
                                        </div>
                                        <div>
                                            <h3 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                                                Permintaan Service Terkirim
                                            </h3>
                                            <p className="text-slate-600 dark:text-slate-300 text-sm mt-1">
                                                Tiket Anda telah masuk ke antrean teknisi kami.
                                            </p>
                                        </div>
                                    </div>
                                ) : (
                                    <form onSubmit={handleApplyService} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {formError && (
                                            <div
                                                role="alert"
                                                className="sm:col-span-2 p-3 rounded-[var(--coui-radius-sm)] bg-rose-50/90 dark:bg-rose-950/60 border border-rose-300/80 dark:border-rose-500/35 flex items-center gap-2 text-rose-700 dark:text-rose-200 text-xs font-semibold"
                                            >
                                                <AlertCircle size={16} className="shrink-0" />
                                                <span>{formError}</span>
                                            </div>
                                        )}

                                        <div className="space-y-1.5 sm:col-span-2">
                                            <label htmlFor="srv-name" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                                                Nama / Instansi
                                            </label>
                                            <input id="srv-name" name="customerName" type="text" required placeholder="Nama Toko atau Lembaga" className={inputClass} />
                                        </div>

                                        <div className="space-y-1.5">
                                            <label htmlFor="srv-phone" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                                                WhatsApp Aktif
                                            </label>
                                            <input id="srv-phone" name="phone" type="tel" required placeholder="08xx-xxxx-xxxx" className={inputClass} />
                                        </div>

                                        <div className="space-y-1.5">
                                            <label htmlFor="srv-model" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                                                Merk & Model Mesin
                                            </label>
                                            <input id="srv-model" name="model" type="text" required placeholder="Contoh: Canon iR 3245" className={inputClass} />
                                        </div>

                                        <div className="space-y-1.5">
                                            <label htmlFor="srv-serial" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                                                Serial Number (Opsional)
                                            </label>
                                            <input id="srv-serial" name="serialNo" type="text" placeholder="Tertera pada unit" className={inputClass} />
                                        </div>

                                        <div className="space-y-1.5">
                                            <label htmlFor="srv-photo" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                                                Foto Kendala (Opsional)
                                            </label>
                                            <input
                                                id="srv-photo"
                                                name="photo"
                                                type="file"
                                                accept="image/*"
                                                className="w-full bg-[var(--coui-surface-glass-strong)] border border-[var(--coui-border-rim)] rounded-[var(--coui-radius-sm)] py-2 px-3 text-slate-700 dark:text-slate-200 text-xs font-medium file:mr-3 file:py-1 file:px-3 file:rounded-full file:border-0 file:text-[11px] file:font-semibold file:bg-blue-500/15 file:text-[#0b63c7] dark:file:text-sky-300"
                                            />
                                        </div>

                                        <div className="space-y-1.5 sm:col-span-2">
                                            <label htmlFor="srv-address" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                                                Alamat Lengkap Unit
                                            </label>
                                            <textarea id="srv-address" name="address" required rows={2} placeholder="Alamat lengkap lokasi mesin..." className={`${inputClass} resize-none`} />
                                        </div>

                                        <div className="space-y-1.5 sm:col-span-2">
                                            <label htmlFor="srv-complaint" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                                                Deskripsi Kerusakan
                                            </label>
                                            <textarea id="srv-complaint" name="complaint" required rows={3} placeholder="Jelaskan kendala mesin secara detail..." className={`${inputClass} resize-none`} />
                                        </div>

                                        <Button
                                            type="submit"
                                            variant="primary"
                                            size="lg"
                                            loading={submittingService}
                                            icon={<Send size={15} />}
                                            className="sm:col-span-2 w-full uppercase tracking-wider text-xs font-bold"
                                        >
                                            Kirim Tiket Service
                                        </Button>
                                    </form>
                                )}
                            </div>
                        </div>
                    </Card>
                </div>
            </section>

            {/* ═══════════ TESTIMONIALS ═══════════ */}
            <section className="py-16 sm:py-24 relative">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
                    <div className="text-center max-w-2xl mx-auto mb-12 space-y-2">
                        <StatusBadge tone="amber" size="xs">Testimoni</StatusBadge>
                        <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                            Kepuasan <span className="text-[#0b63c7] dark:text-sky-400">Pelanggan</span>
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {TESTIMONIALS.map((t, idx) => (
                            <Motion.div key={t.name} {...fadeProps(idx * 0.08)}>
                                <Card className="h-full rounded-[var(--coui-radius-lg)] p-2">
                                    <div className="flex gap-1 mb-4">
                                        {Array.from({ length: t.stars }).map((_, sIdx) => (
                                            <Star key={sIdx} size={15} className="text-amber-500 fill-amber-400" aria-hidden="true" />
                                        ))}
                                    </div>
                                    <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed mb-6">
                                        &ldquo;{t.text}&rdquo;
                                    </p>
                                    <div className="flex items-center gap-3 border-t border-[var(--coui-border-subtle)] pt-4 mt-auto">
                                        <div className="size-10 rounded-full bg-gradient-to-br from-[#137fec] to-sky-500 flex items-center justify-center font-bold text-xs text-white shrink-0">
                                            {t.name
                                                .split(' ')
                                                .map((n) => n[0])
                                                .join('')}
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">{t.name}</p>
                                            <p className="text-xs text-slate-500 dark:text-slate-400">{t.role}</p>
                                        </div>
                                    </div>
                                </Card>
                            </Motion.div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ═══════════ LOCATION ═══════════ */}
            <section id="location" className="py-16 sm:py-24 overflow-hidden">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 relative">
                    <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                        <div className="lg:col-span-5 space-y-6">
                            <div className="space-y-2">
                                <StatusBadge tone="blue" size="xs">Lokasi Toko</StatusBadge>
                                <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
                                    Kunjungi Toko{' '}
                                    <span className="text-[#0b63c7] dark:text-sky-400">Kami</span>
                                </h2>
                            </div>

                            <div className="space-y-4">
                                {[
                                    { icon: MapPin, label: 'Alamat Utama', value: storeInfo.address },
                                    { icon: Phone, label: 'Telepon / WhatsApp', value: storeInfo.phone },
                                    {
                                        icon: Clock,
                                        label: 'Jam Operasional',
                                        value: 'Senin–Sabtu: 07:00–20:00',
                                        sub: 'Minggu: 08:00–16:00',
                                    },
                                ].map((item) => {
                                    const Icon = item.icon;
                                    return (
                                        <div key={item.label} className="flex gap-4 items-start">
                                            <div className="size-11 rounded-[var(--coui-radius-sm)] bg-[var(--coui-surface-glass-strong)] border border-[var(--coui-border-rim)] flex items-center justify-center text-[#0b63c7] dark:text-sky-400 shrink-0 shadow-sm">
                                                <Icon size={18} aria-hidden="true" />
                                            </div>
                                            <div>
                                                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                                    {item.label}
                                                </p>
                                                <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                                                    {item.value}
                                                </p>
                                                {item.sub && (
                                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.sub}</p>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            <button
                                type="button"
                                onClick={() => window.open(storeInfo.mapsUrl, '_blank', 'noopener,noreferrer')}
                                className="w-full text-left group p-4 bg-[var(--coui-surface-glass-strong)] border border-[var(--coui-border-rim)] rounded-[var(--coui-radius-md)] shadow-[var(--coui-shadow-glass)] flex items-center justify-between gap-4 cursor-pointer hover:border-blue-500/40 transition-colors"
                            >
                                <div className="flex items-center gap-4 min-w-0">
                                    <div className="bg-white rounded-[var(--coui-radius-xs)] p-2 shadow-sm shrink-0">
                                        <QRCodeSVG
                                            value={storeInfo.mapsUrl || 'https://maps.google.com'}
                                            size={60}
                                            level="M"
                                            fgColor="#0b4a8b"
                                            bgColor="#ffffff"
                                        />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                                            Navigasi Google Maps
                                        </p>
                                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                                            Klik atau pindai kode QR lokasi
                                        </p>
                                    </div>
                                </div>
                                <ArrowUpRight size={20} className="text-[#0b63c7] dark:text-sky-400 shrink-0" />
                            </button>
                        </div>

                        <div className="lg:col-span-7 h-[320px] sm:h-[420px] lg:h-[480px] rounded-[var(--coui-radius-lg)] overflow-hidden border border-[var(--coui-border-rim)] shadow-[var(--coui-shadow-float)] bg-[var(--coui-surface-glass-strong)] relative">
                            {!mapFailed ? (
                                <iframe
                                    title="Peta Lokasi Toko di Google Maps"
                                    src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d15814.71714856037!2d111.4111306!3d-7.71752!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x2e7960334860b73b%3A0x26550607bd9b19e9!2sKediren%2C%20Lembeyan%2C%20Magetan%20Regency%2C%20East%20Java!5e0!3m2!1sen!2sid!4v1700000000000!5m2!1sen!2sid"
                                    width="100%"
                                    height="100%"
                                    style={{ border: 0 }}
                                    allowFullScreen=""
                                    loading="lazy"
                                    onError={() => setMapFailed(true)}
                                    className="w-full h-full"
                                />
                            ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-4">
                                    <div className="size-12 rounded-[var(--coui-radius-sm)] bg-blue-500/12 border border-blue-500/25 flex items-center justify-center text-[#0b63c7] dark:text-sky-300">
                                        <MapPin size={22} />
                                    </div>
                                    <div>
                                        <p className="font-display font-bold text-base text-slate-900 dark:text-white">
                                            Peta Interaktif Tidak Tersedia Offline
                                        </p>
                                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 max-w-sm">
                                            {storeInfo.address}
                                        </p>
                                    </div>
                                    <Button
                                        variant="primary"
                                        size="sm"
                                        icon={<ArrowUpRight size={14} />}
                                        onClick={() => window.open(storeInfo.mapsUrl, '_blank', 'noopener,noreferrer')}
                                    >
                                        Buka di Google Maps
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </section>

            {/* ═══════════ FOOTER ═══════════ */}
            <footer className="bg-[var(--coui-surface-glass-strong)] backdrop-blur-2xl border-t border-[var(--coui-border-rim)] py-12">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                    <div className="space-y-4">
                        <div className="flex items-center gap-3">
                            <div className="size-10 rounded-[var(--coui-radius-sm)] bg-gradient-to-br from-[#137fec] to-[#0b4a8b] flex items-center justify-center text-white shadow-sm">
                                <Printer size={18} />
                            </div>
                            <span className="font-display text-base font-extrabold uppercase tracking-tight text-slate-900 dark:text-white">
                                {storeInfo.name}
                            </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300 text-xs leading-relaxed">
                            Kualitas cetak tanpa kompromi. Melayani kebutuhan cetak, fotocopy, ATK, dan service mesin profesional.
                        </p>
                    </div>

                    <div className="space-y-3">
                        <h4 className="text-xs font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                            Navigasi Cepat
                        </h4>
                        <ul className="space-y-2">
                            {NAV_ITEMS.map((link) => (
                                <li key={link.target}>
                                    <button
                                        type="button"
                                        onClick={() => scrollToSection(link.target)}
                                        className="text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-[#0b63c7] dark:hover:text-sky-400 transition-colors cursor-pointer"
                                    >
                                        {link.label}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="space-y-3">
                        <h4 className="text-xs font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                            Layanan Utama
                        </h4>
                        <ul className="space-y-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                            <li>Digital Printing & Banner</li>
                            <li>Fotocopy & Penjilidan</li>
                            <li>Cetak Offset & ATK</li>
                            <li>Teknisi Service Mesin</li>
                        </ul>
                    </div>

                    <div className="space-y-3">
                        <h4 className="text-xs font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                            Kontak Cepat
                        </h4>
                        <div className="p-4 rounded-[var(--coui-radius-md)] bg-[var(--coui-surface-muted)] border border-[var(--coui-border-subtle)] space-y-3">
                            <p className="text-xs text-slate-600 dark:text-slate-300">
                                Butuh penawaran cetak atau bantuan teknisi?
                            </p>
                            <Button
                                variant="primary"
                                size="md"
                                icon={<FaWhatsapp size={15} />}
                                onClick={() => window.open(waLink, '_blank', 'noopener,noreferrer')}
                                className="w-full"
                            >
                                Chat WhatsApp
                            </Button>
                        </div>
                    </div>
                </div>

                <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-10 pt-6 border-t border-[var(--coui-border-subtle)] flex flex-col sm:flex-row justify-between items-center gap-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <p>&copy; {new Date().getFullYear()} {storeInfo.name}. Seluruh hak cipta dilindungi.</p>
                    <button
                        type="button"
                        onClick={handlePortalNavigate}
                        className="text-xs font-bold text-[#0b63c7] dark:text-sky-400 hover:underline cursor-pointer"
                    >
                        {auth?.user ? 'Buka Dashboard POS' : 'Masuk Portal Kasir'}
                    </button>
                </div>
            </footer>
        </div>
    );
}
