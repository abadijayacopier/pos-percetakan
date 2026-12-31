import { useState, useEffect } from 'react';
import api from '../services/api';
import { formatRupiah as fmt } from '../utils';
import Swal from 'sweetalert2';

export default function DigitalPrintingCartPage({ onNavigate, pageState }) {

    // Default order info
    const taskId = pageState?.taskId;
    const [task, setTask] = useState(null);
    const [items, setItems] = useState([]);

    useEffect(() => {
        if (taskId) {
            const fetchTask = async () => {
                try {
                    const { data } = await api.get('/dp-tasks');
                    const t = data.find(d => d.id === taskId);
                    if (t) {
                        setTask(t);
                        // Map task data to items
                        const newItems = [
                            {
                                id: 'mat-' + t.id,
                                type: 'product',
                                name: t.material_name || 'Bahan Cetak',
                                price: t.material_price || 0,
                                specs: [`${t.dimensions?.width} x ${t.dimensions?.height} Meter`, '1 Pcs'],
                                icon: 'branding_watermark'
                            }
                        ];
                        if (t.design_price > 0) {
                            newItems.push({
                                id: 'design-' + t.id,
                                type: 'service',
                                name: 'Jasa Desain Grafis',
                                price: t.design_price,
                                specs: ['Dikerjakan oleh: Sistem'],
                                icon: 'draw'
                            });
                        }
                        setItems(newItems);
                    }
                } catch (e) { console.error(e); }
            };
            fetchTask();
        }
    }, [taskId]);

    // Removed manual items effect in favor of the one above

    const [paymentMethod, setPaymentMethod] = useState('Tunai / Cash');
    const [transactionType, setTransactionType] = useState('lunas'); // lunas, dp
    const [amountPaid, setAmountPaid] = useState('');

    const subtotal = items.reduce((sum, item) => sum + item.price, 0);
    const tax = subtotal * 0.1;
    const totalTagihan = subtotal + tax;

    const currentPaid = amountPaid !== '' ? Number(amountPaid) : totalTagihan;
    const kembalian = Math.max(0, currentPaid - totalTagihan);

    const handleProses = async () => {
        if (!taskId || !task) return;

        try {
            // Mapping temporary task data to Real SPK Payload
            const payload = {
                customer_id: task.customerId,
                customer_name: task.customerName,
                product_name: task.material_name || task.title || 'Digital Print',
                product_qty: 1,
                product_unit: 'Pcs',
                kategori: 'Digital Printing',
                specs_material: `Dimensi: ${task.dimensions?.width}x${task.dimensions?.height}m. Bahan: ${task.material_name}`,
                specs_notes: task.pesan_desainer || 'Tanpa catatan',
                biaya_cetak: subtotal,
                biaya_material: 0,
                biaya_finishing: 0,
                biaya_desain: task.design_price || 0,
                biaya_lainnya: 0,
                dp_amount: currentPaid,
                priority: 'Normal',
            };

            await api.post('/spk', payload);

            await Swal.fire({ icon: 'success', title: 'Sukses', text: 'Pesanan berhasil diproses! Mengalihkan kembali...', timer: 2500, showConfirmButton: false });
            onNavigate('digital-printing');

        } catch (error) {
            console.error('Gagal memproses SPK:', error);
            Swal.fire({ icon: 'error', title: 'Gagal', text: 'Gagal memproses pesanan: ' + (error.response?.data?.message || error.message), timer: 3000 });
        }
    };

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1400px] mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                    <span className="material-symbols-outlined text-blue-600 text-2xl">shopping_cart</span>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-lg font-bold text-slate-900 dark:text-white">Keranjang Pesanan</h1>
                            <span className="px-2 py-0.5 bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 text-[11px] font-bold rounded">{taskId || '#ORD-DEMO'}</span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Tinjau item pesanan dan selesaikan administrasi pembayaran.</p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => window.print()}
                    className="h-9 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 flex items-center gap-1.5"
                >
                    <span className="material-symbols-outlined text-base">print</span>
                    Cetak Draft Invoice
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
                <div className="lg:col-span-2 space-y-4">
                    <section className="bg-white dark:bg-[#111c2e] rounded-xl border border-slate-200/90 dark:border-slate-800 overflow-hidden">
                        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-900/40">
                            <div className="flex items-center gap-2">
                                <span className="material-symbols-outlined text-blue-600 text-lg">shopping_cart</span>
                                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">Daftar Item Pesanan</h2>
                            </div>
                            <span className="px-2 py-0.5 bg-slate-200/70 dark:bg-slate-800 rounded text-[11px] font-bold text-slate-600 dark:text-slate-300">
                                {items.length} Item
                            </span>
                        </div>

                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {items.map(item => (
                                <div key={item.id} className="p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors flex gap-3">
                                    <div className="size-10 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 shrink-0">
                                        <span className="material-symbols-outlined text-xl">{item.icon}</span>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex justify-between items-start gap-2">
                                            <h3 className="text-xs font-bold text-slate-900 dark:text-white">{item.name}</h3>
                                            <p className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">{fmt(item.price)}</p>
                                        </div>
                                        <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 mt-1">
                                            {item.specs.map((spec, i) => (
                                                <span key={i}>{spec}</span>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    <section className="bg-white dark:bg-[#111c2e] p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 space-y-3">
                        <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                            <span className="material-symbols-outlined text-blue-600 text-lg">payments</span>
                            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">Opsi Pembayaran</h2>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-3">
                                <div>
                                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Metode Pembayaran</span>
                                    <select
                                        value={paymentMethod}
                                        onChange={e => setPaymentMethod(e.target.value)}
                                        className="w-full h-9 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white rounded-lg px-3 text-xs font-semibold outline-none"
                                    >
                                        <option>Tunai / Cash</option>
                                        <option>Transfer Bank (BCA)</option>
                                        <option>QRIS / E-Wallet</option>
                                        <option>Kartu Debit/Kredit</option>
                                    </select>
                                </div>
                                <div>
                                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Tipe Transaksi</span>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setTransactionType('lunas')}
                                            className={`h-9 rounded-lg border text-xs font-bold transition-colors ${transactionType === 'lunas' ? 'border-blue-600 bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400' : 'border-slate-200 dark:border-slate-700 text-slate-500'}`}
                                        >
                                            Lunas
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setTransactionType('dp')}
                                            className={`h-9 rounded-lg border text-xs font-bold transition-colors ${transactionType === 'dp' ? 'border-blue-600 bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400' : 'border-slate-200 dark:border-slate-700 text-slate-500'}`}
                                        >
                                            Uang Muka (DP)
                                        </button>
                                    </div>
                                </div>
                            </div>
                            <div className="bg-slate-50 dark:bg-slate-900/60 rounded-lg p-3.5 border border-slate-200 dark:border-slate-800 flex flex-col justify-center space-y-2.5">
                                <div>
                                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Jumlah Dibayar</span>
                                    <div className="relative">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">Rp</span>
                                        <input
                                            className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 focus:border-blue-500 text-base font-bold text-slate-900 dark:text-white outline-none tabular-nums"
                                            type="text"
                                            inputMode="decimal"
                                            value={transactionType === 'lunas' && amountPaid === '' ? totalTagihan : amountPaid}
                                            onChange={e => {
                                                const val = e.target.value.replace(',', '.');
                                                if (/^[0-9]*\.?[0-9]*$/.test(val)) {
                                                    setAmountPaid(val);
                                                }
                                            }}
                                        />
                                    </div>
                                </div>
                                <div className="flex justify-between items-center text-xs">
                                    <span className="font-bold text-slate-500 uppercase">Kembalian</span>
                                    <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">{fmt(kembalian)}</span>
                                </div>
                            </div>
                        </div>
                    </section>
                </div>

                <div className="space-y-4">
                    <section className="bg-white dark:bg-[#111c2e] p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 space-y-3">
                        <h2 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Informasi Pelanggan</h2>
                        <div className="flex items-center gap-3">
                            <div className="size-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 border border-slate-200 dark:border-slate-700 shrink-0">
                                <span className="material-symbols-outlined text-lg">person</span>
                            </div>
                            <div className="min-w-0">
                                <p className="font-bold text-xs text-slate-900 dark:text-white truncate">{task?.customerName || 'Pelanggan Umum'}</p>
                                <p className="text-[11px] text-slate-500">ID Pesanan: {taskId || '-'}</p>
                            </div>
                        </div>
                    </section>

                    <section className="bg-white dark:bg-[#111c2e] p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 space-y-3">
                        <h2 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Ringkasan Biaya</h2>
                        <div className="space-y-2 text-xs">
                            <div className="flex justify-between">
                                <span className="text-slate-500">Subtotal</span>
                                <span className="font-bold text-slate-900 dark:text-white tabular-nums">{fmt(subtotal)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">Pajak (PPN 10%)</span>
                                <span className="font-bold text-slate-900 dark:text-white tabular-nums">{fmt(tax)}</span>
                            </div>
                        </div>
                        <div className="pt-3 border-t border-dashed border-slate-200 dark:border-slate-700 flex justify-between items-baseline">
                            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">Total Tagihan</span>
                            <span className="text-2xl font-bold text-blue-600 dark:text-blue-400 tabular-nums">{fmt(totalTagihan)}</span>
                        </div>
                    </section>

                    <div className="space-y-2">
                        <button
                            type="button"
                            onClick={handleProses}
                            className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg flex items-center justify-center gap-2 text-xs uppercase tracking-wider"
                        >
                            <span className="material-symbols-outlined text-lg">payments</span>
                            Proses &amp; Terbitkan SPK
                        </button>
                        <button
                            type="button"
                            onClick={() => onNavigate('digital-printing')}
                            className="w-full h-9 bg-white dark:bg-[#111c2e] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-semibold rounded-lg text-xs"
                        >
                            Kembali
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
