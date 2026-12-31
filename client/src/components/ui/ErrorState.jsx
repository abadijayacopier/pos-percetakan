import { AlertTriangle, RefreshCw } from 'lucide-react';
import Button from './Button';

export default function ErrorState({
    message = 'Terjadi kesalahan saat memuat data.',
    onRetry,
    className = '',
}) {
    return (
        <div
            role="alert"
            aria-live="assertive"
            className={`p-4 rounded-[var(--coui-radius-md)] border border-rose-300/80 dark:border-rose-500/35 bg-rose-50/90 dark:bg-rose-950/55 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] flex flex-col sm:flex-row items-center justify-between gap-3 ${className}`}
        >
            <div className="flex items-center gap-2.5 text-rose-800 dark:text-rose-200 text-xs font-semibold">
                <AlertTriangle size={16} className="shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                <span>{message}</span>
            </div>
            {onRetry && (
                <Button
                    variant="danger"
                    size="sm"
                    onClick={onRetry}
                    icon={<RefreshCw size={12} />}
                    className="shrink-0"
                >
                    Coba Lagi
                </Button>
            )}
        </div>
    );
}
