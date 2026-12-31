import React from 'react';
import { FiAlertTriangle, FiRefreshCw } from 'react-icons/fi';

export default class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        console.error('ErrorBoundary caught error:', error, errorInfo);
    }

    handleReload = () => {
        window.location.reload();
    };

    handleRetry = () => {
        this.setState({ hasError: false, error: null });
    };

    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-[50vh] p-6 flex flex-col items-center justify-center text-center font-sans">
                    <div className="size-14 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex items-center justify-center text-rose-600 dark:text-rose-400 mb-4 shadow-xs">
                        <FiAlertTriangle size={28} />
                    </div>
                    <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                        Terjadi Kendala Memuat Halaman
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mt-1.5 mb-5">
                        {this.state.error?.message || 'Modul halaman tidak dapat dimuat. Silakan muat ulang browser.'}
                    </p>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={this.handleRetry}
                            className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                        >
                            Coba Buka Ulang
                        </button>
                        <button
                            type="button"
                            onClick={this.handleReload}
                            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                        >
                            <FiRefreshCw size={14} />
                            Muat Ulang Aplikasi
                        </button>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}
