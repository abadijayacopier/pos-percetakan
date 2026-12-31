import { motion as Motion, useReducedMotion } from 'framer-motion';

const TONE_MAP = {
    blue: {
        iconBg: 'bg-blue-500/15 dark:bg-blue-500/20 text-blue-700 dark:text-sky-300 border-blue-500/25',
        valueText: 'text-slate-900 dark:text-white',
        glow: 'from-blue-500/10',
    },
    emerald: {
        iconBg: 'bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
        valueText: 'text-slate-900 dark:text-white',
        glow: 'from-emerald-500/10',
    },
    amber: {
        iconBg: 'bg-amber-500/15 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/25',
        valueText: 'text-slate-900 dark:text-white',
        glow: 'from-amber-500/10',
    },
    rose: {
        iconBg: 'bg-rose-500/15 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/25',
        valueText: 'text-rose-700 dark:text-rose-300',
        glow: 'from-rose-500/10',
    },
    sky: {
        iconBg: 'bg-sky-500/15 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 border-sky-500/25',
        valueText: 'text-slate-900 dark:text-white',
        glow: 'from-sky-500/10',
    },
    teal: {
        iconBg: 'bg-teal-500/15 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300 border-teal-500/25',
        valueText: 'text-slate-900 dark:text-white',
        glow: 'from-teal-500/10',
    },
    orange: {
        iconBg: 'bg-orange-500/15 dark:bg-orange-500/20 text-orange-700 dark:text-orange-300 border-orange-500/25',
        valueText: 'text-slate-900 dark:text-white',
        glow: 'from-orange-500/10',
    },
    slate: {
        iconBg: 'bg-slate-500/15 dark:bg-slate-700/60 text-slate-700 dark:text-slate-200 border-slate-400/30',
        valueText: 'text-slate-900 dark:text-white',
        glow: 'from-slate-500/10',
    },
};

const COLS_MAP = {
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-3',
    4: 'grid-cols-2 lg:grid-cols-4',
    5: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5',
};

export default function StatStrip({ items, stats, columns = 4, className = '' }) {
    const prefersReduced = useReducedMotion();
    const list = items || stats || [];
    const gridCols = COLS_MAP[columns] || COLS_MAP[4];

    return (
        <div className={`grid ${gridCols} gap-3 ${className}`}>
            {list.map((item, idx) => {
                const tone = TONE_MAP[item.tone] || TONE_MAP.blue;
                const isInteractive = typeof item.onClick === 'function';

                return (
                    <Motion.div
                        key={item.key || item.label || idx}
                        onClick={item.onClick}
                        role={isInteractive ? 'button' : undefined}
                        tabIndex={isInteractive ? 0 : undefined}
                        onKeyDown={
                            isInteractive
                                ? (e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        item.onClick(e);
                                    }
                                }
                                : undefined
                        }
                        whileHover={isInteractive && !prefersReduced ? { y: -2 } : undefined}
                        whileTap={isInteractive && !prefersReduced ? { scale: 0.98 } : undefined}
                        transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                        className={`relative overflow-hidden px-3.5 py-3 rounded-[var(--coui-radius-md)] bg-[var(--coui-surface-glass-strong)] backdrop-blur-xl border border-[var(--coui-border-rim)] shadow-[var(--coui-shadow-glass)] flex items-center gap-3 min-w-0 transition-colors ${
                            isInteractive ? 'cursor-pointer hover:border-blue-400/50' : ''
                        }`}
                    >
                        <div
                            className={`pointer-events-none absolute -right-4 -top-4 size-16 rounded-full bg-gradient-to-br ${tone.glow} to-transparent opacity-70`}
                            aria-hidden="true"
                        />
                        {item.icon && (
                            <div
                                className={`relative z-10 size-10 rounded-[var(--coui-radius-sm)] border shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] flex items-center justify-center shrink-0 text-base ${tone.iconBg}`}
                                aria-hidden="true"
                            >
                                {item.icon}
                            </div>
                        )}
                        <div className="relative z-10 min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 truncate">
                                    {item.label}
                                </p>
                                {item.sub && (
                                    <span className="hidden xl:inline text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate">
                                        {item.sub}
                                    </span>
                                )}
                            </div>
                            <p className={`font-display text-lg sm:text-xl font-extrabold tracking-tight tabular-nums leading-tight mt-0.5 truncate ${tone.valueText}`}>
                                {item.value}
                            </p>
                        </div>
                    </Motion.div>
                );
            })}
        </div>
    );
}
