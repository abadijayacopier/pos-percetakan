import { FiPrinter, FiFileText, FiZap, FiEdit, FiUpload, FiMessageCircle, FiSave, FiActivity, FiEye, FiCheckCircle } from 'react-icons/fi';
import api from '../../services/api';
import { generateRawReceipt, printViaQZ } from '../../utils';

export default function PrinterSettings({
    printerSize, setPrinterSize,
    paperSize, setPaperSize,
    autoPrint, setAutoPrint,
    printerName, setPrinterName,
    systemPrinters, qzPrinters,
    storeName, setStoreName,
    storeAddress, setStoreAddress,
    storePhone, setStorePhone,
    receiptFooter, setReceiptFooter,
    storeLogo, handleLogoUpload,
    saveSettings, showToast
}) {
    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pb-8">
            <div className="lg:col-span-2 space-y-4">
                {/* Hardware Settings */}
                <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
                    <div className="flex items-center gap-2.5 pb-3 mb-4 border-b border-slate-100 dark:border-slate-800">
                        <div className="w-8 h-8 rounded-lg bg-orange-50 dark:bg-orange-900/30 flex items-center justify-center text-orange-600 dark:text-orange-400">
                            <FiPrinter size={16} />
                        </div>
                        <h3 className="font-bold text-slate-800 dark:text-white text-sm">Pengaturan Perangkat Keras</h3>
                    </div>

                    <div className="space-y-4">
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Tipe Printer & Kertas Nota</label>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {[
                                    { id: '58mm', icon: <FiFileText size={16} />, title: 'Thermal 58mm', desc: 'Printer POS kecil' },
                                    { id: '80mm', icon: <FiFileText size={16} />, title: 'Thermal 80mm', desc: 'Printer POS standar' },
                                    { id: 'lx310', icon: <FiPrinter size={16} />, title: 'Dot Matrix LX310', desc: 'Continuous 12x14cm' },
                                    { id: 'inkjet', icon: <FiPrinter size={16} />, title: 'Inkjet / Laser', desc: 'Ukuran A4 / A5 / Folio' },
                                ].map(t => (
                                    <button
                                        key={t.id}
                                        type="button"
                                        className={`flex items-center text-left p-3 rounded-xl border transition-all ${printerSize === t.id
                                            ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-900/20'
                                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                                            }`}
                                        onClick={() => setPrinterSize(t.id)}
                                    >
                                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center mr-3 shrink-0 transition-colors ${printerSize === t.id ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                                            {t.icon}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h4 className={`font-bold text-xs ${printerSize === t.id ? 'text-blue-600 dark:text-blue-400' : 'text-slate-700 dark:text-slate-200'}`}>{t.title}</h4>
                                            <p className="text-[11px] text-slate-500 truncate">{t.desc}</p>
                                        </div>
                                        {printerSize === t.id && <FiCheckCircle className="text-blue-600 shrink-0 ml-2" size={15} />}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {printerSize === 'inkjet' && (
                            <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800">
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Ukuran Kertas</label>
                                <div className="flex flex-wrap gap-2">
                                    {['A5', 'A4', 'Folio'].map(sz => (
                                        <button
                                            key={sz}
                                            type="button"
                                            className={`h-8 px-3.5 rounded-lg text-xs font-semibold transition-colors ${paperSize === sz
                                                ? 'bg-blue-600 text-white'
                                                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                                                }`}
                                            onClick={() => setPaperSize(sz)}
                                        >
                                            {sz}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {printerSize === 'lx310' && (
                            <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800">
                                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-2 text-orange-600 dark:text-orange-400">Ukuran Continuous Form</label>
                                <div className="flex flex-wrap gap-2">
                                    {[
                                        { id: 'standard', label: '9.5 x 11" (Standard)', desc: 'Faktur / Slip' },
                                        { id: 'half', label: '9.5 x 5.5" (Half)', desc: 'Kuintasi / Nota' },
                                        { id: 'wartel', label: '12 x 14 cm (Wartel)', desc: 'Nota Kecil' },
                                    ].map(sz => (
                                        <button
                                            key={sz.id}
                                            type="button"
                                            className={`flex flex-col items-start px-3.5 py-2 rounded-lg border transition-colors ${paperSize === sz.id
                                                ? 'border-orange-500 bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-400'
                                                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                                                }`}
                                            onClick={() => setPaperSize(sz.id)}
                                        >
                                            <span className="text-xs font-semibold">{sz.label}</span>
                                            <span className="text-[10px] opacity-70">{sz.desc}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800">
                            <div>
                                <h4 className="text-xs font-bold text-slate-700 dark:text-white">Cetak Struk Otomatis</h4>
                                <p className="text-[11px] text-slate-500">Memicu pencetakan otomatis saat transaksi selesai.</p>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input type="checkbox" className="sr-only peer" checked={autoPrint} onChange={e => setAutoPrint(e.target.checked)} />
                                <div className="w-10 h-5 bg-slate-200 dark:bg-slate-700 rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600" />
                            </label>
                        </div>

                        <div className="p-3.5 bg-blue-50/70 dark:bg-blue-900/10 rounded-xl border border-blue-100 dark:border-blue-800/40">
                            <div className="flex items-center gap-1.5 mb-1">
                                <FiZap className="text-blue-600" size={14} />
                                <label className="text-xs font-bold text-blue-800 dark:text-blue-300">Mode Cetak Cepat (Direct Print)</label>
                            </div>
                            <p className="text-[11px] text-blue-700/80 dark:text-blue-400/80 mb-2.5">Struk dikirim langsung ke hardware printer tanpa dialog browser (Silent Print).</p>
                            <select
                                className="w-full h-9 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 rounded-lg px-3 text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white"
                                value={printerName}
                                onChange={e => setPrinterName(e.target.value)}
                            >
                                <option value="">Cetak via Dialog Browser (Bawaan PDF)</option>
                                {printerSize === 'lx310' ? (
                                    qzPrinters.map(p => <option key={p} value={p}>{p} (QZ Tray)</option>)
                                ) : (
                                    systemPrinters.map(p => <option key={p} value={p}>{p}</option>)
                                )}
                            </select>
                            {printerSize === 'lx310' && qzPrinters.length === 0 && (
                                <p className="text-[11px] text-rose-500 mt-1.5 font-semibold">Menghubungkan ke QZ Tray... Pastikan aplikasi aktif di komputer.</p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Branding Header & Footer */}
                <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
                    <div className="flex items-center gap-2.5 pb-3 mb-4 border-b border-slate-100 dark:border-slate-800">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
                            <FiEdit size={16} />
                        </div>
                        <h3 className="font-bold text-slate-800 dark:text-white text-sm">Branding Header & Footer</h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-3">
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Nama Toko</label>
                                <input type="text" className="w-full h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white" value={storeName} onChange={e => setStoreName(e.target.value)} />
                            </div>
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Alamat Toko</label>
                                <textarea rows="2" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white resize-none" value={storeAddress} onChange={e => setStoreAddress(e.target.value)} />
                            </div>
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Nomor Telepon</label>
                                <input type="text" className="w-full h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white" value={storePhone} onChange={e => setStorePhone(e.target.value)} />
                            </div>
                        </div>
                        <div className="space-y-3">
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Pesan Footer Struk</label>
                                <textarea rows="2" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white resize-none" value={receiptFooter} onChange={e => setReceiptFooter(e.target.value)} placeholder="Terima kasih telah berbelanja!" />
                            </div>
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Logo Struk</label>
                                <div className="relative group bg-slate-50 dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 rounded-xl p-4 transition-colors flex flex-col items-center justify-center cursor-pointer">
                                    {storeLogo ? (
                                        <img src={storeLogo} alt="Logo" className="h-12 object-contain mb-1.5" />
                                    ) : (
                                        <FiUpload size={18} className="text-slate-400 mb-1.5" />
                                    )}
                                    <p className="text-[11px] text-slate-500 font-semibold group-hover:text-blue-500">{storeLogo ? 'Ganti Logo' : 'Unggah Logo'}</p>
                                    <input type="file" accept="image/*" onChange={handleLogoUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Struk Digital */}
                <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
                    <div className="flex items-center gap-2.5 mb-3">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                            <FiMessageCircle size={16} />
                        </div>
                        <h3 className="font-bold text-slate-800 dark:text-white text-sm">Layanan Struk Digital</h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-emerald-500 text-white flex items-center justify-center shrink-0">
                                <FiMessageCircle size={18} />
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between">
                                    <h4 className="font-bold text-xs text-slate-700 dark:text-white">WhatsApp Struk</h4>
                                    <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded cursor-pointer" />
                                </div>
                                <p className="text-[11px] text-slate-500 truncate">Kirim otomatis via API WhatsApp</p>
                            </div>
                        </div>
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 flex items-center gap-3 opacity-75">
                            <div className="w-9 h-9 rounded-lg bg-blue-500 text-white flex items-center justify-center shrink-0">
                                <FiFileText size={18} />
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between">
                                    <h4 className="font-bold text-xs text-slate-700 dark:text-white">Email Struk</h4>
                                    <input type="checkbox" className="w-4 h-4 text-blue-600 rounded cursor-pointer" />
                                </div>
                                <p className="text-[11px] text-slate-500 truncate">Kirim struk ke email pelanggan</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex gap-2.5 justify-end">
                    <button
                        type="button"
                        className="h-9 px-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors inline-flex items-center gap-1.5"
                        onClick={async () => {
                            const dummyReceipt = {
                                invoiceNo: 'TEST-001',
                                date: new Date(),
                                items: [
                                    { name: 'TEST PRINT SERVICE', qty: 1, price: 5000, subtotal: 5000 },
                                    { name: 'KERTAS HVS A4', qty: 10, price: 500, subtotal: 5000 }
                                ],
                                subtotal: 10000,
                                discount: 0,
                                total: 10000,
                                paid: 10000,
                                change: 0,
                                paymentType: 'Tunai',
                                status: 'Lunas',
                                userName: 'TEST ADMIN'
                            };
                            const storeInfo = {
                                name: storeName,
                                address: storeAddress,
                                phone: storePhone,
                                footer: receiptFooter,
                                userName: 'TEST ADMIN'
                            };

                            const receiptText = generateRawReceipt(dummyReceipt, storeInfo, printerSize, false, paperSize);

                            if (printerSize === 'lx310') {
                                await printViaQZ({ data: receiptText, paperSize: paperSize }, printerName || 'LX-310');
                            } else {
                                await api.post('/print/receipt', {
                                    text: receiptText,
                                    printerName: printerName,
                                    mode: printerSize === 'inkjet' ? 'inkjet' : 'normal'
                                });
                            }
                            showToast('Percobaan cetak dikirim!', 'info');
                        }}
                    >
                        <FiActivity size={14} /> Tes Cetak
                    </button>
                    <button
                        type="button"
                        className="h-9 px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5"
                        onClick={saveSettings}
                    >
                        <FiSave size={14} /> Simpan Perubahan Printer
                    </button>
                </div>
            </div>

            {/* Right Column: Live Preview */}
            <div>
                <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden sticky top-20">
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex items-center gap-2">
                        <FiEye className="text-blue-500" size={14} />
                        <h3 className="font-bold text-slate-700 dark:text-white text-xs uppercase tracking-wider">Pratinjau Struk</h3>
                    </div>
                    <div className="p-4 flex justify-center bg-slate-100/70 dark:bg-slate-950/60">
                        <div className="bg-white text-slate-800 w-full max-w-[260px] shadow-lg p-4 border border-slate-200">
                            <div className="space-y-3">
                                <div className="flex justify-center">
                                    {storeLogo ? (
                                        <img src={storeLogo} alt="Logo" className="h-9 object-contain" />
                                    ) : (
                                        <div className="w-9 h-9 border border-slate-200 flex items-center justify-center text-slate-300">
                                            <FiPrinter size={14} />
                                        </div>
                                    )}
                                </div>
                                <div className="text-center">
                                    <h4 className="font-black text-xs uppercase tracking-tight leading-tight">{storeName || 'NAMA TOKO'}</h4>
                                    <p className="text-[10px] text-slate-600 mt-0.5 leading-snug">{storeAddress || 'Alamat lengkap toko Anda'}</p>
                                    <p className="text-[10px] font-bold mt-0.5">TELP: {storePhone || '-'}</p>
                                </div>
                                <div className="border-t border-dashed border-slate-300" />
                                <div className="flex justify-between text-[10px] tabular-nums text-slate-600">
                                    <span>#INV-9823</span>
                                    <span>{new Date().toLocaleDateString('id-ID')}</span>
                                </div>
                                <div className="border-t border-dashed border-slate-300" />
                                <div className="space-y-1.5 text-[10px]">
                                    <div className="flex justify-between">
                                        <span>Fotocopi A4 BW x50</span>
                                        <span className="font-bold tabular-nums">25.000</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>Kertas A4 (Rim)</span>
                                        <span className="font-bold tabular-nums">55.000</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>Jasa Jilid Spiral</span>
                                        <span className="font-bold tabular-nums">15.000</span>
                                    </div>
                                </div>
                                <div className="border-t border-dashed border-slate-400" />
                                <div className="flex justify-between text-xs font-black tabular-nums">
                                    <span>TOTAL</span>
                                    <span>95.000</span>
                                </div>
                                <div className="border-t border-dashed border-slate-300" />
                                <div className="text-center text-[10px] leading-relaxed text-slate-500">
                                    {receiptFooter || 'Terima kasih telah berbelanja!'}
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/30 border-t border-slate-100 dark:border-slate-800 text-center">
                        <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                            Mockup: {printerSize === '58mm' ? 'Thermal 58mm' : printerSize === '80mm' ? 'Thermal 80mm' : printerSize === 'lx310' ? 'Dot Matrix' : `Inkjet ${paperSize}`}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
