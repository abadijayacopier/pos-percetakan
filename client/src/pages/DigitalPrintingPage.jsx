import { useState, useEffect, useRef } from 'react';
import api from '../services/api';
import { generateInvoice, formatRupiah as fmt } from '../utils';
import Modal from '../components/Modal';
import ConfirmationModal from '../components/ConfirmationModal';
import PageHeader from '../components/ui/PageHeader';
import StatStrip from '../components/ui/StatStrip';
import CompactPagination from '../components/ui/CompactPagination';
import ViewModeToggle from '../components/ui/ViewModeToggle';
import {
    FiCheckCircle, FiClock, FiTrash2, FiEye, FiEdit2, FiSave, FiZap,
    FiClipboard, FiUser, FiEdit3, FiUserCheck, FiTag, FiMessageSquare,
    FiPlusCircle, FiActivity, FiAlertCircle, FiChevronRight, FiSliders
} from 'react-icons/fi';
import { useAuth } from '../contexts/AuthContext';
import Swal from 'sweetalert2';

const pad = (n) => String(n).padStart(2, '0');

export default function DigitalPrintingPage() {
    const { user } = useAuth();
    const [stats, setStats] = useState({ menunggu: 0, cetak: 0, finishing: 0 });
    const [materials, setMaterials] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [activeDesigns, setActiveDesigns] = useState([]);
    const [recentLogs, setRecentLogs] = useState([]);

    const [systemStatus, setSystemStatus] = useState('online');
    const [calcOrderData, setCalcOrderData] = useState({
        customerId: '',
        materialId: '',
        width: '',
        height: '',
        qty: 1,
        notes: '',
        designFee: 0,
        isManualCustomer: false,
        manualCustomerName: '',
        estimatedTotal: 0
    });
    const [loading, setLoading] = useState(false);
    const [viewMode, setViewMode] = useState('card');

    const customerLockedRef = useRef(false);

    useEffect(() => {
        const mat = materials.find(m => m.id === calcOrderData.materialId);
        const qty = parseInt(calcOrderData.qty, 10) || 1;
        let total = 0;
        if (mat?.unit === 'lembar') {
            total = qty * (mat?.sellPrice || 0);
        } else {
            const luas = (parseFloat(calcOrderData.width) || 0) * (parseFloat(calcOrderData.height) || 0);
            total = luas * qty * (mat?.sellPrice || 0);
        }
        total += parseFloat(calcOrderData.designFee) || 0;
        setCalcOrderData(prev => ({ ...prev, estimatedTotal: total }));
    }, [calcOrderData.width, calcOrderData.height, calcOrderData.qty, calcOrderData.materialId, calcOrderData.designFee, materials]);

    const [logPage, setLogPage] = useState(1);
    const logItemsPerPage = 15;

    const [selectedTask, setSelectedTask] = useState(null);
    const [showViewModal, setShowViewModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [editForm, setEditForm] = useState({ dimensions: { width: '', height: '' }, matId: '', customerId: '' });

    const [showCancelModal, setShowCancelModal] = useState(false);
    const [cancelTaskId, setCancelTaskId] = useState(null);

    const [showAssignModal, setShowAssignModal] = useState(false);
    const [availableDesigners, setAvailableDesigners] = useState([]);
    const [loadingDesigners, setLoadingDesigners] = useState(false);

    const loadData = async () => {
        try {
            const { data: allMaterials } = await api.get('/materials');
            const mats = allMaterials
                .filter(m => m.is_active && m.kategori === 'digital')
                .map(m => ({
                    id: m.id,
                    name: m.nama_bahan,
                    sellPrice: parseFloat(m.harga_jual) || 0,
                    unit: m.satuan || 'm2',
                    stok: parseFloat(m.stok_saat_ini) || 0,
                }));
            setMaterials(mats);
        } catch (err) {
            console.error('Gagal mengambil data bahan:', err);
            setMaterials([]);
        }

        try {
            const custRes = await api.get('/customers');
            const allCustomers = custRes.data || [];
            setCustomers(allCustomers);

            if (allCustomers.length > 0 && !customerLockedRef.current) {
                const walkIn = allCustomers.find(c => c.name.toLowerCase().includes('umum') || c.name.toLowerCase().includes('walk-in'));
                const defaultId = walkIn ? walkIn.id : allCustomers[0].id;
                setCalcOrderData(prev => ({ ...prev, customerId: defaultId }));
            }
        } catch (e) {
            console.error('Gagal memuat pelanggan:', e);
        }

        try {
            const { data: allTasks } = await api.get('/dp-tasks');
            const designs = allTasks.filter(t =>
                ['menunggu_desain', 'desain', 'ditugaskan', 'dikerjakan'].includes(t.status) &&
                t.type !== 'offset' && (!t.title?.toUpperCase().includes('OFFSET'))
            );
            setActiveDesigns(designs);
            const logs = [...allTasks]
                .filter(t => t.type !== 'offset' && (!t.title?.toUpperCase().includes('OFFSET')))
                .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            setRecentLogs(logs);

            try {
                const { data: waStatus } = await api.get('/wa-gateway/status');
                setSystemStatus(waStatus && waStatus.status === 'CONNECTED' ? 'online' : 'offline');
            } catch {
                setSystemStatus('offline');
            }

            let menunggu = 0, cetak = 0, finishing = 0;
            allTasks.forEach(t => {
                if (t.status === 'produksi') menunggu++;
                else if (t.status === 'cetak') cetak++;
                else if (t.status === 'finishing') finishing++;
            });

            try {
                const { data: spkRes } = await api.get('/spk');
                const spkData = spkRes.data || [];
                spkData.forEach(s => {
                    if (s.status === 'Menunggu Antrian') menunggu++;
                    else if (s.status === 'Dalam Proses Cetak') cetak++;
                    else if (['Finishing', 'Quality Control'].includes(s.status)) finishing++;
                });
            } catch { /* ignore */ }

            setStats({ menunggu, cetak, finishing });
            setSystemStatus('online');
        } catch (err) {
            console.error(err);
            setSystemStatus('offline');
        }
    };

    useEffect(() => {
        loadData();
        const pollInterval = setInterval(() => {
            loadData();
        }, 10000);
        return () => clearInterval(pollInterval);
    }, []);

    const fetchDesigners = async () => {
        setLoadingDesigners(true);
        try {
            const { data } = await api.get('/designers');
            setAvailableDesigners(data.filter(d => d.is_active && d.status_kerja === 'kosong'));
        } catch {
            setAvailableDesigners([]);
        }
        setLoadingDesigners(false);
    };

    const openAssignModal = (task) => {
        setSelectedTask(task);
        setShowAssignModal(true);
        fetchDesigners();
    };

    const handleSendWhatsApp = async (task) => {
        const customer = customers.find(c => c.id === task.customerId);
        const number = customer?.phone || '';

        if (!number) {
            Swal.fire({ icon: 'warning', title: 'No. WA Tidak Ada', text: 'Pelanggan ini tidak memiliki nomor WhatsApp yang terdaftar.', timer: 3000 });
            return;
        }

        const msg = `*Halo ${task.customerName}*,\n\nPesanan Digital Printing Anda:\n*${task.title}*\n\nStatus saat ini: *${task.status.replace('_', ' ').toUpperCase()}*\n\nTerima kasih telah mempercayakan pesanan Anda kepada kami!\n_Abadi Jaya POS_`;

        try {
            await api.post('/wa-gateway/test', { to: number, message: msg });
            Swal.fire({ icon: 'success', title: 'Terkirim!', text: 'Notifikasi WhatsApp berhasil dikirim.', timer: 2000, showConfirmButton: false });
        } catch (err) {
            console.error('WA Error:', err);
            const waUrl = `https://wa.me/${number.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(msg)}`;
            window.open(waUrl, '_blank');
        }
    };

    const handleAssignDesigner = async (designerId) => {
        try {
            await api.post('/designers/assign', {
                task_id: selectedTask.id,
                designer_id: designerId
            });
            await api.put(`/dp-tasks/${selectedTask.id}`, { status: 'ditugaskan' });
            handleSendWhatsApp({ ...selectedTask, status: 'ditugaskan' });
            setShowAssignModal(false);
            setSelectedTask(null);
            loadData();
        } catch (err) {
            Swal.fire({ icon: 'error', title: 'Oops...', text: err.response?.data?.message || 'Gagal menugaskan', timer: 3000 });
        }
    };

    const handleSelfAssign = async (task) => {
        if (!user?.id && user?.role !== 'desainer') return;
        try {
            await api.post('/designers/assign', {
                task_id: task.id,
                designer_id: user.id
            });
            await api.put(`/dp-tasks/${task.id}`, { status: 'ditugaskan' });
            Swal.fire({
                icon: 'success',
                title: 'Tugas Diambil',
                text: 'Tugas ini sekarang ada di Dashboard Desain Anda.',
                timer: 2000,
                showConfirmButton: false
            });
            loadData();
        } catch (err) {
            Swal.fire({ icon: 'error', title: 'Gagal', text: err.response?.data?.message || 'Gagal mengambil tugas', timer: 3000 });
        }
    };

    const getTahapanClasses = (color) => {
        switch (color) {
            case 'blue': return 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400';
            case 'green': return 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400';
            case 'amber': return 'bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400';
            default: return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400';
        }
    };

    const handleCreateOrderFromCalc = () => {
        const selectedMat = materials.find(m => m.id === calcOrderData.materialId);
        const isLembar = selectedMat?.unit === 'lembar';
        const widthNum = parseFloat(calcOrderData.width) || 0;
        const heightNum = parseFloat(calcOrderData.height) || 0;
        const qty = Math.max(1, parseInt(calcOrderData.qty, 10) || 1);
        const designFeeNum = parseFloat(calcOrderData.designFee) || 0;

        if (!calcOrderData.materialId) {
            Swal.fire({ icon: 'warning', title: 'Data Tidak Lengkap', text: 'Pilih bahan cetak terlebih dahulu.', timer: 3000 });
            return;
        }
        if (!isLembar && (widthNum <= 0 || heightNum <= 0)) {
            Swal.fire({ icon: 'warning', title: 'Data Tidak Lengkap', text: 'Pastikan lebar dan tinggi sudah diisi dengan benar.', timer: 3000 });
            return;
        }
        if (isLembar && qty <= 0) {
            Swal.fire({ icon: 'warning', title: 'Data Tidak Lengkap', text: 'Pastikan jumlah lembar sudah diisi.', timer: 3000 });
            return;
        }

        setLoading(true);
        const selectedCust = customers.find(c => c.id === calcOrderData.customerId);

        let matPrice = 0;
        let titleSuffix = '';
        if (isLembar) {
            matPrice = qty * (selectedMat?.sellPrice || 0);
            titleSuffix = `${qty} lembar`;
        } else {
            const luas = widthNum * heightNum;
            matPrice = luas * qty * (selectedMat?.sellPrice || 0);
            titleSuffix = `${widthNum}x${heightNum}m${qty > 1 ? ` ×${qty}pcs` : ''}`;
        }
        const totalAmount = matPrice + designFeeNum;

        const taskId = 'ORD-' + Date.now().toString().slice(-6);
        const finalCustomerId = calcOrderData.isManualCustomer ? null : (calcOrderData.customerId || (customers.length > 0 ? customers[0].id : null));
        const customerName = calcOrderData.isManualCustomer ? calcOrderData.manualCustomerName : (selectedCust?.name || 'Pelanggan Umum');

        const newTask = {
            id: taskId,
            status: 'menunggu_desain',
            customerName,
            customerId: finalCustomerId,
            title: `${selectedMat?.name || 'Cetak'} (${titleSuffix})`,
            material_id: calcOrderData.materialId,
            material_name: selectedMat?.name || 'Bahan Digital',
            dimensions: isLembar ? { width: 0, height: 0 } : { width: widthNum, height: heightNum },
            material_price: matPrice,
            design_price: designFeeNum,
            priority: 'normal',
            pesan_desainer: calcOrderData.notes || null,
            type: 'digital',
            qty,
            is_paid: 0
        };

        const newTransaction = {
            invoiceNo: generateInvoice('DP'),
            date: new Date().toISOString(),
            customerId: finalCustomerId,
            customerName,
            customerWa: calcOrderData.isManualCustomer ? calcOrderData.customerWa : (selectedCust?.phone || null),
            items: [{
                id: null,
                name: newTask.title + (designFeeNum > 0 ? ' + Desain' : ''),
                qty,
                price: totalAmount / qty,
                subtotal: totalAmount,
                source: 'digital',
                meta: {
                    taskId,
                    width: widthNum,
                    height: heightNum,
                    materialId: calcOrderData.materialId,
                    materialName: selectedMat?.name,
                    isLembar,
                }
            }],
            subtotal: totalAmount,
            discount: 0,
            total: totalAmount,
            paid: 0,
            changeAmount: 0,
            paymentType: 'none',
            status: 'unpaid',
            type: 'digital_printing'
        };

        api.post('/dp-tasks', newTask).then(() => {
            return api.post('/transactions', newTransaction);
        }).then(() => {
            if (!calcOrderData.isManualCustomer && selectedCust?.phone) {
                handleSendWhatsApp(newTask);
            }

            Swal.fire({
                icon: 'success',
                title: 'Pesanan Berhasil Dibuat',
                text: `Tugas ${taskId} telah masuk ke antrean desain.`,
                timer: 2000,
                showConfirmButton: false
            });

            customerLockedRef.current = false;
            setCalcOrderData({
                customerId: calcOrderData.customerId,
                materialId: '',
                width: '',
                height: '',
                qty: 1,
                notes: '',
                designFee: 0,
                isManualCustomer: false,
                manualCustomerName: '',
                estimatedTotal: 0
            });
            setLoading(false);
            loadData();
        }).catch(err => {
            setLoading(false);
            console.error('Digital Printing Processing Error:', err);
            Swal.fire({
                icon: 'error',
                title: 'Proses Gagal',
                text: err.response?.data?.message || 'Gagal memproses kalkulasi order.',
            });
        });
    };

    const handleCancelTask = (taskId) => {
        setCancelTaskId(taskId);
        setShowCancelModal(true);
    };

    const confirmCancelTask = async () => {
        if (!cancelTaskId) return;
        try {
            await api.patch(`/dp-tasks/${cancelTaskId}/status`, { status: 'batal' });
            setShowCancelModal(false);
            setCancelTaskId(null);
            loadData();
        } catch (e) {
            console.error(e);
        }
    };

    const openEdit = (task) => {
        setSelectedTask(task);
        setEditForm({
            dimensions: { height: task.dimensions?.height || '', width: task.dimensions?.width || '' },
            matId: task.material_id,
            customerId: task.customerId
        });
        setShowEditModal(true);
    };

    const handleUpdateTask = async () => {
        const mat = materials.find(m => m.id === editForm.matId);
        const cust = customers.find(c => c.id === editForm.customerId);
        const luasValue = (parseFloat(editForm.dimensions.height) || 0) * (parseFloat(editForm.dimensions.width) || 0);
        const price = luasValue * (mat?.sellPrice || 0);

        try {
            await api.put(`/dp-tasks/${selectedTask.id}`, {
                dimensions: { width: editForm.dimensions.width, height: editForm.dimensions.height },
                material_id: editForm.matId,
                material_name: mat?.name,
                customerId: editForm.customerId,
                customerName: cust?.name,
                material_price: price,
                title: `${mat?.name} (${editForm.dimensions.width}x${editForm.dimensions.height}m)`
            });
            setShowEditModal(false);
            loadData();
        } catch (e) {
            console.error(e);
        }
    };

    const selectedCalcMat = materials.find(m => m.id === calcOrderData.materialId);
    const isLembarCalc = selectedCalcMat?.unit === 'lembar';
    const isCalcDisabled = loading || !calcOrderData.materialId ||
        (isLembarCalc ? !(parseInt(calcOrderData.qty, 10) >= 1) :
            (!(parseFloat(calcOrderData.width) > 0) || !(parseFloat(calcOrderData.height) > 0)));

    const totalLogPages = Math.max(1, Math.ceil(recentLogs.length / logItemsPerPage));
    const inputClass = 'w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none';

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            <PageHeader
                icon={<FiZap />}
                title="Alur Kerja Digital Printing"
                subtitle="Kalkulator order cetak, penugasan desain, dan pemantauan antrean"
                actions={
                    <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold ${systemStatus === 'online' ? 'bg-emerald-50/70 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800/40 text-emerald-700 dark:text-emerald-400' : 'bg-rose-50 dark:bg-rose-900/20 border-rose-200 dark:border-rose-800/40 text-rose-600'}`}>
                        {systemStatus === 'online' ? <FiCheckCircle size={13} /> : <FiAlertCircle size={13} />}
                        <span>{systemStatus === 'online' ? 'Gateway Online' : 'Gateway Offline'}</span>
                    </div>
                }
            />

            {/* Compact Workflow Pipeline Strip */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3 grid grid-cols-2 sm:grid-cols-5 gap-2">
                {[
                    { step: '1', title: 'Input & Kalkulasi', sub: 'Harga & Bahan', icon: 'calculate', active: true },
                    { step: '2', title: 'Jasa Desain', sub: 'Kreatif & Revisi', icon: 'palette', active: false },
                    { step: '3', title: 'SPK & Antrean', sub: 'Penerbitan Kerja', icon: 'content_paste', active: false },
                    { step: '4', title: 'Produksi', sub: 'Cetak & Finishing', icon: 'print', active: false },
                    { step: '5', title: 'Penagihan', sub: 'Pelunasan', icon: 'payments', active: false },
                ].map((s, idx) => (
                    <div key={idx} className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg border ${s.active ? 'bg-blue-50/70 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800/50' : 'border-transparent bg-slate-50/60 dark:bg-slate-800/40'}`}>
                        <div className={`size-8 rounded-lg flex items-center justify-center shrink-0 ${s.active ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-800 text-slate-400 border border-slate-200 dark:border-slate-700'}`}>
                            <span className="material-symbols-outlined text-lg">{s.icon}</span>
                        </div>
                        <div className="min-w-0">
                            <p className={`text-[11px] font-bold truncate ${s.active ? 'text-slate-900 dark:text-white' : 'text-slate-500'}`}>{s.step}. {s.title}</p>
                            <p className="text-[10px] text-slate-400 truncate">{s.sub}</p>
                        </div>
                    </div>
                ))}
            </div>

            <StatStrip
                columns={4}
                items={[
                    { label: 'Desain Aktif', value: pad(activeDesigns.length), sub: 'Antrean & Proses', icon: <FiSliders />, tone: 'teal' },
                    { label: 'Menunggu Cetak', value: pad(stats.menunggu), sub: 'Ready to Assign', icon: <FiClock />, tone: 'amber' },
                    { label: 'Proses Cetak', value: pad(stats.cetak), sub: 'Active Printers', icon: <FiZap />, tone: 'blue' },
                    { label: 'Finishing / QC', value: pad(stats.finishing), sub: 'Ready for Pickup', icon: <FiCheckCircle />, tone: 'emerald' },
                ]}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Left 7/8 cols: Active Production + Operational References */}
                <div className="lg:col-span-7 xl:col-span-8 space-y-4">
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-800/30">
                            <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-slate-900 dark:text-white">
                                <FiZap className="text-blue-600" /> Produksi & Desain Berjalan
                            </h3>
                            <span className="px-2.5 py-0.5 bg-blue-600 text-white rounded-full text-[11px] font-bold tabular-nums">
                                {activeDesigns.length} Pesanan
                            </span>
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {activeDesigns.length === 0 ? (
                                <div className="py-10 text-center text-slate-400">
                                    <p className="text-xs font-semibold uppercase tracking-wider">Tidak ada pesanan aktif</p>
                                </div>
                            ) : (
                                activeDesigns.map(d => (
                                    <div key={d.id} className="p-3.5 hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="size-9 rounded-lg bg-blue-50 dark:bg-blue-900/20 text-blue-600 flex items-center justify-center shrink-0">
                                                <span className="material-symbols-outlined text-lg">brush</span>
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{d.title}</p>
                                                <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5 truncate">
                                                    <FiUser size={11} /> {d.customerName} • <span className="tabular-nums">#{d.id}</span>
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${d.status === 'menunggu_desain' ? 'bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400' : d.status === 'ditugaskan' ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400' : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400'}`}>
                                                {d.status === 'menunggu_desain' ? 'Menunggu' : d.status === 'ditugaskan' ? <><FiClipboard size={11} /> Ditugaskan</> : <><FiZap size={11} /> Dikerjakan</>}
                                            </span>
                                            <div className="flex items-center bg-slate-50 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200/70 dark:border-slate-700">
                                                <button className="p-1.5 text-slate-400 hover:text-emerald-600 rounded transition-colors" onClick={() => handleSendWhatsApp(d)} title="Kirim WA">
                                                    <FiMessageSquare size={14} />
                                                </button>
                                                <button className="p-1.5 text-slate-400 hover:text-blue-600 rounded transition-colors" onClick={() => { setSelectedTask(d); setShowViewModal(true); }} title="Detail">
                                                    <FiEye size={14} />
                                                </button>
                                                {(user?.role === 'admin' || user?.role === 'pemilik') && (
                                                    <>
                                                        <button className="p-1.5 text-slate-400 hover:text-amber-600 rounded transition-colors" onClick={() => openEdit(d)} title="Edit">
                                                            <FiEdit2 size={14} />
                                                        </button>
                                                        <button className="p-1.5 text-slate-400 hover:text-rose-600 rounded transition-colors" onClick={() => handleCancelTask(d.id)} title="Batalkan">
                                                            <FiTrash2 size={14} />
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                            {d.status === 'menunggu_desain' ? (
                                                user?.role === 'desainer' ? (
                                                    <button className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap" onClick={() => handleSelfAssign(d)}>
                                                        Ambil Tugas
                                                    </button>
                                                ) : (
                                                    <button className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap" onClick={() => openAssignModal(d)}>
                                                        Tugaskan
                                                    </button>
                                                )
                                            ) : (
                                                <span className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 text-[11px] font-semibold rounded-lg flex items-center gap-1">
                                                    <FiCheckCircle size={12} /> Assigned
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Quick Reference & Printer Health */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                            <h5 className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-3 flex items-center gap-2">
                                <FiTag className="text-blue-600" size={14} /> Referensi Harga Bahan
                            </h5>
                            <div className="space-y-2">
                                {[
                                    { name: 'Banner Flexi 280gr', price: 'Rp 15.000/m' },
                                    { name: 'Banner Flexi 340gr', price: 'Rp 20.000/m' },
                                    { name: 'Banner Flexi Korea 440gr', price: 'Rp 35.000/m' },
                                    { name: 'Stiker Vinyl Ritrama', price: 'Rp 65.000/m' }
                                ].map((p, i) => (
                                    <div key={i} className="flex justify-between items-center px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-xs">
                                        <span className="font-medium text-slate-700 dark:text-slate-300">{p.name}</span>
                                        <span className="font-bold text-blue-600 dark:text-blue-400 tabular-nums">{p.price}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3">
                            <div>
                                <h5 className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-3 flex items-center gap-2">
                                    <FiActivity className="text-emerald-600" size={14} /> Status Mesin Produksi
                                </h5>
                                <div className="space-y-2.5">
                                    {['Main Printer (Konica)', 'Secondary Printer (XP600)'].map((m) => (
                                        <div key={m} className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                                            <span className="size-2.5 rounded-full bg-emerald-500 shrink-0" />
                                            <div className="min-w-0">
                                                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{m}</p>
                                                <p className="text-[11px] text-emerald-600 font-medium">Siap Produksi • Optimal</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div className="p-2.5 rounded-lg bg-blue-50/60 dark:bg-blue-900/15 border-l-4 border-blue-600 text-[11px] text-slate-600 dark:text-slate-300">
                                Pastikan <strong>Biaya Desain</strong> diinputkan pada kalkulator sebelum menerbitkan SPK agar tagihan terakumulasi di Kasir.
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right 5/4 cols: Kalkulator Banner */}
                <div className="lg:col-span-5 xl:col-span-4 space-y-4">
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3.5">
                        <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                            <span className="p-1.5 bg-blue-50 dark:bg-blue-900/30 text-blue-600 rounded-lg"><FiSave size={14} /></span>
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">Kalkulator Order Cetak</h3>
                        </div>

                        <form className="space-y-3" onSubmit={e => e.preventDefault()}>
                            <div>
                                <div className="flex justify-between items-center mb-1">
                                    <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Pelanggan</label>
                                    <button
                                        type="button"
                                        onClick={() => setCalcOrderData({ ...calcOrderData, isManualCustomer: !calcOrderData.isManualCustomer })}
                                        className={`text-[10px] font-semibold px-2 py-0.5 rounded border transition-colors ${calcOrderData.isManualCustomer ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'}`}
                                    >
                                        {calcOrderData.isManualCustomer ? 'Input Manual' : 'Dari Database'}
                                    </button>
                                </div>
                                {calcOrderData.isManualCustomer ? (
                                    <input
                                        type="text"
                                        value={calcOrderData.manualCustomerName}
                                        onChange={(e) => setCalcOrderData({ ...calcOrderData, manualCustomerName: e.target.value })}
                                        className={inputClass}
                                        placeholder="Ketik Nama Pelanggan..."
                                    />
                                ) : (
                                    <select
                                        value={calcOrderData.customerId}
                                        onChange={(e) => {
                                            customerLockedRef.current = true;
                                            setCalcOrderData({ ...calcOrderData, customerId: e.target.value });
                                        }}
                                        className={inputClass}
                                    >
                                        <option value="">-- Pilih Pelanggan --</option>
                                        {customers.map(c => (
                                            <option key={c.id} value={c.id}>{c.name} {c.company ? `(${c.company})` : ''}</option>
                                        ))}
                                    </select>
                                )}
                            </div>

                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Bahan Cetak (Stok)</label>
                                <select
                                    value={calcOrderData.materialId}
                                    onChange={(e) => setCalcOrderData({ ...calcOrderData, materialId: e.target.value, width: '', height: '', qty: 1 })}
                                    className={inputClass}
                                >
                                    <option value="">Pilih Bahan Cetak...</option>
                                    {materials.map(m => (
                                        <option key={m.id} value={m.id}>
                                            {m.name} — Rp {(m.sellPrice || 0).toLocaleString('id-ID')}/{m.unit} (Stok: {m.stok})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {calcOrderData.materialId && (
                                isLembarCalc ? (
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Jumlah Lembar</label>
                                        <input
                                            type="number"
                                            inputMode="numeric"
                                            min="1"
                                            value={calcOrderData.qty}
                                            onChange={(e) => setCalcOrderData({ ...calcOrderData, qty: e.target.value })}
                                            className={inputClass}
                                            placeholder="1"
                                        />
                                        <p className="text-[11px] text-slate-400 mt-1">{selectedCalcMat?.name} · Rp {(selectedCalcMat?.sellPrice || 0).toLocaleString('id-ID')}/lembar</p>
                                    </div>
                                ) : (
                                    <div className="space-y-2.5">
                                        <div className="grid grid-cols-3 gap-2">
                                            <div>
                                                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Lebar (m)</label>
                                                <input
                                                    type="text"
                                                    inputMode="decimal"
                                                    value={calcOrderData.width}
                                                    onChange={(e) => {
                                                        const val = e.target.value.replace(',', '.');
                                                        if (/^[0-9]*\.?[0-9]*$/.test(val)) setCalcOrderData({ ...calcOrderData, width: val });
                                                    }}
                                                    className={inputClass}
                                                    placeholder="0.0"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Tinggi (m)</label>
                                                <input
                                                    type="text"
                                                    inputMode="decimal"
                                                    value={calcOrderData.height}
                                                    onChange={(e) => {
                                                        const val = e.target.value.replace(',', '.');
                                                        if (/^[0-9]*\.?[0-9]*$/.test(val)) setCalcOrderData({ ...calcOrderData, height: val });
                                                    }}
                                                    className={inputClass}
                                                    placeholder="0.0"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Pcs</label>
                                                <input
                                                    type="number"
                                                    inputMode="numeric"
                                                    min="1"
                                                    value={calcOrderData.qty}
                                                    onChange={(e) => setCalcOrderData({ ...calcOrderData, qty: e.target.value })}
                                                    className={inputClass}
                                                    placeholder="1"
                                                />
                                            </div>
                                        </div>
                                        {calcOrderData.width && calcOrderData.height && (calcOrderData.qty || 1) > 1 && (
                                            <p className="text-[11px] text-blue-600 font-semibold tabular-nums">
                                                Luas total: {((parseFloat(calcOrderData.width) || 0) * (parseFloat(calcOrderData.height) || 0) * (parseInt(calcOrderData.qty, 10) || 1)).toFixed(2)} m²
                                            </p>
                                        )}
                                    </div>
                                )
                            )}

                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Biaya Desain (Rp)</label>
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    value={calcOrderData.designFee}
                                    onChange={(e) => {
                                        const val = e.target.value.replace(',', '.');
                                        if (/^[0-9]*\.?[0-9]*$/.test(val)) setCalcOrderData({ ...calcOrderData, designFee: val });
                                    }}
                                    className={`${inputClass} font-bold text-blue-600 dark:text-blue-400 tabular-nums`}
                                    placeholder="0"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Catatan Desainer</label>
                                <textarea
                                    value={calcOrderData.notes}
                                    onChange={(e) => setCalcOrderData({ ...calcOrderData, notes: e.target.value })}
                                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none resize-none"
                                    rows={2}
                                    placeholder="Warna dominan, font, finishing..."
                                />
                            </div>

                            <div className="bg-slate-900 dark:bg-slate-800 rounded-xl p-3.5 text-white flex items-center justify-between">
                                <div>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Estimasi Total</p>
                                    <p className="text-xl font-extrabold text-white tabular-nums mt-0.5">
                                        Rp {calcOrderData.estimatedTotal.toLocaleString('id-ID')}
                                    </p>
                                </div>
                                <FiTag size={22} className="text-blue-400 opacity-80" />
                            </div>

                            <button
                                onClick={handleCreateOrderFromCalc}
                                disabled={isCalcDisabled}
                                className={`w-full py-2.5 rounded-lg font-semibold text-xs transition-colors flex justify-center items-center gap-1.5 ${isCalcDisabled
                                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                                    : 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm cursor-pointer'}`}
                            >
                                <FiPlusCircle size={15} />
                                {loading ? 'Memproses...' : 'Buat Pesanan & SPK'}
                            </button>
                        </form>
                    </div>

                    {/* Compact WA Gateway Info */}
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                                <FiMessageSquare className="text-emerald-600" size={14} /> Otomasi Notifikasi WA
                            </span>
                            <span className="text-[10px] font-bold text-emerald-600 uppercase">Aktif</span>
                        </div>
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                            Pelanggan otomatis menerima update status saat SPK terbit, masuk produksi, dan siap diambil.
                        </p>
                    </div>
                </div>
            </div>

            {/* Logs Card / Table */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60 dark:bg-slate-800/30">
                    <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-slate-900 dark:text-white">
                        <FiClock className="text-slate-500" /> Riwayat Kerja &amp; Operasional
                    </h3>
                    <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded-full text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                            {recentLogs.length} Records
                        </span>
                        <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />
                    </div>
                </div>

                {viewMode === 'card' ? (
                    <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                        {recentLogs.slice((logPage - 1) * logItemsPerPage, logPage * logItemsPerPage).map((log, i) => {
                            const paid = log.isPaid || log.status === 'Diambil';
                            return (
                                <div
                                    key={log.id || i}
                                    className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2.5 hover:border-blue-400/70 dark:hover:border-blue-500/50 transition-colors"
                                >
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-bold text-blue-600 dark:text-blue-400 tabular-nums">#{log.id}</span>
                                            <div className="flex items-center gap-1.5">
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getTahapanClasses(log.status === 'desain' || log.status === 'menunggu_desain' ? 'amber' : (['selesai', 'Diambil'].includes(log.status) ? 'green' : 'blue'))}`}>
                                                    {log.status?.replace('_', ' ')}
                                                </span>
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${paid ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400' : 'bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400'}`}>
                                                    {paid ? 'Lunas' : 'Pending'}
                                                </span>
                                            </div>
                                        </div>
                                        <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase truncate">{log.customerName}</h4>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{log.material_name}</p>
                                    </div>
                                    <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-end">
                                        <button
                                            onClick={() => { setSelectedTask(log); setShowViewModal(true); }}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-blue-600 hover:text-white hover:border-blue-600 rounded-md text-[11px] font-semibold transition-colors text-slate-600 dark:text-slate-300"
                                        >
                                            <FiEye size={12} /> Detail
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800">
                            <tr>
                                <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Order ID</th>
                                <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Pelanggan</th>
                                <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Layanan</th>
                                <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tahapan</th>
                                <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Pembayaran</th>
                                <th className="py-2.5 px-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {recentLogs.slice((logPage - 1) * logItemsPerPage, logPage * logItemsPerPage).map((log, i) => (
                                <tr key={log.id || i} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                                    <td className="py-2.5 px-3 text-xs font-bold text-blue-600 dark:text-blue-400 tabular-nums">#{log.id}</td>
                                    <td className="py-2.5 px-3 text-xs font-semibold text-slate-800 dark:text-slate-100">{log.customerName}</td>
                                    <td className="py-2.5 px-3 text-xs text-slate-500">{log.material_name}</td>
                                    <td className="py-2.5 px-3">
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getTahapanClasses(log.status === 'desain' || log.status === 'menunggu_desain' ? 'amber' : (['selesai', 'Diambil'].includes(log.status) ? 'green' : 'blue'))}`}>
                                            {log.status?.replace('_', ' ')}
                                        </span>
                                    </td>
                                    <td className="py-2.5 px-3">
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${log.isPaid || log.status === 'Diambil' ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400' : 'bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400'}`}>
                                            {log.isPaid || log.status === 'Diambil' ? 'Lunas' : 'Pending'}
                                        </span>
                                    </td>
                                    <td className="py-2.5 px-3 text-right">
                                        <button
                                            onClick={() => { setSelectedTask(log); setShowViewModal(true); }}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-blue-600 hover:text-white rounded-md text-[11px] font-semibold transition-colors text-slate-600 dark:text-slate-300"
                                        >
                                            <FiEye size={12} /> Detail
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                )}

                {recentLogs.length > 0 && (
                    <div className="px-3.5 py-2.5 border-t border-slate-100 dark:border-slate-800">
                        <CompactPagination
                            page={logPage}
                            totalPages={totalLogPages}
                            totalItems={recentLogs.length}
                            perPage={logItemsPerPage}
                            onPageChange={setLogPage}
                            itemLabel="order"
                        />
                    </div>
                )}
            </div>

            {/* View Modal */}
            <Modal
                isOpen={showViewModal}
                onClose={() => setShowViewModal(false)}
                title="Detail Operasional"
                icon={<FiEye className="text-blue-600" />}
                footer={(
                    <button
                        className="w-full py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg font-semibold text-xs transition-colors"
                        onClick={() => setShowViewModal(false)}
                    >
                        Tutup
                    </button>
                )}
            >
                {selectedTask && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200/70 dark:border-slate-700">
                            <div>
                                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Status Produksi</p>
                                <span className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${getTahapanClasses(selectedTask.status === 'desain' || selectedTask.status === 'menunggu_desain' ? 'amber' : (['selesai', 'Diambil'].includes(selectedTask.status) ? 'green' : 'blue'))}`}>
                                    {selectedTask.status}
                                </span>
                            </div>
                            <div className="text-right">
                                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">ID Pesanan</p>
                                <p className="font-bold text-slate-900 dark:text-white text-sm tabular-nums">#{selectedTask.id}</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <div>
                                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Customer</p>
                                <p className="font-bold text-slate-800 dark:text-slate-100 mt-0.5">{selectedTask.customerName}</p>
                            </div>
                            <div>
                                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Judul Pekerjaan</p>
                                <p className="font-bold text-slate-800 dark:text-slate-100 mt-0.5">{selectedTask.title}</p>
                            </div>
                            <div>
                                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Dimensi & Bahan</p>
                                <p className="font-semibold text-slate-700 dark:text-slate-200 mt-0.5">{selectedTask.dimensions?.width || 0}m x {selectedTask.dimensions?.height || 0}m — {selectedTask.material_name}</p>
                            </div>
                            <div>
                                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Pembayaran</p>
                                <p className={`font-bold mt-0.5 ${selectedTask.isPaid ? 'text-emerald-600' : 'text-rose-600'}`}>{selectedTask.isPaid ? 'Lunas / Dibayar' : 'Tagihan Belum Lunas'}</p>
                            </div>
                        </div>

                        <div className="p-3.5 bg-slate-900 dark:bg-slate-800 rounded-xl text-white space-y-1.5 text-xs tabular-nums">
                            <div className="flex justify-between"><span className="text-slate-400">Bahan & Cetak</span><span className="font-semibold">{fmt(selectedTask.material_price)}</span></div>
                            <div className="flex justify-between"><span className="text-slate-400">Jasa Desain</span><span className="font-semibold">{fmt(selectedTask.design_price)}</span></div>
                            <hr className="border-white/10 my-1" />
                            <div className="flex justify-between text-sm"><span className="font-bold text-slate-200">Grand Total</span><span className="font-extrabold text-blue-400">{fmt((parseFloat(selectedTask.material_price) || 0) + (parseFloat(selectedTask.design_price) || 0))}</span></div>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Edit Modal */}
            <Modal
                isOpen={showEditModal}
                onClose={() => setShowEditModal(false)}
                title="Koreksi Data Pesanan"
                icon={<FiEdit3 className="text-amber-500" />}
                footer={(
                    <div className="flex gap-2.5 w-full">
                        <button className="flex-1 py-2 border border-slate-200 dark:border-slate-700 rounded-lg font-semibold text-xs hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors" onClick={() => setShowEditModal(false)}>Batal</button>
                        <button className="flex-1 py-2 bg-blue-600 text-white rounded-lg font-semibold text-xs hover:bg-blue-700 transition-colors" onClick={handleUpdateTask}>Simpan Koreksi</button>
                    </div>
                )}
            >
                <div className="space-y-3">
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Pelanggan</label>
                        <select className={inputClass} value={editForm.customerId} onChange={e => setEditForm({ ...editForm, customerId: e.target.value })}>
                            {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Bahan Cetak</label>
                        <select className={inputClass} value={editForm.matId} onChange={e => setEditForm({ ...editForm, matId: e.target.value })}>
                            {materials.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                        </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Lebar (m)</label>
                            <input
                                className={inputClass}
                                type="text"
                                inputMode="decimal"
                                value={editForm.dimensions.width}
                                onChange={e => {
                                    const val = e.target.value.replace(',', '.');
                                    if (/^[0-9]*\.?[0-9]*$/.test(val)) setEditForm({ ...editForm, dimensions: { ...editForm.dimensions, width: val } });
                                }}
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Tinggi (m)</label>
                            <input
                                className={inputClass}
                                type="text"
                                inputMode="decimal"
                                value={editForm.dimensions.height}
                                onChange={e => {
                                    const val = e.target.value.replace(',', '.');
                                    if (/^[0-9]*\.?[0-9]*$/.test(val)) setEditForm({ ...editForm, dimensions: { ...editForm.dimensions, height: val } });
                                }}
                            />
                        </div>
                    </div>
                </div>
            </Modal>

            {/* Assign Modal */}
            <Modal
                isOpen={showAssignModal && !!selectedTask}
                onClose={() => setShowAssignModal(false)}
                title="Tugaskan Operator"
                icon={<FiUserCheck className="text-blue-600" />}
            >
                {selectedTask && (
                    <div className="space-y-3">
                        <div className="p-3 bg-blue-50/70 dark:bg-blue-900/20 rounded-xl border border-blue-200/60 dark:border-blue-800/50">
                            <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Pekerjaan Terpilih</p>
                            <p className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">{selectedTask.title}</p>
                            <p className="text-[11px] text-slate-500">#{selectedTask.id} • {selectedTask.customerName}</p>
                        </div>

                        <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Pilih Operator Aktif</p>
                        {loadingDesigners ? (
                            <div className="text-center py-6">
                                <span className="material-symbols-outlined text-blue-600 animate-spin text-2xl">progress_activity</span>
                            </div>
                        ) : availableDesigners.length === 0 ? (
                            <div className="text-center py-6 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                                <p className="text-xs font-semibold text-slate-400">Tidak ada operator tersedia saat ini</p>
                            </div>
                        ) : (
                            <div className="space-y-2 max-h-[260px] overflow-y-auto">
                                {availableDesigners.map(d => (
                                    <button
                                        key={d.id}
                                        onClick={() => handleAssignDesigner(d.id)}
                                        className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-blue-900/20 transition-all text-left group"
                                    >
                                        <div className="size-8 rounded-lg bg-blue-50 dark:bg-slate-800 text-blue-600 font-bold text-xs flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                                            {d.name.substring(0, 2).toUpperCase()}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="font-bold text-slate-900 dark:text-white text-xs truncate">{d.name}</p>
                                            <p className="text-[11px] text-emerald-600 font-medium">Siap Melayani</p>
                                        </div>
                                        <FiChevronRight className="text-slate-400 group-hover:text-blue-600" />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </Modal>

            <ConfirmationModal
                isOpen={showCancelModal}
                title="Batalkan Pesanan"
                message="Apakah Anda yakin ingin membatalkan pesanan ini? Status pesanan akan diubah menjadi 'batal'."
                confirmText="Ya, Batalkan"
                cancelText="Tutup"
                onConfirm={confirmCancelTask}
                onClose={() => { setShowCancelModal(false); setCancelTaskId(null); }}
                type="danger"
            />
        </div>
    );
}
