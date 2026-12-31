import { useState, useEffect } from 'react';
import api from '../../services/api';
import { FiRefreshCw, FiCheckCircle, FiClock, FiActivity, FiTag, FiCpu, FiServer, FiAlertTriangle, FiCheck, FiInfo } from 'react-icons/fi';

export default function SystemSettings() {
    const [loading, setLoading] = useState(false);
    const [updateInfo, setUpdateInfo] = useState(null);
    const [error, setError] = useState(null);

    const checkUpdate = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await api.get('/settings/check-update');
            setUpdateInfo(res.data);
            localStorage.setItem('pos_last_seen_commit', res.data.latestCommit.sha);
        } catch (err) {
            setError(err.response?.data?.message || err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        checkUpdate();
    }, []);

    const isUpdated = updateInfo && localStorage.getItem('pos_last_seen_commit') === updateInfo.latestCommit.sha;

    return (
        <div className="space-y-4 pb-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                            <FiTag size={18} />
                        </div>
                        <div>
                            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Versi Aplikasi</p>
                            <h3 className="text-base font-bold text-slate-800 dark:text-white tabular-nums">v{updateInfo?.currentVersion || '1.0.1'}</h3>
                        </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 px-2.5 py-1 rounded-md">
                        <FiCheckCircle size={12} /> Stabil
                    </span>
                </div>

                <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-sky-50 dark:bg-sky-900/30 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                            <FiActivity size={18} />
                        </div>
                        <div>
                            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Status Engine</p>
                            <h3 className="text-base font-bold text-slate-800 dark:text-white">Optimum</h3>
                        </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 px-2.5 py-1 rounded-md">
                        <FiCpu size={12} /> Node.js v20+
                    </span>
                </div>

                <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                            <FiServer size={18} />
                        </div>
                        <div>
                            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Database Type</p>
                            <h3 className="text-base font-bold text-slate-800 dark:text-white">MySQL 8.0</h3>
                        </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 px-2.5 py-1 rounded-md">
                        <FiCheckCircle size={12} /> Synced
                    </span>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/60 dark:bg-slate-800/40">
                    <div>
                        <h2 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
                            <FiRefreshCw className={loading ? 'animate-spin text-blue-600' : 'text-blue-600'} size={15} />
                            System Update Center
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Pusat kendali versi dan pemeliharaan integritas sistem</p>
                    </div>
                    <button
                        type="button"
                        onClick={checkUpdate}
                        disabled={loading}
                        className="h-9 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 transition-colors shrink-0"
                    >
                        <FiRefreshCw className={loading ? 'animate-spin' : ''} size={13} />
                        {loading ? 'Checking...' : 'Cek Pembaruan'}
                    </button>
                </div>

                <div className="p-4 sm:p-5 space-y-4">
                    {error && (
                        <div className="bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 p-3 rounded-lg text-rose-600 dark:text-rose-400 flex items-center gap-2.5 text-xs font-medium">
                            <FiAlertTriangle size={16} className="shrink-0" />
                            <p>{error}</p>
                        </div>
                    )}

                    {updateInfo && (
                        <>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3">Informasi Rilis Produksi</p>
                                    <div className="flex items-start gap-3">
                                        <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 shrink-0">
                                            <FiTag size={16} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                                                {updateInfo.latestCommit.message}
                                            </p>
                                            <div className="flex flex-wrap items-center gap-2 mt-2">
                                                <span className="text-[10px] font-bold bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded tabular-nums">
                                                    ID: {updateInfo.latestCommit.sha.substring(0, 8)}
                                                </span>
                                                <span className="text-[11px] text-slate-400 flex items-center gap-1 tabular-nums">
                                                    <FiClock size={12} /> {new Date(updateInfo.latestCommit.date).toLocaleString('id-ID')}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-white dark:bg-slate-900 rounded-xl p-4 text-slate-800 dark:text-white border border-slate-200 dark:border-slate-800 flex items-center gap-3.5 shadow-xs">
                                    {isUpdated ? (
                                        <>
                                            <div className="w-11 h-11 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/30 shrink-0">
                                                <FiCheck size={22} />
                                            </div>
                                            <div>
                                                <h5 className="text-sm font-bold tracking-tight">Sistem Versi Terbaru</h5>
                                                <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">Sistem Anda menjalankan versi terbaru dan paling stabil saat ini.</p>
                                            </div>
                                        </>
                                    ) : (
                                        <>
                                            <div className="w-11 h-11 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/30 shrink-0">
                                                <FiAlertTriangle size={22} />
                                            </div>
                                            <div>
                                                <h5 className="text-sm font-bold tracking-tight">Pembaruan Tersedia</h5>
                                                <p className="text-slate-400 text-xs mt-0.5">Versi terbaru telah tersedia di server. Silakan lakukan sinkronisasi.</p>
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>

                            <div className="bg-blue-50/70 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/30 p-3.5 rounded-xl flex items-start gap-3">
                                <FiInfo size={16} className="text-blue-600 shrink-0 mt-0.5" />
                                <div className="text-xs">
                                    <p className="font-bold text-slate-800 dark:text-white mb-0.5">Informasi Pemeliharaan</p>
                                    <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                                        Setiap pembaruan mengoptimalkan modul inti untuk performa lebih stabil dan aman. Lakukan pencadangan data secara berkala demi keamanan informasi Anda.
                                    </p>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
