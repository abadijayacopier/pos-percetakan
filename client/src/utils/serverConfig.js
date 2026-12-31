const SERVER_URL_KEY = 'pos_server_url';
export const SERVER_URL_CHANGED_EVENT = 'pos:server-url-changed';

export function isNativeCapacitor() {
    if (typeof window === 'undefined') return false;
    try {
        if (typeof window.Capacitor?.isNativePlatform === 'function') {
            return Boolean(window.Capacitor.isNativePlatform());
        }
        return window.location?.protocol === 'capacitor:';
    } catch {
        return false;
    }
}

export function isElectronFile() {
    if (typeof window === 'undefined') return false;
    return (
        window.location?.protocol === 'file:' ||
        (typeof navigator !== 'undefined' && navigator.userAgent.toLowerCase().includes('electron'))
    );
}

export function normalizeServerUrl(raw) {
    if (!raw || typeof raw !== 'string') return '';
    let value = raw.trim();
    if (!value) return '';

    if (!/^https?:\/\//i.test(value)) {
        const isLocalLike = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(value);
        value = `${isLocalLike ? 'http' : 'https'}://${value}`;
    }

    value = value.replace(/\/+$/, '');
    value = value.replace(/\/api$/i, '');
    return value;
}

export function getStoredServerUrl() {
    try {
        if (typeof localStorage === 'undefined') return '';
        return normalizeServerUrl(localStorage.getItem(SERVER_URL_KEY) || '');
    } catch {
        return '';
    }
}

export function setStoredServerUrl(rawUrl) {
    const normalized = normalizeServerUrl(rawUrl);
    try {
        if (typeof localStorage !== 'undefined') {
            if (normalized) {
                localStorage.setItem(SERVER_URL_KEY, normalized);
            } else {
                localStorage.removeItem(SERVER_URL_KEY);
            }
        }
    } catch {
        /* ignore storage errors */
    }
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(SERVER_URL_CHANGED_EVENT, { detail: { url: normalized } }));
    }
    return normalized;
}

export function getEnvServerUrl() {
    try {
        return normalizeServerUrl(import.meta.env?.VITE_API_BASE_URL || '');
    } catch {
        return '';
    }
}

export function getServerOrigin() {
    const stored = getStoredServerUrl();
    if (stored) return stored;

    const envUrl = getEnvServerUrl();
    if (envUrl) return envUrl;

    if (isElectronFile()) {
        return 'http://localhost:5001';
    }

    return '';
}

export function getApiBaseUrl() {
    const origin = getServerOrigin();
    return origin ? `${origin}/api` : '/api';
}
