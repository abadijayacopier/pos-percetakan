import { useId } from 'react';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import { LayoutGrid, List } from 'lucide-react';

export default function ViewModeToggle({ viewMode, onChange, className = '' }) {
    const toggleId = useId();
    const prefersReduced = useReducedMotion();
    const layoutId = `coui-view-mode-${toggleId}`;

    const modes = [
        { key: 'card', label: 'Kartu', icon: <LayoutGrid size={13} aria-hidden="true" /> },
        { key: 'table', label: 'Tabel', icon: <List size={13} aria-hidden="true" /> },
    ];

    return (
        <div
            className={`h-9 p-0.5 rounded-[var(--coui-radius-sm)] bg-[var(--coui-surface-glass)] backdrop-blur-xl border border-[var(--coui-border-rim)] shadow-[var(--coui-highlight-top)] inline-flex items-center gap-0.5 ${className}`}
            role="group"
            aria-label="Mode tampilan data"
        >
            {modes.map((mode) => {
                const isActive = viewMode === mode.key;
                return (
                    <button
                        key={mode.key}
                        type="button"
                        onClick={() => onChange(mode.key)}
                        aria-pressed={isActive}
                        className={`relative h-full px-2.5 rounded-[9px] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer select-none ${
                            isActive
                                ? 'text-[#0b5ec7] dark:text-sky-300'
                                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                        {isActive && (
                            <Motion.span
                                layoutId={layoutId}
                                transition={
                                    prefersReduced
                                        ? { duration: 0.01 }
                                        : { type: 'spring', stiffness: 480, damping: 34 }
                                }
                                className="absolute inset-0 rounded-[9px] bg-white/95 dark:bg-slate-800/95 border border-blue-200/70 dark:border-sky-500/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_2px_6px_-1px_rgba(11,74,139,0.14)]"
                                aria-hidden="true"
                            />
                        )}
                        <span className="relative z-10 inline-flex items-center gap-1.5">
                            {mode.icon}
                            <span>{mode.label}</span>
                        </span>
                    </button>
                );
            })}
        </div>
    );
}
