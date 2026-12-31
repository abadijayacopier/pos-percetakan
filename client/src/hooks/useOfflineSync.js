import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../services/api';
import {
    OFFLINE_QUEUE_EVENT,
    getPendingCount,
    getFailedTransactions,
    retryFailedTransactions,
    syncPendingTransactions,
} from '../services/offlineQueue';

function hasAuthSession() {
    try {
        const sessionRaw = localStorage.getItem('pos_session');
        if (sessionRaw) {
            const parsed = JSON.parse(sessionRaw);
            if (parsed?.token) return true;
        }
        return Boolean(localStorage.getItem('token'));
    } catch {
        return false;
    }
}

export function useOfflineSync({ enabled = true, apiClient = api } = {}) {
    const [isOnline, setIsOnline] = useState(() =>
        typeof navigator !== 'undefined' ? navigator.onLine : true
    );
    const [pendingCount, setPendingCount] = useState(0);
    const [failedCount, setFailedCount] = useState(0);
    const [isSyncing, setIsSyncing] = useState(false);
    const [lastSyncError, setLastSyncError] = useState(null);

    const isSyncingRef = useRef(false);
    const mountedRef = useRef(true);

    const syncNow = useCallback(async ({ includeFailed = false } = {}) => {
        if (isSyncingRef.current) return null;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            return null;
        }
        if (!enabled || !hasAuthSession()) {
            return null;
        }

        isSyncingRef.current = true;
        setIsSyncing(true);
        setLastSyncError(null);

        try {
            if (includeFailed) {
                await retryFailedTransactions();
            }
            const result = await syncPendingTransactions(apiClient);
            const [remaining, failedList] = await Promise.all([
                getPendingCount(),
                getFailedTransactions(),
            ]);
            if (mountedRef.current) {
                setPendingCount(remaining);
                setFailedCount(failedList.length);
                if (result?.errors?.length > 0) {
                    setLastSyncError(result.errors[0].message || 'Sebagian transaksi gagal disinkronkan');
                }
            }
            return result;
        } catch (err) {
            if (mountedRef.current) {
                setLastSyncError(err?.message || 'Gagal menyinkronkan antrean offline');
            }
            return null;
        } finally {
            isSyncingRef.current = false;
            if (mountedRef.current) {
                setIsSyncing(false);
            }
        }
    }, [enabled, apiClient]);

    useEffect(() => {
        mountedRef.current = true;
        let cancelled = false;

        const refreshQueueCounts = async () => {
            try {
                const [count, failedList] = await Promise.all([
                    getPendingCount(),
                    getFailedTransactions(),
                ]);
                if (!cancelled && mountedRef.current) {
                    setPendingCount(count);
                    setFailedCount(failedList.length);
                }
                return { count, failed: failedList.length };
            } catch {
                return { count: 0, failed: 0 };
            }
        };

        const handleOnline = () => {
            if (!cancelled && mountedRef.current) {
                setIsOnline(true);
            }
            if (enabled) {
                syncNow();
            }
        };

        const handleOffline = () => {
            if (!cancelled && mountedRef.current) {
                setIsOnline(false);
            }
        };

        const handleQueueChanged = () => {
            refreshQueueCounts();
        };

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        window.addEventListener(OFFLINE_QUEUE_EVENT, handleQueueChanged);

        refreshQueueCounts().then(({ count }) => {
            if (
                !cancelled &&
                enabled &&
                count > 0 &&
                (typeof navigator === 'undefined' || navigator.onLine !== false) &&
                hasAuthSession()
            ) {
                syncNow();
            }
        });

        return () => {
            cancelled = true;
            mountedRef.current = false;
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
            window.removeEventListener(OFFLINE_QUEUE_EVENT, handleQueueChanged);
        };
    }, [enabled, syncNow]);

    return {
        isOnline,
        pendingCount,
        failedCount,
        isSyncing,
        syncNow,
        lastSyncError,
    };
}

export default useOfflineSync;
