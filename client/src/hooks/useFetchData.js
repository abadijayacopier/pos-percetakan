import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../services/api';

/**
 * Generic async API fetch hook with loading, error, and safe unmount guard.
 * Supports either an endpoint string or a custom fetcher function.
 */
export default function useFetchData(source, { initialData = [], immediate = true, transform } = {}) {
    const [data, setData] = useState(initialData);
    const [loading, setLoading] = useState(Boolean(immediate));
    const [error, setError] = useState(null);
    const isMountedRef = useRef(true);

    const fetchData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const raw = typeof source === 'function'
                ? await source()
                : (await api.get(source)).data;
            if (!isMountedRef.current) return null;
            const next = transform ? transform(raw) : (raw ?? initialData);
            setData(next);
            return next;
        } catch (err) {
            if (!isMountedRef.current) return null;
            const msg = err?.response?.data?.message || err?.message || 'Gagal memuat data';
            setError(msg);
            return null;
        } finally {
            if (isMountedRef.current) setLoading(false);
        }
    }, [source, transform, initialData]);

    useEffect(() => {
        isMountedRef.current = true;
        if (immediate) fetchData();
        return () => {
            isMountedRef.current = false;
        };
    }, [immediate, fetchData]);

    return { data, setData, loading, error, refetch: fetchData };
}
