import { useState, useEffect } from 'react';
import api from '../services/api';
import { formatRupiah } from '../utils';
import { useToast } from '../contexts/ToastContext';
import {
    FiUsers, FiPlus, FiEdit, FiTrash2, FiClock, FiDollarSign,
    FiUserPlus, FiCreditCard, FiFileText, FiRefreshCw, FiPrinter
} from 'react-icons/fi';
import Swal from 'sweetalert2';
import Modal from '../components/Modal';
import SalarySlipProMax from '../components/SalarySlipProMax';
import PageHeader from '../components/ui/PageHeader';
import ViewModeToggle from '../components/ui/ViewModeToggle';

export default function PayrollPage({ onNavigate }) {
    const { showToast } = useToast();
    const [loading, setLoading] = useState(true);
    const [subTab, setSubTab] = useState('employees');
    const [viewMode, setViewMode] = useState('card');

    const [employees, setEmployees] = useState([]);
    const [attendance, setAttendance] = useState([]);
    const [loans, setLoans] = useState([]);
    const [salaries, setSalaries] = useState([]);
    const [systemUsers, setSystemUsers] = useState([]);
    const [selectedSalary, setSelectedSalary] = useState(null);
    const [isSlipModalOpen, setIsSlipModalOpen] = useState(false);

    const [isEmpModalOpen, setIsEmpModalOpen] = useState(false);
    const [empForm, setEmpForm] = useState({
        name: '', nik: '', phone: '', address: '', position: '',
        salary_type: 'monthly', base_salary: 0, hourly_rate: 0, user_id: null
    });
    const [editingEmp, setEditingEmp] = useState(null);

    const [isLoanModalOpen, setIsLoanModalOpen] = useState(false);
    const [loanForm, setLoanForm] = useState({ employee_id: '', amount: 0, date: new Date().toISOString().split('T')[0], description: '' });

    const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState(false);
    const [attendanceForm, setAttendanceForm] = useState({ employee_id: '', date: new Date().toISOString().split('T')[0], clock_in: '08:00', clock_out: '17:00', work_hours: 8, notes: '' });

    const [period, setPeriod] = useState({ month: new Date().getMonth() + 1, year: new Date().getFullYear() });
    const [storeSettings, setStoreSettings] = useState(null);

    useEffect(() => {
        const saved = localStorage.getItem('abadi_store_settings');
        if (saved) setStoreSettings(JSON.parse(saved));
    }, []);

    useEffect(() => {
        loadEmployees();
        loadSystemUsers();
    }, []);

    useEffect(() => {
        if (subTab === 'attendance') loadAttendance();
        if (subTab === 'loans') loadLoans();
        if (subTab === 'salaries') loadSalaries();
    }, [subTab, period]);

    const loadEmployees = async () => {
        try {
            const { data } = await api.get('/employees');
            setEmployees(data);
        } catch { showToast('Gagal memuat data karyawan', 'error'); }
        finally { setLoading(false); }
    };

    const loadSystemUsers = async () => {
        try {
            const { data } = await api.get('/users');
            setSystemUsers(data);
        } catch { /* ignore */ }
    };

    const loadAttendance = async () => {
        try {
            const { data } = await api.get('/payroll/attendance');
            setAttendance(data);
        } catch { /* ignore */ }
    };

    const loadLoans = async () => {
        try {
            const { data } = await api.get('/payroll/loans');
            setLoans(data);
        } catch { /* ignore */ }
    };

    const loadSalaries = async () => {
        try {
            const { data } = await api.get('/payroll/salaries', { params: period });
            setSalaries(data);
        } catch { /* ignore */ }
    };

    const handleSaveEmployee = async () => {
        try {
            if (editingEmp) {
                await api.put(`/employees/${editingEmp.id}`, empForm);
                showToast('Karyawan diperbarui', 'success');
            } else {
                await api.post('/employees', empForm);
                showToast('Karyawan ditambahkan', 'success');
            }
            setIsEmpModalOpen(false);
            loadEmployees();
        } catch { showToast('Gagal menyimpan data', 'error'); }
    };

    const handleDeleteEmployee = async (id) => {
        const res = await Swal.fire({
            title: 'Hapus Karyawan?',
            text: 'Data gaji dan absensi terkait mungkin terpengaruh.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444'
        });
        if (res.isConfirmed) {
            try {
                await api.delete(`/employees/${id}`);
                showToast('Karyawan dihapus', 'success');
                loadEmployees();
            } catch { showToast('Gagal menghapus', 'error'); }
        }
    };

    const handleSaveLoan = async () => {
        try {
            await api.post('/payroll/loans', loanForm);
            showToast('Pinjaman berhasil dicatat', 'success');
            setIsLoanModalOpen(false);
            loadLoans();
        } catch { showToast('Gagal mencatat pinjaman', 'error'); }
    };

    const handleSaveAttendance = async () => {
        if (!attendanceForm.employee_id) return showToast('Pilih karyawan', 'error');
        try {
            await api.post('/payroll/attendance', {
                records: [{
                    ...attendanceForm,
                    clock_in: `${attendanceForm.date} ${attendanceForm.clock_in}:00`,
                    clock_out: `${attendanceForm.date} ${attendanceForm.clock_out}:00`
                }]
            });
            showToast('Absensi berhasil dicatat', 'success');
            setIsAttendanceModalOpen(false);
            loadAttendance();
        } catch { showToast('Gagal mencatat absensi', 'error'); }
    };

    const handleGenerateSalaries = async () => {
        try {
            await api.post('/payroll/salaries/generate', period);
            showToast('Draft gaji berhasil digenerate', 'success');
            loadSalaries();
        } catch { showToast('Gagal generate gaji', 'error'); }
    };

    const handlePaySalary = async (salary) => {
        const { value: formValues } = await Swal.fire({
            title: `Bayar Gaji: ${salary.employee_name}`,
            html: `
                <div class="space-y-3 text-left p-1">
                    <label class="block text-xs font-bold">Potongan Kasbon</label>
                    <input id="loan_deduction" type="number" class="swal2-input w-full m-0" value="0">
                    <label class="block text-xs font-bold">Bonus Absensi</label>
                    <input id="attendance_bonus" type="number" class="swal2-input w-full m-0" value="0">
                    <label class="block text-xs font-bold">Lembur</label>
                    <input id="overtime_pay" type="number" class="swal2-input w-full m-0" value="0">
                    <label class="block text-xs font-bold">Potongan Lainnya</label>
                    <input id="other_deductions" type="number" class="swal2-input w-full m-0" value="0">
                    <label class="block text-xs font-bold">Keterangan</label>
                    <textarea id="notes" class="swal2-textarea w-full m-0" style="height: 70px;">GAJI ${salary.employee_name.toUpperCase()} PERIODE ${period.month}/${period.year}</textarea>
                </div>
            `,
            focusConfirm: false,
            preConfirm: () => ({
                loan_deduction: document.getElementById('loan_deduction').value,
                attendance_bonus: document.getElementById('attendance_bonus').value,
                overtime_pay: document.getElementById('overtime_pay').value,
                other_deductions: document.getElementById('other_deductions').value,
                notes: document.getElementById('notes').value
            })
        });

        if (formValues) {
            try {
                await api.post(`/payroll/salaries/pay/${salary.id}`, formValues);
                showToast('Gaji berhasil dibayarkan', 'success');
                loadSalaries();
            } catch { showToast('Gagal memproses pembayaran', 'error'); }
        }
    };

    const handleEditSalarySlip = async (salary) => {
        const { value: formValues } = await Swal.fire({
            title: `Edit Draft Gaji: ${salary.employee_name}`,
            html: `
                <div class="space-y-3 text-left p-1">
                    <label class="block text-xs font-bold">Gaji Pokok (Proses)</label>
                    <input id="edit_base" type="number" class="swal2-input w-full m-0" value="${salary.base_processing_salary}">
                    <label class="block text-xs font-bold">Bonus Absensi</label>
                    <input id="edit_bonus" type="number" class="swal2-input w-full m-0" value="${salary.attendance_bonus || 0}">
                    <label class="block text-xs font-bold">Lembur</label>
                    <input id="edit_overtime" type="number" class="swal2-input w-full m-0" value="${salary.overtime_pay || 0}">
                    <label class="block text-xs font-bold">Potongan Kasbon</label>
                    <input id="edit_loan" type="number" class="swal2-input w-full m-0" value="${salary.loan_deduction || 0}">
                    <label class="block text-xs font-bold">Potongan Lainnya</label>
                    <input id="edit_other" type="number" class="swal2-input w-full m-0" value="${salary.other_deductions || 0}">
                </div>
            `,
            focusConfirm: false,
            preConfirm: () => ({
                base_processing_salary: document.getElementById('edit_base').value,
                attendance_bonus: document.getElementById('edit_bonus').value,
                overtime_pay: document.getElementById('edit_overtime').value,
                loan_deduction: document.getElementById('edit_loan').value,
                other_deductions: document.getElementById('edit_other').value
            })
        });

        if (formValues) {
            try {
                await api.put(`/payroll/salaries/${salary.id}`, formValues);
                showToast('Draft gaji berhasil diperbarui', 'success');
                loadSalaries();
            } catch { showToast('Gagal memperbarui gaji', 'error'); }
        }
    };

    const handleDeleteSalarySlip = (salary) => {
        if (salary.status === 'paid') {
            return Swal.fire({
                title: 'Data Terkunci',
                text: 'Slip gaji yang sudah berstatus PAID tidak dapat dihapus untuk menjaga integritas laporan keuangan.',
                icon: 'warning',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Mengerti'
            });
        }

        Swal.fire({
            title: 'Hapus Slip Gaji?',
            text: `Apakah Anda yakin ingin menghapus slip gaji ${salary.employee_name}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            confirmButtonText: 'Ya, Hapus'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await api.delete(`/payroll/salaries/${salary.id}`);
                    showToast('Slip gaji telah dihapus', 'success');
                    loadSalaries();
                } catch {
                    showToast('Gagal menghapus slip gaji', 'error');
                }
            }
        });
    };

    const handleSyncMachine = async () => {
        try {
            setLoading(true);
            showToast('Menghubungkan ke mesin sidik jari...', 'info');
            const { data } = await api.post('/payroll/attendance/sync-machine');
            showToast(data.message, 'success');
            loadAttendance();
        } catch (e) {
            const msg = e.response?.data?.message || 'Gagal terhubung ke mesin sidik jari. Pastikan IP benar dan satu jaringan.';
            showToast(msg, 'error');
        } finally {
            setLoading(false);
        }
    };

    const inputClass = 'w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none';

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto">
            <PageHeader
                icon={<FiUsers />}
                title="SDM & Penggajian"
                subtitle="Kelola data karyawan, absensi, kasbon, dan slip gaji"
                actions={
                    <>
                        {subTab === 'employees' && (
                            <button
                                onClick={() => { setEditingEmp(null); setEmpForm({ name: '', nik: '', phone: '', address: '', position: '', salary_type: 'monthly', base_salary: 0, hourly_rate: 0, user_id: null }); setIsEmpModalOpen(true); }}
                                className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-lg text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                            >
                                <FiUserPlus size={14} /> Tambah Karyawan
                            </button>
                        )}
                        {subTab === 'attendance' && (
                            <>
                                <button
                                    onClick={handleSyncMachine}
                                    className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                                >
                                    <FiRefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Tarik Data Mesin
                                </button>
                                <button
                                    onClick={() => setIsAttendanceModalOpen(true)}
                                    className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                                >
                                    <FiPlus size={14} /> Tambah Absensi
                                </button>
                            </>
                        )}
                        {subTab === 'loans' && (
                            <button
                                onClick={() => setIsLoanModalOpen(true)}
                                className="inline-flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                            >
                                <FiCreditCard size={14} /> Catat Pinjaman
                            </button>
                        )}
                    </>
                }
            />

            {/* Navigation Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/70 p-1 rounded-xl w-fit overflow-x-auto max-w-full">
                    {[
                        { id: 'employees', label: 'Data Karyawan', icon: <FiUsers size={13} /> },
                        { id: 'attendance', label: 'Absensi', icon: <FiClock size={13} /> },
                        { id: 'loans', label: 'Kasbon / Pinjaman', icon: <FiCreditCard size={13} /> },
                        { id: 'salaries', label: 'Slip Gaji', icon: <FiDollarSign size={13} /> },
                    ].map(t => (
                        <button
                            key={t.id}
                            onClick={() => setSubTab(t.id)}
                            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${subTab === t.id ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'}`}
                        >
                            {t.icon} <span>{t.label}</span>
                        </button>
                    ))}
                </div>
                {subTab !== 'employees' && <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />}
            </div>

            {/* 1. EMPLOYEES LIST */}
            {subTab === 'employees' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                    {employees.map((emp) => (
                        <div key={emp.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                            <div className="flex justify-between items-start gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="size-10 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-lg flex items-center justify-center font-bold text-sm shrink-0">
                                        {emp.name.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{emp.name}</h3>
                                        <p className="text-[11px] text-slate-500 truncate">{emp.position || 'Staf'}</p>
                                    </div>
                                </div>
                                <div className="flex gap-1 shrink-0">
                                    <button onClick={() => { setEditingEmp(emp); setEmpForm(emp); setIsEmpModalOpen(true); }} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-md" title="Edit">
                                        <FiEdit size={13} />
                                    </button>
                                    <button onClick={() => handleDeleteEmployee(emp.id)} className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-md" title="Hapus">
                                        <FiTrash2 size={13} />
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-2.5 text-xs">
                                <div className="flex justify-between items-center">
                                    <span className="text-slate-500">Tipe Gaji</span>
                                    <span className="font-semibold uppercase text-[10px] bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded">{emp.salary_type}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-slate-500">Gaji Pokok</span>
                                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">{formatRupiah(emp.base_salary)}</span>
                                </div>
                                {emp.system_username && (
                                    <div className="flex justify-between items-center">
                                        <span className="text-slate-500">User Sistem</span>
                                        <span className="font-medium text-emerald-600 truncate max-w-[140px]">{emp.system_username} ({emp.system_role})</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* 2. ATTENDANCE LIST */}
            {subTab === 'attendance' && (
                viewMode === 'card' ? (
                    attendance.length === 0 ? (
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl py-12 text-center text-xs text-slate-400">Tidak ada data absensi</div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                            {attendance.map((att) => (
                                <div key={att.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex flex-col justify-between gap-2.5">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">{att.employee_name}</h4>
                                            <p className="text-[11px] text-slate-400 tabular-nums">{new Date(att.date).toLocaleDateString('id-ID')}</p>
                                        </div>
                                        <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold tabular-nums shrink-0">{att.work_hours} Jam</span>
                                    </div>
                                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                                        <span className="tabular-nums text-slate-600 dark:text-slate-300 font-medium">
                                            {att.clock_in ? new Date(att.clock_in).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-'} - {att.clock_out ? new Date(att.clock_out).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-'}
                                        </span>
                                        <span className="text-[11px] text-slate-400 truncate max-w-[120px]">{att.notes || '-'}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )
                ) : (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800">
                                <tr className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                    <th className="py-2.5 px-3">Karyawan</th>
                                    <th className="py-2.5 px-3">Tanggal</th>
                                    <th className="py-2.5 px-3">Jam Kerja</th>
                                    <th className="py-2.5 px-3">Durasi</th>
                                    <th className="py-2.5 px-3">Catatan</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                                {attendance.map((att) => (
                                    <tr key={att.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                                        <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">{att.employee_name}</td>
                                        <td className="py-2.5 px-3 tabular-nums text-slate-600 dark:text-slate-300">{new Date(att.date).toLocaleDateString('id-ID')}</td>
                                        <td className="py-2.5 px-3 tabular-nums text-slate-700 dark:text-slate-200">
                                            {att.clock_in ? new Date(att.clock_in).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-'} s/d {att.clock_out ? new Date(att.clock_out).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-'}
                                        </td>
                                        <td className="py-2.5 px-3 font-bold text-emerald-600 tabular-nums">{att.work_hours} Jam</td>
                                        <td className="py-2.5 px-3 text-slate-500">{att.notes || '-'}</td>
                                    </tr>
                                ))}
                                {attendance.length === 0 && (
                                    <tr><td colSpan={5} className="py-12 text-center text-slate-400">Tidak ada data absensi</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
                )
            )}

            {/* 3. LOANS LIST */}
            {subTab === 'loans' && (
                viewMode === 'card' ? (
                    loans.length === 0 ? (
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl py-12 text-center text-xs text-slate-400">Tidak ada data pinjaman</div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                            {loans.map((loan) => (
                                <div key={loan.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex flex-col justify-between gap-2.5">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">{loan.employee_name}</h4>
                                            <p className="text-[11px] text-slate-400 tabular-nums">{new Date(loan.date).toLocaleDateString('id-ID')}</p>
                                        </div>
                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase shrink-0 ${loan.status === 'paid' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'}`}>{loan.status}</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs tabular-nums">
                                        <div>
                                            <p className="text-[10px] text-slate-400 uppercase font-semibold">Pinjaman</p>
                                            <p className="font-bold text-amber-600">{formatRupiah(loan.amount)}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[10px] text-slate-400 uppercase font-semibold">Sisa</p>
                                            <p className="font-bold text-rose-600">{formatRupiah(loan.remaining_amount)}</p>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )
                ) : (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800">
                                <tr className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                    <th className="py-2.5 px-3">Karyawan</th>
                                    <th className="py-2.5 px-3">Tanggal</th>
                                    <th className="py-2.5 px-3 text-right">Jumlah</th>
                                    <th className="py-2.5 px-3 text-right">Sisa</th>
                                    <th className="py-2.5 px-3">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                                {loans.map((loan) => (
                                    <tr key={loan.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                                        <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">{loan.employee_name}</td>
                                        <td className="py-2.5 px-3 tabular-nums text-slate-600 dark:text-slate-300">{new Date(loan.date).toLocaleDateString('id-ID')}</td>
                                        <td className="py-2.5 px-3 text-right font-bold text-amber-600 tabular-nums">{formatRupiah(loan.amount)}</td>
                                        <td className="py-2.5 px-3 text-right font-bold text-rose-600 tabular-nums">{formatRupiah(loan.remaining_amount)}</td>
                                        <td className="py-2.5 px-3">
                                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${loan.status === 'paid' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'}`}>{loan.status}</span>
                                        </td>
                                    </tr>
                                ))}
                                {loans.length === 0 && (
                                    <tr><td colSpan={5} className="py-12 text-center text-slate-400">Tidak ada data pinjaman</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
                )
            )}

            {/* 4. SALARIES LIST */}
            {subTab === 'salaries' && (
                <div className="space-y-4">
                    <div className="flex flex-wrap justify-between items-center gap-3 bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-2">
                            <select value={period.month} onChange={e => setPeriod({ ...period, month: parseInt(e.target.value, 10) })} className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 rounded-lg text-xs font-semibold outline-none focus:border-blue-500">
                                {['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'].map((m, i) => (
                                    <option key={i + 1} value={i + 1}>{m}</option>
                                ))}
                            </select>
                            <select value={period.year} onChange={e => setPeriod({ ...period, year: parseInt(e.target.value, 10) })} className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 rounded-lg text-xs font-semibold outline-none focus:border-blue-500">
                                {[2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
                            </select>
                        </div>
                        <button onClick={handleGenerateSalaries} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer">
                            <FiRefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Generate Slip Gaji
                        </button>
                    </div>

                    {viewMode === 'card' ? (
                        salaries.length === 0 ? (
                            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl py-12 text-center text-xs text-slate-400">Belum ada slip gaji dirilis untuk periode ini</div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                                {salaries.map((s) => (
                                    <div key={s.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex flex-col justify-between gap-2.5">
                                        <div className="space-y-2">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">{s.employee_name}</h4>
                                                    <p className="text-[11px] text-slate-500 truncate">{s.position}</p>
                                                </div>
                                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase shrink-0 ${s.status === 'paid' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{s.status}</span>
                                            </div>
                                            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] tabular-nums">
                                                <div>
                                                    <span className="text-[10px] text-slate-400 block">Pokok</span>
                                                    <span className="font-semibold text-slate-700 dark:text-slate-200">{formatRupiah(s.base_processing_salary)}</span>
                                                </div>
                                                <div>
                                                    <span className="text-[10px] text-slate-400 block">Bonus</span>
                                                    <span className="font-semibold text-emerald-600">+{formatRupiah((s.attendance_bonus || 0) + (s.overtime_pay || 0))}</span>
                                                </div>
                                                <div className="text-right">
                                                    <span className="text-[10px] text-slate-400 block">Potong</span>
                                                    <span className="font-semibold text-rose-600">-{formatRupiah((s.loan_deduction || 0) + (s.other_deductions || 0))}</span>
                                                </div>
                                            </div>
                                            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                                                <span className="text-slate-500 font-semibold">Total Akhir</span>
                                                <span className="font-bold text-blue-600 dark:text-blue-400 tabular-nums">{formatRupiah(s.net_salary)}</span>
                                            </div>
                                        </div>
                                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-1">
                                            <button onClick={() => { setSelectedSalary(s); setIsSlipModalOpen(true); }} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-md" title="Pratinjau Slip"><FiFileText size={13} /></button>
                                            <button onClick={() => onNavigate('print-salary-slip', { salary: s, period })} className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-md" title="Cetak Slip Resmi"><FiPrinter size={13} /></button>
                                            {s.status === 'draft' && (
                                                <>
                                                    <button onClick={() => handleEditSalarySlip(s)} className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 rounded-md" title="Edit Draft"><FiEdit size={13} /></button>
                                                    <button onClick={() => handlePaySalary(s)} className="text-[11px] bg-blue-600 text-white px-2.5 py-1 rounded-md font-semibold hover:bg-blue-700 transition-colors">Bayar</button>
                                                </>
                                            )}
                                            <button onClick={() => handleDeleteSalarySlip(s)} className={`p-1.5 rounded-md ${s.status === 'paid' ? 'text-slate-300 cursor-not-allowed' : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20'}`} title="Hapus Slip"><FiTrash2 size={13} /></button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )
                    ) : (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse md:min-w-[760px]">
                                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                    <tr>
                                        <th className="py-2.5 px-3">Karyawan</th>
                                        <th className="py-2.5 px-3 text-right">Gaji Pokok</th>
                                        <th className="py-2.5 px-3 text-right">Bonus / Lembur</th>
                                        <th className="py-2.5 px-3 text-right">Potongan</th>
                                        <th className="py-2.5 px-3 text-right">Total Akhir</th>
                                        <th className="py-2.5 px-3">Status</th>
                                        <th className="py-2.5 px-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                                    {salaries.map((s) => (
                                        <tr key={s.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                                            <td className="py-2.5 px-3">
                                                <p className="font-bold text-slate-900 dark:text-white">{s.employee_name}</p>
                                                <p className="text-[11px] text-slate-500">{s.position}</p>
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-medium tabular-nums">{formatRupiah(s.base_processing_salary)}</td>
                                            <td className="py-2.5 px-3 text-right text-emerald-600 font-semibold tabular-nums">
                                                +{formatRupiah((s.attendance_bonus || 0) + (s.overtime_pay || 0))}
                                            </td>
                                            <td className="py-2.5 px-3 text-right text-rose-600 font-semibold tabular-nums">
                                                -{formatRupiah((s.loan_deduction || 0) + (s.other_deductions || 0))}
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-bold text-blue-600 dark:text-blue-400 tabular-nums">{formatRupiah(s.net_salary)}</td>
                                            <td className="py-2.5 px-3">
                                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${s.status === 'paid' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{s.status}</span>
                                            </td>
                                            <td className="py-2.5 px-3 text-right">
                                                <div className="inline-flex justify-end items-center gap-1">
                                                    <button
                                                        onClick={() => { setSelectedSalary(s); setIsSlipModalOpen(true); }}
                                                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-md"
                                                        title="Pratinjau Slip"
                                                    >
                                                        <FiFileText size={14} />
                                                    </button>
                                                    <button
                                                        onClick={() => onNavigate('print-salary-slip', { salary: s, period })}
                                                        className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-md"
                                                        title="Cetak Slip Resmi"
                                                    >
                                                        <FiPrinter size={14} />
                                                    </button>
                                                    {s.status === 'draft' && (
                                                        <>
                                                            <button
                                                                onClick={() => handleEditSalarySlip(s)}
                                                                className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 rounded-md"
                                                                title="Edit Draft"
                                                            >
                                                                <FiEdit size={14} />
                                                            </button>
                                                            <button
                                                                onClick={() => handlePaySalary(s)}
                                                                className="text-[11px] bg-blue-600 text-white px-2.5 py-1 rounded-md font-semibold hover:bg-blue-700 transition-colors"
                                                            >
                                                                Bayar
                                                            </button>
                                                        </>
                                                    )}
                                                    <button
                                                        onClick={() => handleDeleteSalarySlip(s)}
                                                        className={`p-1.5 rounded-md ${s.status === 'paid' ? 'text-slate-300 cursor-not-allowed' : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20'}`}
                                                        title="Hapus Slip"
                                                    >
                                                        <FiTrash2 size={14} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    {salaries.length === 0 && (
                                        <tr><td colSpan={7} className="py-12 text-center text-slate-400">Belum ada slip gaji dirilis untuk periode ini</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                    )}
                </div>
            )}

            {/* EMPLOYEE MODAL */}
            <Modal isOpen={isEmpModalOpen} onClose={() => setIsEmpModalOpen(false)} title={editingEmp ? 'Edit Karyawan' : 'Tambah Karyawan Baru'}>
                <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                        <div className="col-span-2">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Nama Lengkap</label>
                            <input className={inputClass} value={empForm.name} onChange={e => setEmpForm({ ...empForm, name: e.target.value })} />
                        </div>
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">NIK / ID</label>
                            <input className={inputClass} value={empForm.nik} onChange={e => setEmpForm({ ...empForm, nik: e.target.value })} />
                        </div>
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Jabatan / Posisi</label>
                            <input className={inputClass} value={empForm.position || ''} onChange={e => setEmpForm({ ...empForm, position: e.target.value })} />
                        </div>
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Tipe Gaji</label>
                            <select className={inputClass} value={empForm.salary_type} onChange={e => setEmpForm({ ...empForm, salary_type: e.target.value })}>
                                <option value="monthly">Bulanan</option>
                                <option value="hourly">Harian / Jam</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Gaji Pokok (Rp)</label>
                            <input
                                type="text"
                                className={`${inputClass} font-bold tabular-nums`}
                                value={empForm.base_salary ? Number(empForm.base_salary).toLocaleString('id-ID') : ''}
                                onChange={e => {
                                    const val = e.target.value.replace(/[^0-9]/g, '');
                                    setEmpForm({ ...empForm, base_salary: val ? parseInt(val, 10) : 0 });
                                }}
                            />
                        </div>
                        <div className="col-span-2">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">User Sistem (Link)</label>
                            <select className={inputClass} value={empForm.user_id || ''} onChange={e => setEmpForm({ ...empForm, user_id: e.target.value || null })}>
                                <option value="">Tidak Terhubung</option>
                                {systemUsers.map(u => <option key={u.id} value={u.id}>{u.username} ({u.role})</option>)}
                            </select>
                        </div>
                    </div>
                    <button onClick={handleSaveEmployee} className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-lg text-xs font-semibold mt-2">
                        Simpan Data Karyawan
                    </button>
                </div>
            </Modal>

            {/* LOAN MODAL */}
            <Modal isOpen={isLoanModalOpen} onClose={() => setIsLoanModalOpen(false)} title="Catat Pinjaman Baru (Kasbon)">
                <div className="space-y-3">
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Pilih Karyawan</label>
                        <select className={inputClass} value={loanForm.employee_id} onChange={e => setLoanForm({ ...loanForm, employee_id: e.target.value })}>
                            <option value="">-- Pilih Karyawan --</option>
                            {employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Jumlah Pinjaman (Rp)</label>
                        <input
                            type="text"
                            className={`${inputClass} font-bold text-amber-600 tabular-nums`}
                            value={loanForm.amount ? Number(loanForm.amount).toLocaleString('id-ID') : ''}
                            onChange={e => {
                                const val = e.target.value.replace(/[^0-9]/g, '');
                                setLoanForm({ ...loanForm, amount: val ? parseInt(val, 10) : 0 });
                            }}
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Alasan / Deskripsi</label>
                        <textarea className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:border-blue-500 resize-none" rows={2} value={loanForm.description} onChange={e => setLoanForm({ ...loanForm, description: e.target.value })} />
                    </div>
                    <button onClick={handleSaveLoan} className="w-full bg-amber-600 hover:bg-amber-700 text-white py-2.5 rounded-lg text-xs font-semibold">
                        Simpan Pinjaman
                    </button>
                </div>
            </Modal>

            {/* ATTENDANCE MODAL */}
            <Modal isOpen={isAttendanceModalOpen} onClose={() => setIsAttendanceModalOpen(false)} title="Input Absensi Manual">
                <div className="space-y-3">
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Pilih Karyawan</label>
                        <select className={inputClass} value={attendanceForm.employee_id} onChange={e => setAttendanceForm({ ...attendanceForm, employee_id: e.target.value })}>
                            <option value="">-- Pilih Karyawan --</option>
                            {employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Tanggal</label>
                        <input type="date" className={inputClass} value={attendanceForm.date} onChange={e => setAttendanceForm({ ...attendanceForm, date: e.target.value })} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Jam Masuk</label>
                            <input type="time" className={inputClass} value={attendanceForm.clock_in} onChange={e => setAttendanceForm({ ...attendanceForm, clock_in: e.target.value })} />
                        </div>
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Jam Pulang</label>
                            <input type="time" className={inputClass} value={attendanceForm.clock_out} onChange={e => setAttendanceForm({ ...attendanceForm, clock_out: e.target.value })} />
                        </div>
                    </div>
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Total Jam Kerja</label>
                        <input type="number" step="0.5" className={inputClass} value={attendanceForm.work_hours} onChange={e => setAttendanceForm({ ...attendanceForm, work_hours: parseFloat(e.target.value) })} />
                    </div>
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Catatan</label>
                        <input type="text" placeholder="Hadir / Sakit / Izin / Lembur" className={inputClass} value={attendanceForm.notes} onChange={e => setAttendanceForm({ ...attendanceForm, notes: e.target.value })} />
                    </div>
                    <button onClick={handleSaveAttendance} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-lg text-xs font-semibold">
                        Simpan Absensi
                    </button>
                </div>
            </Modal>

            {/* SALARY SLIP MODAL */}
            <Modal
                isOpen={isSlipModalOpen}
                onClose={() => setIsSlipModalOpen(false)}
                title={null}
                size="size-lg"
            >
                <SalarySlipProMax
                    salary={selectedSalary}
                    period={period}
                    storeSettings={storeSettings}
                />
            </Modal>
        </div>
    );
}
