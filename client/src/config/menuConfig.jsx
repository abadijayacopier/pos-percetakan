import {
    LayoutGrid,
    ShoppingCart,
    Printer,
    Layers,
    Image,
    User,
    Box,
    Users,
    CreditCard,
    Activity,
    Sparkles,
    Cpu,
    CheckSquare,
    Smartphone,
    DollarSign,
    TrendingUp,
    Package,
    Truck,
    AlertTriangle,
    Wrench,
    FileBarChart2,
    ListOrdered,
} from 'lucide-react';

export const MENU_GROUPS = [
    {
        id: 'utama',
        title: 'Utama',
        items: [
            { id: 'dashboard', label: 'Dashboard', icon: <LayoutGrid size={16} />, roles: ['admin', 'pemilik', 'kasir', 'operator', 'teknisi', 'desainer'] },
            { id: 'pos', label: 'Kasir POS', icon: <ShoppingCart size={16} />, roles: ['admin', 'pemilik', 'kasir'] },
        ],
    },
    {
        id: 'operasional',
        title: 'Operasional',
        items: [
            {
                id: 'printing',
                label: 'Percetakan',
                icon: <Printer size={16} />,
                roles: ['admin', 'pemilik', 'operator', 'desainer'],
                subItems: [
                    { id: 'digital-printing', label: 'Digital Printing & Banner', icon: <Image size={15} />, roles: ['admin', 'pemilik', 'operator', 'desainer'] },
                    { id: 'production-queue', label: 'Antrean Produksi', icon: <ListOrdered size={15} />, roles: ['admin', 'pemilik', 'operator', 'teknisi', 'desainer'] },
                    { id: 'machines', label: 'Mesin & Status IP', icon: <Printer size={15} />, roles: ['admin', 'pemilik', 'operator', 'teknisi', 'desainer'] },
                    { id: 'stok-bahan', label: 'Stok Bahan', icon: <Box size={15} />, roles: ['admin', 'pemilik', 'operator', 'desainer'] },
                    { id: 'spk-list', label: 'Daftar SPK', icon: <Layers size={15} />, roles: ['admin', 'pemilik', 'operator', 'desainer'] },
                    { id: 'manajemen-desainer', label: 'Manajemen Desain', icon: <Sparkles size={15} />, roles: ['admin', 'pemilik'] },
                ],
            },
            { id: 'service', label: 'Service Fotocopy', icon: <Wrench size={16} />, roles: ['admin', 'pemilik', 'teknisi'] },
            { id: 'handover', label: 'Serah Terima', icon: <CheckSquare size={16} />, roles: ['admin', 'pemilik'] },
        ],
    },
    {
        id: 'monitoring',
        title: 'Monitoring',
        items: [
            { id: 'dashboard-desainer', label: 'Dashboard Desain', icon: <Activity size={16} />, roles: ['admin', 'pemilik', 'desainer', 'teknisi'] },
            { id: 'dashboard-teknisi', label: 'Dashboard Teknisi', icon: <Cpu size={16} />, roles: ['admin', 'pemilik', 'teknisi'] },
            { id: 'receivables', label: 'Piutang Pelanggan', icon: <CreditCard size={16} />, roles: ['admin', 'pemilik'] },
        ],
    },
    {
        id: 'master',
        title: 'Data Master',
        items: [
            { id: 'inventory', label: 'Data Inventori / Barang', icon: <Box size={16} />, roles: ['admin', 'pemilik', 'operator'] },
            { id: 'damaged-goods', label: 'Barang Rusak', icon: <AlertTriangle size={16} />, roles: ['admin', 'pemilik', 'operator'] },
            { id: 'pembelian', label: 'Barang Masuk (Restock)', icon: <Package size={16} />, roles: ['admin', 'pemilik', 'operator'] },
            { id: 'suppliers', label: 'Data Supplier', icon: <Truck size={16} />, roles: ['admin', 'pemilik', 'operator'] },
            { id: 'customers', label: 'Pelanggan', icon: <Users size={16} />, roles: ['admin', 'pemilik', 'kasir', 'operator', 'desainer'] },
        ],
    },
    {
        id: 'keuangan',
        title: 'Keuangan',
        items: [
            { id: 'finance', label: 'Kas & Keuangan', icon: <TrendingUp size={16} />, roles: ['admin', 'pemilik'] },
            { id: 'payroll', label: 'Gaji & Karyawan', icon: <User size={16} />, roles: ['admin', 'pemilik'] },
            { id: 'kasir-payment', label: 'Pembayaran', icon: <DollarSign size={16} />, roles: ['admin', 'pemilik', 'kasir'] },
            { id: 'qris-monitor', label: 'Monitoring QRIS', icon: <Smartphone size={16} />, roles: ['admin', 'pemilik'] },
            { id: 'reports', label: 'Laporan', icon: <FileBarChart2 size={16} />, roles: ['admin', 'pemilik'] },
        ],
    },
];
