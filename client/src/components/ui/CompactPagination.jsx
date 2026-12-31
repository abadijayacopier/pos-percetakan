import { motion as Motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function CompactPagination({
    page,
    totalPages,
    totalItems,
    perPage,
    onPageChange,
    itemLabel = 'data',
}) {
    const prefersReduced = useReducedMotion();

    if (!totalItems || totalPages <= 1) return null;

    const start = (page - 1) * perPage + 1;
    const end = Math.min(page * perPage, totalItems);

    return (
        <nav
            aria-label="Paginasi"
            className="px-3.5 py-2.5 border-t border-[var(--coui-border-subtle)] bg-[var(--coui-surface-muted)] backdrop-blur-md flex flex-wrap items-center justify-between gap-3 text-xs"
        >
            <span className="text-slate-600 dark:text-slate-300 font-medium tabular-nums">
                Menampilkan <strong className="text-slate-900 dark:text-white">{start}–{end}</strong> dari{' '}
                <strong className="text-slate-900 dark:text-white">{totalItems}</strong> {itemLabel}
            </span>
            <div className="flex items-center gap-1.5">
                <Motion.button
                    type="button"
                    onClick={() => onPageChange(Math.max(1, page - 1))}
                    disabled={page === 1}
                    whileTap={prefersReduced || page === 1 ? undefined : { scale: 0.94 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 32 }}
                    className="size-8 [@media(pointer:coarse)]:size-10 rounded-[var(--coui-radius-xs)] bg-[var(--coui-surface-glass-strong)] border border-[var(--coui-border-rim)] shadow-[var(--coui-highlight-top)] flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    title="Sebelumnya"
                    aria-label="Halaman sebelumnya"
                >
                    <ChevronLeft size={15} aria-hidden="true" />
                </Motion.button>
                <span className="px-2.5 font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
                    {page} / {totalPages}
                </span>
                <Motion.button
                    type="button"
                    onClick={() => onPageChange(Math.min(totalPages, page + 1))}
                    disabled={page === totalPages}
                    whileTap={prefersReduced || page === totalPages ? undefined : { scale: 0.94 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 32 }}
                    className="size-8 [@media(pointer:coarse)]:size-10 rounded-[var(--coui-radius-xs)] bg-[var(--coui-surface-glass-strong)] border border-[var(--coui-border-rim)] shadow-[var(--coui-highlight-top)] flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    title="Berikutnya"
                    aria-label="Halaman berikutnya"
                >
                    <ChevronRight size={15} aria-hidden="true" />
                </Motion.button>
            </div>
        </nav>
    );
}
