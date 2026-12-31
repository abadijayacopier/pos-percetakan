import { Search, X } from 'lucide-react';

export default function DataToolbar({
    search,
    onSearchChange,
    searchPlaceholder = 'Cari data...',
    leftSlot,
    rightSlot,
    className = '',
}) {
    return (
        <div
            className={`px-3.5 py-2.5 border-b border-[var(--coui-border-subtle)] bg-[var(--coui-surface-muted)] backdrop-blur-md flex flex-wrap items-center justify-between gap-2.5 ${className}`}
        >
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
                {typeof onSearchChange === 'function' && (
                    <div className="relative w-full sm:w-64 shrink-0">
                        <Search
                            size={15}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 pointer-events-none"
                            aria-hidden="true"
                        />
                        <input
                            type="text"
                            value={search || ''}
                            onChange={(e) => onSearchChange(e.target.value)}
                            placeholder={searchPlaceholder}
                            aria-label={searchPlaceholder}
                            className="w-full h-9 pl-9 pr-8 bg-[var(--coui-surface-glass-strong)] border border-[var(--coui-border-rim)] rounded-[var(--coui-radius-sm)] text-xs font-medium text-slate-900 dark:text-slate-50 placeholder:text-slate-500 dark:placeholder:text-slate-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-colors"
                        />
                        {search && (
                            <button
                                type="button"
                                onClick={() => onSearchChange('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 p-1 rounded-md cursor-pointer"
                                title="Bersihkan pencarian"
                                aria-label="Bersihkan pencarian"
                            >
                                <X size={13} aria-hidden="true" />
                            </button>
                        )}
                    </div>
                )}
                {leftSlot}
            </div>
            {rightSlot && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {rightSlot}
                </div>
            )}
        </div>
    );
}
