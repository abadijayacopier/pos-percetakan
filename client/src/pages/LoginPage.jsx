import { useState } from 'react';
import axios from 'axios';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import {
    AlertCircle,
    CheckCircle2,
    Eye,
    EyeOff,
    Globe,
    Lock,
    Moon,
    Printer,
    Server,
    ShieldCheck,
    Store,
    Sun,
    User,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { resolveAssetUrl } from '../utils/assetUrl';
import {
    getServerOrigin,
    isNativeCapacitor,
    normalizeServerUrl,
    setStoredServerUrl,
} from '../utils/serverConfig';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import StatusBadge from '../components/ui/StatusBadge';
import FluidPill from '../components/ui/FluidPill';

export default function LoginPage({ storeSettings, onNavigate, systemInfo }) {
    const { login, registerShop } = useAuth();
    const { activeTheme, toggleTheme } = useTheme();
    const prefersReduced = useReducedMotion();

    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showRegister, setShowRegister] = useState(false);
    const [regForm, setRegForm] = useState({
        shopName: '',
        shopCode: '',
        ownerName: '',
        email: '',
        phone: '',
        username: '',
        password: '',
    });
    const [shopId, setShopId] = useState(() => {
        try {
            return localStorage.getItem('last_shop_id') || '';
        } catch {
            return '';
        }
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const isCapacitor = isNativeCapacitor();
    const [serverUrlInput, setServerUrlInput] = useState(() => getServerOrigin());
    const [showServerConfig, setShowServerConfig] = useState(() => isCapacitor && !getServerOrigin());
    const [serverStatus, setServerStatus] = useState(null); // { ok: boolean, text: string }
    const [testingServer, setTestingServer] = useState(false);

    const isSaaS = Boolean(systemInfo?.isSaaS);
    const logoUrl = resolveAssetUrl(storeSettings?.logo);
    const storeName = storeSettings?.name || 'ABADI JAYA';
    const [firstName, ...restName] = storeName.split(' ');

    const handleSaveServerUrl = async () => {
        const normalized = normalizeServerUrl(serverUrlInput);
        if (!normalized) {
            setStoredServerUrl('');
            setServerUrlInput('');
            setServerStatus({
                ok: !isCapacitor,
                text: isCapacitor
                    ? 'URL Server wajib diisi pada aplikasi Android.'
                    : 'Kembali ke mode server default (otomatis).',
            });
            return;
        }

        setTestingServer(true);
        setServerStatus(null);
        setStoredServerUrl(normalized);
        setServerUrlInput(normalized);

        try {
            const res = await axios.get(`${normalized}/api/health/ping`, { timeout: 6000 });
            if (res.status === 200) {
                setServerStatus({ ok: true, text: `Terhubung ke ${normalized}` });
                window.dispatchEvent(new CustomEvent('sync-branding'));
            } else {
                setServerStatus({ ok: false, text: `Server merespons status ${res.status}.` });
            }
        } catch {
            setServerStatus({
                ok: false,
                text: `URL disimpan (${normalized}), tetapi server belum dapat dijangkau. Cek Wi-Fi/IP/HTTPS.`,
            });
        } finally {
            setTestingServer(false);
        }
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        setError('');
        if (isCapacitor && !getServerOrigin()) {
            setShowServerConfig(true);
            setError('Atur dan simpan URL Server terlebih dahulu sebelum login.');
            return;
        }
        if (!username.trim() || !password) {
            setError('Username dan kata sandi harus diisi.');
            return;
        }
        if (isSaaS && !shopId.trim()) {
            setError('Identitas Toko (Shop ID) harus diisi untuk mode multi-toko.');
            return;
        }
        setLoading(true);
        try {
            const result = await login(username.trim(), password, shopId.trim() || undefined);
            if (!result.success) {
                setError(result.message || 'Username atau kata sandi salah.');
            }
        } catch {
            setError('Terjadi kesalahan pada sistem. Silakan coba lagi.');
        } finally {
            setLoading(false);
        }
    };

    const handleRegisterShop = async (e) => {
        e.preventDefault();
        setError('');
        if (isCapacitor && !getServerOrigin()) {
            setShowServerConfig(true);
            setError('Atur dan simpan URL Server terlebih dahulu.');
            return;
        }
        if (!regForm.shopName.trim() || !regForm.ownerName.trim() || !regForm.email.trim() || !regForm.username.trim() || !regForm.password) {
            setError('Lengkapi seluruh data pendaftaran toko.');
            return;
        }
        setLoading(true);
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
            const result = await registerShop(payload);
            if (!result.success) {
                setError(result.message || 'Gagal mendaftarkan toko.');
            }
        } catch {
            setError('Terjadi kesalahan saat mendaftarkan toko.');
        } finally {
            setLoading(false);
        }
    };

    const inputClass =
        'w-full h-11 bg-[var(--coui-surface-muted)] border border-[var(--coui-border-rim)] rounded-[var(--coui-radius-sm)] pl-10 pr-3.5 text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500 outline-none transition-colors';

    return (
        <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-x-hidden">
            {/* Ambient COUI17 Sapphire Halo */}
            <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-0 overflow-hidden"
            >
                <div className="absolute -top-32 -right-24 size-96 rounded-full bg-sky-500/12 blur-3xl" />
                <div className="absolute -bottom-32 -left-24 size-96 rounded-full bg-blue-600/10 blur-3xl" />
            </div>

            {/* Top-right compact server & theme switcher */}
            <div
                style={{ top: 'max(env(safe-area-inset-top, 0px), 16px)' }}
                className="fixed right-4 z-20 flex items-center gap-2"
            >
                <FluidPill
                    size="sm"
                    tone={getServerOrigin() ? 'emerald' : 'slate'}
                    icon={<Server size={13} />}
                    label="Server"
                    onClick={() => setShowServerConfig((prev) => !prev)}
                    ariaLabel="Pengaturan URL Server"
                />
                <FluidPill
                    size="sm"
                    tone={activeTheme === 'dark' ? 'blue' : 'amber'}
                    icon={activeTheme === 'dark' ? <Moon size={13} /> : <Sun size={13} />}
                    label={activeTheme === 'dark' ? 'Gelap' : 'Terang'}
                    onClick={toggleTheme}
                    ariaLabel="Ganti Tema Tampilan"
                />
            </div>

            <Motion.div
                initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                animate={prefersReduced ? undefined : { opacity: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                className="w-full max-w-md space-y-5 relative z-10 my-10"
            >
                <Card
                    variant="glass"
                    noPadding
                    className="rounded-[var(--coui-radius-lg)] shadow-[var(--coui-shadow-float)]"
                >
                    <div className="h-1 w-full bg-gradient-to-r from-[#0b4a8b] via-[#137fec] to-sky-400" />
                    <div className="p-6 sm:p-8">
                        <div className="flex flex-col items-center mb-6 text-center">
                            <div className="size-16 p-2.5 rounded-[var(--coui-radius-md)] bg-[var(--coui-surface-elevated)] border border-[var(--coui-border-rim)] shadow-[var(--coui-shadow-glass)] text-[#0b63c7] dark:text-sky-400 mb-3.5 flex items-center justify-center overflow-hidden">
                                {logoUrl ? (
                                    <img
                                        src={logoUrl}
                                        className="max-w-full max-h-full object-contain rounded-lg"
                                        alt="Logo Toko"
                                    />
                                ) : (
                                    <Printer size={28} aria-hidden="true" />
                                )}
                            </div>
                            <StatusBadge tone="blue" size="xs" dot className="mb-2">
                                {isSaaS ? 'Multi-Tenant Cloud POS' : 'Portal Kasir & Operasional'}
                            </StatusBadge>
                            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight uppercase">
                                {firstName}{' '}
                                {restName.length > 0 && (
                                    <span className="text-[#0b63c7] dark:text-sky-400">{restName.join(' ')}</span>
                                )}
                            </h1>
                            <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-1">
                                Sistem Manajemen Percetakan, ATK & Kasir
                            </p>
                        </div>

                        {showServerConfig && (
                            <div className="mb-4 p-3.5 rounded-[var(--coui-radius-sm)] bg-[var(--coui-surface-muted)] border border-[var(--coui-border-rim)] space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                    <label
                                        htmlFor="login-server-url"
                                        className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider"
                                    >
                                        <Server size={13} aria-hidden="true" />
                                        URL Server Backend
                                    </label>
                                    {!isCapacitor && (
                                        <button
                                            type="button"
                                            onClick={() => setShowServerConfig(false)}
                                            className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                                        >
                                            Tutup
                                        </button>
                                    )}
                                </div>
                                <input
                                    id="login-server-url"
                                    type="url"
                                    value={serverUrlInput}
                                    onChange={(e) => setServerUrlInput(e.target.value)}
                                    placeholder="https://pos.domain.com atau http://192.168.1.10:5001"
                                    autoCapitalize="none"
                                    autoCorrect="off"
                                    spellCheck={false}
                                    className="w-full h-11 bg-white/80 dark:bg-slate-900/70 border border-[var(--coui-border-rim)] rounded-[var(--coui-radius-sm)] px-3 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500 outline-none"
                                />
                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        size="sm"
                                        loading={testingServer}
                                        onClick={handleSaveServerUrl}
                                        className="flex-1"
                                    >
                                        {testingServer ? 'Menguji...' : 'Simpan & Tes Koneksi'}
                                    </Button>
                                </div>
                                {serverStatus && (
                                    <div
                                        className={`flex items-start gap-1.5 text-[11px] font-semibold ${
                                            serverStatus.ok
                                                ? 'text-emerald-600 dark:text-emerald-400'
                                                : 'text-amber-600 dark:text-amber-400'
                                        }`}
                                    >
                                        {serverStatus.ok ? (
                                            <CheckCircle2 size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
                                        ) : (
                                            <AlertCircle size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
                                        )}
                                        <span>{serverStatus.text}</span>
                                    </div>
                                )}
                            </div>
                        )}

                        {error && (
                            <div
                                role="alert"
                                className="mb-4 p-3 rounded-[var(--coui-radius-sm)] bg-rose-50/90 dark:bg-rose-950/60 border border-rose-300/80 dark:border-rose-500/35 flex items-center gap-2.5 text-rose-700 dark:text-rose-200 text-xs font-semibold"
                            >
                                <AlertCircle size={16} className="shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                                <span>{error}</span>
                            </div>
                        )}

                        {showRegister ? (
                            <form onSubmit={handleRegisterShop} className="space-y-3">
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                                        Nama Toko
                                    </label>
                                    <input
                                        type="text"
                                        value={regForm.shopName}
                                        onChange={(e) => setRegForm((p) => ({ ...p, shopName: e.target.value }))}
                                        placeholder="Contoh: Percetakan Maju Jaya"
                                        className="w-full h-11 bg-[var(--coui-surface-muted)] border border-[var(--coui-border-rim)] rounded-[var(--coui-radius-sm)] px-3.5 text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/25"
                                    />
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                                            Kode Toko (Opsional)
                                        </label>
                                        <input
                                            type="text"
                                            value={regForm.shopCode}
                                            onChange={(e) => setRegForm((p) => ({ ...p, shopCode: e.target.value }))}
                                            placeholder="maju_jaya"
                                            className="w-full h-11 bg-[var(--coui-surface-muted)] border border-[var(--coui-border-rim)] rounded-[var(--coui-radius-sm)] px-3.5 text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/25"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                                            Nama Pemilik
                                        </label>
                                        <input
                                            type="text"
                                            value={regForm.ownerName}
                                            onChange={(e) => setRegForm((p) => ({ ...p, ownerName: e.target.value }))}
                                            placeholder="Budi Santoso"
                                            className="w-full h-11 bg-[var(--coui-surface-muted)] border border-[var(--coui-border-rim)] rounded-[var(--coui-radius-sm)] px-3.5 text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/25"
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                                            Email
                                        </label>
                                        <input
                                            type="email"
                                            value={regForm.email}
                                            onChange={(e) => setRegForm((p) => ({ ...p, email: e.target.value }))}
                                            placeholder="owner@toko.com"
                                            className="w-full h-11 bg-[var(--coui-surface-muted)] border border-[var(--coui-border-rim)] rounded-[var(--coui-radius-sm)] px-3.5 text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/25"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                                            No. HP / WA
                                        </label>
                                        <input
                                            type="tel"
                                            value={regForm.phone}
                                            onChange={(e) => setRegForm((p) => ({ ...p, phone: e.target.value }))}
                                            placeholder="0812..."
                                            className="w-full h-11 bg-[var(--coui-surface-muted)] border border-[var(--coui-border-rim)] rounded-[var(--coui-radius-sm)] px-3.5 text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/25"
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                                            Username Login
                                        </label>
                                        <input
                                            type="text"
                                            value={regForm.username}
                                            onChange={(e) => setRegForm((p) => ({ ...p, username: e.target.value }))}
                                            placeholder="admin"
                                            className="w-full h-11 bg-[var(--coui-surface-muted)] border border-[var(--coui-border-rim)] rounded-[var(--coui-radius-sm)] px-3.5 text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/25"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                                            Kata Sandi (min. 6)
                                        </label>
                                        <input
                                            type="password"
                                            value={regForm.password}
                                            onChange={(e) => setRegForm((p) => ({ ...p, password: e.target.value }))}
                                            placeholder="••••••"
                                            className="w-full h-11 bg-[var(--coui-surface-muted)] border border-[var(--coui-border-rim)] rounded-[var(--coui-radius-sm)] px-3.5 text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/25"
                                        />
                                    </div>
                                </div>
                                <Button
                                    type="submit"
                                    variant="primary"
                                    size="lg"
                                    loading={loading}
                                    className="w-full mt-2 uppercase tracking-wider text-xs font-bold"
                                >
                                    {loading ? 'Mendaftarkan Toko...' : 'Buat Toko & Masuk'}
                                </Button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setError('');
                                        setShowRegister(false);
                                    }}
                                    className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                                >
                                    Sudah punya toko? Kembali ke Login
                                </button>
                            </form>
                        ) : (
                        <form onSubmit={handleLogin} className="space-y-4">
                            {isSaaS && (
                                <div>
                                    <label
                                        htmlFor="login-shop-id"
                                        className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5"
                                    >
                                        Identitas Toko (Shop ID)
                                    </label>
                                    <div className="relative">
                                        <Store
                                            size={16}
                                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                                            aria-hidden="true"
                                        />
                                        <input
                                            id="login-shop-id"
                                            type="text"
                                            value={shopId}
                                            onChange={(e) => setShopId(e.target.value)}
                                            placeholder="Contoh: abadi-jaya"
                                            autoComplete="organization"
                                            className={inputClass}
                                        />
                                    </div>
                                </div>
                            )}

                            <div>
                                <label
                                    htmlFor="login-username"
                                    className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5"
                                >
                                    Username / ID Pengguna
                                </label>
                                <div className="relative">
                                    <User
                                        size={16}
                                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                                        aria-hidden="true"
                                    />
                                    <input
                                        id="login-username"
                                        type="text"
                                        value={username}
                                        onChange={(e) => setUsername(e.target.value)}
                                        placeholder="Masukkan username"
                                        autoComplete="username"
                                        className={inputClass}
                                    />
                                </div>
                            </div>

                            <div>
                                <label
                                    htmlFor="login-password"
                                    className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5"
                                >
                                    Kata Sandi
                                </label>
                                <div className="relative">
                                    <Lock
                                        size={16}
                                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                                        aria-hidden="true"
                                    />
                                    <input
                                        id="login-password"
                                        type={showPassword ? 'text' : 'password'}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="••••••••"
                                        autoComplete="current-password"
                                        className={`${inputClass} pr-11`}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
                                    >
                                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>
                            </div>

                            <Button
                                type="submit"
                                variant="primary"
                                size="lg"
                                loading={loading}
                                icon={<Lock size={15} />}
                                className="w-full mt-2 uppercase tracking-wider text-xs font-bold"
                            >
                                {loading ? 'Memverifikasi...' : 'Masuk Sistem'}
                            </Button>
                            {isSaaS && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setError('');
                                        setShowRegister(true);
                                    }}
                                    className="w-full py-2 text-xs font-bold text-[#0b63c7] dark:text-sky-400 hover:underline cursor-pointer"
                                >
                                    Belum punya toko? Daftar Toko Baru (Gratis Trial 14 Hari)
                                </button>
                            )}
                        </form>
                        )}
                    </div>
                </Card>

                <div className="flex flex-col items-center gap-2.5 text-center">
                    <div className="flex flex-wrap items-center justify-center gap-2">
                        <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            icon={<Globe size={13} />}
                            onClick={() => onNavigate?.('landing')}
                        >
                            Beranda Toko
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            icon={<ShieldCheck size={13} />}
                            onClick={() => onNavigate?.('superadmin-login')}
                        >
                            Master Portal
                        </Button>
                    </div>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Abadi Jaya POS System • COUI17 Edition
                    </p>
                </div>
            </Motion.div>
        </div>
    );
}
