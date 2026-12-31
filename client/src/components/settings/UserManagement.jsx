import { useState, useMemo } from 'react';
import { FiUsers, FiPlus, FiEdit, FiSearch, FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import ViewModeToggle from '../ui/ViewModeToggle';

export default function UserManagement({
    users,
    setEditUser,
    setUserForm,
    setUserFormOpen,
    isAdmin,
    currentUser
}) {
    const [searchTerm, setSearchTerm] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [viewMode, setViewMode] = useState('card');
    const itemsPerPage = 12;

    const filteredUsers = useMemo(() => {
        const baseUsers = isAdmin ? users : users.filter(u => u.id === currentUser?.id);
        return baseUsers.filter(u =>
            u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            u.username.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [users, searchTerm, isAdmin, currentUser]);

    const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);
    const paginatedUsers = useMemo(() => {
        const start = (currentPage - 1) * itemsPerPage;
        return filteredUsers.slice(start, start + itemsPerPage);
    }, [filteredUsers, currentPage]);

    const handleSearch = (e) => {
        setSearchTerm(e.target.value);
        setCurrentPage(1);
    };

    const rolePillClass = (role) => {
        if (role === 'admin') return 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400';
        if (role === 'desainer') return 'bg-teal-50 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400';
        if (role === 'teknisi') return 'bg-orange-50 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400';
        return 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400';
    };

    return (
        <div className="space-y-4 pb-8">
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap justify-between items-center gap-3 bg-slate-50/60 dark:bg-slate-800/40">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
                            <FiUsers size={16} />
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800 dark:text-white text-sm">{isAdmin ? 'Manajemen Pengguna' : 'Profil Saya'}</h3>
                            <p className="text-[11px] text-slate-500 tabular-nums">{isAdmin ? `Total ${filteredUsers.length} akun` : 'Informasi akun Anda'}</p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                        {isAdmin && (
                            <div className="relative flex-1 sm:w-56">
                                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                <input
                                    type="text"
                                    placeholder="Cari nama / username..."
                                    className="w-full h-9 pl-8 pr-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors dark:text-white"
                                    value={searchTerm}
                                    onChange={handleSearch}
                                />
                            </div>
                        )}
                        <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />
                        {isAdmin && (
                            <button
                                type="button"
                                className="h-9 flex items-center gap-1.5 px-3.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-xs font-semibold whitespace-nowrap shrink-0"
                                onClick={() => {
                                    setEditUser(null);
                                    setUserForm({ name: '', username: '', password: '', role: 'kasir', isActive: true });
                                    setUserFormOpen(true);
                                }}
                            >
                                <FiPlus size={14} /> Tambah User
                            </button>
                        )}
                    </div>
                </div>

                {paginatedUsers.length === 0 ? (
                    <div className="px-4 py-10 text-center text-slate-400 text-xs">Data tidak ditemukan</div>
                ) : viewMode === 'card' ? (
                    <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                        {paginatedUsers.map(u => (
                            <div
                                key={u.id}
                                className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2.5 hover:border-blue-400/70 dark:hover:border-blue-500/50 transition-colors group"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className="w-9 h-9 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 font-bold text-xs group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600 transition-colors shrink-0">
                                            {u.name.substring(0, 1).toUpperCase()}
                                        </div>
                                        <div className="min-w-0">
                                            <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">{u.name}</h4>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">@{u.username}</p>
                                        </div>
                                    </div>
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 ${rolePillClass(u.role)}`}>
                                        {u.role}
                                    </span>
                                </div>
                                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
                                    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${u.isActive ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400' : 'bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400'}`}>
                                        <span className={`w-1.5 h-1.5 rounded-full ${u.isActive ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                                        {u.isActive ? 'Aktif' : 'Nonaktif'}
                                    </span>
                                    <button
                                        type="button"
                                        className="h-7 px-2.5 rounded-md flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"
                                        onClick={() => {
                                            setEditUser(u);
                                            setUserForm({ ...u, password: '' });
                                            setUserFormOpen(true);
                                        }}
                                    >
                                        <FiEdit size={13} /> Edit
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800">
                                <th className="px-4 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Nama Pegawai</th>
                                <th className="px-4 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Username</th>
                                <th className="px-4 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Role</th>
                                <th className="px-4 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Status</th>
                                <th className="px-4 py-2.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                            {paginatedUsers.map(u => (
                                <tr key={u.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/20 transition-colors group">
                                    <td className="px-4 py-2.5">
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 font-bold text-xs group-hover:bg-blue-600 group-hover:text-white transition-colors shrink-0">
                                                {u.name.substring(0, 1).toUpperCase()}
                                            </div>
                                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">{u.name}</span>
                                        </div>
                                    </td>
                                    <td className="px-4 py-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">@{u.username}</td>
                                    <td className="px-4 py-2.5">
                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${rolePillClass(u.role)}`}>
                                            {u.role}
                                        </span>
                                    </td>
                                    <td className="px-4 py-2.5">
                                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${u.isActive ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400' : 'bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400'}`}>
                                            <span className={`w-1.5 h-1.5 rounded-full ${u.isActive ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                                            {u.isActive ? 'Aktif' : 'Nonaktif'}
                                        </span>
                                    </td>
                                    <td className="px-4 py-2.5 text-right">
                                        <button
                                            type="button"
                                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                                            title="Edit User"
                                            onClick={() => {
                                                setEditUser(u);
                                                setUserForm({ ...u, password: '' });
                                                setUserFormOpen(true);
                                            }}
                                        >
                                            <FiEdit size={15} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                )}

                {totalPages > 1 && (
                    <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/40 dark:bg-slate-800/20">
                        <p className="text-xs text-slate-500 tabular-nums">
                            Halaman <strong className="text-slate-800 dark:text-white">{currentPage}</strong> dari {totalPages}
                        </p>
                        <div className="flex gap-1.5">
                            <button
                                type="button"
                                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                                disabled={currentPage === 1}
                                className="w-8 h-8 rounded-lg flex items-center justify-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-blue-600 hover:text-white transition-colors"
                            >
                                <FiChevronLeft size={16} />
                            </button>
                            <button
                                type="button"
                                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                                disabled={currentPage === totalPages}
                                className="w-8 h-8 rounded-lg flex items-center justify-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-blue-600 hover:text-white transition-colors"
                            >
                                <FiChevronRight size={16} />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
