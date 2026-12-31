const TONE_ALIAS = {
    success: 'emerald',
    warning: 'amber',
    danger: 'rose',
    info: 'sky',
    neutral: 'slate',
};

const TONE_MAP = {
    blue: {
        container: 'bg-blue-50/90 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 border-blue-200/80 dark:border-blue-500/30',
        dot: 'bg-blue-600 dark:bg-blue-400',
    },
    emerald: {
        container: 'bg-emerald-50/90 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200/80 dark:border-emerald-500/30',
        dot: 'bg-emerald-600 dark:bg-emerald-400',
    },
    amber: {
        container: 'bg-amber-50/90 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-200/80 dark:border-amber-500/30',
        dot: 'bg-amber-600 dark:bg-amber-400',
    },
    rose: {
        container: 'bg-rose-50/90 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border-rose-200/80 dark:border-rose-500/30',
        dot: 'bg-rose-600 dark:bg-rose-400',
    },
    sky: {
        container: 'bg-sky-50/90 dark:bg-sky-950/60 text-sky-800 dark:text-sky-200 border-sky-200/80 dark:border-sky-500/30',
        dot: 'bg-sky-600 dark:bg-sky-400',
    },
    teal: {
        container: 'bg-teal-50/90 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 border-teal-200/80 dark:border-teal-500/30',
        dot: 'bg-teal-600 dark:bg-teal-400',
    },
    orange: {
        container: 'bg-orange-50/90 dark:bg-orange-950/60 text-orange-800 dark:text-orange-200 border-orange-200/80 dark:border-orange-500/30',
        dot: 'bg-orange-600 dark:bg-orange-400',
    },
    slate: {
        container: 'bg-slate-100/90 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200/90 dark:border-slate-700/80',
        dot: 'bg-slate-500 dark:bg-slate-400',
    },
};

const SIZE_MAP = {
    xs: 'px-2 py-0.5 text-[10px] gap-1',
    sm: 'px-2.5 py-0.5 text-[11px] gap-1.5',
    md: 'px-3 py-1 text-xs gap-1.5',
};

export default function StatusBadge({
    tone = 'slate',
    size = 'sm',
    dot = false,
    pulse = false,
    icon,
    label,
    children,
    className = '',
    ...props
}) {
    const resolvedKey = TONE_ALIAS[tone] || tone;
    const toneStyle = TONE_MAP[resolvedKey] || TONE_MAP.slate;
    const sizeStyle = SIZE_MAP[size] || SIZE_MAP.sm;

    return (
        <span
            className={`inline-flex items-center rounded-full border backdrop-blur-md font-bold uppercase tracking-wider leading-none shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] shrink-0 ${toneStyle.container} ${sizeStyle} ${className}`}
            {...props}
        >
            {dot && (
                <span className="relative inline-flex size-1.5 shrink-0">
                    {pulse && (
                        <span
                            className={`absolute inset-0 rounded-full opacity-75 animate-ping motion-reduce:animate-none ${toneStyle.dot}`}
                            aria-hidden="true"
                        />
                    )}
                    <span className={`relative inline-flex size-1.5 rounded-full ${toneStyle.dot}`} />
                </span>
            )}
            {icon && <span className="inline-flex items-center shrink-0" aria-hidden="true">{icon}</span>}
            <span>{children ?? label}</span>
        </span>
    );
}
