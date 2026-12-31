import { useState } from 'react';
import { FiSliders, FiSave, FiArrowLeft, FiPlus, FiDownload } from 'react-icons/fi';
import PageHeader from '../components/ui/PageHeader';
import ViewModeToggle from '../components/ui/ViewModeToggle';

export default function AssignmentSettingsPage({ onNavigate }) {
    const [limit, setLimit] = useState(5);
    const [viewMode, setViewMode] = useState('card');

    const technicians = [
        { id: 'TECH-001', name: 'Andi Saputra', initials: 'AS', skills: ['Digital Printing', 'Offset'], auto: true, current: 3, max: 5, status: 'Optimal', statusColor: 'green' },
        { id: 'TECH-005', name: 'Rina Marlina', initials: 'RM', skills: ['Jilid & Finishing'], auto: false, current: 5, max: 5, status: 'Penuh', statusColor: 'red' },
        { id: 'TECH-008', name: 'Dedi Wijaya', initials: 'DW', skills: ['Offset', 'Digital Printing'], auto: false, current: 1, max: 5, status: 'Ringan', statusColor: 'slate' },
    ];

    const logs = [
        { id: 1, type: 'auto', title: 'Sistem Otomatis', action: 'menugaskan', target: 'SPK #2901', desc: '(Brosur 500 eks) kepada', name: 'Andi Saputra', time: 'Hari ini, 14:20 • Berdasarkan keahlian Digital Printing', badge: 'BERHASIL', badgeColor: 'green' },
        { id: 2, type: 'manual', title: 'Budi Santoso (Owner)', action: 'mengubah prioritas teknisi', target: '', desc: '', name: 'Dedi Wijaya', extra: 'menjadi Tinggi.', time: 'Kemarin, 16:45 • Perubahan Manual', badge: 'UPDATE', badgeColor: 'blue' },
        { id: 3, type: 'error', title: 'Sistem Otomatis', action: 'gagal menugaskan', target: 'SPK #2899', desc: '. Semua teknisi mencapai batas maksimal.', name: '', time: 'Kemarin, 11:30 • Antrean dialihkan ke manual', badge: 'OVERLOAD', badgeColor: 'red' },
    ];

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1400px] mx-auto">
            <PageHeader
                icon={<FiSliders />}
                title="Pengaturan Penugasan & Beban Kerja"
                subtitle="Kelola algoritma distribusi tugas dan kapasitas teknisi cetak"
                actions={
                    <>
                        <button
                            onClick={() => onNavigate('production-queue')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                        >
                            <FiArrowLeft size={14} /> Kembali
                        </button>
                        <button className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors">
                            <FiSave size={14} /> Simpan Perubahan
                        </button>
                    </>
                }
            />

            {/* Section 1: Kapasitas & Batas Beban Kerja */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col md:flex-row gap-4 items-center">
                <div className="flex-1 space-y-1">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Batas Maksimal Tugas (Work-in-Progress)</h3>
                    <p className="text-xs text-slate-500 leading-relaxed">
                        Tentukan jumlah maksimal SPK yang dapat ditangani satu teknisi secara bersamaan untuk menjaga kualitas cetakan.
                    </p>
                </div>
                <div className="w-full md:w-80 space-y-2.5 bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200/70 dark:border-slate-800">
                    <div className="flex items-center justify-between text-xs font-medium">
                        <span className="text-slate-600 dark:text-slate-300">
                            Batas Limit: <strong className="text-blue-600 dark:text-blue-400 text-sm ml-1 tabular-nums">{limit} Tugas</strong>
                        </span>
                        <span className="bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 text-[10px] font-bold px-2 py-0.5 rounded">Rekomendasi: 5</span>
                    </div>
                    <input
                        type="range"
                        min={1}
                        max={10}
                        value={limit}
                        onChange={(e) => setLimit(Number(e.target.value))}
                        className="w-full accent-blue-600 cursor-pointer"
                    />
                    <div className="flex justify-between text-[11px] font-semibold text-slate-400 tabular-nums">
                        <span>1</span><span>5</span><span>10</span>
                    </div>
                </div>
            </div>

            {/* Section 2: Daftar Teknisi & Keahlian */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60 dark:bg-slate-800/30">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">Daftar Teknisi &amp; Keahlian</h3>
                    <div className="flex items-center gap-2">
                        <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />
                        <button className="h-9 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1.5">
                            <FiPlus size={13} /> Tambah Teknisi
                        </button>
                    </div>
                </div>
                {viewMode === 'card' ? (
                    <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {technicians.map((t, idx) => (
                            <div
                                key={t.id}
                                className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2.5 hover:border-blue-400/70 dark:hover:border-blue-500/50 transition-colors"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2.5">
                                        <div className={`size-9 rounded-lg flex items-center justify-center font-bold text-xs ${idx === 0 ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600' : idx === 1 ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600' : 'bg-amber-50 dark:bg-amber-900/30 text-amber-600'}`}>
                                            {t.initials}
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-slate-800 dark:text-white">{t.name}</p>
                                            <p className="text-[11px] text-slate-400 tabular-nums">ID: {t.id}</p>
                                        </div>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer" title="Prioritas Otomatis">
                                        <input type="checkbox" className="sr-only peer" checked={t.auto} readOnly />
                                        <div className="w-9 h-5 bg-slate-200 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-4 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600" />
                                    </label>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {t.skills.map((s, i) => (
                                        <span key={i} className={`px-2 py-0.5 text-[10px] font-semibold rounded ${i === 0 ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'}`}>
                                            {s}
                                        </span>
                                    ))}
                                </div>
                                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
                                    <div className="flex-1">
                                        <div className="flex justify-between text-[11px] font-semibold mb-1 tabular-nums">
                                            <span className="text-slate-600 dark:text-slate-300">Beban: {t.current} / {t.max}</span>
                                            <span className={t.statusColor === 'green' ? 'text-emerald-600 dark:text-emerald-400' : t.statusColor === 'red' ? 'text-rose-500' : 'text-slate-500'}>{t.status}</span>
                                        </div>
                                        <div className="h-1.5 bg-slate-200/70 dark:bg-slate-800 rounded-full overflow-hidden">
                                            <div className={`h-full rounded-full ${t.statusColor === 'green' ? 'bg-emerald-500' : t.statusColor === 'red' ? 'bg-rose-500' : 'bg-blue-500'}`} style={{ width: `${(t.current / t.max) * 100}%` }} />
                                        </div>
                                    </div>
                                    <button className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-md transition-colors">
                                        <span className="material-symbols-outlined text-lg">edit_note</span>
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse md:min-w-[680px]">
                        <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800">
                            <tr>
                                <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Teknisi</th>
                                <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Keahlian Utama</th>
                                <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-center">Prioritas Otomatis</th>
                                <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Status Beban</th>
                                <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {technicians.map((t, idx) => (
                                <tr key={t.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                                    <td className="py-2.5 px-3">
                                        <div className="flex items-center gap-2.5">
                                            <div className={`size-8 rounded-lg flex items-center justify-center font-bold text-xs ${idx === 0 ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600' : idx === 1 ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600' : 'bg-amber-50 dark:bg-amber-900/30 text-amber-600'}`}>
                                                {t.initials}
                                            </div>
                                            <div>
                                                <p className="text-xs font-bold text-slate-800 dark:text-white">{t.name}</p>
                                                <p className="text-[11px] text-slate-400">ID: {t.id}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="py-2.5 px-3">
                                        <div className="flex flex-wrap gap-1.5">
                                            {t.skills.map((s, i) => (
                                                <span key={i} className={`px-2 py-0.5 text-[10px] font-semibold rounded ${i === 0 ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'}`}>
                                                    {s}
                                                </span>
                                            ))}
                                        </div>
                                    </td>
                                    <td className="py-2.5 px-3 text-center">
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input type="checkbox" className="sr-only peer" checked={t.auto} readOnly />
                                            <div className="w-10 h-5 bg-slate-200 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                                        </label>
                                    </td>
                                    <td className="py-2.5 px-3">
                                        <div className="w-full max-w-[140px]">
                                            <div className="flex justify-between text-[11px] font-semibold mb-1 tabular-nums">
                                                <span className="text-slate-600 dark:text-slate-300">{t.current} / {t.max}</span>
                                                <span className={t.statusColor === 'green' ? 'text-emerald-600 dark:text-emerald-400' : t.statusColor === 'red' ? 'text-rose-500' : 'text-slate-500'}>{t.status}</span>
                                            </div>
                                            <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                                <div className={`h-full rounded-full ${t.statusColor === 'green' ? 'bg-emerald-500' : t.statusColor === 'red' ? 'bg-rose-500' : 'bg-blue-500'}`} style={{ width: `${(t.current / t.max) * 100}%` }}></div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="py-2.5 px-3 text-right">
                                        <button className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-md transition-colors">
                                            <span className="material-symbols-outlined text-lg">edit_note</span>
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                )}
            </div>

            {/* Section 3: Log Riwayat Penugasan */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/60 dark:bg-slate-800/30">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">Log Riwayat Penugasan Otomatis</h3>
                    <button className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-lg flex items-center gap-1.5 hover:bg-slate-50">
                        <FiDownload size={13} /> Unduh Audit Log
                    </button>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {logs.map((log) => (
                        <div key={log.id} className="p-3.5 flex flex-col sm:flex-row items-start sm:items-center gap-3 hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                            <div className={`size-9 rounded-lg flex items-center justify-center shrink-0 ${log.type === 'auto' ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600' : log.type === 'manual' ? 'bg-slate-100 dark:bg-slate-800 text-slate-500' : 'bg-rose-50 dark:bg-rose-900/20 text-rose-600'}`}>
                                <span className="material-symbols-outlined text-lg">
                                    {log.type === 'auto' ? 'auto_fix_high' : log.type === 'manual' ? 'person' : 'priority_high'}
                                </span>
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-xs text-slate-700 dark:text-slate-300">
                                    <strong className="text-slate-900 dark:text-white">{log.title}</strong> {log.action}{' '}
                                    {log.target && <span className={log.type === 'error' ? 'text-rose-600 font-semibold' : 'text-blue-600 font-semibold'}>{log.target}</span>}
                                    {log.desc && <span> {log.desc}</span>}
                                    {log.name && <strong className="text-slate-900 dark:text-white"> {log.name}</strong>}
                                    {log.extra && <span> {log.extra}</span>}
                                </p>
                                <p className="text-[11px] text-slate-400 mt-0.5">{log.time}</p>
                            </div>
                            <span className={`px-2.5 py-0.5 text-[10px] font-bold rounded-full uppercase ${log.badgeColor === 'green' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : log.badgeColor === 'blue' ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' : 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400'}`}>
                                {log.badge}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Smart Load Balancing Toggle Card */}
            <div className="bg-blue-50/60 dark:bg-blue-900/15 border border-blue-200/70 dark:border-blue-800/50 rounded-xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="flex items-center gap-3.5">
                    <div className="size-10 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-xl">insights</span>
                    </div>
                    <div>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white">AI Smart Load Balancing</h4>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                            Distribusikan tugas otomatis berdasarkan kerumitan SPK, tenggat waktu, dan kecepatan historis teknisi.
                        </p>
                    </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input type="checkbox" className="sr-only peer" checked readOnly />
                    <div className="w-11 h-6 bg-slate-200 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
            </div>
        </div>
    );
}
