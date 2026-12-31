import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import api from './services/api';
import { useAuth } from './contexts/AuthContext';
import { resolveAssetUrl } from './utils/assetUrl';
import { isNativeCapacitor, SERVER_URL_CHANGED_EVENT } from './utils/serverConfig';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import LoadingState from './components/ui/LoadingState';
import ErrorBoundary from './components/ErrorBoundary';

const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const IntegratedPos = lazy(() => import('./pages/IntegratedPos'));
const DigitalPrintingPage = lazy(() => import('./pages/DigitalPrintingPage'));
const ProductionQueuePage = lazy(() => import('./pages/ProductionQueuePage'));
const MaterialsPage = lazy(() => import('./pages/MaterialsPage'));
const SPKListPage = lazy(() => import('./pages/SPKListPage'));
const DesignerManagementPage = lazy(() => import('./pages/DesignerManagementPage'));
const ServicePage = lazy(() => import('./pages/ServicePage'));
const HandoverPage = lazy(() => import('./pages/HandoverPage'));
const DesignerDashboardPage = lazy(() => import('./pages/DesignerDashboardPage'));
const TechnicianDashboardPage = lazy(() => import('./pages/TechnicianDashboardPage'));
const ReceivablesPage = lazy(() => import('./pages/ReceivablesPage'));
const InventoryPage = lazy(() => import('./pages/InventoryPage'));
const DamagedGoodsPage = lazy(() => import('./pages/DamagedGoodsPage'));
const PurchasingPage = lazy(() => import('./pages/PurchasingPage'));
const SuppliersPage = lazy(() => import('./pages/SuppliersPage'));
const CustomersPage = lazy(() => import('./pages/CustomersPage'));
const FinancePage = lazy(() => import('./pages/FinancePage'));
const PayrollPage = lazy(() => import('./pages/PayrollPage'));
const CashierPaymentPage = lazy(() => import('./pages/CashierPaymentPage'));
const QRISMonitorPage = lazy(() => import('./pages/QRISMonitorPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const SPKDetailPage = lazy(() => import('./pages/SPKDetailPage'));
const SPKSettlementPage = lazy(() => import('./pages/SPKSettlementPage'));
const MaterialFormPage = lazy(() => import('./pages/MaterialFormPage'));
const StockHistoryPage = lazy(() => import('./pages/StockHistoryPage'));
const LandingPage = lazy(() => import('./pages/LandingPage'));
const SuperAdminLoginPage = lazy(() => import('./pages/SuperAdminLoginPage'));
const SuperAdminDashboardPage = lazy(() => import('./pages/SuperAdminDashboard'));
const PrintReceiptPage = lazy(() => import('./pages/PrintReceiptPage'));
const PrintInvoicePage = lazy(() => import('./pages/PrintInvoicePage'));
const PrintLabelPage = lazy(() => import('./pages/PrintLabelPage'));
const PrintSPKPage = lazy(() => import('./pages/PrintSPKPage'));
const PrintSalarySlipPage = lazy(() => import('./pages/PrintSalarySlipPage'));
const ServiceInvoicePage = lazy(() => import('./pages/ServiceInvoicePage'));
const ServiceWarrantyStickerPage = lazy(() => import('./pages/ServiceWarrantyStickerPage'));
const DigitalPrintingCartPage = lazy(() => import('./pages/DigitalPrintingCartPage'));
const DesignFinalizationPage = lazy(() => import('./pages/DesignFinalizationPage'));
const AssignmentSettingsPage = lazy(() => import('./pages/AssignmentSettingsPage'));
const MachinesPage = lazy(() => import('./pages/MachinesPage'));

function parseRouteHash(hashValue) {
    if (!hashValue || !hashValue.startsWith('#/')) return null;
    const raw = hashValue.slice(2).split('?')[0].trim();
    if (!raw) return null;
    if (raw === 'dp-cart') return { route: 'digital-printing-cart', isProfileAlias: false };
    if (raw === 'profile') return { route: 'settings', isProfileAlias: true };
    return { route: raw, isProfileAlias: false };
}

function getRoleDefaultRoute(user) {
    if (!user) return isNativeCapacitor() ? 'login' : 'landing';
    if (user.isPlatformAdmin || user.role === 'SUPERADMIN') return 'superadmin-dashboard';
    const role = user.role ? String(user.role).toLowerCase() : '';
    if (role === 'desainer') return 'dashboard-desainer';
    if (role === 'teknisi') return 'dashboard-teknisi';
    return 'dashboard';
}

function App() {
    const { user, loading } = useAuth();
    const [activePage, setActivePage] = useState(() => {
        const parsed = parseRouteHash(typeof window !== 'undefined' ? window.location.hash : '');
        return parsed ? parsed.route : getRoleDefaultRoute(user);
    });
    const [pageOptions, setPageOptions] = useState(() => {
        const parsed = parseRouteHash(typeof window !== 'undefined' ? window.location.hash : '');
        return parsed?.isProfileAlias ? { tab: 'users' } : {};
    });
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [storeSettings, setStoreSettings] = useState({ name: '', logo: '' });
    const [systemInfo, setSystemInfo] = useState({ mode: 'standalone', isSaaS: false });

    const isSuperAdmin = Boolean(user?.isPlatformAdmin || user?.role === 'SUPERADMIN');
    const isTenantUser = Boolean(user && !isSuperAdmin);

    // Fetch backend runtime mode (standalone vs SaaS)
    useEffect(() => {
        let mounted = true;
        const loadSystemInfo = () => {
            api.get('/auth/info')
                .then((res) => {
                    if (mounted && res.data) {
                        setSystemInfo({
                            mode: res.data.mode || 'standalone',
                            isSaaS: Boolean(res.data.isSaaS),
                            shopId: res.data.shopId,
                        });
                    }
                })
                .catch(() => {
                    if (mounted) {
                        setSystemInfo({ mode: 'standalone', isSaaS: false });
                    }
                });
        };
        loadSystemInfo();
        window.addEventListener(SERVER_URL_CHANGED_EVENT, loadSystemInfo);
        return () => {
            mounted = false;
            window.removeEventListener(SERVER_URL_CHANGED_EVENT, loadSystemInfo);
        };
    }, []);

    // Native Android StatusBar & Hardware Back Button handling (Capacitor)
    useEffect(() => {
        if (!isNativeCapacitor()) return undefined;

        StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
        const isDark = document.documentElement.classList.contains('dark');
        StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light }).catch(() => {});

        let backListener;
        CapApp.addListener('backButton', ({ canGoBack }) => {
            const hash = window.location.hash || '';
            const isRoot =
                !hash ||
                hash === '#/dashboard' ||
                hash === '#/dashboard-desainer' ||
                hash === '#/dashboard-teknisi' ||
                hash === '#/superadmin-dashboard' ||
                hash === '#/login';

            if (!isRoot && canGoBack) {
                window.history.back();
            } else if (!isRoot) {
                window.location.hash = '#/dashboard';
            } else {
                CapApp.minimizeApp().catch(() => CapApp.exitApp());
            }
        }).then((handle) => {
            backListener = handle;
        });

        return () => {
            if (backListener) {
                backListener.remove();
            }
        };
    }, []);

    // Load store branding (public pre-auth / SuperAdmin; private when tenant logged in)
    useEffect(() => {
        let mounted = true;
        const loadBranding = () => {
            const endpoint = isTenantUser ? '/settings' : '/settings/public';
            api.get(endpoint)
                .then((res) => {
                    if (!mounted) return;
                    const sMap = {};
                    const list = Array.isArray(res.data) ? res.data : [];
                    list.forEach((s) => {
                        sMap[s.key] = s.value;
                    });
                    setStoreSettings({
                        name: sMap.store_name || '',
                        logo: sMap.store_logo || sMap.landing_logo || '',
                    });
                })
                .catch(() => {
                    /* abaikan saat offline / SaaS public tanpa shopId */
                });
        };

        loadBranding();
        window.addEventListener('sync-branding', loadBranding);
        return () => {
            mounted = false;
            window.removeEventListener('sync-branding', loadBranding);
        };
    }, [isTenantUser]);

    // Sync document title and favicon cleanly
    useEffect(() => {
        if (storeSettings.name) {
            document.title = `${storeSettings.name} - POS Percetakan`;
        }
        const resolvedLogo = resolveAssetUrl(storeSettings.logo);
        if (resolvedLogo) {
            const favicon = document.getElementById('app-favicon');
            if (favicon) {
                favicon.href = resolvedLogo;
            }
        }
    }, [storeSettings]);

    // Track fullscreen state changes (from IntegratedPos F11 or browser)
    useEffect(() => {
        const handleFsChange = () => {
            setIsFullscreen(Boolean(document.fullscreenElement));
        };
        document.addEventListener('fullscreenchange', handleFsChange);
        return () => document.removeEventListener('fullscreenchange', handleFsChange);
    }, []);

    // Bidirectional URL hashchange listener
    useEffect(() => {
        const handleHashChange = () => {
            const parsed = parseRouteHash(window.location.hash);
            if (!parsed) return;
            setActivePage(parsed.route);
            if (parsed.isProfileAlias) {
                setPageOptions({ tab: 'users' });
            }
        };
        window.addEventListener('hashchange', handleHashChange);
        return () => window.removeEventListener('hashchange', handleHashChange);
    }, []);

    const handleNavigate = useCallback((page, options = {}) => {
        let targetPage = page;
        let nextOptions = options || {};

        if (page === 'profile') {
            targetPage = 'settings';
            nextOptions = { tab: 'users', ...nextOptions };
        } else if (page === 'dp-cart') {
            targetPage = 'digital-printing-cart';
        }

        setActivePage(targetPage);
        setPageOptions(nextOptions);

        const nextHash = `#/${targetPage}`;
        if (typeof window !== 'undefined' && window.location.hash !== nextHash) {
            window.location.hash = nextHash;
        }
    }, []);

    // Synchronize URL hash when auth state places user on a resolved default route
    useEffect(() => {
        if (loading || typeof window === 'undefined') return;
        if (!user) {
            if (
                activePage !== 'landing' &&
                activePage !== 'superadmin-login' &&
                activePage !== 'login' &&
                window.location.hash &&
                window.location.hash !== '#/login'
            ) {
                window.location.hash = '#/login';
            }
            return;
        }

        if (isSuperAdmin) {
            const target = activePage === 'landing' ? 'landing' : 'superadmin-dashboard';
            if (window.location.hash !== `#/${target}`) {
                window.location.hash = `#/${target}`;
            }
            return;
        }

        if (
            !activePage ||
            activePage === 'login' ||
            activePage === 'superadmin-login' ||
            activePage === 'superadmin-dashboard'
        ) {
            const target = getRoleDefaultRoute(user);
            if (window.location.hash !== `#/${target}`) {
                window.location.hash = `#/${target}`;
            }
        }
    }, [user, isSuperAdmin, loading, activePage]);

    const canvasLoading = (
        <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center p-4">
            <LoadingState message="Memuat Halaman..." />
        </div>
    );

    if (loading) {
        return canvasLoading;
    }

    // Pre-auth routes: Landing, SuperAdmin Login, or Tenant Login
    if (!user) {
        const preAuthProps = {
            ...pageOptions,
            onNavigate: handleNavigate,
            pageState: pageOptions,
            storeSettings,
            systemInfo,
        };

        return (
            <ErrorBoundary>
                <Suspense fallback={canvasLoading}>
                    {activePage === 'landing' ? (
                        <LandingPage {...preAuthProps} />
                    ) : activePage === 'superadmin-login' ? (
                        <SuperAdminLoginPage {...preAuthProps} />
                    ) : (
                        <LoginPage {...preAuthProps} />
                    )}
                </Suspense>
            </ErrorBoundary>
        );
    }

    // Platform Admin standalone shell (never mounts tenant Layout or tenant APIs)
    if (isSuperAdmin) {
        const adminProps = {
            ...pageOptions,
            onNavigate: handleNavigate,
            pageState: pageOptions,
            storeSettings,
            systemInfo,
        };

        return (
            <ErrorBoundary>
                <Suspense fallback={canvasLoading}>
                    {activePage === 'landing' ? (
                        <LandingPage {...adminProps} />
                    ) : (
                        <SuperAdminDashboardPage {...adminProps} />
                    )}
                </Suspense>
            </ErrorBoundary>
        );
    }

    // Tenant standalone landing page
    if (activePage === 'landing') {
        const landingProps = {
            ...pageOptions,
            onNavigate: handleNavigate,
            pageState: pageOptions,
            storeSettings,
            systemInfo,
        };
        return (
            <ErrorBoundary>
                <Suspense fallback={canvasLoading}>
                    <LandingPage {...landingProps} />
                </Suspense>
            </ErrorBoundary>
        );
    }

    const userRole = user.role ? String(user.role).toLowerCase() : '';
    const baseTenantPage =
        !activePage ||
        activePage === 'login' ||
        activePage === 'superadmin-login' ||
        activePage === 'superadmin-dashboard'
            ? getRoleDefaultRoute(user)
            : activePage;
    const resolvedPage =
        baseTenantPage === 'dashboard' && userRole === 'desainer'
            ? 'dashboard-desainer'
            : baseTenantPage === 'dashboard' && userRole === 'teknisi'
                ? 'dashboard-teknisi'
                : baseTenantPage;

    const renderPage = () => {
        const props = {
            ...pageOptions,
            onNavigate: handleNavigate,
            pageState: pageOptions,
            storeSettings,
            systemInfo,
        };

        switch (resolvedPage) {
            case 'dashboard': return <DashboardPage {...props} />;
            case 'pos': return <IntegratedPos {...props} onFullscreenChange={setIsFullscreen} />;
            case 'digital-printing': return <DigitalPrintingPage {...props} />;
            case 'dp-cart':
            case 'digital-printing-cart': return <DigitalPrintingCartPage {...props} />;
            case 'design-finalization': return <DesignFinalizationPage {...props} />;
            case 'assignment-settings': return <AssignmentSettingsPage {...props} />;
            case 'production-queue': return <ProductionQueuePage {...props} />;
            case 'machines':
            case 'mesin-percetakan': return <MachinesPage {...props} />;
            case 'stok-bahan': return <MaterialsPage {...props} />;
            case 'spk-list': return <SPKListPage {...props} />;
            case 'manajemen-desainer': return <DesignerManagementPage {...props} />;
            case 'service': return <ServicePage {...props} />;
            case 'handover': return <HandoverPage {...props} />;
            case 'dashboard-desainer': return <DesignerDashboardPage {...props} />;
            case 'dashboard-teknisi': return <TechnicianDashboardPage {...props} />;
            case 'receivables': return <ReceivablesPage {...props} />;
            case 'inventory': return <InventoryPage {...props} />;
            case 'damaged-goods': return <DamagedGoodsPage {...props} />;
            case 'pembelian': return <PurchasingPage {...props} />;
            case 'suppliers': return <SuppliersPage {...props} />;
            case 'customers': return <CustomersPage {...props} />;
            case 'finance': return <FinancePage {...props} />;
            case 'payroll': return <PayrollPage {...props} />;
            case 'kasir-payment': return <CashierPaymentPage {...props} />;
            case 'qris-monitor': return <QRISMonitorPage {...props} />;
            case 'reports': return <ReportsPage {...props} />;
            case 'settings': return <SettingsPage {...props} />;

            case 'spk-detail': return <SPKDetailPage {...props} />;
            case 'spk-settlement': return <SPKSettlementPage {...props} />;
            case 'tambah-bahan': return <MaterialFormPage {...props} />;
            case 'stock-history': return <StockHistoryPage {...props} />;

            case 'print-receipt': return <PrintReceiptPage {...props} />;
            case 'print-invoice': return <PrintInvoicePage {...props} />;
            case 'print-label': return <PrintLabelPage {...props} />;
            case 'print-spk': return <PrintSPKPage {...props} />;
            case 'print-salary-slip': return <PrintSalarySlipPage {...props} />;
            case 'print-service-invoice': return <ServiceInvoicePage {...props} />;
            case 'print-warranty-sticker': return <ServiceWarrantyStickerPage {...props} />;

            default: return <DashboardPage {...props} />;
        }
    };

    return (
        <Layout
            activePage={resolvedPage}
            onNavigate={handleNavigate}
            isFullscreen={isFullscreen}
            storeSettings={storeSettings}
        >
            <div className="w-full min-h-0">
                <ErrorBoundary>
                    <Suspense
                        fallback={
                            <div className="py-12 px-4 flex items-center justify-center">
                                <LoadingState message="Memuat halaman..." />
                            </div>
                        }
                    >
                        {renderPage()}
                    </Suspense>
                </ErrorBoundary>
            </div>
        </Layout>
    );
}

export default App;
