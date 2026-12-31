import React, { useState } from 'react';
import { FiMinus, FiPlus } from 'react-icons/fi';

export default function PosQtyInput({
    quantity,
    maxStock,
    onChangeQty,
    onCommitEnter,
    variant = 'blue',
    selected = false,
}) {
    const [draft, setDraft] = useState(String(quantity ?? 1));
    const [isEditing, setIsEditing] = useState(false);

    const displayValue = isEditing ? draft : String(quantity ?? 1);

    const commitDraft = (rawValue) => {
        const cleaned = String(rawValue).replace(/[^0-9]/g, '');
        let parsed = parseInt(cleaned, 10);
        if (isNaN(parsed) || parsed < 1) {
            parsed = 1;
        }
        if (maxStock && maxStock > 0 && parsed > maxStock) {
            parsed = maxStock;
        }
        setDraft(String(parsed));
        if (parsed !== quantity) {
            onChangeQty(parsed, true);
        }
    };

    const handleChange = (e) => {
        const cleaned = e.target.value.replace(/[^0-9]/g, '');
        setDraft(cleaned);
        if (cleaned !== '') {
            const parsed = parseInt(cleaned, 10);
            if (!isNaN(parsed) && parsed >= 1) {
                const clamped = maxStock && maxStock > 0 && parsed > maxStock ? maxStock : parsed;
                onChangeQty(clamped, true);
            }
        }
    };

    const handleFocus = (e) => {
        setDraft(String(quantity ?? 1));
        setIsEditing(true);
        e.target.select();
    };

    const handleBlur = () => {
        setIsEditing(false);
        commitDraft(draft);
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            setIsEditing(false);
            commitDraft(draft);
            e.target.blur();
            onCommitEnter?.();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            setIsEditing(false);
            setDraft(String(quantity ?? 1));
            e.target.blur();
            onCommitEnter?.();
        }
    };

    const wrapperTone = selected
        ? 'bg-blue-700/80 border-blue-300/50'
        : 'bg-slate-100 dark:bg-slate-900 border-slate-300 dark:border-slate-700';

    const btnTone = selected
        ? 'text-blue-100 hover:text-white hover:bg-blue-800'
        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800';

    const inputTone = selected
        ? 'bg-blue-900/70 border-blue-300/60 focus:border-white focus:ring-white/30 text-white'
        : variant === 'sky'
            ? 'bg-white dark:bg-slate-950 border-sky-500/50 focus:border-sky-500 focus:ring-sky-500/25 text-slate-900 dark:text-white'
            : 'bg-white dark:bg-slate-950 border-blue-500/40 focus:border-blue-500 focus:ring-blue-500/25 text-slate-900 dark:text-white';

    return (
        <div className={`inline-flex items-center gap-1 px-1 py-0.5 rounded-lg border ${wrapperTone}`}>
            <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                    e.stopPropagation();
                    onChangeQty(-1, false);
                }}
                className={`size-6 flex items-center justify-center rounded-md transition-colors ${btnTone}`}
                title="Kurangi 1"
            >
                <FiMinus size={12} />
            </button>
            <input
                type="text"
                inputMode="numeric"
                value={displayValue}
                onClick={(e) => e.stopPropagation()}
                onFocus={handleFocus}
                onChange={handleChange}
                onBlur={handleBlur}
                onKeyDown={handleKeyDown}
                aria-label="Jumlah item"
                className={`w-12 h-6 text-center font-pos font-black text-xs border focus:outline-none focus:ring-2 rounded-md tabular-nums ${inputTone}`}
            />
            <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                    e.stopPropagation();
                    onChangeQty(1, false);
                }}
                className={`size-6 flex items-center justify-center rounded-md transition-colors ${btnTone}`}
                title="Tambah 1"
            >
                <FiPlus size={12} />
            </button>
        </div>
    );
}
