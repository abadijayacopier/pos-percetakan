import { motion as Motion, useReducedMotion } from 'framer-motion';
import {
    Cpu,
    CreditCard,
    Home,
    Layers,
    ListOrdered,
    Package,
    Printer,
    ShoppingCart,
    User,
    Users,
    Wrench,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const CANDIDATE_ITEMS = [
    { id: 'dashboard', label: 'Beranda', icon: Home, roles: ['admin', 'pemilik', 'kasir', 'operator', 'desainer', 'teknisi'] },
    { id: 'pos', label: 'Kasir', icon: ShoppingCart, roles: ['admin', 'pemilik', 'kasir'] },
    { id: 'service', label: 'Service', icon: Wrench, roles: ['admin', 'pemilik', 'teknisi'] },
    { id: 'spk-list', label: 'SPK', icon: Layers, roles: ['admin', 'pemilik', 'operator', 'desainer'] },
    { id: 'inventory', label: 'ATK', icon: Package, roles: ['admin', 'pemilik', 'operator'] },
    { id: 'digital-printing', label: 'Cetak', icon: Printer, roles: ['admin', 'pemilik', 'operator', 'desainer'] },
    { id: 'production-queue', label: 'Antrean', icon: ListOrdered, roles: ['admin', 'pemilik', 'operator', 'desainer', 'teknisi'] },
    { id: 'kasir-payment', label: 'Bayar', icon: CreditCard, roles: ['admin', 'pemilik', 'kasir'] },
    { id: 'customers', label: 'Pelanggan', icon: Users, roles: ['admin', 'pemilik', 'kasir'] },
    { id: 'machines', label: 'Mesin', icon: Cpu, roles: ['admin', 'pemilik', 'teknisi'] },
    { id: 'profile', label: 'Profil', icon: User, roles: ['admin', 'pemilik', 'kasir', 'operator', 'desainer', 'teknisi'] },
];

export default function BottomNav({ activePage, onNavigate }) {
    const { user, hasAccess } = useAuth();
    const prefersReduced = useReducedMotion();
    const userRole = user?.role ? String(user.role).toLowerCase() : '';

    const authorized = CANDIDATE_ITEMS.filter((item) => hasAccess(item.roles));
    const homeItem = authorized.find((i) => i.id === 'dashboard');
    const profileItem = authorized.find((i) => i.id === 'profile');
    const middleItems = authorized.filter((i) => i.id !== 'dashboard' && i.id !== 'profile').slice(0, 3);
    const items = [homeItem, ...middleItems, profileItem].filter(Boolean);

    const handlePress = (id) => {
        if (id === 'dashboard') {
            if (userRole === 'desainer') {
                onNavigate('dashboard-desainer');
                return;
            }
            if (userRole === 'teknisi') {
                onNavigate('dashboard-teknisi');
                return;
            }
        }
        onNavigate(id);
    };

    return (
        <nav
            aria-label="Navigasi Bawah"
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 8px)' }}
            className="md:hidden print:hidden fixed bottom-3 left-3 right-3 z-[90] px-2 pt-1.5 rounded-full bg-[var(--coui-surface-glass-strong)] backdrop-blur-2xl border border-[var(--coui-border-rim)] shadow-[var(--coui-shadow-float)] flex justify-around items-center"
        >
            {items.map((item) => {
                const Icon = item.icon;
                const isActive =
                    item.id === 'profile'
                        ? activePage === 'settings'
                        : item.id === 'dashboard'
                            ? activePage === 'dashboard' || activePage === 'dashboard-desainer' || activePage === 'dashboard-teknisi'
                            : activePage === item.id;

                return (
                    <button
                        key={item.id}
                        type="button"
                        aria-label={item.label}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => handlePress(item.id)}
                        className={`relative flex-1 min-h-[48px] py-1.5 px-1 rounded-full flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer select-none ${
                            isActive
                                ? 'text-[#0b63c7] dark:text-sky-300'
                                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                        {isActive && (
                            <Motion.span
                                layoutId="coui-bottom-nav-indicator"
                                transition={
                                    prefersReduced
                                        ? { duration: 0.01 }
                                        : { type: 'spring', stiffness: 460, damping: 34, mass: 0.8 }
                                }
                                className="absolute inset-0.5 rounded-full bg-blue-500/12 dark:bg-sky-500/18 border border-blue-400/30 dark:border-sky-400/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
                                aria-hidden="true"
                            />
                        )}
                        <span className="relative z-10 inline-flex items-center justify-center">
                            <Icon size={18} strokeWidth={isActive ? 2.4 : 2} aria-hidden="true" />
                        </span>
                        <span className={`relative z-10 text-[10px] leading-none truncate max-w-full ${isActive ? 'font-extrabold' : 'font-semibold opacity-80'}`}>
                            {item.label}
                        </span>
                    </button>
                );
            })}
        </nav>
    );
}
