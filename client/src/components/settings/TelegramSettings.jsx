import { useState } from 'react';
import { FiSend, FiZap, FiCheckCircle, FiAlertCircle, FiBell, FiShield, FiExternalLink, FiUsers, FiRefreshCw, FiEye, FiEyeOff, FiSave } from 'react-icons/fi';
import api from '../../services/api';
import Swal from 'sweetalert2';

export default function TelegramSettings({
    telegramBotToken, setTelegramBotToken,
    telegramChatId, setTelegramChatId,
    telegramEnabled, setTelegramEnabled,
    telegramStokKritis, setTelegramStokKritis,
    telegramLaporanKasir, setTelegramLaporanKasir,
    telegramSecurityAlert, setTelegramSecurityAlert,
    telegramErrorMonitoring, setTelegramErrorMonitoring,
    saveSettings
}) {
    const [testLoading, setTestLoading] = useState(false);
    const [showToken, setShowToken] = useState(false);
    const isEnabled = telegramEnabled === 'true' || telegramEnabled === true;

    const handleTestTelegram = async () => {
        if (!telegramBotToken || !telegramChatId) {
            Swal.fire('Error', 'Token dan Chat ID harus diisi', 'error');
            return;
        }

        setTestLoading(true);
        try {
            await api.post('/settings/test-telegram', {
                telegram_bot_token: telegramBotToken,
                telegram_chat_id: telegramChatId
            });
            Swal.fire('Berhasil', 'Pesan tes telah dikirim ke Telegram', 'success');
        } catch (error) {
            Swal.fire('Gagal', error.response?.data?.message || 'Gagal mengirim pesan tes', 'error');
        } finally {
            setTestLoading(false);
        }
    };

    return (
        <div className="space-y-4 pb-8">
            <div className="bg-sky-600 dark:bg-sky-700 rounded-xl p-4 text-white flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center border border-white/20 shrink-0">
                        <FiSend size={18} />
                    </div>
                    <div>
                        <h2 className="text-sm sm:text-base font-bold">Integrasi Telegram</h2>
                        <p className="text-xs text-sky-100">Sinkronisasi bot notifikasi & monitoring sistem</p>
                    </div>
                </div>
                <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider shrink-0 ${isEnabled ? 'bg-white/20 text-white' : 'bg-slate-900/30 text-sky-100'}`}>
                    {isEnabled ? 'Aktif' : 'Nonaktif'}
                </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 space-y-4">
                    <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800">
                        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100 dark:border-slate-800">
                            <h3 className="text-sm font-bold text-slate-800 dark:text-white">Bot Configuration</h3>
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="sr-only peer"
                                    checked={isEnabled}
                                    onChange={(e) => setTelegramEnabled(e.target.checked ? 'true' : 'false')}
                                />
                                <div className="w-10 h-5 bg-slate-200 dark:bg-slate-700 rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-sky-500" />
                                <span className="ml-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                                    {isEnabled ? 'Aktif' : 'Nonaktif'}
                                </span>
                            </label>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                                    <FiShield className="text-sky-500" size={12} /> Bot API Token
                                </label>
                                <div className="relative">
                                    <input
                                        type={showToken ? 'text' : 'password'}
                                        className="w-full h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 pr-9 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-colors"
                                        placeholder="••••••••••••••••••••••••"
                                        value={telegramBotToken}
                                        onChange={e => setTelegramBotToken(e.target.value)}
                                        autoComplete="off"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowToken(!showToken)}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-sky-500 transition-colors"
                                    >
                                        {showToken ? <FiEyeOff size={15} /> : <FiEye size={15} />}
                                    </button>
                                </div>
                                <p className="text-[10px] text-slate-400 mt-1">Token terenkripsi & rahasia. Jangan berikan kepada siapapun.</p>
                            </div>
                            <div>
                                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                                    <FiUsers className="text-sky-500" size={12} /> Target Chat ID / Group ID
                                </label>
                                <input
                                    className="w-full h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-colors tabular-nums"
                                    placeholder="-100123456789"
                                    value={telegramChatId}
                                    onChange={e => setTelegramChatId(e.target.value)}
                                />
                                <p className="text-[10px] text-slate-400 mt-1">ID User atau Grup tujuan notifikasi dikirimkan.</p>
                            </div>
                        </div>

                        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap justify-end gap-2">
                            <button
                                type="button"
                                onClick={handleTestTelegram}
                                disabled={testLoading || !isEnabled}
                                className={`h-9 flex items-center gap-1.5 px-3.5 rounded-lg text-xs font-semibold transition-colors ${testLoading || !isEnabled
                                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                                    : 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-600 hover:text-white'}`}
                            >
                                {testLoading ? <FiRefreshCw className="animate-spin" size={13} /> : <FiSend size={13} />}
                                Test Kirim Notifikasi
                            </button>
                            {saveSettings && (
                                <button
                                    type="button"
                                    onClick={saveSettings}
                                    className="h-9 flex items-center gap-1.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                                >
                                    <FiSave size={13} /> Simpan Pengaturan
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800">
                        <h3 className="text-sm font-bold text-slate-800 dark:text-white mb-3">Feature Scopes</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {[
                                {
                                    title: 'Notifikasi Stok Kritis',
                                    desc: 'Alert otomatis saat stok barang di bawah batas minimum.',
                                    icon: <FiBell className="text-rose-500" size={16} />,
                                    active: telegramStokKritis,
                                    toggle: () => setTelegramStokKritis(!telegramStokKritis)
                                },
                                {
                                    title: 'Laporan Penutupan Kasir',
                                    desc: 'Ringkasan omset harian dikirim saat kasir tutup buku.',
                                    icon: <FiCheckCircle className="text-emerald-500" size={16} />,
                                    active: telegramLaporanKasir,
                                    toggle: () => setTelegramLaporanKasir(!telegramLaporanKasir)
                                },
                                {
                                    title: 'Security Alert Login',
                                    desc: 'Notifikasi setiap ada admin yang masuk ke sistem.',
                                    icon: <FiShield className="text-blue-500" size={16} />,
                                    active: telegramSecurityAlert,
                                    toggle: () => setTelegramSecurityAlert(!telegramSecurityAlert)
                                },
                                {
                                    title: 'Error Monitoring',
                                    desc: 'Push notification jika terjadi crash pada server.',
                                    icon: <FiAlertCircle className="text-orange-500" size={16} />,
                                    active: telegramErrorMonitoring,
                                    toggle: () => setTelegramErrorMonitoring(!telegramErrorMonitoring)
                                },
                            ].map((item, i) => (
                                <div key={i} className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start gap-3">
                                    <div className="p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0">
                                        {item.icon}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between gap-2 mb-0.5">
                                            <h4 className="text-xs font-bold text-slate-800 dark:text-white truncate">{item.title}</h4>
                                            <button
                                                type="button"
                                                onClick={item.toggle}
                                                className={`w-8 h-4.5 rounded-full transition-colors relative shrink-0 ${item.active ? 'bg-sky-500' : 'bg-slate-300 dark:bg-slate-700'}`}
                                            >
                                                <div className={`absolute top-0.5 w-3.5 h-3.5 bg-white rounded-full transition-all shadow-sm ${item.active ? 'left-4' : 'left-0.5'}`} />
                                            </button>
                                        </div>
                                        <p className="text-[11px] text-slate-500 leading-relaxed">{item.desc}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="space-y-4">
                    <div className="bg-white dark:bg-slate-900 rounded-xl p-4 sm:p-5 text-slate-800 dark:text-white border border-slate-200 dark:border-slate-800 shadow-xs">
                        <h3 className="text-sm font-bold mb-3">Panduan Koneksi</h3>
                        <div className="space-y-2.5">
                            {[
                                { step: '01', text: 'Cari @BotFather di Telegram dan buat bot baru.' },
                                { step: '02', text: 'Salin API Token yang diberikan ke kolom di samping.' },
                                { step: '03', text: 'Cari @userinfobot untuk mendapatkan Chat ID Anda.' },
                                { step: '04', text: 'Nyalakan switch Aktif dan Simpan Pengaturan.' },
                            ].map((item, i) => (
                                <div key={i} className="flex gap-2.5">
                                    <span className="text-xs font-bold text-sky-600 dark:text-sky-400 tabular-nums shrink-0">{item.step}</span>
                                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{item.text}</p>
                                </div>
                            ))}
                        </div>
                        <a
                            href="https://core.telegram.org/bots"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-4 h-9 flex items-center justify-center gap-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-xs font-semibold transition-colors"
                        >
                            <FiExternalLink size={13} /> Dokumentasi Bot Telegram
                        </a>
                    </div>

                    <div className="p-4 bg-sky-50 dark:bg-sky-950/30 rounded-xl border border-sky-100 dark:border-sky-900/50 flex gap-2.5">
                        <FiZap className="text-sky-500 shrink-0 mt-0.5" size={16} />
                        <div>
                            <h4 className="text-xs font-bold text-sky-800 dark:text-sky-400 mb-0.5">Real-time Advantage</h4>
                            <p className="text-[11px] text-sky-700/80 dark:text-sky-400/80 leading-relaxed">
                                Tim manajemen mendapatkan alert stok kritis secara instan tanpa harus membuka dashboard POS secara berkala.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
