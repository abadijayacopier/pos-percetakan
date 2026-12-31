import { Loader2 } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';

export default function LoadingState({
    message = 'Memuat data...',
    variant = 'spinner',
    rows = 4,
    className = '',
}) {
    const prefersReduced = useReducedMotion();

    if (variant === 'skeleton') {
        return (
            <div
                role="status"
                aria-live="polite"
                aria-label={message}
                className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 ${className}`}
            >
                {Array.from({ length: rows }).map((_, idx) => (
                    <div
                        key={idx}
                        className={`h-32 rounded-[var(--coui-radius-md)] border border-[var(--coui-border-rim)] bg-[var(--coui-surface-glass)] backdrop-blur-md shadow-[var(--coui-shadow-glass)] ${
                            prefersReduced ? '' : 'animate-pulse motion-reduce:animate-none'
                        }`}
                    />
                ))}
                <span className="sr-only">{message}</span>
            </div>
        );
    }

    return (
        <div
            role="status"
            aria-live="polite"
            className={`py-14 px-4 flex flex-col items-center justify-center text-center ${className}`}
        >
            <div className="size-11 rounded-[var(--coui-radius-sm)] bg-[var(--coui-surface-glass-strong)] border border-[var(--coui-border-rim)] shadow-[var(--coui-shadow-glass)] flex items-center justify-center mb-3">
                <Loader2
                    size={22}
                    className={`text-blue-600 dark:text-sky-400 ${
                        prefersReduced ? '' : 'animate-spin motion-reduce:animate-none'
                    }`}
                    aria-hidden="true"
                />
            </div>
            <p className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                {message}
            </p>
        </div>
    );
}
