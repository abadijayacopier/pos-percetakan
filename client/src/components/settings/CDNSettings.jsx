import { useState } from 'react';
import { FiCloud, FiGlobe, FiShield, FiExternalLink, FiEye, FiEyeOff, FiSave } from 'react-icons/fi';

export default function CDNSettings({
    cdnAccountId, setCdnAccountId,
    cdnBucketName, setCdnBucketName,
    cdnAccessKey, setCdnAccessKey,
    cdnSecretKey, setCdnSecretKey,
    cdnCustomDomain, setCdnCustomDomain,
    saveSettings
}) {
    const [showAccessKey, setShowAccessKey] = useState(false);
    const [showSecretKey, setShowSecretKey] = useState(false);

    return (
        <div className="space-y-4 pb-8">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Main Form */}
                <div className="lg:col-span-2">
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <div className="bg-slate-50/60 dark:bg-slate-800/40 px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                                    <FiCloud size={15} />
                                </div>
                                <h3 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider">API Credential R2</h3>
                            </div>
                            <a
                                href="https://dash.cloudflare.com"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[11px] font-semibold text-blue-600 hover:underline flex items-center gap-1"
                            >
                                Dashboard Cloudflare <FiExternalLink size={12} />
                            </a>
                        </div>

                        <div className="p-4 sm:p-5 space-y-3.5">
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Account ID</label>
                                <input
                                    type="text"
                                    value={cdnAccountId}
                                    onChange={e => setCdnAccountId(e.target.value)}
                                    className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors dark:text-white"
                                    placeholder="faa898b12aac9e0f4bfc483f1e28be4e"
                                />
                                <p className="text-[10px] text-slate-400 mt-1">Dapatkan dari dashboard Cloudflare R2 di pojok kanan atas.</p>
                            </div>

                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Bucket Name</label>
                                <input
                                    type="text"
                                    value={cdnBucketName}
                                    onChange={e => setCdnBucketName(e.target.value)}
                                    className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors dark:text-white"
                                    placeholder="abadijaya"
                                />
                                <p className="text-[10px] text-slate-400 mt-1">Nama bucket R2 yang akan digunakan.</p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Access Key ID</label>
                                    <div className="relative">
                                        <input
                                            type={showAccessKey ? 'text' : 'password'}
                                            value={cdnAccessKey}
                                            onChange={e => setCdnAccessKey(e.target.value)}
                                            className="w-full h-9 px-3 pr-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors dark:text-white"
                                            placeholder="58c6dda356bb0570f615976aa3f5c537"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowAccessKey(!showAccessKey)}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-blue-500 transition-colors"
                                        >
                                            {showAccessKey ? <FiEyeOff size={15} /> : <FiEye size={15} />}
                                        </button>
                                    </div>
                                    <p className="text-[10px] text-slate-400 mt-1">ID akses API Cloudflare R2.</p>
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Secret Access Key</label>
                                    <div className="relative">
                                        <input
                                            type={showSecretKey ? 'text' : 'password'}
                                            value={cdnSecretKey}
                                            onChange={e => setCdnSecretKey(e.target.value)}
                                            className="w-full h-9 px-3 pr-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors dark:text-white"
                                            placeholder="••••••••••••••••••••••••"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowSecretKey(!showSecretKey)}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-blue-500 transition-colors"
                                        >
                                            {showSecretKey ? <FiEyeOff size={15} /> : <FiEye size={15} />}
                                        </button>
                                    </div>
                                    <p className="text-[10px] text-slate-400 mt-1">Disembunyikan (***) setelah disimpan.</p>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">CDN Custom Domain</label>
                                <input
                                    type="text"
                                    value={cdnCustomDomain}
                                    onChange={e => setCdnCustomDomain(e.target.value)}
                                    className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors dark:text-white"
                                    placeholder="https://abadijaya.web.id"
                                />
                                <p className="text-[10px] text-slate-400 mt-1">Domain custom yang terhubung ke bucket Anda (SSL aktif wajib).</p>
                            </div>

                            {saveSettings && (
                                <div className="pt-2 flex justify-end border-t border-slate-100 dark:border-slate-800">
                                    <button
                                        type="button"
                                        onClick={saveSettings}
                                        className="h-9 inline-flex items-center gap-1.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors"
                                    >
                                        <FiSave size={14} /> Simpan Konfigurasi CDN
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Sidebar Info */}
                <div className="space-y-4">
                    <div className="bg-white dark:bg-slate-900 rounded-xl p-4 sm:p-5 text-slate-800 dark:text-white border border-slate-200 dark:border-slate-800 shadow-xs">
                        <div className="flex items-center gap-2.5 mb-4">
                            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white">
                                <FiGlobe size={16} />
                            </div>
                            <h3 className="text-sm font-bold">Status CDN</h3>
                        </div>

                        <div className="space-y-2.5 text-xs">
                            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-2.5">
                                <span className="text-slate-500 dark:text-slate-400">Penyimpanan Aktif</span>
                                <span className="font-bold text-blue-400 uppercase tracking-wider">Cloudflare R2</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-slate-400">Custom Domain</span>
                                <div className="flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                    <span className="font-semibold text-emerald-400">Terhubung</span>
                                </div>
                            </div>
                        </div>

                        <p className="mt-4 text-[11px] text-slate-400 leading-relaxed">
                            Menggunakan CDN mengurangi beban bandwidth VPS Anda dan mempercepat loading foto bagi pelanggan.
                        </p>
                    </div>

                    <div className="bg-white dark:bg-slate-900 rounded-xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-2 mb-3">
                            <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 flex items-center justify-center">
                                <FiShield size={15} />
                            </div>
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">Tips Keamanan</h3>
                        </div>

                        <ul className="space-y-2">
                            {[
                                'Jangan pernah membagikan Secret Key di grup publik.',
                                'Gunakan API Token R2 dengan izin minimal (Read/Write) saja.',
                                'Backup database Anda secara rutin setelah mengubah konfigurasi krusial.'
                            ].map((tip, i) => (
                                <li key={i} className="flex gap-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                                    {tip}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
}
