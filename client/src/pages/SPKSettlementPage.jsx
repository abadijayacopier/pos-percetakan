import { useState, useEffect } from 'react';
import { FiArrowLeft, FiDollarSign, FiFileText, FiSend } from 'react-icons/fi';
import api from '../services/api';
import { formatCurrency } from '../utils';
import PageHeader from '../components/ui/PageHeader';

export default function SPKSettlementPage({ onNavigate, pageState, spkId: propSpkId }) {
    const spkId = propSpkId || pageState?.spkId || null;
    const [spk, setSpk] = useState(null);
    const [loading, setLoading] = useState(true);
    const [sendWa, setSendWa] = useState(true);

    const [biayaCetak, setBiayaCetak] = useState(0);
    const [biayaMaterial, setBiayaMaterial] = useState(0);
    const [biayaFinishing, setBiayaFinishing] = useState(0);
    const [biayaDesain, setBiayaDesain] = useState(0);
    const [biayaLainnya, setBiayaLainnya] = useState(0);

    useEffect(() => {
        if (!spkId) return;
        const fetchSPK = async () => {
            try {
                const res = await api.get(`/spk/${spkId}`);
                const data = res.data;
                setSpk(data);
                setBiayaCetak(data.biaya_cetak || 0);
                setBiayaMaterial(data.biaya_material || 0);
                setBiayaFinishing(data.biaya_finishing || 0);
                setBiayaDesain(data.biaya_desain || 0);
                setBiayaLainnya(data.biaya_lainnya || 0);
            } catch (err) {
                console.error('Gagal fetch SPK:', err);
            } finally {
                setLoading(false);
            }
        };
        fetchSPK();
    }, [spkId]);

    const totalBiaya = biayaCetak + biayaMaterial + biayaFinishing + biayaDesain + biayaLainnya;
    const sisaTagihan = totalBiaya - (spk?.dp_amount || 0);

    const handleConfirm = async () => {
        try {
            await api.patch(`/spk/${spkId}/finalize`, {
                biaya_cetak: biayaCetak,
                biaya_material: biayaMaterial,
                biaya_finishing: biayaFinishing,
                biaya_desain: biayaDesain,
                biaya_lainnya: biayaLainnya,
            });
            onNavigate('kasir-payment', { spkId, sendWa });
        } catch (err) {
            console.error('Gagal finalize:', err);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <span className="material-symbols-outlined animate-spin text-blue-600 text-3xl">progress_activity</span>
            </div>
        );
    }

    if (!spk) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
                <p className="text-sm font-semibold text-slate-500">SPK tidak ditemukan</p>
                <button onClick={() => onNavigate('spk-list')} className="px-3.5 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold">
                    Kembali ke Daftar SPK
                </button>
            </div>
        );
    }

    const inputClass = 'w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 tabular-nums';

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1400px] mx-auto">
            <PageHeader
                icon={<FiDollarSign />}
                title="Rincian Biaya Akhir Produksi"
                subtitle={`SPK #${spk.spk_number} • ${spk.customer_name || 'Pelanggan'}`}
                badge={spk.status}
                actions={
                    <button
                        onClick={() => onNavigate('spk-list')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                        <FiArrowLeft size={14} /> Daftar SPK
                    </button>
                }
            />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 space-y-4">
                    {/* 1. Biaya Cetak & Material */}
                    <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-2.5 mb-3 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                            <span className="size-6 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-md flex items-center justify-center text-xs font-bold">1</span>
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">Biaya Cetak & Material</h3>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Biaya Cetak</label>
                                <input type="number" value={biayaCetak} onChange={e => setBiayaCetak(Number(e.target.value))} className={inputClass} />
                            </div>
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Biaya Material</label>
                                <input type="number" value={biayaMaterial} onChange={e => setBiayaMaterial(Number(e.target.value))} className={inputClass} />
                            </div>
                        </div>
                    </div>

                    {/* 2. Biaya Desain */}
                    <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-2.5 mb-3 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                            <span className="size-6 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-md flex items-center justify-center text-xs font-bold">2</span>
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">Biaya Jasa Desain</h3>
                        </div>
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Biaya Desain</label>
                            <input type="number" value={biayaDesain} onChange={e => setBiayaDesain(Number(e.target.value))} className={inputClass} />
                        </div>
                    </div>

                    {/* 3. Finishing & Lainnya */}
                    <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-2.5 mb-3 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                            <span className="size-6 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-md flex items-center justify-center text-xs font-bold">3</span>
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">Finishing & Biaya Tambahan</h3>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Biaya Finishing</label>
                                <input type="number" value={biayaFinishing} onChange={e => setBiayaFinishing(Number(e.target.value))} className={inputClass} />
                            </div>
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Biaya Lainnya</label>
                                <input type="number" value={biayaLainnya} onChange={e => setBiayaLainnya(Number(e.target.value))} className={inputClass} />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Sidebar: Ringkasan */}
                <div className="lg:col-span-1">
                    <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 sticky top-4 space-y-3.5">
                        <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                            <FiFileText className="text-blue-600" size={15} />
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">Ringkasan Akhir</h3>
                        </div>

                        <div className="space-y-2 text-xs tabular-nums">
                            <div className="flex justify-between">
                                <span className="text-slate-500">Biaya Cetak</span>
                                <span className="font-semibold text-slate-800 dark:text-slate-200">{formatCurrency(biayaCetak)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">Biaya Material</span>
                                <span className="font-semibold text-slate-800 dark:text-slate-200">{formatCurrency(biayaMaterial)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">Biaya Desain</span>
                                <span className="font-semibold text-slate-800 dark:text-slate-200">{formatCurrency(biayaDesain)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">Finishing & Lainnya</span>
                                <span className="font-semibold text-slate-800 dark:text-slate-200">{formatCurrency(biayaFinishing + biayaLainnya)}</span>
                            </div>
                        </div>

                        <div className="pt-3 border-t border-dashed border-slate-200 dark:border-slate-800">
                            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Biaya Akhir</p>
                            <div className="text-2xl font-extrabold text-blue-600 dark:text-blue-400 tabular-nums mt-0.5">{formatCurrency(totalBiaya)}</div>
                        </div>

                        <div className="space-y-2 text-xs tabular-nums">
                            <div className="px-3 py-2 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200/70 dark:border-emerald-800/40 rounded-lg flex justify-between">
                                <span className="text-slate-600 dark:text-slate-300">Uang Muka (DP)</span>
                                <span className="font-bold text-emerald-600 dark:text-emerald-400">- {formatCurrency(spk.dp_amount)}</span>
                            </div>
                            <div className="px-3 py-2 bg-rose-50 dark:bg-rose-900/20 border border-rose-200/70 dark:border-rose-800/40 rounded-lg flex justify-between">
                                <span className="font-bold text-rose-600 dark:text-rose-400">Sisa Tagihan</span>
                                <span className="font-extrabold text-rose-600 dark:text-rose-400">{formatCurrency(sisaTagihan)}</span>
                            </div>
                        </div>

                        <label htmlFor="send-wa" className="flex items-center gap-2.5 p-2.5 bg-emerald-50/50 dark:bg-emerald-900/10 rounded-lg border border-emerald-200/60 dark:border-emerald-800/40 cursor-pointer select-none">
                            <input
                                id="send-wa"
                                type="checkbox"
                                className="w-4 h-4 text-emerald-600 border-emerald-300 rounded focus:ring-emerald-500 cursor-pointer"
                                checked={sendWa}
                                onChange={(e) => setSendWa(e.target.checked)}
                            />
                            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                Kirim tagihan ke WhatsApp Pelanggan
                            </span>
                        </label>

                        <button
                            onClick={handleConfirm}
                            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                        >
                            <FiSend size={14} /> Konfirmasi & Lanjut ke Kasir
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
