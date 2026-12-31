import { useState, useCallback, useEffect } from 'react';
import { FiX } from 'react-icons/fi';

export default function PosCalculator({ isOpen, onClose }) {
    const [display, setDisplay] = useState('0');
    const [prevValue, setPrevValue] = useState(null);
    const [operator, setOperator] = useState(null);
    const [waitingForOperand, setWaitingForOperand] = useState(false);

    const inputDigit = useCallback((digit) => {
        if (waitingForOperand) {
            setDisplay(String(digit));
            setWaitingForOperand(false);
        } else {
            setDisplay(display === '0' ? String(digit) : display + digit);
        }
    }, [display, waitingForOperand]);

    const inputDot = useCallback(() => {
        if (waitingForOperand) {
            setDisplay('0.');
            setWaitingForOperand(false);
            return;
        }
        if (!display.includes('.')) setDisplay(display + '.');
    }, [display, waitingForOperand]);

    const calculate = (a, b, op) => {
        switch (op) {
            case '+': return a + b;
            case '-': return a - b;
            case '×': return a * b;
            case '÷': return b !== 0 ? a / b : 0;
            default: return b;
        }
    };

    const handleOperator = useCallback((nextOp) => {
        const current = parseFloat(display);
        if (prevValue !== null && !waitingForOperand) {
            const result = calculate(prevValue, current, operator);
            setDisplay(String(result));
            setPrevValue(result);
        } else {
            setPrevValue(current);
        }
        setOperator(nextOp);
        setWaitingForOperand(true);
    }, [display, prevValue, operator, waitingForOperand]);

    const handleEquals = useCallback(() => {
        if (prevValue === null || operator === null) return;
        const current = parseFloat(display);
        const result = calculate(prevValue, current, operator);
        setDisplay(String(result));
        setPrevValue(null);
        setOperator(null);
        setWaitingForOperand(true);
    }, [display, prevValue, operator]);

    const handleClear = () => {
        setDisplay('0');
        setPrevValue(null);
        setOperator(null);
        setWaitingForOperand(false);
    };

    const handlePercent = useCallback(() => {
        const val = parseFloat(display) / 100;
        setDisplay(String(val));
    }, [display]);

    const handleBackspace = useCallback(() => {
        setDisplay(display.length > 1 ? display.slice(0, -1) : '0');
    }, [display]);

    const formatDisplay = (val) => {
        const num = parseFloat(val);
        if (isNaN(num)) return '0';
        if (val.endsWith('.')) return Number(num).toLocaleString('id-ID') + '.';
        if (Number.isInteger(num) && !val.includes('.')) return num.toLocaleString('id-ID');
        return num.toLocaleString('id-ID', { maximumFractionDigits: 8 });
    };

    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e) => {
            const key = e.key;

            if (/\d/.test(key)) {
                inputDigit(parseInt(key, 10));
            } else if (key === '.' || key === ',') {
                inputDot();
            } else if (key === '+' || key === '-') {
                handleOperator(key);
            } else if (key === '*' || key === 'x' || key === 'X') {
                handleOperator('×');
            } else if (key === '/') {
                e.preventDefault(); // Mencegah quick search di browser
                handleOperator('÷');
            } else if (key === 'Enter' || key === '=') {
                e.preventDefault(); // Mencegah form submission
                handleEquals();
            } else if (key === 'Backspace') {
                handleBackspace();
            } else if (key === 'Escape') {
                onClose();
            } else if (key === 'c' || key === 'C') {
                handleClear();
            } else if (key === '%') {
                handlePercent();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, inputDigit, inputDot, handleOperator, handleEquals, handleBackspace, handlePercent, onClose]);

    if (!isOpen) return null;

    const btnBase = "font-pos font-black text-base rounded-lg transition-all active:scale-95 flex items-center justify-center";
    const btnNum = `${btnBase} bg-white dark:bg-slate-800 text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700`;
    const btnOp = `${btnBase} bg-blue-50 dark:bg-blue-900/30 text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800`;
    const btnEq = `${btnBase} bg-blue-600 text-white hover:bg-blue-700 col-span-1`;
    const btnFunc = `${btnBase} bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-600 text-xs`;

    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 font-pos" onClick={onClose}>
            <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm" />
            <div
                className="relative w-full max-w-[330px] bg-white dark:bg-[#0d1726] rounded-2xl shadow-2xl border border-blue-200/80 dark:border-blue-900/50 overflow-hidden"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-[#0b4a8b] via-[#093e76] to-[#072f5c] text-white border-b border-blue-500/40">
                    <div className="flex items-center gap-2.5">
                        <div className="size-8 bg-white/15 border border-white/20 rounded-lg flex items-center justify-center text-sky-200">
                            <span className="material-symbols-outlined text-lg">calculate</span>
                        </div>
                        <div>
                            <h3 className="text-xs font-pos font-black text-white uppercase tracking-wider">Kalkulator Cepat</h3>
                            <p className="text-[10px] text-sky-200 font-sans">Perhitungan Kasir (F7)</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-lg bg-white/10 hover:bg-rose-600 text-white transition-colors"
                        title="Tutup (Esc)"
                    >
                        <FiX size={16} />
                    </button>
                </div>

                <div className="mx-4 my-3 p-3.5 bg-white dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
                    {prevValue !== null && operator && (
                        <div className="text-right text-xs font-bold text-slate-400 mb-0.5">
                            {Number(prevValue).toLocaleString('id-ID')} {operator}
                        </div>
                    )}
                    <div className="text-right text-3xl font-pos font-black text-slate-900 dark:text-white overflow-x-auto no-scrollbar">
                        {formatDisplay(display)}
                    </div>
                </div>

                <div className="grid grid-cols-4 gap-2 px-4 pb-4">
                    <button onClick={handleClear} className={`${btnFunc} h-11`}>AC</button>
                    <button onClick={handleBackspace} className={`${btnFunc} h-11`}>
                        <span className="material-symbols-outlined text-base">backspace</span>
                    </button>
                    <button onClick={handlePercent} className={`${btnFunc} h-11`}>%</button>
                    <button onClick={() => handleOperator('÷')} className={`${btnOp} h-11 ${operator === '÷' && waitingForOperand ? 'ring-2 ring-blue-500' : ''}`}>÷</button>

                    {[7,8,9].map(n => <button key={n} onClick={() => inputDigit(n)} className={`${btnNum} h-11`}>{n}</button>)}
                    <button onClick={() => handleOperator('×')} className={`${btnOp} h-11 ${operator === '×' && waitingForOperand ? 'ring-2 ring-blue-500' : ''}`}>×</button>

                    {[4,5,6].map(n => <button key={n} onClick={() => inputDigit(n)} className={`${btnNum} h-11`}>{n}</button>)}
                    <button onClick={() => handleOperator('-')} className={`${btnOp} h-11 ${operator === '-' && waitingForOperand ? 'ring-2 ring-blue-500' : ''}`}>−</button>

                    {[1,2,3].map(n => <button key={n} onClick={() => inputDigit(n)} className={`${btnNum} h-11`}>{n}</button>)}
                    <button onClick={() => handleOperator('+')} className={`${btnOp} h-11 ${operator === '+' && waitingForOperand ? 'ring-2 ring-blue-500' : ''}`}>+</button>

                    <button onClick={() => inputDigit(0)} className={`${btnNum} h-11 col-span-2`}>0</button>
                    <button onClick={inputDot} className={`${btnNum} h-11`}>.</button>
                    <button onClick={handleEquals} className={`${btnEq} h-11`}>=</button>
                </div>
            </div>
        </div>
    );
}
