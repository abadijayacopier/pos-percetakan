import { useState, useRef, useEffect } from 'react';
import { AnimatePresence, motion as Motion, useReducedMotion } from 'framer-motion';
import {
    AlertTriangle,
    Bell,
    BellOff,
    ChevronDown,
    CloudUpload,
    Database,
    KeyRound,
    LogOut,
    Menu,
    Monitor,
    Moon,
    Printer,
    RefreshCw,
    Search,
    Settings,
    Sun,
    User,
    Wifi,
    WifiOff,
    X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { MENU_GROUPS } from '../config/menuConfig';
import { resolveAssetUrl } from '../utils/assetUrl';
import Modal from './ui/Modal';
import Button from './ui/Button';
import FluidPill from './ui/FluidPill';
import StatusBadge from './ui/StatusBadge';

export default function TopNav({
    activePage,
    onNavigate,
    storeSettings,
    allNotifications = [],
    dbStatus = 'checking',
    offlineSync = {
        isOnline: true,
        pendingCount: 0,
        failedCount: 0,
        isSyncing: false,
        syncNow: undefined,
        lastSyncError: null,
    },
    onClearUpdate,
}) {
    const { user, logout } = useAuth();
    const { themeMode, activeTheme, setTheme, toggleTheme } = useTheme();
    const prefersReduced = useReducedMotion();

    const [openGroupId, setOpenGroupId] = useState(null);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [mobileExpanded, setMobileExpanded] = useState({});
    const [notifOpen, setNotifOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);
    const [showLogoutModal, setShowLogoutModal] = useState(false);

    const navRef = useRef(null);
    const notifRef = useRef(null);
    const profileRef = useRef(null);

    const userRole = user?.role ? String(user.role).toLowerCase() : '';
    const isAdminOrPemilik = userRole === 'admin' || userRole === 'pemilik' || userRole === 'owner';
    const logoUrl = resolveAssetUrl(storeSettings?.logo);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (navRef.current && !navRef.current.contains(e.target)) setOpenGroupId(null);
            if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
            if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
        };
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                setOpenGroupId(null);
                setNotifOpen(false);
                setProfileOpen(false);
                setMobileOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, []);

    const handleNav = (id, options) => {
        let targetId = id;
        if (targetId === 'dashboard') {
            if (userRole === 'desainer') targetId = 'dashboard-desainer';
            if (userRole === 'teknisi') targetId = 'dashboard-teknisi';
        }
        onNavigate(targetId, options);
        setOpenGroupId(null);
        setMobileOpen(false);
        setProfileOpen(false);
        setNotifOpen(false);
    };

    const isItemActive = (item) => {
        if (item.id === activePage) return true;
        if (item.id === 'dashboard' && (activePage === 'dashboard-desainer' || activePage === 'dashboard-teknisi')) {
            return true;
        }
        if (item.subItems) {
            return item.subItems.some((sub) => sub.id === activePage);
        }
        return false;
    };

    const visibleGroups = MENU_GROUPS.map((group) => {
        const filteredItems = group.items
            .filter((item) => isAdminOrPemilik || item.roles?.includes(userRole))
            .map((item) => {
                if (!item.subItems) return item;
                return {
                    ...item,
                    subItems: item.subItems.filter((sub) => isAdminOrPemilik || sub.roles?.includes(userRole)),
                };
            })
            .filter((item) => !item.subItems || item.subItems.length > 0);
        return { ...group, items: filteredItems };
    }).filter((group) => group.items.length > 0);

    const toggleMobileGroup = (id) => {
        setMobileExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const handleConfirmLogout = () => {
        setShowLogoutModal(false);
        logout();
        onNavigate?.('login');
    };

    const dbTone = dbStatus === 'connected' ? 'emerald' : dbStatus === 'disconnected' ? 'rose' : 'amber';
    const dbLabel =
        dbStatus === 'connected' ? 'DB Terhubung' : dbStatus === 'disconnected' ? 'DB Terputus' : 'Mengecek...';

    const {
        isOnline = true,
        pendingCount = 0,
        failedCount = 0,
        isSyncing = false,
        syncNow,
        lastSyncError = null,
    } = offlineSync || {};

    const showHeaderSyncPill = !isOnline || isSyncing || pendingCount > 0 || failedCount > 0 || Boolean(lastSyncError);

    let syncPill;
    if (!isOnline) {
        syncPill = {
            tone: 'rose',
            pulse: true,
            icon: <WifiOff size={12} />,
            label: pendingCount > 0 ? `Offline (${pendingCount})` : 'Offline',
            onClick: undefined,
            ariaLabel: 'Status koneksi offline',
            title: pendingCount > 0 ? `${pendingCount} transaksi menunggu koneksi` : 'Perangkat sedang offline',
        };
    } else if (isSyncing) {
        const syncingTotal = pendingCount > 0 ? pendingCount : failedCount;
        syncPill = {
            tone: 'blue',
            pulse: true,
            icon: <RefreshCw size={12} className="animate-spin motion-reduce:animate-none" />,
            label: syncingTotal > 0 ? `Sinkron (${syncingTotal})` : 'Menyinkron...',
            onClick: undefined,
            ariaLabel: 'Menyinkronkan transaksi offline',
            title: 'Sedang menyinkronkan antrean offline',
        };
    } else if (pendingCount > 0) {
        syncPill = {
            tone: 'amber',
            pulse: true,
            icon: <CloudUpload size={12} />,
            label: `${pendingCount} Antrean`,
            onClick: syncNow ? () => syncNow({ includeFailed: false }) : undefined,
            ariaLabel: 'Sinkronkan transaksi offline',
            title: lastSyncError || 'Klik untuk sinkronkan transaksi tertunda',
        };
    } else if (failedCount > 0 || Boolean(lastSyncError)) {
        syncPill = {
            tone: 'rose',
            pulse: false,
            icon: <AlertTriangle size={12} />,
            label: failedCount > 0 ? `${failedCount} Gagal` : 'Gagal Sinkron',
            onClick: syncNow ? () => syncNow({ includeFailed: true }) : undefined,
            ariaLabel: 'Coba ulang sinkronisasi offline',
            title: lastSyncError
                ? `${lastSyncError} — Klik untuk coba lagi`
                : 'Transaksi gagal sinkron — Klik untuk coba lagi',
        };
    } else {
        syncPill = {
            tone: 'emerald',
            pulse: false,
            icon: <Wifi size={12} />,
            label: 'Online',
            onClick: undefined,
            ariaLabel: 'Status koneksi online',
            title: 'Koneksi online dan tersinkronisasi',
        };
    }

    const popoverMotion = prefersReduced
        ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.01 } }
        : {
            initial: { opacity: 0, y: -6, scale: 0.98 },
            animate: { opacity: 1, y: 0, scale: 1 },
            exit: { opacity: 0, y: -6, scale: 0.98 },
            transition: { type: 'spring', stiffness: 460, damping: 32 },
        };

    const themeOptions = [
        { value: 'light', label: 'Terang', icon: <Sun size={12} /> },
        { value: 'dark', label: 'Gelap', icon: <Moon size={12} /> },
        { value: 'system', label: 'Auto', icon: <Monitor size={12} /> },
    ];

    return (
        <>
            <header
                style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
                className="print:hidden sticky top-0 z-50 min-h-14 bg-[var(--coui-surface-glass-strong)] backdrop-blur-2xl border-b border-[var(--coui-border-rim)] shadow-[var(--coui-shadow-glass)] shrink-0"
            >
                <div className="h-14 px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-3 max-w-[1600px] mx-auto">
                    {/* Left: Mobile Hamburger + Brand */}
                    <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 min-w-0">
                        <button
                            type="button"
                            onClick={() => setMobileOpen((prev) => !prev)}
                            className="lg:hidden min-h-[48px] min-w-[48px] flex items-center justify-center rounded-[var(--coui-radius-sm)] bg-[var(--coui-surface-glass)] border border-[var(--coui-border-rim)] text-slate-700 dark:text-slate-200 hover:bg-blue-500/10 transition-colors cursor-pointer"
                            aria-label="Toggle Menu"
                            aria-expanded={mobileOpen}
                        >
                            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
                        </button>

                        <button
                            type="button"
                            onClick={() => handleNav('dashboard')}
                            className="flex items-center gap-2.5 sm:gap-3 text-left group cursor-pointer min-w-0"
                        >
                            <div className="relative shrink-0">
                                <div className="bg-gradient-to-br from-[#137fec] to-[#0b4a8b] size-9 rounded-[var(--coui-radius-sm)] flex items-center justify-center text-white shadow-[var(--coui-shadow-glow)] border border-white/25 overflow-hidden group-hover:scale-105 transition-transform">
                                    {logoUrl ? (
                                        <img src={logoUrl} className="w-full h-full object-cover" alt="Logo Toko" />
                                    ) : (
                                        <Printer size={17} />
                                    )}
                                </div>
                                <span
                                    className={`absolute -top-0.5 -right-0.5 size-2.5 rounded-full border-2 border-white dark:border-slate-900 ${
                                        dbStatus === 'connected' ? 'bg-emerald-500' : dbStatus === 'disconnected' ? 'bg-rose-500' : 'bg-amber-500'
                                    }`}
                                />
                            </div>
                            <div className="hidden sm:flex flex-col whitespace-nowrap">
                                <span className="font-display text-slate-900 dark:text-white text-sm font-extrabold tracking-tight leading-none uppercase">
                                    {storeSettings?.name ? (
                                        <>
                                            {storeSettings.name.split(' ')[0]}{' '}
                                            <span className="text-[#0b63c7] dark:text-sky-400">
                                                {storeSettings.name.split(' ').slice(1).join(' ')}
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            ABADI <span className="text-[#0b63c7] dark:text-sky-400">JAYA</span>
                                        </>
                                    )}
                                </span>
                                <span className="text-[9px] font-bold text-slate-500 dark:text-slate-400 mt-0.5 uppercase tracking-wider">
                                    Percetakan & POS
                                </span>
                            </div>
                        </button>
                    </div>

                    {/* Center: Desktop Group Menu */}
                    <nav ref={navRef} className="hidden lg:flex items-center gap-1" aria-label="Menu Utama">
                        {visibleGroups.map((group) => {
                            const hasMultiple = group.items.length > 1 || group.items.some((i) => i.subItems?.length);
                            const isActiveGroup = group.items.some(isItemActive);
                            const isOpen = openGroupId === group.id;

                            if (!hasMultiple) {
                                const singleItem = group.items[0];
                                return (
                                    <button
                                        key={group.id}
                                        type="button"
                                        onClick={() => handleNav(singleItem.id)}
                                        className={`flex items-center gap-2 px-3.5 py-2 rounded-[var(--coui-radius-pill)] text-[13px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                                            isActiveGroup
                                                ? 'bg-blue-600/12 dark:bg-sky-500/15 text-[#0b63c7] dark:text-sky-300 border border-blue-500/25 font-bold shadow-[var(--coui-highlight-top)]'
                                                : 'text-slate-600 dark:text-slate-300 hover:bg-[var(--coui-surface-muted)] hover:text-slate-900 dark:hover:text-white border border-transparent'
                                        }`}
                                    >
                                        <span>{singleItem.icon}</span>
                                        <span>{singleItem.label}</span>
                                    </button>
                                );
                            }

                            return (
                                <div
                                    key={group.id}
                                    className="relative"
                                    onMouseEnter={() => setOpenGroupId(group.id)}
                                    onMouseLeave={() => setOpenGroupId(null)}
                                >
                                    <button
                                        type="button"
                                        onClick={() => setOpenGroupId(isOpen ? null : group.id)}
                                        aria-expanded={isOpen}
                                        className={`flex items-center gap-1.5 px-3.5 py-2 rounded-[var(--coui-radius-pill)] text-[13px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                                            isActiveGroup
                                                ? 'bg-blue-600/12 dark:bg-sky-500/15 text-[#0b63c7] dark:text-sky-300 border border-blue-500/25 font-bold shadow-[var(--coui-highlight-top)]'
                                                : 'text-slate-600 dark:text-slate-300 hover:bg-[var(--coui-surface-muted)] hover:text-slate-900 dark:hover:text-white border border-transparent'
                                        }`}
                                    >
                                        <span>{group.title}</span>
                                        <ChevronDown
                                            size={14}
                                            className={`transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
                                        />
                                    </button>

                                    <AnimatePresence>
                                        {isOpen && (
                                            <Motion.div
                                                {...popoverMotion}
                                                className="absolute left-0 top-full pt-2 w-64 z-[200]"
                                            >
                                                <div className="bg-[var(--coui-surface-glass-strong)] dark:bg-[#0d1726]/95 backdrop-blur-2xl rounded-[var(--coui-radius-md)] shadow-[var(--coui-shadow-float)] border border-[var(--coui-border-rim)] p-1.5 space-y-0.5">
                                                    {group.items.map((item) => {
                                                        const active = activePage === item.id;
                                                        const hasSubs = item.subItems && item.subItems.length > 0;

                                                        if (hasSubs) {
                                                            return (
                                                                <div key={item.id} className="pt-1 pb-1">
                                                                    <div className="flex items-center gap-2 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                                                        <span>{item.icon}</span>
                                                                        <span>{item.label}</span>
                                                                    </div>
                                                                    <div className="ml-2.5 pl-2 border-l border-[var(--coui-border-subtle)] space-y-0.5 mt-0.5">
                                                                        {item.subItems.map((sub) => {
                                                                            const subActive = activePage === sub.id;
                                                                            return (
                                                                                <button
                                                                                    key={sub.id}
                                                                                    type="button"
                                                                                    onClick={() => handleNav(sub.id)}
                                                                                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[var(--coui-radius-xs)] text-[12px] font-medium transition-colors text-left cursor-pointer ${
                                                                                        subActive
                                                                                            ? 'bg-blue-600/12 dark:bg-sky-500/15 text-[#0b63c7] dark:text-sky-300 font-bold'
                                                                                            : 'text-slate-700 dark:text-slate-200 hover:bg-[var(--coui-surface-muted)]'
                                                                                    }`}
                                                                                >
                                                                                    <span className="shrink-0">{sub.icon}</span>
                                                                                    <span className="truncate">{sub.label}</span>
                                                                                </button>
                                                                            );
                                                                        })}
                                                                    </div>
                                                                </div>
                                                            );
                                                        }

                                                        return (
                                                            <button
                                                                key={item.id}
                                                                type="button"
                                                                onClick={() => handleNav(item.id)}
                                                                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[var(--coui-radius-xs)] text-[13px] font-medium transition-colors text-left cursor-pointer ${
                                                                    active
                                                                        ? 'bg-blue-600/12 dark:bg-sky-500/15 text-[#0b63c7] dark:text-sky-300 font-bold'
                                                                        : 'text-slate-700 dark:text-slate-200 hover:bg-[var(--coui-surface-muted)]'
                                                                }`}
                                                            >
                                                                <span className="shrink-0">{item.icon}</span>
                                                                <span className="truncate">{item.label}</span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </Motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            );
                        })}
                    </nav>

                    {/* Right: Offline Sync Capsule, DB Status Capsule, Theme Pill, Notifications, Settings, Profile */}
                    <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                        {showHeaderSyncPill && (
                            <FluidPill
                                data-testid="offline-sync-pill"
                                size="sm"
                                tone={syncPill.tone}
                                pulse={syncPill.pulse}
                                icon={syncPill.icon}
                                label={syncPill.label}
                                onClick={syncPill.onClick}
                                ariaLabel={syncPill.ariaLabel}
                                title={syncPill.title}
                                className="inline-flex max-w-[130px] overflow-hidden"
                            />
                        )}

                        <FluidPill
                            size="sm"
                            tone={dbTone}
                            pulse={dbStatus !== 'connected'}
                            icon={<Database size={12} />}
                            label={dbLabel}
                            className="hidden md:inline-flex"
                        />

                        <FluidPill
                            size="sm"
                            tone={activeTheme === 'dark' ? 'blue' : 'amber'}
                            icon={activeTheme === 'dark' ? <Moon size={13} /> : <Sun size={13} />}
                            label={activeTheme === 'dark' ? 'Gelap' : 'Terang'}
                            onClick={toggleTheme}
                            ariaLabel="Ganti Tema"
                            className="hidden sm:inline-flex"
                        />

                        {isAdminOrPemilik && (
                            <button
                                type="button"
                                onClick={() => handleNav('settings')}
                                title="Pengaturan Sistem"
                                aria-label="Pengaturan Sistem"
                                className={`hidden sm:flex size-9 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                                    activePage === 'settings'
                                        ? 'bg-blue-600/15 border-blue-500/30 text-[#0b63c7] dark:text-sky-300'
                                        : 'bg-[var(--coui-surface-glass)] border-[var(--coui-border-rim)] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                                <Settings size={16} />
                            </button>
                        )}

                        {/* Notifications */}
                        <div className="relative" ref={notifRef}>
                            <button
                                type="button"
                                className="size-9 flex items-center justify-center rounded-full bg-[var(--coui-surface-glass)] border border-[var(--coui-border-rim)] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors relative cursor-pointer"
                                onClick={() => setNotifOpen((prev) => !prev)}
                                aria-label="Notifikasi"
                                aria-expanded={notifOpen}
                            >
                                <Bell size={16} />
                                {allNotifications.length > 0 && (
                                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-rose-600 text-white text-[10px] font-black rounded-full border-2 border-white dark:border-slate-900 flex items-center justify-center shadow tabular-nums">
                                        {allNotifications.length}
                                    </span>
                                )}
                            </button>

                            <AnimatePresence>
                                {notifOpen && (
                                    <Motion.div
                                        {...popoverMotion}
                                        className="fixed sm:absolute right-3 sm:right-0 top-[62px] sm:top-full sm:mt-2 w-[calc(100vw-1.5rem)] sm:w-80 bg-[var(--coui-surface-glass-strong)] dark:bg-[#0d1726]/95 backdrop-blur-2xl rounded-[var(--coui-radius-md)] shadow-[var(--coui-shadow-float)] border border-[var(--coui-border-rim)] overflow-hidden z-[200]"
                                    >
                                        <div className="px-4 py-3 border-b border-[var(--coui-border-subtle)] flex justify-between items-center bg-[var(--coui-surface-muted)]">
                                            <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                                                <Bell size={14} className="text-[#0b63c7] dark:text-sky-400" />
                                                Notifikasi
                                            </h3>
                                            {allNotifications.length > 0 && (
                                                <StatusBadge tone="rose" size="xs">
                                                    {allNotifications.length} Baru
                                                </StatusBadge>
                                            )}
                                        </div>
                                        <div className="max-h-[60vh] overflow-y-auto custom-scrollbar">
                                            {allNotifications.length === 0 ? (
                                                <div className="p-8 text-center text-slate-500 dark:text-slate-400 flex flex-col items-center">
                                                    <BellOff size={28} className="opacity-35 mb-2" />
                                                    <p className="text-xs font-bold uppercase tracking-widest">Aman Terkendali</p>
                                                </div>
                                            ) : (
                                                <div className="divide-y divide-[var(--coui-border-subtle)]">
                                                    {allNotifications.map((n) => (
                                                        <button
                                                            key={n.id}
                                                            type="button"
                                                            onClick={() => {
                                                                if (n.isUpdate) {
                                                                    handleNav('settings', { tab: 'system' });
                                                                    localStorage.setItem('pos_last_seen_commit', n.id.replace('update-', ''));
                                                                    onClearUpdate?.();
                                                                } else if (n.id.startsWith('p-')) handleNav('inventory');
                                                                else if (n.id.startsWith('m-')) handleNav('stok-bahan');
                                                                else if (n.id.startsWith('t-')) handleNav('spk-list');
                                                                else if (n.id.startsWith('s-')) handleNav('service');
                                                            }}
                                                            className="w-full text-left p-3.5 hover:bg-[var(--coui-surface-muted)] transition-colors cursor-pointer group"
                                                        >
                                                            <p
                                                                className={`text-[10px] font-black uppercase tracking-widest mb-1 ${
                                                                    n.type === 'danger'
                                                                        ? 'text-rose-600 dark:text-rose-400'
                                                                        : n.type === 'warning'
                                                                            ? 'text-amber-600 dark:text-amber-400'
                                                                            : 'text-[#0b63c7] dark:text-sky-400'
                                                                }`}
                                                            >
                                                                {n.title}
                                                            </p>
                                                            <p className="text-xs text-slate-700 dark:text-slate-200 font-semibold leading-snug">
                                                                {n.message}
                                                            </p>
                                                            <div className="mt-1.5 flex items-center gap-1 text-[10px] font-bold text-[#0b63c7] dark:text-sky-400 opacity-80 group-hover:opacity-100">
                                                                <span>Lihat Detail</span>
                                                                <Search size={10} />
                                                            </div>
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </Motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        <div className="h-5 w-px bg-[var(--coui-border-subtle)] hidden sm:block" />

                        {/* User Profile Dropdown */}
                        <div className="relative" ref={profileRef}>
                            <button
                                type="button"
                                onClick={() => setProfileOpen((prev) => !prev)}
                                aria-expanded={profileOpen}
                                aria-label="Menu Profil Pengguna"
                                className="flex items-center gap-2 cursor-pointer group py-1 pl-1 pr-1.5 rounded-full hover:bg-[var(--coui-surface-muted)] transition-colors"
                            >
                                <div className="text-right hidden xl:block">
                                    <p className="text-xs font-bold leading-none text-slate-900 dark:text-white group-hover:text-[#0b63c7] dark:group-hover:text-sky-300 transition-colors">
                                        {user?.name || user?.username || 'Admin User'}
                                    </p>
                                    <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider mt-0.5">
                                        {user?.role || 'Pemilik'}
                                    </p>
                                </div>
                                <div className="size-8 rounded-full bg-gradient-to-br from-[#137fec] to-[#0284c7] flex items-center justify-center text-white font-bold text-xs ring-2 ring-blue-500/20 group-hover:ring-blue-500/40 transition-all shadow-sm">
                                    {user?.name
                                        ? user.name
                                            .split(' ')
                                            .map((n) => n[0])
                                            .join('')
                                            .slice(0, 2)
                                            .toUpperCase()
                                        : user?.username?.substring(0, 2).toUpperCase() || 'AU'}
                                </div>
                                <ChevronDown
                                    size={14}
                                    className={`text-slate-500 dark:text-slate-400 transition-transform duration-200 ${profileOpen ? 'rotate-180' : ''}`}
                                />
                            </button>

                            <AnimatePresence>
                                {profileOpen && (
                                    <Motion.div
                                        {...popoverMotion}
                                        className="fixed sm:absolute right-3 sm:right-0 top-[62px] sm:top-full sm:mt-2 w-[calc(100vw-1.5rem)] max-w-[280px] sm:w-64 bg-[var(--coui-surface-glass-strong)] dark:bg-[#0d1726]/95 backdrop-blur-2xl rounded-[var(--coui-radius-md)] shadow-[var(--coui-shadow-float)] border border-[var(--coui-border-rim)] py-2 z-[200]"
                                    >
                                        <div className="px-4 py-2.5 border-b border-[var(--coui-border-subtle)]">
                                            <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                                {user?.name || user?.username || 'Admin User'}
                                            </p>
                                            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                                {user?.role || 'Administrator'}
                                            </p>
                                        </div>

                                        <div className="px-3 py-2 border-b border-[var(--coui-border-subtle)]">
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 px-1">
                                                Tema Tampilan
                                            </p>
                                            <FluidPill
                                                size="sm"
                                                fullWidth
                                                layoutId="profile-theme-pill"
                                                value={themeMode}
                                                onChange={setTheme}
                                                options={themeOptions}
                                                ariaLabel="Pilih Tema Tampilan"
                                            />
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => handleNav('settings', { tab: 'users' })}
                                            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-[var(--coui-surface-muted)] hover:text-[#0b63c7] dark:hover:text-sky-300 transition-colors cursor-pointer"
                                        >
                                            <User size={16} />
                                            <span>Profil Saya</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleNav('settings', { tab: 'users', action: 'change-password' })}
                                            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-[var(--coui-surface-muted)] hover:text-[#0b63c7] dark:hover:text-sky-300 transition-colors cursor-pointer"
                                        >
                                            <KeyRound size={16} />
                                            <span>Ganti Kata Sandi</span>
                                        </button>
                                        {isAdminOrPemilik && (
                                            <button
                                                type="button"
                                                onClick={() => handleNav('settings')}
                                                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-[var(--coui-surface-muted)] hover:text-[#0b63c7] dark:hover:text-sky-300 transition-colors cursor-pointer"
                                            >
                                                <Settings size={16} />
                                                <span>Pengaturan Sistem</span>
                                            </button>
                                        )}

                                        <div className="my-1.5 border-t border-[var(--coui-border-subtle)]" />

                                        <button
                                            type="button"
                                            onClick={() => {
                                                setProfileOpen(false);
                                                setShowLogoutModal(true);
                                            }}
                                            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                        >
                                            <LogOut size={16} />
                                            <span>Logout / Keluar</span>
                                        </button>
                                    </Motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>
                </div>

                {/* Mobile Slide-Down Accordion Drawer */}
                <AnimatePresence>
                    {mobileOpen && (
                        <Motion.div
                            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
                            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                            transition={{ duration: prefersReduced ? 0.01 : 0.2 }}
                            className="lg:hidden bg-[var(--coui-surface-glass-strong)] dark:bg-[#0d1726]/95 backdrop-blur-2xl border-b border-[var(--coui-border-rim)] shadow-[var(--coui-shadow-float)] overflow-hidden"
                        >
                            <div className="max-h-[calc(100dvh-4rem)] overflow-y-auto p-4 space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--coui-border-subtle)] sm:hidden">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <FluidPill
                                            size="sm"
                                            tone={dbTone}
                                            pulse={dbStatus !== 'connected'}
                                            icon={<Database size={12} />}
                                            label={dbLabel}
                                        />
                                        <FluidPill
                                            size="sm"
                                            tone={syncPill.tone}
                                            pulse={syncPill.pulse}
                                            icon={syncPill.icon}
                                            label={syncPill.label}
                                            onClick={syncPill.onClick}
                                            ariaLabel={syncPill.ariaLabel}
                                            title={syncPill.title}
                                        />
                                    </div>
                                    <FluidPill
                                        size="sm"
                                        tone={activeTheme === 'dark' ? 'blue' : 'amber'}
                                        icon={activeTheme === 'dark' ? <Moon size={12} /> : <Sun size={12} />}
                                        label={activeTheme === 'dark' ? 'Gelap' : 'Terang'}
                                        onClick={toggleTheme}
                                    />
                                </div>

                                {visibleGroups.map((group) => {
                                    const isOpen = !!mobileExpanded[group.id];
                                    return (
                                        <div
                                            key={group.id}
                                            className="rounded-[var(--coui-radius-sm)] border border-[var(--coui-border-rim)] overflow-hidden bg-[var(--coui-surface-glass)]"
                                        >
                                            <button
                                                type="button"
                                                onClick={() => toggleMobileGroup(group.id)}
                                                className="w-full flex items-center justify-between px-4 py-2.5 bg-[var(--coui-surface-muted)] text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200 cursor-pointer"
                                            >
                                                <span>{group.title}</span>
                                                <ChevronDown size={15} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                                            </button>
                                            {isOpen && (
                                                <div className="p-2 space-y-1">
                                                    {group.items.map((item) => (
                                                        <div key={item.id}>
                                                            {item.subItems ? (
                                                                <div className="space-y-1 pt-1">
                                                                    <div className="px-3 py-1 text-[10px] font-black uppercase text-slate-500 dark:text-slate-400">
                                                                        {item.label}
                                                                    </div>
                                                                    {item.subItems.map((sub) => (
                                                                        <button
                                                                            key={sub.id}
                                                                            type="button"
                                                                            onClick={() => handleNav(sub.id)}
                                                                            className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-[var(--coui-radius-xs)] text-xs font-medium cursor-pointer ${
                                                                                activePage === sub.id
                                                                                    ? 'bg-blue-600/12 text-[#0b63c7] dark:text-sky-300 font-bold'
                                                                                    : 'text-slate-700 dark:text-slate-200'
                                                                            }`}
                                                                        >
                                                                            {sub.icon}
                                                                            <span>{sub.label}</span>
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleNav(item.id)}
                                                                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[var(--coui-radius-xs)] text-sm font-medium cursor-pointer ${
                                                                        activePage === item.id
                                                                            ? 'bg-blue-600/12 text-[#0b63c7] dark:text-sky-300 font-bold'
                                                                            : 'text-slate-700 dark:text-slate-200'
                                                                    }`}
                                                                >
                                                                    {item.icon}
                                                                    <span>{item.label}</span>
                                                                </button>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </Motion.div>
                    )}
                </AnimatePresence>
            </header>

            <Modal
                isOpen={showLogoutModal}
                onClose={() => setShowLogoutModal(false)}
                title="Konfirmasi Keluar"
                subtitle="Akhiri sesi aktif pada perangkat ini"
                icon={<LogOut size={16} />}
                size="sm"
                footer={
                    <>
                        <Button variant="secondary" onClick={() => setShowLogoutModal(false)}>
                            Batal
                        </Button>
                        <Button variant="danger" icon={<LogOut size={14} />} onClick={handleConfirmLogout}>
                            Ya, Keluar
                        </Button>
                    </>
                }
            >
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    Apakah Anda yakin ingin keluar dari aplikasi ini? Sesi login Anda akan dihentikan dan Anda perlu masuk kembali.
                </p>
            </Modal>
        </>
    );
}
