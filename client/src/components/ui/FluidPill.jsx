import { useId } from 'react';
import { motion as Motion, useReducedMotion } from 'framer-motion';

const TONE_MAP = {
    blue: {
        activeBg: 'bg-gradient-to-b from-[#0b63c7] to-[#084b99] shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_4px_12px_-2px_rgba(11,99,199,0.4)]',
        capsule: 'bg-blue-50/90 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 border-blue-200/80 dark:border-blue-500/30',
        dot: 'bg-blue-600 dark:bg-blue-400',
    },
    emerald: {
        activeBg: 'bg-gradient-to-b from-emerald-700 to-emerald-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_4px_12px_-2px_rgba(4,120,87,0.38)]',
        capsule: 'bg-emerald-50/90 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200/80 dark:border-emerald-500/30',
        dot: 'bg-emerald-600 dark:bg-emerald-400',
    },
    amber: {
        activeBg: 'bg-gradient-to-b from-amber-700 to-amber-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_4px_12px_-2px_rgba(180,83,9,0.38)]',
        capsule: 'bg-amber-50/90 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-200/80 dark:border-amber-500/30',
        dot: 'bg-amber-600 dark:bg-amber-400',
    },
    rose: {
        activeBg: 'bg-gradient-to-b from-rose-600 to-rose-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_4px_12px_-2px_rgba(225,29,72,0.38)]',
        capsule: 'bg-rose-50/90 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border-rose-200/80 dark:border-rose-500/30',
        dot: 'bg-rose-600 dark:bg-rose-400',
    },
    sky: {
        activeBg: 'bg-gradient-to-b from-sky-700 to-sky-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_4px_12px_-2px_rgba(3,105,161,0.38)]',
        capsule: 'bg-sky-50/90 dark:bg-sky-950/60 text-sky-800 dark:text-sky-200 border-sky-200/80 dark:border-sky-500/30',
        dot: 'bg-sky-600 dark:bg-sky-400',
    },
    teal: {
        activeBg: 'bg-gradient-to-b from-teal-700 to-teal-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_4px_12px_-2px_rgba(15,118,110,0.38)]',
        capsule: 'bg-teal-50/90 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 border-teal-200/80 dark:border-teal-500/30',
        dot: 'bg-teal-600 dark:bg-teal-400',
    },
    slate: {
        activeBg: 'bg-gradient-to-b from-slate-700 to-slate-900 dark:from-slate-600 dark:to-slate-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_12px_-2px_rgba(15,23,42,0.25)]',
        capsule: 'bg-[var(--coui-surface-glass)] text-slate-700 dark:text-slate-200 border-[var(--coui-border-rim)]',
        dot: 'bg-slate-600 dark:bg-slate-400',
    },
};

const SEGMENT_SIZE_MAP = {
    sm: 'h-8 text-[11px] px-2.5',
    md: 'h-9 text-xs px-3',
    lg: 'h-10 text-sm px-4',
};

const CAPSULE_SIZE_MAP = {
    sm: 'h-7 px-2.5 text-[11px] gap-1.5',
    md: 'h-8 px-3 text-xs gap-2',
    lg: 'h-9 px-3.5 text-sm gap-2',
};

export default function FluidPill({
    options,
    value,
    onChange,
    size = 'md',
    tone = 'blue',
    layoutId,
    fullWidth = false,
    icon,
    pulse = false,
    onClick,
    label,
    ariaLabel,
    className = '',
    children,
    ...props
}) {
    const generatedId = useId();
    const prefersReduced = useReducedMotion();
    const toneStyle = TONE_MAP[tone] || TONE_MAP.blue;

    if (Array.isArray(options) && options.length > 0) {
        const resolvedLayoutId = layoutId || `coui-fluid-pill-${generatedId}`;
        const itemSizeClass = SEGMENT_SIZE_MAP[size] || SEGMENT_SIZE_MAP.md;

        return (
            <div
                role="group"
                aria-label={ariaLabel || 'Pilihan segmen'}
                className={`p-1 rounded-full bg-[var(--coui-surface-glass)] backdrop-blur-xl border border-[var(--coui-border-rim)] shadow-[var(--coui-highlight-top)] ${fullWidth ? 'flex w-full' : 'inline-flex'} items-center gap-0.5 ${className}`}
                {...props}
            >
                {options.map((opt) => {
                    const isActive = opt.value === value;
                    const isDisabled = Boolean(opt.disabled);

                    return (
                        <button
                            key={String(opt.value)}
                            type="button"
                            disabled={isDisabled}
                            onClick={() => !isDisabled && onChange?.(opt.value)}
                            aria-pressed={isActive}
                            className={`relative rounded-full font-semibold inline-flex items-center justify-center gap-1.5 transition-colors select-none cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${fullWidth ? 'flex-1' : ''} ${itemSizeClass} ${
                                isActive
                                    ? 'text-white'
                                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            {isActive && (
                                <Motion.span
                                    layoutId={resolvedLayoutId}
                                    transition={
                                        prefersReduced
                                            ? { duration: 0.01 }
                                            : { type: 'spring', stiffness: 460, damping: 34, mass: 0.8 }
                                    }
                                    className={`absolute inset-0 rounded-full ${toneStyle.activeBg}`}
                                    aria-hidden="true"
                                />
                            )}
                            <span className="relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap">
                                {opt.icon && <span className="inline-flex items-center shrink-0" aria-hidden="true">{opt.icon}</span>}
                                <span>{opt.label}</span>
                                {opt.badge !== undefined && opt.badge !== null && (
                                    <span
                                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                                            isActive
                                                ? 'bg-black/20 text-white'
                                                : 'bg-slate-200/80 dark:bg-slate-700/80 text-slate-700 dark:text-slate-200'
                                        }`}
                                    >
                                        {opt.badge}
                                    </span>
                                )}
                            </span>
                        </button>
                    );
                })}
            </div>
        );
    }

    const capsuleSize = CAPSULE_SIZE_MAP[size] || CAPSULE_SIZE_MAP.md;
    const capsuleText = children ?? label;
    const content = (
        <>
            {pulse && (
                <span className="relative inline-flex size-2 shrink-0" aria-hidden="true">
                    {!prefersReduced && (
                        <span className={`absolute inset-0 rounded-full opacity-75 animate-ping ${toneStyle.dot}`} />
                    )}
                    <span className={`relative inline-flex size-2 rounded-full ${toneStyle.dot}`} />
                </span>
            )}
            {icon && <span className="inline-flex items-center shrink-0" aria-hidden="true">{icon}</span>}
            {capsuleText != null && capsuleText !== '' && (
                <span className="whitespace-nowrap">{capsuleText}</span>
            )}
        </>
    );

    const sharedClasses = `inline-flex items-center rounded-full border backdrop-blur-xl font-semibold shadow-[var(--coui-highlight-top)] ${toneStyle.capsule} ${capsuleSize} ${className}`;

    if (typeof onClick === 'function') {
        return (
            <Motion.button
                type="button"
                onClick={onClick}
                aria-label={ariaLabel}
                whileTap={prefersReduced ? undefined : { scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 520, damping: 32 }}
                className={`${sharedClasses} cursor-pointer hover:brightness-95 dark:hover:brightness-110 transition-[filter]`}
                {...props}
            >
                {content}
            </Motion.button>
        );
    }

    return (
        <span aria-label={ariaLabel} className={sharedClasses} {...props}>
            {content}
        </span>
    );
}
