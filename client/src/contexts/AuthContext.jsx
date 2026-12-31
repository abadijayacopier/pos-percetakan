import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(() => {
        try {
            const saved = localStorage.getItem('pos_session');
            if (saved) {
                const session = JSON.parse(saved);
                if (session && session.token) {
                    if (!session.sessionStartTime) {
                        session.sessionStartTime = Date.now();
                        localStorage.setItem('pos_session', JSON.stringify(session));
                    }
                    return session;
                }
            }
        } catch (e) {
            console.error('AuthContext: Error reading initial state:', e);
        }
        return null;
    });

    const [loading] = useState(false);

    const logout = useCallback(() => {
        setUser(null);
        try {
            localStorage.removeItem('pos_session');
            localStorage.removeItem('token');
        } catch {
            /* abaikan error storage */
        }
    }, []);

    useEffect(() => {
        const handleAuthExpired = () => {
            logout();
        };
        window.addEventListener('pos:auth-expired', handleAuthExpired);
        return () => window.removeEventListener('pos:auth-expired', handleAuthExpired);
    }, [logout]);

    const login = useCallback(async (username, password, shopId) => {
        try {
            const response = await api.post('/auth/login', { username, password, shopId });
            const { token, user: userData } = response.data;

            const session = { ...userData, token, sessionStartTime: Date.now() };
            setUser(session);
            localStorage.setItem('pos_session', JSON.stringify(session));
            if (shopId) localStorage.setItem('last_shop_id', shopId);

            return { success: true, user: session };
        } catch (error) {
            console.error('AuthContext: Login failed:', error);
            return {
                success: false,
                message: error.response?.data?.message || 'Koneksi ke server gagal!',
            };
        }
    }, []);

    const superAdminLogin = useCallback(async (username, password) => {
        try {
            const response = await api.post('/super-auth/login', { username, password });
            const { token, admin } = response.data;

            const session = {
                ...admin,
                token,
                isPlatformAdmin: true,
                role: 'SUPERADMIN',
                sessionStartTime: Date.now(),
            };

            setUser(session);
            localStorage.setItem('pos_session', JSON.stringify(session));

            return { success: true, user: session };
        } catch (error) {
            console.error('AuthContext: Super Admin Login failed:', error);
            return {
                success: false,
                message: error.response?.data?.message || 'Login Super Admin gagal!',
            };
        }
    }, []);

    const registerShop = useCallback(async (payload) => {
        try {
            const response = await api.post('/auth/register-shop', payload);
            const { token, user: userData, shop } = response.data;
            const resolvedShopId = shop?.shopCode || payload.shopCode || '';
            const session = {
                ...userData,
                shopId: resolvedShopId,
                shopName: shop?.name,
                token,
                sessionStartTime: Date.now(),
            };
            setUser(session);
            localStorage.setItem('pos_session', JSON.stringify(session));
            if (resolvedShopId) localStorage.setItem('last_shop_id', resolvedShopId);
            return { success: true, user: session, shop };
        } catch (error) {
            console.error('AuthContext: Register shop failed:', error);
            return {
                success: false,
                message: error.response?.data?.message || 'Gagal mendaftarkan toko baru.',
            };
        }
    }, []);

    const hasAccess = useCallback((requiredRoles) => {
        if (!user) return false;
        if (user.isPlatformAdmin) return true;
        const userRole = user.role ? String(user.role).toLowerCase() : '';
        if (userRole === 'admin' || userRole === 'pemilik' || userRole === 'owner') return true;
        if (!Array.isArray(requiredRoles) || requiredRoles.length === 0) return true;
        return requiredRoles.map((r) => String(r).toLowerCase()).includes(userRole);
    }, [user]);

    const updateUser = useCallback((userData) => {
        setUser((prev) => {
            if (!prev) return prev;
            const updated = { ...prev, ...userData };
            try {
                localStorage.setItem('pos_session', JSON.stringify(updated));
            } catch {
                /* abaikan error storage */
            }
            return updated;
        });
    }, []);

    return (
        <AuthContext.Provider value={{ user, loading, login, registerShop, superAdminLogin, logout, hasAccess, updateUser }}>
            {children}
        </AuthContext.Provider>
    );
};
