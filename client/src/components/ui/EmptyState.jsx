import { Inbox } from 'lucide-react';
import Button from './Button';

export default function EmptyState({
    icon,
    title = 'Tidak ada data',
    description,
    action,
    actionLabel,
    onAction,
    className = '',
}) {
    const resolvedAction =
        action ||
        (actionLabel && typeof onAction === 'function' ? (
            <Button variant="primary" size="sm" onClick={onAction}>
                {actionLabel}
            </Button>
        ) : null);

    return (
        <div
            role="status"
            className={`py-14 px-4 flex flex-col items-center justify-center text-center ${className}`}
        >
            <div
                className="size-12 rounded-[var(--coui-radius-md)] bg-[var(--coui-surface-glass-strong)] border border-[var(--coui-border-rim)] shadow-[var(--coui-shadow-glass)] backdrop-blur-xl flex items-center justify-center text-slate-500 dark:text-slate-300 mb-3"
                aria-hidden="true"
            >
                {icon || <Inbox size={22} />}
            </div>
            <p className="font-display text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                {title}
            </p>
            {description && (
                <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm mt-1">
                    {description}
                </p>
            )}
            {resolvedAction && <div className="mt-3.5">{resolvedAction}</div>}
        </div>
    );
}
