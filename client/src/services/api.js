import axios from 'axios';
import Swal from 'sweetalert2';
import { getApiBaseUrl } from '../utils/serverConfig';

const api = axios.create({
    baseURL: getApiBaseUrl(),
});

// Otomatis menempelkan baseURL dinamis & token JWT di setiap request HTTP
api.interceptors.request.use((config) => {
    config.baseURL = getApiBaseUrl();
    let token = localStorage.getItem('token');
    const session = localStorage.getItem('pos_session');

    if (session) {
        try {
            const parsed = JSON.parse(session);
            if (parsed && parsed.token) {
                token = parsed.token;
            }
        } catch {
            /* abaikan jika parse gagal */
        }
    }

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Tangkap error token & beri feedback jelas tanpa merusak Electron file://
api.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        const configUrl = error.config?.url || '';
        const responseUrl = error.request?.responseURL || '';

        const isAuthEndpoint =
            configUrl.includes('/auth/') ||
            configUrl.includes('auth/login') ||
            configUrl.includes('/super-auth/') ||
            responseUrl.includes('/auth/') ||
            responseUrl.includes('/super-auth/');

        const isPublicEndpoint =
            configUrl.includes('/public') ||
            configUrl.includes('/landing') ||
            configUrl.includes('/auth/login') ||
            configUrl.includes('/auth/info') ||
            configUrl.includes('/settings/public') ||
            configUrl.includes('/pricing/public') ||
            configUrl.includes('/products/public') ||
            configUrl.includes('/service/public') ||
            configUrl.includes('/transactions/fotocopy-prices') ||
            configUrl.includes('/health/ping');

        if (status === 401 && !isAuthEndpoint && !isPublicEndpoint) {
            const sessionStr = localStorage.getItem('pos_session');
            if (sessionStr) {
                console.warn('[api] Token expired, melakukan logout otomatis. URL:', configUrl);
                Swal.fire({
                    icon: 'warning',
                    title: 'Sesi Habis',
                    text: 'Sesi login sudah habis. Silakan login kembali.',
                    timer: 3000,
                });
                localStorage.removeItem('token');
                localStorage.removeItem('pos_session');
                window.dispatchEvent(new CustomEvent('pos:auth-expired'));
                window.location.hash = '#/login';
            }
        }

        // 403 = Role tidak cukup -> JANGAN logout, komponen tangani sendiri
        return Promise.reject(error);
    }
);

export default api;
