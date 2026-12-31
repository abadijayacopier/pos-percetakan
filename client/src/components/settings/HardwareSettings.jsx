import { FiCpu, FiMonitor, FiActivity, FiSave, FiAlertCircle } from 'react-icons/fi';

export default function HardwareSettings({
    fingerprintIp,
    setFingerprintIp,
    fingerprintPort,
    setFingerprintPort,
    saveSettings
}) {
    return (
        <div className="max-w-4xl space-y-4 pb-8">
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
                <div className="flex items-center gap-3 pb-3 mb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                        <FiCpu size={18} />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold text-slate-800 dark:text-white">Mesin Absensi Sidik Jari</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Konfigurasi koneksi ke mesin absensi Iware / ZKTeco.</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">IP Address Mesin</label>
                        <div className="relative">
                            <FiMonitor className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                            <input
                                type="text"
                                placeholder="Contoh: 192.168.1.201"
                                className="w-full h-9 pl-9 pr-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-colors text-xs font-semibold tabular-nums dark:text-white"
                                value={fingerprintIp}
                                onChange={e => setFingerprintIp(e.target.value)}
                            />
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">Pastikan komputer dan mesin dalam satu jaringan WiFi/LAN.</p>
                    </div>
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Port (Default: 4370)</label>
                        <div className="relative">
                            <FiActivity className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                            <input
                                type="number"
                                className="w-full h-9 pl-9 pr-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-colors text-xs font-semibold tabular-nums dark:text-white"
                                value={fingerprintPort}
                                onChange={e => setFingerprintPort(parseInt(e.target.value, 10))}
                            />
                        </div>
                    </div>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                    <button
                        type="button"
                        onClick={saveSettings}
                        className="h-9 inline-flex items-center gap-1.5 px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors"
                    >
                        <FiSave size={14} /> Simpan Konfigurasi Perangkat
                    </button>
                </div>
            </div>

            <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/50 rounded-xl p-4 flex gap-3">
                <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-amber-600 shrink-0">
                    <FiAlertCircle size={16} />
                </div>
                <div>
                    <h4 className="font-bold text-amber-800 dark:text-amber-400 text-xs">Penting: Pencocokan Data</h4>
                    <p className="text-xs text-amber-700/80 dark:text-amber-500/80 mt-0.5 leading-relaxed">
                        Agar data bisa ditarik otomatis, pastikan <strong>NIK</strong> di data karyawan (SDM &amp; Penggajian) diisi <strong>sama persis</strong> dengan <strong>User ID</strong> (Nomor Jari) di mesin sidik jari Iware Anda.
                    </p>
                </div>
            </div>
        </div>
    );
}
