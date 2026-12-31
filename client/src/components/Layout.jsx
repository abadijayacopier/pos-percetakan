import { useState, useEffect, useMemo } from 'react';
import { Info } from 'lucide-react';
import TopNav from './TopNav';
import BottomNav from './BottomNav';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import useOfflineSync from '../hooks/useOfflineSync';
import { isNativeCapacitor } from '../utils/serverConfig';

export default function Layout({ activePage, onNavigate, children, isFullscreen, storeSettings }) {
    const { user } = useAuth();
    const [notifications, setNotifications] = useState([]);
    const [dbStatus, setDbStatus] = useState('checking');
    const [updateInfo, setUpdateInfo] = useState(null);
    const [trialInfo, setTrialInfo] = useState(null);

    const userRole = user?.role ? String(user.role).toLowerCase() : '';
    const isTenantUser = Boolean(user && !user.isPlatformAdmin && userRole !== 'superadmin');
    const isAdminOrPemilik = isTenantUser && (userRole === 'admin' || userRole === 'pemilik' || userRole === 'owner');
    const offlineSync = useOfflineSync({ enabled: isTenantUser });

    // Fetch Notifications (Low Stock, New Tasks, New Services) for tenant users only
    useEffect(() => {
        if (!isTenantUser) {
            return undefined;
        }
        let isMounted = true;
        const fetchNotifs = async () => {
            try {
                const [prodRes, matRes, taskRes, srvRes] = await Promise.all([
                    api.get('/products').catch(() => ({ data: [] })),
                    api.get('/materials').catch(() => ({ data: [] })),
                    api.get('/dp-tasks').catch(() => ({ data: [] })),
                    api.get('/service').catch(() => ({ data: [] })),
                ]);
                if (!isMounted) return;

                const prods = Array.isArray(prodRes.data) ? prodRes.data : [];
                const mats = Array.isArray(matRes.data) ? matRes.data : [];
                const tasks = Array.isArray(taskRes.data) ? taskRes.data : [];
                const services = Array.isArray(srvRes.data) ? srvRes.data : [];
                const alerts = [];

                prods.forEach((p) => {
                    if (p.stock <= (p.minStock || 0) && (p.minStock || 0) > 0) {
                        alerts.push({
                            id: `p-${p.id}`,
                            title: 'Stok ATK Menipis',
                            message: `${p.name} tersisa ${p.stock} ${p.unit || 'pcs'}`,
                            type: 'warning',
                        });
                    }
                });
                mats.forEach((m) => {
                    if (m.stok_saat_ini <= (m.stok_minimum || 0) && (m.stok_minimum || 0) > 0) {
                        alerts.push({
                            id: `m-${m.id}`,
                            title: 'Bahan Cetak Hampir Habis',
                            message: `${m.nama_bahan} tersisa ${m.stok_saat_ini} ${m.satuan || ''}`,
                            type: 'danger',
                        });
                    }
                });
                tasks
                    .filter((t) => t.status === 'produksi')
                    .forEach((t) => {
                        const custName = t.customerName || t.customer_name || 'Pelanggan';
                        alerts.push({
                            id: `t-${t.id}`,
                            title: 'Tugas Cetak Baru',
                            message: `Pesanan ${custName} sedang menunggu produksi.`,
                            type: 'info',
                        });
                    });
                services
                    .filter((s) => s.status === 'diterima' || s.status === 'Diterima')
                    .forEach((s) => {
                        alerts.push({
                            id: `s-${s.id}`,
                            title: 'Unit Servis Masuk',
                            message: `${s.customerName || 'Pelanggan'}: ${s.machineInfo || 'Unit'} baru diterima.`,
                            type: 'info',
                        });
                    });

                setNotifications(alerts);
            } catch (e) {
                console.error('Failed to fetch notifications', e);
            }
        };
        fetchNotifs();
        const interval = setInterval(fetchNotifs, 30000);
        return () => {
            isMounted = false;
            clearInterval(interval);
        };
    }, [isTenantUser]);

    // Check for System Updates (Admin / Pemilik only — disabled in Capacitor Android builds)
    useEffect(() => {
        if (!isAdminOrPemilik || isNativeCapacitor()) {
            return undefined;
        }
        let isMounted = true;
        const checkUpdate = async () => {
            try {
                const res = await api.get('/settings/check-update');
                if (!isMounted) return;
                const latestSha = res.data?.latestCommit?.sha;
                const lastSeenSha = localStorage.getItem('pos_last_seen_commit');
                if (latestSha && latestSha !== lastSeenSha) {
                    setUpdateInfo(res.data);
                }
            } catch {
                /* abaikan jika offline / gagal */
            }
        };
        checkUpdate();
        return () => {
            isMounted = false;
        };
    }, [isAdminOrPemilik]);

    const allNotifications = useMemo(() => {
        if (!isTenantUser) return [];
        const list = [...notifications];
        if (isAdminOrPemilik && updateInfo?.latestCommit) {
            list.unshift({
                id: `update-${updateInfo.latestCommit.sha}`,
                title: 'Pembaruan Sistem',
                message: `Update baru tersedia: "${String(updateInfo.latestCommit.message || '').split('\n')[0]}"`,
                type: 'info',
                isUpdate: true,
            });
        }
        return list;
    }, [isTenantUser, isAdminOrPemilik, notifications, updateInfo]);

    // Real-time Database Status polling (tenant users only)
    useEffect(() => {
        if (!isTenantUser) return undefined;
        let isMounted = true;
        const checkDb = async () => {
            try {
                const res = await api.get('/health/db-status');
                if (isMounted) setDbStatus(res.data?.connected ? 'connected' : 'disconnected');
            } catch {
                if (isMounted) setDbStatus('disconnected');
            }
        };
        checkDb();
        const interval = setInterval(checkDb, 5000);
        return () => {
            isMounted = false;
            clearInterval(interval);
        };
    }, [isTenantUser]);

    // Check Trial Status (tenant users only)
    useEffect(() => {
        if (!isTenantUser) {
            return undefined;
        }
        let isMounted = true;
        const checkTrial = async () => {
            try {
                const res = await api.get('/settings/license');
                if (isMounted && res.data && res.data.isTrial) {
                    setTrialInfo(res.data);
                }
            } catch {
                /* abaikan di mode offline */
            }
        };
        checkTrial();
        return () => {
            isMounted = false;
        };
    }, [isTenantUser]);

    const isPosPage = activePage === 'pos';

    return (
        <div className="app-layout flex flex-col min-h-[100dvh] lg:h-[100dvh] print:h-auto overflow-x-hidden overflow-y-auto lg:overflow-hidden bg-transparent print:bg-white font-sans text-slate-900 dark:text-slate-100 print:text-black">
            {isTenantUser && trialInfo && (
                <div className="bg-amber-50/90 dark:bg-amber-950/75 backdrop-blur-xl border-b border-amber-300/70 dark:border-amber-500/30 text-amber-900 dark:text-amber-200 px-4 py-2 text-xs font-bold tracking-wide text-center flex items-center justify-center gap-2 print:hidden z-[60] shrink-0">
                    <Info size={14} className="shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <span>
                        Status: {trialInfo.message} — Sisa Waktu Trial: {trialInfo.trialDaysLeft} Hari. Silakan lakukan aktivasi penuh.
                    </span>
                </div>
            )}

            {!(isPosPage || isFullscreen) && (
                <TopNav
                    activePage={activePage}
                    onNavigate={onNavigate}
                    storeSettings={storeSettings}
                    allNotifications={allNotifications}
                    dbStatus={dbStatus}
                    offlineSync={offlineSync}
                    onClearUpdate={() => setUpdateInfo(null)}
                />
            )}

            <main className="flex-1 relative flex flex-col min-w-0 min-h-0 print:overflow-visible print:p-0 print:m-0 print:h-auto print:block">
                {isPosPage ? (
                    children
                ) : (
                    <div className="flex-1 overflow-y-auto overflow-x-hidden min-h-0 w-full bg-transparent pb-24 md:pb-8">
                        {children}
                    </div>
                )}
            </main>

            {!(isFullscreen || isPosPage) && (
                <BottomNav activePage={activePage} onNavigate={onNavigate} />
            )}
        </div>
    );
}
