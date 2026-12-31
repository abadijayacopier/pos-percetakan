import { motion as Motion, useReducedMotion } from 'framer-motion';

export default function Card({
    title,
    subtitle,
    headerRight,
    footer,
    noPadding = false,
    interactive = false,
    variant = 'glass',
    className = '',
    children,
}) {
    const prefersReduced = useReducedMotion();
    const surfaceClass =
        variant === 'solid'
            ? 'bg-white dark:bg-[#111d31] border border-slate-200/90 dark:border-slate-800 shadow-sm'
            : 'bg-[var(--coui-surface-glass-strong)] backdrop-blur-xl border border-[var(--coui-border-rim)] shadow-[var(--coui-shadow-glass)]';

    const Container = interactive ? Motion.div : 'div';
    const motionProps = interactive && !prefersReduced
        ? {
            whileHover: { y: -2 },
            transition: { type: 'spring', stiffness: 420, damping: 30 },
        }
        : {};

    return (
        <Container
            className={`${surfaceClass} rounded-[var(--coui-radius-md)] overflow-hidden flex flex-col min-w-0 ${className}`}
            {...motionProps}
        >
            {(title || subtitle || headerRight) && (
                <div className="px-4 py-3 border-b border-[var(--coui-border-subtle)] flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                        {title && (
                            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-50 truncate">
                                {title}
                            </h3>
                        )}
                        {subtitle && (
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                                {subtitle}
                            </p>
                        )}
                    </div>
                    {headerRight && <div className="flex items-center gap-2 shrink-0">{headerRight}</div>}
                </div>
            )}
            <div className={noPadding ? 'flex-1 min-w-0' : 'p-4 flex-1 min-w-0'}>{children}</div>
            {footer && (
                <div className="px-4 py-2.5 border-t border-[var(--coui-border-subtle)] bg-[var(--coui-surface-muted)]">
                    {footer}
                </div>
            )}
        </Container>
    );
}
