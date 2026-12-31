import { useEffect, useState } from 'react';
import { AnimatePresence, motion as Motion, useReducedMotion } from 'framer-motion';
import { CheckCircle2, Download, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import Button from '../ui/Button';

function PwaUpdateToast() {
    const prefersReduced = useReducedMotion();
    const [isUpdating, setIsUpdating] = useState(false);

    const {
        needRefresh: [needRefresh, setNeedRefresh],
        offlineReady: [offlineReady, setOfflineReady],
        updateServiceWorker,
    } = useRegisterSW({
        immediate: true,
        onRegisterError(err) {
            console.warn('[PWA] Service Worker registration error:', err);
        },
    });

    useEffect(() => {
        if (!offlineReady) return undefined;
        const timer = setTimeout(() => setOfflineReady(false), 5000);
        return () => clearTimeout(timer);
    }, [offlineReady, setOfflineReady]);

    const handleUpdate = async () => {
        if (isUpdating) return;
        setIsUpdating(true);
        try {
            await updateServiceWorker(true);
        } finally {
            setIsUpdating(false);
        }
    };

    const handleClose = () => {
        setNeedRefresh(false);
        setOfflineReady(false);
    };

    const isVisible = needRefresh || offlineReady;

    const motionProps = prefersReduced
        ? {
              initial: { opacity: 0 },
              animate: { opacity: 1 },
              exit: { opacity: 0 },
              transition: { duration: 0.01 },
          }
        : {
              initial: { opacity: 0, y: 16, scale: 0.96 },
              animate: { opacity: 1, y: 0, scale: 1 },
              exit: { opacity: 0, y: 12, scale: 0.96 },
              transition: { type: 'spring', stiffness: 420, damping: 32 },
          };

    return (
        <AnimatePresence>
            {isVisible && (
                <Motion.div
                    role="status"
                    aria-live="polite"
                    {...motionProps}
                    className="fixed bottom-24 md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:w-[360px] z-[110] print:hidden rounded-[var(--coui-radius-md)] bg-[var(--coui-surface-glass-strong)] dark:bg-[#0d1726]/95 backdrop-blur-2xl border border-[var(--coui-border-rim)] shadow-[var(--coui-shadow-float)] p-4"
                >
                    <div className="flex items-start gap-3">
                        <div
                            className={`size-9 rounded-[var(--coui-radius-sm)] flex items-center justify-center shrink-0 ${
                                needRefresh
                                    ? 'bg-gradient-to-br from-[#137fec] to-[#0b4a8b] text-white shadow-[var(--coui-shadow-glow)] border border-white/25'
                                    : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25'
                            }`}
                            aria-hidden="true"
                        >
                            {needRefresh ? <Download size={17} /> : <CheckCircle2 size={17} />}
                        </div>

                        <div className="flex-1 min-w-0">
                            <p className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                                {needRefresh ? 'Pembaruan Aplikasi Tersedia' : 'Siap Mode Offline'}
                            </p>
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                                {needRefresh
                                    ? 'Versi terbaru POS Abadi Jaya siap dimuat tanpa mengganggu data tersimpan.'
                                    : 'Aset aplikasi telah disimpan untuk penggunaan saat koneksi tidak stabil.'}
                            </p>

                            {needRefresh && (
                                <div className="flex items-center gap-2 mt-3">
                                    <Button
                                        variant="primary"
                                        size="sm"
                                        loading={isUpdating}
                                        onClick={handleUpdate}
                                    >
                                        Muat Ulang
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        disabled={isUpdating}
                                        onClick={handleClose}
                                    >
                                        Nanti
                                    </Button>
                                </div>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={handleClose}
                            aria-label="Tutup notifikasi"
                            className="size-7 rounded-[var(--coui-radius-xs)] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-[var(--coui-surface-muted)] transition-colors shrink-0 cursor-pointer"
                        >
                            <X size={14} />
                        </button>
                    </div>
                </Motion.div>
            )}
        </AnimatePresence>
    );
}

import { isElectronFile, isNativeCapacitor } from '../../utils/serverConfig';

export default function PwaUpdatePrompt() {
    if (isElectronFile() || isNativeCapacitor()) {
        return null;
    }

    return <PwaUpdateToast />;
}
