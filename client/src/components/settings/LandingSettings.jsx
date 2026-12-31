import { FiHome, FiBriefcase, FiStar, FiImage, FiPlus, FiTrash2, FiSave } from 'react-icons/fi';
import { resizeImage } from '../../utils';

export default function LandingSettings({
    storeMapsUrl, setStoreMapsUrl,
    landingLogo, setLandingLogo,
    landingFavicon, setLandingFavicon,
    galleryImages, handleGalleryUpload,
    removeGalleryImage, saveSettings,
    showToast
}) {
    return (
        <div className="space-y-4 pb-8">
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 max-w-3xl">
                <div className="flex items-center gap-2.5 pb-3 mb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
                        <FiHome size={16} />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold text-slate-800 dark:text-white">Lokasi & Peta</h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Link navigasi toko untuk mempermudah pelanggan menemukan lokasi</p>
                    </div>
                </div>

                <div>
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Google Maps URL</label>
                    <input
                        className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white"
                        placeholder="Paste link dari Google Maps..."
                        value={storeMapsUrl}
                        onChange={(e) => setStoreMapsUrl(e.target.value)}
                    />
                    <p className="text-[11px] text-slate-400 mt-1.5">
                        Informasi Nama, Alamat, dan No. WhatsApp dikelola di menu &quot;Pengaturan Umum&quot;.
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 bg-slate-50/60 dark:bg-slate-800/40">
                        <FiBriefcase className="text-blue-600" size={15} />
                        <h3 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider">Logo Landing Page</h3>
                    </div>
                    <div className="p-4 flex flex-col items-center gap-3">
                        <div className="w-24 h-24 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center overflow-hidden border border-dashed border-slate-300 dark:border-slate-700">
                            {landingLogo ? (
                                <img src={landingLogo} alt="Landing Logo" className="w-full h-full object-contain p-2" />
                            ) : (
                                <FiImage className="text-slate-300 dark:text-slate-600" size={24} />
                            )}
                        </div>
                        <div className="flex flex-col items-center">
                            <label className="h-8 px-4 inline-flex items-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg cursor-pointer transition-colors text-xs font-semibold">
                                Pilih Logo
                                <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
                                    const file = e.target.files[0];
                                    if (!file) return;
                                    if (file.size > 5 * 1024 * 1024) {
                                        showToast('Ukuran logo maksimal 5 MB!', 'error');
                                        return;
                                    }
                                    const compressed = await resizeImage(file, 400, 400, 0.8);
                                    showToast('Logo landing page diganti!', 'success');
                                    setLandingLogo(compressed);
                                }} />
                            </label>
                            <p className="text-[10px] text-slate-400 mt-1.5">Recommended: PNG 512x512</p>
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 bg-slate-50/60 dark:bg-slate-800/40">
                        <FiStar className="text-blue-600" size={15} />
                        <h3 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider">Favicon (Browser Icon)</h3>
                    </div>
                    <div className="p-4 flex flex-col items-center gap-3">
                        <div className="w-16 h-16 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center overflow-hidden border border-dashed border-slate-300 dark:border-slate-700">
                            {landingFavicon ? (
                                <img src={landingFavicon} alt="Favicon" className="w-full h-full object-contain p-1.5" />
                            ) : (
                                <FiImage className="text-slate-300 dark:text-slate-600" size={20} />
                            )}
                        </div>
                        <label className="h-8 px-4 inline-flex items-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg cursor-pointer transition-colors text-xs font-semibold">
                            Ganti Icon
                            <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
                                const file = e.target.files[0];
                                if (!file) return;
                                if (file.size > 5 * 1024 * 1024) {
                                    showToast('Ukuran icon maksimal 5 MB!', 'error');
                                    return;
                                }
                                const compressed = await resizeImage(file, 512, 512, 0.9);
                                showToast('Favicon diganti!', 'success');
                                setLandingFavicon(compressed);
                            }} />
                        </label>
                    </div>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-800/40">
                    <div className="flex items-center gap-2">
                        <FiImage className="text-blue-600" size={15} />
                        <h3 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider">Galeri Toko & Hasil Kerja</h3>
                    </div>
                    <label className="h-8 px-3 inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg cursor-pointer transition-colors text-xs font-semibold">
                        <FiPlus size={14} /> Tambah Foto
                        <input type="file" accept="image/*" multiple onChange={handleGalleryUpload} className="hidden" />
                    </label>
                </div>
                <div className="p-4">
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">Upload foto interior toko, peralatan, atau hasil cetakan terbaik Anda.</p>

                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                        {galleryImages.map((img, idx) => (
                            <div key={idx} className="relative aspect-square rounded-xl bg-slate-100 dark:bg-slate-800 overflow-hidden group border border-slate-200 dark:border-slate-700">
                                <img src={img} alt={`Gallery ${idx}`} className="w-full h-full object-cover" />
                                <button
                                    type="button"
                                    onClick={() => removeGalleryImage(idx)}
                                    className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-white flex items-center justify-center shadow transition-colors"
                                    title="Hapus Foto"
                                >
                                    <FiTrash2 size={13} />
                                </button>
                            </div>
                        ))}
                        {galleryImages.length === 0 && (
                            <div className="col-span-full border border-dashed border-slate-200 dark:border-slate-800 rounded-xl py-8 flex flex-col items-center justify-center text-slate-400">
                                <FiImage size={28} className="mb-2 opacity-40" />
                                <p className="text-xs">Belum ada foto galeri.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="flex justify-end">
                <button
                    type="button"
                    className="h-9 inline-flex items-center gap-2 px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors"
                    onClick={saveSettings}
                >
                    <FiSave size={14} /> Simpan Perubahan Landing Page
                </button>
            </div>
        </div>
    );
}
