import { useState } from 'react';
import { FiX, FiCheckCircle, FiCreditCard } from 'react-icons/fi';
import api from '../services/api';
import Swal from 'sweetalert2';

export default function PelunasanModal({ isOpen, onClose, task, type = 'printing', onSuccess }) {
    const [paymentMethod, setPaymentMethod] = useState('cash');
    const [loading, setLoading] = useState(false);

    if (!isOpen || !task) return null;

    let total = 0;
    let dp = 0;

    if (type === 'printing') {
        const material = parseFloat(task.material_price || 0);
        const design = parseFloat(task.design_price || 0);
        const qty = parseInt(task.qty || 1, 10);
        total = (material * qty) + design;
        dp = parseFloat(task.dp_amount || 0);
    } else {
        total = parseFloat(task.totalCost || 0);
        dp = 0;
    }

    const remainder = total - dp;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const url = type === 'printing' ? `/dp-tasks/${task.id}/pay` : `/service/${task.id}/pay`;
            const payload = type === 'printing'
                ? { totalAmount: total, dpAmount: dp, title: task.title }
                : { serviceNo: task.serviceNo, totalCost: total };

            await api.post(url, payload);
            Swal.fire({ icon: 'success', title: 'Pelunasan Berhasil', text: 'Status pesanan telah diperbarui.', timer: 1500, showConfirmButton: false });
            onSuccess();
            onClose();
        } catch (error) {
            Swal.fire('Error', error.response?.data?.message || 'Gagal memproses pelunasan', 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm" onClick={onClose} />
            <div className="relative bg-white dark:bg-[#0d1726] rounded-2xl w-full max-w-md shadow-2xl overflow-hidden border border-blue-200/80 dark:border-blue-900/50">
                <div className="flex justify-between items-center px-4 py-3 bg-gradient-to-r from-[#0b4a8b] via-[#093e76] to-[#072f5c] text-white border-b border-blue-500/40">
                    <div className="flex items-center gap-2.5">
                        <div className="size-8 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center text-sky-200">
                            <FiCreditCard size={16} />
                        </div>
                        <div>
                            <h3 className="text-sm font-pos font-black uppercase tracking-wider text-white">Pelunasan Pesanan</h3>
                            <p className="text-[11px] text-sky-200 font-sans tabular-nums">Ref: {task.id || task.serviceNo}</p>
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

                <div className="p-4 space-y-4">
                    <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-lg border border-slate-200/70 dark:border-slate-700 space-y-1.5 text-xs tabular-nums">
                        <div className="flex justify-between"><span className="text-slate-500">Total Tagihan</span><span className="font-semibold text-slate-900 dark:text-white">Rp {total.toLocaleString('id-ID')}</span></div>
                        <div className="flex justify-between"><span className="text-slate-500">DP / Bayar Awal</span><span className="font-semibold text-blue-600">- Rp {dp.toLocaleString('id-ID')}</span></div>
                        <hr className="border-slate-200 dark:border-slate-700" />
                        <div className="flex justify-between items-center pt-0.5">
                            <span className="font-bold text-slate-900 dark:text-white">Sisa Pelunasan</span>
                            <span className="text-lg font-extrabold text-emerald-600">Rp {remainder.toLocaleString('id-ID')}</span>
                        </div>
                    </div>

                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Metode Pembayaran</label>
                        <div className="grid grid-cols-3 gap-2">
                            {['cash', 'transfer', 'qris'].map(m => (
                                <button
                                    key={m}
                                    type="button"
                                    onClick={() => setPaymentMethod(m)}
                                    className={`py-2 rounded-lg border text-xs font-semibold capitalize transition-colors ${paymentMethod === m
                                        ? 'bg-blue-600 border-blue-600 text-white'
                                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                        }`}
                                >
                                    {m}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="flex gap-2.5 pt-1">
                    <button onClick={onClose} className="flex-1 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-xs hover:bg-slate-50">
                        Batal
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={loading}
                        className="flex-[1.5] py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                        {loading ? <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <><FiCheckCircle size={14} /> Proses Pelunasan</>}
                    </button>
                </div>
            </div>
        </div>
    );
}
