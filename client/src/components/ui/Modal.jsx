import { useEffect, useId } from 'react';
import { AnimatePresence, motion as Motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';

const SIZE_MAP = {
    sm: 'max-w-md',
    'size-sm': 'max-w-md',
    'modal-sm': 'max-w-md',
    md: 'max-w-2xl',
    'size-md': 'max-w-2xl',
    'modal-md': 'max-w-2xl',
    lg: 'max-w-4xl',
    'size-lg': 'max-w-4xl',
    'modal-lg': 'max-w-4xl',
    xl: 'max-w-6xl',
    'size-xl': 'max-w-6xl',
    'modal-xl': 'max-w-6xl',
    full: 'max-w-[calc(100vw-2rem)] max-h-[calc(100vh-2rem)]',
    'size-full': 'max-w-[calc(100vw-2rem)] max-h-[calc(100vh-2rem)]',
    'modal-full': 'max-w-[calc(100vw-2rem)] max-h-[calc(100vh-2rem)]',
};

export default function Modal({
    isOpen,
    open,
    onClose,
    title,
    subtitle,
    badge,
    icon,
    children,
    size = '',
    maxWidth,
    footer,
    headerRight,
    hideCloseButton = false,
    className = '',
    bodyClassName = '',
}) {
    const titleId = useId();
    const prefersReduced = useReducedMotion();
    const isVisible = Boolean(isOpen ?? open);

    useEffect(() => {
        if (!isVisible) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                onClose?.();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isVisible, onClose]);

    const sizeClass = SIZE_MAP[size] || SIZE_MAP.md;
    const isFullSize = size === 'full' || size === 'size-full' || size === 'modal-full';
    const hasTitleContent = Boolean(title || subtitle || badge || icon || headerRight);

    return (
        <AnimatePresence>
            {isVisible && (
                <Motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: prefersReduced ? 0.01 : 0.18 }}
                    onClick={(e) => e.target === e.currentTarget && onClose?.()}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby={title ? titleId : undefined}
                    className="fixed inset-0 z-[1000] bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4"
                >
                    <Motion.div
                        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
                        animate={prefersReduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
                        exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 6 }}
                        transition={
                            prefersReduced
                                ? { duration: 0.01 }
                                : { type: 'spring', stiffness: 420, damping: 32 }
                        }
                        style={maxWidth ? { maxWidth } : undefined}
                        className={`w-full ${sizeClass}${isFullSize ? '' : ' max-h-[90vh]'} flex flex-col overflow-hidden rounded-[var(--coui-radius-md)] bg-[var(--coui-surface-glass-strong)] dark:bg-[#0d1726]/95 backdrop-blur-2xl border border-[var(--coui-border-rim)] shadow-[var(--coui-shadow-float)] text-slate-900 dark:text-slate-100 ${className}`.trim()}
                    >
                        {hasTitleContent ? (
                            <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-br from-[#0b4a8b] to-[#0b63c7] dark:from-[#08396b] dark:to-[#0d5cb6] border-b border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] text-white shrink-0">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    {icon && (
                                        <span
                                            className="size-8 rounded-[var(--coui-radius-xs)] bg-slate-950/20 border border-white/25 flex items-center justify-center shrink-0 text-white text-base"
                                            aria-hidden="true"
                                        >
                                            {icon}
                                        </span>
                                    )}
                                    <div className="min-w-0">
                                        {(title || badge) && (
                                            <div className="flex items-center gap-2">
                                                {title && (
                                                    <h3
                                                        id={titleId}
                                                        className="truncate font-display font-extrabold uppercase tracking-wider text-sm md:text-base text-white"
                                                    >
                                                        {title}
                                                    </h3>
                                                )}
                                                {badge && (
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-display font-bold uppercase tracking-wider bg-slate-950/20 text-white border border-white/25 shrink-0">
                                                        {badge}
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                        {subtitle && (
                                            <p className="text-[11px] text-white/95 font-medium truncate mt-0.5">
                                                {subtitle}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0 ml-3">
                                    {headerRight}
                                    {!hideCloseButton && (
                                        <button
                                            type="button"
                                            onClick={onClose}
                                            aria-label="Tutup (Esc)"
                                            title="Tutup (Esc)"
                                            className="p-1.5 rounded-[var(--coui-radius-xs)] bg-white/15 hover:bg-rose-600 text-white border border-white/25 hover:border-rose-500 transition-colors cursor-pointer inline-flex items-center justify-center"
                                        >
                                            <X size={16} aria-hidden="true" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        ) : (
                            !hideCloseButton && (
                                <div className="flex items-center justify-end px-4 pt-3 pb-1 shrink-0">
                                    <button
                                        type="button"
                                        onClick={onClose}
                                        aria-label="Tutup (Esc)"
                                        title="Tutup (Esc)"
                                        className="p-1.5 rounded-[var(--coui-radius-xs)] bg-slate-100/80 dark:bg-slate-800/80 hover:bg-rose-600 text-slate-600 dark:text-slate-300 hover:text-white border border-[var(--coui-border-rim)] transition-colors cursor-pointer inline-flex items-center justify-center"
                                    >
                                        <X size={16} aria-hidden="true" />
                                    </button>
                                </div>
                            )
                        )}

                        <div className={`flex-1 overflow-y-auto px-5 py-4 custom-scrollbar ${bodyClassName}`.trim()}>
                            {children}
                        </div>

                        {footer && (
                            <div className="px-5 py-3.5 bg-[var(--coui-surface-muted)] border-t border-[var(--coui-border-subtle)] flex justify-end gap-2.5 shrink-0">
                                {footer}
                            </div>
                        )}
                    </Motion.div>
                </Motion.div>
            )}
        </AnimatePresence>
    );
}
