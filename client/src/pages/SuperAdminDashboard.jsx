import { useState, useEffect, useCallback, useMemo } from 'react';
import {
    Building2,
    CheckCircle2,
    CreditCard,
    Globe,
    MoreVertical,
    Power,
    RefreshCw,
    Shield,
    Sun,
    Moon,
    Users,
    Zap,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import PageHeader from '../components/ui/PageHeader';
import StatStrip from '../components/ui/StatStrip';
import Card from '../components/ui/Card';
import DataToolbar from '../components/ui/DataToolbar';
import ViewModeToggle from '../components/ui/ViewModeToggle';
import StatusBadge from '../components/ui/StatusBadge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import LoadingState from '../components/ui/LoadingState';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import FluidPill from '../components/ui/FluidPill';

const STATUS_TONE_MAP = {
    active: 'emerald',
    expired: 'rose',
    trial: 'amber',
    pending: 'blue',
};

const PLAN_TONE_MAP = {
    basic: 'slate',
    pro: 'blue',
    ultra: 'emerald',
};

const DURATION_OPTIONS = [
    { value: 1, label: '1 Bulan' },
    { value: 3, label: '3 Bulan' },
    { value: 6, label: '6 Bulan' },
    { value: 12, label: '12 Bulan' },
];

const PLAN_OPTIONS = [
    { value: 'basic', label: 'Basic' },
    { value: 'pro', label: 'Pro' },
    { value: 'ultra', label: 'Ultra' },
];

export default function SuperAdminDashboard({ onNavigate }) {
    const { logout } = useAuth();
    const { activeTheme, toggleTheme } = useTheme();

    const [shops, setShops] = useState([]);
    const [stats, setStats] = useState({ totalShops: 0, activeShops: 0, pendingPayments: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [viewMode, setViewMode] = useState('card');

    const [selectedShop, setSelectedShop] = useState(null);
    const [planInput, setPlanInput] = useState('pro');
    const [durationInput, setDurationInput] = useState(1);
    const [actionLoading, setActionLoading] = useState(false);
    const [feedback, setFeedback] = useState(null);

    const fetchData = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [shopsRes, statsRes] = await Promise.all([
                api.get('/super-admin/shops'),
                api.get('/super-admin/stats'),
            ]);
            setShops(Array.isArray(shopsRes.data) ? shopsRes.data : []);
            setStats(statsRes.data || { totalShops: 0, activeShops: 0, pendingPayments: 0 });
        } catch (err) {
            console.error('Failed to fetch superadmin data:', err);
            setError(err.response?.data?.message || 'Gagal memuat daftar tenant dan statistik platform.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const openManageModal = (shop) => {
        setSelectedShop(shop);
        setPlanInput(shop.subscription_plan || 'pro');
        setDurationInput(1);
    };

    const handleAction = async (shopId, action, data = {}) => {
        setActionLoading(true);
        setFeedback(null);
        try {
            await api.post(`/super-admin/shops/${shopId}/${action}`, data);
            await fetchData();
            setFeedback({
                tone: 'emerald',
                message:
                    action === 'activate'
                        ? `Tenant #${shopId} berhasil diaktifkan (${data.plan || 'pro'}, ${data.durationMonths || 1} bulan).`
                        : `Tenant #${shopId} berhasil disuspend.`,
            });
            setSelectedShop(null);
        } catch (err) {
            setFeedback({
                tone: 'rose',
                message: err.response?.data?.message || `Gagal menjalankan aksi ${action}.`,
            });
        } finally {
            setActionLoading(false);
        }
    };

    const handleLogout = () => {
        logout();
        onNavigate?.('login');
    };

    const filteredShops = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        if (!q) return shops;
        return shops.filter(
            (s) =>
                String(s.shop_name || '').toLowerCase().includes(q) ||
                String(s.owner_email || '').toLowerCase().includes(q) ||
                String(s.subdomain || '').toLowerCase().includes(q)
        );
    }, [shops, searchTerm]);

    const statItems = [
        {
            key: 'total',
            label: 'Total Tenant Terdaftar',
            value: stats.totalShops ?? 0,
            icon: <Users size={18} />,
            tone: 'blue',
        },
        {
            key: 'active',
            label: 'Langganan Aktif',
            value: stats.activeShops ?? 0,
            icon: <Zap size={18} />,
            tone: 'emerald',
        },
        {
            key: 'pending',
            label: 'Pembayaran Tertunda',
            value: stats.pendingPayments ?? 0,
            icon: <CreditCard size={18} />,
            tone: 'sky',
        },
    ];

    const formatExpiry = (dateValue) => {
        if (!dateValue) return 'Tanpa Batas';
        try {
            return new Date(dateValue).toLocaleDateString('id-ID', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
            });
        } catch {
            return '-';
        }
    };

    return (
        <div className="min-h-[100dvh] w-full p-4 sm:p-6">
            <div className="max-w-[1600px] mx-auto space-y-5">
                <PageHeader
                    icon={<Shield size={20} />}
                    title="Platform Control"
                    subtitle="Super Admin Hub • Manajemen Tenant & Lisensi SaaS"
                    badge="Master Portal"
                    actions={
                        <>
                            <FluidPill
                                size="sm"
                                tone={activeTheme === 'dark' ? 'blue' : 'amber'}
                                icon={activeTheme === 'dark' ? <Moon size={13} /> : <Sun size={13} />}
                                label={activeTheme === 'dark' ? 'Gelap' : 'Terang'}
                                onClick={toggleTheme}
                                ariaLabel="Ganti Tema"
                            />
                            <Button
                                variant="secondary"
                                size="sm"
                                icon={<Globe size={14} />}
                                onClick={() => onNavigate?.('landing')}
                            >
                                Beranda
                            </Button>
                            <Button
                                variant="secondary"
                                size="sm"
                                icon={<RefreshCw size={14} className={loading ? 'animate-spin' : ''} />}
                                onClick={fetchData}
                                disabled={loading}
                            >
                                Muat Ulang
                            </Button>
                            <Button
                                variant="danger"
                                size="sm"
                                icon={<Power size={14} />}
                                onClick={handleLogout}
                            >
                                Keluar
                            </Button>
                        </>
                    }
                />

                {feedback && (
                    <div
                        role="status"
                        className={`p-3.5 rounded-[var(--coui-radius-md)] border backdrop-blur-xl flex items-center justify-between gap-3 text-xs font-semibold ${
                            feedback.tone === 'emerald'
                                ? 'bg-emerald-50/90 dark:bg-emerald-950/55 border-emerald-300/80 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
                                : 'bg-rose-50/90 dark:bg-rose-950/55 border-rose-300/80 dark:border-rose-500/35 text-rose-800 dark:text-rose-200'
                        }`}
                    >
                        <div className="flex items-center gap-2">
                            <CheckCircle2 size={16} className="shrink-0" />
                            <span>{feedback.message}</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setFeedback(null)}
                            className="text-xs font-bold underline cursor-pointer shrink-0"
                        >
                            Tutup
                        </button>
                    </div>
                )}

                <StatStrip items={statItems} columns={3} />

                {error && <ErrorState message={error} onRetry={fetchData} />}

                <Card
                    title="Daftar Tenant Terkelola"
                    subtitle={`${filteredShops.length} dari ${shops.length} toko`}
                    noPadding
                    headerRight={<ViewModeToggle viewMode={viewMode} onChange={setViewMode} />}
                >
                    <DataToolbar
                        search={searchTerm}
                        onSearchChange={setSearchTerm}
                        searchPlaceholder="Cari nama toko, subdomain, atau email..."
                    />

                    {loading ? (
                        <div className="p-4">
                            <LoadingState variant="skeleton" rows={4} message="Memuat daftar tenant..." />
                        </div>
                    ) : filteredShops.length === 0 ? (
                        <EmptyState
                            icon={<Building2 size={22} />}
                            title="Tenant Tidak Ditemukan"
                            description={
                                searchTerm
                                    ? 'Tidak ada tenant yang cocok dengan kata kunci pencarian Anda.'
                                    : 'Belum ada tenant toko yang terdaftar di platform ini.'
                            }
                            actionLabel={searchTerm ? 'Reset Pencarian' : undefined}
                            onAction={searchTerm ? () => setSearchTerm('') : undefined}
                        />
                    ) : viewMode === 'card' ? (
                        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                            {filteredShops.map((shop) => (
                                <Card
                                    key={shop.id}
                                    interactive
                                    noPadding
                                    className="bg-[var(--coui-surface-elevated)]"
                                >
                                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                                        <div className="space-y-2.5">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <div className="size-9 rounded-[var(--coui-radius-xs)] bg-blue-500/12 border border-blue-500/25 flex items-center justify-center font-bold text-xs text-[#0b63c7] dark:text-sky-300 tabular-nums shrink-0">
                                                        #{shop.id}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                                            {shop.shop_name}
                                                        </p>
                                                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                                                            @{shop.subdomain || 'default'}
                                                        </p>
                                                    </div>
                                                </div>
                                                <StatusBadge
                                                    tone={PLAN_TONE_MAP[shop.subscription_plan] || 'slate'}
                                                    size="xs"
                                                >
                                                    {shop.subscription_plan || 'basic'}
                                                </StatusBadge>
                                            </div>

                                            <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                                                {shop.owner_email || 'Email tidak tersedia'}
                                            </p>

                                            <div className="pt-2 border-t border-[var(--coui-border-subtle)] flex items-center justify-between gap-2">
                                                <StatusBadge
                                                    tone={STATUS_TONE_MAP[shop.subscription_status] || 'blue'}
                                                    size="xs"
                                                    dot
                                                >
                                                    {shop.subscription_status || 'pending'}
                                                </StatusBadge>
                                                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                                                    {formatExpiry(shop.expiry_date)}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="pt-2.5 border-t border-[var(--coui-border-subtle)] flex items-center justify-end gap-1.5">
                                            <Button
                                                variant="soft"
                                                size="sm"
                                                icon={<Zap size={13} />}
                                                onClick={() => handleAction(shop.id, 'activate', { plan: 'pro', durationMonths: 1 })}
                                                disabled={actionLoading}
                                                title="Aktivasi Cepat Pro 1 Bulan"
                                            >
                                                Aktivasi
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                icon={<Power size={13} className="text-rose-600 dark:text-rose-400" />}
                                                onClick={() => handleAction(shop.id, 'suspend')}
                                                disabled={actionLoading}
                                                title="Suspend Toko"
                                                aria-label={`Suspend ${shop.shop_name}`}
                                            />
                                            <Button
                                                variant="secondary"
                                                size="sm"
                                                icon={<MoreVertical size={13} />}
                                                onClick={() => openManageModal(shop)}
                                                title="Kelola Detail Tenant"
                                                aria-label={`Kelola ${shop.shop_name}`}
                                            />
                                        </div>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-[var(--coui-surface-muted)] text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 border-b border-[var(--coui-border-subtle)]">
                                        <th className="py-3 px-4">Tenant</th>
                                        <th className="py-3 px-4">Pemilik</th>
                                        <th className="py-3 px-4">Paket</th>
                                        <th className="py-3 px-4">Status</th>
                                        <th className="py-3 px-4">Masa Berlaku</th>
                                        <th className="py-3 px-4 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[var(--coui-border-subtle)]">
                                    {filteredShops.map((shop) => (
                                        <tr key={shop.id} className="hover:bg-[var(--coui-surface-muted)] transition-colors">
                                            <td className="py-3 px-4">
                                                <div className="flex items-center gap-2.5">
                                                    <div className="size-8 rounded-[var(--coui-radius-xs)] bg-blue-500/12 border border-blue-500/25 flex items-center justify-center font-bold text-xs text-[#0b63c7] dark:text-sky-300 tabular-nums">
                                                        #{shop.id}
                                                    </div>
                                                    <div>
                                                        <p className="text-xs font-bold text-slate-900 dark:text-white">{shop.shop_name}</p>
                                                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                                            @{shop.subdomain || 'default'}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                                                {shop.owner_email || '-'}
                                            </td>
                                            <td className="py-3 px-4">
                                                <StatusBadge tone={PLAN_TONE_MAP[shop.subscription_plan] || 'slate'} size="xs">
                                                    {shop.subscription_plan || 'basic'}
                                                </StatusBadge>
                                            </td>
                                            <td className="py-3 px-4">
                                                <StatusBadge
                                                    tone={STATUS_TONE_MAP[shop.subscription_status] || 'blue'}
                                                    size="xs"
                                                    dot
                                                >
                                                    {shop.subscription_status || 'pending'}
                                                </StatusBadge>
                                            </td>
                                            <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                                                {formatExpiry(shop.expiry_date)}
                                            </td>
                                            <td className="py-3 px-4 text-right">
                                                <div className="inline-flex items-center justify-end gap-1.5">
                                                    <Button
                                                        variant="soft"
                                                        size="sm"
                                                        icon={<Zap size={13} />}
                                                        onClick={() =>
                                                            handleAction(shop.id, 'activate', { plan: 'pro', durationMonths: 1 })
                                                        }
                                                        disabled={actionLoading}
                                                        title="Aktivasi 1 Bulan"
                                                    />
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        icon={<Power size={13} className="text-rose-600 dark:text-rose-400" />}
                                                        onClick={() => handleAction(shop.id, 'suspend')}
                                                        disabled={actionLoading}
                                                        title="Suspend Toko"
                                                    />
                                                    <Button
                                                        variant="secondary"
                                                        size="sm"
                                                        icon={<MoreVertical size={13} />}
                                                        onClick={() => openManageModal(shop)}
                                                        title="Kelola Tenant"
                                                    />
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </Card>

                <div className="flex flex-wrap justify-between items-center text-[11px] font-medium text-slate-500 dark:text-slate-400 pt-2">
                    <p>Abadi Jaya Platform Master • 2026</p>
                    <p>Status Sistem: Optimal • pos_system_master</p>
                </div>
            </div>

            {/* Tenant Management Modal */}
            <Modal
                isOpen={Boolean(selectedShop)}
                onClose={() => setSelectedShop(null)}
                title={selectedShop?.shop_name || 'Kelola Tenant'}
                subtitle={selectedShop ? `ID #${selectedShop.id} • @${selectedShop.subdomain || 'default'}` : ''}
                badge={selectedShop?.subscription_status}
                icon={<Building2 size={16} />}
                size="md"
                footer={
                    selectedShop && (
                        <>
                            <Button
                                variant="danger"
                                size="sm"
                                icon={<Power size={13} />}
                                loading={actionLoading}
                                onClick={() => handleAction(selectedShop.id, 'suspend')}
                            >
                                Suspend Toko
                            </Button>
                            <Button
                                variant="primary"
                                size="sm"
                                icon={<Zap size={13} />}
                                loading={actionLoading}
                                onClick={() =>
                                    handleAction(selectedShop.id, 'activate', {
                                        plan: planInput,
                                        durationMonths: Number(durationInput),
                                    })
                                }
                            >
                                Aktifkan / Perpanjang
                            </Button>
                        </>
                    )
                }
            >
                {selectedShop && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-[var(--coui-radius-sm)] bg-[var(--coui-surface-muted)] border border-[var(--coui-border-subtle)] text-xs">
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    Email Pemilik
                                </p>
                                <p className="font-semibold text-slate-900 dark:text-white mt-0.5 break-all">
                                    {selectedShop.owner_email || '-'}
                                </p>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    Database Tenant
                                </p>
                                <p className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 break-all">
                                    {selectedShop.db_name || '-'}
                                </p>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    Masa Berlaku Saat Ini
                                </p>
                                <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                                    {formatExpiry(selectedShop.expiry_date)}
                                </p>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    Batas Perangkat / HWID
                                </p>
                                <p className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                                    {selectedShop.max_devices || 1} perangkat
                                    {selectedShop.hwid_lock ? ` • ${selectedShop.hwid_lock}` : ''}
                                </p>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
                                    Pilih Paket Langganan
                                </p>
                                <FluidPill
                                    size="sm"
                                    fullWidth
                                    layoutId="tenant-plan-pill"
                                    value={planInput}
                                    onChange={setPlanInput}
                                    options={PLAN_OPTIONS}
                                    ariaLabel="Pilih Paket Langganan"
                                />
                            </div>

                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
                                    Durasi Perpanjangan
                                </p>
                                <FluidPill
                                    size="sm"
                                    fullWidth
                                    layoutId="tenant-duration-pill"
                                    value={durationInput}
                                    onChange={setDurationInput}
                                    options={DURATION_OPTIONS}
                                    ariaLabel="Pilih Durasi Perpanjangan"
                                />
                            </div>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}
