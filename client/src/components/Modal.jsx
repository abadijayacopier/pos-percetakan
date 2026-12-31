import { useEffect } from 'react';
import { FiX } from 'react-icons/fi';

export default function Modal({
    isOpen,
    onClose,
    title,
    subtitle,
    badge,
    icon,
    children,
    size = '',
    footer,
    headerRight,
    hideCloseButton = false,
    className = '',
    bodyClassName = ''
}) {
    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                onClose?.();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const sizeClass = size ? (size.startsWith('modal-') ? size : `modal-${size}`) : '';

    return (
        <div
            className="modal-overlay"
            onClick={(e) => e.target === e.currentTarget && onClose?.()}
            role="dialog"
            aria-modal="true"
        >
            <div className={`modal ${sizeClass} ${className}`.trim()}>
                <div className="modal-header">
                    <div className="flex items-center gap-2.5 min-w-0">
                        {icon && (
                            <span className="size-8 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center shrink-0 text-sky-200 text-base shadow-xs">
                                {icon}
                            </span>
                        )}
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <h3 className="truncate font-pos font-black uppercase tracking-wider text-sm md:text-base text-white">
                                    {title}
                                </h3>
                                {badge && (
                                    <span className="px-2 py-0.5 rounded text-[10px] font-pos font-black uppercase tracking-wider bg-white/15 text-sky-200 border border-white/20">
                                        {badge}
                                    </span>
                                )}
                            </div>
                            {subtitle && (
                                <p className="text-[11px] text-sky-200/90 font-sans font-medium truncate mt-0.5">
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
                                className="modal-close"
                                onClick={onClose}
                                aria-label="Tutup (Esc)"
                                title="Tutup (Esc)"
                            >
                                <FiX size={16} />
                            </button>
                        )}
                    </div>
                </div>

                <div className={`modal-body ${bodyClassName}`.trim()}>
                    {children}
                </div>

                {footer && <div className="modal-footer">{footer}</div>}
            </div>
        </div>
    );
}
