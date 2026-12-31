import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const ThemeContext = createContext(null);

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => useContext(ThemeContext);

const VALID_THEMES = ['light', 'dark', 'system'];

const normalizeThemeMode = (value) => (VALID_THEMES.includes(value) ? value : 'dark');

const getSystemTheme = () => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return 'dark';
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

const syncDocumentTheme = (resolvedTheme) => {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    if (resolvedTheme === 'dark') {
        document.documentElement.classList.add('dark');
    } else {
        document.documentElement.classList.remove('dark');
    }

    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
        themeColorMeta.setAttribute('content', resolvedTheme === 'dark' ? '#070d18' : '#137fec');
    }
};

export const ThemeProvider = ({ children }) => {
    const [themeMode, setThemeMode] = useState(() => {
        try {
            const v2 = localStorage.getItem('pos_theme_v2');
            if (!v2) {
                localStorage.setItem('pos_theme_v2', 'dark');
                localStorage.setItem('pos_theme', 'dark');
                return 'dark';
            }
            return normalizeThemeMode(localStorage.getItem('pos_theme'));
        } catch {
            return 'dark';
        }
    });

    const activeTheme = themeMode === 'system' ? getSystemTheme() : themeMode;

    useEffect(() => {
        syncDocumentTheme(activeTheme);
        try {
            localStorage.setItem('pos_theme', themeMode);
            localStorage.setItem('pos_theme_v2', themeMode);
        } catch {
            /* abaikan error storage */
        }
    }, [themeMode, activeTheme]);

    useEffect(() => {
        if (themeMode !== 'system' || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
            return undefined;
        }
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const handler = () => {
            syncDocumentTheme(getSystemTheme());
        };
        mq.addEventListener('change', handler);
        return () => mq.removeEventListener('change', handler);
    }, [themeMode]);

    const setTheme = useCallback((mode) => {
        setThemeMode(normalizeThemeMode(mode));
    }, []);

    const toggleTheme = useCallback(() => {
        setThemeMode((prev) => {
            const resolved = prev === 'system' ? getSystemTheme() : prev;
            return resolved === 'dark' ? 'light' : 'dark';
        });
    }, []);

    return (
        <ThemeContext.Provider value={{ themeMode, activeTheme, setTheme, toggleTheme }}>
            {children}
        </ThemeContext.Provider>
    );
};
