import { useState } from 'react';
import { FiEdit, FiSave, FiFile, FiTrash2, FiPrinter, FiPlus, FiBook, FiTag, FiInfo } from 'react-icons/fi';
import Swal from 'sweetalert2';
import ViewModeToggle from '../ui/ViewModeToggle';

export default function PricingSettings({
    tarifDesainPerJam, setTarifDesainPerJam,
    printPrices, setPrintPrices,
    printPage, setPrintPage,
    bindPrices, setBindPrices,
    bindPage, setBindPage,
    fcDiscounts, setFcDiscounts,
    saveSettings, pageSize
}) {
    const [viewMode, setViewMode] = useState('card');

    return (
        <div className="space-y-4 pb-8">
            {/* Tarif Desain */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-blue-50/40 dark:bg-blue-900/10">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                            <FiEdit size={16} />
                        </div>
                        <div>
                            <h4 className="font-bold text-slate-900 dark:text-white text-sm leading-tight">Tarif Desain per Jam</h4>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Biaya kerja desain per jam (digunakan di modul Desain &amp; Offset)</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 w-full md:w-auto">
                        <div className="relative flex-1 md:w-52">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-semibold">Rp</span>
                            <input
                                type="number"
                                className="w-full h-9 pl-9 pr-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-bold tabular-nums outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white"
                                value={tarifDesainPerJam}
                                onChange={(e) => setTarifDesainPerJam(e.target.value)}
                            />
                        </div>
                        <button
                            onClick={saveSettings}
                            className="h-9 px-3.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 shrink-0"
                        >
                            <FiSave size={14} />
                            <span className="hidden sm:inline">Simpan</span>
                        </button>
                    </div>
                </div>
            </div>

            <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Daftar Tarif Layanan &amp; Diskon</span>
                <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />
            </div>

            {/* Master Harga Fotocopy (Dipindahkan ke Data Barang sebagai Jasa) */}
            <div className="bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/60 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3">
                    <div className="size-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                        <FiFile size={20} />
                    </div>
                    <div>
                        <h4 className="font-bold text-slate-900 dark:text-white text-sm">Tarif Fotocopy & Jasa Terpusat di Data Barang</h4>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                            Tarif fotocopy kini dikelola langsung di menu <strong>Data Master &rarr; Data Inventori / Barang</strong> dengan pilihan tipe <strong>Jasa</strong> (bebas stok) agar terintegrasi langsung dengan kasir POS.
                        </p>
                    </div>
                </div>
            </div>

            {/* Master Harga Print */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-slate-50/60 dark:bg-slate-800/40">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-orange-50 dark:bg-orange-900/30 flex items-center justify-center text-orange-600">
                            <FiPrinter size={16} />
                        </div>
                        <h3 className="font-bold text-slate-800 dark:text-white text-sm">Master Harga Jasa Print</h3>
                    </div>
                    <div className="flex w-full sm:w-auto gap-2">
                        <button className="flex-1 sm:flex-none h-8 flex items-center justify-center gap-1.5 px-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition-colors text-xs font-semibold" onClick={() => {
                            setPrintPrices([...printPrices, { id: Date.now().toString(), paper: 'HVS A4', color: 'bw', side: '1', price: 0 }]);
                        }}><FiPlus size={13} /> Tambah</button>
                        <button className="flex-1 sm:flex-none h-8 flex items-center justify-center gap-1.5 px-3.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-xs font-semibold" onClick={saveSettings}><FiSave size={13} /> Simpan</button>
                    </div>
                </div>
                <div className="p-3 sm:p-4">
                    {viewMode === 'card' ? (
                        printPrices.length === 0 ? (
                            <div className="py-8 text-center text-xs text-slate-400">Belum ada data harga print</div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                {printPrices.slice((printPage - 1) * pageSize, printPage * pageSize).map((p, idx) => {
                                    const realIdx = (printPage - 1) * pageSize + idx;
                                    return (
                                        <div key={p.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 hover:border-blue-300 dark:hover:border-blue-700 transition-colors flex flex-col gap-2.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 truncate">{p.paper || 'Kertas Print'}</span>
                                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300 shrink-0">
                                                        {p.color === 'bw' ? 'B/W' : 'Warna'} • {(p.side || '1') === '2' ? '2 Sisi' : '1 Sisi'}
                                                    </span>
                                                </div>
                                                <button
                                                    title="Hapus"
                                                    className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-colors shrink-0"
                                                    onClick={async () => {
                                                        const result = await Swal.fire({
                                                            title: 'Hapus Harga Print?',
                                                            text: `Hapus harga Print ${p.paper} ${p.color === 'bw' ? 'B/W' : 'Warna'}?`,
                                                            icon: 'warning',
                                                            showCancelButton: true,
                                                            confirmButtonColor: '#ef4444',
                                                            confirmButtonText: 'Ya, Hapus!',
                                                            cancelButtonText: 'Batal'
                                                        });
                                                        if (result.isConfirmed) {
                                                            setPrintPrices(printPrices.filter((_, i) => i !== realIdx));
                                                        }
                                                    }}
                                                >
                                                    <FiTrash2 size={14} />
                                                </button>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2">
                                                <div className="col-span-2">
                                                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Jenis Kertas</label>
                                                    <input
                                                        className="w-full h-9 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white font-medium"
                                                        value={p.paper}
                                                        onChange={(e) => {
                                                            const newPrices = [...printPrices];
                                                            newPrices[realIdx] = { ...newPrices[realIdx], paper: e.target.value };
                                                            setPrintPrices(newPrices);
                                                        }}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Warna</label>
                                                    <select
                                                        className="h-9 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs px-2.5 outline-none focus:ring-2 focus:ring-blue-500/20 w-full dark:text-white font-medium"
                                                        value={p.color}
                                                        onChange={(e) => {
                                                            const newPrices = [...printPrices];
                                                            newPrices[realIdx] = { ...newPrices[realIdx], color: e.target.value };
                                                            setPrintPrices(newPrices);
                                                        }}
                                                    >
                                                        <option value="bw">Hitam Putih</option>
                                                        <option value="color">Berwarna</option>
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Sisi</label>
                                                    <select
                                                        className="h-9 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs px-2.5 outline-none focus:ring-2 focus:ring-blue-500/20 w-full dark:text-white font-medium"
                                                        value={p.side || '1'}
                                                        onChange={(e) => {
                                                            const newPrices = [...printPrices];
                                                            newPrices[realIdx] = { ...newPrices[realIdx], side: e.target.value };
                                                            setPrintPrices(newPrices);
                                                        }}
                                                    >
                                                        <option value="1">1 Sisi</option>
                                                        <option value="2">Bolak-balik</option>
                                                    </select>
                                                </div>
                                                <div className="col-span-2">
                                                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Harga / Lembar</label>
                                                    <div className="relative w-full">
                                                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-[11px] font-semibold">Rp</span>
                                                        <input
                                                            type="number"
                                                            className="h-9 pl-8 pr-3 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white font-bold tabular-nums"
                                                            value={p.price}
                                                            onChange={(e) => {
                                                                const newPrices = [...printPrices];
                                                                newPrices[realIdx].price = e.target.value;
                                                                setPrintPrices(newPrices);
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )
                    ) : (
                    <div className="overflow-auto">
                        <table className="w-full text-left border-collapse md:min-w-[600px]">
                            <thead>
                                <tr className="border-b border-slate-100 dark:border-slate-800">
                                    <th className="px-4 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Jenis Kertas</th>
                                    <th className="px-4 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Warna</th>
                                    <th className="px-4 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Sisi</th>
                                    <th className="px-4 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Harga (Rp) / Lembar</th>
                                    <th className="px-4 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                                {printPrices.slice((printPage - 1) * pageSize, printPage * pageSize).map((p, idx) => {
                                    const realIdx = (printPage - 1) * pageSize + idx;
                                    return (
                                        <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                                            <td className="px-4 py-2">
                                                <input className="w-full max-w-[200px] h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white font-medium" value={p.paper} onChange={(e) => {
                                                    const newPrices = [...printPrices];
                                                    newPrices[realIdx] = { ...newPrices[realIdx], paper: e.target.value };
                                                    setPrintPrices(newPrices);
                                                }} />
                                            </td>
                                            <td className="px-4 py-2">
                                                <select className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs px-2.5 outline-none focus:ring-2 focus:ring-blue-500/20 w-full max-w-[140px] dark:text-white font-medium" value={p.color} onChange={(e) => {
                                                    const newPrices = [...printPrices];
                                                    newPrices[realIdx] = { ...newPrices[realIdx], color: e.target.value };
                                                    setPrintPrices(newPrices);
                                                }}>
                                                    <option value="bw">Hitam Putih</option>
                                                    <option value="color">Berwarna</option>
                                                </select>
                                            </td>
                                            <td className="px-4 py-2">
                                                <select className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs px-2.5 outline-none focus:ring-2 focus:ring-blue-500/20 w-full max-w-[120px] dark:text-white font-medium" value={p.side || '1'} onChange={(e) => {
                                                    const newPrices = [...printPrices];
                                                    newPrices[realIdx] = { ...newPrices[realIdx], side: e.target.value };
                                                    setPrintPrices(newPrices);
                                                }}>
                                                    <option value="1">1 Sisi</option>
                                                    <option value="2">Bolak-balik</option>
                                                </select>
                                            </td>
                                            <td className="px-4 py-2">
                                                <div className="relative w-full max-w-[130px]">
                                                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-[11px] font-semibold">Rp</span>
                                                    <input type="number" className="h-9 pl-8 pr-3 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white font-bold tabular-nums"
                                                        value={p.price}
                                                        onChange={(e) => {
                                                            const newPrices = [...printPrices];
                                                            newPrices[realIdx].price = e.target.value;
                                                            setPrintPrices(newPrices);
                                                        }}
                                                    />
                                                </div>
                                            </td>
                                            <td className="px-4 py-2 text-right">
                                                <button className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-colors" onClick={async () => {
                                                    const result = await Swal.fire({
                                                        title: 'Hapus Harga Print?',
                                                        text: `Hapus harga Print ${p.paper} ${p.color === 'bw' ? 'B/W' : 'Warna'}?`,
                                                        icon: 'warning',
                                                        showCancelButton: true,
                                                        confirmButtonColor: '#ef4444',
                                                        confirmButtonText: 'Ya, Hapus!',
                                                        cancelButtonText: 'Batal'
                                                    });
                                                    if (result.isConfirmed) {
                                                        setPrintPrices(printPrices.filter((_, i) => i !== realIdx));
                                                    }
                                                }}><FiTrash2 size={14} /></button>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {printPrices.length === 0 && (
                                    <tr>
                                        <td colSpan="5" className="py-8 text-center text-xs text-slate-400">Belum ada data harga print</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                    )}

                    {printPrices.length > pageSize && (
                        <div className="mt-3 flex justify-center gap-1.5 pb-3">
                            {Array.from({ length: Math.ceil(printPrices.length / pageSize) }).map((_, i) => (
                                <button
                                    key={i}
                                    onClick={() => setPrintPage(i + 1)}
                                    className={`w-7 h-7 rounded-lg text-xs font-bold tabular-nums transition-colors ${printPage === i + 1 ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200'}`}
                                >
                                    {i + 1}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Master Harga Jilid */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-slate-50/60 dark:bg-slate-800/40">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-900/30 flex items-center justify-center text-teal-600">
                            <FiBook size={16} />
                        </div>
                        <h3 className="font-bold text-slate-800 dark:text-white text-sm">Master Harga Penjilidan</h3>
                    </div>
                    <div className="flex w-full sm:w-auto gap-2">
                        <button className="flex-1 sm:flex-none h-8 flex items-center justify-center gap-1.5 px-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition-colors text-xs font-semibold" onClick={() => {
                            setBindPrices([...bindPrices, { id: Date.now().toString(), name: '', price: 0 }]);
                        }}><FiPlus size={13} /> Tambah</button>
                        <button className="flex-1 sm:flex-none h-8 flex items-center justify-center gap-1.5 px-3.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-xs font-semibold" onClick={saveSettings}><FiSave size={13} /> Simpan</button>
                    </div>
                </div>
                <div className="p-3 sm:p-4">
                    {viewMode === 'card' ? (
                        bindPrices.length === 0 ? (
                            <div className="py-8 text-center text-xs text-slate-400">Belum ada data harga jilid</div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                {bindPrices.slice((bindPage - 1) * pageSize, bindPage * pageSize).map((p, idx) => {
                                    const realIdx = (bindPage - 1) * pageSize + idx;
                                    return (
                                        <div key={p.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 hover:border-blue-300 dark:hover:border-blue-700 transition-colors flex flex-col gap-2.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 truncate">
                                                    {p.name || 'Jenis Jilid Baru'}
                                                </span>
                                                <button
                                                    title="Hapus"
                                                    className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-colors shrink-0"
                                                    onClick={async () => {
                                                        const result = await Swal.fire({
                                                            title: 'Hapus Jilid?',
                                                            text: `Hapus jilid "${p.name}"?`,
                                                            icon: 'warning',
                                                            showCancelButton: true,
                                                            confirmButtonColor: '#ef4444',
                                                            confirmButtonText: 'Ya, Hapus!',
                                                            cancelButtonText: 'Batal'
                                                        });
                                                        if (result.isConfirmed) {
                                                            setBindPrices(bindPrices.filter((_, i) => i !== realIdx));
                                                        }
                                                    }}
                                                >
                                                    <FiTrash2 size={14} />
                                                </button>
                                            </div>
                                            <div className="space-y-2">
                                                <div>
                                                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Jenis Jilid</label>
                                                    <input
                                                        className="w-full h-9 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white font-medium"
                                                        value={p.name}
                                                        onChange={(e) => {
                                                            const newPrices = [...bindPrices];
                                                            newPrices[realIdx] = { ...newPrices[realIdx], name: e.target.value };
                                                            setBindPrices(newPrices);
                                                        }}
                                                        placeholder="Nama jenis jilid"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Harga / Buku</label>
                                                    <div className="relative w-full">
                                                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-[11px] font-semibold">Rp</span>
                                                        <input
                                                            type="number"
                                                            className="h-9 pl-8 pr-3 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white font-bold tabular-nums"
                                                            value={p.price}
                                                            onChange={(e) => {
                                                                const newPrices = [...bindPrices];
                                                                newPrices[realIdx].price = e.target.value;
                                                                setBindPrices(newPrices);
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )
                    ) : (
                    <div className="overflow-auto">
                        <table className="w-full text-left border-collapse md:min-w-[400px]">
                            <thead>
                                <tr className="border-b border-slate-100 dark:border-slate-800">
                                    <th className="px-4 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Jenis Jilid</th>
                                    <th className="px-4 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Harga (Rp) / Buku</th>
                                    <th className="px-4 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                                {bindPrices.slice((bindPage - 1) * pageSize, bindPage * pageSize).map((p, idx) => {
                                    const realIdx = (bindPage - 1) * pageSize + idx;
                                    return (
                                        <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                                            <td className="px-4 py-2">
                                                <input className="w-full max-w-[300px] h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white font-medium" value={p.name} onChange={(e) => {
                                                    const newPrices = [...bindPrices];
                                                    newPrices[realIdx] = { ...newPrices[realIdx], name: e.target.value };
                                                    setBindPrices(newPrices);
                                                }} placeholder="Nama jenis jilid" />
                                            </td>
                                            <td className="px-4 py-2">
                                                <div className="relative w-full max-w-[150px]">
                                                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-[11px] font-semibold">Rp</span>
                                                    <input type="number" className="h-9 pl-8 pr-3 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white font-bold tabular-nums"
                                                        value={p.price}
                                                        onChange={(e) => {
                                                            const newPrices = [...bindPrices];
                                                            newPrices[realIdx].price = e.target.value;
                                                            setBindPrices(newPrices);
                                                        }}
                                                    />
                                                </div>
                                            </td>
                                            <td className="px-4 py-2 text-right">
                                                <button className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-colors" onClick={async () => {
                                                    const result = await Swal.fire({
                                                        title: 'Hapus Jilid?',
                                                        text: `Hapus jilid "${p.name}"?`,
                                                        icon: 'warning',
                                                        showCancelButton: true,
                                                        confirmButtonColor: '#ef4444',
                                                        confirmButtonText: 'Ya, Hapus!',
                                                        cancelButtonText: 'Batal'
                                                    });
                                                    if (result.isConfirmed) {
                                                        setBindPrices(bindPrices.filter((_, i) => i !== realIdx));
                                                    }
                                                }}><FiTrash2 size={14} /></button>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {bindPrices.length === 0 && (
                                    <tr>
                                        <td colSpan="3" className="py-8 text-center text-xs text-slate-400">Belum ada data harga jilid</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                    )}

                    {bindPrices.length > pageSize && (
                        <div className="mt-3 flex justify-center gap-1.5 pb-3">
                            {Array.from({ length: Math.ceil(bindPrices.length / pageSize) }).map((_, i) => (
                                <button
                                    key={i}
                                    onClick={() => setBindPage(i + 1)}
                                    className={`w-7 h-7 rounded-lg text-xs font-bold tabular-nums transition-colors ${bindPage === i + 1 ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200'}`}
                                >
                                    {i + 1}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Aturan Diskon Grosir */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-slate-50/60 dark:bg-slate-800/40">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600">
                            <FiTag size={16} />
                        </div>
                        <h3 className="font-bold text-slate-800 dark:text-white text-sm">Aturan Diskon Grosir Fotocopy</h3>
                    </div>
                    <div className="flex w-full sm:w-auto gap-2">
                        <button className="flex-1 sm:flex-none h-8 flex items-center justify-center gap-1.5 px-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition-colors text-xs font-semibold" onClick={() => {
                            setFcDiscounts([...fcDiscounts, { id: Date.now().toString(), minQty: 0, discountPerSheet: 0 }]);
                        }}><FiPlus size={13} /> Tambah</button>
                        <button className="flex-1 sm:flex-none h-8 flex items-center justify-center gap-1.5 px-3.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-xs font-semibold" onClick={saveSettings}><FiSave size={13} /> Simpan</button>
                    </div>
                </div>
                <div className="p-3 sm:p-4">
                    {viewMode === 'card' ? (
                        fcDiscounts.length === 0 ? (
                            <div className="py-8 text-center text-xs text-slate-400">Belum ada data diskon grosir</div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                {fcDiscounts.map((d, idx) => (
                                    <div key={d.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 hover:border-blue-300 dark:hover:border-blue-700 transition-colors flex flex-col gap-2.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 tabular-nums">
                                                Min {d.minQty || 0} Lembar
                                            </span>
                                            <button
                                                title="Hapus"
                                                className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-colors shrink-0"
                                                onClick={() => {
                                                    const newDiscounts = fcDiscounts.filter((_, i) => i !== idx);
                                                    setFcDiscounts(newDiscounts);
                                                }}
                                            >
                                                <FiTrash2 size={14} />
                                            </button>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            <div>
                                                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Min Lembar (&ge;)</label>
                                                <input
                                                    type="number"
                                                    className="w-full h-9 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white font-semibold tabular-nums"
                                                    value={d.minQty}
                                                    onChange={(e) => {
                                                        const newDiscounts = [...fcDiscounts];
                                                        newDiscounts[idx].minQty = e.target.value;
                                                        setFcDiscounts(newDiscounts);
                                                    }}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Potongan / Lbr</label>
                                                <div className="relative w-full">
                                                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-[11px] font-semibold">Rp</span>
                                                    <input
                                                        type="number"
                                                        className="h-9 pl-8 pr-2.5 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white font-bold tabular-nums"
                                                        value={d.discountPerSheet}
                                                        onChange={(e) => {
                                                            const newDiscounts = [...fcDiscounts];
                                                            newDiscounts[idx].discountPerSheet = e.target.value;
                                                            setFcDiscounts(newDiscounts);
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )
                    ) : (
                    <div className="overflow-auto">
                        <table className="w-full text-left border-collapse md:min-w-[500px]">
                            <thead>
                                <tr className="border-b border-slate-100 dark:border-slate-800">
                                    <th className="px-4 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Minimal Lembar (≥)</th>
                                    <th className="px-4 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Potongan Harga (Rp) / Lembar</th>
                                    <th className="px-4 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                                {fcDiscounts.map((d, idx) => (
                                    <tr key={d.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                                        <td className="px-4 py-2">
                                            <input type="number" className="w-full max-w-[150px] h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white font-semibold tabular-nums"
                                                value={d.minQty}
                                                onChange={(e) => {
                                                    const newDiscounts = [...fcDiscounts];
                                                    newDiscounts[idx].minQty = e.target.value;
                                                    setFcDiscounts(newDiscounts);
                                                }}
                                            />
                                        </td>
                                        <td className="px-4 py-2">
                                            <div className="relative w-full max-w-[150px]">
                                                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-[11px] font-semibold">Rp</span>
                                                <input type="number" className="h-9 pl-8 pr-3 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white font-bold tabular-nums"
                                                    value={d.discountPerSheet}
                                                    onChange={(e) => {
                                                        const newDiscounts = [...fcDiscounts];
                                                        newDiscounts[idx].discountPerSheet = e.target.value;
                                                        setFcDiscounts(newDiscounts);
                                                    }}
                                                />
                                            </div>
                                        </td>
                                        <td className="px-4 py-2 text-right">
                                            <button className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-colors" onClick={() => {
                                                const newDiscounts = fcDiscounts.filter((_, i) => i !== idx);
                                                setFcDiscounts(newDiscounts);
                                            }}><FiTrash2 size={14} /></button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    )}

                    <div className="mt-3 p-3 bg-blue-50/70 dark:bg-blue-900/15 rounded-xl border border-blue-100 dark:border-blue-800/40 flex gap-2.5">
                        <FiInfo className="text-blue-500 mt-0.5 shrink-0" size={15} />
                        <div>
                            <h4 className="text-xs font-bold text-blue-800 dark:text-blue-300">Catatan Diskon</h4>
                            <p className="text-[11px] text-blue-700/80 dark:text-blue-400/80 mt-0.5 leading-relaxed">
                                Diskon volume otomatis memotong harga per lembar saat <strong>Fotocopy</strong> mencapai target kuantitas di atas. Urutkan dari jumlah lembar tertinggi untuk pemotongan maksimal.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
