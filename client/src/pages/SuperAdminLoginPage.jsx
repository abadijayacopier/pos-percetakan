import { useState } from 'react';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import {
    AlertCircle,
    Cpu,
    Eye,
    EyeOff,
    Globe,
    Lock,
    LogIn,
    Moon,
    ShieldCheck,
    Sun,
    User,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import StatusBadge from '../components/ui/StatusBadge';
import FluidPill from '../components/ui/FluidPill';

export default function SuperAdminLoginPage({ onNavigate }) {
    const { superAdminLogin } = useAuth();
    const { activeTheme, toggleTheme } = useTheme();
    const prefersReduced = useReducedMotion();

    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        const res = await superAdminLogin(username.trim(), password);
        if (res.success) {
            onNavigate?.('superadmin-dashboard');
        } else {
            setError(res.message || 'Autentikasi gagal. Periksa kembali kredensial Anda.');
            setLoading(false);
        }
    };

    const inputClass =
        'w-full h-11 bg-[var(--coui-surface-muted)] border border-[var(--coui-border-rim)] rounded-[var(--coui-radius-sm)] pl-10 pr-3.5 text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500 outline-none transition-colors';

    return (
        <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-x-hidden">
            <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
                <div className="absolute -top-28 left-1/4 size-96 rounded-full bg-blue-600/12 blur-3xl" />
                <div className="absolute -bottom-28 right-1/4 size-96 rounded-full bg-emerald-500/8 blur-3xl" />
            </div>

            <div className="fixed top-4 right-4 z-20">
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
                className="max-w-md w-full space-y-5 relative z-10 my-10"
            >
                <div className="text-center space-y-2.5">
                    <div className="inline-flex size-14 bg-gradient-to-br from-[#137fec] to-[#0b4a8b] rounded-[var(--coui-radius-md)] items-center justify-center shadow-[var(--coui-shadow-glow)] border border-white/25">
                        <Cpu size={26} className="text-white" aria-hidden="true" />
                    </div>
                    <div className="flex justify-center">
                        <StatusBadge tone="blue" size="xs" dot icon={<ShieldCheck size={11} />}>
                            Master Control Center
                        </StatusBadge>
                    </div>
                    <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        Platform Admin
                    </h1>
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        Kelola lisensi, tenant toko, dan langganan sistem
                    </p>
                </div>

                <Card
                    variant="glass"
                    noPadding
                    className="rounded-[var(--coui-radius-lg)] shadow-[var(--coui-shadow-float)]"
                >
                    <div className="h-1 w-full bg-gradient-to-r from-[#137fec] via-sky-500 to-emerald-500" />
                    <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-4">
                        {error && (
                            <div
                                role="alert"
                                className="p-3 rounded-[var(--coui-radius-sm)] bg-rose-50/90 dark:bg-rose-950/60 border border-rose-300/80 dark:border-rose-500/35 flex items-center gap-2 text-rose-700 dark:text-rose-200 text-xs font-semibold"
                            >
                                <AlertCircle size={16} className="shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                                <span>{error}</span>
                            </div>
                        )}

                        <div>
                            <label
                                htmlFor="sa-username"
                                className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5"
                            >
                                Admin Username
                            </label>
                            <div className="relative">
                                <User
                                    size={16}
                                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                                    aria-hidden="true"
                                />
                                <input
                                    id="sa-username"
                                    type="text"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    className={inputClass}
                                    placeholder="Username platform admin"
                                    autoComplete="username"
                                    required
                                />
                            </div>
                        </div>

                        <div>
                            <label
                                htmlFor="sa-password"
                                className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5"
                            >
                                Secret Access Key
                            </label>
                            <div className="relative">
                                <Lock
                                    size={16}
                                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                                    aria-hidden="true"
                                />
                                <input
                                    id="sa-password"
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className={`${inputClass} pr-11`}
                                    placeholder="••••••••"
                                    autoComplete="current-password"
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    aria-label={showPassword ? 'Sembunyikan access key' : 'Lihat access key'}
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
                            icon={<ShieldCheck size={16} />}
                            className="w-full uppercase tracking-wider text-xs font-bold"
                        >
                            {loading ? 'Mengautentikasi...' : 'Masuk Dashboard'}
                        </Button>
                    </form>
                </Card>

                <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        icon={<Globe size={13} />}
                        onClick={() => onNavigate?.('landing')}
                    >
                        Kembali ke Beranda
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        icon={<LogIn size={13} />}
                        onClick={() => onNavigate?.('login')}
                    >
                        Login Kasir / Toko
                    </Button>
                </div>
            </Motion.div>
        </div>
    );
}
