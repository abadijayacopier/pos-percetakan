import { motion as Motion, useReducedMotion } from 'framer-motion';
import { Loader2 } from 'lucide-react';

const VARIANT_MAP = {
    primary: 'bg-[#0b63c7] hover:bg-[#0953a8] text-white border border-blue-400/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_4px_12px_-3px_rgba(11,99,199,0.38)]',
    secondary: 'bg-[var(--coui-surface-glass-strong)] hover:bg-white dark:hover:bg-slate-800/90 text-slate-800 dark:text-slate-100 border border-[var(--coui-border-rim)] shadow-[var(--coui-shadow-glass)] backdrop-blur-xl',
    danger: 'bg-rose-600 hover:bg-rose-700 text-white border border-rose-400/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_4px_12px_-3px_rgba(225,29,72,0.35)]',
    ghost: 'bg-transparent hover:bg-slate-200/60 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200 border border-transparent',
    soft: 'bg-blue-50/90 dark:bg-blue-950/60 hover:bg-blue-100/90 dark:hover:bg-blue-900/60 text-blue-800 dark:text-blue-200 border border-blue-200/80 dark:border-blue-500/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]',
    outline: 'bg-transparent hover:bg-slate-100/80 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-100 border border-[var(--coui-border-rim)]',
};

const SIZE_MAP = {
    sm: 'h-8 px-3 text-xs [@media(pointer:coarse)]:min-h-[44px]',
    md: 'h-9 px-3.5 text-xs [@media(pointer:coarse)]:min-h-[44px]',
    lg: 'h-11 px-5 text-sm',
};

export default function Button({
    variant = 'primary',
    size = 'md',
    icon,
    loading = false,
    disabled = false,
    type = 'button',
    className = '',
    children,
    ...props
}) {
    const prefersReduced = useReducedMotion();
    const isDisabled = disabled || loading;
    const vClass = VARIANT_MAP[variant] || VARIANT_MAP.primary;
    const sClass = SIZE_MAP[size] || SIZE_MAP.md;

    return (
        <Motion.button
            type={type}
            disabled={isDisabled}
            aria-busy={loading || undefined}
            whileTap={prefersReduced || isDisabled ? undefined : { scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 520, damping: 32 }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-[var(--coui-radius-sm)] font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer select-none ${vClass} ${sClass} ${className}`}
            {...props}
        >
            {loading ? (
                <Loader2 size={14} className="animate-spin motion-reduce:animate-none shrink-0" aria-hidden="true" />
            ) : (
                icon && <span className="inline-flex items-center shrink-0" aria-hidden="true">{icon}</span>
            )}
            {children}
        </Motion.button>
    );
}
