import { useRef } from 'react';
import { FiMonitor, FiSun, FiMoon, FiDollarSign, FiSave, FiImage, FiUpload, FiX, FiEdit } from 'react-icons/fi';
import { useTheme } from '../../contexts/ThemeContext';

export default function GeneralSettings({
    storeName, setStoreName,
    storeAddress, setStoreAddress,
    storePhone, setStorePhone,
    storeEmail, setStoreEmail,
    storeLogo, setStoreLogo,
    handleLogoUpload,
    taxEnabled, setTaxEnabled,
    taxPercentage, setTaxPercentage,
    tarifDesainPerJam, setTarifDesainPerJam,
    saveSettings
}) {
    const themeCtx = useTheme();
    const logoInputRef = useRef(null);

    return (
        <div className="space-y-4 pb-8">
            {/* Business Identity */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
                            <FiSave size={16} />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-slate-800 dark:text-white">Identitas Bisnis</h3>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Informasi utama toko yang tampil di sistem dan nota transaksi</p>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                    <div className="xl:col-span-8 space-y-3.5">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Nama Toko / Bisnis</label>
                                <input
                                    className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors dark:text-white"
                                    placeholder="Contoh: Abadi Jaya Fotocopy"
                                    value={storeName}
                                    onChange={e => setStoreName(e.target.value)}
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Nomor Telepon / WA</label>
                                <input
                                    className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors dark:text-white"
                                    placeholder="0812..."
                                    value={storePhone}
                                    onChange={e => setStorePhone(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Email Bisnis</label>
                                <input
                                    className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors dark:text-white"
                                    placeholder="bisnisanda@gmail.com"
                                    value={storeEmail}
                                    onChange={e => setStoreEmail(e.target.value)}
                                />
                            </div>
                            <div className="opacity-60">
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Website URL (Auto)</label>
                                <input
                                    className="w-full h-9 px-3 bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 outline-none cursor-not-allowed"
                                    readOnly
                                    value={window.location.origin}
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Alamat Lengkap Toko</label>
                            <textarea
                                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors dark:text-white h-20 resize-none"
                                placeholder="Alamat lengkap lokasi bisnis..."
                                value={storeAddress}
                                onChange={e => setStoreAddress(e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Logo Uploader */}
                    <div className="xl:col-span-4 flex flex-col items-center justify-center border-t xl:border-t-0 xl:border-l border-slate-100 dark:border-slate-800 xl:pl-5 pt-4 xl:pt-0">
                        <div className="text-center mb-3">
                            <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider">Logo Bisnis</h4>
                            <p className="text-[10px] text-slate-400 mt-0.5">JPG, PNG, WEBP (Max 5MB)</p>
                        </div>

                        <div className="relative group">
                            <div className="w-28 h-28 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden">
                                {storeLogo ? (
                                    <img src={storeLogo} alt="Logo" className="w-full h-full object-cover" />
                                ) : (
                                    <FiImage size={28} className="text-slate-300 dark:text-slate-600" />
                                )}

                                <label className="absolute inset-0 bg-blue-600/70 backdrop-blur-[2px] flex flex-col items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer rounded-xl">
                                    <FiUpload size={18} className="mb-1" />
                                    <span className="text-[10px] font-bold uppercase tracking-wider">Ganti Logo</span>
                                    <input ref={logoInputRef} type="file" className="hidden" accept="image/*" onChange={handleLogoUpload} />
                                </label>
                            </div>

                            {storeLogo && (
                                <button
                                    type="button"
                                    onClick={() => setStoreLogo('')}
                                    className="absolute -top-2 -right-2 w-6 h-6 bg-rose-500 text-white rounded-lg shadow flex items-center justify-center hover:bg-rose-600 transition-colors"
                                    title="Hapus Logo"
                                >
                                    <FiX size={13} />
                                </button>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={() => logoInputRef.current?.click()}
                            className="mt-4 w-full max-w-[180px] h-8 px-3 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg text-[11px] font-semibold hover:bg-blue-600 hover:text-white hover:border-blue-600 transition-colors flex items-center justify-center gap-1.5"
                        >
                            <FiUpload size={13} /> Pilih File Logo
                        </button>
                    </div>
                </div>
            </div>

            {/* Appearance & Tax */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
                        <FiMonitor size={16} />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold text-slate-800 dark:text-white">Mode Tampilan</h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Pilih tema antarmuka sesuai kenyamanan Anda</p>
                    </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                    {[
                        { id: 'dark', icon: <FiMoon size={16} />, label: 'Biru Kasir POS (Default)' },
                        { id: 'light', icon: <FiSun size={16} />, label: 'Terang' },
                        { id: 'system', icon: <FiMonitor size={16} />, label: 'Sistem' },
                    ].map(t => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => themeCtx.setTheme(t.id)}
                            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border text-xs font-semibold transition-all ${themeCtx.themeMode === t.id
                                ? 'border-blue-600 bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400'
                                : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400 dark:hover:border-slate-700'
                                }`}
                        >
                            {t.icon}
                            <span>{t.label}</span>
                        </button>
                    ))}
                </div>

                <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
                    <div className="flex items-center gap-2.5 mb-3">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                            <FiDollarSign size={16} />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-slate-800 dark:text-white">Pajak Pertambahan Nilai (PPN)</h3>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Aktifkan untuk menambahkan pajak otomatis pada transaksi</p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-2.5">
                            <div
                                className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${taxEnabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`}
                                onClick={() => setTaxEnabled(!taxEnabled)}
                            >
                                <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${taxEnabled ? 'translate-x-5' : 'translate-x-0.5'}`} />
                            </div>
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                {taxEnabled ? 'Pajak Aktif' : 'Pajak Nonaktif'}
                            </span>
                        </div>
                        {taxEnabled && (
                            <div className="flex items-center gap-2">
                                <span className="text-xs text-slate-500 dark:text-slate-400">Persentase:</span>
                                <div className="relative w-24">
                                    <input
                                        type="number"
                                        className="w-full h-9 pl-3 pr-7 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-right text-xs font-bold tabular-nums outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white"
                                        value={taxPercentage}
                                        onChange={e => setTaxPercentage(e.target.value)}
                                    />
                                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">%</span>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
                    <div className="flex items-center gap-2.5 mb-3">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
                            <FiEdit size={16} />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-slate-800 dark:text-white">Tarif Desain per Jam</h3>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Biaya kerja desain per jam (digunakan di modul Desain &amp; Offset)</p>
                        </div>
                    </div>

                    <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">Biaya Kerja Desain</span>
                            <span className="text-[10px] text-slate-400">Dihitung otomatis saat kalkulasi lembar kerja desain</span>
                        </div>
                        <div className="relative w-full sm:w-48">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">Rp</span>
                            <input
                                type="number"
                                className="w-full h-9 pl-9 pr-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold tabular-nums outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white"
                                value={tarifDesainPerJam || ''}
                                onChange={e => setTarifDesainPerJam(e.target.value)}
                            />
                        </div>
                    </div>
                </div>

                <div className="pt-1 flex justify-end">
                    <button
                        type="button"
                        className="h-9 inline-flex items-center justify-center gap-2 px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors"
                        onClick={saveSettings}
                    >
                        <FiSave size={14} /> Simpan Pengaturan
                    </button>
                </div>
            </div>
        </div>
    );
}
