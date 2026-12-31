import { getServerOrigin } from './serverConfig';

/**
 * Resolve backend/public asset URLs consistently across:
 * - Capacitor Android (custom server URL) -> https://.../uploads/... or http://192.168.x.x:5001/uploads/...
 * - Packaged Electron (`file://`) -> http://localhost:5001/uploads/...
 * - Vite dev server & Nginx HTTPS/PWA -> relative /uploads/...
 * - Absolute URLs (http://, https://, data:, blob:, //) -> passthrough
 */
export function resolveAssetUrl(path) {
    if (!path || typeof path !== 'string') return '';
    const trimmed = path.trim();
    if (!trimmed) return '';

    if (/^(https?:|data:|blob:|\/\/)/i.test(trimmed)) {
        return trimmed;
    }

    if (trimmed.startsWith('./')) {
        return trimmed;
    }

    const normalized = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    const origin = getServerOrigin();

    if (origin) {
        return `${origin}${normalized}`;
    }

    return normalized;
}

export default resolveAssetUrl;
