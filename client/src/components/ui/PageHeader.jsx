import { motion as Motion, useReducedMotion } from 'framer-motion';
import StatusBadge from './StatusBadge';

export default function PageHeader({ icon, title, subtitle, badge, actions }) {
    const prefersReduced = useReducedMotion();

    return (
        <Motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 6 }}
            animate={prefersReduced ? undefined : { opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
            <div className="flex items-center gap-3 min-w-0">
                {icon && (
                    <div
                        className="size-10 rounded-[var(--coui-radius-sm)] bg-gradient-to-br from-blue-500/15 to-sky-500/10 dark:from-blue-500/20 dark:to-sky-500/15 text-blue-700 dark:text-sky-300 border border-[var(--coui-border-rim)] shadow-[var(--coui-highlight-top)] flex items-center justify-center shrink-0 text-base backdrop-blur-md"
                        aria-hidden="true"
                    >
                        {icon}
                    </div>
                )}
                <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                        <h1 className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
                            {title}
                        </h1>
                        {badge && (
                            <StatusBadge tone="blue" size="xs">
                                {badge}
                            </StatusBadge>
                        )}
                    </div>
                    {subtitle && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                            {subtitle}
                        </p>
                    )}
                </div>
            </div>
            {actions && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {actions}
                </div>
            )}
        </Motion.div>
    );
}
