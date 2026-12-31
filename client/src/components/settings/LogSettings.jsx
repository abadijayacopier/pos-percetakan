import { useState } from 'react';
import ViewModeToggle from '../ui/ViewModeToggle';

export default function LogSettings({
    activityLog,
    logPage,
    setLogPage,
    totalLogPages
}) {
    const pages = totalLogPages || 1;
    const [viewMode, setViewMode] = useState('card');

    const actionClass = (action) => {
        if (action === 'login') return 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400';
        if (action === 'logout') return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300';
        if (action?.includes('delete')) return 'bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400';
        return 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400';
    };

    return (
        <div className="space-y-4 pb-8">
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap justify-between items-center gap-2 bg-slate-50/60 dark:bg-slate-800/40">
                    <div>
                        <h3 className="font-bold text-slate-800 dark:text-white text-sm">Log Aktivitas Sistem</h3>
                        <p className="text-[11px] text-slate-500">Rekaman jejak aktivitas admin dan kasir</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <span className="text-xs text-slate-500 tabular-nums">
                            Hal <strong className="text-slate-800 dark:text-slate-200">{logPage}</strong> / <strong className="text-slate-800 dark:text-slate-200">{pages}</strong>
                        </span>
                        <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />
                    </div>
                </div>

                {activityLog.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400">Belum ada log aktivitas</div>
                ) : viewMode === 'card' ? (
                    <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                        {activityLog.map(l => (
                            <div
                                key={l.id}
                                className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2.5"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <div className="w-7 h-7 rounded-full bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-[11px] font-bold text-blue-600 dark:text-blue-400 shrink-0">
                                            {(l.username || l.user_name || 'U')?.charAt(0).toUpperCase()}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{l.username || l.user_name || 'System'}</p>
                                            <p className="text-[10px] text-slate-400 uppercase font-semibold truncate">{l.target || '-'}</p>
                                        </div>
                                    </div>
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 ${actionClass(l.action)}`}>
                                        {l.action}
                                    </span>
                                </div>
                                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 border-t border-slate-200/70 dark:border-slate-800 pt-2">
                                    {l.details || '-'}
                                </p>
                                <div className="flex items-center justify-between text-[10px] text-slate-400 tabular-nums">
                                    <span>{new Date(l.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })} {new Date(l.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                                    <span>IP: {l.ip_address || '-'}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse md:min-w-[760px]">
                        <thead>
                            <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20">
                                <th className="px-3 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Waktu</th>
                                <th className="px-3 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">User</th>
                                <th className="px-3 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Aksi</th>
                                <th className="px-3 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Target</th>
                                <th className="px-3 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">IP</th>
                                <th className="px-3 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Detail</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                            {activityLog.map(l => (
                                <tr key={l.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/20 transition-colors">
                                    <td className="px-3 py-2.5 whitespace-nowrap text-xs text-slate-500 tabular-nums">
                                        {new Date(l.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })} {new Date(l.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                                    </td>
                                    <td className="px-3 py-2.5">
                                        <div className="flex items-center gap-2">
                                            <div className="w-6 h-6 rounded-full bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-[10px] font-bold text-blue-600 dark:text-blue-400 shrink-0">
                                                {(l.username || l.user_name || 'U')?.charAt(0).toUpperCase()}
                                            </div>
                                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{l.username || l.user_name || 'System'}</span>
                                        </div>
                                    </td>
                                    <td className="px-3 py-2.5">
                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${actionClass(l.action)}`}>
                                            {l.action}
                                        </span>
                                    </td>
                                    <td className="px-3 py-2.5 text-xs text-slate-600 dark:text-slate-300 font-semibold uppercase tracking-wider">
                                        {l.target || '-'}
                                    </td>
                                    <td className="px-3 py-2.5 text-xs text-slate-400 tabular-nums">
                                        {l.ip_address}
                                    </td>
                                    <td className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400 max-w-xs truncate">
                                        {l.details}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                )}

                <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/40 dark:bg-slate-800/20">
                    <button
                        type="button"
                        disabled={logPage <= 1}
                        onClick={() => setLogPage(p => Math.max(1, p - 1))}
                        className="h-8 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-50 transition-colors"
                    >
                        Sebelumnya
                    </button>
                    <div className="flex gap-1.5">
                        {Array.from({ length: Math.min(5, pages) }).map((_, i) => {
                            let pageNum = i + 1;
                            if (pages > 5 && logPage > 3) {
                                pageNum = logPage - 2 + i;
                                if (pageNum > pages) pageNum = pages - (4 - i);
                            }
                            if (pageNum <= 0 || pageNum > pages) return null;

                            return (
                                <button
                                    key={pageNum}
                                    type="button"
                                    onClick={() => setLogPage(pageNum)}
                                    className={`w-8 h-8 rounded-lg text-xs font-bold tabular-nums transition-colors ${
                                        logPage === pageNum
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-white dark:bg-slate-800 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                                    }`}
                                >
                                    {pageNum}
                                </button>
                            );
                        })}
                    </div>
                    <button
                        type="button"
                        disabled={logPage >= pages}
                        onClick={() => setLogPage(p => Math.min(pages, p + 1))}
                        className="h-8 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-50 transition-colors"
                    >
                        Selanjutnya
                    </button>
                </div>
            </div>
        </div>
    );
}
