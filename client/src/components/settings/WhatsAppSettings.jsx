import { useState, useEffect } from 'react';
import { FiMessageSquare, FiSave, FiSettings, FiRefreshCcw, FiKey, FiLink, FiCheckCircle, FiSend, FiSmartphone, FiLogOut, FiZap, FiInfo, FiEye, FiEyeOff, FiGlobe } from 'react-icons/fi';
import api from '../../services/api';
import Swal from 'sweetalert2';

export default function WhatsAppSettings({
    waGatewayUrl, setWaGatewayUrl,
    waApiKey, setWaApiKey,
    waSenderNumber,
    waTemplateInv, setWaTemplateInv,
    waTemplateProcess, setWaTemplateProcess,
    waTemplateDone, setWaTemplateDone,
    waTemplateKasir, setWaTemplateKasir,
    saveSettings
}) {
    const [status, setStatus] = useState({ status: 'disconnected', qr: null, info: null });
    const [loadingStatus, setLoadingStatus] = useState(false);
    const [testLoading, setTestLoading] = useState(false);
    const [showApiKey, setShowApiKey] = useState(false);
    const [testForm, setTestForm] = useState({ to: '', message: 'Tes pesan dari sistem POS Abadi Jaya.' });

    const showToast = (msg, icon) => {
        const Toast = Swal.mixin({
            toast: true,
            position: 'top-end',
            showConfirmButton: false,
            timer: 3000,
            timerProgressBar: true
        });
        Toast.fire({ icon, title: msg });
    };

    const fetchStatus = async () => {
        try {
            const res = await api.get('/wa-gateway/status');
            setStatus(res.data);
        } catch {
            console.error('Failed to fetch WA status');
        }
    };

    useEffect(() => {
        fetchStatus();
        const interval = setInterval(fetchStatus, 5000);
        return () => clearInterval(interval);
    }, []);

    const handleInit = async () => {
        setLoadingStatus(true);
        try {
            await api.post('/wa-gateway/init');
            showToast('Inisialisasi dimulai...', 'info');
            fetchStatus();
        } catch {
            showToast('Gagal memulai inisialisasi', 'error');
        } finally {
            setLoadingStatus(false);
        }
    };

    const handleLogout = async () => {
        const res = await Swal.fire({
            title: 'Logout WhatsApp?',
            text: 'Anda harus men-scan ulang QR code untuk menghubungkan kembali.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            confirmButtonText: 'Ya, Logout'
        });
        if (!res.isConfirmed) return;

        try {
            await api.post('/wa-gateway/logout');
            fetchStatus();
            showToast('Berhasil logout', 'success');
        } catch {
            showToast('Gagal logout', 'error');
        }
    };

    const handleTestSend = async () => {
        if (!testForm.to || !testForm.message) {
            showToast('Lengkapi nomor tujuan & pesan!', 'warning');
            return;
        }
        setTestLoading(true);
        try {
            await api.post('/wa-gateway/test', testForm);
            Swal.fire({
                icon: 'success',
                title: 'Terkirim!',
                text: 'Pesan tes berhasil dikirim ke ' + testForm.to,
                confirmButtonColor: '#10b981'
            });
        } catch (error) {
            Swal.fire({
                icon: 'error',
                title: 'Gagal Kirim',
                text: error.response?.data?.message || 'Terjadi kesalahan sistem.',
                confirmButtonColor: '#ef4444'
            });
        } finally {
            setTestLoading(false);
        }
    };

    return (
        <div className="space-y-4 pb-8">
            {/* Compact Header Banner */}
            <div className="bg-emerald-600 dark:bg-emerald-700 rounded-xl p-4 text-white flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center border border-white/20 shrink-0">
                        <FiMessageSquare size={20} />
                    </div>
                    <div>
                        <h3 className="text-sm sm:text-base font-bold">WhatsApp Gateway</h3>
                        <p className="text-emerald-100 text-xs">Konfigurasi API Notifikasi & Otomatisasi Pesan Pelanggan</p>
                    </div>
                </div>
                <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider shrink-0 ${status.status === 'ready' ? 'bg-white/20 text-white' : 'bg-slate-900/30 text-emerald-100'}`}>
                    {status.status === 'ready' ? 'Terhubung' : status.status}
                </span>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                {/* Left Column */}
                <div className="xl:col-span-4 space-y-4">
                    {/* Gateway Config */}
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-3 flex items-center gap-2">
                            <FiSettings className="text-emerald-500" size={14} /> Gateway Config
                        </h4>
                        <div className="space-y-3">
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Gateway URL</label>
                                <div className="relative">
                                    <FiGlobe className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                    <input
                                        type="text"
                                        className="w-full h-9 pl-9 pr-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors dark:text-white"
                                        placeholder="https://wa.yourdomain.com"
                                        value={waGatewayUrl}
                                        onChange={e => setWaGatewayUrl(e.target.value)}
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">API Key</label>
                                <div className="relative">
                                    <FiKey className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                    <input
                                        type={showApiKey ? 'text' : 'password'}
                                        className="w-full h-9 pl-9 pr-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors dark:text-white"
                                        placeholder="API Key..."
                                        value={waApiKey}
                                        onChange={e => setWaApiKey(e.target.value)}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowApiKey(!showApiKey)}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-emerald-500 transition-colors"
                                    >
                                        {showApiKey ? <FiEyeOff size={14} /> : <FiEye size={14} />}
                                    </button>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={saveSettings}
                                className="w-full h-9 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
                            >
                                <FiSave size={14} /> Simpan Gateway
                            </button>
                        </div>
                    </div>

                    {/* Connection Status */}
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-3 flex items-center gap-2">
                            <FiZap className="text-amber-500" size={14} /> Koneksi Gateway
                        </h4>

                        <div className="flex flex-col items-center">
                            {status.status === 'qr' && status.qr ? (
                                <div className="space-y-3 text-center">
                                    <div className="p-2.5 bg-white rounded-xl border border-slate-200 inline-block">
                                        <img src={status.qr} alt="WA QR Code" className="w-40 h-40 mx-auto" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-slate-800 dark:text-white uppercase">Tautkan Perangkat</p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">Buka WhatsApp &gt; Perangkat Tertaut &gt; Tautkan Perangkat.</p>
                                    </div>
                                </div>
                            ) : status.status === 'ready' ? (
                                <div className="space-y-3 text-center w-full">
                                    <div className="w-14 h-14 rounded-full bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 flex items-center justify-center mx-auto">
                                        <FiCheckCircle size={28} />
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-slate-800 dark:text-white">Terhubung</p>
                                        <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">{status.info?.pushname || 'WhatsApp Session'}</p>
                                        <p className="text-[11px] text-slate-400 tabular-nums">{status.info?.wid?.user || waSenderNumber}</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleLogout}
                                        className="w-full h-9 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-lg text-xs font-semibold hover:bg-rose-600 hover:text-white transition-colors flex items-center justify-center gap-1.5"
                                    >
                                        <FiLogOut size={14} /> Putuskan Koneksi
                                    </button>
                                </div>
                            ) : (status.status === 'connecting' || status.status === 'loading') ? (
                                <div className="space-y-3 text-center w-full py-6">
                                    <div className="relative w-14 h-14 mx-auto">
                                        <div className="w-14 h-14 rounded-full border-4 border-slate-100 dark:border-slate-800 border-t-emerald-500 animate-spin" />
                                        <div className="absolute inset-0 flex items-center justify-center text-emerald-500">
                                            <FiRefreshCcw size={18} />
                                        </div>
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-slate-800 dark:text-white">Menyiapkan Browser...</p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">Membuka jalur komunikasi WhatsApp. Mohon tunggu.</p>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-3 text-center w-full py-2">
                                    <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
                                        <FiSmartphone size={22} />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-slate-800 dark:text-white">Siap Menghubungkan</p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">Klik tombol di bawah untuk memunculkan QR Code.</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleInit}
                                        disabled={loadingStatus}
                                        className="w-full h-9 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
                                    >
                                        {loadingStatus ? <FiRefreshCcw className="animate-spin" size={14} /> : <FiLink size={14} />}
                                        Tautkan Sekarang
                                    </button>
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            const res = await Swal.fire({
                                                title: 'Reset Sesi WhatsApp?',
                                                text: 'Ini akan menghapus semua cache sesi dan mengulang dari awal. Gunakan jika QR tidak muncul.',
                                                icon: 'warning',
                                                showCancelButton: true,
                                                confirmButtonText: 'Ya, Reset'
                                            });
                                            if (!res.isConfirmed) return;
                                            try {
                                                await api.post('/wa-gateway/reset');
                                                showToast('Sesi berhasil direset', 'success');
                                                fetchStatus();
                                            } catch {
                                                showToast('Gagal reset sesi', 'error');
                                            }
                                        }}
                                        className="w-full py-1 text-[11px] font-semibold text-slate-400 hover:text-rose-500 transition-colors"
                                    >
                                        Mulai Ulang / Reset Sesi
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Test Send */}
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-3 flex items-center gap-2">
                            <FiSend className="text-blue-500" size={14} /> Test Kirim Pesan
                        </h4>
                        <div className="space-y-3">
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Nomor Tujuan</label>
                                <input
                                    type="text"
                                    className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors dark:text-white tabular-nums"
                                    placeholder="628123..."
                                    value={testForm.to}
                                    onChange={e => setTestForm({ ...testForm, to: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Pesan</label>
                                <textarea
                                    rows="2"
                                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors dark:text-white resize-none"
                                    value={testForm.message}
                                    onChange={e => setTestForm({ ...testForm, message: e.target.value })}
                                />
                            </div>
                            <button
                                type="button"
                                onClick={handleTestSend}
                                disabled={testLoading || status.status !== 'ready'}
                                className={`w-full h-9 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${status.status === 'ready'
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'}`}
                            >
                                {testLoading ? <FiRefreshCcw className="animate-spin" size={14} /> : <FiSend size={14} />}
                                Kirim Pesan Tes
                            </button>
                        </div>
                    </div>
                </div>

                {/* Right Column: Templates */}
                <div className="xl:col-span-8">
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
                        <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-slate-100 dark:border-slate-800">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2">
                                <FiMessageSquare className="text-emerald-500" size={15} /> Template Notifikasi Otomatis
                            </h4>
                            <span className="px-2 py-0.5 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 text-[10px] font-semibold rounded">
                                Global Variables Enabled
                            </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <div className="flex justify-between items-center mb-1.5">
                                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Invoice (Baru)</label>
                                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400">{'{{name}}'}, {'{{invoice}}'}, {'{{total}}'}</span>
                                </div>
                                <textarea
                                    rows="4"
                                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors dark:text-white resize-none"
                                    value={waTemplateInv}
                                    onChange={e => setWaTemplateInv(e.target.value)}
                                    placeholder="Template saat transaksi baru dibuat..."
                                />
                            </div>

                            <div>
                                <div className="flex justify-between items-center mb-1.5">
                                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Update Proses</label>
                                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400">{'{{name}}'}, {'{{invoice}}'}</span>
                                </div>
                                <textarea
                                    rows="4"
                                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors dark:text-white resize-none"
                                    value={waTemplateProcess}
                                    onChange={e => setWaTemplateProcess(e.target.value)}
                                    placeholder="Template saat pesanan masuk tahap produksi..."
                                />
                            </div>

                            <div>
                                <div className="flex justify-between items-center mb-1.5">
                                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Pesanan Selesai</label>
                                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400">{'{{name}}'}, {'{{invoice}}'}</span>
                                </div>
                                <textarea
                                    rows="4"
                                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors dark:text-white resize-none"
                                    value={waTemplateDone}
                                    onChange={e => setWaTemplateDone(e.target.value)}
                                    placeholder="Template saat pesanan siap diambil..."
                                />
                            </div>

                            <div>
                                <div className="flex justify-between items-center mb-1.5">
                                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Laporan Kasir (Internal)</label>
                                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400">{'{{invoice}}'}, {'{{total}}'}, {'{{user}}'}</span>
                                </div>
                                <textarea
                                    rows="4"
                                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors dark:text-white resize-none"
                                    value={waTemplateKasir}
                                    onChange={e => setWaTemplateKasir(e.target.value)}
                                    placeholder="Template untuk laporan transaksi internal..."
                                />
                            </div>
                        </div>

                        <div className="mt-4 p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
                                    <FiInfo className="text-blue-500" size={13} /> Panduan Variabel
                                </h5>
                                <div className="flex flex-wrap gap-4">
                                    {[
                                        { tag: '{{name}}', desc: 'Pelanggan' },
                                        { tag: '{{invoice}}', desc: 'Invoice' },
                                        { tag: '{{total}}', desc: 'Tagihan' },
                                        { tag: '{{user}}', desc: 'Kasir' },
                                    ].map(item => (
                                        <div key={item.tag} className="flex items-center gap-1.5 text-[11px]">
                                            <code className="font-bold text-emerald-600 dark:text-emerald-400">{item.tag}</code>
                                            <span className="text-slate-500">{item.desc}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={saveSettings}
                                className="h-9 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 shrink-0"
                            >
                                <FiSave size={14} /> Simpan Template
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
